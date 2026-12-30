// The whole way from a film to its bursts. The pictures come one after the other and are not kept:
//
//   const show = watchShow(width, height)          // small pictures, about 320 pixels long
//   show.picture(data, time)                       // for each: grey, RGB or RGBA bytes, seconds
//   const answer = show.end({ sound, rate, celsius })   // { bursts, places, bangs, until, pick, add, drop }
//   answer.pick(burst, delay)                      // a person says which bang it was: the same again, with
//                                                  // better distances for all; the burst itself or its number
//   answer.add(look)                               // a person shows a burst that is missing (tapped.js)
//   answer.drop(burst)                             // a person says that this one is none; or a list of them
//   answer.noisy                                   // so many bangs that none can be told from the others
//
// `picture` may get the same array again and again with new content. It answers with how far the
// hand has moved since the first picture; x and y of the bursts are places in the first picture.
// `show.news()` tells what is new since it was asked the last time: [{ name, early, burst }].
//
// A burst: {
//   time, x, y, sure        when and where it broke, and how sure it is a burst. Counted on the real
//                           films it learned from: 47 of 51 are real from 0.9 on, 75 of 89 from
//                           0.73 on, 23 of 40 below that (say "maybe")
//   kind, kindSure          round, ring, willow, palm or crackling
//   colours                 [{ hue, share }], strongest first; hue in degrees, null is white
//   radius, radiusSure      half its width in pixels while it burned; below 0.5 say "about"
//   curve, burn             [[seconds, pixels]]: how it opened; and how long it burned
//   delay, distance         seconds and metres; null is "not sure"
//   distanceSure, from      `from` is "bang" for its own bang (below 0.85 say "maybe"), "place" when
//                           only the bangs of the others are known: it flew from there too, so
//                           say "about"; "person" when it was picked
//   choices                 up to three bangs that can be its own, best first: [{ delay, distance,
//                           share }]. When the finder is not sure, a person can listen and pick.
// }
// metres() in metres.js turns distance, place and radius into height and width.

import { watchFilm } from './film.js'
import { coloursOf, kindOf } from './kinds.js'
import { speedOfSound } from './metres.js'
import { curveOf, measure, widthOf } from './shape.js'
import { delays, listen } from './sound.js'

export function watchShow(width, height) {
  const film = watchFilm(width, height), times = []
  const gap = () => { const steps = times.slice(1).map((t, i) => t - times[i]).sort((a, b) => a - b); return steps[steps.length >> 1] ?? 0 }
  return {
    picture(data, time) {
      if (!(time > (times.at(-1) ?? -Infinity))) return film.shift()
      times.push(time)
      film.picture(data, time)
      return film.shift()
    },
    // While the film still runs. Each burst is described alone here, first while it still burns and
    // again when it is over; only the end, with all of them known, says it for good. The kind shows
    // late: until then a burst is just round.
    news: () => film.news().map(({ name, early, burst }) => {
      const b = burst && describe(measure([burst])[0], gap())
      if (b && early) Object.assign(b, { kind: 'round', kindSure: 0 })
      return { name, early: !!early, burst: b }
    }),
    end({ sound = null, rate = 0, celsius = 5 } = {}) {
      const step = gap(), looks = measure(film.end()).map(look => describe(look, step))
      return withSound(looks, sound?.length && rate ? listen(sound, rate) : null, speedOfSound(celsius), times.at(-1) ?? 0)
    },
  }
}

// The bangs come to the bursts, and a person can pick one. `until`: the time of the last picture.
function withSound(looks, heard, speed, until) {
  const first = heard ? findDistances(looks, heard, speed) : { bursts: looks, places: [] }
  const bangs = (heard?.bangs ?? []).map(({ time, force, like }) => ({ time, force, like }))
  // The same with other looks, and everything that was picked is picked again.
  const again = (list, picked) => {
    let next = withSound(list, heard, speed, until)
    for (const [i, delay] of picked) if (list.includes(looks[i])) next = next.pick(list.indexOf(looks[i]), delay)
    return next
  }
  const answer = (result, picked) => ({
    ...result, bangs, until,
    pick(burst, delay) {
      const at = typeof burst === 'number' ? burst : result.bursts.indexOf(burst)
      if (!heard || !result.bursts[at]) return this
      const more = new Map([...picked, [at, delay]]), known = []
      // Two picks that agree speak for one place, others for two or three.
      for (const d of more.values()) if (known.length < 3 && !known.some(k => near(k, d))) known.push(d)
      const next = findDistances(looks, heard, speed, known)
      next.bursts.forEach((b, i) => { b.choices = first.bursts[i].choices })
      for (const [i, own] of more) Object.assign(next.bursts[i], { delay: own, distance: own * speed, distanceSure: 1, from: 'person', place: known.findIndex(k => near(k, own)) })
      return answer(next, more)
    },
    add: look => again([...looks, look].sort((a, b) => a.time - b.time), picked),
    drop(some) { const out = [some].flat().map(b => typeof b === 'number' ? b : result.bursts.indexOf(b)); return again(looks.filter((_, i) => !out.includes(i)), picked) },
  })
  return answer(first, new Map())
}
const near = (a, b) => Math.abs(a - b) < 0.03 + 0.08 * Math.min(a, b)

// A person has tapped a burst that the finder did not see. `pictures`: the second before the tap and
// a little after it, [{ time, data }] with RGBA bytes. When did it open? People tap when it is wide
// open, so the way goes back to where the light around that place grew the most. The colours come
// from a moment after that; nobody knows its size.
export function lookAt({ time, x, y, pictures, width }) {
  const height = pictures[0].data.length / 4 / width, reach = 16 * Math.max(width, height) / 320, sums = new Map()
  const light = pictures.map(({ data }) => {
    let sum = 0
    for (let j = Math.max(0, Math.round(y - reach)); j < Math.min(height, y + reach); j++) for (let i = Math.max(0, Math.round(x - reach)); i < Math.min(width, x + reach); i++) if (Math.hypot(i - x, j - y) < reach) { const q = (j * width + i) * 4; sum += Math.max(data[q], data[q + 1], data[q + 2]) }
    return sum
  })
  // How much the light grows within a tenth of a second. The strongest growth, or one shortly before
  // it that is nearly as strong: many bursts begin with a flash.
  const grows = pictures.map((p, i) => { let k = i; while (k < pictures.length - 1 && pictures[k + 1].time < p.time + 0.11) k++; return p.time > time ? 0 : light[k] - light[i] })
  let start = grows.indexOf(Math.max(...grows)), most = grows[start]
  const first = grows.findIndex((g, i) => g > 0.4 * most && pictures[i].time > pictures[start].time - 0.3)
  if (most > 0 && first >= 0) { start = first; most = grows[first] }
  const low = light[start]
  while (start < pictures.length - 1 && light[start] < low + 0.2 * most) start++
  if (!most) start = Math.max(0, pictures.findIndex(p => p.time > time - 0.35))
  time = pictures[start].time
  const { data } = pictures[Math.min(pictures.length - 1, Math.max(start, pictures.findIndex(p => p.time > time + 0.25)))]
  for (let j = Math.max(0, Math.round(y) - 34); j < Math.min(height, y + 34); j++) for (let i = Math.max(0, Math.round(x) - 34); i < Math.min(width, x + 34); i++) {
    const q = (j * width + i) * 4, r = data[q], g = data[q + 1], b = data[q + 2], most = Math.max(r, g, b), least = Math.min(r, g, b)
    if (most < 60 || Math.hypot(i - x, j - y) > 34) continue
    const hue = most - least < 0.16 * most ? null : ((most === r ? (g - b) / (most - least) : most === g ? 2 + (b - r) / (most - least) : 4 + (r - g) / (most - least)) * 60 + 360) % 360
    const key = hue === null ? -1 : Math.floor(hue / 24), old = sums.get(key) ?? { n: 0, hue: 0 }
    old.n += (most - 40) * (hue === null ? 0.35 : 1); old.hue += (hue ?? 0) * (most - 40); sums.set(key, old)
  }
  const list = [...sums].sort((a, b) => b[1].n - a[1].n).slice(0, 2), all = list.reduce((s, [, v]) => s + v.n, 0)
  const colours = list.length ? list.map(([key, v]) => ({ hue: key < 0 ? null : v.hue / v.n, share: v.n / all })) : [{ hue: 38, share: 1 }]
  return { time, x, y, sure: 1, kind: 'round', kindSure: 0, colours, radius: 30 * width / 320, radiusSure: 0, curve: [], burn: 1.5, delay: null, distance: null, distanceSure: 0, from: null, choices: [], tapped: true }
}

function describe(look, step) {
  look.colours = coloursOf(look)
  const { burst } = look, { kind, sure } = kindOf(look), wide = widthOf(look, kind, sure)
  return {
    time: burst.time + 0.2 * step, // a picture has the time of its start, and the light came a little later
    x: burst.x, y: burst.y, sure: 1 / (1 + Math.exp(-burst.points)),
    kind, kindSure: sure, colours: look.colours.list,
    radius: wide.radius, radiusSure: wide.sure, curve: curveOf(look, wide.radius), burn: look.end,
    delay: null, distance: null, distanceSure: 0, from: null, choices: [],
  }
}

export function findDistances(found, heard, speed, known = []) {
  const { places, bursts: own, noisy } = delays(found.map(b => b.time), heard, { known })
  const bursts = found.map((b, i) => {
    const { delay, sure, place, choices } = own[i], burst = { ...b, choices: choices.map(c => ({ ...c, distance: c.delay * speed })) }
    return delay === null ? burst : { ...burst, delay, distance: delay * speed, distanceSure: sure, from: 'bang', place }
  })
  const members = places.map((_, p) => bursts.filter(b => b.place === p))
  for (const b of bursts) {
    if (b.from || !members.some(list => list.length)) continue
    // No bang of its own: as far as the others of the place that is nearest in the picture.
    const away = members.map(list => list.length ? Math.min(...list.map(o => Math.abs(o.x - b.x))) : Infinity)
    const place = away.indexOf(Math.min(...away)), list = members[place].map(o => o.delay).sort((p, q) => p - q), delay = list[list.length >> 1]
    Object.assign(b, { delay, distance: delay * speed, distanceSure: 0.5 * places[place].sure, from: 'place', place })
  }
  return { bursts, noisy, places: places.map(({ delay, sure, bangs }) => ({ delay, distance: delay * speed, sure, bangs })) }
}
