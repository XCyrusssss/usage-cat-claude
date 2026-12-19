// The cat, drawn as one small vector per pose. Facing right, ground at y=21.
// An orange tabby with a cream muzzle, pink nose and eyes squeezed shut in a
// contented squint, two swords crossed on its back: hilts over the shoulders,
// blades hidden behind the body.

import type { Pose } from './logic'

/** The drawing's own units. */
const VIEW_W = 36
const VIEW_H = 22
const FLAG_VIEW_W = 10
const FLAG_VIEW_H = 16

/** Drawn size in CSS pixels: three quarters of the drawing, for a thin band. */
export const CAT_W = 27
export const CAT_H = 16.5
export const FLAG_W = 7
export const FLAG_H = 11

/** A warm neutral that holds up on light and dark themes alike. */
const INK = '#9a6a45'
const FUR = '#eaa262'
const CREAM = '#f7e7d0'
const STRIPE = '#c4793b'
const PINK = '#e9a3a0'
const STEEL = '#cfcac1'
const HILT = '#4f4a44'
const FLAG_INK = '#c96f4a'

const HEAD =
  'M25 8C25 5.4 26.6 4.2 28.4 4L28.9 1.6L30.9 3.9C31.6 3.9 32.3 4.1 32.9 4.4L34.7 2.3L34.9 5.5C35.5 6.3 35.7 7.3 35.3 8.4C34.7 10.3 32.7 11.2 30.4 11.2C27.5 11.2 25 10.3 25 8Z'

// Easing in every loop: a long, soft in-out, never linear.
const EASE = 'cubic-bezier(.45,.05,.35,1)'

const style = (css: string) =>
  `<style>` +
  `.k{transform-box:fill-box}` +
  css +
  `@media (prefers-reduced-motion:reduce){*{animation:none}}` +
  `</style>`

const svg = (body: string, css: string, opacity: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${CAT_W}" height="${CAT_H}" viewBox="0 0 ${VIEW_W} ${VIEW_H}" fill="${FUR}" stroke="${INK}" stroke-width=".9" stroke-linejoin="round" stroke-linecap="round" opacity="${opacity}">` +
  style(css) +
  body +
  `</svg>`

/** A tail as a white stroke with an outline: the outline drawn wide, the fur on top. */
const tail = (d: string, cls = 'tail') =>
  `<g class="k ${cls}" fill="none">` +
  `<path d="${d}" stroke-width="2.8"/>` +
  `<path d="${d}" stroke="${FUR}" stroke-width="1.2"/>` +
  `</g>`

/** One sword: an outlined steel blade from `tip` to the guard, then a dark hilt. */
function sword(tip: [number, number], guard: [number, number], end: [number, number]): string {
  const [tx, ty] = tip
  const [gx, gy] = guard
  const [ex, ey] = end
  const len = Math.hypot(gx - tx, gy - ty) || 1
  const px = ((gy - ty) / len) * 1.25
  const py = (-(gx - tx) / len) * 1.25
  return (
    `<path d="M${tx} ${ty}L${gx} ${gy}" fill="none" stroke-width="1.9"/>` +
    `<path d="M${tx} ${ty}L${gx} ${gy}" fill="none" stroke="${STEEL}" stroke-width=".9"/>` +
    `<path d="M${gx - px} ${gy - py}L${gx + px} ${gy + py}" stroke="${HILT}" stroke-width="1.3"/>` +
    `<path d="M${gx} ${gy}L${ex} ${ey}" stroke="${HILT}" stroke-width="1.5"/>` +
    `<circle cx="${ex}" cy="${ey}" r=".55" fill="${FLAG_INK}" stroke="none"/>`
  )
}

/** Two swords crossed in an X on the back, the crossing hidden by the body. */
const swords = (transform = '') =>
  `<g${transform ? ` transform="${transform}"` : ''}>` +
  sword([10.5, 12.5], [19.2, 3.8], [21.4, 1.6]) +
  sword([20.5, 12.5], [11.8, 3.8], [9.6, 1.6]) +
  `</g>`

/** The head, with its squint, nose, muzzle, inner ears and forehead stripes. */
const head = (transform = '') =>
  `<g${transform ? ` transform="${transform}"` : ''}>` +
  `<path d="${HEAD}"/>` +
  `<path d="M29 3.2L29.2 2.5L30.2 3.7Z M33.6 4.3L34.5 3.2L34.6 4.9Z" fill="${PINK}" stroke="none"/>` +
  `<ellipse cx="33.3" cy="9.1" rx="2.1" ry="1.45" fill="${CREAM}" stroke="none"/>` +
  `<path d="M29.7 4.7L30 5.7M30.9 4.5L31 5.6M32.1 4.7L31.9 5.7" fill="none" stroke="${STRIPE}" stroke-width=".6"/>` +
  `<path d="M30.3 7.4Q31.2 6.5 32.1 7.4" fill="none" stroke-width=".75"/>` +
  `<circle cx="35" cy="8" r=".6" fill="${PINK}" stroke="none"/>` +
  `</g>`

/** Tabby stripes across the back, drawn over the body. */
const stripes = (d: string) =>
  `<path d="${d}" fill="none" stroke="${STRIPE}" stroke-width=".85"/>`
const BACK_STRIPES = 'M13.6 7.7Q14.3 9.1 13.9 10.4M16.8 7.2Q17.5 8.8 17.1 10.1M20 7.3Q20.6 8.8 20.2 10'

/** Walking and running share one body; running is a longer, quicker stride. */
function gait(isRunning: boolean): { body: string; css: string } {
  const d = isRunning ? 0.46 : 0.96
  const a = isRunning ? 30 : 17
  const leg = (x: number, cls: string) =>
    `<rect class="k ${cls}" x="${x}" y="13.5" width="2.1" height="7.6" rx="1.05"/>`
  const body =
    leg(10, 'a') + leg(13.4, 'b') + leg(21.2, 'b') + leg(24.4, 'a') +
    `<g class="k bob">` +
    swords() +
    tail('M9 10.4C5.6 10 3.4 7.6 3.9 3.8') +
    `<path d="M8 11.2C8 8.3 12 7.1 18 7.1C23.4 7.1 26.2 8.2 27 10.2C27.9 13.1 25.8 15.2 21 15.2L12.2 15.2C9.4 15.2 8 13.6 8 11.2Z"/>` +
    stripes(BACK_STRIPES) +
    head() +
    `</g>`
  const css =
    `.a,.b{transform-origin:50% 0;animation:s ${d}s ${EASE} infinite}` +
    `.b{animation-delay:-${d / 2}s}` +
    `@keyframes s{0%,100%{transform:rotate(${a}deg)}50%{transform:rotate(-${a}deg)}}` +
    `.bob{animation:b ${d / 2}s ${EASE} infinite alternate}` +
    `@keyframes b{to{transform:translateY(-.5px)}}` +
    `.tail{transform-origin:100% 100%;animation:t ${isRunning ? 0.9 : 2.6}s ${EASE} infinite alternate}` +
    (isRunning
      ? `@keyframes t{from{transform:rotate(-52deg)}to{transform:rotate(-44deg)}}`
      : `@keyframes t{from{transform:rotate(-6deg)}to{transform:rotate(8deg)}}`)
  return { body, css }
}

/** Standing at the flag, head turned back over the shoulder, tail flicking. */
function look(): { body: string; css: string } {
  const leg = (x: number) => `<rect x="${x}" y="13.5" width="2.1" height="7.6" rx="1.05"/>`
  const body =
    leg(10) + leg(13.4) + leg(21.2) + leg(24.4) +
    swords() +
    tail('M9 10.4C5.6 10 3.4 7.6 3.9 3.8') +
    `<path d="M8 11.2C8 8.3 12 7.1 18 7.1C23.4 7.1 26.2 8.2 27 10.2C27.9 13.1 25.8 15.2 21 15.2L12.2 15.2C9.4 15.2 8 13.6 8 11.2Z"/>` +
    stripes(BACK_STRIPES) +
    `<g class="k head">${head('translate(55.6 0) scale(-1 1)')}</g>`
  const css =
    `.tail{transform-origin:100% 100%;animation:t 1.8s ${EASE} infinite}` +
    `@keyframes t{0%,70%,100%{transform:rotate(0)}80%{transform:rotate(14deg)}90%{transform:rotate(-4deg)}}` +
    `.head{transform-origin:50% 100%;animation:h 4.8s ${EASE} infinite}` +
    `@keyframes h{0%,100%{transform:rotate(0)}50%{transform:rotate(-5deg)}}`
  return { body, css }
}

/** Sitting upright on the reserve box, tail curled round the paws, breathing. */
function sit(): { body: string; css: string } {
  const body =
    tail('M11 20.6C7 21.1 4.6 19.8 5 17') +
    `<g class="k breath">` +
    swords('translate(0.5 4.4)') +
    `<path d="M12.4 21.2C10.2 21.2 9.1 19.3 9.6 16.2C10.2 12.4 13.2 10.2 17.2 10.2C20.2 10.2 22.2 12.2 22.2 15.2L22.2 21.2Z"/>` +
    stripes('M11.6 13.4Q12.8 14.2 12.6 15.8M13.6 11.6Q14.8 12.6 14.6 14.2') +
    `<path d="M18.2 12.2C20.4 11 23.4 11.2 23.8 13.4L23.8 21.2L20.8 21.2L20.8 16.4Z" fill="${CREAM}"/>` +
    head('translate(-9.2 0)') +
    `</g>`
  const css =
    `.breath{transform-origin:50% 100%;animation:br 3.4s ${EASE} infinite alternate}` +
    `@keyframes br{to{transform:scale(1.02,1.035)}}` +
    `.tail{transform-origin:100% 50%;animation:t 5s ${EASE} infinite}` +
    `@keyframes t{0%,80%,100%{transform:rotate(0)}88%{transform:rotate(-10deg)}}`
  return { body, css }
}

/** Curled into a loaf, head tucked, a slow breath. */
function sleep(): { body: string; css: string } {
  const body =
    swords('translate(1 6.2)') +
    `<g class="k breath">` +
    `<path d="M7.4 21.2C5.6 21.2 4.6 19.7 5 17.4C5.9 13 11.2 11 18 11C24.8 11 29.6 13.4 30 17.6C30.2 20 29.1 21.2 27.4 21.2Z"/>` +
    stripes('M11.4 11.6Q12.1 13.2 11.7 14.6M15 11.1Q15.7 12.8 15.3 14.2M18.6 11.1Q19.2 12.7 18.8 14') +
    head('translate(-3.2 7.4) scale(.86)') +
    `</g>` +
    tail('M27.6 20.8C31 20.9 33 19.3 32.2 16.8', 'rest')
  const css =
    `.breath{transform-origin:50% 100%;animation:br 4.2s ${EASE} infinite alternate}` +
    `@keyframes br{to{transform:scale(1.015,1.05)}}`
  return { body, css }
}

// One string per pose: a redraw hands the surface the same markup, so the
// animation is not restarted mid-step by a glide or a clock tick.
const drawn = new Map<string, string>()

export function catSvg(pose: Pose, isStale = false): string {
  const key = `${pose}:${isStale ? 1 : 0}`
  const hit = drawn.get(key)
  if (hit) return hit
  const made = draw(pose, isStale)
  drawn.set(key, made)
  return made
}

function draw(pose: Pose, isStale: boolean): string {
  const part =
    pose === 'walk' ? gait(false)
    : pose === 'run' ? gait(true)
    : pose === 'look' ? look()
    : pose === 'sit' ? sit()
    : sleep()
  return svg(part.body, part.css, isStale ? 0.45 : 1)
}

/** A thin pennant on a hairline pole, swaying a little. */
let flag: string | undefined
export function flagSvg(): string {
  flag ??=
    `<svg xmlns="http://www.w3.org/2000/svg" width="${FLAG_W}" height="${FLAG_H}" viewBox="0 0 ${FLAG_VIEW_W} ${FLAG_VIEW_H}">` +
    style(
      `.f{transform-origin:0 50%;animation:w 3.2s ${EASE} infinite alternate}` +
        `@keyframes w{to{transform:skewY(-6deg) scaleX(.92)}}`,
    ) +
    `<rect x="0.6" y="1" width="1.1" height="15" rx=".55" fill="${INK}"/>` +
    `<path class="k f" d="M1.7 1.4L8.8 3.8L1.7 6.4Z" fill="${FLAG_INK}"/>` +
    `</svg>`
  return flag
}

/** Plain ASCII for terminals whose fonts lack the syllabics below. */
export const CAT_ASCII: Record<Pose, string> = {
  walk: '=^.^=',
  run: '=^o^=',
  look: '=^.^?',
  sit: '=^_^=',
  sleep: '=-.-=',
}

/** Glyphs for the terminal, where there is no vector drawing. */
export const CAT_GLYPH: Record<Pose, string> = {
  walk: 'ᓚᘏᗢ',
  run: 'ᓚᘏᗢ',
  look: 'ᗢᘏᓗ',
  sit: 'ᓚᘏᗢ',
  sleep: '◠ᘏ◠',
}
