// Runs evenings through the finder and counts what the brief asks for.

import { makeEvening } from './evening.mjs'
import { watchShow } from '../src/finder.js'
import { focalOf, metres } from '../src/metres.js'

const angleOf = e => 2 * Math.atan(Math.max(e.width, e.height) / e.width * Math.tan(e.angle * Math.PI / 360)) * 180 / Math.PI

// One evening: what was there and what was found, small enough to send between threads.
export function runEvening(seed, wish = {}, { finder = watchShow, change = null } = {}) {
  const evening = makeEvening(seed, wish)
  if (wish.empty) { // the shells fly long after the film is over
    for (const shell of evening.shells) shell.time += 1000
    evening.already.length = 0
  }
  const show = finder(evening.width, evening.height)
  let pictures = 0, spent = 0
  for (const { data, time } of evening.frames()) {
    const given = change ? change(data) : data, start = performance.now()
    show.picture(given, time)
    spent += performance.now() - start
    pictures++
  }
  const sound = evening.sound(), start = performance.now()
  const { bursts, places } = show.end({ sound, rate: evening.rate, celsius: evening.typedWarmth })
  const view = { width: evening.width, height: evening.height, angle: angleOf(evening), ground: evening.groundY }
  for (const b of bursts) if (b.distance) Object.assign(b, metres(b, b.distance, view))
  return { seed, fps: evening.nominal, step: 1 / evening.nominal, width: evening.width, height: evening.height, truth: wish.empty ? [] : evening.truth, already: evening.already.length, bursts, places, pictures, spent, end: performance.now() - start }
}

// Every found burst with the true one it belongs to, one to one.
export function pairUp({ bursts, truth, width, height }) {
  const near = 14 * Math.max(width, height) / 320, all = []
  bursts.forEach((b, i) => truth.forEach((t, j) => {
    const late = Math.abs(b.time - t.time), away = Math.hypot(b.x - t.x, b.y - t.y)
    if (late < 0.12 && away < near) all.push([late / 0.05 + away / near, i, j])
  }))
  all.sort((a, b) => a[0] - b[0])
  const usedB = new Set(), usedT = new Set(), pairs = []
  for (const [, i, j] of all) {
    if (usedB.has(i) || usedT.has(j)) continue
    usedB.add(i); usedT.add(j); pairs.push([bursts[i], truth[j]])
  }
  return pairs
}

const turn = (a, b) => Math.abs(((a - b + 540) % 360) - 180)
const closeTo = (a, b) => Math.abs(a - b) <= Math.max(15, 0.05 * b)

export function score(evenings) {
  const n = { truth: 0, found: 0, invented: 0, told: 0, moment: 0, picture: 0, radius: 0, wide: 0, wideAll: 0, sureWide: 0, sureWideRight: 0, high: 0, colour: 0, anyColour: 0, kind: 0, hearable: 0, right: 0, wrong: 0, unsure: 0, bangs: 0, bangsRight: 0, bangsWrong: 0, place: 0, placeRight: 0 }
  const rows = []
  for (const e of evenings) {
    const pairs = pairUp(e)
    n.truth += e.truth.length; n.told += e.bursts.length; n.found += pairs.length; n.invented += e.bursts.length - pairs.length
    let bangs = 0, right = 0, wrong = 0
    for (const [b, t] of pairs) {
      const off = Math.abs(b.time - t.time)
      n.moment += off <= Math.max(0.04, e.step); n.picture += off <= e.step
      const radius = Math.abs(b.radius / t.radiusPx - 1) <= 0.1
      n.radius += radius
      if (b.radiusSure >= 0.7) { n.sureWide++; n.sureWideRight += radius }
      if (b.wide) { n.wideAll++; n.wide += Math.abs(b.wide / t.wide - 1) <= 0.1; n.high += Math.abs(b.high / t.high - 1) <= 0.1 }
      const main = t.colours[0], hue = b.colours[0]?.hue, white = d => d.name === 'white'
      n.colour += white(main) ? hue === null : hue != null && turn(hue, main.hue) <= 20
      n.anyColour += hue === null ? t.colours.some(white) : hue !== undefined && t.colours.some(d => !white(d) && turn(d.hue, hue) <= 20)
      n.kind += b.kind === t.kind
      if (t.heard) bangs++
      if (b.from === 'bang') { if (closeTo(b.distance, t.distance)) right++; else wrong++ }
      if (b.from === 'place') { n.place++; n.placeRight += closeTo(b.distance, t.distance) }
    }
    // An invented burst with a distance is a wrong number too.
    wrong += e.bursts.filter(b => b.from === 'bang' && !pairs.some(([p]) => p === b)).length
    const hearable = e.truth.filter(t => t.heard).length
    let word = 'nothing to hear'
    if (hearable) {
      n.hearable++
      // An evening is right when no given number is wrong and at least half of what can be heard
      // has its number.
      word = wrong ? 'wrong' : right >= Math.max(1, Math.ceil(bangs / 2)) ? 'right' : 'not sure'
      if (word === 'wrong') n.wrong++; else if (word === 'right') n.right++; else n.unsure++
    } else if (wrong) { n.wrong++; word = 'wrong' }
    n.bangs += bangs; n.bangsRight += right; n.bangsWrong += wrong
    rows.push({ seed: e.seed, found: `${pairs.length}/${e.truth.length}`, invented: e.bursts.length - pairs.length, word, right, wrong, hearable })
  }
  return { n, rows }
}

// The numbers of the brief. `floor` is what this version reaches: below it something broke.
export function report({ n }) {
  const part = (a, b) => b ? 100 * a / b : 0
  return [
    ['bursts found', part(n.found, n.truth), 95, 95, 'at least'],
    ['invented', part(n.invented, n.told), 3, 3, 'at most'],
    ['moment within a picture or 40 ms', part(n.moment, n.found), 95, 95, 'at least'],
    ['evenings with the right distance', part(n.right, n.hearable), 90, 60, 'at least'],
    ['evenings with a wrong distance', part(n.wrong, n.hearable), 10, 14, 'at most'],
    ['width within 10 percent', part(n.radius, n.found), 80, 48, 'at least'],
    ['main colour within 20 degrees', part(n.colour, n.found), 80, 80, 'at least'],
    ['kind right', part(n.kind, n.found), 80, 76, 'at least'],
  ].map(([name, value, wanted, floor, way]) => {
    const ok = limit => way === 'at least' ? value >= limit : value <= limit
    return { name, value, wanted, floor, way, reached: n.truth > 0 && ok(wanted), alive: n.truth > 0 && ok(floor) }
  })
}

export const focalIn = e => focalOf({ width: e.width, height: e.height, angle: angleOf(e) })
