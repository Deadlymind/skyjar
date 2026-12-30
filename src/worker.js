// The heavy work, beside the page: the finder for the pictures and the ear for the sound.
// Where a browser has no module workers, reader.js calls `handle` in the page itself.

import { lookAt, watchShow } from './finder.js'
import { listen } from './sound.js'

let show = null, first = null, answer = null
const plain = ({ bursts, places }) => ({ bursts, places })

export function handle(m) {
  switch (m.do) {
    case 'hear': { // the bangs, and the sound as a row of heights for the time line
      const { bangs, length } = listen(m.sound, m.rate)
      return { bangs: bangs.map(({ time, force, like }) => ({ time, force, like })), length, wave: heights(m.sound, 420) }
    }
    case 'start': show = watchShow(m.width, m.height); first = answer = null; return {}
    case 'picture': { const shift = show.picture(new Uint8ClampedArray(m.data), m.time); return { shift, news: show.news() } }
    case 'end': first = answer = show.end(m); show = null; return plain(answer)
    case 'tapped': { // `shift`: how far the hand has moved since the first picture
      const look = lookAt(m), same = b => Math.abs(b.time - look.time) < 0.1 && Math.hypot(b.x - look.x, b.y - look.y) < 0.12 * m.width
      look.x -= m.shift[0]; look.y -= m.shift[1]
      if (!answer.bursts.some(same)) first = answer = answer.add(look)
      return { ...plain(answer), at: answer.bursts.findIndex(same) }
    }
    case 'pick': answer = answer.pick(answer.bursts[m.burst], m.delay); return plain(answer)
    case 'again': answer = first; return plain(answer)
  }
}

function heights(sound, n) {
  const out = new Array(n), step = sound.length / n
  let most = 0
  for (let i = 0; i < n; i++) {
    let top = 0
    for (let k = Math.floor(i * step), end = Math.floor((i + 1) * step); k < end; k += 3) { const v = Math.abs(sound[k]); if (v > top) top = v }
    out[i] = top; if (top > most) most = top
  }
  return out.map(v => most > 1e-5 ? Math.round(100 * v / most) / 100 : 0)
}

if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  self.onmessage = ({ data }) => {
    try { self.postMessage({ id: data.id, answer: handle(data) }) } catch (error) { self.postMessage({ id: data.id, error: String(error?.message ?? error) }) }
  }
}
