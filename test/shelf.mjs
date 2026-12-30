import assert from 'node:assert/strict'
import { test } from 'node:test'
const data = new Map()
let full = false, counter = 0
globalThis.localStorage = {
  getItem: key => data.get(key) ?? null,
  setItem: (key, value) => { if (full) throw new Error('Full'); data.set(key, value) },
  removeItem: key => data.delete(key),
}
globalThis.window = new EventTarget()
globalThis.location = new URL('http://127.0.0.1:4424/')
const tab = async () => {
  globalThis.window = new EventTarget()
  return (await import('../src/shelf.js?tab=' + ++counter)).shelf
}
const jar = i => ({ id: 'f/' + i, own: 'Jar ' + i, kind: 'palm', colors: ['#ee8844'], names: ['gold'], seed: 11, delay: 0.9501, distance: 324.9 })
const fill = n => Array.from({ length: n }, (_, i) => jar(i + 1))
const reset = n => { full = false; data.clear(); data.set('skyjar.shelf', JSON.stringify(fill(n))) }
const saved = () => JSON.parse(data.get('skyjar.shelf'))
test('an explicit name removal survives a backup and another reading of the film', async () => {
  reset(2)
  const shelf = await tab()
  const reread = fill(2).map(j => ({ ...j, own: '' }))
  assert(shelf.put(reread, 'f'))
  assert.deepEqual(saved().map(j => j.own), ['Jar 1', 'Jar 2'])
  assert(shelf.put([{ ...reread[0], nameEdited: true }, reread[1]], 'f'))
  assert.deepEqual(saved().map(j => j.own), ['', 'Jar 2'])
  assert.deepEqual(JSON.parse(shelf.file()).jars.map(j => j.own), ['', 'Jar 2'])
  assert((await tab()).put(reread, 'f'))
  assert.deepEqual(saved().map(j => j.own), ['', 'Jar 2'])
})
test('a full shelf store remains readable, and failed writes do not appear', async () => {
  reset(1); full = true
  const s = await tab()
  assert.equal(s.jars.length, 1)
  assert.equal(s.put([jar(2)]), false)
  assert.deepEqual(s.jars.map(j => j.id), ['f/1'])
})
test('late quota failure rolls back rename and deletion', async () => {
  reset(1)
  const s = await tab()
  full = true
  assert.equal(s.change('f/1', { own: 'wrong' }), false)
  assert.equal(s.jars[0].own, 'Jar 1')
  assert.equal(s.remove('f/1'), null)
  assert.deepEqual(s.jars.map(j => j.id), ['f/1'])
})
test('an undo in a second tab keeps the freshly imported jar once', async () => {
  reset(2)
  const a = await tab(), b = await tab(), old = b.remove('f/1')
  a.put([{ ...jar(1), own: 'New name' }])
  b.back(old)
  assert.equal(saved().length, 2)
  assert.equal(saved()[0].own, 'New name')
})
test('restoring after a second tab filled the shelf respects the 400 jar limit', async () => {
  reset(400)
  const a = await tab(), b = await tab(), old = b.remove('f/1')
  a.put([jar(401), jar(402)])
  b.back(old)
  assert.equal(saved().length, 400)
  assert.equal(new Set(saved().map(j => j.id)).size, 400)
})
test('a link preserves delay and distance across decimal and metre rounding boundaries', async () => {
  const { jarFrom, linkOf } = await import('../src/share.js')
  const gift = await jarFrom(new URL(await linkOf(jar(1))).hash)
  assert.equal(gift.delay, jar(1).delay)
  assert.equal(gift.distance, jar(1).distance)
})
test('a deletion is reversible even after closing the page', async () => {
  reset(1)
  const a = await tab()
  a.remove('f/1')
  const b = await tab()
  assert.equal(b.removed[0].jar.id, 'f/1')
  b.back(b.removed[0])
  assert.deepEqual(saved().map(j => j.id), ['f/1'])
})
test('capacity keeps the oldest jar recoverable', async () => {
  reset(400)
  const a = await tab()
  a.put([jar(401)])
  assert.equal(a.removed[0].reason, 'limit')
  assert.equal(a.removed[0].jar.id, 'f/400')
  a.back(a.removed[0])
  assert.ok(saved().some(j => j.id === 'f/400'))
  assert.equal(saved().length, 400)
})
test('a portable shelf preserves work and never overwrites existing jars', async () => {
  reset(3)
  const a = await tab(), file = a.file()
  reset(0)
  const b = await tab()
  assert.equal(b.merge(file), 3)
  assert.deepEqual(saved().map(j => j.own), ['Jar 1', 'Jar 2', 'Jar 3'])
  assert.equal(b.change('f/1', { own: 'Edited' }), true)
  assert.equal(b.merge(file), 0)
  assert.equal(saved()[0].own, 'Edited')
  const before = saved()
  for (const invalid of ['', '[]', '{"skyjar":1,"jars":[null]}', file.slice(0, -3)]) {
    assert.equal(b.merge(invalid), 'badShelf')
    assert.deepEqual(saved(), before)
  }
  reset(400)
  const c = await tab()
  c.put([jar(401)])
  const full = saved()
  assert.equal(c.merge(JSON.stringify({ skyjar: 1, jars: [jar(500)] })), 'tooMany')
  assert.deepEqual(saved(), full)
})
