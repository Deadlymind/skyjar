// Measures the found bursts from their rays: how long they burned, how wide they were and how
// fast they opened.
//
// 1. How long: the light inside of a burst, followed only over places that no other burst
//    covers. It ends where this light falls away.
// 2. How wide: in every picture the outermost star is looked up in 24 ways around the middle.
//    Other bursts, sparks and old embers disturb this only for a while, so the size is the curve
//    that most pictures agree with: r(t) = size * run(t, tau).
//
// Rays are kept in 48 directions: number 0 and 1 lie on both sides of "to the right".

import { RAYS, run } from './burst.js'

export const SIDES = 2 * RAYS
const TURN = Math.PI / RAYS
export const UX = Array.from({ length: SIDES }, (_, f) => Math.cos((f - 0.5) * TURN))
export const UY = Array.from({ length: SIDES }, (_, f) => -Math.sin((f - 0.5) * TURN))
const TAUS = [0.06, 0.1, 0.16, 0.25, 0.4, 0.62, 1, 1.6, 4]
export const WAYS = 24
const NEAR = Array.from({ length: WAYS }, (_, w) => { // the fine directions that can hold the outermost star of a way
  const list = []
  for (let f = 0; f < SIDES; f++) {
    const c = Math.cos((f - 0.5) * TURN - w * 2 * Math.PI / WAYS)
    if (c > 0.55) list.push([f, c])
  }
  return list
})

export function part(list, p) {
  const a = list.filter(v => v === v).sort((q, r) => q - r)
  return a.length ? a[Math.round(p * (a.length - 1))] : NaN
}
const cut = (v, low, high) => v < low ? low : v > high ? high : v

export function measure(bursts) {
  const looks = bursts.map(burst => ({ burst, unit: burst.watch.unit, x: burst.x, y: burst.y, time: burst.time, first: burst.size, brake: burst.tau, end: 1.5 }))
  const near = look => looks.filter(o => o !== look && Math.hypot(o.x - look.x, o.y - look.y) < 230 * look.unit && Math.abs(o.time - look.time) < 7)
  // Twice: the second time it is known when the others were over.
  for (let turn = 0; turn < 2; turn++) {
    const ends = looks.map(look => { look.light = ownLight(look, near(look)); return lastLight(look.light) })
    looks.forEach((look, i) => { look.end = turn ? ends[i] : Math.min(ends[i], 2.5) })
  }
  for (const look of looks) Object.assign(look, size(look, near(look)))
  return looks
}

// ---- how long

// The discs of other bursts in one moment, seen from the middle of this one.
export function discs(look, others, time) {
  const list = []
  for (const o of others) {
    const age = time - o.time
    if (age < -0.05 || age > o.end + 0.5) continue
    list.push([o.x - look.x, o.y - look.y, (1.1 * o.first * run(Math.min(age, o.end) + 0.05, o.brake) + 4 * o.unit) ** 2])
  }
  return list
}
export const covers = (list, x, y) => {
  for (const [a, b, r] of list) if ((x - a) * (x - a) + (y - b) * (y - b) < r) return true
  return false
}

function ownLight(look, others) {
  const { burst: { watch: { rays } }, unit } = look, out = []
  let old = null, level = 1
  for (const v of rays) {
    const age = v.time - look.time, { far, fine } = v
    if (age < 0.05) continue
    const front = Math.min(far - 1, Math.floor(1.1 * look.first * run(Math.min(age, look.end) + 0.05, look.brake) + 4 * unit))
    const live = discs(look, others, v.time), open = new Uint8Array(SIDES * far)
    for (let f = 0; f < SIDES; f++) for (let r = 0; r <= front; r++) open[f * far + r] = live.length && covers(live, UX[f] * r, UY[f] * r) ? 0 : 1
    if (old) {
      let now = 0, then = 0, n = 0
      const end = Math.min(front + 1, old.far)
      for (let f = 0; f < SIDES; f++) for (let r = 0, i = f * far, j = f * old.far; r < end; r++, i++, j++) {
        if (!open[i] || !old.open[j]) continue
        n++; now += fine[i]; then += old.fine[j]
      }
      const seen = n / (SIDES * end)
      if (seen > 0.12 && then > 0) level *= cut((now + 30) / (then + 30), 0.2, 3)
      out.push({ age, level, seen })
    }
    old = { fine, far, open }
  }
  return out
}

function lastLight(light) {
  if (light.length < 4) return 1.2
  const last = light.at(-1).age
  const at = age => {
    const i = light.findIndex(p => p.age >= age)
    return i < 0 ? null : part(light.slice(Math.max(0, i - 1), i + 2).map(p => p.level), 0.5)
  }
  for (const p of light) {
    if (p.age < 0.45) continue
    const now = at(p.age), next = at(p.age + 0.35)
    if (next === null) return last // the film or the view ends while it burns
    if (next > 0.82 * now) continue
    const later = at(p.age + 0.7)
    if (later !== null && later > 0.92 * next && next > 0.6 * now) continue // a step down, not the end
    return light.find(o => o.age > p.age && o.level < 0.7 * now)?.age ?? last
  }
  return last
}

// ---- how wide

// Sparks and cracks are in one picture only, stars in many: keep what the next picture has too.
function lasting({ time, burst: { watch: { rays } } }) {
  return rays.map((v, k) => {
    const next = rays[k + 1] && rays[k + 1].time - v.time < 0.1 ? rays[k + 1] : null, { far, fine } = v
    const ray = new Uint8Array(fine.length)
    let pops = 0
    for (let f = 0, i = 0; f < SIDES; f++) for (let r = 0; r < far; r++, i++) {
      if (!next || !fine[i]) { ray[i] = fine[i]; continue }
      const from = f * next.far
      let most = 0
      for (let q = r ? r - 1 : 0; q <= r + 2 && q < next.far; q++) if (next.fine[from + q] > most) most = next.fine[from + q]
      ray[i] = fine[i] < most ? fine[i] : most
      if (fine[i] - ray[i] > 60) pops++
    }
    return { age: v.time - time + 0.01, time: v.time, far, ray, pops }
  })
}

// The outermost stars of one fine direction, from outside to inside.
const WEAK = 28
function tipsOf({ far, ray }, f, unit) {
  const from = f * far, wide = Math.max(3, 5 * unit), list = []
  for (let r = far - 2; r > 1 && list.length < 4; r--) {
    if (ray[from + r] < WEAK) continue
    let top = ray[from + r], at = r
    for (let q = r; q > 1 && q > r - wide; q--) if (ray[from + q] > top) { top = ray[from + q]; at = q }
    let edge = at
    while (edge < far - 1 && ray[from + edge + 1] > 0.5 * top) edge++
    list.push(edge)
    r = at
    while (r > 1 && ray[from + r] > 0.5 * top) r--
  }
  return list
}

function size(look, others) {
  const { unit, end } = look
  const all = look.views = lasting(look), views = all.filter(v => v.age > 0.1 && v.age < end + 0.05)
  if (views.length < 3) return { points: 0 }
  // How far is the outermost star on every way, and how much is this worth?
  const far = views.map(v => {
    const live = discs(look, others, v.time), own = []
    for (let f = 0; f < SIDES; f++) {
      let hidden = 0, star = 0
      for (const r of tipsOf(v, f, unit)) {
        if (live.length && covers(live, UX[f] * r, UY[f] * r)) { hidden = 1; continue }
        star = r
        break
      }
      own.push([star, hidden])
    }
    return NEAR.map(near => {
      let most = 0, hidden = 0
      for (const [f, c] of near) { if (own[f][0] * c > most) most = own[f][0] * c; hidden += own[f][1] }
      return [most, 1 - 0.7 * Math.min(1, hidden / (0.4 * near.length))]
    })
  })
  const total = NEAR.map((_, w) => far.reduce((sum, f) => sum + f[w][1], 0) || 1)
  const sizes = []
  for (let a = 4 * unit; a < 260 * unit; a *= 1.03) sizes.push(a)
  const tries = TAUS.map(tau => {
    const steps = views.map(v => run(v.age, tau))
    const votes = NEAR.map((_, w) => {
      const list = new Float32Array(sizes.length)
      for (let k = 0; k < views.length; k++) {
        const [x, worth] = far[k][w]
        if (!x) continue
        for (let i = 0; i < sizes.length; i++) {
          const m = sizes[i] * steps[k], d = (x - m) / (0.05 * m + 1.2 * unit)
          if (d < 1 && d > -1) list[i] += worth * (1 - d * d) / total[w]
        }
      }
      return list
    })
    // The size that all ways share: most bursts are balls.
    let top = -Infinity, ball = 0
    for (let i = 0; i < sizes.length; i++) {
      let sum = 0
      for (const v of votes) sum += Math.max(v[i], 0.85 * (v[i - 1] ?? 0), 0.85 * (v[i + 1] ?? 0), 0.6 * (v[i - 2] ?? 0), 0.6 * (v[i + 2] ?? 0))
      sum = sum / WAYS - 0.05 * (Math.log(sizes[i] / look.first) / 0.25) ** 2
      if (sum > top) { top = sum; ball = sizes[i] }
    }
    return { tau, votes, ball, fit: top }
  })
  const ball = tries.reduce((a, b) => b.fit > a.fit ? b : a)
  const pair = bothSides(tries, sizes, look.first)

  // What the stars really reached: the far end of the pictures that follow the curve.
  const reach = (w, a, tau) => {
    const list = []
    views.forEach((v, k) => {
      const [x, worth] = far[k][w], m = a * run(v.age, tau)
      if (x > 0 && worth > 0.4 && Math.abs(x - m) < 0.07 * m + 1.5 * unit) list.push(x)
    })
    return list.length > 3 ? part(list, 0.95) : NaN
  }
  const least = (a, b) => b === b ? Math.min(a, 1.02 * b) : a
  const halo = 1.6 * unit // the light around a star
  const round = least(ball.ball * run(end, ball.tau), part(NEAR.map((_, w) => reach(w, ball.ball, ball.tau)), 0.5)) - halo
  let aside = NaN, worst = 0
  if (pair) {
    const { right, left, tau } = pair, a = right.fit ** 2, b = left.fit ** 2
    const mix = (r, l) => r !== r ? l : l !== l ? r : Math.min(a, b) > 0.3 * Math.max(a, b) ? (r + l) / 2 : (r * a + l * b) / (a + b)
    aside = least(mix(right.size, left.size) * run(end, tau), mix(reach(0, right.size, tau), reach(12, left.size, tau))) - halo
    worst = Math.min(right.fit, left.fit)
  }
  // Both sides seen well: their width counts. Else the ball.
  const trust = aside === aside ? cut((worst - 0.2) / 0.4, 0, 1) : 0
  return {
    ball: round, ballSize: ball.ball, aside, tau: ball.tau, fit: ball.fit, votes: ball.votes, sizes, pair, far, seen: views,
    radius: trust ? Math.exp(trust * Math.log(aside) + (1 - trust) * Math.log(round)) : round,
    points: pair ? pair.points : 0,
  }
}

// The stars on the right and on the left, chosen together: they slow down alike and are nearly
// equally far.
function bothSides(tries, sizes, first) {
  let best = null
  for (const { tau, votes, ball, fit } of tries) {
    const [rights, lefts] = [0, 12].map(w => {
      const v = votes[w], list = []
      for (let i = 0; i < v.length; i++) if (v[i] > 0.12 && v[i] >= (v[i - 1] ?? 0) && v[i] >= (v[i + 1] ?? 0)) list.push({ size: sizes[i], fit: v[i] })
      return list.length ? list : [{ size: NaN, fit: 0 }]
    })
    for (const right of rights) for (const left of lefts) {
      const r = right.size, l = left.size, both = r === r && l === l, a = both ? (r + l) / 2 : r === r ? r : l
      if (a !== a) continue
      const points = fit + right.fit + left.fit - (both ? 0.1 * (Math.log(r / l) / 0.2) ** 2 : 0) - 0.1 * (Math.log(a / ball) / 0.15) ** 2 - 0.05 * (Math.log(a / first) / 0.25) ** 2
      if (!best || points > best.points) best = { points, tau, right, left }
    }
  }
  return best
}
