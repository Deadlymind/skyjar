import { Line } from './line.js'
import { inksOf, roughly } from './look.js'
import { Sill } from './sill.js'
import { capital, say, words } from './words.js'

const $ = (q, from = document) => from.querySelector(q)
const h = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) { if (v === undefined || v === null) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v) } e.append(...kids.flat().filter(x => x !== null && x !== undefined && x !== false)); return e }
const icon = name => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = `<use href="#i-${name}"/>`; return s }
for (const e of document.querySelectorAll('[data-say]')) e.textContent = say(e.dataset.say)

const panel = $('#words'), canvas = $('#sill'), file = $('#file'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches
// The same line as in main.css: narrow or tall windows have the words above the jar.
const upright = matchMedia('(max-width: 760px), (max-aspect-ratio: 118/100)')
const now = { state: 'example', evening: null, chosen: 0, sound: false }

// ---- the window and the time line ----
let sill = null
try { sill = new Sill(canvas, { still: calm }) } catch { document.body.classList.add('flat') }
const line = new Line($('#line'), { still: calm })

// How much of the window belongs to the words above the jar.
function make() {
  if (!sill) return
  const top = $('h1, h2', panel)
  sill.side = !upright.matches
  sill.free = upright.matches && top ? top.getBoundingClientRect().bottom - canvas.getBoundingClientRect().top + 14 : 84
  sill.resize()
}
new ResizeObserver(make).observe(canvas)

// ---- bursts, ready to be shown ----
export function dress(burst, i, evening) {
  const { colors, names } = inksOf(burst.colours), kind = say('kinds.' + burst.kind)
  const name = capital(names.length > 1 ? say('both', { a: say('colours.' + names[0]), b: say('colours.' + names[1]), kind }) : say('single', { a: say('colours.' + names[0]), kind }))
  const { view } = evening
  return { ...burst, key: i, colors, name, seed: Math.round(burst.time * 1000) + 1, up: 1 - burst.y / view.height, late: burst.delay == null ? null : say('seconds', { t: burst.delay.toFixed(1) }) }
}
const tagOf = b => b.distance ? [roughly(b.distance), say('away')] : []

function showEvening(evening, { quiet = false } = {}) {
  const bursts = evening.bursts.map((b, i) => dress(b, i, evening))
  now.evening = { ...evening, bursts }
  line.show({ fresh: true, length: evening.length, wave: evening.wave, bangs: evening.bangs, bursts: bursts.map(b => ({ ...b, name: say('spot', { name: b.name, t: b.time.toFixed(1), far: b.distance ? say('tellFar', { name: b.name, far: roughly(b.distance), late: b.delay.toFixed(1) }) : say('unknown') }) })) }, { quiet })
}

function choose(i, swap = true) {
  const { bursts } = now.evening, b = bursts[i]
  now.chosen = i
  line.choose(i)
  if (swap) sill?.swap(0, b, tagOf(b))
  canvas.setAttribute('aria-label', say('sill', { name: b.name }))
  tell(b)
}
line.pick = i => { choose(i); if (canvas.getBoundingClientRect().bottom < 200) canvas.scrollIntoView({ block: 'end', behavior: calm ? 'auto' : 'smooth' }) }

function tell(b) {
  const far = b.distance && roughly(b.distance), late = b.delay?.toFixed(1)
  $('#tell').textContent = [!b.distance ? say('tellNot', { name: b.name }) : say('tellFar', { name: b.name, far, late }), b.distance && b.radiusSure >= 0.7 ? say('wide', { wide: roughly(b.wide) }) : ''].filter(Boolean).join(' ')
}

// ---- the panel ----
function draw() {
  document.body.dataset.state = now.state
  const kids = []
  if (now.state === 'example') kids.push(
    h('h1', {}, say('head')), h('p', { className: 'lead' }, say('lead')),
    h('div', { className: 'go' }, h('button', { className: 'main', type: 'button', onclick: () => file.click() }, icon('film'), say('open')), h('button', { className: 'second', type: 'button' }, say('example'))),
    h('p', { className: 'made' }, say('made')))
  panel.replaceChildren(...kids)
  make()
}

// ---- start ----
async function start() {
  draw()
  const [evening] = await Promise.all([fetch(new URL('../example.json', import.meta.url)).then(r => r.json()), document.fonts.load('600 40px Outfit').catch(() => 0)])
  showEvening(evening)
  const { bursts } = now.evening, front = 2, beside = [1, 4]
  if (sill) {
    sill.show([front, ...beside].map(i => bursts[i]))
    make()
    sill.hands()
    sill.lit = slot => {}
    sill.tag(0, ...tagOf(bursts[front]))
  }
  choose(front, false)
  if (sill) {
    if (calm) for (const s of [0, 1, 2]) sill.light(s)
    else { sill.lid(0, true, true); sill.light(0, 0.25); sill.light(1, 2.2); sill.light(2, 3.3); setTimeout(() => sill.lid(0, false), 1500) }
  }
  window.ready = true
}
start()
Object.assign(window, { skyjar: { now, sill, line, choose } })
