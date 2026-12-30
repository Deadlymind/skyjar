// "Bring light and bang together." A short part of the film runs round and round, and its sound is
// moved so that a possible bang falls exactly on the light. The pictures are small canvases, the sound
// comes from Web Audio, and the pictures follow the clock of the sound: so both are really in time.
//
//   const ear = new Ear(canvas, strip); ear.load({ pictures, light, spot, sound, rate, bursts, bangs })
//   ear.move(delay)      the sound comes that much earlier; heard after ear.loud() from a tap
//   ear.stop()

import { flower } from './flower.js'
import { buffer, lag, piece, speaker } from './speaker.js'

const TURN = Math.PI * 2

export class Ear {
  constructor(canvas, strip, { still = false } = {}) { this.canvas = canvas; this.strip = strip; this.still = still; this.on = false; this.delay = 0; this.shown = 0; this.tick = this.tick.bind(this) }

  // `light`: the moment of the burst; `spot`: [x, y, r] of the burst as parts of the picture's width.
  load({ pictures, light, spot, sound, rate, bursts, bangs }) {
    this.stop()
    Object.assign(this, { pictures, light, spot, sound, rate, bursts, bangs })
    this.from = pictures[0].time; this.long = Math.max(1, pictures.at(-1).time - this.from + 1 / 30)
    const { canvas } = pictures[0]
    this.canvas.width = canvas.width; this.canvas.height = canvas.height
    this.zero = performance.now() / 1000
    this.alive = true
    this.wake = requestAnimationFrame(this.tick)
  }
  // From a tap.
  loud() { this.on = true; speaker(); this.#play() }
  move(delay) { this.delay = delay; if (this.on) this.#play() }
  #play() {
    this.source?.stop(); this.source = null
    const ctx = speaker(), s = ctx.createBufferSource()
    s.buffer = buffer(piece(this.sound, this.rate, this.from + this.delay, this.long, 0.02), this.rate); s.loop = true
    s.connect(ctx.destination)
    // The film goes on where it is, only the sound changes: nobody has to wait for the light again.
    const at = this.#now(), start = ctx.currentTime + 0.03
    s.start(start, (at + 0.03) % this.long)
    this.source = s; this.clock = ctx; this.zero = start - (at + 0.03)
  }
  #now() { // seconds since the start of the loop, as the ear hears it
    const t = (this.clock && this.source && this.clock.state === 'running' ? this.clock.currentTime - lag() : performance.now() / 1000) - this.zero
    return ((t % this.long) + this.long) % this.long
  }
  tick() {
    if (!this.alive) return
    this.wake = requestAnimationFrame(this.tick)
    // Until the sound runs, the pictures follow the ordinary clock.
    if (this.source && this.clock.state !== 'running' && !this.waiting) { this.waiting = true }
    if (this.waiting && this.clock?.state === 'running') this.waiting = false
    this.draw(this.waiting ? (performance.now() / 1000) % this.long : this.#now())
  }
  draw(at) {
    const { canvas, pictures, from, light, spot } = this, g = canvas.getContext('2d'), time = from + at
    let k = pictures.length - 1
    while (k > 0 && pictures[k].time > time + 0.004) k--
    g.drawImage(pictures[k].canvas, 0, 0)
    // Which burst is meant: a thin ring closes in on it before it opens, and stays faintly.
    const left = light - time, w = canvas.width
    if (spot) {
      const near = Math.max(0, Math.min(1, 1 - left / 0.7)), r = w * (spot[2] + 0.10 * (1 - near))
      g.strokeStyle = `rgba(255,255,255,${left > 0 ? 0.35 + 0.55 * near : Math.max(0.16, 0.8 + left * 1.6)})`; g.lineWidth = Math.max(1.5, w / 260)
      g.beginPath(); g.arc(spot[0] * w, spot[1] * w, Math.max(4, r), 0, TURN); g.stroke()
    }
    this.#strip(at)
  }
  // Lights above, bangs below: do they stand under each other?
  #strip(at) {
    const el = this.strip, b = el.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1)
    if (b.width < 20) return
    if (el.width !== Math.round(b.width * k) || el.height !== Math.round(b.height * k)) { el.width = Math.round(b.width * k); el.height = Math.round(b.height * k) }
    const g = el.getContext('2d'), w = b.width, h = b.height, x = t => 14 + (w - 28) * (t - this.from) / this.long, low = h - 18
    this.shown = this.still ? this.delay : this.shown + (this.delay - this.shown) * 0.22
    g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, h)
    g.strokeStyle = 'rgba(150,166,220,0.4)'; g.lineWidth = 1; g.beginPath(); g.moveTo(14, low); g.lineTo(w - 14, low); g.stroke()
    for (const { time, force, like } of this.bangs) {
      const px = x(time - this.shown)
      if (like < -1.5 || px < 14 || px > w - 14) continue
      const high = 5 + 9 * Math.min(1, force / 50), mine = Math.abs(time - this.shown - this.light) < 0.05
      g.strokeStyle = mine ? '#fff' : 'rgba(200,212,255,0.75)'; g.lineWidth = mine ? 3 : 2; g.lineCap = 'round'
      g.beginPath(); g.moveTo(px, low - high); g.lineTo(px, low + high); g.stroke()
    }
    for (const f of this.bursts) {
      const px = x(f.time)
      if (px < 0 || px > w) continue
      const mine = Math.abs(f.time - this.light) < 0.02
      g.strokeStyle = mine ? 'rgba(255,255,255,0.55)' : 'rgba(200,212,255,0.25)'; g.lineWidth = 1; g.setLineDash([3, 4]); g.beginPath(); g.moveTo(px, 30); g.lineTo(px, h - 2); g.stroke(); g.setLineDash([])
      flower(g, px, 16, mine ? 15 : 11, f)
    }
    g.fillStyle = '#ffc96b'; g.fillRect(x(this.from + at) - 1, 0, 2, h)
  }
  stop() { this.alive = false; cancelAnimationFrame(this.wake); try { this.source?.stop() } catch { /* over */ } this.source = null; this.on = false; this.clock = null; this.waiting = false }
}
