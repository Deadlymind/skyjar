// The finder sees every light that opens, in a real show also the many small ones that come out of a
// large burst. Which of them are worth a jar? The large and sure ones, a dozen at most.
//
//   small(bursts, wide) -> the set of those that are only a part of another one, too many (then `many`
//                          is true), or larger than any burst can be in a picture that is `wide` pixels long

const MOST = 12
// From here on a find counts as a burst. In films of real fireworks about 5 of 6 such finds were real, but
// only half of those below: they are shown pale, and a person decides.
export const REAL = 0.73

export function small(bursts, wide = 320) {
  const weight = b => (b.radius || 1) * (0.25 + 0.75 * (b.sure ?? 1)) * (b.tapped ? 100 : (b.sure ?? 1) < REAL ? 0.001 : 1), order = [...bursts].sort((a, b) => weight(b) - weight(a)), good = [], out = new Set()
  for (const b of order) {
    const part = !b.tapped && good.some(a => {
      const late = b.time - a.time, far = Math.hypot(b.x - a.x, b.y - a.y)
      // The stars of a burst burst themselves, inside of it and soon after it. And one burst can be seen twice.
      return (b.radius < 0.62 * a.radius && late > -0.15 && late < 1.6 && far < 1.1 * a.radius) || (Math.abs(late) < 0.3 && far < 0.45 * a.radius)
    })
    if (!b.tapped && b.radius > 0.42 * wide) { out.add(b); continue } // the whole sky lights up: smoke, or the phone swings
    const late = good.length >= MOST && !b.tapped
    if (late && !part && (b.sure ?? 1) >= REAL) out.many = true
    if (part || late) out.add(b); else good.push(b)
  }
  return out
}
