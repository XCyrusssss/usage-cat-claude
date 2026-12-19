import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, SessionRateLimit, Timer } from 'claude-code'

import type { Reading } from '../types'
import { CAT_GLYPH, CAT_H, CAT_W, FLAG_H, FLAG_W, catSvg, flagSvg } from './cat'
import {
  DEFAULT_CAP,
  hoverLabel,
  parseCap,
  poseFor,
  toastFor,
} from './logic'

const reading = atom({ plugin: 'usage-cat', key: 'reading' } as const, null)
const isStale = atom({ plugin: 'usage-cat', key: 'isStale' } as const, false)
const cap = atom({ plugin: 'usage-cat', key: 'cap' } as const, DEFAULT_CAP)
const now = atom({ plugin: 'usage-cat', key: 'now' } as const, 0)
const shown = atom({ plugin: 'usage-cat', key: 'shown' } as const, 0)

// Kept across sessions on this machine, so the cat is in place before the first reply.
const STORE_READING = 'reading'
const STORE_CAP = 'cap'
const STORE_TOASTS = 'toasts'
type Toasts = { week: string; shown: number[] }

const TICK_MS = 5 * 60 * 1000
const GLIDE_STEPS = 14
const GLIDE_MS = 60

const weekly = (limits: readonly SessionRateLimit[]) =>
  limits.find(l => l.kind === 'seven_day' && typeof l.percentUsed === 'number')

let glide: Timer | undefined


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

/** Takes a fresh seven-day reading: store it, move the cat, toast if a line was crossed. */
async function take($: EngineInterface, limits: readonly SessionRateLimit[]) {
  const w = weekly(limits)
  if (!w || !w.resetsAt) return
  const t = await $.clock.now()
  const next: Reading = { percent: w.percentUsed, resetsAt: w.resetsAt, readAt: t }
  await update($, reading, () => next)
  await update($, isStale, () => false)
  await update($, now, () => t)
  await $.store.set(STORE_READING, next)
  void glideTo($, next.percent)

  const c = await read($, cap)
  const held = ((await $.store.get(STORE_TOASTS)) ?? null) as Toasts | null
  const seen = held && held.week === next.resetsAt ? held.shown : []
  const toast = toastFor(next.percent, c, seen, next.resetsAt)
  if (toast) {
    $.ui.toast(toast.text, { timeoutMs: 5000 })
    await $.store.set(STORE_TOASTS, { week: next.resetsAt, shown: [...seen, ...toast.crossed] })
  }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'cat-cap',
      description: 'Show or set the usage cat\'s weekly cap, in percent (e.g. /cat-cap 60)',
    })

    const savedCap = await $.store.get(STORE_CAP)
    if (typeof savedCap === 'number') {
      const value: number = savedCap
      await update($, cap, () => value)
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

    // The pace line moves with the clock, not only with usage.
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
      return { text: `The cat's cap is ${await read($, cap)}%. Set it with /cat-cap <5–100>.` }
    }
    const value = parseCap(e.args)
    if (value === null) return { text: 'Give a number from 5 to 100, e.g. /cat-cap 60.' }
    await update($, cap, () => value)
    await $.store.set(STORE_CAP, value)
    return { text: `Cap set to ${value}%. The flag has moved.` }
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const r = await read($, reading)
    if (e.props.hasSurvey || r === null) return next(e)

    const c = await read($, cap)
    const t = (await read($, now)) || r.readAt
    const stale = await read($, isStale)
    const pos = Math.min(100, Math.max(0, await read($, shown)))
    const pose = poseFor(r.percent, r.resetsAt, c, t)
    const label = hoverLabel(r.percent, r.resetsAt, c, t) + (stale ? ' · last seen' : '')
    if (e.surface === 'terminal') {
      const { Box, Text } = $.ui.resolve(e)
      const width = Math.max(20, e.props.bodyColumns - label.length - 3)
      const capAt = Math.round((c / 100) * (width - 1))
      const catAt = Math.round((pos / 100) * (width - 1))
      const glyph = CAT_GLYPH[pose]
      let line = ''
      for (let i = 0; i < width; i += 1) line += i === capAt ? '⚑' : i > capAt ? '░' : '─'
      const at = Math.min(Math.max(0, catAt - glyph.length + 1), width - glyph.length)
      line = line.slice(0, at) + glyph + line.slice(at + glyph.length)
      return (
        <Box gap={1}>
          <Text mono dimColor={stale}>{line}</Text>
          <Text dimColor>{label}</Text>
        </Box>
      )
    }

    const filled = c > 0 ? Math.min(100, (pos / c) * 100) : 100
    const over = c < 100 ? Math.max(0, Math.min(100, ((pos - c) / (100 - c)) * 100)) : 0
    const catCells = 5
    const { Box, Text, Svg } = $.ui.resolve(e)

    return (
      <Box key="usage-cat" flexDirection="column" width="100%" paddingRight={1}>
        {/* The cat's lane: its nose sits at the reading. */}
        <Box flexDirection="row" width="100%">
          <Box width={`${pos}%`} minWidth={catCells} flexDirection="row" justifyContent="flex-end">
            <Svg source={catSvg(pose, stale)} alt={`Cat: ${label}`} width={CAT_W} height={CAT_H} />
          </Box>
        </Box>

        {/* The track: a hairline to the flag, then the locked reserve. */}
        <Box flexDirection="row" width="100%" alignItems="flex-end" height={0.6}>
          <Box width={`${c}%`} height={0.15} backgroundColor="promptBorder">
            <Box width={`${Math.round(filled)}%`} height={0.15} backgroundColor="claude" />
          </Box>
          <Box flexGrow={1} height={0.6} position="relative" borderStyle="single" borderColor="promptBorder" borderDimColor>
            <Box position="absolute" left={-0.2} top={-1.6}>
              <Svg source={flagSvg()} alt={`Cap at ${c}%`} width={FLAG_W} height={FLAG_H} />
            </Box>
            {over > 0 && <Box width={`${Math.round(over)}%`} height="100%" backgroundColor="subtle" />}
          </Box>
        </Box>

        {/* The hover card. */}
        <Box position="absolute" top={0} right={1} display="none" hover={{ display: 'flex' }}>
          <Text size="caption" tabular dimColor>{label}</Text>
        </Box>
      </Box>
    )
  })
}
