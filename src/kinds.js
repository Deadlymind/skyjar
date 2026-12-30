// Says what kind a burst was (round, ring, willow, palm, crackling) and which colours it had.
// Needs the looks from shape.js.

import { RAYS, DYE, run } from './burst.js'
import { SIDES, UX, UY, covers, cut, discs, lightAt, middle, starsOf } from './shape.js'
import { MEAN, SPREAD, WEIGHTS } from './taught.js'

export const KINDS = ['round', 'ring', 'willow', 'palm', 'crackling']

export function kindOf(look) {
  if (!look.ball) return { kind: 'round', sure: 0.3 } // the film ended at once: too little to see
  const x = traits(look), z = [1]
  x.forEach((v, i) => { const d = Number.isFinite(v) ? cut((v - MEAN[i]) / SPREAD[i], -3, 3) : 0; z.push(d, d * d - 1) })
  const points = WEIGHTS.map(w => z.reduce((sum, v, i) => sum + v * w[i], 0)), top = Math.max(...points)
  const all = points.reduce((sum, p) => sum + Math.exp(p - top), 0)
  return { kind: KINDS[points.indexOf(top)], sure: 1 / all }
}

// What tells the kinds apart, as numbers. The weights for them in taught.js were learned on
// evenings of the program in test/, other ones than those of the test.
export function traits(look) {
  const { unit, end, tau, light, views, ring, ball } = look
  const or = (v, other) => Number.isFinite(v) ? v : other
  const front = age => (ball + 1.6 * unit) * run(Math.min(age, end), tau) / run(end, tau)
  const late = spread(views.filter(v => v.age > 0.5 * end && v.age < 0.95 * end), 10)

  // Few stars or many at the front? How bright is the way behind them, and is it dark there?
  const arms = [], trails = [], gaps = []
  for (const v of late) {
    const R = front(v.age), live = discs(look, v.time), hidden = (f, r) => live.length && covers(live, UX[f] * r, UY[f] * r)
    let open = 0, have = 0
    for (let f = 0; f < SIDES; f++) {
      const stars = starsOf(v, f, unit), from = f * v.far
      if (R >= 6 * unit && !hidden(f, R)) {
        open++
        const tip = stars.find(s => s.r > 0.72 * R && s.r < 1.35 * R)
        if (tip) {
          have++
          let sum = 0, n = 0
          for (let r = Math.round(0.35 * R); r < 0.7 * R; r++) { sum += v.ray[from + r]; n++ }
          trails.push(n ? sum / n / tip.level : 0)
        }
      }
      const outer = stars.find(s => s.r < 1.3 * R && !hidden(f, s.r))
      if (outer && outer.r >= 9 * unit) {
        let low = 255
        for (let r = Math.round(0.3 * outer.r); r < 0.8 * outer.r; r++) low = Math.min(low, v.ray[from + r])
        gaps.push(low / outer.level)
      }
    }
    if (open > 10) arms.push(have / open)
  }

  const sparks = look.rays.filter(v => v.time - look.time >= 0.85 * end && v.time - look.time < end + 0.9)
  const falls = look.rays.filter(v => v.time - look.time > 0.75 * end && v.time - look.time < end).map(v => v.low)
  const early = cracks(look, front, 0.25, 0.65 * end), last = cracks(look, front, 0.8 * end, end), after = cracks(look, front, end + 0.02, end + 0.6)
  const { white, warm } = look.colours
  return [
    Math.log(1 + or(after, or(last, or(early, 1)))), // it still cracks when the stars are out
    or((lightAt(light, end + 0.3) ?? light.at(-1)?.level) / Math.max(0.01, lightAt(light, end - 0.15)), 0.5), // trails glow on
    or(middle(arms), 0.5),
    Math.log(end),
    ring?.inside ?? 0.8,
    gaps.length > 8 ? gaps.reduce((a, b) => a + b) / gaps.length : 0.3,
    ring ? ring.on / (ring.on + ring.inside + 0.1) : 0.4,
    sparks.length ? Math.log(1 + sparks.reduce((sum, v) => sum + v.sparks, 0) / sparks.length) : 0,
    warm, white,
    or(middle(falls) / Math.max(6 * unit, ball), 0),
    or(middle(trails), 0.4),
    Math.log(Math.max(4, ball / unit)),
    Math.log(tau),
    ring?.flat ?? 0.85,
    ring?.beyond ?? 0.05,
  ]
}

const spread = (list, n) => list.length <= n ? list : Array.from({ length: n }, (_, i) => list[Math.round(i * (list.length - 1) / (n - 1))])

// Light that is gone in the next picture, inside of this burst and where no other one is.
function cracks(look, front, from, to) {
  const { unit, views } = look
  let sum = 0, n = 0
  views.forEach((v, k) => {
    if (v.age < from || v.age >= to || !views[k + 1]) return
    const R = Math.min(v.far - 1, 1.12 * front(v.age) + 3 * unit), live = discs(look, v.time, 1.3), all = SIDES * R * R / 2
    let have = 0, open = 0
    for (let f = 0; f < SIDES; f++) for (let r = Math.round(3 * unit); r < R; r++) {
      if (live.length && covers(live, UX[f] * r, UY[f] * r)) continue
      open += r
      if (v.fine[f * v.far + r] - v.ray[f * v.far + r] > 60) have++
    }
    if (open < 0.15 * all) return
    sum += have / (open / all); n++
  })
  return n > 1 ? sum / n : NaN
}

// ---- colours

// The light that is not covered by others, sorted by hue. The answer: `list` [{ hue, share }]
// with the strongest first (hue null: white), and the shares of white and of warm light.
export function coloursOf(look) {
  const { unit, end, size, tau, ball } = look, bins = new Float64Array(72)
  let white = 0, warm = 0, all = 0
  if (!ball) return { list: [], white: 0.3, warm: 0.3 }
  for (const { time, wide, dye } of look.burst.watch.dyes) {
    const age = time - look.time
    if (age < 0.15 || age > end + 0.1) continue
    const live = discs(look, time), R = 1.12 * size * run(age, tau) + 3 * unit
    for (let s = 0; s < RAYS; s++) for (let c = 0; c < wide; c++) {
      const r = (c + 0.5) * DYE, i = (s * wide + c) * 3, x = dye[i], y = dye[i + 1], z = dye[i + 2], most = Math.max(x, y, z)
      if (r > R) break
      if (most < 0.02 || (live.length && covers(live, UX[2 * s] * r, UY[2 * s] * r))) continue
      all += most
      const { hue, strength } = hueOf(x, y, z)
      if (1 - (1 - strength) ** 2 < 0.4) { white += most; continue }
      bins[Math.floor(hue / 5) % 72] += most * Math.min(1, (1 - (1 - strength) ** 2) / 0.8)
      if (hue > 18 && hue < 60) warm += most
    }
  }
  if (!all) return { list: [], white: 0.3, warm: 0.3 }
  const near = i => { let sum = 0; for (let d = -4; d <= 4; d++) sum += bins[(i + d + 72) % 72] * Math.exp(-d * d / 6); return sum }
  const smooth = Array.from(bins, (_, i) => near(i)), list = []
  for (let n = 0; n < 3; n++) {
    let top = -1
    for (let i = 0; i < 72; i++) if ((top < 0 || smooth[i] > smooth[top]) && !list.some(p => Math.abs(((i - p.at + 108) % 72) - 36) < 8)) top = i
    if (top < 0 || !smooth[top]) break
    let X = 0, Y = 0, sum = 0
    for (let d = -4; d <= 4; d++) {
      const i = (top + d + 72) % 72, a = (5 * i + 2.5) * Math.PI / 180
      X += Math.cos(a) * bins[i]; Y += Math.sin(a) * bins[i]; sum += bins[i]
    }
    list.push({ at: top, hue: (Math.atan2(Y, X) * 180 / Math.PI + 360) % 360, share: sum / all })
  }
  const main = white > 0.5 * all || !list.length ? [{ hue: null, share: white / all }] : []
  const rest = list.filter(p => p.share > 0.12).map(({ hue, share }) => ({ hue, share }))
  if (!main.length && white > 0.2 * all) rest.push({ hue: null, share: white / all })
  return { list: [...main, ...rest.sort((a, b) => b.share - a.share)], white: white / all, warm: warm / all }
}

function hueOf(r, g, b) {
  const high = Math.max(r, g, b), d = high - Math.min(r, g, b)
  if (d <= 0) return { hue: 0, strength: 0 }
  const h = high === r ? ((g - b) / d + 6) % 6 : high === g ? (b - r) / d + 2 : (r - g) / d + 4
  return { hue: 60 * h, strength: d / high }
}
