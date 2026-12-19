import { expect, test } from 'claude-code/testing'

import { catSvg } from './cat'
import { WEEK_MS, hoverLabel, pace, parseCap, poseFor, thresholds, toastFor } from './logic'

const HOUR = 60 * 60 * 1000
const RESETS = '2026-12-24T09:00:00.000Z'
const start = Date.parse(RESETS) - WEEK_MS
const at = (fraction: number) => start + fraction * WEEK_MS

test('pace: on pace means cap × share of the week gone', () => {
  const mid = pace(30, RESETS, 60, at(0.5))
  expect(mid.expected).toBe(30)
  expect(mid.delta).toBe(0)
})

test('pose: walk, run, look back, sit, sleep', () => {
  expect(poseFor(30, RESETS, 60, at(0.5))).toBe('walk')
  expect(poseFor(36, RESETS, 60, at(0.5))).toBe('run') // 6 pts ahead
  expect(poseFor(35, RESETS, 60, at(0.5))).toBe('walk') // 5 pts ahead: still walking
  expect(poseFor(57, RESETS, 60, at(0.9))).toBe('look') // within 3 of the flag
  expect(poseFor(60, RESETS, 60, at(0.9))).toBe('sit')
  expect(poseFor(72, RESETS, 60, at(0.9))).toBe('sit')
  expect(poseFor(0.5, RESETS, 60, start + 2 * HOUR)).toBe('sleep')
  expect(poseFor(0.5, RESETS, 60, start + 7 * HOUR)).toBe('walk') // six hours have passed
  expect(poseFor(2, RESETS, 60, start + 2 * HOUR)).not.toBe('sleep') // past 1%
})

test('hover reads "% used · reset · pace"', () => {
  const label = hoverLabel(24, RESETS, 60, at(0.5))
  expect(label.startsWith('24% used · resets ')).toBe(true)
  expect(label.endsWith('6 pts under pace')).toBe(true)
  expect(hoverLabel(30, RESETS, 60, at(0.5)).endsWith('on pace')).toBe(true)
  expect(hoverLabel(61, RESETS, 60, at(0.5)).endsWith('past your cap')).toBe(true)
})

test('toasts at 30, 45, 55 and the cap, once each, one at a time', () => {
  expect(thresholds(60)).toEqual([30, 45, 55, 60])
  expect(thresholds(40)).toEqual([30, 40])
  expect(toastFor(29.9, 60, [], RESETS)).toBe(null)
  expect(toastFor(30, 60, [], RESETS)?.at).toBe(30)
  expect(toastFor(31, 60, [30], RESETS)).toBe(null)
  const jump = toastFor(56, 60, [30], RESETS)
  expect(jump?.at).toBe(55)
  expect(jump?.crossed).toEqual([45, 55])
  expect(toastFor(60, 60, [30, 45, 55], RESETS)?.text.includes('60% cap')).toBe(true)
})

test('the cap command takes 5 to 100', () => {
  expect(parseCap('60')).toBe(60)
  expect(parseCap(' 72% ')).toBe(72)
  expect(parseCap('0')).toBe(null)
  expect(parseCap('abc')).toBe(null)
})

test('every pose draws a vector that respects reduced motion', () => {
  for (const pose of ['walk', 'run', 'look', 'sit', 'sleep'] as const) {
    const svg = catSvg(pose)
    expect(svg.startsWith('<svg')).toBe(true)
    expect(svg.includes('prefers-reduced-motion')).toBe(true)
  }
})

test('the band draws the cat from a reading, on every surface', async ($, on) => {
  const nowMs = at(0.5)
  on('command.register', () => ({ value: { command: 'cat-cap' } }))
  on('store.get', () => ({ value: undefined }))
  on('store.set', () => ({ value: undefined }))
  on('clock.now', () => ({ value: nowMs }))
  on('session.usage', () => ({
    value: {
      startedAt: nowMs,
      context: {} as never,
      rateLimits: [{ kind: 'seven_day', percentUsed: 24, resetsAt: RESETS }],
    },
  }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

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

  for (const surface of ['desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...band, surface })
    const cat = await ui.find({ type: 'Svg' })
    expect(String(cat?.props.alt).includes('24% used')).toBe(true)
    expect(String(cat?.props.alt).includes('6 pts under pace')).toBe(true)
    await ui.unmount()
  }

  const term = await $.ui.mount({ ...band, surface: 'terminal' })
  const line = await term.find({ type: 'Text', text: /⚑/ })
  expect(line?.text.includes('ᓚᘏᗢ')).toBe(true)
  await term.unmount()
})
