// When small sharp light came to a place that was dark: the arrivals. The stars of a burst leave a
// cone of them in place and time, which starts in one point and opens on many sides at once.

import { run } from './burst.js'

const SECTORS = 16, BINS = 46, STEP = Math.log(1.08), FIRST = 4 // sizes from 4 pixels on, each 8 % larger
const TAUS = [0.12, 0.3, 0.8, 2.5]
const FEW = 64 // cells: a burst lights more of them, 200 and more in the evenings of test/

export function arrivals(cw, ch, cell, unit) {
  let S = 256
  while (S < 1.5 * Math.max(cw, ch)) S *= 2
  // A map of the scene that goes round and round: when was each cell lit, and when was it seen?
  const lit = new Float32Array(S * S).fill(-9), known = new Float32Array(S * S).fill(-9)
  // How many times light came to each cell in the whole film, the first time and the last.
  const often = new Uint8Array(S * S), first = new Float32Array(S * S), last = new Float32Array(S * S)
  let X = new Float32Array(1 << 14), Y = new Float32Array(1 << 14), T = new Float32Array(1 << 14), count = 0
  const bins = new Uint16Array(SECTORS * BINS), reach = Math.round(98 * unit)
  // For every pixel around a middle: how far, and in which sector.
  const wide = 2 * reach + 1, FAR = new Uint8Array(wide * wide), SIDE = new Uint8Array(wide * wide)
  for (let y = -reach, i = 0; y <= reach; y++) for (let x = -reach; x <= reach; x++, i++) {
    FAR[i] = Math.min(255, Math.round(Math.hypot(x, y)))
    SIDE[i] = ((Math.atan2(y, x) / (2 * Math.PI) + 1) * SECTORS | 0) % SECTORS
  }
  const logs = Float32Array.from({ length: reach + 2 }, (_, r) => Math.log(Math.max(r, 0.5) / (FIRST * unit)) / STEP)

  // `star`: how much the brightest pixel of a cell stands out. x, y: how far the hand has moved.
  function picture(star, time, x, y, blind) {
    const sx = Math.round(x / cell), sy = Math.round(y / cell)
    if (count > X.length - star.length || count > 6000) forget(time - 0.9)
    for (let j = 0, i = 0; j < ch; j++) {
      const row = ((j - sy) & (S - 1)) * S
      for (let a = 0; a < cw; a++, i++) {
        const k = row + ((a - sx) & (S - 1))
        if (time - known[k] > 0.3 || blind) lit[k] = time // has just come into the picture
        known[k] = time
        if (star[i] <= 22) continue
        if (time - lit[k] > 0.2) {
          if (count === X.length) grow()
          X[count] = (a + 0.5) * cell - x; Y[count] = (j + 0.5) * cell - y; T[count++] = time
          if (!often[k]) first[k] = time
          if (often[k] < 255) often[k]++
          last[k] = time
        }
        lit[k] = time
      }
    }
  }
  function forget(before) {
    let from = 0
    while (from < count && T[from] < before) from++
    X.copyWithin(0, from, count); Y.copyWithin(0, from, count); T.copyWithin(0, from, count)
    count -= from
  }
  function grow() {
    const more = a => { const b = new Float32Array(2 * a.length); b.set(a); return b }
    X = more(X); Y = more(Y); T = more(T)
  }

  // How well the arrivals after `time` fit to a burst that opens near x, y. The best middle is looked
  // for within a few pixels.
  function cone(x, y, time, span) {
    const list = [], ages = [], side = 8 * unit
    let first = count
    while (first > 0 && T[first - 1] > time - 0.35) first--
    let k = -1, t = -1
    for (let i = first; i < count && T[i] <= time + span + 1e-3; i++) {
      if (T[i] !== t) { t = T[i]; ages.push(t - time); k++ }
      const dx = X[i] - x, dy = Y[i] - y
      if (Math.abs(dx) < reach + side && Math.abs(dy) < reach + side) list.push(dx, dy, k)
    }
    let best = { score: 0, value: -1 }
    const starts = TAUS.map(tau => ages.map(a => a < 0.065 ? NaN : Math.log(run(a + 0.02, tau)) / STEP))
    for (let oy = -2; oy <= 2; oy++) for (let ox = -2; ox <= 2; ox++) {
      const c = fit(list, ages, starts, ox * 4 * unit, oy * 4 * unit, span)
      c.value = c.score * Math.min(1, 2 * c.on / (1 + c.on + c.inside + c.beyond)) - 0.016 * Math.hypot(ox, oy)
      if (c.value > best.value) best = { ...c, dx: ox * 4 * unit, dy: oy * 4 * unit }
    }
    return best
  }

  function fit(list, ages, starts, ox, oy, span) {
    const m = list.length / 3, R = new Uint8Array(m), D = new Uint8Array(m), K = new Uint8Array(m), old = new Float32Array(m)
    let used = 0, before = 0
    for (let i = 0; i < list.length; i += 3) {
      const dx = Math.round(list[i] - ox) + reach, dy = Math.round(list[i + 1] - oy) + reach, a = ages[list[i + 2]]
      if (dx < 0 || dy < 0 || dx >= wide || dy >= wide) continue
      const at = dy * wide + dx, r = FAR[at]
      if (r > reach) continue
      if (a < -0.05) old[before++] = r
      if (a < -0.03) continue
      R[used] = r; D[used] = SIDE[at]; K[used++] = list[i + 2]
    }
    let score = 0, tau = 0, size = 0
    for (let q = 0; q < TAUS.length; q++) {
      bins.fill(0)
      const from = starts[q]
      for (let i = 0; i < used; i++) {
        if (R[i] < 3 * unit) continue
        const b = logs[R[i]] - from[K[i]]
        if (b >= 0 && b < BINS) bins[D[i] * BINS + (b | 0)]++
      }
      for (let b = 1; b < BINS - 1; b++) {
        let sum = 0
        for (let s = 0, i = b; s < SECTORS; s++, i += BINS) { const c = bins[i - 1] + bins[i] + bins[i + 1]; sum += c > 3 ? 3 : c }
        if (sum > score) { score = sum; tau = TAUS[q]; size = FIRST * unit * Math.exp(STEP * (b + 0.5)) }
      }
    }
    score /= 3 * SECTORS
    if (!score) return { score, on: 0, inside: 0, beyond: 0, early: 0, before, restless: before, sides: 0, size: 0, tau: 1, reach: 0 }
    let on = 0, inside = 0, beyond = 0, early = 0, sides = 0
    const edge = 1.3 * size * run(span + 0.02, tau)
    for (let i = 0; i < used; i++) {
      const front = size * run(ages[K[i]] + 0.02, tau), r = R[i]
      if (r > 1.25 * front + 3 * unit) { if (r < edge) { beyond++; if (ages[K[i]] < 0.07) early++ } } else if (r < 0.8 * front - unit) inside++
      else { on++; sides |= 1 << D[i] }
    }
    let many = 0, restless = 0
    for (let s = 0; s < SECTORS; s++) many += sides >> s & 1
    for (let i = 0; i < before; i++) if (old[i] < edge) restless++
    return { score, on, inside, beyond, early, before, restless, sides: many / SECTORS, size, tau, reach: size * run(span + 0.02, tau) }
  }

  // A lamp that blinks: light comes to the same few cells again and again, also when this burst is
  // not there, and to none around them. Bursts that follow each other at one place in the sky spread
  // their stars, each time over other cells.
  function lamp({ x, y, time }, r) {
    const a0 = Math.floor(x / cell), j0 = Math.floor(y / cell), far = Math.ceil(Math.max(2.2 * r, r + 8 * unit) / cell), near = Math.max(1.5, 0.5 * r / cell), counts = []
    let times = 0, elsewhen = false
    for (let j = -far; j <= far; j++) for (let a = -far; a <= far; a++) {
      const k = ((j0 + j) & (S - 1)) * S + ((a0 + a) & (S - 1)), n = often[k], off = Math.hypot(a, j)
      if (!n || off > far) continue
      counts.push(n)
      if (off > near) continue
      times = Math.max(times, n)
      if (n > 2 && (first[k] < time - 0.4 || last[k] > time + 3)) elsewhen = true
    }
    const same = counts.filter(n => n >= Math.max(2, times / 2)).length / (counts.length || 1)
    return elsewhen && counts.length <= FEW && (times > 3 ? same > 0.25 : same > 0.5)
  }

  return { picture, cone, lamp }
}
