// Finds the bursts of a firework in the pictures of a night film, one picture after the other.
//
// 1. Seed: light where nothing was bright near by a moment ago.
// 2. Watch: around a seed, the new light is kept as rays: 24 directions, one value per pixel of
//    distance. That is small, so the pictures themselves can be forgotten.
// 3. Judge: a burst is a seed whose edge runs outwards on many sides at once, with one common
//    curve that slows down. Lamps, comets, lit smoke and sparks do not do that.
//
// Lengths in the code are for a picture whose longer side is 320 pixels; `unit` scales them.

import { RAYS, DYE, alone, glance, firstLook, judge, pack, run } from './burst.js'
import { steadyHand } from './steady.js'

export function watchFilm(width, height) {
  const count = width * height
  const unit = Math.max(width, height) / 320
  const cell = Math.max(1, Math.round(2 * unit)) // the coarse picture for finding seeds
  const cw = Math.floor(width / cell), ch = Math.floor(height / cell)
  const reach = Math.ceil(0.55 * Math.max(width, height))
  const table = rayTable(reach)
  const hand = steadyHand(width, height)

  const pool = []
  const past = [] // the last pictures, newest last
  let seeds = []
  let open = []
  const found = [], fresh = [] // `fresh`: what is new since somebody asked the last time, see news()
  let names = 0
  let burnt = [] // where a burst was a moment ago: falling embers and smoke
  const rise = new Uint8Array(cw * ch), rough = new Uint16Array(cw * ch), highMost = new Uint8Array(cw * ch), lowMost = new Uint8Array(cw * ch), softMostHigh = new Uint8Array(cw * ch), softMostLow = new Uint8Array(cw * ch)
  let last = -Infinity

  function picture(data, time) {
    if (!(time > last + 1e-4)) return // the same picture again
    last = time
    const now = pool.pop() ?? {
      rgb: new Uint8Array(count * 3),
      high: new Uint8Array(cw * ch), low: new Uint8Array(cw * ch), highNear: new Uint8Array(cw * ch), lowNear: new Uint8Array(cw * ch),
      highSoft: new Uint8Array(cw * ch), lowSoft: new Uint8Array(cw * ch), highSoftNear: new Uint8Array(cw * ch), lowSoftNear: new Uint8Array(cw * ch),
    }
    now.time = time
    take(data, now.rgb, count)
    // All places are places in the first picture; x and y say how far this one has moved.
    const old = past.at(-1)
    burnt = burnt.filter(b => time - b.time < 5)
    const busy = [...open.map(w => ({ x: w.x, y: w.y + 0.2 * w.now, r: 1.1 * w.now + 6 * unit })), ...burnt]
    Object.assign(now, hand(now.rgb, time, busy.map(b => ({ x: b.x + (old?.x ?? 0), y: b.y + (old?.y ?? 0), r: b.r }))))
    coarse(now, width, cell, cw, ch)

    let news = []
    if (past.length > 1) {
      news = findNews(now)
      plant(news, now)
      for (const seed of seeds) if (!seed.done && time - seed.time >= 0.1) check(seed)
      seeds = seeds.filter(seed => time - seed.time < 0.5)
    }
    past.push(now)
    for (const watch of open) follow(watch, now, news)
    for (const watch of open) if (watch.over) close(watch)
    open = open.filter(w => !w.over)
    while (past.length > 6 && time - past[0].time > 0.34) pool.push(past.shift())
  }

  // ---- 1. seeds

  function findNews(now) {
    // What was brightest near each cell in the last 0.13 seconds, in the strongest colour and in
    // the weakest: a white flash inside an orange firework is news only for the weak colours.
    let before = past.filter((p, i) => now.time - p.time < 0.13 || i >= past.length - 2)
    if (before.length > 5) before = before.filter((p, i) => (before.length - 1 - i) % 2 === 0) // 60 pictures a second
    const { high, low } = now, n = high.length
    highMost.fill(0); lowMost.fill(0); softMostHigh.fill(0); softMostLow.fill(0)
    for (const { highSoftNear, lowSoftNear } of before) for (let i = 0; i < n; i++) {
      if (highSoftNear[i] > softMostHigh[i]) softMostHigh[i] = highSoftNear[i]
      if (lowSoftNear[i] > softMostLow[i]) softMostLow[i] = lowSoftNear[i]
    }
    for (const { highNear, lowNear } of before) for (let i = 0; i < n; i++) {
      if (highNear[i] > highMost[i]) highMost[i] = highNear[i]
      if (lowNear[i] > lowMost[i]) lowMost[i] = lowNear[i]
    }
    // Sums of three cells side by side, then three rows of them.
    let a = 0, b = 0
    for (let i = 0; i < n; i++) {
      const u = high[i] - highMost[i], v = low[i] - lowMost[i], c = u > v ? (u > 0 ? u : 0) : v > 0 ? v : 0
      rough[i] = a + b + c // belongs to the cell before this one
      a = b; b = c
    }
    const list = []
    for (let i = cw; i < n - cw - 1; i++) {
      const a = (rough[i - cw + 1] + rough[i + 1] + rough[i + cw + 1]) / 9, b = Math.max(now.highSoft[i] - softMostHigh[i], now.lowSoft[i] - softMostLow[i])
      rise[i] = a > b ? a : b
    }
    for (let y = 1; y < ch - 1; y++) for (let x = 1, i = y * cw + 1; x < cw - 1; x++, i++) {
      const v = rise[i]
      if (v < 12) continue
      if (v < rise[i - 1] || v < rise[i - cw] || v <= rise[i + 1] || v <= rise[i + cw]) continue
      if (v < rise[i - cw - 1] || v < rise[i - cw + 1] || v < rise[i + cw - 1] || v < rise[i + cw + 1]) continue
      list.push({ x: (x + 0.5) * cell - now.x, y: (y + 0.5) * cell - now.y, at: i, rise: v })
    }
    return list.sort((a, b) => b.rise - a.rise)
  }

  function plant(news, now) {
    let left = 8
    for (const s of news) {
      if (!left || s.rise < 14) break
      // The first picture of a burst is often only half lit: the next one is the same burst.
      const half = seeds.find(o => o.time === past.at(-1).time && Math.hypot(o.x - s.x, o.y - s.y) < 6 * unit)
      if (half) {
        half.rise = Math.max(half.rise, s.rise)
        half.level = Math.max(half.level, now.high[half.at])
        continue
      }
      const known = seeds.some(o => {
        // A part of a seed that is there already and grows? Not if that one went out again
        // (a spark), and not if this light is a new flash beside it.
        const age = now.time - o.time, away = Math.hypot(o.x - s.x, o.y - s.y) / unit
        if (age > 0.3 || (age > 0.04 && now.high[o.at] - o.base < 0.4 * (o.level - o.base))) return false
        if (age < 0.004) return away < 12 || (away < 45 && s.rise < 0.5 * o.rise)
        if (o.time === past.at(-1).time && away < 14) return true // the rim of its flash
        // The front of a fast burst jumps over the gap between two pictures, as small spots.
        return away < 7 ? s.rise < 1.8 * o.rise : away < 12 + 170 * age && s.rise < 0.35 * o.rise
      })
      if (known) continue
      seeds.push({ ...s, level: now.high[s.at], base: past.at(-1).high[s.at], time: now.time, done: false })
      left--
    }
  }

  // A tenth of a second later: is the light still there? A spark or a strobe is gone.
  function check(seed) {
    seed.done = true
    const start = past.findIndex(p => p.time >= seed.time)
    if (start < 1) return
    const before = past.slice(Math.max(0, start - 3), start)
    const old = calm(before)
    const early = past.slice(start).filter(p => p.time - seed.time < 0.07)
    const centre = middle(seed, old, early)
    // A spark or a strobe is dark again by now.
    if (centre && newLight(past.at(-1), old, centre.x, centre.y, 16).sum < 0.1 * Math.max(...early.map(p => newLight(p, old, centre.x, centre.y, 16).sum))) return
    if (!centre) return
    const watch = {
      seed, time: seed.time, x: centre.x, y: centre.y, before: old, rays: [], over: false, dark: 0, most: 0,
      beforeX: before.at(-1).x, beforeY: before.at(-1).y, width, height, unit, reach, glance: false, size: 0, now: 0, last: before.at(-1).time,
    }
    for (const p of past.slice(start)) follow(watch, p, [])
    open.push(watch)
  }

  // Light within a radius that was not there before: its amount and its middle.
  function newLight(p, old, x, y, radius) {
    const r = radius * unit, mx = x + p.x, my = y + p.y
    let sum = 0, sx = 0, sy = 0
    for (let j = Math.max(0, Math.floor(my - r)); j < Math.min(height, my + r); j++) {
      for (let i = Math.max(0, Math.floor(mx - r)); i < Math.min(width, mx + r); i++) {
        if ((i + 0.5 - mx) ** 2 + (j + 0.5 - my) ** 2 > r * r) continue
        const q = (j * width + i) * 3
        const v = Math.max(p.rgb[q] - old[q], p.rgb[q + 1] - old[q + 1], p.rgb[q + 2] - old[q + 2]) - 10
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

  // What was bright just before, a little widened: that is not new light.
  function calm(before) {
    const row = width * 3, most = new Uint8Array(count * 3), out = new Uint8Array(count * 3)
    for (const p of before) for (let i = 0; i < most.length; i++) if (p.rgb[i] > most[i]) most[i] = p.rgb[i]
    const side = new Uint8Array(count * 3)
    for (let i = 0; i < most.length; i++) {
      let v = most[i]
      if (i >= 3 && most[i - 3] > v) v = most[i - 3]
      if (i + 3 < most.length && most[i + 3] > v) v = most[i + 3]
      side[i] = v
    }
    for (let i = 0; i < most.length; i++) {
      let v = side[i]
      if (i >= row && side[i - row] > v) v = side[i - row]
      if (i + row < most.length && side[i + row] > v) v = side[i + row]
      out[i] = v
    }
    return out
  }

  // ---- 2. watch

  function follow(watch, now, news) {
    if (watch.over || now.time < watch.time || (watch.rays.length && now.time <= watch.rays.at(-1).time)) return
    const age = now.time - watch.time
    // Until the first look nobody knows how fast it grows; then the view follows its size.
    const far = Math.min(reach, Math.ceil(watch.size ? 1.5 * watch.size * run(age + 0.05, watch.tau) + 9 * unit : (12 + 190 * (age + 0.05)) * unit))
    const fine = new Uint8Array(2 * RAYS * far), wide = Math.ceil(far / DYE), dye = new Float32Array(RAYS * wide * 3)
    const { rgb } = now, { before } = watch
    const cx = Math.floor(watch.x + now.x), cy = Math.floor(watch.y + now.y), side = 2 * reach + 1
    // The picture from before the burst, moved like this one.
    const mx = Math.round(now.x - watch.beforeX), my = Math.round(now.y - watch.beforeY), back = (my * width + mx) * 3, limit = before.length - 3
    watch.now = far
    const y0 = Math.max(0, cy - far + 1), y1 = Math.min(height - 1, cy + far - 1), x0 = Math.max(0, cx - far + 1), x1 = Math.min(width - 1, cx + far - 1)
    let sum = 0, low = 0
    for (let y = y0; y <= y1; y++) {
      let k = (y - cy + reach) * side + (x0 - cx + reach), i = (y * width + x0) * 3
      for (let x = x0; x <= x1; x++, k++, i += 3) {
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
    if (age > 0.3) for (const n of news) if (Math.hypot(n.x - watch.x, n.y - watch.y) < far) sparks++
    watch.rays.push({ time: now.time, ray, fine, sum, low: sum ? low / sum : 0, far, dye, sparks })
    if (age < 1.2 || watch.size) watch.most = Math.max(watch.most, sum)
    // Over when the light has been gone for a while.
    if (sum < watch.most * 0.02 || sum < 100) watch.dark ||= now.time
    else watch.dark = 0
    if ((watch.dark && now.time - watch.dark > 0.3) || age > 7) watch.over = true
    if (!watch.glance && age > 0.17) glance(watch)
    if (!watch.size && age > 0.65) {
      firstLook(watch)
      // Most bursts can be told now, while they still burn.
      const early = watch.over ? null : judge(watch)
      if (early?.points > 0) { watch.name = ++names; fresh.push({ name: watch.name, early: true, burst: { ...early, watch: pack(watch) } }) }
    }
  }

  function close(watch) {
    const burst = judge(watch), good = burst?.points > 0
    if (good) found.push({ ...burst, watch: pack(watch) })
    if (good || watch.name) fresh.push({ name: watch.name ??= ++names, burst: good ? found.at(-1) : null })
    if (!burst) return
    burnt.push({ x: watch.x, y: watch.y + 0.3 * watch.now, r: 1.2 * watch.now, time: watch.rays.at(-1).time })
  }

  function end() {
    for (const watch of open) close(watch)
    open = []
    return alone(found)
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
function take(data, rgb, count) {
  // Grey, RGB or RGBA.
  const parts = data.length / count
  if (parts === 3) { rgb.set(data); return }
  for (let i = 0, p = 0, q = 0; i < count; i++, p += parts, q += 3) {
    rgb[q] = data[p]
    rgb[q + 1] = parts > 1 ? data[p + 1] : data[p]
    rgb[q + 2] = parts > 1 ? data[p + 2] : data[p]
  }
}

function coarse(now, width, cell, cw, ch) {
  // Means of cells in the strongest and in the weakest colour.
  const { rgb, high, low } = now, part = 1 / (cell * cell), step = width * 3
  for (let y = 0, at = 0; y < ch; y++) for (let x = 0, i = y * cell * step; x < cw; x++, at++) {
    let r = 0, g = 0, b = 0
    for (let k = 0; k < cell; k++, i += 3) for (let j = 0, q = i; j < cell; j++, q += step) { r += rgb[q]; g += rgb[q + 1]; b += rgb[q + 2] }
    high[at] = (r > g ? (r > b ? r : b) : g > b ? g : b) * part
    low[at] = (r < g ? (r < b ? r : b) : g < b ? g : b) * part
  }
  widen(high, now.highNear, cw, ch)
  widen(low, now.lowNear, cw, ch)
  soften(high, now.highSoft, cw, ch)
  soften(low, now.lowSoft, cw, ch)
  widen(now.highSoft, now.highSoftNear, cw, ch)
  widen(now.lowSoft, now.lowSoftNear, cw, ch)
}

function soften(from, to, cw, ch) {
  // Means of 3 x 3 cells.
  for (let y = 1; y < ch - 1; y++) for (let x = 1, i = y * cw + 1; x < cw - 1; x++, i++) {
    to[i] = (from[i - cw - 1] + from[i - cw] + from[i - cw + 1] + from[i - 1] + from[i] + from[i + 1] + from[i + cw - 1] + from[i + cw] + from[i + cw + 1]) / 9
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
