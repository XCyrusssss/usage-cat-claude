/** The last weekly reading: percent of the seven-day window used, and when it resets. */
export type Reading = { percent: number; resetsAt: string; readAt: number }

/** One point of usage history, for the forecast. */
export type Sample = { t: number; p: number }

declare module 'claude-code' {
  interface PluginState {
    'usage-cat': {
      /** The latest seven-day reading, or null before the first one. */
      reading: Reading | null
      /** True while the reading is one saved from an earlier session. */
      isStale: boolean
      /** The cap in use, in percent: /cat-cap's value, else the setting. */
      cap: number
      /** The clock the pace is measured against, ticked every few minutes. */
      now: number
      /** Where the cat is drawn, eased toward reading.percent. */
      shown: number
      /** The five-hour window's percent used, or null without a reading. */
      fiveHour: number | null
      /** Recent readings on this machine, oldest first, for the forecast. */
      samples: Sample[]
    }
  }
}
