import { expect, test } from 'claude-code/testing'
import type { On } from 'claude-code'

import { catSvg } from './cat'
import {
  DEFAULTS,
  HOUR,
  WEEK_MS,
  addSample,
  current,
  elapsedShare,
  forecast,
  hoverLabel,
  pace,
  parseCap,
  parseToastAt,
  poseFor,
  settingsFrom,
  span,
  thresholds,
  toastFor,
  weekKey,
} from './logic'

const RESETS = '2026-12-24T09:00:00.000Z'
const start = Date.parse(RESETS) - WEEK_MS
const at = (fraction: number) => start + fraction * WEEK_MS
const wk = (percent: number) => ({ percent, resetsAt: RESETS })
const S = DEFAULTS

test('pace: on pace means cap × share of the week gone', () => {
  const mid = pace(wk(30), S, at(0.5))
  expect(mid.expected).toBe(30)
  expect(mid.delta).toBe(0)
})

test('pose: walk, run, look back, sit, sleep', () => {
  expect(poseFor(wk(30), S, at(0.5))).toBe('walk')
  expect(poseFor(wk(36), S, at(0.5))).toBe('run')
  expect(poseFor(wk(35), S, at(0.5))).toBe('walk')
  expect(poseFor(wk(57), S, at(0.9))).toBe('look')
  expect(poseFor(wk(60), S, at(0.9))).toBe('sit')
  expect(poseFor(wk(0.5), S, start + 2 * HOUR)).toBe('sleep')
  expect(poseFor(wk(0.5), S, start + 7 * HOUR)).toBe('walk')
  expect(poseFor(wk(0.5), { ...S, sleepHours: 12 }, start + 7 * HOUR)).toBe('sleep')
  expect(poseFor(wk(2), S, start + 2 * HOUR)).not.toBe('sleep')
})

test('a reading whose reset has passed rolls into a new, empty week', () => {
  const after = Date.parse(RESETS) + 2 * HOUR
  const w = current(wk(29), after)
  expect(w.isRolled).toBe(true)
  expect(w.percent).toBe(0)
  expect(Date.parse(w.resetsAt)).toBe(Date.parse(RESETS) + WEEK_MS)
  expect(poseFor(w, S, after)).toBe('sleep')
  expect(current(wk(29), Date.parse(RESETS) - 1).isRolled).toBe(false)
  // Two weeks late still lands on the next reset to come.
  expect(Date.parse(current(wk(5), Date.parse(RESETS) + WEEK_MS + 1).resetsAt)).toBe(Date.parse(RESETS) + 2 * WEEK_MS)
})

test('reset times read as a span, the same in every time zone', () => {
  expect(span(4 * 24 * HOUR + 18 * HOUR)).toBe('4d 18h')
  expect(span(6 * HOUR + 20 * 60000)).toBe('6h 20m')
  expect(span(45 * 60000)).toBe('45m')
  expect(span(-5)).toBe('0m')
})

test('hover reads "% used · resets in · pace", with the extras', () => {
  const label = hoverLabel(wk(24), S, at(0.5))
  expect(label).toBe('24% used · resets in 3d 12h · 6 pts under pace')
  expect(hoverLabel(wk(30), S, at(0.5)).endsWith('on pace')).toBe(true)
  expect(hoverLabel(wk(61), S, at(0.5)).endsWith('past your cap')).toBe(true)
  const full = hoverLabel(wk(24), S, at(0.5), { forecast: 'cap in ~2d 3h', fiveHour: 80, isStale: true })
  expect(full.endsWith('cap in ~2d 3h · 5h: 80% · last seen')).toBe(true)
  expect(hoverLabel(wk(0), S, at(0.01), { isRolled: true }).endsWith('new week, waiting for a reading')).toBe(true)
})

test('forecast: the recent rate, or nothing to say', () => {
  const now = at(0.5)
  const rising = [
    { t: now - 4 * HOUR, p: 20 },
    { t: now, p: 24 },
  ]
  // 1 pt an hour, 36 pts to go.
  expect(forecast(rising, wk(24), 60, now)).toBe('cap in ~1d 12h')
  const slow = [
    { t: now - 24 * HOUR, p: 23.5 },
    { t: now, p: 24 },
  ]
  expect(forecast(slow, wk(24), 60, now)).toBe('cap not reached before reset')
  expect(forecast([{ t: now, p: 24 }], wk(24), 60, now)).toBe(null)
  expect(forecast([{ t: now - 10 * 60000, p: 20 }, { t: now, p: 24 }], wk(24), 60, now)).toBe(null)
  expect(forecast(rising, wk(60), 60, now)).toBe(null)
})

test('samples keep the last 24 hours', () => {
  const list = addSample([{ t: 0, p: 1 }, { t: 25 * HOUR, p: 2 }], { t: 26 * HOUR, p: 3 })
  expect(list).toEqual([{ t: 25 * HOUR, p: 2 }, { t: 26 * HOUR, p: 3 }])
})

test('weekdays pace counts Monday to Friday alone', () => {
  // A full week has gone at the reset itself, in either mode.
  expect(elapsedShare(RESETS, Date.parse(RESETS), 'weekdays')).toBe(1)
  expect(elapsedShare(RESETS, start, 'weekdays')).toBe(0)
  const share = elapsedShare(RESETS, at(0.5), 'weekdays')
  expect(share > 0 && share < 1).toBe(true)
})

test('toasts: thresholds, once each, one at a time, by week', () => {
  expect(thresholds(60)).toEqual([30, 45, 55, 60])
  expect(thresholds(40)).toEqual([30, 40])
  expect(thresholds(60, [50, 10, 50, 70])).toEqual([10, 50, 60])
  expect(toastFor(wk(29.9), S, [], at(0.5))).toBe(null)
  expect(toastFor(wk(30), S, [], at(0.5))?.at).toBe(30)
  expect(toastFor(wk(31), S, [30], at(0.5))).toBe(null)
  const jump = toastFor(wk(56), S, [30], at(0.5))
  expect(jump?.at).toBe(55)
  expect(jump?.crossed).toEqual([45, 55])
  expect(toastFor(wk(60), S, [30, 45, 55], at(0.5))?.text.includes('60% cap')).toBe(true)
  // A reset time a few seconds off is the same week.
  expect(weekKey('2026-12-24T09:00:00.000Z')).toBe(weekKey('2026-12-24T09:00:07.000Z'))
  expect(weekKey(RESETS)).not.toBe(weekKey('2026-12-31T09:00:00.000Z'))
})

test('settings: the options, with defaults for anything unreadable', () => {
  expect(settingsFrom({})).toEqual(DEFAULTS)
  const s = settingsFrom({ cap: 70, toastAt: '20, 40', paceMode: 'weekdays', sleepHours: 3 })
  expect(s).toEqual({ cap: 70, toastAt: [20, 40], paceMode: 'weekdays', sleepHours: 3 })
  expect(settingsFrom({ cap: 500, paceMode: 'odd', sleepHours: -1 })).toEqual(DEFAULTS)
  expect(parseToastAt('x, y')).toEqual([30, 45, 55])
})

test('the cap command takes 5 to 100', () => {
  expect(parseCap('60')).toBe(60)
  expect(parseCap(' 72% ')).toBe(72)
  expect(parseCap('0')).toBe(null)
  expect(parseCap('abc')).toBe(null)
})

test('each pose draws once, respects reduced motion, and is reused', () => {
  for (const pose of ['walk', 'run', 'look', 'sit', 'sleep'] as const) {
    const svg = catSvg(pose)
    expect(svg.startsWith('<svg')).toBe(true)
    expect(svg.includes('prefers-reduced-motion')).toBe(true)
    expect(catSvg(pose)).toBe(svg)
  }
})



/**
 * A store in memory, versioned as the engine's is. `race` moves a key's
 * version between a read and its write, as another session would.
 */
function memoryStore(on: On, seed: Record<string, unknown> = {}, race = false) {
  const data: Record<string, unknown> = { ...seed }
  const ver: Record<string, number> = {}
  on('store.get', (_, e) => {
    const v = data[e.key]
    return e.isVersioned ? { value: v, version: ver[e.key] ?? 0 } : { value: v }
  })
  on('store.set', (_, e) => {
    if (race) ver[e.key] = (ver[e.key] ?? 0) + 1
    if (e.ifVersion !== undefined && e.ifVersion !== (ver[e.key] ?? 0)) {
      return { value: { isSet: false, version: ver[e.key] ?? 0 } }
    }
    data[e.key] = e.value
    ver[e.key] = (ver[e.key] ?? 0) + 1
    return { value: { isSet: true, version: ver[e.key] ?? 1 } }
  })
  on('store.delete', (_, e) => {
    delete data[e.key]
    return { value: undefined }
  })
  on('clock.every', () => ({ value: undefined }))
  return data
}

/** The cat's drawing: the band also draws the flag, before it. */
async function catAlt(ui: { findAll: (q: { type: 'Svg' }) => Promise<{ props: Record<string, unknown> }[]> }) {
  const all = await ui.findAll({ type: 'Svg' })
  return String(all.find(x => String(x.props.alt).startsWith('Cat:'))?.props.alt)
}

const band = {
  plugin: 'usage-cat',
  component: 'AbovePrompt',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: false,
    maxRows: 10,
    bodyColumns: 100,
    scroll: { offset: 0, bodyRows: 10 },
    view: {},
  },
} as const

const limits = (weekly: number, five?: number) => [
  { kind: 'seven_day', percentUsed: weekly, resetsAt: RESETS },
  ...(five === undefined ? [] : [{ kind: 'five_hour', percentUsed: five, resetsAt: new Date(at(0.5) + 2 * HOUR).toISOString() }]),
]

test('the band draws the cat from a reading, on every surface', async ($, on) => {
  const nowMs = at(0.5)
  on('command.register', () => ({ value: { command: 'cat-cap' } }))
  memoryStore(on)
  on('clock.now', () => ({ value: nowMs }))
  on('session.usage', () => ({ value: { startedAt: nowMs, context: {} as never, rateLimits: limits(24, 80) } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  for (const surface of ['desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...band, surface })
    const alt = await catAlt(ui)
    expect(alt.includes('24% used')).toBe(true)
    expect(alt.includes('resets in 3d 12h')).toBe(true)
    expect(alt.includes('5h: 80%')).toBe(true)
    await ui.unmount()
  }

  const mobile = await $.ui.mount({ ...band, surface: 'mobile' })
  expect((await mobile.find({ type: 'Text', text: /24% used/ }))?.text.includes('6 pts under pace')).toBe(true)
  await mobile.unmount()

  const term = await $.ui.mount({ ...band, surface: 'terminal' })
  const line = await term.find({ type: 'Text', text: /⚑/ })
  expect(line?.text.includes('ᓚᘏᗢ')).toBe(true)
  expect(line?.text.includes('━')).toBe(true)
  await term.unmount()
})

test('a plain-text cat in the terminal when asked', { options: { asciiCat: true } }, async ($, on) => {
  const nowMs = at(0.5)
  on('command.register', () => ({ value: { command: 'cat-cap' } }))
  memoryStore(on)
  on('clock.now', () => ({ value: nowMs }))
  on('session.usage', () => ({ value: { startedAt: nowMs, context: {} as never, rateLimits: limits(24) } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  const term = await $.ui.mount({ ...band, surface: 'terminal' })
  expect((await term.find({ type: 'Text', text: /⚑/ }))?.text.includes('=^.^=')).toBe(true)
  await term.unmount()
})

test('a saved reading from last week shows a new, sleeping week', async ($, on) => {
  const later = Date.parse(RESETS) + 3 * HOUR
  on('command.register', () => ({ value: { command: 'cat-cap' } }))
  memoryStore(on, { reading: { percent: 29, resetsAt: RESETS, readAt: at(0.9) } })
  on('clock.now', () => ({ value: later }))
  // No subscription here: no fresh reading arrives.
  on('session.usage', () => ({ value: { startedAt: later, context: {} as never, rateLimits: [] } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const ui = await $.ui.mount({ ...band, surface: 'desktop' })
  const alt = await catAlt(ui)
  expect(alt.startsWith('Cat: 0% used')).toBe(true)
  expect(alt.includes('new week, waiting for a reading')).toBe(true)
  await ui.unmount()
})

test('a toast another session already recorded is not shown twice', async ($, on) => {
  const nowMs = at(0.5)
  const toasts: string[] = []
  on('command.register', () => ({ value: { command: 'cat-cap' } }))
  // The versioned write loses: another session moved the key first.
  memoryStore(on, {}, true)
  on('ui.toast', (_, e) => {
    toasts.push(String((e as { text?: string }).text))
    return { value: undefined }
  })
  on('clock.now', () => ({ value: nowMs }))
  on('session.usage', () => ({ value: { startedAt: nowMs, context: {} as never, rateLimits: limits(31) } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect(toasts.length).toBe(0)
})

test('crossing 30% toasts once when no other session got there first', async ($, on) => {
  const nowMs = at(0.5)
  const toasts: string[] = []
  on('command.register', () => ({ value: { command: 'cat-cap' } }))
  const data = memoryStore(on)
  on('ui.toast', (_, e) => {
    toasts.push(String((e as { text?: string }).text))
    return { value: undefined }
  })
  on('clock.now', () => ({ value: nowMs }))
  on('session.usage', () => ({ value: { startedAt: nowMs, context: {} as never, rateLimits: limits(31) } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect(toasts.length).toBe(1)
  expect(toasts[0]?.startsWith('Weekly usage at 30%')).toBe(true)
  expect((data.toasts as { shown: number[] }).shown).toEqual([30])
})
