// Pure figures: no `$`, so the tests can call them directly.

export const DEFAULT_CAP = 60
export const TOAST_AT = [30, 45, 55] as const
export const WEEK_MS = 7 * 24 * 60 * 60 * 1000
export const SLEEP_MS = 6 * 60 * 60 * 1000
/** Points over the pace line before the cat runs. */
export const AHEAD_BY = 5
/** Points short of the cap where the cat stops and looks back. */
export const NEAR_FLAG = 3

export type Pose = 'sleep' | 'walk' | 'run' | 'look' | 'sit'

export type Pace = {
  /** 0..1, how much of the week has gone. */
  elapsed: number
  /** Where the pace line is now, in percent: cap × elapsed. */
  expected: number
  /** used − expected, in points. */
  delta: number
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

export function pace(percent: number, resetsAt: string, cap: number, now: number): Pace {
  const resets = Date.parse(resetsAt)
  const start = resets - WEEK_MS
  const elapsed = Number.isFinite(resets) ? clamp((now - start) / WEEK_MS, 0, 1) : 0
  const expected = cap * elapsed
  return { elapsed, expected, delta: percent - expected }
}

export function poseFor(percent: number, resetsAt: string, cap: number, now: number): Pose {
  const resets = Date.parse(resetsAt)
  const sinceReset = now - (resets - WEEK_MS)
  if (sinceReset >= 0 && sinceReset < SLEEP_MS && percent <= 1) return 'sleep'
  if (percent >= cap) return 'sit'
  if (cap - percent <= NEAR_FLAG) return 'look'
  if (pace(percent, resetsAt, cap, now).delta > AHEAD_BY) return 'run'
  return 'walk'
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const pad = (n: number) => String(n).padStart(2, '0')

/** "Thu 09:00", in the engine's local time. */
export function resetLabel(resetsAt: string): string {
  const d = new Date(resetsAt)
  if (Number.isNaN(d.getTime())) return 'reset time unknown'
  return `${DAYS[d.getDay()]} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function paceLabel(percent: number, resetsAt: string, cap: number, now: number): string {
  if (percent >= cap) return 'past your cap'
  const { delta } = pace(percent, resetsAt, cap, now)
  const pts = Math.round(Math.abs(delta))
  if (pts < 1) return 'on pace'
  return `${pts} ${pts === 1 ? 'pt' : 'pts'} ${delta > 0 ? 'over' : 'under'} pace`
}

/** "41% used · resets Thu 09:00 · 6 pts under pace" */
export function hoverLabel(percent: number, resetsAt: string, cap: number, now: number): string {
  const used = Math.round(percent * 10) / 10
  return `${used}% used · resets ${resetLabel(resetsAt)} · ${paceLabel(percent, resetsAt, cap, now)}`
}

/** Thresholds that apply under this cap: 30, 45, 55 below it, and the cap itself. */
export function thresholds(cap: number): number[] {
  return [...TOAST_AT.filter(t => t < cap), cap]
}

/**
 * The one toast to show for a new reading, or null. Crossing several thresholds
 * at once gives one toast, for the highest; `shown` lists those already toasted
 * this week.
 */
export function toastFor(
  percent: number,
  cap: number,
  shown: readonly number[],
  resetsAt: string,
): { at: number; text: string; crossed: number[] } | null {
  const crossed = thresholds(cap).filter(t => percent >= t && !shown.includes(t))
  if (crossed.length === 0) return null
  const at = crossed[crossed.length - 1] ?? cap
  const text =
    at === cap
      ? `You've reached your ${cap}% cap. The rest of the week is reserve.`
      : `Weekly usage at ${at}%. Resets ${resetLabel(resetsAt)}.`
  return { at, text, crossed }
}

export function parseCap(args: string): number | null {
  const n = Number(args.trim().replace(/%$/, ''))
  if (!Number.isFinite(n) || n < 5 || n > 100) return null
  return Math.round(n)
}
