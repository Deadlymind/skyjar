// How far the hand has moved the picture: follows lamps, windows and roofs, not the firework.
//
// Marks are places with a strong edge that have kept their brightness for a while. Each new
// picture is shifted until its edges fit the marks. A mark that disagrees for long is dropped,
// a new one is taken only from a place that was calm for a second. Where nothing stands still in
// the picture, the answer is the last sure place.

const MOST = 90 // marks for each direction

export function steadyHand(width, height) {
  const count = width * height
  const still = new Float32Array(count), calm = new Float32Array(count), now = new Uint8Array(count)
  const grid = Math.max(6, Math.round(Math.max(width, height) / 40))
  let marks = [], last = null, looked = -Infinity, learnt = 0
  // Place of the remembered scene against the first picture, and of the new picture against it.
  let baseX = 0, baseY = 0, x = 0, y = 0

  // busy: circles { x, y, r } in the picture where something burns.
  return function follow(rgb, time, busy = []) {
    // Green and the stronger one of the others: lamps are orange, white or blue.
    for (let i = 0, q = 0; i < count; i++, q += 3) now[i] = (rgb[q + 1] + (rgb[q] > rgb[q + 2] ? rgb[q] : rgb[q + 2])) >> 1
    const first = last === null, pause = first ? 0 : time - last
    last = time
    if (first) still.set(now)
    if (first || time - looked > 0.4) { look(first, busy); looked = time }
    const sure = search(busy)
    // Nothing to hold on to: most likely the hand is where it usually is.
    if (!sure) { x *= Math.exp(-pause / 0.5); y *= Math.exp(-pause / 0.5) }
    if (first || time - learnt > 0.09) { remember(first, first ? 0 : time - learnt); learnt = time }
    return { x: baseX + x, y: baseY + y, sure, marks }
  }

  function look(first, busy) {
    marks = marks.filter(m => m.good > -8)
    const taken = new Set(marks.map(m => m.n + ':' + Math.floor(m.i / grid) + ':' + Math.floor(m.j / grid)))
    for (const n of [0, 1]) {
      const step = n ? width : 1, list = []
      for (let gy = 0; gy < height; gy += grid) for (let gx = 0; gx < width; gx += grid) {
        if (taken.has(n + ':' + gx / grid + ':' + gy / grid)) continue
        let best = null
        for (let j = Math.max(2, gy); j < Math.min(height - 2, gy + grid); j++) for (let i = Math.max(2, gx); i < Math.min(width - 2, gx + grid); i++) {
          const k = j * width + i, edge = still[k + step] - still[k - step], worth = Math.abs(edge)
          if (worth < 16 || (!first && calm[k] < 1) || (best && worth <= best.worth)) continue
          best = { k, i, j, n, edge, worth, good: first ? 0 : 10 }
        }
        if (best && !busy.some(b => Math.hypot(best.i + x - b.x, best.j + y - b.y) < b.r)) list.push(best)
      }
      list.sort((a, b) => b.worth - a.worth)
      marks.push(...list.slice(0, Math.max(0, MOST - marks.filter(m => m.n === n).length)))
    }
  }

  function search(busy) {
    // Where something burns, only the marks that were proved before are of use.
    for (const m of marks) m.busy = busy.some(b => Math.hypot(m.i + x - b.x, m.j + y - b.y) < b.r)
    const used = marks.filter(m => !m.busy || m.good > 8)
    for (const m of used) m.weight = Math.min(80, m.worth) * (m.good > 8 ? 1 : m.good > 2 ? 0.5 : m.good < -2 ? 0.05 : 0.2)

    // How far a mark is from its old look: 0 is the same, 1 is gone.
    const off = (m, dx, dy) => {
      const i = m.i + dx, j = m.j + dy
      if (i < 1 || j < 1 || i >= width - 1 || j >= height - 1) return 1
      const k = j * width + i, step = m.n ? width : 1
      return Math.abs(now[k + step] - now[k - step] - m.edge) / m.worth
    }
    // Marks vote for a place. One that is hidden or gone has no vote, it does not vote against.
    const votes = [0, 0]
    const agree = (dx, dy) => {
      votes[0] = votes[1] = 0
      for (const m of used) { const v = off(m, dx, dy); if (v < 0.6) votes[m.n] += m.weight * (1 - v / 0.6) }
      return votes[0] + votes[1]
    }
    // Only marks that have proved themselves in several parts of the picture may say that the
    // phone was swung. One comet or one lamp alone may only explain a small shake.
    const parts = new Set(used.filter(m => m.good > 8 && m.worth > 25).map(m => Math.floor(m.i / grid / 4) + ':' + Math.floor(m.j / grid / 4)))
    const most = parts.size >= 3 ? Infinity : 0.022 * width
    let best = 0, bx = 0, by = 0
    const look = (cx, cy) => {
      for (let dy = cy - 5; dy <= cy + 5; dy++) for (let dx = cx - 5; dx <= cx + 5; dx++) {
        if (Math.abs(dx) > most || Math.abs(dy) > most) continue
        // A hand moves little from one picture to the next.
        const v = agree(dx, dy) * (1 - 0.01 * Math.min(12, Math.hypot(dx - x, dy - y)))
        if (v > best) { best = v; bx = dx; by = dy }
      }
    }
    const cx = Math.round(x), cy = Math.round(y)
    look(cx, cy)
    // Back to the resting place after something led us astray.
    if (Math.abs(cx) > 3 || Math.abs(cy) > 3) look(0, 0)
    // Edges in both directions are needed: a few strong ones or many weak ones.
    const middle = agree(bx, by)
    if (Math.min(votes[0], votes[1]) < 30) return false
    // Between the pixels: the highest point of a parabola.
    const part = (a, c) => { const d = 2 * middle - a - c; return d > 0.01 * middle ? Math.max(-0.5, Math.min(0.5, (c - a) / (2 * d))) : 0 }
    x = bx + part(agree(bx - 1, by), agree(bx + 1, by))
    y = by + part(agree(bx, by - 1), agree(bx, by + 1))
    for (const m of used) {
      const v = off(m, bx, by)
      m.good = Math.max(-10, Math.min(20, m.good + (v < 0.55 ? 1 : m.busy ? 0 : v > 0.9 ? -2 : -0.5)))
    }
    return true
  }

  function remember(first, pause) {
    // A long swing: carry the remembered scene along, so that it always covers the picture.
    if (Math.abs(x) > 14 || Math.abs(y) > 14) {
      const sx = Math.round(x), sy = Math.round(y)
      shift(still, sx, sy, now); shift(calm, sx, sy, null)
      baseX += sx; baseY += sy; x -= sx; y -= sy
      marks = marks.map(m => ({ ...m, i: m.i - sx, j: m.j - sy, k: (m.j - sy) * width + m.i - sx })).filter(m => m.i > 1 && m.j > 1 && m.i < width - 2 && m.j < height - 2)
    }
    if (first) return
    const part = 1 - Math.exp(-pause / 0.4)
    const sx = Math.round(x), sy = Math.round(y), i0 = Math.max(1, -sx), i1 = Math.min(width - 1, width - sx)
    for (let j = Math.max(0, -sy); j < Math.min(height, height - sy); j++) {
      for (let k = j * width + i0, q = (j + sy) * width + i0 + sx, end = j * width + i1; k < end; k++, q++) {
        const d = now[q] - still[k], slope = Math.abs(still[k + 1] - still[k - 1])
        still[k] += part * d
        // Half a pixel of doubt is allowed at an edge.
        calm[k] = (d < 0 ? -d : d) < 9 + 0.6 * slope ? calm[k] + pause : 0
      }
    }
  }

  function shift(buf, sx, sy, fill) {
    const old = buf.slice()
    for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) {
      const a = i + sx, b = j + sy
      buf[j * width + i] = a >= 0 && b >= 0 && a < width && b < height ? old[b * width + a] : fill ? fill[j * width + i] : 0
    }
  }
}
