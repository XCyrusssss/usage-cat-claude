import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, SessionRateLimit, Timer } from 'claude-code'

import type { Reading, Sample } from '../types'
import { CAT_ASCII, CAT_GLYPH, CAT_H, CAT_W, FLAG_H, FLAG_W, catSvg, flagSvg } from './cat'
import {
  DEFAULTS,
  FIVE_HOUR_WARN,
  addSample,
  current,
  forecast,
  hoverLabel,
  parseCap,
  poseFor,
  settingsFrom,
  span,
  toastFor,
  weekKey,
} from './logic'
import type { Settings } from './logic'

const reading = atom({ plugin: 'usage-cat', key: 'reading' } as const, null)
const isStale = atom({ plugin: 'usage-cat', key: 'isStale' } as const, false)
const cap = atom({ plugin: 'usage-cat', key: 'cap' } as const, DEFAULTS.cap)
const now = atom({ plugin: 'usage-cat', key: 'now' } as const, 0)
const shown = atom({ plugin: 'usage-cat', key: 'shown' } as const, 0)
const fiveHour = atom({ plugin: 'usage-cat', key: 'fiveHour' } as const, null)
const samples = atom({ plugin: 'usage-cat', key: 'samples' } as const, [] as Sample[])

// Kept across sessions on this machine.
const STORE_READING = 'reading'
const STORE_CAP = 'cap'
const STORE_TOASTS = 'toasts'
const STORE_TOAST_5H = 'toast5h'
const STORE_SAMPLES = 'samples'
type Toasts = { week: string; shown: number[] }

const TICK_MS = 5 * 60 * 1000
const GLIDE_STEPS = 14
const GLIDE_MS = 60

// Set by `register` from the plugin's options; a change of options reloads the module.
let settings: Settings = DEFAULTS
let isAscii = false
let glide: Timer | undefined

const windowOf = (limits: readonly SessionRateLimit[], kind: string) =>
  limits.find(l => l.kind === kind && typeof l.percentUsed === 'number')

/** Eases the cat from where it stands to `target`, a short ease-out. */
async function glideTo($: EngineInterface, target: number) {
  glide?.cancel()
  const from = await read($, shown)
  if (Math.abs(target - from) < 0.05) return
  let step = 0
  glide = $.clock.every(GLIDE_MS, () => {
    step += 1
    const t = step / GLIDE_STEPS
    const eased = 1 - Math.pow(1 - t, 3)
    void update($, shown, () => from + (target - from) * eased)
    if (step >= GLIDE_STEPS) glide?.cancel()
  })
}

/**
 * Records `key` as toasted, then shows `text`: the write only lands while the
 * key stands where it was read, so of two sessions reading together one toasts.
 */
async function toastOnce($: EngineInterface, key: string, value: unknown, version: number, text: string) {
  const { isSet } = await $.store.set(key, value as never, { ifVersion: version })
  if (isSet) $.ui.toast(text, { timeoutMs: 5000 })
}

/** Takes fresh readings: store them, move the cat, toast if a line was crossed. */
async function take($: EngineInterface, limits: readonly SessionRateLimit[]) {
  const t = await $.clock.now()

  const five = windowOf(limits, 'five_hour')
  await update($, fiveHour, () => (five ? five.percentUsed : null))
  if (five && five.percentUsed >= FIVE_HOUR_WARN && five.resetsAt) {
    const held = await $.store.get(STORE_TOAST_5H, { isVersioned: true })
    const key = weekKey(five.resetsAt)
    if (held.value !== key) {
      await toastOnce(
        $,
        STORE_TOAST_5H,
        key,
        held.version,
        `5-hour limit at ${Math.round(five.percentUsed)}%. Resets in ${span(Date.parse(five.resetsAt) - t)}.`,
      )
    }
  }

  const w = windowOf(limits, 'seven_day')
  if (!w || !w.resetsAt) return
  const next: Reading = { percent: w.percentUsed, resetsAt: w.resetsAt, readAt: t }
  await update($, reading, () => next)
  await update($, isStale, () => false)
  await update($, now, () => t)
  await $.store.set(STORE_READING, next)
  const list = addSample(await read($, samples), { t, p: next.percent })
  await update($, samples, () => list)
  await $.store.set(STORE_SAMPLES, list)
  void glideTo($, next.percent)

  const s = { ...settings, cap: await read($, cap) }
  const held = await $.store.get(STORE_TOASTS, { isVersioned: true })
  const prior = (held.value ?? null) as Toasts | null
  const week = weekKey(next.resetsAt)
  const seen = prior && prior.week === week ? prior.shown : []
  const toast = toastFor(next, s, seen, t)
  if (toast) {
    const record: Toasts = { week, shown: [...seen, ...toast.crossed] }
    await toastOnce($, STORE_TOASTS, record, held.version, toast.text)
  }
}

export const register: Register = (on, options) => {
  settings = settingsFrom(options)
  isAscii = options.asciiCat === true

  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'cat-cap',
      description: 'Show or set the usage cat\'s weekly cap, in percent (e.g. /cat-cap 60)',
    })

    const savedCap = await $.store.get(STORE_CAP)
    const capNow: number = typeof savedCap === 'number' ? savedCap : settings.cap
    await update($, cap, () => capNow)

    const savedSamples = await $.store.get(STORE_SAMPLES)
    if (Array.isArray(savedSamples)) {
      const list = savedSamples as Sample[]
      await update($, samples, () => list)
    }

    const saved = (await $.store.get(STORE_READING)) as Reading | undefined
    if (saved && (await read($, reading)) === null) {
      const last: Reading = saved
      await update($, reading, () => last)
      await update($, isStale, () => true)
      await update($, shown, () => last.percent)
    }
    const startedAt = await $.clock.now()
    await update($, now, () => startedAt)

    // The pace line and a week's rollover move with the clock, not only with usage.
    $.clock.every(TICK_MS, () => {
      void $.clock.now().then(t => update($, now, () => t))
    })

    const usage = await $.session.usage()
    await take($, usage.rateLimits)

    return next(e)
  })

  on('session.measure', async ($, e, next) => {
    if (e.changed.includes('rateLimits')) await take($, e.rateLimits)
    return next(e)
  })

  on('command.run', { command: 'cat-cap' }, async ($, e) => {
    if (e.args.trim() === '') {
      return { text: `The cat's cap is ${await read($, cap)}%. Set it with /cat-cap <5–100>, or /cat-cap reset for the setting (${settings.cap}%).` }
    }
    if (e.args.trim() === 'reset') {
      await $.store.delete(STORE_CAP)
      await update($, cap, () => settings.cap)
      return { text: `Cap back to the setting, ${settings.cap}%.` }
    }
    const value = parseCap(e.args)
    if (value === null) return { text: 'Give a number from 5 to 100, e.g. /cat-cap 60, or /cat-cap reset.' }
    await update($, cap, () => value)
    await $.store.set(STORE_CAP, value)
    return { text: `Cap set to ${value}%. The flag has moved.` }
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const r = await read($, reading)
    if (e.props.hasSurvey || r === null) return next(e)

    const s: Settings = { ...settings, cap: await read($, cap) }
    const t = (await read($, now)) || r.readAt
    const week = current(r, t)
    const stale = await read($, isStale)
    // Box widths take whole percents.
    const pos = week.isRolled ? 0 : Math.round(Math.min(100, Math.max(0, await read($, shown))))
    const pose = poseFor(week, s, t)
    const five = await read($, fiveHour)
    const label = hoverLabel(week, s, t, {
      fiveHour: five ?? undefined,
      forecast: week.isRolled ? null : forecast(await read($, samples), week, s.cap, t),
      isStale: stale,
      isRolled: week.isRolled,
    })
    const isDim = stale || week.isRolled

    if (e.surface === 'terminal') {
      const { Box, Text } = $.ui.resolve(e)
      const width = Math.max(20, Math.min(60, e.props.bodyColumns - label.length - 3))
      const capAt = Math.round((s.cap / 100) * (width - 1))
      const catAt = Math.round((pos / 100) * (width - 1))
      const glyph = (isAscii ? CAT_ASCII : CAT_GLYPH)[pose]
      let line = ''
      for (let i = 0; i < width; i += 1) {
        line += i === capAt ? '⚑' : i > capAt ? '░' : i <= catAt ? '━' : '─'
      }
      const at = Math.min(Math.max(0, catAt - glyph.length + 1), width - glyph.length)
      line = line.slice(0, at) + glyph + line.slice(at + glyph.length)
      return (
        <Box gap={1}>
          <Text mono dimColor={isDim}>{line}</Text>
          <Text dimColor>{label}</Text>
        </Box>
      )
    }

    const { Box, Text, Svg } = $.ui.resolve(e)
    const filled = s.cap > 0 ? Math.min(100, (pos / s.cap) * 100) : 100
    const over = s.cap < 100 ? Math.max(0, Math.min(100, ((pos - s.cap) / (100 - s.cap)) * 100)) : 0
    const isMobile = e.surface === 'mobile'

    return (
      <Box key="usage-cat" flexDirection="column" width="100%">
        <Box position="relative" width="100%">
          {/* The track, under the cat's paws: a hairline to the flag, then the locked reserve. */}
          <Box position="absolute" left={0} right={0} bottom={0} flexDirection="row" alignItems="flex-end">
            <Box width={`${s.cap}%`} height={0.12} backgroundColor="promptBorder">
              <Box width={`${Math.round(filled)}%`} height={0.12} backgroundColor="claude" />
            </Box>
            <Box flexGrow={1} height={0.35} position="relative" borderStyle="single" borderColor="promptBorder" borderDimColor>
              <Box position="absolute" left={0} bottom={0}>
                <Svg source={flagSvg()} alt={`Cap at ${s.cap}%`} width={FLAG_W} height={FLAG_H} />
              </Box>
              {over > 0 && <Box width={`${Math.round(over)}%`} height="100%" backgroundColor="subtle" />}
            </Box>
          </Box>

          {/* The cat's lane: its nose at the reading. */}
          <Box flexDirection="row" width="100%">
            <Box width={`${pos}%`} minWidth={4} flexDirection="row" justifyContent="flex-end">
              <Svg source={catSvg(pose, isDim)} alt={`Cat: ${label}`} width={CAT_W} height={CAT_H} />
            </Box>
          </Box>

          {/* The hover card; on mobile, where nothing hovers, the line below says it. */}
          {!isMobile && (
            <Box position="absolute" top={0} right={0} display="none" hover={{ display: 'flex' }}>
              <Text size="caption" tabular dimColor>{label}</Text>
            </Box>
          )}
        </Box>
        {isMobile && <Text size="caption" tabular dimColor>{label}</Text>}
      </Box>
    )
  })
}
