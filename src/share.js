// Sending a jar: a link that holds its numbers, pictures to keep, and a short clip of the burning jar.
// Everything is made on this device; nothing is uploaded. The jars in 3D are fetched only when they are needed.

import { pack, unpack } from './link.js'
import { clean } from './shelf.js'
import { drawnJar } from './flower.js'
import { RISE, bang, loud } from './bang.js'
import { film } from './clip.js'
import { say } from './words.js'

const HOME = 'https://skyjar.deadlymind.com/'
// The day of the evening as a number, by the clock of the one who was there: 31 December stays 31 December everywhere.
const dayOf = date => { const d = new Date(date); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5 }
const noonOf = day => { const u = new Date(day * 864e5); return new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate(), 12).getTime() }

// Short names keep the link short.
export async function linkOf(b) {
  const small = { k: b.kind, c: b.colors, n: b.names, s: b.seed, t: b.delay ?? undefined, d: b.distance ?? undefined, w: b.wide ?? undefined, h: b.high ?? undefined, o: b.own || undefined, a: b.date ? dayOf(b.date) : undefined }
  const hash = '#j=' + await pack(small)
  if (typeof document !== 'undefined') {
    const { shareURL } = await import('./frame.mjs')
    return shareURL(hash)
  }
  return HOME + hash
}
export async function jarFrom(hash) {
  const text = /^#j=([\w-]{8,1600})$/.exec(hash)?.[1]
  if (!text) return null
  const m = await unpack(text, 4000)
  return m && clean({ id: 'link', kind: m.k, colors: m.c, names: m.n, seed: m.s, delay: m.t, distance: m.d, wide: m.w, high: m.h, own: m.o, date: Number.isInteger(m.a) ? noonOf(m.a) : null })
}

// A picture to send: the jar at night, its name above it.
export async function card(...all) { let Sill = null; try { if (!document.body.hasAttribute('data-flat')) ({ Sill } = await import('./sill.js')) } catch { /* a drawing then */ } return picture(Sill, ...all) }
export function picture(Sill, b, { name, far, tag }, w = 1080, h = 1350, moment = 0.42) {
  const tall = h / w > 1.5, c = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = c.getContext('2d')
  try { g.drawImage(Sill.photo(b, { w, h, high: tall ? 5.7 : 4.75, lift: tall ? 0.03 : -0.015, moment, tag, turn: 0.2 }), 0, 0) } catch { const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#0a1026'); sky.addColorStop(0.7, '#1b2547'); sky.addColorStop(0.701, '#2a2f4d'); sky.addColorStop(1, '#1f2440'); g.fillStyle = sky; g.fillRect(0, 0, w, h); drawnJar(g, w / 2, h * 0.86, h * (tall ? 0.5 : 0.6), b, 1) }
  words(g, w, h, { name, far })
  return c
}
function words(g, w, h, { name, far }) {
  const rtl = document.documentElement.dir === 'rtl'
  g.direction = rtl ? 'rtl' : 'ltr'
  const pad = w * 0.074, x = rtl ? w - pad : pad, fit = (text, size, weight, y, ink) => { let s = size; do { g.font = `${weight} ${s}px Outfit, sans-serif`; s -= 2 } while (g.measureText(text).width > w - 2 * pad && s > 26); g.fillStyle = ink; g.fillText(text, x, y, w - 2 * pad); return s }
  g.textAlign = rtl ? 'right' : 'left'; g.textBaseline = 'alphabetic'
  const y = h / w > 1.5 ? h * 0.115 : h * 0.105, s = fit(name, 92, 500, y, '#f2f4ff')
  // What it was: in one line, or in two when that would become small.
  g.font = '400 40px Outfit, sans-serif'
  const parts = far.split(', '), rows = parts.length > 1 && g.measureText(far).width > w - 2 * pad ? [parts.slice(0, -1).join(', '), parts.at(-1)] : [far], size = rows.length > 1 ? 40 : 46
  if (far) rows.forEach((row, i) => fit(row, size, 400, y + s * 0.62 + 26 + i * size * 1.3, '#d5dcf7'))
  g.font = '400 34px Outfit, sans-serif'; g.fillStyle = '#c3cbec'; g.direction = 'ltr'; g.fillText(say('cardFoot'), x, h - pad * 0.72)
}
export const blobOf = (c, type = 'image/jpeg', quality = 0.9) => new Promise((done, fail) => c.toBlob(b => b ? done(b) : fail(new Error('no picture')), type, quality))

// ---- a clip of the burning jar, with its bang ----
// `sound`: { samples, rate } of the real bang out of the film; else it is computed.
export async function clip(b, { name, far, tag, sound, onstep, signal, file }, w = 720, h = 1280) {
  const { Sill, lasts } = await import('./sill.js')
  const stage = document.createElement('canvas'), sill = new Sill(stage, { fixed: { w, h, high: 5.7, lift: 0.03 } }), light = 1.35
  try {
    await document.fonts.load('600 40px Outfit').catch(() => 0)
    sill.show([b]); sill.tag(0, ...tag); sill.clock = 0; sill.fire[0].start = light - RISE
    const seconds = Math.min(13, Math.max(light + lasts(b.kind) + 0.4, light + (b.delay ?? 0) + 2.7)), rate = 48000, room = new OfflineAudioContext(1, Math.round(seconds * rate), rate)
    const samples = sound?.samples ?? bang(rate, { kind: b.kind, away: b.distance ?? 300, seed: b.seed }), from = sound?.rate ?? rate
    const buffer = room.createBuffer(1, samples.length, from), source = room.createBufferSource(), gain = room.createGain()
    buffer.copyToChannel(samples, 0); source.buffer = buffer; gain.gain.value = sound ? 0.95 : 0.4 + 0.6 * loud(b.distance ?? 300)
    source.connect(gain).connect(room.destination); source.start(light + (b.delay ?? 0.35) - (sound ? 0.03 : 0))
    const heard = await room.startRendering()
    return await film({ w, h, seconds, bits: 0.09, sound: heard, onstep, signal, name: file, paint: (x, t) => { sill.at(t); x.drawImage(stage, 0, 0, w, h); words(x, w, h, { name, far }) } })
  } finally { sill.renderer.dispose(); sill.renderer.forceContextLoss() }
}
