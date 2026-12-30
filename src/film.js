// Finds the bursts of a firework in the pictures of a night film, one picture after the other.
//
// 1. Hand: how far the phone has moved (steady.js). All places below are places in the first picture.
// 2. Seed: light where nothing was bright near by a moment ago.
// 3. Arrivals: when small sharp light came to a place that was dark before. A burst is a cone of
//    them: on many sides, and the later the further out. A lamp, a glow or lit smoke gives none, a
//    comet gives one line (arrive.js).
// 4. Watch: around a seed that looks like it, the new light is kept as rays: 24 directions, one
//    value per pixel of distance. That is small, so the pictures themselves can be forgotten.
// 5. Judge: burst.js.
//
// Lengths in the code are for a picture whose longer side is 320 pixels; `unit` scales them.

import { arrivals } from './arrive.js'
import { RAYS, DYE, alone, firstLook, judge, pack, run, shaded, twins } from './burst.js'
import { steadyHand } from './steady.js'

const LOOK = 0.42 // seconds: then a seed shows whether it opens

export function watchFilm(width, height) {
  const count = width * height
  const unit = Math.max(width, height) / 320
  const cell = Math.max(1, Math.round(2 * unit)) // the coarse picture
  const cw = Math.floor(width / cell), ch = Math.floor(height / cell), n = cw * ch
  const reach = Math.ceil(0.55 * Math.max(width, height))
  const table = rayTable(reach)
  const hand = steadyHand(cw, ch, cell), came = arrivals(cw, ch, cell, unit)

  const pool = [], past = [] // the last pictures, newest last
  const rise = new Uint8Array(n), most = new Uint8Array(n), smooth = new Uint8Array(n)
  let seeds = [], open = []
  const found = [], fresh = [] // `fresh`: what is new since somebody asked the last time, see news()
  let names = 0
  let burnt = [] // where a burst was a moment ago: falling embers and smoke
  let last = -Infinity, blind = -Infinity // until when nothing is believed: a new scene
  let began = null, passed = 0 // how many seeds a second look like something

  function picture(data, time) {
    if (!(time > last + 1e-4)) return // the same picture again
    last = time
    began ??= time
    const now = pool.pop() ?? { rgb: new Uint8Array(count * 4), mean: new Uint8Array(n), star: new Uint8Array(n), soft: new Uint8Array(n), near: new Uint8Array(n) }
    now.time = time
    take(data, now.rgb, count)
    coarse(now, width, cell, cw, ch, smooth)
    const old = past.at(-1)
    burnt = burnt.filter(b => time - b.time < 5)
    const busy = [...open.map(w => ({ x: w.x, y: w.y + 0.2 * w.now, r: 1.1 * w.now + 6 * unit })), ...burnt]
    Object.assign(now, hand(now.mean, time, busy.map(b => ({ x: b.x + (old?.x ?? 0), y: b.y + (old?.y ?? 0), r: b.r }))))
    if (now.lost) blind = time + 0.15
    came.picture(now.star, time, now.x, now.y, time < blind)

    now.news = past.length > 1 && time > blind ? findNews(now) : []
    plant(now)
    past.push(now)
    for (const watch of open) follow(watch, now)
    tell()
    const due = seeds.filter(seed => !seed.done && time - seed.time > LOOK - 0.005)
    if (due.length) for (const seed of [...due, ...heart(due)].map(gate).filter(Boolean).sort((a, b) => b.gate - a.gate).slice(0, 3)) look(seed)
    seeds = seeds.filter(seed => time - seed.time < 0.8)
    for (const watch of open) if (watch.over) close(watch)
    open = open.filter(w => !w.over)
    while (past.length > 6 && time - past[0].time > LOOK + 0.2) pool.push(past.shift())
  }

  // ---- 2. seeds

  function findNews(now) {
    // What was brightest near each cell in the last 0.13 seconds, wherever the hand was then.
    let before = past.filter((p, i) => now.time - p.time < 0.13 || i >= past.length - 2)
    if (before.length > 3) before = [before[0], before[before.length >> 1], before.at(-1)]
    most.fill(0)
    for (const { near, x, y } of before) {
      const ox = Math.round((now.x - x) / cell), oy = Math.round((now.y - y) / cell)
      for (let j = 0, i = 0; j < ch; j++) {
        if (j - oy < 0 || j - oy >= ch) { most.fill(255, i, i += cw); continue } // was not in the picture
        const a = Math.min(cw, Math.max(0, ox)), b = Math.max(0, Math.min(cw, cw + ox)), end = i + cw
        if (a) most.fill(255, i, i + a)
        for (let k = i + a, q = (j - oy) * cw + a - ox; k < i + b; k++, q++) if (near[q] > most[k]) most[k] = near[q]
        if (b < cw) most.fill(255, i + b, end)
        i = end
      }
    }
    const { soft } = now, list = []
    for (let i = 0; i < n; i++) { const v = soft[i] - most[i]; rise[i] = v > 0 ? v : 0 }
    for (let y = 1; y < ch - 1; y++) for (let x = 1, i = y * cw + 1; x < cw - 1; x++, i++) {
      const v = rise[i]
      if (v < 12) continue
      if (v < rise[i - 1] || v < rise[i - cw] || v <= rise[i + 1] || v <= rise[i + cw]) continue
      if (v < rise[i - cw - 1] || v < rise[i - cw + 1] || v < rise[i + cw - 1] || v < rise[i + cw + 1]) continue
      list.push({ x: (x + 0.5) * cell - now.x, y: (y + 0.5) * cell - now.y, rise: v })
    }
    return list.sort((a, b) => b.rise - a.rise)
  }

  function plant(now) {
    let left = 6
    for (const s of now.news) {
      if (!left) break
      const known = seeds.some(o => {
        const age = now.time - o.time, away = Math.hypot(o.x - s.x, o.y - s.y) / unit
        // The first picture of a burst is often only half lit: the next one is the same burst.
        if (o.last === past.at(-1).time && away < 8) { o.rise = Math.max(o.rise, s.rise); return true }
        if (age < 0.004) return away < 12 || (away < 45 && s.rise < 0.5 * o.rise)
        return away < 8 + 60 * age && age < 0.3 && s.rise < (age < 0.08 ? 1.6 : 0.8) * o.rise
      })
      if (known) continue
      seeds.push({ ...s, time: now.time, last: now.time, done: false })
      left--
    }
  }

  // A wide flash and the first ring of stars give many seeds at once around the true middle.
  function heart(due) {
    const top = due.reduce((a, b) => b.rise > a.rise ? b : a)
    const all = seeds.filter(s => Math.abs(s.time - top.time) < 0.1 && s.rise > 0.4 * top.rise && Math.hypot(s.x - top.x, s.y - top.y) < 60 * unit)
    if (all.length < 4) return []
    let x = 0, y = 0, sum = 0
    for (const s of all) { x += s.rise * s.x; y += s.rise * s.y; sum += s.rise }
    x /= sum; y /= sum
    return due.some(s => Math.hypot(s.x - x, s.y - y) < 5 * unit) ? [] : [{ x, y, rise: top.rise, time: top.time, heart: true }]
  }

  // ---- 3. does it open?

  function gate(seed) {
    seed.done = true
    const cone = came.cone(seed.x, seed.y, seed.time, LOOK), gate = cone.value + 0.35 * Math.log(seed.rise / 20)
    if (gate < 0.7) return null
    // In a calm film more is believed than between a thousand lamps or in a crowd.
    if (++passed / (seed.time - began + 2) > 3 && gate < 0.85) return null
    // Weak light inside of a burst that opened a moment ago: its own stars.
    if (open.some(w => w.name && seed.time - w.time > 0.25 && seed.time - w.time < 1.8 && Math.hypot(seed.x - w.x, seed.y - w.y) < 0.9 * w.size && w.seed.rise > 1.9 * seed.rise)) return null
    return { ...seed, cone, gate }
  }

  function look(seed) {
    const start = past.findIndex(p => p.time >= seed.time - 1e-6), { cone } = seed
    if (start < 1) return
    const old = calm(start), early = past.slice(start).filter(p => p.time - seed.time < 0.07), centre = seed.heart ? { x: seed.x + cone.dx, y: seed.y + cone.dy } : middle(seed, old, early)
    if (!centre) return
    const watch = {
      seed, cone, time: seed.time, x: centre.x, y: centre.y, before: old.rgb, rays: [], over: false, dark: 0, most: 0,
      beforeX: old.x, beforeY: old.y, width, height, unit, reach, size: 0, now: 0, last: past[start - 1].time,
    }
    for (const p of past.slice(start)) follow(watch, p)
    open.push(watch)
  }

  // Light within a radius that was not there before: its amount and its middle.
  function newLight(p, old, x, y, radius) {
    const r = radius * unit, mx = x + p.x, my = y + p.y, back = (Math.round(p.y - old.y) * width + Math.round(p.x - old.x)) * 4
    let sum = 0, sx = 0, sy = 0
    for (let j = Math.max(0, Math.floor(my - r)); j < Math.min(height, my + r); j++) {
      for (let i = Math.max(0, Math.floor(mx - r)); i < Math.min(width, mx + r); i++) {
        if ((i + 0.5 - mx) ** 2 + (j + 0.5 - my) ** 2 > r * r) continue
        const q = (j * width + i) * 4, k = q - back
        if (k < 0 || k >= old.rgb.length) continue
        const v = Math.max(p.rgb[q] - old.rgb[k], p.rgb[q + 1] - old.rgb[k + 1], p.rgb[q + 2] - old.rgb[k + 2]) - 10
        if (v <= 0) continue
        sum += v; sx += v * (i + 0.5 - p.x); sy += v * (j + 0.5 - p.y)
      }
    }
    return { sum, sx, sy }
  }

  function middle(seed, old, early) {
    // The middle of the new light in its first pictures.
    let { x, y } = seed
    for (let turn = 0; turn < 3; turn++) {
      let sx = 0, sy = 0, sum = 0
      for (const p of early) {
        const part = newLight(p, old, x, y, turn === 0 ? 8 : 6)
        sum += part.sum; sx += part.sx; sy += part.sy
      }
      if (sum < 60) return null
      x = sx / sum; y = sy / sum
    }
    return { x, y }
  }

  // What was bright in the three pictures before past[start], a little widened: that is not new light.
  const high = new Uint8Array(count * 4), side = new Uint8Array(count * 4)
  let calms = []
  function calm(start) {
    const { time, x, y } = past[start - 1], known = calms.find(c => c.time === time)
    if (known) return known
    const row = width * 4, size = count * 4, rgb = new Uint8Array(size)
    high.fill(0)
    for (const p of past.slice(Math.max(0, start - 3), start)) {
      const back = (Math.round(y - p.y) * width + Math.round(x - p.x)) * 4, end = Math.min(size, size + back)
      for (let i = Math.max(0, back), q = i - back; i < end; i++, q++) if (p.rgb[q] > high[i]) high[i] = p.rgb[q]
    }
    for (let i = 4; i < size - 4; i++) {
      const a = high[i - 4], b = high[i], c = high[i + 4], v = a > b ? a : b
      side[i] = v > c ? v : c
    }
    for (let i = row; i < size - row; i++) {
      const a = side[i - row], b = side[i], c = side[i + row], v = a > b ? a : b
      rgb[i] = v > c ? v : c
    }
    rgb.copyWithin(0, row, 2 * row); rgb.copyWithin(size - row, size - 2 * row, size - row)
    calms = [...calms.slice(-3), { time, x, y, rgb }]
    return calms.at(-1)
  }

  // ---- 4. watch

  function follow(watch, now) {
    if (watch.over || now.time < watch.time || (watch.rays.length && now.time <= watch.rays.at(-1).time)) return
    const age = now.time - watch.time
    if (age > 1.2 && now.time - watch.rays.at(-1).time < (age > 2.5 ? 0.095 : 0.05)) return // it hardly grows any more
    // Until the first look nobody knows how fast it grows; then the view follows its size.
    const { cone } = watch, guess = (12 + 190 * (age + 0.05)) * unit
    const far = Math.min(reach, Math.ceil(watch.size ? 1.5 * watch.size * run(age + 0.05, watch.tau) + 9 * unit : Math.min(guess, 2.6 * cone.size * run(age + 0.05, cone.tau) + 30 * unit)))
    const fine = new Uint8Array(2 * RAYS * far), wide = Math.ceil(far / DYE), dye = new Float32Array(RAYS * wide * 3)
    const { rgb } = now, { before } = watch
    const cx = Math.floor(watch.x + now.x), cy = Math.floor(watch.y + now.y), side = 2 * reach + 1
    // The picture from before the burst, moved like this one.
    const mx = Math.round(now.x - watch.beforeX), my = Math.round(now.y - watch.beforeY), back = (my * width + mx) * 4, limit = before.length - 4
    watch.now = far
    const y0 = Math.max(0, cy - far + 1), y1 = Math.min(height - 1, cy + far - 1), x0 = Math.max(0, cx - far + 1), x1 = Math.min(width - 1, cx + far - 1)
    let sum = 0, low = 0
    for (let y = y0; y <= y1; y++) {
      let k = (y - cy + reach) * side + (x0 - cx + reach), i = (y * width + x0) * 4
      for (let x = x0; x <= x1; x++, k++, i += 4) {
        const q = i - back
        if (q < 0 || q > limit) continue
        const a = rgb[i] - before[q], b = rgb[i + 1] - before[q + 1], c = rgb[i + 2] - before[q + 2]
        const v = a > b ? (a > c ? a : c) : b > c ? b : c
        if (v <= 5) continue
        const r = table.far[k]
        if (r >= far) continue
        const at = table.side[k] * far + r
        if (v > fine[at]) fine[at] = v
        sum += v
        low += v * (y - cy)
        if (v > 14) {
          // The colour of the light that came on top of what was there, nearly in the picture's
          // own scale. A pixel that is full in its strongest colour has lost its hue in part.
          const R = LIGHT[rgb[i]] - LIGHT[before[q]], G = LIGHT[rgb[i + 1]] - LIGHT[before[q + 1]], B = LIGHT[rgb[i + 2]] - LIGHT[before[q + 2]]
          const w = rgb[i] > 248 || rgb[i + 1] > 248 || rgb[i + 2] > 248 ? 0.05 : 1, c = ((table.side[k] >> 1) * wide + (r / DYE | 0)) * 3
          if (R > 0) dye[c] += w * Math.sqrt(R)
          if (G > 0) dye[c + 1] += w * Math.sqrt(G)
          if (B > 0) dye[c + 2] += w * Math.sqrt(B)
        }
      }
    }
    const ray = new Uint8Array(RAYS * far)
    for (let s = 0, i = 0; s < RAYS; s++) for (let r = 0, q = 2 * s * far; r < far; r++, q++, i++) ray[i] = fine[q] > fine[q + far] ? fine[q] : fine[q + far]
    let sparks = 0
    if (age > 0.3) for (const n of now.news) if (Math.hypot(n.x - watch.x, n.y - watch.y) < far) sparks++
    watch.rays.push({ time: now.time, ray, fine, sum, low: sum ? low / sum : 0, far, dye, sparks })
    if (age < 1.2 || watch.size) watch.most = Math.max(watch.most, sum)
    // Over when the light has been gone for a while.
    if (sum < watch.most * 0.02 || sum < 100) watch.dark ||= now.time
    else watch.dark = 0
    if ((watch.dark && now.time - watch.dark > 0.3) || age > 7) watch.over = true
    if (!watch.size && age > 0.65) { firstLook(watch); if (!watch.over) watch.early = judge(watch, watch.look) }
  }

  // Most bursts can be told while they still burn. What cannot be one any more is left alone, and of
  // two seeds of one burst only the better one is followed.
  function tell() {
    const told = open.filter(w => w.name).map(w => w.early)
    for (const watch of open.filter(w => w.early && !w.name && !w.told).sort((a, b) => b.early.points - a.early.points)) {
      watch.told = true
      const { early } = watch
      if (early.points < -1.5 || told.some(a => twins(a, early, unit) && a.points > early.points)) { watch.over = watch.poor = true; continue }
      if (shaded(early, told, unit) <= 0 || told.some(a => twins(a, early, unit))) continue
      watch.name = ++names
      told.push(early)
      fresh.push({ name: watch.name, early: true, burst: { ...early, watch: pack(watch) } })
    }
  }

  function close(watch) {
    const burst = judge(watch), good = burst?.points > 0 && !came.lamp(burst, burst.size)
    if (good) found.push({ ...burst, watch: pack(watch) })
    if (good || watch.name) fresh.push({ name: watch.name ??= ++names, burst: good ? found.at(-1) : null })
    if (!good) return
    burnt.push({ x: watch.x, y: watch.y + 0.3 * watch.now, r: 1.2 * watch.now, time: watch.rays.at(-1).time })
  }

  function end() {
    for (const watch of open) close(watch)
    open = []
    return alone(found.filter(b => !came.lamp(b, b.size)), unit)
  }

  // How far the hand has moved since the first picture.
  const shift = () => ({ x: past.at(-1)?.x ?? 0, y: past.at(-1)?.y ?? 0 })
  // [{ name, early, burst }]: a burst that still burns, later the same name again when it is over;
  // then `burst` is null if it was none after all.
  return { picture, end, shift, news: () => fresh.splice(0) }
}

function rayTable(reach) {
  // For every pixel around a middle: which direction and how far.
  const side = 2 * reach + 1, table = { side: new Uint8Array(side * side), far: new Uint16Array(side * side) }
  for (let y = -reach; y <= reach; y++) for (let x = -reach; x <= reach; x++) {
    const i = (y + reach) * side + x + reach
    table.far[i] = Math.round(Math.hypot(x, y))
    // The fine directions are half as wide; two of them make one of the RAYS.
    table.side[i] = Math.floor(((Math.atan2(-y, x) / (2 * Math.PI) + 1) * RAYS + 0.5) * 2) % (2 * RAYS)
  }
  return table
}

const LIGHT = Float32Array.from({ length: 256 }, (_, i) => (i / 255) ** 2.2)
function take(data, to, count) {
  // Grey, RGB or RGBA.
  const parts = data.length / count
  if (parts === 4) { to.set(data); return }
  for (let i = 0, p = 0, q = 0; i < count; i++, p += parts, q += 4) {
    to[q] = data[p]
    to[q + 1] = parts > 1 ? data[p + 1] : data[p]
    to[q + 2] = parts > 1 ? data[p + 2] : data[p]
  }
}

const sums = new Int32Array(1 << 13), tops = new Int32Array(1 << 13)
function coarse({ rgb, mean, star, soft, near }, width, cell, cw, ch, smooth) {
  // For every cell: its mean light, and how much its brightest pixel stands out of what is around.
  const part = 1 / (4 * cell * cell)
  for (let y = 0, at = 0; y < ch; y++, at += cw) {
    sums.fill(0, 0, cw); tops.fill(0, 0, cw)
    for (let j = 0; j < cell; j++) {
      let q = (y * cell + j) * width * 4
      for (let x = 0; x < cw; x++) {
        let sum = sums[x], top = tops[x]
        for (let k = 0; k < cell; k++, q += 4) {
          const r = rgb[q], g = rgb[q + 1], b = rgb[q + 2], v = (r > g ? (r > b ? r : b) : g > b ? g : b) + r + g + b
          sum += v
          if (v > top) top = v
        }
        sums[x] = sum; tops[x] = top
      }
    }
    for (let x = 0; x < cw; x++) { mean[at + x] = sums[x] * part; star[at + x] = tops[x] >> 2 }
  }
  blur(mean, smooth, cw, ch, 3)
  for (let i = 0; i < star.length; i++) { const v = star[i] - smooth[i]; star[i] = v > 0 ? v : 0 }
  blur(mean, soft, cw, ch, 1)
  widen(soft, near, cw, ch)
}

const across = new Uint16Array(1 << 20), down = new Int32Array(1 << 13)
function blur(from, to, cw, ch, R) {
  // Means of (2 R + 1) x (2 R + 1) cells; fewer at the edge.
  for (let y = 0; y < ch; y++) {
    const o = y * cw
    let s = 0
    for (let x = 0; x < R; x++) s += from[o + x]
    for (let x = 0; x < cw; x++) {
      if (x + R < cw) s += from[o + x + R]
      if (x > R) s -= from[o + x - R - 1]
      across[o + x] = s
    }
  }
  down.fill(0, 0, cw)
  for (let y = 0; y < R; y++) for (let x = 0, o = y * cw; x < cw; x++) down[x] += across[o + x]
  for (let y = 0; y < ch; y++) {
    const o = y * cw, rows = Math.min(ch - 1, y + R) - Math.max(0, y - R) + 1
    if (y + R < ch) for (let x = 0, q = o + R * cw; x < cw; x++) down[x] += across[q + x]
    if (y > R) for (let x = 0, q = o - (R + 1) * cw; x < cw; x++) down[x] -= across[q + x]
    const f = 1 / (rows * (2 * R + 1))
    for (let x = 0; x < cw; x++) to[o + x] = down[x] * (x < R || x >= cw - R ? 1 / (rows * (Math.min(cw - 1, x + R) - Math.max(0, x - R) + 1)) : f)
  }
}

const row = new Uint8Array(1 << 20)
function widen(from, to, cw, ch) {
  // The brightest within two cells on every side.
  for (let y = 0; y < ch; y++) {
    const start = y * cw, end = start + cw
    let a = 0, b = 0, c = from[start], d = from[start + 1]
    for (let i = start; i < end; i++) {
      const e = i + 2 < end ? from[i + 2] : 0
      const ab = a > b ? a : b, de = d > e ? d : e, v = ab > de ? ab : de
      row[i] = v > c ? v : c
      a = b; b = c; c = d; d = e
    }
  }
  const n = cw * ch, two = 2 * cw
  for (let i = 0; i < n; i++) {
    let v = row[i]
    if (i >= cw && row[i - cw] > v) v = row[i - cw]
    if (i >= two && row[i - two] > v) v = row[i - two]
    if (i + cw < n && row[i + cw] > v) v = row[i + cw]
    if (i + two < n && row[i + two] > v) v = row[i + two]
    to[i] = v
  }
}
