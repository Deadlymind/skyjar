// The proof: node test/all.mjs
//
// 40 evenings (seeds 1 to 40) with pictures and sound go through the finder; the numbers stand
// next to the ones of the brief. Then evenings without any firework, other picture formats, the
// geometry, and a finder that does nothing: that one has to fail.
//
// node test/all.mjs 700001 20    runs 20 other evenings from seed 700001 and only shows the numbers.

import os from 'node:os'
import { isMainThread, parentPort, Worker } from 'node:worker_threads'
import { makeEvening } from './evening.mjs'
import { focalIn, pairUp, report, runEvening, score } from './score.mjs'
import { watchShow } from '../src/finder.js'
import { metres, speedOfSound } from '../src/metres.js'

os.setPriority(os.constants.priority.PRIORITY_LOW) // somebody may be working on this computer

if (!isMainThread) {
  parentPort.on('message', ({ i, seed, wish }) => parentPort.postMessage({ i, result: runEvening(seed, wish) }))
} else {
  const started = performance.now()
  const [from, count] = process.argv.slice(2).map(Number)
  if (from) {
    const evenings = await runAll(Array.from({ length: count || 20 }, (_, i) => ({ seed: from + i })))
    show(evenings)
  } else { await import('./page.mjs'); process.exitCode = await test() ? 0 : 1 }
  console.log(`\n${((performance.now() - started) / 1000).toFixed(0)} seconds`)
}

// Two evenings at the same time, each on its own thread.
function runAll(jobs) {
  return new Promise((done, fail) => {
    const out = [], threads = Math.min(2, jobs.length)
    let given = 0, back = 0
    for (let n = 0; n < threads; n++) {
      const worker = new Worker(new URL(import.meta.url))
      const next = () => {
        if (given < jobs.length) worker.postMessage({ i: given, ...jobs[given++] })
        else worker.terminate()
      }
      worker.on('error', fail)
      worker.on('message', ({ i, result }) => {
        out[i] = result
        next()
        if (++back === jobs.length) done(out)
      })
      next()
    }
  })
}

function show(evenings) {
  const result = score(evenings), { n } = result, lines = report(result), of = (a, b) => `${a} of ${b}`
  for (const { name, value, wanted, way, reached } of lines) console.log(`${reached ? 'ok     ' : 'NOT YET'} ${name.padEnd(34)} ${value.toFixed(1).padStart(5)} %   wanted ${way} ${wanted} %`)
  console.log(`
  found ${of(n.found, n.truth)}, invented ${n.invented}, within one picture ${of(n.picture, n.found)}
  distance: ${n.hearable} evenings with a bang to hear: ${n.right} right, ${n.unsure} not sure; ${n.wrong} evenings (of all) with a wrong number; single bursts ${n.bangsRight} right, ${n.bangsWrong} wrong, ${n.bangs} hearable
  the right bang is among the three choices of a burst in ${of(n.choice, n.bangs)}, the first one in ${n.first}; when a person picks it for one burst, ${n.picked} of ${n.hearable} evenings are right
  distance of bursts without a bang of their own, taken from the others ("about"): ${of(n.placeRight, n.place)} right
  width: where the finder says it is sure ${of(n.sureWideRight, n.sureWide)} right; in metres with its own distance ${of(n.wide, n.wideAll)}, height ${of(n.high, n.wideAll)}
  colour: one of the colours of the burst ${of(n.anyColour, n.found)}
  time: ${(evenings.reduce((s, e) => s + e.spent, 0) / evenings.reduce((s, e) => s + e.pictures, 0)).toFixed(1)} ms for a picture, ${Math.max(...evenings.map(e => e.end)).toFixed(0)} ms at most at the end`)
  return { lines, rows: result.rows }
}

async function test() {
  const bad = [], check = (ok, words) => { console.log(`${ok ? 'ok     ' : 'BROKEN '} ${words}`); if (!ok) bad.push(words) }
  const seeds = Array.from({ length: 40 }, (_, i) => ({ seed: i + 1 }))
  const dark = Array.from({ length: 6 }, (_, i) => ({ seed: 901 + i, wish: { empty: true, duration: 9 } }))
  const all = await runAll([...seeds, ...dark])

  console.log('40 evenings\n')
  const evenings = all.slice(0, 40), { lines, rows } = show(evenings)
  for (const r of rows.filter(r => r.word === 'wrong' || r.invented)) console.log(`  seed ${r.seed}: found ${r.found}, invented ${r.invented}, distance ${r.word}`)

  console.log('\nand\n')
  for (const l of lines) if (!l.alive) check(false, `${l.name} fell below what was reached before (${l.floor} %)`)
  check(all.slice(40).every(e => !e.bursts.length), '6 evenings with lamps, noise and voices but no firework: nothing is found')

  // Pictures as a canvas gives them (RGBA), and grey ones.
  const plain = evenings[17], rgba = runEvening(18, {}, { change: withAlpha }), grey = runEvening(18, {}, { change: onlyGrey })
  check(JSON.stringify(rgba.bursts) === JSON.stringify(plain.bursts), 'RGBA pictures give the same bursts as RGB')
  check(grey.bursts.length === plain.bursts.length, 'grey pictures give the same number of bursts')
  // Films that lost every ninth picture, against the same films as a whole. A burst that is hard to see may get lost.
  const some = [18, 25, 31], hits = list => list.reduce((n, e) => n + pairUp(e).length, 0), whole = some.map(seed => evenings[seed - 1])
  const holes = some.map(seed => { let k = 0; return runEvening(seed, {}, { finder: (w, h) => { const show = watchShow(w, h); return { ...show, picture: (data, time) => ++k % 9 ? show.picture(data, time) : null } } }) })
  check(hits(holes) >= hits(whole) - 1 && holes.every(e => pairUp(e).length === e.bursts.length), `three films that lost every ninth picture: ${hits(holes)} bursts found, ${hits(whole)} in the whole films, none invented`)
  const empty = watchShow(320, 180).end(), black = watchShow(321, 179)
  for (let i = 0; i < 30; i++) black.picture(new Uint8ClampedArray(321 * 179 * 4), i / 30)
  check(!empty.bursts.length && !black.end({ sound: new Float32Array(48000), rate: 48000 }).bursts.length, 'no picture at all, or only black ones: no burst and no error')

  // The geometry alone, with the true distance and place.
  let off = 0
  for (let seed = 1; seed <= 40; seed++) {
    const e = makeEvening(seed), angle = 2 * Math.atan(Math.max(e.width, e.height) / 2 / focalOfWidth(e)) * 180 / Math.PI
    for (const t of e.truth) {
      const m = metres({ x: t.x, y: t.y, radius: t.radiusPx }, t.distance, { width: e.width, height: e.height, angle, ground: e.groundY })
      off = Math.max(off, Math.abs(m.high / t.high - 1), Math.abs(m.wide / t.wide - 1))
    }
  }
  check(off < 0.05, `height and width from distance, place and ground line: ${(100 * off).toFixed(1)} % off at most`)
  check(Math.abs(speedOfSound(20) - 343.4) < 0.1, 'sound at 20 °C: 343.4 m/s')
  check(Math.abs(focalIn({ width: 320, height: 180, angle: 60 }) - 277.1) < 0.1, 'focal length of a wide picture')

  // Nothing may pass when the finder does nothing, or when it calls every light a burst.
  const nothing = report(score(evenings.map(e => ({ ...e, bursts: [] }))))
  check(nothing.filter(l => l.way === 'at least').every(l => !l.alive), 'a finder that does nothing fails')
  const wild = report(score(evenings.map(e => ({ ...e, bursts: Array.from({ length: 30 }, (_, i) => ({ ...e.truth[0], x: 10 * i, y: 60, time: 0.3 * i, colours: [], from: 'bang', distance: 500 })) }))))
  check(!wild[1].alive && !wild[4].alive, 'a finder that calls everything a burst fails')

  const open = lines.filter(l => !l.reached)
  console.log(open.length ? `\nNot reached yet from the brief: ${open.map(l => `${l.name} (${l.value.toFixed(0)} %, wanted ${l.way} ${l.wanted} %)`).join('; ')}` : '\nAll numbers of the brief are reached.')
  console.log(bad.length ? `${bad.length} broken` : 'Nothing is broken.')
  return !bad.length
}

function withAlpha(data) {
  const out = new Uint8ClampedArray(data.length / 3 * 4)
  for (let i = 0, k = 0; i < data.length; i += 3, k += 4) { out[k] = data[i]; out[k + 1] = data[i + 1]; out[k + 2] = data[i + 2]; out[k + 3] = 255 }
  return out
}

function onlyGrey(data) {
  const out = new Uint8Array(data.length / 3)
  for (let i = 0, k = 0; k < out.length; i += 3, k++) out[k] = Math.max(data[i], data[i + 1], data[i + 2])
  return out
}

function focalOfWidth(e) {
  return e.width / 2 / Math.tan(e.angle * Math.PI / 360)
}
