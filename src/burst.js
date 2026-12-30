// Says whether a watched light was a burst, and measures it.

export const RAYS = 24 // directions around a burst
export const DYE = 4 // the colours are kept for every 4 pixels of a direction

const TAUS = [0.12, 0.2, 0.33, 0.55, 0.9, 1.5]
// How far the stars are after t seconds, as a part of the way after one second: the drag of the
// air slows them down, so the curve is a logarithm. A small tau means a hard brake.
export const run = (t, tau) => t <= 0 ? 0 : Math.log(1 + t / tau) / Math.log(1 + 1 / tau)

const RAY_X = Array.from({ length: RAYS }, (_, s) => Math.cos(s * 2 * Math.PI / RAYS))
const RAY_Y = Array.from({ length: RAYS }, (_, s) => -Math.sin(s * 2 * Math.PI / RAYS))

export function firstLook(watch) {
  const look = grow(watch)
  watch.look = look
  const sides = look ? look.sides.filter(s => s.fit > 0.4).map(s => s.size).sort((a, b) => a - b) : []
  if (!look || look.fit < 0.15 || sides.length < 3) { watch.over = watch.poor = true; return }
  watch.size = Math.max(6 * watch.unit, sides[Math.floor(sides.length * 0.85)])
  watch.tau = look.tau
}

export function judge(watch, look = watch.poor ? null : grow(watch)) {
  if (!look) return null
  const burst = { time: watch.time, x: watch.x, y: watch.y, ...look, rise: watch.seed.rise, start: startsSmall(watch), watch }
  burst.points = points(burst, watch.cone)
  return burst
}

// A burst starts at one point. When all stars of an old one change their colour, the new light
// is everywhere at once. This is the part of the first light that is near the middle.
function startsSmall({ rays, unit, time }) {
  let near = 0, all = 0
  for (const { time: now, ray, far } of rays) {
    const age = now - time
    if (age > 0.05) break
    const front = (9 + 120 * age) * unit
    for (let s = 0; s < RAYS; s++) for (let r = 0; r < Math.min(far, 45 * unit); r++) {
      const v = ray[s * far + r]
      if (v < 14) continue
      all += v
      if (r < front) near += v
    }
  }
  return all ? near / all : 0
}

// How much speaks for a burst; above 0 it is one. The numbers were learned from real films (nine, with
// lamps, lit smoke, swings and crowds) and from evenings made by the program in test/, other ones than
// those of the test. `cone`: how its light arrived, see arrive.js.
function points({ rise, fit, top, lean, start }, { value, on, restless, before }) {
  return 2.2 * Math.log(rise / 30) + 3.35 * fit + 4.4 * top - 0.85 * lean + 0.3 * Math.min(0.9, start) + 3.2 * value +
    0.33 * Math.log((restless + 15) / (on + 15)) - 1.9 * Math.log(1 + before / 300) - 8.15
}

// What measuring needs later, and not more: about 30 pictures a second, and the colours added up
// in steps of a tenth of a second.
export function pack({ rays, unit, width, height }) {
  const views = [], dyes = []
  for (const { time, far, fine, low, sparks, dye } of rays) {
    if (!views.length || time - views.at(-1).time > 0.025) views.push({ time, far, fine, low, sparks })
    const wide = Math.ceil(far / DYE), last = dyes.at(-1)
    if (last && time - last.time < 0.095 && wide <= last.wide) {
      for (let s = 0; s < RAYS; s++) for (let c = 0; c < 3 * wide; c++) last.dye[s * last.wide * 3 + c] += dye[s * wide * 3 + c]
    } else dyes.push({ time, wide, dye })
  }
  return { rays: views, dyes, unit, width, height }
}

// Two seeds of one burst: at the same moment, and one inside of the other.
export function twins(a, b, unit) {
  const late = Math.abs(a.time - b.time), away = Math.hypot(a.x - b.x, a.y - b.y) / unit
  return (late < 0.12 && away < 60) || (late < 0.25 && away < Math.max(40, 0.7 * a.size / unit, 0.7 * b.size / unit))
}

// Light inside of a burst that opened a moment ago is mostly its own: stars that crackle, or change
// their colour. The weaker it is beside the flash of that burst, the more has to speak for a new one.
export function shaded(b, others, unit) {
  let least = 0
  for (const a of others) {
    const late = b.time - a.time
    if (late < 0.25 || late > 1.8 || Math.hypot(a.x - b.x, a.y - b.y) > 0.9 * Math.max(30 * unit, a.size)) continue
    least = Math.max(least, 3 * Math.log(a.rise / b.rise))
  }
  return b.points - least
}

// Every burst once.
export function alone(bursts, unit) {
  const best = [], out = []
  for (const b of [...bursts].sort((p, q) => q.points - p.points)) if (!best.some(a => twins(a, b, unit))) best.push(b)
  for (const b of best.sort((p, q) => p.time - q.time)) { const points = shaded(b, out, unit); if (points > 0) out.push({ ...b, points }) }
  return out
}

export function grow(watch) {
  const { rays, reach, unit, x, y, width, height } = watch
  const ages = rays.map(r => r.time - watch.time)
  const picked = pick(rays, ages)
  if (picked.length < 3) return null
  // The first moments say most: later a burst hardly grows any more.
  const weights = picked.map(k => 1 / (0.15 + ages[k])), all = weights.reduce((a, b) => a + b, 0)
  const edges = picked.map((k, i) => edgeMap(rays[k], reach, unit, weights[i] / all))

  const sizes = []
  for (let a = 4 * unit; a < reach - 2; a *= 1.06) sizes.push(a)
  let best = null
  for (const tau of TAUS) {
    const steps = picked.map(k => run(ages[k] + 0.01, tau))
    let total = 0
    const sides = []
    for (let s = 0; s < RAYS; s++) {
      let top = 0, size = 0
      for (const a of sizes) {
        let sum = 0
        for (let k = 0; k < edges.length; k++) {
          const r = Math.round(a * steps[k])
          if (r < reach) sum += edges[k][s * reach + r]
        }
        if (sum > top) { top = sum; size = a }
      }
      sides.push({ fit: top, size })
      total += top
    }
    if (!best || total > best.total) best = { total, tau, sides }
  }
  // How far the picture goes on each side.
  best.sides.forEach((side, s) => {
    side.room = Math.min(RAY_X[s] > 0.01 ? (width - x) / RAY_X[s] : RAY_X[s] < -0.01 ? -x / RAY_X[s] : Infinity, RAY_Y[s] > 0.01 ? (height - y) / RAY_Y[s] : RAY_Y[s] < -0.01 ? -y / RAY_Y[s] : Infinity)
  })

  const seen = best.sides.filter(s => s.size === 0 || s.room > Math.max(0.8 * s.size, 8 * unit))
  const mean = (list, key) => list.reduce((sum, s) => sum + key(s), 0) / (list.length || 1)
  const order = [...seen].sort((a, b) => b.fit - a.fit)
  const half = order.slice(0, Math.max(4, Math.round(order.length / 2)))
  let ax = 0, ay = 0, sum = 0
  best.sides.forEach((side, s) => { if (!seen.includes(side)) return; ax += side.fit * RAY_X[s]; ay += side.fit * RAY_Y[s]; sum += side.fit })
  const strong = half.map(s => s.size).sort((a, b) => a - b)
  let leanX = 0, leanY = 0
  best.sides.forEach((side, s) => { leanX += 2 * side.fit * side.size * RAY_X[s] / (sum || 1); leanY += 2 * side.fit * side.size * RAY_Y[s] / (sum || 1) })
  return {
    leanX, leanY,
    fit: mean(seen, s => s.fit), top: mean(half, s => s.fit), lean: sum ? Math.hypot(ax, ay) / sum : 1,
    tau: best.tau, sides: best.sides, size: strong[Math.floor(strong.length / 2)],
  }
}

function pick(rays, ages) {
  // Up to 20 pictures of the first 1.2 seconds, while there is light.
  const out = []
  let most = 0
  for (let k = 0; k < rays.length && ages[k] < 1.2; k++) if (ages[k] > 0.1) most = Math.max(most, rays[k].sum) // before that it can be a flash
  for (let k = 0; k < rays.length; k++) if (ages[k] >= 0.02 && ages[k] < 1.2 && rays[k].sum > most * 0.12) out.push(k)
  if (out.length <= 20) return out
  return Array.from({ length: 20 }, (_, i) => out[Math.round(i * (out.length - 1) / 19)])
}

function edgeMap({ ray, far }, reach, unit, weight) {
  // How strongly the light ends at each distance: bright here, dark a little further out.
  const out = new Float32Array(RAYS * reach)
  const from = Math.round(4 * unit), to = Math.round(7 * unit)
  for (let s = 0; s < RAYS; s++) for (let r = 2; r < far - from; r++) {
    const at = s * far + r
    const here = Math.max(ray[at - 1], ray[at], ray[at + 1])
    if (here < 12) continue
    let beyond = 0
    for (let q = at + from, end = Math.min((s + 1) * far - 1, at + to); q <= end; q++) if (ray[q] > beyond) beyond = ray[q]
    const v = (here - beyond - 8) / 30
    out[s * reach + r] = v < 0 ? 0 : v > 1 ? weight : v * weight
  }
  return out
}
