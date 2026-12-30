// The heavy work, beside the page: the finder for the pictures and the ear for the sound.
// Where a browser has no module workers, reader.js calls `handle` in the page itself.

import { watchShow } from './finder.js'
import { heights } from './heights.js'
import { listen } from './sound.js'
import { lookAt } from './tapped.js'
import { watchLight } from './why.js'

let show = null, light = null, answer = null, seen = null, look = null
const plain = ({ bursts, places, noisy }) => ({ bursts, places, noisy: !!noisy })

export function handle(m) {
  switch (m.do) {
    case 'hear': { // the bangs, and the sound as a row of heights for the time line
      const { bangs, length } = listen(m.sound, m.rate)
      return { bangs: bangs.map(({ time, force, like }) => ({ time, force, like })), length, wave: heights(m.sound, 420) }
    }
    case 'start': show = watchShow(m.width, m.height); light = watchLight(m.width, m.height); answer = null; return {}
    case 'picture': { const data = new Uint8ClampedArray(m.data), shift = show.picture(data, m.time); light.picture(data, m.time); return { shift, news: show.news() } }
    case 'end': answer = show.end(m); show = null; return { ...plain(answer), why: light.end() }
    // A person shows a burst. The pictures come once, then the ring can change.
    case 'look':
      if (m.pictures) seen = { width: m.width, pictures: m.pictures.map(p => ({ ...p, data: new Uint8ClampedArray(p.data) })) }
      look = lookAt({ ...seen, time: m.time, x: m.x, y: m.y, r: m.r })
      return { look }
    case 'add': { // if it is one that is known already, `same` says so
      const far = b => Math.abs(b.time - look.time) / 0.3 + Math.hypot(b.x - look.x, b.y - look.y) / Math.max(0.6 * look.radius, 0.6 * b.radius, 0.05 * seen.width)
      let same = -1, least = 1.1
      answer.bursts.forEach((b, i) => { const d = far(b); if (d < least) { least = d; same = i } })
      if (same >= 0) return { ...plain(answer), at: same, same: true }
      answer = answer.add(look)
      return { ...plain(answer), at: answer.bursts.findIndex(b => b.tapped && b.time === look.time) }
    }
    case 'drop': answer = answer.drop(m.bursts); return plain(answer) // those that are none
    case 'pick': answer = answer.pick(m.burst, m.delay); return plain(answer)
  }
}

if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  self.postMessage({ ready: true }) // everything has come over the net
  self.onmessage = ({ data }) => {
    try { self.postMessage({ id: data.id, answer: handle(data) }) } catch (error) { self.postMessage({ id: data.id, error: String(error?.message ?? error) }) }
  }
}
