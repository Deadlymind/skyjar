import { clearest } from './clearest.js'
import { Ear } from './ear.js'
import { drawnJar, flower } from './flower.js'
import { Line } from './line.js'
import { inksOf, roughly } from './look.js'
import { metres, speedOfSound } from './metres.js'
import { MOST, Trouble, ask, openFilm } from './reader.js'
import { canFilm, give } from './clip.js'
import { blobOf, card, clip, jarFrom, linkOf } from './share.js'
import { shelf } from './shelf.js'
import { RISE, Sill } from './sill.js'
import { hush, piece, playBang } from './speaker.js'
import { drawings } from './drawings.js'
import { capital, say, tested, words } from './words.js'

const $ = (q, from = document) => from.querySelector(q)
const h = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) { if (v === undefined || v === null) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v) } e.append(...kids.flat().filter(x => x !== null && x !== undefined && x !== false)); return e }
const icon = name => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = `<use href="#i-${name}"/>`; return s }
for (const e of document.querySelectorAll('[data-say]')) e.textContent = say(e.dataset.say)

const panel = $('#words'), canvas = $('#sill'), file = $('#file'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches
// The same line as in main.css: narrow or tall windows have the words above the jar.
const upright = matchMedia('(max-width: 760px), (max-aspect-ratio: 118/100)')

// A distance is shown without asking only where at least 19 of 20 such numbers were right (see the
// README). After a person has picked one bang by ear, the others need a little more certainty.
const SURE = 0.85, AFTER = 0.9

// name: example, opening, part, tap, reading, ear, exact, burst, name, send, done, nothing, trouble, guest
const now = { name: 'example', evening: null, chosen: 0, film: null, sound: false, why: null, ear: null, note: '' }
let turn = 0 // counts what the visitor started; older work that comes back late is thrown away

const status = text => { $('#status').textContent = ''; requestAnimationFrame(() => { $('#status').textContent = text }) }

// ---- the window and the time line ----
let sill = null
try { sill = new Sill(canvas, { still: calm }) } catch { document.body.classList.add('flat') }
const line = new Line($('#line'), { still: calm })
const video = h('video', { muted: true, playsInline: true, preload: 'auto', tabIndex: -1, 'aria-hidden': 'true' })
video.setAttribute('muted', ''); video.setAttribute('playsinline', '')

// How much of the window belongs to the words above the jar.
function make() {
  if (!sill) return flat()
  const top = $('h1, h2', panel)
  sill.side = !upright.matches
  const lid = now.name === 'nothing' ? 58 : 0 // an open lid needs room as well
  sill.free = (upright.matches && top ? top.getBoundingClientRect().bottom - canvas.getBoundingClientRect().top + 14 : 84) + lid
  sill.resize()
}
new ResizeObserver(make).observe(canvas)

// Without 3D the front jar is a drawing.
function flat(burst = now.front) {
  const b = canvas.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1)
  if (b.width < 20) return
  if (burst) now.front = burst
  canvas.width = b.width * k; canvas.height = b.height * k
  const g = canvas.getContext('2d'), w = b.width, high = b.height, top = upright.matches ? ($('h1, h2', panel)?.getBoundingClientRect().bottom ?? 60) - b.top + 24 : 110
  if (!g) return
  g.setTransform(k, 0, 0, k, 0, 0)
  const night = g.createLinearGradient(0, 0, 0, high); night.addColorStop(0, '#0a1026'); night.addColorStop(0.6, '#1b2547'); night.addColorStop(0.601, '#2a2f4d'); night.addColorStop(1, '#1f2440')
  g.fillStyle = night; g.fillRect(0, 0, w, high)
  if (now.front) drawnJar(g, upright.matches ? w / 2 : w * 0.72, high * 0.86, Math.min(high * 0.86 - top, w * 0.95), now.front, 1)
}
const seen = () => sill && canvas.offsetParent !== null
// Puts a burst into a jar: the jar turns once and shows it.
function put(slot, b, tag = tagOf(b)) { if (sill) sill.swap(slot, b, tag); else if (!slot) flat(b) }

// ---- bursts, ready to be shown ----
const known = b => b.from === 'person' || (b.from === 'bang' && b.distanceSure >= (now.evening?.picked ? AFTER : SURE))
const nameFor = (names, kind) => capital(names.length > 1 ? say('both', { a: say('colours.' + names[0]), b: say('colours.' + names[1]), kind: say('kinds.' + kind) }) : say('single', { a: say('colours.' + names[0]), kind: say('kinds.' + kind) }))
const moment = b => Math.round(b.time * 100)
export function dress(burst, i, evening) {
  // Its name in this evening is its moment; two in the same picture get different ones.
  const twins = evening.bursts.slice(0, i).filter(b => moment(b) === moment(burst)).length, id = moment(burst) + twins / 10
  const { colors, names } = inksOf(burst.colours), own = evening.own?.get(id) ?? {}, kind = own.kind ?? burst.kind, { view } = evening, far = known(burst)
  const b = { ...burst, key: id, kind, colors, names, name: nameFor(names, kind), own: own.name ?? '', seed: Math.round(burst.time * 1000) + 1, up: 1 - burst.y / view.height, known: far, delay: far ? burst.delay : null, distance: far ? burst.distance : null, wide: null, high: null }
  if (far) {
    const size = metres(burst, burst.distance, view)
    if (burst.radiusSure >= 0.7) b.wide = size.wide
    if (size.high !== null && size.high > 15) b.high = size.high
    b.late = say('seconds', { t: b.delay.toFixed(1) })
  }
  b.date = evening.date; b.id = `${evening.key}/${id}`
  return b
}
const dateOf = date => date ? new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }).format(date) : ''
// What stands on the paper label of a jar. In a narrow window it is too small for the date.
const tagOf = b => labelOf(b).slice(0, canvas.clientWidth < 520 ? 2 : 3)
const labelOf = b => { const far = b.distance && roughly(b.distance), wide = b.wide && roughly(b.wide), date = dateOf(b.date); return b.own ? [b.own, far ? `${far} ${say('away')}` : b.name, date] : far ? [far, wide ? say('awayWide', { wide }) : say('away'), date] : [b.name, date] }

// The bursts of an evening, with distances for the cold that the visitor gave.
function take(evening, bursts = evening.bursts) {
  evening.bursts = bursts
  for (const b of bursts) for (const c of [b, ...b.choices ?? []]) if (c.delay != null) c.distance = c.delay * speedOfSound(evening.celsius)
}
function showEvening(evening, { quiet = false, keep = false } = {}) {
  now.evening = evening
  evening.shown = evening.bursts.map((b, i) => dress(b, i, evening))
  line.show({ fresh: !keep, head: null, length: evening.length, wave: evening.wave ?? [], bangs: evening.bangs ?? [], bursts: evening.shown.map(b => ({ ...b, name: say('spot', { name: b.own || b.name, t: b.time.toFixed(1), far: b.distance ? say('spotFar', { far: roughly(b.distance) }) : say('unknown') }) })) }, { quiet })
}
const chosen = () => now.jar ?? now.evening?.shown?.[now.chosen]

// The words for one jar: how far, how large.
function farText(b) {
  const deaf = now.jar ? null : now.evening?.deaf
  if (b.distance) return say(b.from === 'person' ? 'farPicked' : 'far', { far: capital(roughly(b.distance)), late: b.delay.toFixed(1) })
  return now.jar ? '' : deaf === 'silent' ? say('farSilent') : deaf ? say('farStrange') : now.evening?.given ? say('farHeard') : b.choices?.length ? say('farNone') : say('farNoBang')
}
const sizeText = b => b.wide && b.high ? say('wideHigh', { wide: roughly(b.wide), high: roughly(b.high) }) : b.wide ? say('wide', { wide: roughly(b.wide) }) : b.high ? say('high', { high: roughly(b.high) }) : ''
function tell(b) { $('#tell').textContent = b ? `${b.own || b.name}. ${farText(b)}` : '' }

function choose(i, { swap = true, redraw = true } = {}) {
  now.chosen = i; now.jar = null
  const b = chosen()
  if (!b) return
  line.choose(i)
  if (swap) put(0, b)
  canvas.setAttribute('aria-label', say('sill', { name: b.own || b.name }))
  tell(b)
  if (redraw && now.name === 'done') draw({ focus: false })
}
line.pick = i => {
  if (!['example', 'done', 'name', 'send'].includes(now.name)) return
  if (now.name !== 'example') now.name = 'done'
  choose(i)
  if (now.name === 'done') draw({ focus: false })
  if (canvas.getBoundingClientRect().bottom < 160) canvas.scrollIntoView({ block: 'end', behavior: calm ? 'auto' : 'smooth' })
}
// The other jars on the sill show the finest of the other bursts.
function others(front) {
  const list = now.evening.shown.map((b, i) => [i, (b.distance ? 1 : 0) + b.radius / 60 + b.kindSure * 0.3]).filter(([i]) => i !== front).sort((a, b) => b[1] - a[1]).map(([i]) => i)
  return list.slice(0, 2)
}

// ---- the panel ----
const button = (cls, text, onclick, more = {}, ...kids) => h('button', { className: cls, type: 'button', onclick, ...more }, ...kids, text)
const openButton = (cls = 'main', key = 'open') => button(cls, say(key), () => file.click(), {}, icon('film'))
const link = (key, onclick, more = {}) => button('link', say(key), onclick, more)
const head = (text, tag = 'h2') => h(tag, { tabIndex: -1 }, text)
const CINEMA = ['opening', 'part', 'tap', 'reading', 'ear', 'exact', 'burst'], BIG = ['part', 'ear', 'exact', 'burst']
// The film and what belongs to it, and the words. In the states of BIG the film stands large where the jars were.
const cinema = (show, side) => [h('div', { className: 'show' }, show), h('div', { className: 'side' }, side)]

function draw({ focus = true } = {}) {
  const { name } = now, b = chosen()
  document.body.dataset.state = name
  document.body.toggleAttribute('data-cinema', CINEMA.includes(name))
  document.body.toggleAttribute('data-big', BIG.includes(name))
  if (sill) { sill.bare = BIG.includes(name); sill.turns = !CINEMA.includes(name); sill.go() }
  document.body.toggleAttribute('data-film', !['example', 'guest', 'trouble', 'kept'].includes(name) && !now.jar)
  document.body.toggleAttribute('data-jar', !!now.jar && !CINEMA.includes(name))
  const draws = {
    example: () => [head(say('head'), 'h1'), h('p', { className: 'lead' }, say('lead')), h('div', { className: 'go' }, openButton(), button('second', say('example'), seeExample)), h('p', { className: 'made' }, say('made'))],
    opening: () => cinema(stage(video), [head(say('opening')), h('p', { className: 'lead', id: 'how-far' })]),
    part: drawPart, tap: () => cinema(stage(video), [head(say('tapHead')), h('p', { className: 'lead' }, say('tapText')), h('div', { className: 'go' }, button('main', say('tapGo'), () => now.tapped?.()))]),
    reading: drawReading, ear: drawEar, exact: drawExact, burst: drawTapBurst,
    done: () => drawDone(b), name: () => drawName(b), send: () => drawSend(b),
    nothing: () => [head(say('nothingHead')), h('p', { className: 'lead' }, say('nothingText')), h('div', { className: 'go' }, openButton('main', 'another'), button('second', say('nothingTap'), () => go('burst')))],
    trouble: () => { const [title, text] = words.trouble[now.why] ?? words.trouble.broken; return [head(title), h('p', { className: 'lead' }, text), h('div', { className: 'go' }, openButton('main', 'another'), now.why === 'example' ? null : button('second', say('example'), seeExample)), h('p', { className: 'made' }, say('made'))] },
    guest: () => [head(b.own || say('guestHead')), h('p', { className: 'lead' }, [b.own ? `${b.name}.` : '', b.distance ? farText(b) : say('guestText'), sizeText(b)].filter(Boolean).join(' ')), h('div', { className: 'go' }, openButton('main', 'guestOwn'), soundButton()), h('div', { className: 'links' }, now.kept ? h('p', { className: 'made' }, say('guestKept')) : link('guestKeep', () => { shelf.put([{ ...b, id: `link/${Date.now()}` }]); now.kept = true; drawShelf(); draw({ focus: false }) }))],
    kept: () => [head(b.own || b.name), h('p', { className: 'lead' }, [b.own ? `${b.name}.` : '', b.distance ? farText(b) : '', sizeText(b), dateOf(b.date) ? `${dateOf(b.date)}.` : ''].filter(Boolean).join(' ')), h('div', { className: 'go' }, button('main', say('send'), () => go('send'), {}, icon('send')), soundButton()), h('div', { className: 'links' }, link(b.own ? 'rename' : 'name', () => go('name')), now.film && now.evening?.shown?.length && !now.evening.made ? link('backToFilm', () => { now.jar = null; finished(now.chosen) }) : null, link('another', () => file.click()))],
  }
  panel.replaceChildren(...draws[name]().flat().filter(Boolean))
  make()
  if (focus && name !== 'example') $('h1, h2', panel)?.focus({ preventScroll: true })
}
function go(name, more = {}) { now.stopClip?.abort(); if (name !== 'done') now.wrongKind = false; Object.assign(now, more, { name }); if (name !== 'ear') now.loop?.stop(); draw(); if (panel.getBoundingClientRect().top < -40 || scrollY > innerHeight * 0.5) scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }) }

// The frame for film and pictures.
const stage = (...kids) => h('div', { className: 'stage', style: `--ratio: ${(now.film?.wide ?? 16) / (now.film?.high ?? 9)}` }, ...kids)
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

// ---- one finished jar ----
function soundButton() { return button('second', say(now.sound ? 'soundOn' : 'soundOff'), e => { now.sound = !now.sound; e.currentTarget.setAttribute('aria-pressed', String(now.sound)); e.currentTarget.lastChild.textContent = say(now.sound ? 'soundOn' : 'soundOff'); $('use', e.currentTarget).setAttribute('href', now.sound ? '#i-loud' : '#i-quiet'); if (now.sound) again(0); else hush() }, { 'aria-pressed': String(now.sound), id: 'sound' }, icon(now.sound ? 'loud' : 'quiet')) }
function drawDone(b) {
  const { evening } = now, n = evening.shown.length, canHear = !b.distance && !evening.deaf && b.choices?.length
  return [
    head(b.own || b.name),
    h('div', { className: 'facts' }, h('p', { className: 'lead' }, [b.own ? `${b.name}.` : '', farText(b), sizeText(b)].filter(Boolean).join(' '))),
    h('div', { className: 'go' }, canHear ? button('main', say('hear'), () => startEar(now.chosen), {}, icon('loud')) : button('main', say('send'), () => go('send'), {}, icon('send')), soundButton()),
    now.wrongKind ? kinds(b) : null,
    h('div', { className: 'links' }, link(b.own ? 'rename' : 'name', () => go('name')), now.wrongKind ? null : link('kind', () => { now.wrongKind = true; draw({ focus: false }); $('.kinds input:checked', panel)?.focus() }), now.film && evening.shown.some(b => b.distance) ? link(evening.view.ground === null ? 'exact' : 'exactAgain', startExact) : null, now.film ? link('missing', () => go('burst')) : null, canHear ? link('send', () => go('send')) : null, link('another', () => file.click())),
    h('p', { className: 'made' }, evening.made ? say('made') : evening.kept ? say('keptAll', { n }) : say('notKept')),
  ]
}
function kinds(b) {
  return h('div', { className: 'kinds', role: 'radiogroup', 'aria-label': say('kindLabel') }, Object.keys(words.kinds).map(kind => {
    const c = h('canvas', { width: 88, height: 88 }); flower(c.getContext('2d'), 44, 44, 32, { kind, colors: b.colors, seed: 3 })
    return h('label', { title: capital(say('kinds.' + kind)) }, h('input', { type: 'radio', name: 'kind', value: kind, checked: kind === b.kind, 'aria-label': say('kinds.' + kind), onchange: () => { change({ kind }) } }), c)
  }))
}
// The person knows better: another kind, or a name.
function change(more) {
  if (now.jar) { Object.assign(now.jar, more.name !== undefined ? { own: more.name } : {}, more.kind ? { kind: more.kind, name: nameFor(now.jar.names, more.kind) } : {}); shelf.change(now.jar.id, { own: now.jar.own, kind: now.jar.kind }); drawShelf(); return }
  const { evening, chosen: i } = now, { key } = chosen()
  evening.own.set(key, { ...evening.own.get(key), ...more })
  showEvening(evening, { quiet: true, keep: true }); line.choose(i); tell(chosen())
  if (more.kind) put(0, chosen()); else sill?.tag(0, ...tagOf(chosen()))
  keepAll()
  if (now.name === 'done') { const h2 = $('h2', panel); h2.textContent = chosen().own || chosen().name }
}
function drawName(b) {
  const field = h('input', { type: 'text', maxLength: 40, value: b.own, id: 'jar-name', autocomplete: 'off', enterKeyHint: 'done' })
  const to = now.jar ? 'kept' : 'done'
  setTimeout(() => { field.focus({ preventScroll: true }); field.select() })
  return [head(b.own || b.name), h('form', { className: 'form', onsubmit: e => { e.preventDefault(); change({ name: field.value.replace(/\s+/g, ' ').trim().slice(0, 40) }); if (now.jar) sill?.tag(0, ...tagOf(now.jar)); go(to) } }, h('label', { htmlFor: 'jar-name' }, say('nameLabel')), field, h('p', { className: 'made' }, say('nameHint')), h('div', { className: 'go' }, h('button', { className: 'main', type: 'submit' }, say('nameKeep')), button('second', say('back'), () => go(to))))]
}

// ---- lighting a jar, with its bang if the sound is on ----
let waiting = []
function bangFor(slot, after) {
  for (const t of waiting.splice(0)) clearTimeout(t)
  const b = slot ? now.beside?.[slot - 1] : chosen()
  if (!b) return
  if (now.sound && !slot) { const at = playBang(b, { film: b === chosen() && !now.jar ? now.film : null, after }); if (b.delay) waiting.push(setTimeout(() => sill?.jolt(0), at * 1000)) } else if (b.delay && !slot) waiting.push(setTimeout(() => sill?.jolt(0, 0.7), (after + b.delay) * 1000))
}
function again(slot, after = 0) { if (!sill) { if (now.sound) playBang(chosen(), { film: now.jar ? null : now.film }); return } sill.light(slot, after); bangFor(slot, after + RISE) }
if (sill) {
  sill.hands()
  sill.lit = slot => { if (!slot) bangFor(0, RISE) }
} else canvas.addEventListener('click', () => again(0))

// ---- opening a film ----
file.addEventListener('change', () => { const f = file.files[0]; file.value = ''; if (f) openFile(f) })
async function seeExample() {
  const mine = ++turn
  close(); now.jar = null
  go('opening')
  try {
    const answer = await fetch(new URL('../example.mp4', import.meta.url))
    if (!answer.ok) throw 0
    const blob = await answer.blob()
    if (mine !== turn) return
    await openFile(new File([blob], 'example.mp4', { type: 'video/mp4' }), { made: true })
  } catch { if (mine === turn) go('trouble', { why: 'example' }) }
}
function close() { now.film?.close(); now.film = null; hush(); now.loop?.stop() }

async function openFile(f, { made = false } = {}) {
  const mine = ++turn
  close(); now.jar = null; now.wrongKind = false
  if (location.hash.startsWith('#j=')) history.replaceState(null, '', location.pathname + location.search)
  now.evening = { made, key: made ? 'example' : `film-${f.size}-${f.lastModified || 0}`, date: null, own: new Map(), view: { width: 320, height: 180, angle: 64, zoom: 1, ground: null }, celsius: made ? -5 : 5, bursts: [], shown: [], length: 10 }
  now.chosen = -1; line.choose(-1)
  line.show({ fresh: true, head: null, length: 10, wave: [], bangs: [], bursts: [] })
  $('#tell').textContent = ''
  for (const s of [0, 1, 2]) sill?.empty(s)
  go('opening')
  try {
    const film = await openFilm(f, video)
    if (mine !== turn) return film.close()
    now.film = film
    const made_at = film.created ?? f.lastModified
    now.evening.date = made || !(made_at > 9.4e11 && made_at < Date.now() + 864e5) ? null : made_at
    Object.assign(now.evening.view, film.view)
    if (film.length > MOST + 1.5) return go('part', { from: 0 })
    await readPart(0, film.length, mine)
  } catch (e) { if (mine === turn) fail(e) }
}
function fail(e) { if (!(e instanceof Trouble)) console.error(e); close(); showExampleJars(); go('trouble', { why: e.why ?? 'broken' }) }

// A long film: which minute?
function drawPart() {
  const { film } = now, top = Math.floor(film.length - MOST), label = h('p', { className: 'lead', id: 'part-label' })
  const show = () => { const from = Number(range.value); now.from = from; label.textContent = say('partLabel', { a: clock(from), b: clock(Math.min(film.length, from + MOST)) }); range.setAttribute('aria-valuetext', label.textContent); video.pause(); video.currentTime = from + 0.01 }
  const range = h('input', { type: 'range', min: 0, max: Math.max(1, top), step: 1, value: now.from ?? 0, 'aria-labelledby': 'part-label', oninput: show })
  setTimeout(show)
  return cinema([stage(video), range], [head(say('partHead')), h('p', { className: 'lead' }, say('partText', { long: clock(film.length) })), label, h('div', { className: 'go' }, button('main', say('partGo'), () => { const mine = ++turn; readPart(now.from, Math.min(film.length, now.from + MOST), mine).catch(e => { if (mine === turn) fail(e) }) }), openButton('second', 'another'))])
}

// ---- reading ----
function drawReading() {
  return cinema(stage(now.film.screen), [head(say('hearing')), h('p', { className: 'lead', id: 'how-far' }, ' '), h('p', { className: 'made', id: 'deaf', hidden: true }), h('div', { className: 'go' }, button('second', say('stop'), () => now.film?.stop(), { id: 'stop' }))])
}
async function readPart(from, to, mine) {
  const { film, evening } = now, length = to - from
  evening.from = from; evening.length = length
  if (from) evening.key += `-${from}`
  go('reading')
  line.show({ fresh: true, length, wave: [], bangs: [], bursts: [], head: 0 })
  const heard = await film.listen(from, to)
  if (mine !== turn) return
  Object.assign(evening, { wave: heard?.wave ?? [], bangs: heard?.bangs ?? [], deaf: film.deaf })
  line.show({ wave: evening.wave, bangs: evening.bangs })
  const title = $('h2', panel), far = $('#how-far')
  title.textContent = say('reading')
  if (film.deaf) { $('#deaf').hidden = false; $('#deaf').textContent = say(film.deaf === 'silent' ? 'readingSilent' : 'readingStrange') }
  const live = new Map(), shifts = evening.shifts = [], start = performance.now()
  let said = 0
  const answer = await film.read({
    from, to, celsius: evening.celsius,
    step: ({ time, shift }) => {
      if (mine !== turn) return
      shifts.push([time, shift.x, shift.y])
      line.show({ head: time })
      const t = performance.now()
      if (t - said < 300) return
      said = t
      const pace = time / Math.max(0.5, (t - start) / 1000), left = Math.ceil((length - time) / Math.max(0.1, pace))
      far.textContent = [live.size ? say('readingFound', { n: live.size }) : '', time > 1.5 ? left > 2 ? say('toGo', { s: left > 20 ? Math.ceil(left / 5) * 5 : left }) : say('nearly') : ''].filter(Boolean).map((s, i) => i ? s : capital(s)).join(', ')
    },
    news: list => { if (mine === turn) for (const n of list) arrive(n, live, evening) },
    fresh: () => { live.clear(); shifts.length = 0; if (mine === turn) { line.show({ bursts: [], head: 0 }); $('.stage', panel)?.replaceChildren(video) } },
    tap: () => new Promise(done => { go('tap', { tapped: () => { go('reading'); $('h2', panel).textContent = say('reading'); done() } }) }),
  })
  if (mine !== turn) return
  await finish(answer, mine)
}

// A burst was found while the film runs: it flies as a small flower from the film to the time line,
// and a jar fills. When it has burned out, its kind is known better.
function arrive({ name, burst: raw }, live, evening) {
  const old = live.get(name), flowers = () => { if (now.name === 'reading' && evening === now.evening) line.show({ bursts: [...live.values()].filter(b => b.landed) }) }
  if (!raw) { live.delete(name); return flowers() }
  const b = { ...dress({ ...raw, delay: null, from: null }, name, evening), key: name, landed: old?.landed, slot: old?.slot ?? live.size }
  live.set(name, b)
  if (old) { if (seen() && old.kind !== b.kind && b.slot < 3) { sill.fill(b.slot, b); sill.list[b.slot] = b } return flowers() }
  status(b.name)
  const place = placeInFilm(raw, evening), land = () => { const l = live.get(name); if (l) { l.landed = true; flowers() } }
  if (calm || !place) land()
  else fly(b, place, land)
  if (!sill) return flat(b)
  if (!seen()) return // on a phone the film stands where the jars were
  const s = b.slot % 3
  if (b.slot > 2) return sill.swap(s, b, [])
  sill.fill(s, b); sill.list[s] = b; sill.light(s, 0.1)
  setTimeout(() => { if (evening === now.evening) sill.lid(s, false) }, 1300)
}
// How far the hand had moved at a moment, since the first picture: [time, x, y].
function shiftAt(evening, time) { const list = evening.shifts ?? []; let k = list.length - 1; while (k > 0 && list[k][0] > time) k--; return list[k] ?? [0, 0, 0] }
// Where a burst stands on the page right now, in the film.
function placeInFilm(b, evening) {
  const r = (now.film?.screen ?? video).getBoundingClientRect(), s = shiftAt(evening, b.time + 0.3), k = r.width / evening.view.width
  return r.width > 30 && r.bottom > 0 ? { x: r.left + (b.x + s[1]) * k, y: r.top + (b.y + s[2]) * k } : null
}
function fly(b, from, land) {
  const size = 72, c = h('canvas', { width: size * 2, height: size * 2, className: 'flight' }), g = c.getContext('2d'), box = $('#line').getBoundingClientRect(), [x, y] = line.spot(b)
  flower(g, size, size, size * 0.72, b)
  document.body.append(c)
  const at = (px, py, s) => `translate(${px - size / 2}px, ${py - size / 2}px) scale(${s})`, to = { x: box.left + x, y: box.top + y }, mid = { x: (from.x + to.x) / 2, y: Math.min(from.y, to.y) - 40 }
  const a = c.animate([{ transform: at(from.x, from.y, 0.15), opacity: 0 }, { transform: at(from.x, from.y, 1.15), opacity: 1, offset: 0.24, easing: 'ease-in' }, { transform: at(mid.x, mid.y, 1), opacity: 1, offset: 0.6, easing: 'ease-out' }, { transform: at(to.x, to.y, 0.72), opacity: 1 }], { duration: 950 })
  const end = () => { c.remove(); land() }
  a.onfinish = end; a.oncancel = end
}

// Everything is read: what is it, how far, and does the ear have to help?
async function finish(answer, mine) {
  const { evening, film } = now
  if (film.halt && answer.until > 0) evening.length = Math.max(1, Math.min(evening.length, answer.until + 0.2))
  take(evening, answer.bursts)
  showEvening(evening, { keep: true })
  if (!answer.bursts.length) { for (const s of [0, 1, 2]) sill?.empty(s); return go('nothing') }
  if (evening.made && evening.view.ground === null) { evening.view.ground = groundOfExample(evening.view); showEvening(evening, { keep: true }) }
  if (!evening.deaf && !evening.shown.some(b => b.distance)) { const i = clearest(evening.bursts); if (i >= 0) return startEar(i) }
  finished()
}
const groundOfExample = view => now.example ? now.example.view.ground / now.example.view.height * view.height : null
function finest() {
  let best = 0, most = -1
  now.evening.shown.forEach((b, i) => { const points = (b.distance ? 1 : 0) + b.radius / 50 + b.kindSure * 0.5 + (b.kind === 'willow' ? 0.4 : b.kind === 'ring' ? 0.2 : 0); if (points > most) { most = points; best = i } })
  return best
}
function finished(i = finest()) {
  now.chosen = i; now.jar = null; now.name = 'done'
  keepAll()
  const [one, two] = others(i), beside = now.beside = [one, two].filter(k => k !== undefined).map(k => now.evening.shown[k])
  if (sill) {
    sill.show([chosen(), ...beside]); sill.tag(0, ...tagOf(chosen()))
    beside.forEach((b, k) => { sill.tag(k + 1); sill.lid(k + 1, false, true); sill.light(k + 1, k ? 1.6 : -RISE - 0.2) })
    for (let k = beside.length + 1; k < 3; k++) sill.empty(k)
    sill.lid(0, false); sill.light(0, 0.15); bangFor(0, 0.15 + RISE)
  } else flat(chosen())
  line.choose(i); tell(chosen()); draw()
  canvas.setAttribute('aria-label', say('sill', { name: chosen().own || chosen().name }))
  if (scrollY > 0) scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' })
}
function keepAll() {
  const { evening } = now
  if (evening.made) return
  evening.kept = shelf.put(evening.shown, evening.key); drawShelf()
}

// ---- light and bang ----
async function startEar(i, second = false) {
  const { evening, film } = now, mine = ++turn, b = evening.shown[i], raw = evening.bursts[i], span = [Math.max(0, b.time - 0.8), Math.min(evening.length, b.time + 2.3)]
  now.ear = { i, delay: null, n: 0, move: 0, second, asked: [...(second ? now.ear.asked : []), i], ready: false }
  go('ear')
  const pictures = await film.cut((evening.from ?? 0) + span[0], (evening.from ?? 0) + span[1], 300)
  if (mine !== turn || now.name !== 'ear') return
  if (pictures.length < 5) return finished(i)
  for (const p of pictures) p.time -= evening.from ?? 0
  const s = shiftAt(evening, b.time + 0.1), w = evening.view.width
  now.loop = new Ear($('#loop'), $('#strip'), { still: calm })
  now.loop.load({ pictures, light: b.time, spot: [(raw.x + s[1]) / w, (raw.y + s[2]) / w, Math.min(0.25, Math.max(0.04, raw.radius / w))], sound: film.sound, rate: film.rate, bursts: evening.shown, bangs: evening.bangs })
  now.ear.ready = true
  line.choose(i)
  $('#ear-wait')?.remove(); for (const e of panel.querySelectorAll('button, input')) e.disabled = false
}
function drawEar() {
  const { ear, evening } = now, raw = evening.bursts[ear.i], speed = speedOfSound(evening.celsius), many = raw.choices.length > 1
  const far = h('p', { className: 'lead', id: 'ear-far', 'aria-live': 'polite' }), fits = button('main', say('earFits'), fit, { disabled: true, id: 'fits' })
  const set = () => { const delay = raw.choices[ear.n - 1].delay + ear.move; ear.delay = delay; now.loop.move(delay); far.textContent = say('earFar', { far: roughly(delay * speed) }); line.show({ bursts: evening.shown.map((b, k) => k === ear.i ? { ...b, delay, late: say('seconds', { t: delay.toFixed(1) }) } : b) }); fits.disabled = false; slider.disabled = false }
  const slider = h('input', { type: 'range', min: -0.3, max: 0.3, step: 0.01, value: 0, disabled: true, 'aria-label': say('earSlider'), oninput: () => { ear.move = -Number(slider.value); set() } })
  const picks = h('div', { className: 'picks', role: 'group', 'aria-label': say('earHead') }, raw.choices.map((c, k) => button('pick', String(k + 1), e => { if (!now.loop?.on) now.loop.loud(); ear.n = k + 1; ear.move = 0; slider.value = 0; for (const p of picks.children) p.setAttribute('aria-pressed', String(p === e.currentTarget)); set() }, { disabled: !ear.ready, 'aria-pressed': 'false', 'aria-label': say('earChoice', { n: k + 1, far: roughly(c.distance) }) })))
  async function fit() {
    const mine = ++turn, { i } = ear
    now.loop.stop()
    const answer = await ask({ do: 'pick', burst: i, delay: ear.delay })
    if (mine !== turn) return
    take(evening, answer.bursts); evening.picked = true; evening.given = false
    showEvening(evening, { keep: true }); finished(i)
  }
  function none() {
    now.loop?.stop(); ++turn
    const next = clearest(evening.bursts, ear.asked)
    if (next >= 0 && ear.asked.length < 2 && !evening.picked && !evening.shown.some(b => b.distance)) return startEar(next, true)
    if (!evening.shown.some(b => b.distance)) evening.given = true
    showEvening(evening, { quiet: true, keep: true }); finished(ear.i)
  }
  return cinema([
    stage(h('canvas', { id: 'loop' }), h('p', { id: 'ear-wait', className: 'over' }, say('earWait'))),
    h('canvas', { id: 'strip', 'aria-hidden': 'true' }),
  ], [
    head(say('earHead')), h('p', { className: 'lead' }, say(ear.second ? 'earSecond' : many ? 'earText' : 'earOne')),
    h('div', { className: 'row' }, picks, h('label', { className: 'slide' }, h('span', {}, say('earEarlier')), slider, h('span', {}, say('earLater')))),
    far, h('div', { className: 'go' }, fits, button('second', say(many ? 'earNone' : 'earNoneOne'), none, { disabled: !ear.ready })),
    h('p', { className: 'made' }, say('earHint')),
  ])
}

// ---- the ground line, the zoom and the cold ----
async function startExact() {
  const { film, evening } = now, mine = ++turn
  hush()
  if (evening.still) return go('exact')
  go('exact')
  const b = chosen(), from = evening.from ?? 0, [p] = await film.cut(from + Math.min(evening.length - 0.1, b.time + 0.35), from + Math.min(evening.length, b.time + 0.45), 540)
  if (mine !== turn) return
  if (!p) { now.name = 'done'; return draw() }
  evening.still = p.canvas; evening.stillAt = shiftAt(evening, p.time - from)
  draw({ focus: false })
}
function drawExact() {
  const { evening } = now, { view, still } = evening
  if (!still) return cinema(stage(h('p', { className: 'over' }, say('earWait'))), [head(say('exactHead')), h('p', { className: 'lead' }, say('exactText'))])
  const [, , dy] = evening.stillAt, picture = h('canvas', { width: still.width, height: still.height, id: 'ground' }), live = h('p', { className: 'lead', 'aria-live': 'polite' })
  const start = view.ground === null ? 0.86 : (view.ground + dy) / view.height
  let at = start
  // Only a line that somebody has pulled counts as the ground.
  const show = () => { showEvening(evening, { quiet: true, keep: true }); line.choose(now.chosen); paint(at); live.textContent = sizeText(chosen()) || (view.ground === null ? '' : farText(chosen())) }
  const set = part => { at = part; view.ground = part * view.height - dy; range.value = 1 - part; show() }
  const paint = part => { const g = picture.getContext('2d'), w = still.width, y = Math.max(w / 40, Math.min(still.height - w / 40, part * still.height)); g.drawImage(still, 0, 0); g.fillStyle = 'rgba(10,16,38,0.45)'; g.fillRect(0, y, w, still.height - y); g.strokeStyle = '#ffc96b'; g.lineWidth = Math.max(2, w / 300); g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); g.fillStyle = '#ffc96b'; g.beginPath(); g.arc(w / 2, y, w / 46, 0, 7); g.fill(); g.strokeStyle = '#0a1026'; g.lineWidth = Math.max(1.5, w / 420); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(w / 2 - w / 130, y + s * w / 230); g.lineTo(w / 2, y + s * w / 105); g.lineTo(w / 2 + w / 130, y + s * w / 230); g.stroke() } }
  const range = h('input', { type: 'range', min: 0, max: 1, step: 0.005, value: 1 - start, className: 'upright', 'aria-label': say('exactLine'), oninput: () => set(1 - Number(range.value)) })
  const pull = e => { const r = picture.getBoundingClientRect(); set(Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))) }
  picture.addEventListener('pointerdown', e => { e.preventDefault(); picture.setPointerCapture(e.pointerId); pull(e) }); picture.addEventListener('pointermove', e => { if (picture.hasPointerCapture(e.pointerId)) pull(e) })
  const cold = h('output', {}, `${evening.celsius} °C`), warmer = by => async () => { evening.celsius = Math.max(-40, Math.min(45, evening.celsius + by)); cold.textContent = `${evening.celsius} °C`; take(evening); show() }
  show()
  return cinema(h('div', { className: 'stage', style: `--ratio: ${still.width / still.height}` }, picture, range), [
    head(say('exactHead')), h('p', { className: 'lead' }, say('exactText')),
    h('div', { className: 'row' }, h('div', { className: 'choice', role: 'radiogroup', 'aria-label': say('exactZoom') }, [0.5, 1, 2, 3].map(z => h('label', {}, h('input', { type: 'radio', name: 'zoom', value: z, checked: z === view.zoom, onchange: () => { view.zoom = z; show() } }), h('span', {}, z + 'x')))), h('div', { className: 'cold', role: 'group', 'aria-label': say('exactCold') }, button('step', '−', warmer(-1), { 'aria-label': say('exactColder') }), cold, button('step', '+', warmer(1), { 'aria-label': say('exactWarmer') }))),
    live, h('div', { className: 'go' }, button('main', say('exactDone'), () => { keepAll(); const b = chosen(); now.name = 'done'; draw(); sill?.tag(0, ...tagOf(b)); again(0); tell(b) })),
  ])
}

// ---- a burst is missing: the person taps it ----
function drawTapBurst() {
  const { film, evening } = now, from = evening.from ?? 0, label = h('output', { className: 'made' })
  const show = () => { video.pause(); video.currentTime = from + Number(range.value); label.textContent = say('seconds', { t: Number(range.value).toFixed(1) }); line.show({ head: Number(range.value) }) }
  const range = h('input', { type: 'range', min: 0, max: evening.length, step: 0.05, value: Math.max(0, (evening.bursts[now.chosen]?.time ?? 0) - 0.5), 'aria-label': say('tapBurstTime'), oninput: show })
  const tap = async e => {
    const r = video.getBoundingClientRect(), k = evening.view.width / r.width, x = (e.clientX - r.left) * k, y = (e.clientY - r.top) * k, time = Number(range.value), mine = ++turn
    // The second before the tap tells when it opened.
    frame.append(h('p', { className: 'over' }, say('tapBurstWait')))
    const { width, height } = evening.view, span = await film.cut(from + Math.max(0, time - 1.2), from + Math.min(evening.length, time + 0.4), Math.min(width, height))
    if (mine !== turn) return
    const pictures = span.map(p => ({ time: p.time - from, data: p.canvas.getContext('2d').getImageData(0, 0, p.canvas.width, p.canvas.height).data }))
    if (!pictures.length) { $('.over', frame)?.remove(); return }
    const answer = await ask({ do: 'tapped', time, x, y, shift: shiftAt(evening, time).slice(1), pictures, width: span[0].canvas.width })
    if (mine !== turn) return
    take(evening, answer.bursts)
    showEvening(evening, { keep: true }); line.show({ head: null })
    if (!evening.deaf && !evening.shown.some(b => b.distance) && !evening.given && evening.bursts[answer.at].choices.length) return startEar(answer.at)
    finished(answer.at)
  }
  setTimeout(show)
  const frame = stage(video); frame.addEventListener('click', tap); frame.classList.add('tap')
  return cinema([frame, range], [head(say('tapBurstHead')), h('p', { className: 'lead' }, say('tapBurstText')), label, h('div', { className: 'go' }, evening.bursts.length ? button('second', say('back'), () => { line.show({ head: null }); now.name = 'done'; draw(); sill?.light(0) }) : openButton('second', 'another'))])
}

// ---- the shelf: a row of windows, one jar in each ----
const photos = new Map(), wanted = []
let painting = 0
const looker = 'IntersectionObserver' in window ? new IntersectionObserver(list => { for (const { isIntersecting, target } of list) if (isIntersecting) { looker.unobserve(target); wanted.push(target); paintNext() } }, { rootMargin: '300px' }) : null
// The pictures are made one after the other, when the page has nothing better to do.
function paintNext() {
  if (painting || !wanted.length) return
  painting = setTimeout(() => {
    painting = 0
    const el = wanted.shift(), { jar, pane } = el
    if (el.isConnected) {
      const key = JSON.stringify([jar.kind, jar.colors, jar.seed, pane % 3])
      if (!photos.has(key)) { const c = h('canvas', { width: 480, height: 600 }); try { c.getContext('2d').drawImage(Sill.photo(jar, { w: 480, h: 600, pane, moment: 0.36 + 0.1 * (jar.seed % 10) / 10 }), 0, 0) } catch { const g = c.getContext('2d'); g.fillStyle = '#141c3c'; g.fillRect(0, 0, 480, 600); drawnJar(g, 240, 540, 430, jar, 1) } photos.set(key, c) }
      el.getContext('2d').drawImage(photos.get(key), 0, 0)
    }
    if (wanted.length) paintNext(); else setTimeout(() => { if (!painting && !wanted.length) Sill.done() }, 2500)
  }, 60)
}
const jarName = j => j.own || nameFor(j.names, j.kind)
function drawShelf() {
  const { jars } = shelf, box = $('#shelf'), row = $('.panes')
  box.hidden = $('#to-shelf').hidden = !jars.length
  const at = row.scrollLeft
  row.replaceChildren(...jars.map((jar, i) => {
    const c = h('canvas', { width: 480, height: 600, 'aria-hidden': 'true' }); Object.assign(c, { jar, pane: i })
    looker ? looker.observe(c) : (wanted.push(c), paintNext())
    return h('div', { className: 'pane', role: 'listitem' }, h('button', { type: 'button', className: 'look', 'aria-label': say('shelfLight', { name: jarName(jar) }), onclick: () => openKept(jar) }, c),
      h('p', { className: 'title' }, jarName(jar)), h('p', { className: 'quiet' }, [jar.distance ? roughly(jar.distance) : '', dateOf(jar.date)].filter(Boolean).join(', ')),
      h('button', { type: 'button', className: 'link', 'aria-label': say('shelfRemove', { name: jarName(jar) }), onclick: () => removeJar(jar) }, say('shelfTake')))
  }))
  row.scrollLeft = at
}
function removeJar(jar) {
  const gone = shelf.remove(jar.id), note = $('.undo')
  drawShelf()
  if (!gone) return
  $('#shelf').hidden = false
  note.replaceChildren(say('shelfGone', { name: jarName(jar) }) + ' ', button('link', say('shelfUndo'), () => { shelf.back(gone); note.replaceChildren(); drawShelf(); $('h2', $('#shelf')).focus({ preventScroll: true }) }))
  $('button', note).focus({ preventScroll: true })
}
shelf.changed = drawShelf

// One jar alone on the sill: from the shelf or from a link.
function openJar(jar, name) {
  ++turn
  now.film?.stop(); hush(); now.loop?.stop(); video.pause()
  now.jar = { ...jar, name: nameFor(jar.names, jar.kind) }; now.kept = false
  if (sill) { sill.show([now.jar]); for (const s of [1, 2]) sill.empty(s); sill.tag(0, ...tagOf(now.jar)); sill.lid(0, false, true) } else flat(now.jar)
  canvas.setAttribute('aria-label', say('sill', { name: jarName(jar) }))
  go(name)
  if (sill) { sill.light(0, -0.3); bangFor(0, RISE - 0.3) }
}
const openKept = jar => openJar(jar, 'kept')
async function openLink() {
  if (!location.hash.startsWith('#j=')) return false
  const jar = await jarFrom(location.hash)
  if (!jar) { close(); go('trouble', { why: 'link' }); return true }
  openJar(jar, 'guest')
  return true
}
addEventListener('hashchange', () => openLink())

// ---- sending ----
const shares = matchMedia('(pointer: coarse)').matches && !!navigator.share
const facts = b => ({ name: b.own || b.name, far: [b.own ? b.name : '', b.distance ? `${roughly(b.distance)} ${say('away')}` : '', dateOf(b.date)].filter(Boolean).join(', '), tag: labelOf(b) })
const fileName = b => `skyjar-${b.kind}${b.distance ? '-' + Math.round(b.distance / 10) * 10 + 'm' : ''}`
let filming = '' // can this browser make a clip? Asked once, before anybody needs it
canFilm().then(way => { filming = way }, () => 0)
function drawSend(b) {
  const note = h('p', { className: 'made', role: 'status' }), to = now.jar ? 'kept' : 'done'
  const act = (key, what, sign) => { const e = button('row-button', say(key), async () => { if (e.disabled) return; note.textContent = ''; e.disabled = true; try { note.textContent = await what(e) ?? '' } catch (error) { if (error.message !== 'stopped') { console.warn(error); note.textContent = say('sendFailed') } } e.disabled = false }, {}, icon(sign)); return e }
  const hand = async file => { const how = await give(file, {}); return how === 'saved' ? say(file.type.startsWith('video') ? 'sendClipDone' : 'sendSaved') : '' }
  const picture = tall => async () => { await document.fonts.load('500 40px Outfit').catch(() => 0); return hand(new File([await blobOf(card(b, facts(b), 1080, tall ? 1920 : 1350))], fileName(b) + (tall ? '-tall' : '') + '.jpg', { type: 'image/jpeg' })) }
  let ready = null
  return [
    head(say('sendHead')), h('p', { className: 'lead' }, say('sendText')),
    h('div', { className: 'rows' },
      act(shares ? 'sendShare' : 'sendLink', async () => { const url = await linkOf(b); if (shares) { try { await navigator.share({ url, title: say('guestHead') }) } catch (e) { if (e.name !== 'AbortError') throw e } return '' } await copy(url); return say('sendCopied') }, 'link'),
      act('sendCard', picture(false), 'picture'), act('sendTall', picture(true), 'tall'),
      filming ? act('sendClip', async e => {
        if (ready) return hand(ready)
        const real = !now.jar && now.film?.sound && b.delay ? { samples: piece(now.film.sound, now.film.rate, b.time + b.delay - 0.03, 2.6, 0.02), rate: now.film.rate } : null, stop = now.stopClip = new AbortController()
        if (sill) sill.turns = false // all the strength for the clip
        try { ready = await clip(b, { ...facts(b), sound: real, file: fileName(b), signal: stop.signal, onstep: k => { note.textContent = say('sendClipWait', { k: Math.round(100 * k) }) } }) } finally { if (sill) { sill.turns = !CINEMA.includes(now.name); sill.go() } }
        // On a phone the share sheet opens only right after a tap: so the finished clip waits for one.
        if (shares) { e.lastChild.textContent = say('sendClipGive'); return say('sendClipReady') }
        return hand(ready)
      }, 'film') : null),
    note, h('div', { className: 'links' }, link('back', () => go(to))),
  ]
}
async function copy(text) {
  try { await navigator.clipboard.writeText(text) } catch { const t = h('textarea', { value: text, className: 'hide' }); document.body.append(t); t.select(); const ok = document.execCommand('copy'); t.remove(); if (!ok) throw new Error('copy') }
}

// ---- the page below ----
$('.tips').append(...words.how.map(([title, text], i) => { const li = h('li', {}, h('div', { className: 'drawing' }), h('div', {}, h('h3', {}, title), h('p', {}, text))); $('.drawing', li).innerHTML = drawings[i]; return li }))
$('#can').append(...words.can.map(t => h('p', {}, t)))
$('#tested').textContent = say('test', tested)

// ---- dropping a film anywhere ----
for (const n of ['dragover', 'drop', 'dragleave']) addEventListener(n, e => {
  if (![...(e.dataTransfer?.types ?? [])].includes('Files')) return
  e.preventDefault(); document.body.toggleAttribute('data-drop', n === 'dragover')
  if (n === 'drop' && e.dataTransfer.files[0]) openFile(e.dataTransfer.files[0])
})

// ---- the example evening, ready at once ----
const OPEN = -RISE - 0.35 // nobody shall see empty glass first: the burst is open already
function showExampleJars() {
  const { example } = now
  if (!example) return
  showEvening({ ...example, made: true, own: new Map(), key: 'example' }, { quiet: true })
  const i = example.front, beside = now.beside = example.beside.map(k => now.evening.shown[k])
  now.chosen = i; now.jar = null
  if (sill) { sill.show([chosen(), ...beside]); sill.tag(0, ...tagOf(chosen())); for (const s of [1, 2]) sill.tag(s); for (const s of [0, 1, 2]) sill.lid(s, false, true); sill.light(0, OPEN) } else flat(chosen())
  choose(i, { swap: false, redraw: false })
}
async function start() {
  drawShelf()
  const guest = location.hash.startsWith('#j=')
  if (!guest) draw()
  const [evening] = await Promise.all([fetch(new URL('../example.json', import.meta.url)).then(r => r.json()), document.fonts.load('600 40px Outfit').catch(() => 0)])
  now.example = evening
  if (guest) { showExampleJars(); await openLink() } else if (now.name === 'example') {
    showExampleJars()
    make()
    if (sill) {
      if (calm) for (const s of [0, 1, 2]) sill.light(s)
      else { sill.lid(0, true, true); sill.light(0, OPEN); sill.light(1, 1.1); setTimeout(() => { if (now.name === 'example') sill.lid(0, false) }, 700) }
    }
  }
  window.ready = true
}
start()
Object.assign(window, { skyjar: { now, sill, line, choose, openFile, tested } })
