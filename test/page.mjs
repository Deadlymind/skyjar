// What a visitor reads and what a person decides, checked without a browser:
// index.html says the same as src/words.js, no sentence is left over, and the small helpers around the finder do their part.
//   node test/page.mjs
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { clearest } from '../src/clearest.js'
import { heights } from '../src/heights.js'
import { lookAt } from '../src/tapped.js'
import { watchLight } from '../src/why.js'
import { words } from '../src/words.js'
import { REAL, small } from '../src/worth.js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), read = file => readFileSync(path.join(root, file), 'utf8')
for (const tool of ['tools/page.mjs', 'tools/offline.mjs']) console.log(execFileSync(process.execPath, [path.join(root, tool), '--check'], { encoding: 'utf8' }).trim())

// Every sentence is used somewhere.
const code = readdirSync(path.join(root, 'src')).filter(f => f !== 'words.js').map(f => read('src/' + f)).join('\n') + read('index.html') + read('404.html') + read('_new/index.html') + read('styles/new.css') + read('tools/page.mjs') + read('tools/share.html')
const unused = Object.keys(words).filter(key => !new RegExp(`['".\`]${key}(['".\`]|\\b)`).test(code))
assert.deepEqual(unused, [], 'sentences that nobody ever sees')

// Every count and each measurement uses the same formatting in the UI and in exports.
const { say } = await import('../src/words.js')
const { roughly } = await import('../src/look.js')
assert.equal(say('shelfAdded', { n: 1 }), 'Added one jar.')
assert.equal(say('shelfAdded', { n: 2 }), 'Added 2 jars.')
assert.equal(roughly(994.99), '990 m')
assert.equal(roughly(995), '1.0 km')
assert.equal(say('temperature', { value: -4 }), '-4 °C')
assert.equal(say('seconds', { t: -0 }), '0 s')
assert.equal(say('tell', { name: '// The page offers{distance}', distance: 'next' }), '// The page offers{distance}. next')

// The page offers at most twelve bursts, never the whole sky as one, and always those that a person has shown.
const burst = (time, radius, more = {}) => ({ time, x: 40 + 20 * (time % 9), y: 60, radius, sure: 0.9, ...more })
const many = Array.from({ length: 30 }, (_, i) => burst(i * 1.5, 18 + i % 7)), less = small(many, 320)
assert.equal(many.length - less.size, 12); assert.ok(less.many)
const sky = burst(3, 160), own = burst(5, 2, { tapped: true }), some = [burst(1, 20), sky, own]
assert.ok(small(some, 320).has(sky)); assert.ok(!small(some, 320).has(own))

// Finds that are not sure are the last to get a place, however large they are, and never push a sure one out.
const guess = Array.from({ length: 6 }, (_, i) => burst(60 + i * 3, 60, { sure: REAL - 0.1 })), both = small([...guess, ...many.slice(0, 10)], 320)
assert.equal(both.size, 4); assert.ok([...both].every(b => b.sure < REAL)); assert.ok(!both.many, 'only sure ones count as "it saw more"')

// The ear gets the clearest burst first, and another one when it is asked again.
const show = [burst(1, 12), burst(6, 40), burst(12, 25)].map(b => ({ ...b, choices: [{ delay: 1, force: 1, like: 1, share: 0.5 }] })), first = clearest(show, { length: 20 })
assert.ok(first >= 0 && first < 3); assert.notEqual(clearest(show, { length: 20, skip: [first] }), first)

// A row of heights is as loud as the sound at that place.
const sound = new Float32Array(48000); sound[24000] = 0.8
const row = heights(sound, 100), top = row.indexOf(Math.max(...row)); assert.ok(Math.abs(top - 50) <= 1, `loudest at ${top}`)

// A tapped burst: a disc of light that opens at second 0.5 is found from a tap at second 1.
const W = 160, H = 90, pictures = Array.from({ length: 48 }, (_, k) => {
  const time = k / 30, data = new Uint8ClampedArray(W * H * 4), r = time < 0.5 ? 0 : 22 * (1 - Math.exp(-(time - 0.5) * 5))
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const on = r && Math.hypot(x - 80, y - 40) < r, q = (y * W + x) * 4; data[q] = on ? 230 : 8; data[q + 1] = on ? 170 : 9; data[q + 2] = on ? 60 : 14; data[q + 3] = 255 }
  return { time, data, shift: [0, 0] }
})
const look = lookAt({ pictures, width: W, time: 1, x: 82, y: 41 })
assert.ok(Math.abs(look.time - 0.5) < 0.1, `first light at ${look.time}`); assert.ok(look.radius > 11 && look.radius < 40, `radius ${look.radius}`)

// Nothing found: the page says why. A film that stays dark is dark, not shaky.
const dark = watchLight(W, H); for (let k = 0; k < 60; k++) dark.picture(new Uint8ClampedArray(W * H * 4).fill(6), k / 30)
assert.equal(dark.end().why, 'dark')
for (const key of ['dark', 'light', 'shaky']) assert.equal(words.nothing[key].length, 2)
console.log('the page and its helpers: right')
