import { modern, mountFrame } from './frame.mjs'
import { RISE } from './bang.js'
import { clearest } from './clearest.js'
import { Ear } from './ear.js'
import { drawnJar, drawnWindow, flower } from './flower.js'
import { heights } from './heights.js'
import { Line } from './line.js'
import { inksOf, roughly } from './look.js'
import { metres, speedOfSound } from './metres.js'
import { MOST, Trouble, ask, here, openFilm, prepare } from './reader.js'
import { Ring } from './ring.js'
import { Round } from './round.js'
import { canFilm, give } from './clip.js'
import { blobOf, card, clip, jarFrom, linkOf, picture } from './share.js'
import { shelf } from './shelf.js'
import { hush, piece, playBang, speaker } from './speaker.js'
import { Steps } from './steps.js'
import { capital, decimal, format, listOf, locale, say, tested, words, useLanguage } from './words.js'
import { REAL, small } from './worth.js'

const $ = (q, from = document) => from.querySelector(q)
const h = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) { if (v === undefined || v === null) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v) } e.append(...kids.flat().filter(x => x !== null && x !== undefined && x !== false)); return e }
const icon = name => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = `<use href="#i-${name}"/>`; return s }

const panel = $('#words'), canvas = $('#sill'), file = $('#file'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches
// The same lines as in main.css: narrow or tall windows have the words above the jar, and in a low
// window (a phone held sideways) the time line stands beside the words.
const upright = matchMedia('(max-width: 760px) and (max-aspect-ratio: 4/3), (max-aspect-ratio: 118/100)'), low = matchMedia('(max-height: 560px) and (min-aspect-ratio: 4/3)')

// A distance is shown without asking only where at least 19 of 20 such numbers were right (see the
// README). After a person has picked one bang by ear, the others need a little more certainty.
const SURE = 0.85, AFTER = 0.9

// name: example, opening, part, tap, reading, check, burst, ear, exact, done, name, send, nothing, trouble, guest, kept
// The film belongs to its evening: an evening without one has only its numbers left.
const now = { name: 'example', evening: null, chosen: 0, jar: null, sound: false, why: null, ear: null, get film() { return open(this.evening) } }
const open = evening => evening?.film && !evening.film.closed ? evening.film : null
let turn = 0 // counts what the visitor started; older work that comes back late is thrown away

const status = text => { $('#status').textContent = ''; requestAnimationFrame(() => { $('#status').textContent = text }) }

// ---- the window and the time line ----
// The jars in 3D come last, when everything else can be used already. Until then a picture stands there
// (index.html), and where a device cannot show them, or has lost them, a drawing takes their place.
let sill = null, Sill = null
const landscape = $('#landscape')
const titleKey = modern ? 'fieldHead' : 'head'
const leadKey = modern ? 'fieldIntro' : 'lead'
const flat = () => 'flat' in document.body.dataset
const line = new Line($('#line'), { still: calm })
const round = new Round(null, { still: calm })
const OPEN = -RISE - 0.35 // nobody shall see empty glass first: the burst is open already

// Over a bad connection a file is asked for again, up to five times.
async function fetched(address) { for (let tries = 1; ; tries++) try { const r = await fetch(address); if (!r.ok) throw new Error(address + ' ' + r.status); return await r.arrayBuffer() } catch (e) { if (tries > 4) throw e; await new Promise(done => setTimeout(done, 700 * tries)) } }
async function glaze() {
  try {
    if (!canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' })) return flatten()
    await Promise.all(['./sill.js', '../vendor/three.module.min.js', '../vendor/three.core.js'].map(p => fetched(new URL(p, import.meta.url))))
    ;({ Sill } = await import('./sill.js'))
    let scenery
    if (landscape) {
      await landscape.decode()
      // A CSS-sized SVG may upload as only part of its intrinsic dimensions.
      scenery = h('canvas', { width: landscape.naturalWidth, height: landscape.naturalHeight })
      scenery.getContext('2d').drawImage(landscape, 0, 0, scenery.width, scenery.height)
    }
    sill = new Sill(canvas, { still: calm, landscape: scenery })
  } catch (e) { console.info('Drawings instead of 3D:', e.message); sill = Sill = null; return flatten() }
  delete document.body.dataset.flat
  $('.fallback', panel)?.remove()
  caption()
  sill.hands()
  sill.lit = slot => { if (!slot) bangFor(0, RISE) }
  sill.bare = CINEMA.includes(now.name); sill.turns = !sill.bare
  let lost = 0
  canvas.addEventListener('webglcontextlost', () => { delete document.body.dataset.glass; lost = setTimeout(flatten, 900) })
  canvas.addEventListener('webglcontextrestored', () => { clearTimeout(lost); delete document.body.dataset.flat; $('.fallback', panel)?.remove(); caption(); make(); sill.go(); document.body.dataset.glass = '' })
  await Promise.all([document.fonts.load('600 40px Outfit').catch(() => 0), example]) // for the paper labels
  make()
  // The still picture in index.html shows the jar closed, so the living one begins closed too: no second lid for a moment.
  if (now.name === 'nothing') clear(); else furnish({ all: now.name === 'example' && !calm })
  paintNext()
}
function flatten() { document.body.dataset.flat = ''; delete document.body.dataset.glass; make(); paintNext(); if (['example', 'guest', 'kept', 'done'].includes(now.name)) draw({ focus: false }) }

// How much of the window belongs to the words above the jar.
function make() {
  const headline = $('h1, h2', panel)
  const needed = upright.matches && headline && !CINEMA.includes(now.name) ? headline.offsetHeight + (now.name === 'example' ? Math.max(282, innerHeight * 0.5) : 228) : 0
  panel.parentNode.style.setProperty('--minimum', needed + 'px')
  if (sill) {
    const top = $('h1, h2', panel)
    sill.rtl = document.documentElement.dir === 'rtl'
    sill.side = !modern && !upright.matches
    const lid = now.name === 'nothing' ? 58 : 0 // an open lid needs room as well
    // Above the lid stands the headline, in a wide window with some air (the still picture is made with the same share).
    sill.clearance = modern ? canvas.clientHeight * .135 + lid : (upright.matches && top ? Math.max(top.getBoundingClientRect().bottom - canvas.getBoundingClientRect().top + 14, canvas.clientWidth > 600 ? 0.33 * canvas.clientHeight : 0) : low.matches ? 14 : 84) + lid
    sill.resize()
  }
  if (flat()) paint()
}
const watcher = new ResizeObserver(make); watcher.observe(canvas); watcher.observe(panel)

// Without 3D the front jar is a drawing. `since`: it opens again, as after a tap.
let painted = 0
function paint(since = null) {
  const c = $('#flat'), b = canvas.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1), burst = now.name === 'nothing' ? null : chosen()
  cancelAnimationFrame(painted)
  if (b.width < 20 || !flat()) return
  if (c.width !== Math.round(b.width * k)) c.width = Math.round(b.width * k)
  if (c.height !== Math.round(b.height * k)) c.height = Math.round(b.height * k)
  const g = c.getContext('2d'), top = upright.matches ? ($('h1, h2', panel)?.getBoundingClientRect().bottom ?? 60) - b.top + 20 : low.matches ? 14 : 96, open = since === null || calm ? 1 : Math.min(1, (performance.now() - since) / 900)
  g.setTransform(k, 0, 0, k, 0, 0)
  if (modern) {
    if (landscape.complete && landscape.naturalWidth) g.drawImage(landscape, 0, 0, b.width, b.height * .75)
    drawnWindow(g, b.width, b.height, { x: b.width / 2, top: b.height * .135, burst, tag: burst ? tagOf(burst) : [], open, panorama: true })
  } else drawnWindow(g, b.width, b.height, { x: upright.matches ? b.width / 2 : b.width * (document.documentElement.dir === 'rtl' ? 0.3 : 0.7), top, burst, tag: burst ? tagOf(burst) : [], open })
  if (open < 1) painted = requestAnimationFrame(() => paint(since))
}

// Puts on the sill what belongs there now: the chosen jar, and two others beside it.
//   light: seconds until the rocket starts, less than zero for a burst that is open already; lid: it closes at once or before my eyes; all: the two beside light up one after the other
let standing = null
function furnish({ light = OPEN, lid = false, all = lid } = {}) {
  const front = chosen(), beside = now.jar || modern ? [] : now.beside ?? []
  standing = front?.id ?? null
  if (flat()) paint()
  if (!sill || (!front && !sill.bare)) return
  document.body.dataset.glass = ''
  if (!front) return
  sill.show([front, ...beside])
  for (const s of [0, 1, 2]) { if (s > beside.length) { sill.empty(s); continue } sill.tag(s, ...s ? [] : tagOf(front)); sill.lid(s, !s && lid, true) }
  if (lid) setTimeout(() => { if (standing === front.id) sill.lid(0, false) }, light < 0 ? 700 : 0)
  sill.light(0, light); bangFor(0, light + RISE)
  beside.forEach((_, k) => { if (calm) sill.light(k + 1); else if (all) sill.light(k + 1, light < 0 ? 1.1 + 2.5 * k : k ? 1.6 : -RISE - 0.2) })
}
const clear = () => { standing = null; if (sill) document.body.dataset.glass = ''; if (sill && !sill.jars.length) sill.show([{ kind: 'round' }]); for (const s of [0, 1, 2]) sill?.empty(s); if (flat()) paint() }
// Another burst in the front jar: the jar turns once and shows it.
function put(b, tag = tagOf(b)) { document.body.dataset.playing = ''; standing = b.id; sill?.swap(0, b, tag); if (flat()) paint(performance.now()) }

// ---- bursts, ready to be shown ----
const known = (b, evening) => b.from === 'person' || (b.from === 'bang' && b.distanceSure >= (evening.picked ? AFTER : SURE))
const nameFor = (names, kind) => capital(names.length > 1 ? say('both', { a: say('colours.' + names[0]), b: say('colours.' + names[1]), kind: say('kinds.' + kind) }) : say('single', { a: say('colours.' + names[0]), kind: say('kinds.' + kind) }))
// A burst is called after its moment and its place, as a number: hundredths of a second, then the pixel.
const keyOf = b => Math.round(b.time * 100) + Math.round(b.x) / 1000
export function dress(burst, at, evening) {
  const key = keyOf(burst), own = evening.own?.get(key) ?? {}, ring = evening.rings?.get(key)
  if (ring) burst = { ...burst, ...ring } // a person has pulled the ring
  const { colors, names } = inksOf(burst.colours), kind = own.kind ?? burst.kind, { view } = evening, maybe = burst.sure < REAL && !burst.tapped && !evening.yes?.has(key), far = !maybe && known(burst, evening) && !evening.denied?.has(key)
  const b = { ...burst, at, key, maybe, kind, colors, names, name: nameFor(names, kind), own: own.name ?? '', seed: Math.round(burst.time * 1000) + 1, up: 1 - burst.y / view.height, delay: far ? burst.delay : null, distance: far ? burst.distance : null, wide: null, high: null }
  if (far) {
    const size = metres(burst, burst.distance, view)
    if (burst.radiusSure >= 0.7) b.wide = size.wide
    if (size.high !== null && size.high > 15) b.high = size.high
    b.late = say('seconds', { t: decimal(b.delay) })
  }
  b.nameEdited = own.name !== undefined
  b.date = evening.date; b.id = `${evening.key}/${key}`
  return b
}
const dateOf = date => date ? new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' }).format(date) : ''
// What stands on the paper label of a jar. In a narrow window it is too small for the date.
const tagOf = b => labelOf(b).slice(0, canvas.clientWidth < 520 ? 2 : 3)
const labelOf = b => { const far = b.distance && roughly(b.distance), wide = b.wide && roughly(b.wide), date = dateOf(b.date); return b.own ? [b.own, far ? say('spotFar', { far }) : b.name, date] : far ? [far, wide ? say('awayWide', { wide }) : say('away'), date] : [b.name, date] }

// The bursts of an evening, with distances for the cold that the visitor gave.
function take(evening, { bursts, noisy } = evening) {
  evening.bursts = bursts; evening.noisy = noisy
  for (const b of bursts) for (const c of [b, ...b.choices ?? []]) if (c.delay != null) c.distance = c.delay * speedOfSound(evening.celsius)
}
const spot = b => ({ ...b, name: b.maybe ? say('spotMaybe', { t: decimal(b.time) }) : say('spot', { name: b.own || b.name, t: decimal(b.time), far: b.distance ? say('spotFar', { far: roughly(b.distance) }) : say('unknown') }) })
function showEvening(evening, { quiet = false, keep = false } = {}) {
  now.evening = evening
  evening.shown = evening.bursts.map((b, i) => dress(b, i, evening)).filter(b => !evening.gone?.has(b.key) && !(b.maybe && evening.decided))
  line.show({ fresh: !keep, head: null, length: evening.length, wave: evening.wave ?? [], bangs: evening.bangs ?? [], bursts: evening.shown.map(spot) }, { quiet })
}
const tornText = torn => say('torn', { n: Math.max(1, Math.round(torn)) })
const chosen = () => now.jar ?? now.evening?.shown?.[now.chosen]
// A find that SkyJar is not sure of stands pale beside the others while the person decides, and nowhere else.
// Answers with the new place of the burst that stood at `i`, or -1.
function decide(done, i) {
  const { evening } = now, key = evening.shown[i]?.key
  if (!!evening.decided !== done) { evening.decided = done; showEvening(evening, { quiet: true, keep: true }) }
  return evening.shown.findIndex(b => b.key === key)
}

// The words for one jar: how far, how large.
function farText(b) {
  const deaf = now.jar ? null : now.evening?.deaf
  if (b.distance) return say(b.from === 'person' ? 'farPicked' : 'far', { far: capital(roughly(b.distance)), late: decimal(b.delay) })
  return now.jar ? '' : deaf === 'silent' ? say('farSilent') : deaf ? say('farStrange') : now.evening?.denied?.has(b.key) ? say('farDenied') : now.evening?.given ? say('farHeard') : now.evening?.noisy ? say('farNoisy') : b.choices?.length ? say('farNone') : say('farNoBang')
}
const sizeText = b => b.wide && b.high ? say('wideHigh', { wide: roughly(b.wide), high: roughly(b.high) }) : b.wide ? say('wide', { wide: roughly(b.wide) }) : b.high ? say('high', { high: roughly(b.high) }) : ''
function tell(b) { $('#tell').textContent = b ? say('tell', { name: b.own || b.name, distance: farText(b) }) : '' }

function caption() {
  const b = chosen()
  if (!b || CINEMA.includes(now.name)) {
    if (modern) {
      for (const button of document.querySelectorAll('#exhibit button')) button.hidden = true
      $('#caption').textContent = ''
    }
    return
  }
  const key = modern ? (flat() ? 'fieldFlat' : 'fieldSill') : flat() ? 'flatSill' : 'sill'
  canvas.setAttribute('aria-label', say(key, { name: b.own || b.name }))
  if (!modern) return
  const canChoose = !now.jar && ['example', 'done'].includes(now.name) && now.evening?.shown?.length > 1
  for (const button of document.querySelectorAll('#exhibit button')) button.hidden = !canChoose
  $('#caption').textContent = b.distance
    ? say('selected', { name: b.own || b.name, time: say('seconds', { t: decimal(b.delay) }), distance: roughly(b.distance) })
    : b.own || b.name
}
if (modern) {
  for (const button of document.querySelectorAll('#exhibit button')) button.onclick = () => {
    const n = now.evening.shown.length
    choose((now.chosen + Number(button.value) + n) % n)
  }
  landscape.addEventListener('load', () => make())
}
function choose(i, { swap = true, redraw = true } = {}) {
  now.chosen = i; now.jar = null
  const b = chosen()
  if (!b) return
  line.choose(i)
  if (swap) put(b)
  caption()
  tell(b)
  if (redraw && now.name === 'done') draw({ focus: false })
}
line.pick = i => {
  if (now.name === 'check') { now.tour = false; return watch(i) }
  if (!['example', 'done', 'name', 'send'].includes(now.name)) return
  if (now.name === 'name' || now.name === 'send') { steps.back(isDone); now.name = 'done' }
  choose(i)
  if (canvas.getBoundingClientRect().bottom < 160) canvas.scrollIntoView({ block: 'end', behavior: calm ? 'auto' : 'smooth' })
}
// The other jars on the sill show the finest of the other bursts.
function others(front) {
  const { shown } = now.evening, list = shown.map((b, i) => [i, (b.distance ? 1 : 0) + b.radius / 60 + b.kindSure * 0.3]).filter(([i]) => i !== front).sort((a, b) => b[1] - a[1])
  return list.slice(0, 2).map(([i]) => shown[i])
}

// ---- the panel ----
const button = (cls, text, onclick, more = {}, ...kids) => h('button', { className: cls, type: 'button', onclick, 'data-key': text, ...more }, ...kids, text)
const openButton = (cls = 'main', key = 'open') => button(cls, say(key), () => file.click(), {}, icon('film'))
const link = (key, onclick, more = {}) => button('link', say(key), onclick, more)
const head = (text, tag = 'h2') => h(tag, { tabIndex: -1 }, text)
const CINEMA = ['opening', 'part', 'tap', 'reading', 'check', 'burst', 'ear', 'exact']
// The film and what belongs to it, and the words. In these states the film stands large where the jars were.
const cinema = (show, side) => [h('div', { className: 'show' }, show), h('div', { className: 'side' }, side)]

let drawn = 'example' // the state that stands in the panel
function draw({ focus = true } = {}) {
  const { name } = now, b = chosen(), held = drawn === name && panel.contains(document.activeElement) ? document.activeElement.dataset.key : null
  delete document.documentElement.dataset.receiving
  document.body.dataset.state = drawn = name
  document.body.toggleAttribute('data-cinema', CINEMA.includes(name))
  if (sill) { sill.bare = CINEMA.includes(name); sill.turns = !sill.bare; sill.go() }
  document.body.toggleAttribute('data-film', !['example', 'guest', 'trouble', 'kept'].includes(name) && !now.jar)
  const { behind, ahead } = steps, before = behind && behind.name !== 'example' && (behind.jar || behind.evening?.shown?.length || open(behind.evening)) ? behind : null
  document.body.toggleAttribute('data-jar', !!now.jar && !CINEMA.includes(name))
  const draws = {
    example: () => [head(say(titleKey), 'h1'), h('p', { className: 'lead' }, say(leadKey)), h('div', { className: 'go' }, openButton(), button('second', say('example'), seeExample)), before ? h('div', { className: 'links' }, backLink(before)) : ahead && showable(ahead) ? h('div', { className: 'links' }, backLink(ahead, () => history.forward())) : null, now.anew ? h('p', { className: 'made' }, say('anew')) : [madeNote(), flatNote()]],
    opening: () => cinema(stage(now.evening.video), [head(say('opening')), h('p', { className: 'lead', id: 'how-far' })]),
    part: drawPart, tap: () => cinema(stage(now.evening.video), [head(say('tapHead')), h('p', { className: 'lead' }, say('tapText')), h('div', { className: 'go' }, button('main', say('tapGo'), () => now.tapped?.()))]),
    reading: drawReading, check: drawCheck, burst: drawBurst, ear: drawEar, exact: drawExact,
    done: () => drawDone(b), name: () => drawName(b), send: () => drawSend(b),
    nothing: () => {
      const { halted = null, torn, why } = now.evening, [title, text] = halted === null ? words.nothing[why?.why] ?? words.nothing.light : [say('stoppedHead'), halted < 0.5 ? say('stoppedEarly') : say('stoppedText', { n: Math.max(1, Math.round(halted)) })]
      const mine = (look, does) => button(look, say('nothingShow'), does), show = () => showOne()
      return [head(title), h('p', { className: 'lead' }, [torn ? tornText(torn) : '', text].filter(Boolean).join(' ')), h('div', { className: 'go' }, ...halted === null ? [mine('main', show), openButton('second', 'another')] : [button('main', say('goOn'), goOn), mine('second', show)]), undoNote()]
    },
    trouble: () => { const [title, text] = words.trouble[now.why] ?? words.trouble.broken; return [head(title), h('p', { className: 'lead' }, text), h('div', { className: 'go' }, openButton('main', 'another'), before ? button('second', say(open(before.evening) ? 'backToFilm' : 'backToJars'), back) : now.why === 'example' ? null : button('second', say('example'), seeExample)), now.evening.made && !now.jar ? madeNote() : null] },
    guest: () => [
      head(b.own || say('guestHead')), h('p', { className: 'lead' }, [b.own ? say('statement', { text: b.name }) : '', say('guestText'), farText(b), sizeText(b)].filter(Boolean).join(' ')),
      h('div', { className: 'go' }, openButton('main', 'guestOwn'), soundButton()),
      h('div', { className: 'links' }, now.kept ? h('p', { className: 'made' }, say('guestKept')) : link('guestKeep', () => {
        const id = 'link/' + Date.now()
        now.kept = shelf.put([{ ...b, id }])
        now.giftFailed = !now.kept
        if (now.kept) b.id = id
        draw({ focus: false })
        status(say(now.kept ? 'guestKept' : 'notKept'))
      })), flatNote(),
    ],
    kept: () => [head(b.own || b.name), h('p', { className: 'lead' }, [b.own ? say('statement', { text: b.name }) : '', b.distance ? farText(b) : '', sizeText(b), dateOf(b.date) ? say('statement', { text: dateOf(b.date) }) : ''].filter(Boolean).join(' ')), h('div', { className: 'go' }, button('main', say('send'), () => step('send'), {}, icon('send')), soundButton()), now.fix ? kinds(b) : null, h('div', { className: 'links' }, link(b.own ? 'rename' : 'name', () => step('name')), now.fix ? null : link('kind', fix), before ? backLink(before) : null, link('another', () => file.click())), flatNote()],
  }
  const parts = draws[name]().flat().filter(Boolean)
  if ((name === 'guest' && now.giftFailed) || (name === 'kept' && now.changeFailed)) {
    parts.splice(1, 0, h('div', { className: 'made', role: 'alert' }, say('notKept'), ' ',
      button('link', say('sendCard'), () => savePicture(b), { 'data-rescue': '' })))
  }
  if (shelf.removed[0]?.reason === 'limit' && ['guest', 'done', 'kept'].includes(name))
    parts.push(h('a', { href: '#shelf', className: 'made' }, say('shelfFull', { name: jarName(shelf.removed[0].jar) })))
  lineAt(false); panel.replaceChildren(...parts); lineAt(true)
  caption()
  make()
  // The keyboard stays where it was, if the same button is still there; else it goes to the headline.
  const again = held && [...panel.querySelectorAll('button')].find(e => e.dataset.key === held && !e.disabled)
  if (again) again.focus({ preventScroll: true }); else if (focus) $('h1, h2', panel)?.focus({ preventScroll: true })
}
const backLink = (s, does = back) => link(open(s.evening) ? 'backToFilm' : 'backToJars', does)
const madeNote = () => h('p', { className: 'made' }, h('span', {}, say('made')), ' ', h('span', { className: 'mouse' }, say('dropHint')))
const flatNote = () => flat() ? h('p', { className: 'made fallback' }, say('flat')) : null
// On a phone the time line stands right below the film where both are needed together.
const lineBox = $('#line'), lineHome = lineBox.parentNode
function lineAt(beside) { const show = beside && (upright.matches || low.matches) && (low.matches ? ['reading', 'ear'] : ['check', 'ear']).includes(now.name) && $('.show', panel); if (show) show.append(lineBox); else if (lineBox.parentNode !== lineHome) lineHome.insertBefore(lineBox, $('#tell')); line.back = show ? '#0a1026' : '#121a38' }
for (const m of [upright, low]) m.addEventListener('change', () => lineAt(true))
function go(name, more = {}) { now.rewordRing = null; const enters = CINEMA.includes(name) && !CINEMA.includes(now.name); now.stopClip?.abort(); line.seek = null; if (!['done', 'kept'].includes(name)) now.fix = false; Object.assign(now, more, { name }); if (name !== 'ear') { now.loop?.stop(); line.pull() } if (name !== 'check') round.stop(); draw(); if (enters && scrollY > 8) scrollTo({ top: 0, behavior: 'instant' }); else if (panel.getBoundingClientRect().top < -40 || scrollY > innerHeight * 0.5) scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }) }

// ---- the steps, for the browser's back button ----
const isDone = s => s.name === 'done' && s.evening === now.evening && !s.jar
const step = (name, more) => { steps.on(); go(name, more) }
const back = () => { if (steps.at) history.back(); else { showExampleJars(); go('example') } }
addEventListener('keydown', e => { if (e.key === 'Escape' && !e.defaultPrevented && ['burst', 'ear', 'exact', 'name', 'send', 'kept'].includes(now.name)) back() })
const save = () => ({ name: now.name, evening: now.evening, chosen: now.chosen, key: now.evening?.shown?.[now.chosen]?.key, jar: now.jar, fixing: now.fixing, from: now.from, i: now.ear?.i, kept: now.kept, link: now.link })
const NEED = ['part', 'check', 'nothing', 'burst', 'ear', 'exact'] // without the film only the jars can be shown
const real = evening => !!evening?.shown?.some(b => !b.maybe) // something for a jar
const showable = s => !['opening', 'reading', 'tap', 'trouble'].includes(s.name) && !(NEED.includes(s.name) && !open(s.evening) && !real(s.evening)) && !(['done', 'name', 'send'].includes(s.name) && !s.jar && !real(s.evening))
// Shows a step again. Whatever runs just now ends.
function show(s) {
  if (!showable(s)) return false
  ++turn
  const returnTo = now.name === 'kept' && s.name !== 'kept' ? now.jar.id : null
  if (['opening', 'reading', 'tap'].includes(now.name) && now.film) { if (s.evening?.film === now.film) now.film.stop(); else shut() }
  rest()
  if (new URLSearchParams(location.search).has('lang') || document.documentElement.lang !== 'en') {
    const url = new URL(location.href)
    url.searchParams.set('lang', document.documentElement.lang)
    history.replaceState(history.state, '', url)
  }
  const { name, evening } = s, same = now.evening === evening && now.jar === s.jar && !!standing && !document.body.hasAttribute('data-cinema')
  Object.assign(now, { evening, chosen: s.chosen, jar: s.jar, kept: s.kept, link: s.link, undo: null })
  if (name === 'example') { if (!same) showExampleJars(); go(name) }
  else if (s.jar) { if (same) go(name); else openJar(s.jar, name) }
  else {
    evening.decided = !['part', 'check', 'nothing', 'burst'].includes(name) || !open(evening)
    if (evening.shown.length) showEvening(evening, { quiet: true, keep: true })
    const at = evening.shown.findIndex(b => b.key === s.key), i = now.chosen = at < 0 ? Math.max(0, Math.min(s.chosen, evening.shown.length - 1)) : at
    if (NEED.includes(name) && !open(evening)) finished(i, 'done')
    else if (name === 'part') go(name, { from: s.from })
    else if (name === 'check') startCheck(i)
    else if (name === 'nothing') { clear(); go(name) }
    else if (name === 'burst') go(name, { fixing: s.fixing })
    else if (name === 'ear') startEar(s.i, { again: true })
    else if (name === 'exact') startExact(true)
    else if (same) { line.choose(i); go(name) }
    else finished(i, name)
  }
  if (returnTo) {
    const opener = [...document.querySelectorAll('.look')].find(el => el.firstChild.jar.id === returnTo)
    ;(opener ?? $('#shelf h2')).focus()
  }
  return true
}
const steps = new Steps({ save, show })

// The frame for film and pictures.
const stage = (...kids) => h('div', { className: 'stage', style: `--ratio: ${(now.film?.wide ?? 16) / (now.film?.high ?? 9)}` }, ...kids)
const clock = s => say('timer', { minutes: Math.floor(s / 60), seconds: format(Math.floor(s % 60)).padStart(2, format(0)) })

// ---- one finished jar ----
function soundButton() { return button('second', say(now.sound ? 'soundOn' : 'soundOff'), e => { now.sound = !now.sound; e.currentTarget.setAttribute('aria-pressed', String(now.sound)); e.currentTarget.lastChild.textContent = say(now.sound ? 'soundOn' : 'soundOff'); $('use', e.currentTarget).setAttribute('href', now.sound ? '#i-loud' : '#i-quiet'); if (now.sound) again(0); else hush() }, { 'aria-pressed': String(now.sound), id: 'sound' }, icon(now.sound ? 'loud' : 'quiet')) }
function shelfStatus(evening) {
  if (evening.made) return say('madeFilm')
  if (!evening.kept) return say('notKept')
  const ids = new Set(shelf.jars.map(j => j.id))
  return evening.shown.every(b => ids.has(b.id)) ? say('keptAll', { n: evening.shown.length }) : ''
}
function drawDone(b) {
  const { evening } = now, hears = now.film?.sound && evening.length - b.time > 0.6, first = hears && !b.distance, far = now.film && evening.shown.some(b => b.distance)
  return [
    head(b.own || b.name),
    h('div', { className: 'facts' }, h('p', { className: 'lead' }, [b.own ? say('statement', { text: b.name }) : '', farText(b), sizeText(b)].filter(Boolean).join(' '))),
    h('div', { className: 'go' }, first ? button('main', say('hear'), () => startEar(now.chosen), {}, icon('loud')) : button('main', say('send'), () => step('send'), {}, icon('send')), soundButton()),
    now.fix ? [kinds(b), h('div', { className: 'links' }, hears && !first ? link('hearAgain', () => startEar(now.chosen)) : null, far && evening.view.ground !== null ? link('exactAgain', () => startExact()) : null, now.film ? link('look', () => { steps.on(); startCheck(now.chosen) }) : null)] : null,
    h('div', { className: 'links' }, link(b.own ? 'rename' : 'name', () => step('name')), far && evening.view.ground === null ? link('exact', () => startExact()) : null, now.fix ? null : link('fix', fix), first ? link('send', () => step('send')) : null, link('another', () => file.click())),
    h('p', { className: 'made', id: 'shelf-status' }, shelfStatus(evening)), flatNote(),
  ]
}
// Everything that SkyJar has decided can be changed here, at any time.
function fix() { now.fix = true; draw({ focus: false }); ($('.kinds input:checked', panel) ?? $('.kinds input', panel))?.focus({ preventScroll: true }) }
function kinds(b) {
  return h('div', { className: 'kinds', role: 'radiogroup', 'aria-label': say('kindLabel') }, Object.keys(words.kinds).map(kind => {
    const c = h('canvas', { width: 88, height: 88 }); flower(c.getContext('2d'), 44, 44, 32, { kind, colors: b.colors, seed: 3 })
    return h('label', { title: capital(say('kinds.' + kind)) }, h('input', { type: 'radio', name: 'kind', value: kind, checked: kind === b.kind, 'aria-label': say('kinds.' + kind), onchange: () => { change({ kind }) } }), c)
  }))
}
// The person knows better: another kind, or a name.
function change({ kind, name, date }) {
  const { evening, chosen: i, jar } = now
  if (jar) {
    if (name !== undefined) jar.own = name
    if (kind) Object.assign(jar, { kind, name: nameFor(jar.names, kind) })
    if (date !== undefined) jar.date = date
    now.changeFailed = !shelf.change(jar.id, { own: jar.own, kind: jar.kind, date: jar.date })
  } else {
    const { key } = chosen()
    evening.own.set(key, { ...evening.own.get(key), ...(kind ? { kind } : {}), ...(name !== undefined ? { name } : {}) })
    if (date !== undefined) evening.date = date // the whole evening was on that day
    showEvening(evening, { quiet: true, keep: true }); line.choose(i); tell(chosen())
    keepAll()
  }
  const b = chosen()
  if (kind) put(b); else { sill?.tag(0, ...tagOf(b)); if (flat()) paint() }
  if (kind) { draw({ focus: false }); $('.kinds input:checked', panel)?.focus({ preventScroll: true }) }
}
function drawName(b) {
  const day = date => { const d = new Date(date); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
  const field = h('input', { type: 'text', maxLength: 40, value: b.own, id: 'jar-name', dir: 'auto', autocomplete: 'off', enterKeyHint: 'done' }), date = h('input', { type: 'date', id: 'jar-date', min: '2000-01-01', max: day(Date.now() + 864e5), value: b.date ? day(b.date) : '' }), was = date.value, to = now.jar ? 'kept' : 'done'
  setTimeout(() => { field.focus({ preventScroll: true }); field.select() })
  return [head(b.own || b.name), h('form', { className: 'form', onsubmit: e => {
    e.preventDefault()
    // The file knows only when it was saved: a film that somebody has sent me has the wrong day.
    const noon = date.value && new Date(date.value + 'T12:00').getTime()
    change({ name: field.value.replace(/\s+/g, ' ').trim().slice(0, 40), ...(date.value !== was ? { date: noon || null } : {}) })
    steps.back(s => s.name === to); go(to)
  } }, h('label', { htmlFor: 'jar-name' }, say('nameLabel')), field, h('p', { className: 'made' }, say('nameHint')), h('label', { htmlFor: 'jar-date' }, say('dateLabel')), date, h('div', { className: 'go' }, h('button', { className: 'main', type: 'submit' }, say('nameKeep')), button('second', say('back'), back)))]
}

// ---- lighting a jar, with its bang if the sound is on ----
let waiting = []
function bangFor(slot, after) {
  for (const t of waiting.splice(0)) clearTimeout(t)
  const b = chosen()
  if (!b || slot) return
  if (now.sound) { const at = playBang(b, { film: now.jar ? null : now.film, after }); if (b.delay) waiting.push(setTimeout(() => sill?.jolt(0), at * 1000)) } else if (b.delay) waiting.push(setTimeout(() => sill?.jolt(0, 0.7), (after + b.delay) * 1000))
}
function again(slot, after = 0) {
  sill?.light(slot, after)
  if (flat()) { document.body.dataset.playing = ''; paint(performance.now()); bangFor(slot, 0) } else bangFor(slot, after + RISE)
}
for (const n of ['click', 'keydown']) canvas.addEventListener(n, e => { if (flat() && !sill && (n === 'click' || e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); again(0) } })

// ---- opening a film ----
file.addEventListener('change', () => { const f = file.files[0]; file.value = ''; if (f) openFile(f) })

// Only one film is open at a time.
let reel = null
function shut() { reel?.close(); reel = null; remember(false) }
// Sound, loops and tools stop.
function rest() { hush(); for (const t of waiting.splice(0)) clearTimeout(t); now.loop?.stop(); round.stop(); line.pull(); line.seek = null; now.mark = null }
// A phone may throw a page away and load it anew: then it says so.
function remember(is) { try { if (is) sessionStorage.setItem('skyjar.film', '1'); else sessionStorage.removeItem('skyjar.film') } catch { /* then it does not know */ } }

// How the film example.mp4 was made: zoomed in, on a warm evening, the ground below the picture.
const EXAMPLE = { ground: 1.422, zoom: 1.7, celsius: 25 }
// A new film takes the stage. What was there before stays until the new one has opened.
function begin(made) {
  const mine = ++turn, busy = ['opening', 'reading', 'tap'].includes(now.name)
  if (busy && now.film) shut()
  if (!steps.at || !(busy || now.name === 'trouble')) steps.on()
  rest()
  const video = h('video', { muted: true, playsInline: true, preload: 'auto', tabIndex: -1, 'aria-hidden': 'true' })
  video.setAttribute('muted', ''); video.setAttribute('playsinline', '')
  now.evening = { made, key: 'example', date: null, film: null, video, own: new Map(), rings: new Map(), gone: new Set(), yes: new Set(), denied: new Set(), taps: [], view: { width: 320, height: 180, angle: 64, zoom: made ? EXAMPLE.zoom : 1, ground: null }, celsius: made ? EXAMPLE.celsius : 5, bursts: [], shown: [], length: 10 }
  now.jar = null; now.chosen = -1; now.undo = null; now.anew = false
  line.choose(-1)
  line.show({ fresh: true, head: null, length: 10, wave: [], bangs: [], bursts: [] })
  $('#tell').textContent = ''
  clear() // the jars are filled when the bursts are known
  go('opening')
  return mine
}
const openFile = (f, { made = false } = {}) => load(f, begin(made))
async function seeExample() {
  const mine = begin(true), far = $('#how-far')
  try {
    const answer = await fetch(new URL('../example.mp4', import.meta.url))
    if (!answer.ok) throw 0
    const all = Number(answer.headers.get('content-length')) || 0, parts = [], reader = answer.body?.getReader()
    let size = 0
    for (let said = performance.now(); reader; ) {
      const { done, value } = await reader.read()
      if (mine !== turn) return reader.cancel()
      if (done) break
      parts.push(value); size += value.length
      if (all && performance.now() - said > 400) { said = performance.now(); far.textContent = say('fetching', { k: Math.round(100 * size / all) }) }
    }
    if (!reader) parts.push(await answer.blob())
    if (mine !== turn) return
    far.textContent = ''
    await load(new File(parts, 'example.mp4', { type: 'video/mp4' }), mine)
  } catch { if (mine === turn) fail(new Trouble(here ? 'example' : 'offline')) }
}
async function load(f, mine) {
  const { evening } = now
  if (!evening.made) evening.key = `film-${f.size}-${f.lastModified || 0}`
  try {
    const film = await openFilm(f, evening.video)
    if (mine !== turn) return film.close()
    shut(); reel = evening.film = film
    if (!evening.made) remember(true)
    const made_at = film.created ?? f.lastModified
    evening.date = evening.made || !(made_at > 9.4e11 && made_at < Date.now() + 864e5) ? null : made_at
    Object.assign(evening.view, film.view)
    if (film.length > MOST + 1.5) return go('part', { from: 0 })
    await readPart(0, film.length, mine)
  } catch (e) { if (mine === turn) fail(e) }
}
// A film that fails takes nothing away: the jars that were there before come back.
function fail(e) {
  if (!(e instanceof Trouble)) console.error(e)
  if (now.film) shut()
  const s = steps.behind
  if (s?.jar || (s?.evening?.shown?.length && !(s.evening.made && s.name === 'example'))) {
    Object.assign(now, { evening: s.evening, jar: s.jar, chosen: Math.max(0, s.chosen) })
    if (!s.jar) { showEvening(s.evening, { quiet: true }); now.beside = others(now.chosen); line.choose(now.chosen); tell(chosen()) }
    furnish()
  } else showExampleJars()
  go('trouble', { why: e.why ?? 'broken' })
}

// A long film: which minute?
function drawPart() {
  const { film } = now, { video } = film, top = Math.floor(film.length - MOST), label = h('p', { className: 'lead', id: 'part-label' })
  const show = () => { const from = Number(range.value); now.from = from; label.textContent = say('partLabel', { a: clock(from), b: clock(Math.min(film.length, from + MOST)) }); range.setAttribute('aria-valuetext', label.textContent); video.pause(); video.currentTime = from + 0.01 }
  const range = h('input', { type: 'range', min: 0, max: Math.max(1, top), step: 1, value: now.from ?? 0, 'aria-labelledby': 'part-label', oninput: show })
  setTimeout(show)
  return cinema([stage(video), range], [head(say('partHead')), h('p', { className: 'lead' }, say('partText', { long: clock(film.length) })), label, h('div', { className: 'go' }, button('main', say('partGo'), () => readNow(now.from, Math.min(film.length, now.from + MOST))), openButton('second', 'another'))])
}

// ---- reading ----
function drawReading() {
  const frame = stage(now.film.screen), ring = new Ring(frame)
  frame.classList.add('tap')
  frame.addEventListener('pointerdown', e => { const r = frame.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.width; if (!now.mark?.(x, y)) return; ring.set({ x, y, r: 0.09 }); requestAnimationFrame(() => ring.set({ x, y, r: 0.045 }, true)); setTimeout(() => ring.set(null), 1100) })
  return cinema(frame, [head(say('hearing')), h('p', { className: 'lead', id: 'how-far' }, ' '), h('p', { className: 'made', id: 'deaf' }, say('readingTap')), h('div', { className: 'go' }, button('second', say('stop'), () => now.film?.stop(), { id: 'stop' }))])
}
// Another minute of the same film is another evening, with the same film.
const fresh = old => ({ ...old, halted: null, torn: 0, kept: false, decided: false, own: new Map(), rings: new Map(), gone: new Set(), yes: new Set(), denied: new Set(), taps: [], bursts: [], shown: [], still: null, picked: false, given: false, view: { ...old.view } })
function readNow(from, to) { const mine = ++turn; steps.on(); now.evening = fresh(now.evening); readPart(from, to, mine).catch(e => { if (mine === turn) fail(e) }) }
// "Stop here" came too early: the same part of the film once more.
const goOn = () => readNow(now.evening.from ?? 0, now.evening.to)
async function readPart(from, to, mine) {
  const { film, evening } = now, length = to - from
  evening.from = from; evening.to = to; evening.length = length
  evening.key = evening.key.replace(/^(film-\d+-\d+).*$/, from ? `$1-${from}` : '$1')
  go('reading')
  // The screen stays on while the phone works.
  const awake = navigator.wakeLock?.request('screen').catch(() => null)
  try { await reading(from, to, mine) } finally { awake?.then(lock => lock?.release()) }
}
async function reading(from, to, mine) {
  const { film, evening } = now, length = to - from
  line.show({ fresh: true, length, wave: [], bangs: [], bursts: [], head: 0 })
  const late = setTimeout(() => { if (mine === turn && !here) $('#how-far').textContent = say('helper') }, 2500)
  await film.free()
  if (mine !== turn) return clearTimeout(late)
  const heard = await film.listen(from, to).finally(() => clearTimeout(late))
  if (mine !== turn) return
  if (film.halt) { evening.halted = 0; return none() }
  Object.assign(evening, { wave: heard?.wave ?? [], bangs: heard?.bangs ?? [], deaf: film.deaf })
  line.show({ wave: evening.wave, bangs: evening.bangs })
  const title = $('h2', panel), far = $('#how-far')
  title.textContent = say('reading')
  if (film.deaf) $('#deaf').textContent = say(film.deaf === 'silent' ? 'readingSilent' : 'readingStrange')
  const live = new Map(), shifts = evening.shifts = [], paces = [[performance.now(), 0]]
  let said = 0, at = -1
  // A burst that the person taps while the film runs: it is looked at closely when the film is over.
  now.mark = (x, y) => {
    if (at < 0 || mine !== turn) return false
    const { width, height } = evening.view, [, sx, sy] = shiftAt(evening, at), n = evening.taps.push({ time: at, x: x * width, y: y * width })
    live.set('tap' + n, { time: Math.max(0, at - 0.3), x: x * width - sx, y: y * width - sy, up: 1 - y * width / height, kind: 'round', colors: ['#eef3ff', '#a9bbf0'], seed: n, key: 'tap' + n, landed: true, tapped: true, radius: 20 })
    line.show({ bursts: worthy(live).filter(b => b.landed) })
    return true
  }
  const answer = await film.read({
    from, to, celsius: evening.celsius,
    step: ({ time, shift }) => {
      if (mine !== turn) return
      shifts.push([time, shift.x, shift.y]); at = time
      line.show({ head: time })
      const t = performance.now()
      if (t - said < 300) return
      said = t
      paces.push([t, time]); if (paces.length > 24) paces.shift() // the last seven seconds
      const [t0, time0] = paces[0], pace = (time - time0) / Math.max(0.5, (t - t0) / 1000), left = Math.ceil((length - time) / Math.max(0.05, pace))
      const n = worthy(live).filter(b => !b.maybe).length
      const seen = n ? say('readingFound', { n }) : ''
      const remaining = time > 1.5 ? left > 2 ? say('toGo', { s: left > 20 ? Math.ceil(left / 5) * 5 : left }) : say('nearly') : ''
      far.textContent = seen && remaining ? say('progress', { seen, remaining }) : capital(seen || remaining)
    },
    news: list => { if (mine === turn) for (const n of list) arrive(n, live, evening) },
    fresh: () => { live.clear(); shifts.length = 0; paces.splice(0, paces.length, [performance.now(), 0]); if (mine === turn) { line.show({ bursts: [], head: 0 }); $('.stage', panel)?.replaceChildren(film.video) } },
    tap: () => new Promise(done => { go('tap', { tapped: () => { go('reading'); $('h2', panel).textContent = say('reading'); done() } }) }),
  })
  if (mine !== turn) return
  await finish(answer, mine)
}

// A burst was found while the film runs: it flies as a small flower from the film to the time line.
// When it has burned out, its kind is known better.
function arrive({ name, burst: raw }, live, evening) {
  const old = live.get(name), flowers = () => { if (now.name === 'reading' && evening === now.evening) line.show({ bursts: worthy(live).filter(b => b.landed) }) }
  if (!raw) { live.delete(name); return flowers() }
  const b = { ...dress({ ...raw, delay: null, from: null }, name, evening), key: name, landed: old?.landed }
  live.set(name, b)
  if (old) return flowers()
  status(b.maybe ? say('checkMaybeHead', { n: 1 }) : b.name)
  const place = placeInFilm(raw, evening), land = () => { const l = live.get(name); if (l) { l.landed = true; flowers() } }
  if (calm || !place) land()
  else fly(b, place, land)
}
const worthy = live => { const all = [...live.values()], { width, height } = now.evening.view, less = small(all, Math.max(width, height)); return all.filter(b => !less.has(b)) }
// How far the hand had moved at a moment, since the first picture: [time, x, y].
function shiftAt(evening, time) { const list = evening.shifts ?? []; let k = list.length - 1; while (k > 0 && list[k][0] > time) k--; return list[k] ?? [0, 0, 0] }
// Where a burst stands on the page right now, in the film.
function placeInFilm(b, evening) {
  if (!now.film) return null
  const r = now.film.screen.getBoundingClientRect(), s = shiftAt(evening, b.time + 0.3), k = r.width / evening.view.width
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

// Everything is read. The finder suggests, the person decides.
async function finish(answer, mine) {
  const { evening, film } = now
  now.mark = null
  if (film.halt) evening.halted = Math.max(0, answer.until)
  else if (answer.until > 0 && evening.length - answer.until > 1.5) evening.torn = answer.until // the file ends long before the film
  if (evening.torn || (film.halt && answer.bursts.length)) evening.length = Math.max(1, Math.min(evening.length, answer.until + 0.2))
  evening.why = answer.why
  take(evening, answer)
  const less = small(evening.bursts, Math.max(evening.view.width, evening.view.height)); evening.many = less.many
  for (const b of less) evening.gone.add(keyOf(b))
  if (evening.taps.length) { const h2 = $('h2', panel); if (h2) h2.textContent = say('measuring') }
  let last = -1
  for (const tap of evening.taps.splice(0)) {
    const look = await lookAt(tap.time, tap.x, tap.y)
    if (mine !== turn) return
    if (look) last = await addLook(look, false)
    if (mine !== turn) return
  }
  if (evening.made && evening.view.ground === null) evening.view.ground = EXAMPLE.ground * evening.view.height
  showEvening(evening, { keep: true })
  if (!evening.shown.length) return none()
  startCheck(last >= 0 ? evening.shown.findIndex(b => b.at === last) : finest(), last < 0)
}
// What stands at a place of the film: when did a burst open there, how large is it, which colours has it?
async function lookAt(time, x, y, r = 0) {
  const { film, evening } = now, from = evening.from ?? 0, { width, height } = evening.view
  const span = await film.cut(from + Math.max(0, time - 1.7), from + Math.min(evening.length, time + 0.45), Math.min(width, height))
  if (!span.length || film !== now.film) return null
  const { canvas } = span[0], k = canvas.width / width
  const pictures = span.map(p => ({ time: p.time - from, data: p.canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data.buffer, shift: shiftAt(evening, p.time - from).slice(1).map(v => v * k) }))
  const { look } = await ask({ do: 'look', time, x: x * k, y: y * k, r: r * k, width: canvas.width, pictures }, pictures.map(p => p.data))
  return look
}
// Takes the last look into the evening. Answers with its place in the list of the finder.
async function addLook(look, sure) {
  const { evening } = now, answer = await ask({ do: 'add' })
  take(evening, answer)
  const b = evening.bursts[answer.at], key = keyOf(b)
  evening.gone.delete(key); evening.yes.add(key)
  // The finder has seen it as well: then only the ring of the person counts more.
  if (answer.same && sure) evening.rings.set(key, { x: look.x, y: look.y, radius: look.radius, radiusSure: 1, colours: look.colours })
  return answer.at
}
function finest() {
  let best = 0, most = -1
  now.evening.shown.forEach((b, i) => { const points = (b.distance ? 4 : 0) + b.radius / 50 + b.kindSure * 0.5 + (b.kind === 'willow' ? 0.4 : b.kind === 'ring' ? 0.2 : 0) - (b.maybe ? 9 : 0); if (points > most) { most = points; best = i } })
  return best
}
// Nothing is left in this film: an open jar waits. What the shelf had from it goes as well.
function none() { const { evening } = now; now.chosen = -1; if (evening.kept) { shelf.put([], evening.key) } line.choose(-1); tell(null); clear(); go('nothing') }
// The jars of the evening stand on the sill. A new step, unless it comes from the ear or from the history.
function finished(i = finest(), name = '') {
  i = decide(true, i); if (i < 0) i = finest()
  if (!now.evening.shown.length) return startCheck(0)
  if (!name && !steps.back(isDone) && now.name !== 'ear') steps.on()
  now.chosen = i; now.jar = null
  keepAll()
  now.beside = others(i)
  now.name = name || 'done'
  line.choose(i); tell(chosen())
  document.body.removeAttribute('data-cinema'); if (sill) sill.bare = false
  furnish({ light: 0.15, lid: !calm }); go(now.name)
  caption()
  if (scrollY > 0) scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' })
}
function keepAll() {
  const { evening } = now
  if (evening.made) return
  evening.kept = shelf.put(evening.shown.filter(b => !b.maybe), evening.key)
}

// ---- are these the bursts? ----
function startCheck(i, tour = false) { now.chosen = Math.max(0, decide(false, i)); now.jar = null; now.tour = tour && !calm; now.before = null; line.show({ head: null }); go('check') }
function drawCheck() {
  const { evening, film } = now, n = evening.shown.filter(b => !b.maybe).length, pale = evening.shown.length - n, hears = film.sound && !evening.picked && !evening.given && evening.bangs?.length
  round.video = film.video
  const frame = stage(film.video); now.ring = new Ring(frame)
  setTimeout(() => { if (now.name === 'check') watch(now.chosen) })
  const stay = f => () => { now.tour = false; f() }, keep = n && pale ? link('checkKeep', stay(keepOne)) : null
  if (keep) keep.id = 'keep'
  return cinema([frame, h('div', { className: 'under' }, h('p', { id: 'which' }), h('div', { className: 'links' }, link('checkWrong', stay(notOne)), link('checkRing', stay(() => showOne(chosen()))), keep))], [
    head(n ? say(evening.many ? 'checkMany' : 'checkHead', { n }) : say('checkMaybeHead', { n: pale })),
    // Right after a burst was taken away, the way back stands where the eye is, not below the screen.
    undoNote() ?? h('p', { className: 'lead' }, [evening.torn ? tornText(evening.torn) : '', evening.why?.why === 'shaky' ? say('checkShaky') : evening.many && n ? say('checkMore') : '', n ? say('checkText', { n }) : say('checkMaybeText', { n: pale }), n && pale ? say('checkPale', { n: pale }) : ''].filter(Boolean).join(' ')),
    h('div', { className: 'go' }, n ? button('main', say(hears ? 'checkFar' : 'checkFill', { n }), fill, {}, hears ? icon('loud') : null) : button('main', say('checkKeep'), stay(keepOne)), button('second', say('checkMissing'), stay(() => showOne()))),
    n + pale > 2 || evening.halted ? h('div', { className: 'links' }, evening.halted ? link('goOn', goOn) : null, n + pale > 2 ? link('checkNone', () => takeAway(evening.shown)) : null) : null,
  ])
}
// One burst of the evening, round and round, with a ring around it. A tour shows all of them in turn.
function watch(i, tour = false) {
  const { evening, ring } = now, from = evening.from ?? 0, k = evening.view.width
  now.before = tour && i !== now.chosen ? now.chosen : null
  now.chosen = i; now.since = performance.now()
  const b = chosen()
  if (!b) return
  line.choose(i); tell(b)
  $('#which').textContent = b.maybe ? say('checkMaybe', { t: decimal(b.time) }) : say('checkWhich', { name: b.name, t: decimal(b.time) })
  const keep = $('#keep'); if (keep) keep.style.visibility = b.maybe ? '' : 'hidden' // the other two stay at their places
  round.each = t => { const [, sx, sy] = shiftAt(evening, t - from); ring.set({ x: (b.x + sx) / k, y: (b.y + sy) / k, r: Math.max(0.02, b.radius * 1.1 / k) }) }
  round.over = n => { if (now.tour && n > 1 && evening.shown.length > 1) watch((now.chosen + 1) % evening.shown.length, true) }
  round.play(from + Math.max(0, b.time - 0.35), from + Math.min(evening.length, b.time + 1.5), from + Math.min(evening.length, b.time + 0.45))
}
// The burst that was meant: the tour may have gone on in the very moment of the tap.
const meant = () => now.before !== null && performance.now() - now.since < 350 ? now.before : now.chosen
// "Not a burst": this one goes, and one tap brings it back.
function notOne() {
  const i = meant(), t = performance.now()
  if (t - (now.took ?? -1e9) < 500) return // a finger that taps twice means one burst
  now.took = t; takeAway([now.evening.shown[i]], i)
}
// "Keep it": a pale one counts from now on.
function keepOne() {
  const { evening } = now, i = meant(), b = evening.shown[i]
  if (b?.maybe) { evening.yes.add(b.key); now.undo = null; showEvening(evening, { quiet: true, keep: true }); status(say('checkKept', { name: b.name })) }
  startCheck(i)
}
function takeAway(bursts, i = 0) {
  const { evening } = now
  now.undo = bursts
  for (const b of bursts) evening.gone.add(b.key)
  showEvening(evening, { quiet: true, keep: true })
  status(bursts.length > 1 ? say('checkGoneAll') : say('checkGone', { name: bursts[0].name }))
  if (evening.shown.length) startCheck(Math.min(i, evening.shown.length - 1)); else none()
}
function undoNote() {
  const { undo, evening } = now
  return undo ? h('p', { className: 'made' }, undo.length > 1 ? say('checkGoneAll') : say('checkGone', { name: undo[0].name }), ' ', link(undo.length > 1 ? 'checkBack' : 'shelfUndo', () => { now.undo = null; for (const b of undo) evening.gone.delete(b.key); showEvening(evening, { keep: true }); startCheck(Math.max(0, evening.shown.findIndex(b => b.key === undo[0].key))) })) : null
}
async function fill() {
  const { evening, film } = now, mine = ++turn
  if (film.sound) speaker()
  now.undo = null; round.stop()
  const none = evening.bursts.map((_, i) => i).filter(i => evening.gone.has(keyOf(evening.bursts[i])))
  if (none.length) {
    const answer = await ask({ do: 'drop', bursts: none })
    if (mine !== turn) return
    take(evening, answer)
  }
  evening.gone.clear()
  evening.decided = true
  showEvening(evening, { quiet: true, keep: true })
  if (film.sound && !evening.picked && !evening.given && evening.bangs?.length) {
    // A burst without a distance needs the ear most, if one of the bangs after it sounds like its own.
    const all = evening.shown.map(b => evening.bursts[b.at]), { length } = evening, known = evening.shown.flatMap((b, i) => b.distance || !(b.choices?.[0]?.like > 0.5) ? [i] : [])
    let i = known.length < all.length ? clearest(all, { skip: known, length }) : -1
    if (i < 0) i = clearest(all, { length })
    if (i >= 0) return startEar(i)
  }
  finished()
}

// ---- a burst that is missing, or a ring that does not fit ----
function showOne(b = null) { steps.on(); now.undo = null; go('burst', { fixing: b }) }
function drawBurst() {
  const { evening, fixing, film: { video } } = now, from = evening.from ?? 0, k = evening.view.width, frame = stage(video), ring = new Ring(frame)
  let look = fixing && { time: fixing.time, x: fixing.x, y: fixing.y, radius: fixing.radius }, busy = 0, runs = false, pulled = false
  const at = () => Number(range.value), title = head(say(fixing ? 'ringHead' : 'tapBurstHead')), text = h('p', { className: 'lead' }, say(fixing ? 'ringText' : 'tapBurstText')), label = h('output', { className: 'made' })
  const keep = button('main', say('ringKeep'), done, { disabled: !fixing }), note = h('p', { className: 'over', hidden: true }, say('tapBurstWait'))
  const put = (soft = false) => { const [, sx, sy] = shiftAt(evening, at()); ring.set(look && { x: (look.x + sx) / k, y: (look.y + sy) / k, r: look.radius / k }, soft) }
  const mark = () => { label.textContent = say('seconds', { t: decimal(at()) }); line.show({ head: at() }); put() }
  const show = () => { const want = at(); halt(); range.value = want; video.currentTime = from + want; mark() }
  const sign = () => { $('use', play).setAttribute('href', runs ? '#i-pause' : '#i-play'); play.setAttribute('aria-label', say(runs ? 'filmStop' : 'filmPlay')) }
  const halt = () => { video.pause(); if (runs) { runs = false; range.value = video.currentTime - from; sign() } }
  function run() {
    if (runs) { halt(); return mark() }
    if (at() > evening.length - 0.2) { range.value = 0; video.currentTime = from }
    if (!fixing) look = null
    runs = true; video.playbackRate = 0.5; sign(); video.play().catch(halt)
    const step = () => { if (!runs || !play.isConnected) { runs = false; return } range.value = Math.max(0, video.currentTime - from); mark(); if (video.ended || at() >= evening.length - 0.05) return halt(); requestAnimationFrame(step) }
    step()
  }
  const play = h('button', { type: 'button', onclick: run }, icon('play'))
  const start = fixing ? Math.min(evening.length, fixing.time + 0.5) : Math.max(0, (evening.shown[now.chosen]?.time ?? 0) - 0.5)
  const range = h('input', { type: 'range', min: 0, max: evening.length, step: 0.05, value: start, 'aria-label': say('tapBurstTime'), oninput: show })
  const wait = is => { note.hidden = !is; keep.disabled = is || !look }
  ring.label = say('ringLabel'); ring.name = say('tapBurstKey')
  ring.hold({
    change: r => { pulled = true; const [, sx, sy] = shiftAt(evening, at()); Object.assign(look, { x: r.x * k - sx, y: r.y * k - sy, radius: r.r * k }) },
    // A tap: at once a small ring, and a moment later the one that fits.
    place: async p => {
      halt()
      const mine = ++busy, time = at(), [, sx, sy] = shiftAt(evening, time)
      look = { x: p.x * k - sx, y: p.y * k - sy, radius: 0.05 * k }; pulled = false; put(); wait(true)
      const found = await lookAt(time, p.x * k, p.y * k).catch(() => null)
      if (mine !== busy || now.name !== 'burst') return
      video.pause(); video.currentTime = from + at()
      if (found) look = pulled ? { ...found, x: look.x, y: look.y, radius: look.radius } : found // who has pulled it already knows better
      wait(false); put(true); title.textContent = say('ringHead'); text.textContent = say('ringText')
    },
  })
  async function done() {
    halt()
    // The film may stand far away from the burst by now.
    const late = at() - (look.time ?? at() - 0.5), time = late > 0.1 && late < 1.4 ? at() : Math.min(evening.length, look.time + 0.5), mine = ++turn, [, sx, sy] = shiftAt(evening, time); ++busy
    wait(true)
    // Once more with the ring of the person: its colours, and the first light in it.
    const found = await lookAt(time, look.x + sx, look.y + sy, look.radius).catch(() => null)
    if (mine !== turn) return
    if (!found) return wait(false)
    let i
    if (fixing) { evening.yes.add(fixing.key); evening.rings.set(fixing.key, { x: found.x, y: found.y, radius: found.radius, radiusSure: 1, colours: found.colours }); i = fixing.at } else i = await addLook(found, true)
    if (mine !== turn) return
    steps.back(s => ['check', 'nothing'].includes(s.name) && s.evening === evening)
    showEvening(evening, { keep: true }); startCheck(Math.max(0, evening.shown.findIndex(b => b.at === i)))
  }
  now.rewordRing = () => {
    ring.el.setAttribute('aria-label', say('ringLabel'))
    frame.setAttribute('aria-label', say('tapBurstKey'))
    title.textContent = say(look ? 'ringHead' : 'tapBurstHead')
    text.textContent = say(look ? 'ringText' : 'tapBurstText')
    range.setAttribute('aria-label', say('tapBurstTime'))
    sign()
    mark()
  }
  frame.append(note)
  sign(); line.seek = t => { range.value = t; show() }
  setTimeout(show)
  return cinema([frame, h('div', { className: 'scrub' }, play, range)], [title, text, label, h('div', { className: 'go' }, keep, button('second', say('back'), back))])
}

// ---- light and bang ----
async function startEar(i, { second = false, again = false } = {}) {
  if (!second && !again) steps.on()
  const { evening, film } = now, mine = ++turn, b = evening.shown[i], raw = evening.bursts[b.at], from = evening.from ?? 0
  speaker() // phones let the sound out only right after a tap
  const most = Math.max(0.3, Math.min(evening.length - b.time - 0.05, Math.max(5, (raw.choices?.at(-1)?.delay ?? 0) + 1.2), 10)), can = d => d > 0.07 && d < most
  // Where the thread can catch: first the bangs that the finder would choose, then the other loud ones.
  const bangs = (evening.bangs ?? []).filter(g => (g.like ?? 0) > -1.5), tries = []
  for (const d of [...(b.distance ? [b.delay] : []), ...(raw.choices ?? []).map(c => c.delay), ...bangs.filter(g => can(g.time - b.time)).sort((x, y) => y.force - x.force).map(g => g.time - b.time)]) if (tries.length < 6 && can(d) && !tries.some(o => Math.abs(o - d) < 0.05)) tries.push(d)
  now.ear = { i, n: 0, tries, delay: tries[0] ?? Math.min(1, most / 2), sure: !!b.distance, second, asked: [...(second ? now.ear.asked : []), i], ready: false }
  now.chosen = i; line.choose(i)
  go('ear')
  const a = Math.max(0, b.time - 0.9), z = Math.min(evening.length, b.time + most + 0.5), { sound, rate } = film
  line.pull({
    i, delay: now.ear.delay, least: 0.06, most, from: a, to: z, bangs, wave: heights(sound.subarray(Math.round(a * rate), Math.round(z * rate)), 700), label: say('earSlider'), off: true,
    text: d => say('earLate', { t: decimal(d), far: roughly(d * speedOfSound(evening.celsius)) }), time: () => now.loop?.time() ?? null,
    move: d => { now.ear.delay = d; now.loop?.move(d); earFar() },
  })
  const pictures = await film.cut(from + Math.max(0, b.time - 0.8), from + Math.min(evening.length, b.time + 2.3), 480)
  if (mine !== turn || now.name !== 'ear') return
  if (pictures.length < 5) return finished(i) // the film is too short there
  for (const p of pictures) p.time -= from
  const k = evening.view.width
  now.loop = new Ear($('#loop'))
  now.loop.load({ pictures, light: b.time, spot: t => { const [, sx, sy] = shiftAt(evening, t); return [(b.x + sx) / k, (b.y + sy) / k, Math.max(0.03, b.radius * 1.1 / k)] }, sound, rate })
  now.loop.delay = now.ear.delay; now.loop.loud()
  now.ear.ready = true; line.off(false)
  $('#ear-wait')?.remove(); for (const e of panel.querySelectorAll('button')) e.disabled = false
}
const earFar = () => { const e = $('#ear-far'); if (e) e.textContent = roughly(now.ear.delay * speedOfSound(now.evening.celsius)) }
function drawEar() {
  const { ear, evening } = now
  async function fit() {
    const mine = ++turn, { i } = ear
    now.loop.stop()
    const answer = await ask({ do: 'pick', burst: evening.shown[i].at, delay: ear.delay })
    if (mine !== turn) return
    take(evening, answer); evening.picked = true; evening.given = false; evening.denied.delete(evening.shown[i].key)
    line.pull(); showEvening(evening, { keep: true }); finished(i)
  }
  const other = () => { ear.n = (ear.n + 1) % ear.tries.length; ear.delay = ear.tries[ear.n]; line.delay = ear.delay; now.loop.move(ear.delay); earFar() }
  // No bang fits. Then this burst has no distance, whatever SkyJar thought before.
  function nobody() {
    now.loop?.stop(); line.pull(); ++turn
    const mine = evening.shown[ear.i]
    if (mine.distance) { evening.denied.add(mine.key); showEvening(evening, { quiet: true, keep: true }); return finished(evening.shown.some(b => b.distance) ? undefined : ear.i) }
    const next = clearest(evening.shown.map(b => evening.bursts[b.at]), { skip: ear.asked, length: evening.length })
    if (next >= 0 && ear.asked.length < 2 && !evening.picked && !evening.shown.some(b => b.distance)) return startEar(next, { second: true })
    if (!evening.shown.some(b => b.distance)) evening.given = true
    showEvening(evening, { quiet: true, keep: true }); finished(evening.shown.some(b => b.distance) ? undefined : ear.i)
  }
  setTimeout(earFar)
  $('#tell').textContent = say('earHint')
  return cinema(stage(h('canvas', { id: 'loop' }), h('p', { id: 'ear-wait', className: 'over' }, say('earWait'))), [
    head(say('earHead')), h('p', { className: 'lead' }, say(ear.second ? 'earSecond' : ear.sure ? 'earSure' : evening.noisy ? 'earNoisy' : 'earText')),
    h('p', { className: 'far', id: 'ear-far', 'aria-live': 'polite' }),
    h('div', { className: 'go' }, button('main', say('earFits'), fit, { disabled: !ear.ready, id: 'fits' }), ear.tries.length > 1 ? button('second', say('earNext'), other, { disabled: !ear.ready }) : null),
    h('div', { className: 'links' }, link('earNone', nobody)),
  ])
}

// ---- the ground line, the zoom and the cold ----
async function startExact(again = false) {
  if (!again) steps.on()
  const { film, evening } = now, mine = ++turn
  hush()
  if (evening.still) return go('exact')
  go('exact')
  const b = chosen(), from = evening.from ?? 0, [p] = await film.cut(from + Math.min(evening.length - 0.1, b.time + 0.35), from + Math.min(evening.length, b.time + 0.45), 540)
  if (mine !== turn) return
  if (!p) return back()
  evening.still = p.canvas; evening.stillAt = shiftAt(evening, p.time - from)
  draw({ focus: false })
}
function drawExact() {
  const { evening } = now, { view, still } = evening
  if (!still) return cinema(stage(h('p', { className: 'over' }, say('earWait'))), [head(say('exactHead')), h('p', { className: 'lead' }, say('exactText')), h('div', { className: 'go' }, button('second', say('back'), back))])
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
  const cold = h('output', {}, say('temperature', { value: evening.celsius })), warmer = by => async () => { evening.celsius = Math.max(-40, Math.min(45, evening.celsius + by)); cold.textContent = say('temperature', { value: evening.celsius }); take(evening); show() }
  show()
  return cinema(h('div', { className: 'stage', style: `--ratio: ${still.width / still.height}` }, picture, range), [
    head(say('exactHead')), h('p', { className: 'lead' }, say('exactText')),
    h('div', { className: 'row' }, h('div', { className: 'choice', role: 'radiogroup', 'aria-label': say('exactZoom') }, [0.5, 1, 2, 3].map(z => h('label', {}, h('input', { type: 'radio', name: 'zoom', value: z, checked: z === view.zoom, onchange: () => { view.zoom = z; show() } }), h('span', {}, say('magnification', { value: z }))))), h('div', { className: 'cold', role: 'group', 'aria-label': say('exactCold') }, button('step', '−', warmer(-1), { 'aria-label': say('exactColder') }), cold, button('step', '+', warmer(1), { 'aria-label': say('exactWarmer') }))),
    live, h('div', { className: 'go' }, button('main', say('exactDone'), () => { const i = now.chosen; keepAll(); steps.back(isDone); finished(i, 'done') })),
  ])
}

// ---- the shelf: a row of windows, one jar in each ----
const backup = $('#backup'), result = $('#file-status')
$('#export').onclick = async () => {
  try {
    const file = new File([shelf.file()], 'skyjar.json', { type: 'application/json' })
    await give(file, {})
  } catch { result.textContent = say('sendFailed') }
}
$('#import').onclick = () => backup.click()
backup.onchange = async () => {
  const file = backup.files[0]
  if (!file) return
  backup.value = ''
  try {
    const added = file.size > 2_000_000 ? 'badShelf' : shelf.merge(await file.text())
    result.textContent = typeof added === 'number' ? (added ? say('shelfAdded', { n: added }) : say('allHere')) : say(added)
  } catch { result.textContent = say('badShelf') }
}
const photos = new Map(), wanted = []
let painting = 0
const looker = 'IntersectionObserver' in window ? new IntersectionObserver(list => { for (const { isIntersecting, target } of list) if (isIntersecting) { looker.unobserve(target); wanted.push(target); paintNext() } }, { rootMargin: '300px' }) : null
// The pictures are made one after the other, when the page has nothing better to do.
function paintNext() {
  if (document.hidden || painting || !wanted.length || (!Sill && !flat())) return
  painting = setTimeout(() => {
    painting = 0
    if (!wanted.length || document.hidden) return
    const el = wanted.shift(), { jar, pane } = el
    if (el.isConnected) {
      const key = JSON.stringify([jar.kind, jar.colors, jar.seed, pane % 3])
      if (!photos.has(key)) { const c = h('canvas', { width: 480, height: 600 }); try { c.getContext('2d').drawImage(Sill.photo(jar, { w: 480, h: 600, pane, moment: 0.36 + 0.1 * (jar.seed % 10) / 10 }), 0, 0) } catch { const g = c.getContext('2d'); g.fillStyle = '#141c3c'; g.fillRect(0, 0, 480, 600); drawnJar(g, 240, 540, 430, jar, 1) } photos.set(key, c) }
      el.getContext('2d').drawImage(photos.get(key), 0, 0)
    }
    if (wanted.length) paintNext(); else setTimeout(() => { if (!painting && !wanted.length) Sill?.done() }, 2500)
  }, 60)
}
document.addEventListener('visibilitychange', paintNext)
const jarName = j => j.own || nameFor(j.names, j.kind)
function drawShelf() {
  const { jars } = shelf, row = $('.panes')
  $('#export').hidden = !jars.length
  looker?.disconnect(); wanted.length = 0
  clearTimeout(painting); painting = 0
  const note = $('.undo')
  note.replaceChildren()
  for (const entry of shelf.removed) {
    const title = say(entry.reason === 'limit' ? 'shelfFull' : 'shelfGone', { name: jarName(entry.jar) })
    note.append(h('span', {}, title, ' ', button('link', say('shelfUndo'), () => {
      const ok = shelf.back(entry)
      if (!ok) return shelfError()
      const target = [...row.querySelectorAll('.look')].find(el => el.firstChild.jar.id === entry.jar.id)
      target?.focus()
    }, { 'aria-label': say('restoreJar', { name: jarName(entry.jar) }) })))
  }
  const at = row.scrollLeft
  row.replaceChildren(...jars.map((jar, i) => {
    const c = h('canvas', { width: 480, height: 600, 'aria-hidden': 'true' }); Object.assign(c, { jar, pane: i })
    looker ? looker.observe(c) : (wanted.push(c), paintNext())
    return h('div', { className: 'pane', role: 'listitem' }, h('button', { type: 'button', className: 'look', 'aria-label': say('shelfLight', { name: jarName(jar) }), onclick: () => openKept(jar) }, c),
      h('p', { className: 'title' }, jarName(jar)), h('p', { className: 'quiet' }, listOf([jar.distance ? roughly(jar.distance) : '', dateOf(jar.date)])),
      h('button', { type: 'button', className: 'link', 'aria-label': say('shelfRemove', { name: jarName(jar) }), onclick: () => removeJar(jar) }, say('shelfTake')))
  }))
  row.scrollLeft = at
}
function shelfError() {
  $('.undo').prepend(h('span', { role: 'alert' }, say('noChange')))
}
function removeJar(jar) {
  const gone = shelf.remove(jar.id)
  if (!gone) return shelfError()
  $('.undo button').focus()
}
shelf.changed = () => {
  drawShelf()
  if (now.name === 'done' && $('#shelf-status')) $('#shelf-status').textContent = shelfStatus(now.evening)
  if (now.name === 'guest' && now.jar.id !== 'link') {
    const kept = shelf.jars.some(j => j.id === now.jar.id)
    if (kept !== now.kept) { now.kept = kept; draw({ focus: false }) }
  }
}

// One jar alone on the sill: from the shelf or from a link.
function openJar(jar, name) {
  ++turn
  if (['opening', 'reading', 'tap'].includes(now.name) && now.film) shut()
  rest()
  now.giftFailed = now.changeFailed = false
  if (!sill) document.body.dataset.flat = ''
  now.jar = { ...jar, name: nameFor(jar.names, jar.kind) }; now.kept = false
  caption()
  document.body.removeAttribute('data-cinema'); if (sill) sill.bare = false
  now.name = name; furnish({ light: -0.3 }); go(name)
}
function openKept(jar) { if (now.name !== 'kept') steps.on(); openJar(jar, 'kept') }
async function openLink() {
  const { hash } = location
  if (!hash.startsWith('#j=') || (now.name === 'guest' && now.link === hash)) return
  const mine = ++turn, jar = await jarFrom(hash)
  if (mine !== turn) return
  if (!jar) return fail(new Trouble('link'))
  openJar(jar, 'guest'); now.link = hash
}
addEventListener('hashchange', openLink)

// ---- sending ----
const shares = matchMedia('(pointer: coarse)').matches && !!navigator.share
const facts = b => ({ name: b.own || b.name, far: listOf([b.own ? b.name : '', b.distance ? say('spotFar', { far: roughly(b.distance) }) : '', dateOf(b.date)]), tag: labelOf(b) })
const fileName = b => `skyjar-${b.kind}${b.distance ? '-' + Math.round(b.distance / 10) * 10 + 'm' : ''}`
async function savePicture(b) {
  try {
    const file = new File([await blobOf(await card(b, facts(b), 1080, 1350))], fileName(b) + '.jpg', { type: 'image/jpeg' })
    await give(file, {})
  } catch { status(say('sendFailed')) }
}
let filming = '' // can this browser make a clip? Asked once, before anybody needs it
canFilm().then(way => { filming = way }, () => 0)
function drawSend(b) {
  const note = h('p', { className: 'made', role: 'status' }), to = now.jar ? 'kept' : 'done'
  const act = (key, what, sign) => { const e = button('row-button', say(key), async () => { if (e.disabled) return; note.textContent = ''; e.disabled = true; try { note.textContent = await what(e) ?? '' } catch (error) { if (error.message !== 'stopped') { console.warn(error); note.textContent = say('sendFailed') } } e.disabled = false }, { 'data-message': key }, icon(sign)); return e }
  const hand = async file => { const how = await give(file, {}); return how === 'saved' ? say(file.type.startsWith('video') ? 'sendClipDone' : 'sendSaved') : '' }
  const photo = tall => async () => { await document.fonts.load('500 40px Outfit').catch(() => 0); return hand(new File([await blobOf(await card(b, facts(b), 1080, tall ? 1920 : 1350))], fileName(b) + (tall ? '-tall' : '') + '.jpg', { type: 'image/jpeg' })) }
  let ready = null
  return [
    head(say('sendHead')), h('p', { className: 'lead' }, say('sendText')),
    h('div', { className: 'rows' },
      act(shares ? 'sendShare' : 'sendLink', async () => { const url = await linkOf(b); if (shares) { try { await navigator.share({ url, title: say('guestHead') }) } catch (e) { if (e.name !== 'AbortError') throw e } return '' } await copy(url); return say('sendCopied') }, 'link'),
      act('sendCard', photo(false), 'picture'), act('sendTall', photo(true), 'tall'),
      filming && sill ? act('sendClip', async e => {
        if (ready) return hand(ready)
        const real = !now.jar && now.film?.sound && b.delay ? { samples: piece(now.film.sound, now.film.rate, b.time + b.delay - 0.03, 2.6, 0.02), rate: now.film.rate } : null, stop = now.stopClip = new AbortController()
        if (sill) sill.turns = false // all the strength for the clip
        try { ready = await clip(b, { ...facts(b), sound: real, file: fileName(b), signal: stop.signal, onstep: k => { note.textContent = say('sendClipWait', { k: Math.round(100 * k) }) } }) } finally { if (sill) { sill.turns = !CINEMA.includes(now.name); sill.go() } }
        // On a phone the share sheet opens only right after a tap: so the finished clip waits for one.
        if (shares) { e.dataset.message = 'sendClipGive'; e.lastChild.textContent = say('sendClipGive'); return say('sendClipReady') }
        return hand(ready)
      }, 'film') : null),
    note, h('div', { className: 'links' }, link('back', () => go(to))),
  ]
}
async function copy(text) {
  try { await navigator.clipboard.writeText(text) } catch { const t = h('textarea', { value: text, className: 'hide' }); document.body.append(t); t.select(); const ok = document.execCommand('copy'); t.remove(); if (!ok) throw new Error('copy') }
}

// ---- the page around the tool ----
// Links inside the page only scroll: they are no steps of the browser. The name of the app leads home.
document.addEventListener('click', e => {
  const a = e.target.closest?.('a')
  if (!a || a.hasAttribute('data-switch') || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey) return
  if (a.className === 'mark') { e.preventDefault(); if (now.name !== 'example') { steps.on(); ++turn; if (['opening', 'reading', 'tap'].includes(now.name) && now.film) shut(); rest(); showExampleJars(); go('example') } return scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }) }
  const to = a.hash && a.pathname === location.pathname && a.origin === location.origin && document.getElementById(a.hash.slice(1))
  if (!to) return
  e.preventDefault(); to.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }); ($('h1, h2', to) ?? to).focus({ preventScroll: true })
})
// Paper gets the jar that is on the sill now, as the picture that can be sent, and the words beside it.
addEventListener('beforeprint', () => { const b = chosen(); if (!b || !standing || CINEMA.includes(now.name)) return; $('#paper').replaceChildren(picture(Sill, b, facts(b))); document.body.dataset.paper = '' })
addEventListener('afterprint', () => { delete document.body.dataset.paper; $('#paper').replaceChildren() })

// ---- dropping a film anywhere ----
for (const n of ['dragover', 'drop', 'dragleave']) addEventListener(n, e => {
  if (![...(e.dataTransfer?.types ?? [])].includes('Files')) return
  e.preventDefault(); document.body.toggleAttribute('data-drop', n === 'dragover')
  if (n === 'drop' && e.dataTransfer.files[0]) openFile(e.dataTransfer.files[0])
})

// ---- the example evening, ready at once ----
const home = now.evening = now.example = { made: true, key: 'example', length: 10, view: { width: 320, height: 180, ground: null }, own: new Map(), rings: new Map(), gone: new Set(), yes: new Set(), denied: new Set(), bursts: [], shown: [] }
const example = fetched(new URL('../example.json', import.meta.url)).then(b => Object.assign(home, JSON.parse(new TextDecoder().decode(b)))).catch(() => 0)
function showExampleJars(lid = false) {
  Object.assign(now, { evening: home, jar: null, chosen: home.front ?? 0 })
  if (!home.bursts.length) return
  showEvening(home, { quiet: true })
  now.beside = home.beside.map(k => home.shown[k])
  furnish({ lid })
  choose(home.front, { swap: false, redraw: false })
}
async function start() {
  // Somebody may have been quicker than the program: the button in index.html opens films without it.
  const early = file.files[0], { hash } = location
  file.value = ''
  try { now.anew = !!sessionStorage.getItem('skyjar.film') } catch { /* then it does not know */ }
  remember(false)
  drawShelf()
  if (hash.startsWith('#j=')) openLink()
  else {
    draw({ focus: false })
    if (early) openFile(early)
    else if (hash === '#example') { history.replaceState(history.state, '', location.pathname + location.search); seeExample() }
  }
  const glass = Promise.race([prepare().catch(() => 0), new Promise(done => setTimeout(done, 5000))]).then(glaze)
  await example
  if (now.evening === home && !now.jar && !CINEMA.includes(now.name)) showExampleJars(now.name === 'example' && !calm)
  await glass
  window.ready = true
}
start()
// Change labels without replacing a live video, a ring being adjusted,
// the sound loop, an unfinished name or a clip being made for sharing.
function changeLanguage(pack) {
  const previous = words
  useLanguage(pack)
  const { evening, name, jar } = now
  const relabel = b => {
    if (b?.names) b.name = nameFor(b.names, b.kind)
    if (b?.delay != null) b.late = say('seconds', { t: decimal(b.delay) })
  }
  for (const step of steps.list) relabel(step?.jar)
  for (const b of [jar, ...now.undo ?? [], ...evening?.shown ?? []]) relabel(b)
  const b = chosen()
  if (evening?.shown?.length) {
    line.show({ bursts: evening.shown.map(spot) }, { quiet: true })
    if (line.tool) {
      line.tool.label = say('earSlider')
      line.range.setAttribute('aria-label', line.tool.label)
      line.delay = line.tool.delay
    }
  } else {
    line.data.bursts.forEach(relabel)
    line.show({})
  }
  if (b && standing && !CINEMA.includes(name)) {
    if (sill?.jars[0]?.flip) sill.jars[0].flip.tag = tagOf(b)
    sill?.tag(0, ...tagOf(b))
  }
  $('#status').textContent = result.textContent = ''
  if (name === 'ear') $('#tell').textContent = say('earHint')
  else tell(b)
  drawShelf()
  const set = (selector, key) => {
    const el = $(selector, panel)
    if (el) el.lastChild.textContent = say(key)
  }
  if (name === 'name') {
    $('h2', panel).textContent = b.own || b.name
    set('label[for=jar-name]', 'nameLabel')
    set('label[for=jar-date]', 'dateLabel')
    set('.made', 'nameHint')
    set('.main', 'nameKeep')
    set('.second', 'back')
  } else if (name === 'burst') {
    now.rewordRing()
    set('.main', 'ringKeep')
    set('.second', 'back')
    set('.over', 'tapBurstWait')
  } else if (name === 'ear') {
    set('h2', 'earHead')
    set('.lead', now.ear.second ? 'earSecond' : now.ear.sure ? 'earSure' : evening.noisy ? 'earNoisy' : 'earText')
    set('#ear-wait', 'earWait')
    set('#fits', 'earFits')
    set('.second', 'earNext')
    set('.links .link', 'earNone')
    earFar()
  } else if (name === 'reading' || name === 'opening') {
    const title = $('h2', panel)
    title.textContent = say(['hearing','measuring','opening'].find(key => previous[key] === title.textContent) || 'reading')
    $('#how-far').textContent = ''
    set('#deaf', now.film?.deaf ? now.film.deaf === 'silent' ? 'readingSilent' : 'readingStrange' : 'readingTap')
    set('#stop', 'stop')
  } else if (name === 'send') {
    set('h2', 'sendHead')
    set('.lead', 'sendText')
    set('.links .link', 'back')
    for (const btn of panel.querySelectorAll('.row-button')) {
      btn.lastChild.textContent = say(btn.dataset.message)
    }
    $('[role=status]', panel).textContent = ''
  } else draw({ focus:false })
  make()
  caption()
  return words
}

mountFrame(words, { changeLanguage, pending: () => !!reel || ['opening', 'reading', 'name'].includes(now.name) || now.changeFailed || now.giftFailed })
addEventListener('online', () => prepare().catch(() => 0))
window.skyjar = { now, line, steps, choose, openFile, tested, get sill() { return sill } }
