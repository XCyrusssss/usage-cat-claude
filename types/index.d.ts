/** The last weekly reading: percent of the seven-day window used, and when it resets. */
export type Reading = { percent: number; resetsAt: string; readAt: number }

declare module 'claude-code' {
  interface PluginState {
    'usage-cat': {
      /** The latest seven-day reading, or null before the first one. */
      reading: Reading | null
      /** True while the reading is one saved from an earlier session. */
      isStale: boolean
      /** The personal cap, in percent. */
      cap: number
      /** The clock the pace is measured against, ticked every few minutes. */
      now: number
      /** Where the cat is drawn, eased toward reading.percent. */
      shown: number
    }
  }
}
