// Pure figures: no `$`, so the tests can call them directly.

export const DEFAULT_CAP = 60
export const DEFAULT_TOASTS = [30, 45, 55] as const
export const HOUR = 60 * 60 * 1000
export const WEEK_MS = 7 * 24 * HOUR
export const FIVE_HOUR_WARN = 90
/** Points over the pace line before the cat runs. */
export const AHEAD_BY = 5
/** Points short of the cap where the cat stops and looks back. */
export const NEAR_FLAG = 3

export type Pose = 'sleep' | 'walk' | 'run' | 'look' | 'sit'
export type PaceMode = 'even' | 'weekdays'

export type Settings = {
  cap: number
  toastAt: number[]
  paceMode: PaceMode
  sleepHours: number
}

export const DEFAULTS: Settings = {
  cap: DEFAULT_CAP,
  toastAt: [...DEFAULT_TOASTS],
  paceMode: 'even',
  sleepHours: 6,
}

/** A seven-day reading as stored. */
export type Week = { percent: number; resetsAt: string }

/** One point of usage history, for the forecast. */
export type Sample = { t: number; p: number }

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

/**
 * The reading as it stands at `now`. A reading whose reset has passed belongs
 * to an earlier week: the new week starts at 0%, its reset moved on by whole
 * weeks, and `isRolled` says the figure is an assumption until a fresh one.
 */
export function current(w: Week, now: number): Week & { isRolled: boolean } {
  const resets = Date.parse(w.resetsAt)
  if (!Number.isFinite(resets) || now < resets) return { ...w, isRolled: false }
  const weeks = Math.floor((now - resets) / WEEK_MS) + 1
  return { percent: 0, resetsAt: new Date(resets + weeks * WEEK_MS).toISOString(), isRolled: true }
}

/** Monday–Friday in the engine's local time. */
const isWeekday = (t: number) => {
  const d = new Date(t).getDay()
  return d !== 0 && d !== 6
}

/** Share of the week gone, 0..1; with `weekdays`, of the weekday hours alone. */
export function elapsedShare(resetsAt: string, now: number, mode: PaceMode): number {
  const resets = Date.parse(resetsAt)
  if (!Number.isFinite(resets)) return 0
  const start = resets - WEEK_MS
  if (mode === 'even') return clamp((now - start) / WEEK_MS, 0, 1)
  let total = 0
  let gone = 0
  for (let t = start; t < resets; t += HOUR) {
    if (!isWeekday(t)) continue
    total += 1
    if (t + HOUR <= now) gone += 1
    else if (t < now) gone += (now - t) / HOUR
  }
  return total === 0 ? 0 : clamp(gone / total, 0, 1)
}

export type Pace = { elapsed: number; expected: number; delta: number }

export function pace(w: Week, s: Pick<Settings, 'cap' | 'paceMode'>, now: number): Pace {
  const elapsed = elapsedShare(w.resetsAt, now, s.paceMode)
  const expected = s.cap * elapsed
  return { elapsed, expected, delta: w.percent - expected }
}

export function poseFor(w: Week, s: Settings, now: number): Pose {
  const resets = Date.parse(w.resetsAt)
  const sinceReset = now - (resets - WEEK_MS)
  if (sinceReset >= 0 && sinceReset < s.sleepHours * HOUR && w.percent <= 1) return 'sleep'
  if (w.percent >= s.cap) return 'sit'
  if (s.cap - w.percent <= NEAR_FLAG) return 'look'
  if (pace(w, s, now).delta > AHEAD_BY) return 'run'
  return 'walk'
}

/** "4d 18h", "6h 20m", "45m": the same wherever the clock is set. */
export function span(ms: number): string {
  const m = Math.max(0, Math.round(ms / 60000))
  const d = Math.floor(m / 1440)
  const h = Math.floor((m % 1440) / 60)
  const min = m % 60
  if (d > 0) return `${d}d ${h}h`
  if (h > 0) return `${h}h ${min}m`
  return `${min}m`
}

export function paceLabel(w: Week, s: Settings, now: number): string {
  if (w.percent >= s.cap) return 'past your cap'
  const { delta } = pace(w, s, now)
  const pts = Math.round(Math.abs(delta))
  if (pts < 1) return 'on pace'
  return `${pts} ${pts === 1 ? 'pt' : 'pts'} ${delta > 0 ? 'over' : 'under'} pace`
}

/**
 * When the cap is reached at the recent rate: the slope of the samples of the
 * last 24 hours of this week, which need to span at least 30 minutes and rise.
 */
export function forecast(samples: readonly Sample[], w: Week, cap: number, now: number): string | null {
  if (w.percent >= cap) return null
  const resets = Date.parse(w.resetsAt)
  const recent = samples.filter(x => x.t >= now - 24 * HOUR && x.t >= resets - WEEK_MS && x.t <= now)
  if (recent.length < 2) return null
  const first = recent[0]
  const last = recent[recent.length - 1]
  if (!first || !last || last.t - first.t < 30 * 60 * 1000 || last.p <= first.p) return null
  const rate = (last.p - first.p) / (last.t - first.t)
  const eta = (cap - w.percent) / rate
  if (now + eta >= resets) return 'cap not reached before reset'
  return `cap in ~${span(eta)}`
}

export type Extra = { fiveHour?: number; forecast?: string | null; isStale?: boolean; isRolled?: boolean }

/** "41% used · resets in 4d 18h · 6 pts under pace · cap in ~2d 3h · 5h: 80%" */
export function hoverLabel(w: Week, s: Settings, now: number, x: Extra = {}): string {
  const used = Math.round(w.percent * 10) / 10
  const parts = [
    `${used}% used`,
    `resets in ${span(Date.parse(w.resetsAt) - now)}`,
    paceLabel(w, s, now),
  ]
  if (x.forecast) parts.push(x.forecast)
  if (typeof x.fiveHour === 'number') parts.push(`5h: ${Math.round(x.fiveHour)}%`)
  if (x.isRolled) parts.push('new week, waiting for a reading')
  else if (x.isStale) parts.push('last seen')
  return parts.join(' · ')
}

/** Thresholds under this cap, ascending, and the cap itself. */
export function thresholds(cap: number, toastAt: readonly number[] = DEFAULT_TOASTS): number[] {
  const below = [...new Set(toastAt)].filter(t => t > 0 && t < cap).sort((a, b) => a - b)
  return [...below, cap]
}

/**
 * The week a reading belongs to, in whole hours of its reset: the server's
 * reset time can move by seconds between readings, and one week is one key.
 */
export const weekKey = (resetsAt: string) => String(Math.round(Date.parse(resetsAt) / HOUR))

/**
 * The one toast for a new reading, or null. Crossing several thresholds at
 * once gives one toast, for the highest; `shown` lists those already toasted.
 */
export function toastFor(
  w: Week,
  s: Pick<Settings, 'cap' | 'toastAt'>,
  shown: readonly number[],
  now: number,
): { at: number; text: string; crossed: number[] } | null {
  const crossed = thresholds(s.cap, s.toastAt).filter(t => w.percent >= t && !shown.includes(t))
  if (crossed.length === 0) return null
  const at = crossed[crossed.length - 1] ?? s.cap
  const text =
    at === s.cap
      ? `You've reached your ${s.cap}% cap. The rest of the week is reserve.`
      : `Weekly usage at ${at}%. Resets in ${span(Date.parse(w.resetsAt) - now)}.`
  return { at, text, crossed }
}

export function parseCap(args: string): number | null {
  const n = Number(args.trim().replace(/%$/, ''))
  if (!Number.isFinite(n) || n < 5 || n > 100) return null
  return Math.round(n)
}

/** "30, 45,55" → [30, 45, 55]; anything unreadable falls back to the defaults. */
export function parseToastAt(text: unknown): number[] {
  if (typeof text !== 'string') return [...DEFAULT_TOASTS]
  const list = text
    .split(',')
    .map(x => Number(x.trim()))
    .filter(n => Number.isFinite(n) && n > 0 && n < 100)
  return list.length > 0 ? list : [...DEFAULT_TOASTS]
}

/** Settings from the plugin's options, each falling back to its default. */
export function settingsFrom(options: Readonly<Record<string, unknown>>): Settings {
  const cap = typeof options.cap === 'number' && options.cap >= 5 && options.cap <= 100 ? Math.round(options.cap) : DEFAULTS.cap
  const sleepHours =
    typeof options.sleepHours === 'number' && options.sleepHours >= 0 && options.sleepHours <= 48
      ? options.sleepHours
      : DEFAULTS.sleepHours
  return {
    cap,
    toastAt: parseToastAt(options.toastAt),
    paceMode: options.paceMode === 'weekdays' ? 'weekdays' : 'even',
    sleepHours,
  }
}

/** Keeps the samples of the last 24 hours and this one, oldest first. */
export function addSample(samples: readonly Sample[], next: Sample): Sample[] {
  const kept = samples.filter(x => x.t >= next.t - 24 * HOUR && x.t < next.t)
  return [...kept, next].slice(-96)
}
