// Which burst should a person listen to? The one that is easiest to judge: large, not in the same
// moment as another one, with a loud bang among its possible ones. Best is one that the person has shown.
//   clearest(bursts, { skip, length }) -> index, or -1. `length`: how long the film is

export function clearest(bursts, { skip = [], length = Infinity } = {}) {
  const wide = Math.max(1, ...bursts.map(b => b.radius || 0)), loud = Math.max(1, ...bursts.flatMap(b => (b.choices ?? []).map(c => c.force ?? 0)))
  let best = -1, most = -Infinity
  bursts.forEach((b, i) => {
    if (skip.includes(i) || length - b.time < 0.6) return // there has to be some sound after it
    const next = Math.min(3, ...bursts.filter(o => o !== b).map(o => Math.abs(o.time - b.time))), top = b.choices?.[0]
    const points = (b.radius || 0) / wide + 1.4 * Math.min(1, next / 0.8) + 0.6 * (b.sure ?? 1) + (b.tapped ? 1.5 : 0) + (top ? 0.5 + 0.9 * (top.force ?? 0) / loud + 1.6 * top.share + 0.12 * Math.max(-4, Math.min(4, top.like ?? 0)) : 0)
    if (points > most) { most = points; best = i }
  })
  return best
}
