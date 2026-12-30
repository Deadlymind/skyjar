// Why was no burst found? Because the sky stayed dark, because there was light of another kind, or
// because the phone was swinging. Seen from the same small pictures that the finder gets.
//
//   const why = watchLight(width, height); why.picture(data, time); why.end() -> 'dark', 'light' or 'shaky'

const FAR = 14 // so many pixels a picture can move and still be followed

export function watchLight(width, height) {
  const n = width * height, floor = new Float32Array(n >> 1), glow = [], ways = []
  let count = 0, last = null
  return {
    picture(data, time) {
      if (count++ % 3) return // every third picture is enough
      // The floor is how bright a place usually is. It falls at once and rises slowly, so lamps belong to it.
      const cols = new Float32Array(width), rows = new Float32Array(height)
      let bright = 0
      for (let i = 0, k = 0; k < floor.length; i += 2, k++) {
        const q = i * 4, v = Math.max(data[q], data[q + 1], data[q + 2]), f = floor[k]
        if (!last || v < f) floor[k] = v
        else { floor[k] = f + Math.min(3, v - f); if (v - f > 70) bright++ }
        const s = v > 24 ? Math.min(v, 120) : 0 // lamps and windows, but no glare
        cols[i % width] += s; rows[(i / width) | 0] += s
      }
      glow.push(bright / floor.length)
      if (last) { const [x, sx] = slide(last.cols, cols), [y, sy] = slide(last.rows, rows); if (sx + sy > 0) ways.push(Math.hypot(sx ? x : 0, sy ? y : 0) / (time - last.time) / Math.max(width, height)) }
      last = { time, cols, rows }
    },
    end() {
      const at = (list, part) => { const s = [...list].sort((a, b) => a - b); return s[Math.floor(part * (s.length - 1))] ?? 0 }
      const light = at(glow, 0.95), swing = at(ways, 0.6)
      return { light, swing, why: light < 0.0003 ? 'dark' : swing > 0.12 ? 'shaky' : 'light' }
    },
  }
}

// How far one profile has moved against the other, and whether that can be told at all.
function slide(a, b) {
  let best = 0, least = Infinity, still = 0, all = 0
  for (let i = 0; i < a.length; i++) all += a[i] + b[i]
  if (all < 24 * a.length) return [0, 0]
  for (let d = -FAR; d <= FAR; d++) {
    let sum = 0
    for (let i = FAR; i < a.length - FAR; i++) sum += Math.abs(a[i] - b[i + d])
    if (d === 0) still = sum
    if (sum < least) { least = sum; best = d }
  }
  return least < 0.8 * still ? [best, 1] : [0, 1]
}
