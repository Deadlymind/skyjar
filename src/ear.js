// "Bring light and bang together." A short part of the film runs round and round, and its sound is
// moved so that a possible bang falls exactly on the light. The pictures are small canvases, the sound
// comes from Web Audio, and the pictures follow the clock of the sound: so both are really in time.
//
//   const ear = new Ear(canvas); ear.load({ pictures, light, spot, sound, rate })
//   ear.loud(); ear.move(delay)      the sound comes that much earlier; `loud` from a tap
//   ear.time()                       the moment of the film that is shown just now
//   ear.stop()

import { buffer, lag, piece, speaker } from './speaker.js'

const TURN = Math.PI * 2

export class Ear {
  constructor(canvas) { this.canvas = canvas; this.on = false; this.delay = 0; this.tick = this.tick.bind(this) }

  // `light`: the moment of the burst; `spot(time)`: [x, y, r] of the burst in parts of the picture's width.
  load({ pictures, light, spot, sound, rate }) {
    this.stop()
    Object.assign(this, { pictures, light, spot, sound, rate })
    this.from = pictures[0].time; this.long = Math.max(1, pictures.at(-1).time - this.from + 1 / 30)
    const { canvas } = pictures[0]
    this.canvas.width = canvas.width; this.canvas.height = canvas.height
    this.zero = performance.now() / 1000
    this.alive = true
    this.wake = requestAnimationFrame(this.tick)
  }
  loud() { this.on = true; speaker(); this.#play() }
  // While somebody pulls, the sound follows ten times a second.
  move(delay) {
    this.delay = delay
    if (!this.on || this.timer) { this.late = true; return }
    this.#play(); this.late = false
    this.timer = setTimeout(() => { this.timer = 0; if (this.late && this.on) this.move(this.delay) }, 95)
  }
  #play() {
    try { this.source?.stop() } catch { /* over */ }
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
  time() { return this.alive ? this.from + this.at : null }
  tick() {
    if (!this.alive) return
    this.wake = requestAnimationFrame(this.tick)
    // Until the sound runs, the pictures follow the ordinary clock.
    this.waiting = !!this.source && this.clock.state !== 'running'
    this.at = this.waiting ? (performance.now() / 1000) % this.long : this.#now()
    this.draw()
  }
  at = 0
  draw() {
    const { canvas, pictures, from, light, spot } = this, g = canvas.getContext('2d'), time = from + this.at
    let k = pictures.length - 1
    while (k > 0 && pictures[k].time > time + 0.004) k--
    g.drawImage(pictures[k].canvas, 0, 0)
    // Which burst is meant: a thin ring closes in on it before it opens, and stays faintly.
    const left = light - time, w = canvas.width, [x, y, r] = spot(time), near = Math.max(0, Math.min(1, 1 - left / 0.7))
    g.strokeStyle = `rgba(255,255,255,${left > 0 ? 0.35 + 0.55 * near : Math.max(0.22, 0.85 + left * 1.4)})`; g.lineWidth = Math.max(1.5, w / 260)
    g.beginPath(); g.arc(x * w, y * w, Math.max(4, w * (r + 0.10 * (1 - near))), 0, TURN); g.stroke()
  }
  stop() { this.alive = false; clearTimeout(this.timer); this.timer = 0; cancelAnimationFrame(this.wake); try { this.source?.stop() } catch { /* over */ } this.source = null; this.on = false; this.clock = null; this.waiting = false }
}
