// A burst that a person has shown: with a tap on its middle, or with a ring around it.
//
//   const look = lookAt({ pictures, width, time, x, y, r })
//
// pictures: the second or two before the tap and a little after it, [{ time, data, shift }], RGBA bytes
//           and how far the hand had moved since the first picture of the film, [x, y]
// time, x, y: the tap, in seconds and in pixels of that picture.   r: the ring, or nothing: then it is guessed
//
// When did the burst open? People tap when it is wide open, so the way goes back to where the light
// at that place grew the most. Only light that was not there before counts: lamps and windows and
// the sparks of older bursts stay out of the ring and out of the colours.

export function lookAt({ pictures, width, time, x, y, r = 0 }) {
  const height = pictures[0].data.length / 4 / width, long = Math.max(width, height), unit = long / 320
  const at = pictures.reduce((best, p) => Math.abs(p.time - time) < Math.abs(best.time - time) ? p : best), rest = [0, 0]
  // The place in every picture: the hand moves on.
  const place = p => [x + (p.shift ?? rest)[0] - (at.shift ?? rest)[0], y + (p.shift ?? rest)[1] - (at.shift ?? rest)[1]]

  // ---- when did it open? ----
  const reach = Math.max(14 * unit, 0.42 * r), light = pictures.map(p => sum(p.data, width, height, ...place(p), reach))
  const grows = pictures.map((p, i) => {
    if (p.time > time + 0.02) return 0
    let k = i
    while (k < pictures.length - 1 && pictures[k + 1].time < p.time + 0.11) k++
    // Shows shoot again and again to the same place: the burst that is open now began not long ago.
    return (light[k] - light[i]) * Math.exp((p.time - time) / 1.6)
  })
  let start = grows.indexOf(Math.max(...grows)), most = grows[start]
  const first = grows.findIndex((g, i) => g > 0.4 * most && pictures[i].time > pictures[start].time - 0.3) // many bursts begin with a flash
  if (most > 0 && first >= 0) { start = first; most = grows[first] }
  const low = light[start]
  while (start < pictures.length - 1 && light[start] < low + 0.2 * most) start++
  // It burned already when the film began, or it cannot be seen at all.
  if (!(most > 0)) start = Math.max(0, pictures.findIndex(p => p.time > time - 0.35))
  const opened = pictures[start].time

  // ---- the light that is new ----
  // Everything is seen from the tapped place. What was bright just before the burst is subtracted.
  const R = Math.round(Math.max(0.3 * long, 1.25 * r)), side = 2 * R + 1, before = new Uint8Array(side * side), old = pictures.filter(p => p.time < opened - 0.03 && p.time > opened - 0.4)
  for (const p of old) each(p, place(p), (i, q, d) => { const v = Math.max(d[q], d[q + 1], d[q + 2]); if (v > before[i]) before[i] = v })
  function each(p, [px, py], what) {
    const { data } = p, cx = Math.round(px), cy = Math.round(py)
    for (let j = -R; j <= R; j++) { const row = cy + j; if (row < 0 || row >= height) continue; for (let i = -R; i <= R; i++) { const col = cx + i; if (col >= 0 && col < width) what((j + R) * side + i + R, (row * width + col) * 4, data) } }
  }
  const fresh = (d, q, i) => { const v = Math.max(d[q], d[q + 1], d[q + 2]) - spread(i); return v > 38 ? Math.min(v, 200) : 0 }
  const spread = i => Math.max(before[i], before[i - 1] ?? 0, before[i + 1] ?? 0, before[i - side] ?? 0, before[i + side] ?? 0) // a lamp may shake by a pixel

  // ---- the ring ----
  // One picture may show the burst while it is small, dark for a moment, or beside another one. So
  // five of them are asked, and the ring in the middle of the answers counts.
  let mx = 0, my = 0, radius = r
  if (!r) {
    const near = late => pictures.reduce((a, b) => Math.abs(b.time - opened - late) < Math.abs(a.time - opened - late) ? b : a)
    const rings = [at, ...[0.25, 0.45, 0.65, 0.85].map(near)].map(ringOf).sort((a, b) => a.radius - b.radius)
    const best = rings[2].radius > 0.05 * long ? rings[2] : rings.find(o => o.radius > 0.05 * long) ?? rings[4]
    mx = best.mx; my = best.my; radius = Math.max(0.018 * long, best.radius)
  }
  // The ring that fits the new light of one picture.
  function ringOf(p) {
    const spots = [], step = 3 * unit
    let mx = 0, my = 0, radius = 0.1 * long
    each(p, place(p), (i, q, d) => { const w = fresh(d, q, i); if (w) spots.push([i % side - R, Math.floor(i / side) - R, w]) })
    if (spots.length < 12) return { mx, my, radius: 0 }
    for (let round = 0; round < 6; round++) {
      // How much new light stands how far from the middle? The burst ends where nearly nothing comes any more.
      const rings = new Float64Array(Math.ceil(R * 1.5 / step))
      for (const [a, b, w] of spots) rings[Math.floor(Math.hypot(a - mx, b - my) / step)] += w
      const dense = rings.map((v, k) => v / (2 * k + 1)), top = Math.max(...dense.slice(0, 1 + Math.ceil(0.5 * R / step)))
      if (!(top > 0)) break
      let end = 1, empty = 0
      for (let k = 0; k < rings.length && empty < 4; k++) if (dense[k] > 0.05 * top) { end = k + 1; empty = 0 } else empty++
      let all = 0, part = 0, k = 0
      for (let i = 0; i < end; i++) all += rings[i]
      while (k < end && part < 0.93 * all) part += rings[k++]
      radius = Math.min(0.42 * long, k * step)
      // The middle of that light, but never far away from the tap.
      let n = 0, a = 0, b = 0
      for (const [i, j, w] of spots) if (Math.hypot(i - mx, j - my) < radius * 1.15) { n += w; a += i * w; b += j * w }
      if (!n) break
      const far = Math.hypot(a / n, b / n), hold = Math.min(1, 0.4 * radius / (far || 1))
      mx = a / n * hold; my = b / n * hold
    }
    return { mx, my, radius }
  }

  // ---- its colours ----
  const sums = new Map(), mine = pictures.filter(p => p.time > opened + 0.12 && p.time < Math.max(opened + 0.75, time + 0.05)), some = mine.length ? mine : [at]
  for (const p of some.filter((_, i) => i % Math.ceil(some.length / 6) === 0)) each(p, place(p), (i, q, d) => {
    if (Math.hypot(i % side - R - mx, Math.floor(i / side) - R - my) > radius) return
    const w = fresh(d, q, i)
    if (!w) return
    const red = d[q], green = d[q + 1], blue = d[q + 2], high = Math.max(red, green, blue), span = high - Math.min(red, green, blue)
    const hue = span < 0.2 * high ? null : ((high === red ? (green - blue) / span : high === green ? 2 + (blue - red) / span : 4 + (red - green) / span) * 60 + 360) % 360
    const key = hue === null ? -1 : Math.floor(((hue + 12) % 360) / 24), s = sums.get(key) ?? { n: 0, x: 0, y: 0 }, k = w * (hue === null ? 0.3 : 0.4 + span / high)
    s.n += k; if (hue !== null) { s.x += k * Math.cos(hue * Math.PI / 180); s.y += k * Math.sin(hue * Math.PI / 180) }
    sums.set(key, s)
  })
  const list = [...sums].sort((a, b) => b[1].n - a[1].n).slice(0, 2), all = list.reduce((s, [, v]) => s + v.n, 0)
  const colours = list.length ? list.map(([key, v]) => ({ hue: key < 0 ? null : (Math.atan2(v.y, v.x) * 180 / Math.PI + 360) % 360, share: v.n / all })) : [{ hue: 38, share: 1 }]

  const [sx, sy] = at.shift ?? rest
  return {
    time: opened, x: x + mx - sx, y: y + my - sy, sure: 1, kind: 'round', kindSure: 0, colours, radius, radiusSure: r ? 1 : 0.5, curve: [], burn: 1.5,
    delay: null, distance: null, distanceSure: 0, from: null, choices: [], tapped: true,
  }
}

// All the light around a place.
function sum(data, width, height, x, y, reach) {
  let all = 0
  for (let j = Math.max(0, Math.ceil(y - reach)); j <= Math.min(height - 1, y + reach); j++) for (let i = Math.max(0, Math.ceil(x - reach)); i <= Math.min(width - 1, x + reach); i++) {
    if (Math.hypot(i - x, j - y) > reach) continue
    const q = (j * width + i) * 4
    all += Math.max(data[q], data[q + 1], data[q + 2])
  }
  return all
}
