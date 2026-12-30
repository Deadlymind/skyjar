// A sound as a row of heights from 0 to 1, for the time line.
export function heights(sound, n) {
  const out = new Array(n), step = sound.length / n
  let most = 0
  for (let i = 0; i < n; i++) {
    let top = 0
    for (let k = Math.floor(i * step), end = Math.max(k + 1, Math.floor((i + 1) * step)); k < end; k += 3) { const v = Math.abs(sound[k] ?? 0); if (v > top) top = v }
    out[i] = top; if (top > most) most = top
  }
  return out.map(v => most > 1e-5 ? Math.round(100 * v / most) / 100 : 0)
}
