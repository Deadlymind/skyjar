// The whole way from a film to its bursts. The pictures come one after the other and are not kept:
//
//   const show = watchShow(width, height)          // small pictures, about 320 pixels long
//   show.picture(data, time)                       // for each: grey, RGB or RGBA bytes, seconds
//   const { bursts } = show.end({ sound, rate, celsius })
//
// `picture` may get the same array again and again with new content. It answers with how far the
// hand has moved since the first picture; x and y of the bursts are places in the first picture.
//
// A burst: {
//   time, x, y, sure        when and where it broke, and how sure it is a burst (0 to 1)
//   kind, kindSure          round, ring, willow, palm or crackling
//   colours                 [{ hue, share }], strongest first; hue in degrees, null is white
//   radius, radiusSure      half its width in pixels while it burned; below 0.5 say "about"
//   curve, burn             [[seconds, pixels]]: how it opened; and how long it burned
//   delay, distance         seconds and metres; null is "not sure"
//   distanceSure, from      `from` is "bang" for its own bang (below 0.85 say "maybe"), "place" when
//                           only the bangs of the others are known: it flew from there too, so
//                           say "about"
// }
// metres() in metres.js turns distance, place and radius into height and width.

import { watchFilm } from './film.js'
import { coloursOf, kindOf } from './kinds.js'
import { speedOfSound } from './metres.js'
import { curveOf, measure, widthOf } from './shape.js'
import { delays, listen } from './sound.js'

export function watchShow(width, height) {
  const film = watchFilm(width, height), times = []
  return {
    picture(data, time) {
      if (!(time > (times.at(-1) ?? -Infinity))) return film.shift()
      times.push(time)
      film.picture(data, time)
      return film.shift()
    },
    end({ sound = null, rate = 0, celsius = 5 } = {}) {
      const steps = times.slice(1).map((t, i) => t - times[i]).sort((a, b) => a - b), step = steps[steps.length >> 1] ?? 0
      const bursts = measure(film.end()).map(look => describe(look, step))
      const heard = sound?.length && rate ? listen(sound, rate) : null
      const places = heard ? findDistances(bursts, heard, speedOfSound(celsius)) : []
      return { bursts, places }
    },
  }
}

function describe(look, step) {
  look.colours = coloursOf(look)
  const { burst } = look, { kind, sure } = kindOf(look), wide = widthOf(look, kind, sure)
  return {
    time: burst.time + 0.2 * step, // the light of a burst starts a little before the picture that shows it is over
    x: burst.x, y: burst.y, sure: 1 / (1 + Math.exp(-burst.points)),
    kind, kindSure: sure, colours: look.colours.list,
    radius: wide.radius, radiusSure: wide.sure, curve: curveOf(look, wide.radius), burn: look.end,
    delay: null, distance: null, distanceSure: 0, from: null,
  }
}

export function findDistances(bursts, heard, speed) {
  const { places, bursts: own } = delays(bursts.map(b => b.time), heard)
  bursts.forEach((b, i) => {
    if (own[i].delay === null) return
    Object.assign(b, { delay: own[i].delay, distance: own[i].delay * speed, distanceSure: own[i].sure, from: 'bang', place: own[i].place })
  })
  const known = places.map((_, p) => bursts.filter(b => b.place === p))
  for (const b of bursts) {
    if (b.from || !known.some(list => list.length)) continue
    // The place whose bursts are nearest in the picture.
    const away = known.map(list => list.length ? Math.min(...list.map(o => Math.abs(o.x - b.x))) : Infinity)
    const place = away.indexOf(Math.min(...away)), list = known[place].map(o => o.delay).sort((p, q) => p - q), delay = list[list.length >> 1]
    Object.assign(b, { delay, distance: delay * speed, distanceSure: 0.5 * places[place].sure, from: 'place', place })
  }
  return places.map(({ delay, sure, bangs }) => ({ delay, distance: delay * speed, sure, bangs }))
}
