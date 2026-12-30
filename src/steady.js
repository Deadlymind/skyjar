// How far the hand has moved the picture. Lamps, windows and roofs move together, sparks do not.
//
// Marks are small places with structure in two directions (a lamp, the corner of a roof). Every
// mark tells how far it has moved since it was chosen, and the marks vote. A new mark has no say
// until it has gone with the others for a while: sparks drift apart by then, lamps do not.
//
// The answer { x, y, sure, lost }, in pixels against the first picture:
//   sure      enough marks agree
//   not sure  nothing to hold on to (a black sky): the scene rests where it was
//   lost      there were marks, and none of them can be found any more: the phone was swung to
//             another place, or the film was cut. A new scene begins with this picture.
//   adrift    there are marks, but they cannot be found right now
//   fast      only new marks yet, and they move fast

const MOST = 72 // marks
const HALF = 2, N = 2 * HALF + 1 // the patch around a mark, in cells of the coarse picture

// `cells`: the coarse picture (grey, cw x ch); one cell is `cell` pixels wide.
export function steadyHand(cw, ch, cell) {
  const tile = Math.max(6, Math.round(Math.max(cw, ch) / 20))
  let marks = [], before = null, last = 0, looked = -Infinity
  let x = 0, y = 0, vx = 0, vy = 0 // in cells
  let tx = 0, ty = 0 // where the new marks would put the scene, while there are only new ones
  let held = false, gone = 0 // is there a proved scene, and since when is it missing

  // busy: circles { x, y, r } in the picture (pixels) where something burns.
  return function follow(cells, time, busy = []) {
    const hot = busy.map(b => ({ x: b.x / cell, y: b.y / cell, r: b.r / cell }))
    let sure = false, lost = false, moves = 0
    if (before && time > last) {
      const ax = tx, ay = ty
      sure = held ? vote(cells, time, hot) || swing(cells, hot) : prove(cells, time, hot)
      if (sure) gone = 0
      else {
        vx = vy = 0
        gone ||= time
        if (time - gone > (held ? 0.25 : 0.4)) { lost = held; held = false; marks = []; looked = -Infinity; gone = 0; tx = ty = 0 }
      }
      if (!held && sure) moves = Math.hypot(tx - ax, ty - ay) / (time - last)
    }
    if (time - looked > 0.3) { choose(cells, time, hot); looked = time }
    last = time
    ;(before ??= new Uint8Array(cw * ch)).set(cells)
    return { x: x * cell, y: y * cell, sure: sure && held, lost, adrift: held && !sure, fast: moves > 0.15 * Math.max(cw, ch) }
  }

  // Every mark looks for itself near the expected place, and the largest group that agrees wins.
  // One that is hidden or gone has no vote, and does not vote against.
  function group(cells, ex, ey, hot) {
    const found = []
    for (const m of marks) {
      const cx = Math.round(m.x + ex), cy = Math.round(m.y + ey)
      m.outside = cx <= HALF || cy <= HALF || cx >= cw - HALF - 1 || cy >= ch - HALF - 1
      if (m.outside) continue
      const hit = match(cells, m.patch, cx, cy, 4)
      m.burns = hot.some(b => (m.x + ex - b.x) ** 2 + (m.y + ey - b.y) ** 2 < b.r * b.r)
      if (hit.off < 0.6 * m.worth) found.push({ m, dx: hit.x - m.x, dy: hit.y - m.y, say: (m.proved ? 1 : 0.2) * (m.burns ? 0.3 : 1) })
      else m.good -= m.burns ? 0.2 : 0.5
    }
    return agree(found, 0.8)
  }

  function vote(cells, time, hot) {
    const best = group(cells, x + vx, y + vy, hot), proved = best ? best.list.filter(f => f.m.proved && !f.m.burns).length : 0
    if (!proved || best.share < (proved > 1 ? 0.4 : 0.6)) return false
    vx = 0.5 * (best.dx - x); vy = 0.5 * (best.dy - y)
    x = best.dx; y = best.dy
    for (const f of best.found) {
      const { m } = f, off = Math.max(Math.abs(f.dx - x), Math.abs(f.dy - y))
      if (off > 0.8) { m.good -= m.burns ? 0.3 : 1; continue }
      m.good = Math.min(12, m.good + 1)
      m.x += 0.06 * (f.dx - x); m.y += 0.06 * (f.dy - y) // the hand turns a little, too
      if (time - m.since > 0.4 && m.good > 4) m.proved = true
    }
    marks = marks.filter(m => m.good > -6)
    return true
  }

  // Only new marks: they have to stay together for a while, the fewer they are the longer. What
  // they tell moves nothing until then, and the scene goes on from where it is.
  function prove(cells, time, hot) {
    const best = group(cells, tx, ty, hot)
    if (!best || best.share < 0.6 || best.list.length < 2) return false
    tx = best.dx; ty = best.dy
    const old = best.list.filter(f => time - f.m.since > 0.4), all = marks.filter(m => time - m.since > 0.4 && !m.outside), n = old.length
    marks = marks.filter(m => m.good > -6)
    if (n < 2) return true
    // Sparks go together only in part, and many of them are gone by now. And three marks on one
    // comet are one witness, not three.
    const age = time - Math.min(...old.map(f => f.m.since)), moved = Math.hypot(tx, ty), xs = old.map(f => f.m.x), ys = old.map(f => f.m.y)
    const wide = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) > 0.1 * Math.max(cw, ch)
    if (best.share > 0.72 && n > 0.5 * all.length && wide && (n >= 5 || (moved < 4 && age > (n > 2 ? 0.8 : 1.4)))) {
      const keep = new Set(old.map(f => f.m))
      marks = marks.filter(m => keep.has(m))
      for (const f of old) { f.m.x = f.m.x + f.dx - x; f.m.y = f.m.y + f.dy - y; f.m.proved = true; f.m.good = 6 }
      held = true; tx = ty = 0
    }
    return true
  }

  // The marks are lost. Everything with structure in the last picture is looked for far and wide:
  // in a swing lamps are smeared, but alike in two pictures that follow each other.
  function swing(cells, hot) {
    const found = [], all = corners(before, 40, hot)
    for (const m of all) {
      const hit = match(cells, m.patch, m.x, m.y, Math.round(0.13 * Math.max(cw, ch)))
      if (hit.off < 0.6 * m.worth) found.push({ m, dx: hit.x - m.x, dy: hit.y - m.y, say: 1 })
    }
    const best = agree(found, 1.2)
    if (!best || best.list.length < 4 || best.list.length < 0.35 * all.length || best.share < 0.6) return false
    if (Math.max(Math.abs(best.dx), Math.abs(best.dy)) < 2.5) return false // no swing: the marks would have been found, and sparks do this too
    x += best.dx; y += best.dy; vx = 0.7 * best.dx; vy = 0.7 * best.dy
    marks = marks.filter(m => m.good > -6)
    return true
  }

  function agree(found, wide) {
    let best = null
    for (const a of found) {
      let say = 0
      for (const b of found) if (Math.abs(a.dx - b.dx) < wide && Math.abs(a.dy - b.dy) < wide) say += b.say
      if (!best || say > best.say) best = { say, a }
    }
    if (!best) return null
    const list = found.filter(b => Math.abs(best.a.dx - b.dx) < wide && Math.abs(best.a.dy - b.dy) < wide)
    let sx = 0, sy = 0, sum = 0, all = 0
    for (const f of list) { sx += f.say * f.dx; sy += f.say * f.dy; sum += f.say }
    for (const f of found) all += f.say
    return { list, found, share: sum / all, dx: sx / sum, dy: sy / sum }
  }

  // The place near cx, cy that looks most like the patch. The mean brightness does not count: a
  // glow over everything changes nothing. Between the cells: the lowest point of a parabola.
  function match(cells, patch, cx, cy, reach) {
    const x0 = Math.max(HALF, cx - reach), x1 = Math.min(cw - HALF - 1, cx + reach), y0 = Math.max(HALF, cy - reach), y1 = Math.min(ch - HALF - 1, cy + reach)
    let best = Infinity, bx = cx, by = cy
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
      const v = difference(cells, patch, i, j, best)
      if (v < best) { best = v; bx = i; by = j }
    }
    const part = (a, c) => { const d = a + c - 2 * best; return d > 0.02 * best + 1 ? Math.max(-0.5, Math.min(0.5, (a - c) / (2 * d))) : 0 }
    const sx = bx > HALF && bx < cw - HALF - 1 ? part(difference(cells, patch, bx - 1, by, Infinity), difference(cells, patch, bx + 1, by, Infinity)) : 0
    const sy = by > HALF && by < ch - HALF - 1 ? part(difference(cells, patch, bx, by - 1, Infinity), difference(cells, patch, bx, by + 1, Infinity)) : 0
    return { x: bx + sx, y: by + sy, off: best }
  }

  function difference(cells, patch, i, j, limit) {
    const from = (j - HALF) * cw + i - HALF
    let mean = 0, sum = 0
    for (let b = 0, q = from; b < N; b++, q += cw) mean += cells[q] + cells[q + 1] + cells[q + 2] + cells[q + 3] + cells[q + 4]
    mean /= N * N
    for (let b = 0, k = 0, q = from; b < N; b++, q += cw) {
      for (let a = 0; a < N; a++, k++) { const d = cells[q + a] - mean - patch[k]; sum += d < 0 ? -d : d }
      if (sum > limit) return sum
    }
    return sum
  }

  function choose(cells, time, hot) {
    marks = marks.filter(m => !m.outside)
    const sx = held ? x : tx, sy = held ? y : ty
    for (const m of corners(cells, MOST - marks.length, hot, marks, sx, sy)) marks.push({ x: m.x - sx, y: m.y - sy, patch: m.patch, worth: m.worth, since: time, good: 0, proved: false, outside: false, burns: false })
  }

  // The strongest corner of every tile of the picture that has no mark yet.
  function corners(cells, most, hot, have = [], sx = 0, sy = 0) {
    const list = [], taken = new Set(have.map(m => Math.floor((m.x + sx) / tile) + ':' + Math.floor((m.y + sy) / tile)))
    if (most < 4) return list
    for (let ty = 0; ty * tile < ch; ty++) for (let tx = 0; tx * tile < cw; tx++) {
      if (taken.has(tx + ':' + ty)) continue
      let top = 900, bx = -1, by = -1
      for (let j = Math.max(HALF + 1, ty * tile), jn = Math.min(ch - HALF - 1, (ty + 1) * tile); j < jn; j++) for (let i = Math.max(HALF + 1, tx * tile), at = j * cw + i, end = Math.min(cw - HALF - 1, (tx + 1) * tile); i < end; i++, at++) {
        if (cells[at] < 14 && cells[at + 1] < 14 && cells[at + cw] < 14) continue // most of a night is black
        let xx = 0, yy = 0, xy = 0
        for (let q = at - cw - 1, b = 0; b < 3; b++, q += cw - 3) for (let a = 0; a < 3; a++, q++) {
          const gx = cells[q + 1] - cells[q - 1], gy = cells[q + cw] - cells[q - cw]
          xx += gx * gx; yy += gy * gy; xy += gx * gy
        }
        // The smaller one of the two strengths: an edge alone could slide along itself.
        const least = (xx + yy - Math.sqrt((xx - yy) * (xx - yy) + 4 * xy * xy)) / 2
        if (least > top) { top = least; bx = i; by = j }
      }
      if (bx < 0 || hot.some(b => (bx - b.x) ** 2 + (by - b.y) ** 2 < b.r * b.r)) continue
      const patch = new Float32Array(N * N)
      let mean = 0, worth = 0
      for (let b = 0, k = 0; b < N; b++) for (let a = 0; a < N; a++, k++) mean += patch[k] = cells[(by + b - HALF) * cw + bx + a - HALF]
      for (let k = 0; k < N * N; k++) { patch[k] -= mean / (N * N); worth += Math.abs(patch[k]) }
      if (worth > 60) list.push({ x: bx, y: by, top, patch, worth })
    }
    return list.sort((a, b) => b.top - a.top).slice(0, most)
  }
}
