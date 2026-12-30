// The time line of a film: above the bursts as small flowers, below the sound, and a thread from
// every light to its bang. The more a thread leans, the later the bang, the farther away the burst.
//
//   const line = new Line(box); line.show({ length, wave, bangs, bursts })
//   bursts: [{ time, up, kind, colors, seed, delay, name }]   up: 0 at the ground, 1 at the top of the picture

import { flower } from './flower.js'

const TURN = Math.PI * 2, out = t => 1 - (1 - t) ** 3

export class Line {
  constructor(box, { still = false } = {}) {
    this.box = box
    this.still = still
    this.canvas = document.createElement('canvas')
    this.spots = document.createElement('div')
    box.append(this.canvas, this.spots)
    this.data = { length: 10, wave: [], bangs: [], bursts: [] }
    this.chosen = -1
    this.born = new Map() // when a flower came, for its way into the picture
    this.grown = new Map() // and its thread
    new ResizeObserver(() => this.#fit()).observe(box)
    this.canvas.addEventListener('click', e => { const i = this.nearest(e); if (i >= 0) this.pick?.(i) })
    this.canvas.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') this.canvas.style.cursor = this.nearest(e) < 0 ? '' : 'pointer' })
  }

  // Shows a film, or more of it. New flowers and threads grow into the picture, unless `quiet`.
  show(data, { quiet = false } = {}) {
    Object.assign(this.data, data)
    const now = performance.now(), { bursts } = this.data
    if (data.fresh) { this.born.clear(); this.grown.clear() }
    bursts.forEach((b, i) => {
      if (!this.born.has(b.key ?? i)) this.born.set(b.key ?? i, quiet || this.still ? -1e9 : now + (data.fresh ? 90 * i : 0))
      if (b.delay != null && !this.grown.has(b.key ?? i)) this.grown.set(b.key ?? i, quiet || this.still ? -1e9 : now + 350 + 110 * i)
      if (b.delay == null) this.grown.delete(b.key ?? i)
    })
    this.#buttons()
    this.#wake()
  }

  choose(i) { this.chosen = i; this.#buttons(); this.#wake() }

  // Where a moment stands, and where a flower stands, in pixels of the box.
  x(time) { const { pad, w } = this; return pad + (w - 2 * pad) * Math.max(0, Math.min(1, time / this.data.length)) }
  spot(b) { return [this.x(b.time), this.high + 16 + (1 - Math.max(0, Math.min(1, b.up ?? 0.5))) * (this.floor - this.high - 74)] }

  nearest(e) {
    const r = this.canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top
    let best = -1, near = 34
    this.data.bursts.forEach((b, i) => { const [bx, by] = this.spot(b), d = Math.hypot(x - bx, y - by); if (d < near) { near = d; best = i } })
    return best
  }

  #fit() {
    const r = this.box.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1)
    if (r.width < 10) return
    this.w = r.width; this.h = r.height; this.k = k
    this.canvas.width = Math.round(this.w * k); this.canvas.height = Math.round(this.h * k)
    this.pad = parseFloat(getComputedStyle(this.box).getPropertyValue('--inside')) || Math.max(20, Math.min(72, this.w * 0.05))
    this.high = 12; this.floor = this.h - 62 // the middle of the sound
    this.#buttons()
    this.#draw()
  }

  #buttons() {
    if (!this.w) return
    const { bursts } = this.data
    while (this.spots.children.length > bursts.length) this.spots.lastChild.remove()
    bursts.forEach((b, i) => {
      let e = this.spots.children[i]
      if (!e) { e = document.createElement('button'); e.type = 'button'; e.addEventListener('click', () => this.pick?.(i)); this.spots.append(e) }
      const [x, y] = this.spot(b)
      e.style.left = x + 'px'; e.style.top = y + 'px'
      e.setAttribute('aria-label', b.name ?? ''); e.setAttribute('aria-pressed', String(i === this.chosen))
    })
  }

  #wake() { if (!this.wake) this.wake = requestAnimationFrame(() => { this.wake = 0; this.#draw() }) }

  #draw() {
    const { canvas, w, h, k, floor } = this
    if (!w) return
    const g = canvas.getContext('2d'), { wave, bangs, bursts, length, head } = this.data, now = performance.now()
    let moving = false
    g.setTransform(k, 0, 0, k, 0, 0)
    g.clearRect(0, 0, w, h)

    // The sound: thin upright strokes.
    const x0 = this.x(0), x1 = this.x(length), wide = x1 - x0, step = w < 600 ? 3 : 4, n = Math.floor(wide / step), tall = 26
    g.lineCap = 'round'
    if (wave.length) {
      g.strokeStyle = 'rgba(150,166,220,0.55)'; g.lineWidth = step * 0.45
      g.beginPath()
      for (let i = 0; i <= n; i++) {
        const a = Math.floor(i / (n + 1) * wave.length), b = Math.max(a + 1, Math.floor((i + 1) / (n + 1) * wave.length))
        let v = 0
        for (let j = a; j < b; j++) v = Math.max(v, wave[j])
        const y = Math.max(0.6, tall * v ** 0.7), x = x0 + i * step
        g.moveTo(x, floor - y); g.lineTo(x, floor + y)
      }
      g.stroke()
    } else {
      g.strokeStyle = 'rgba(150,166,220,0.35)'; g.lineWidth = 1
      g.beginPath(); g.moveTo(x0, floor); g.lineTo(x1, floor); g.stroke()
    }

    // Seconds.
    const gap = [1, 2, 5, 10, 20].find(s => s / length * wide > 62) ?? 30
    g.fillStyle = '#aeb9e0'; g.font = '400 15px Outfit, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'
    for (let s = 0; s <= length + 1e-6; s += gap) g.fillText(s === 0 ? '0 s' : String(s), this.x(s), h - 8)

    // Bangs that belong to nobody are short and pale.
    const owned = bursts.filter(b => b.delay != null).map(b => b.time + b.delay)
    for (const { time, like = 1 } of bangs) {
      if (like < -1.5 || owned.some(t => Math.abs(t - time) < 0.045)) continue
      g.strokeStyle = 'rgba(210,220,255,0.5)'; g.lineWidth = 1.5
      g.beginPath(); g.moveTo(this.x(time), floor - 15); g.lineTo(this.x(time), floor + 15); g.stroke()
    }

    // Threads, the chosen one last.
    const order = bursts.map((_, i) => i).sort((a, b) => (a === this.chosen) - (b === this.chosen))
    for (const i of order) {
      const b = bursts[i]
      if (b.delay == null) continue
      const t = Math.min(1, Math.max(0, (now - (this.grown.get(b.key ?? i) ?? 0)) / 620)), on = i === this.chosen
      if (t < 1) moving = true
      if (t <= 0) continue
      const [x, y] = this.spot(b), ex = this.x(b.time + b.delay), ey = floor - 30, u = out(t), mx = (x + ex) / 2 + 3, my = (y + ey) / 2 + 7
      g.save()
      g.globalAlpha = on ? 1 : 0.62
      g.strokeStyle = b.colors[0]; g.lineWidth = on ? 2.6 : 1.5
      g.beginPath(); g.moveTo(x, y)
      // A part of the curve, as far as the thread has grown.
      const ax = x + (mx - x) * u, ay = y + (my - y) * u, bx = mx + (ex - mx) * u, by = my + (ey - my) * u
      g.quadraticCurveTo(ax, ay, ax + (bx - ax) * u, ay + (by - ay) * u)
      g.stroke()
      if (u > 0.96) {
        g.globalAlpha = on ? 1 : 0.8
        g.lineWidth = on ? 3.4 : 2.4
        g.beginPath(); g.moveTo(ex, floor - 30); g.lineTo(ex, floor + 30); g.stroke()
        g.fillStyle = b.colors[0]; g.beginPath(); g.arc(ex, floor - 30, on ? 4.5 : 3, 0, TURN); g.fill()
      }
      g.restore()
    }

    // Flowers.
    const size = Math.min(Math.max(17, Math.min(33, w / 42)), Math.max(11, 0.72 * wide / Math.max(1, bursts.length))) // smaller when there are many
    for (const i of order) {
      const b = bursts[i], t = Math.min(1, Math.max(0, (now - (this.born.get(b.key ?? i) ?? 0)) / 520)), on = i === this.chosen
      if (t < 1) moving = true
      if (t <= 0) continue
      const [x, y] = this.spot(b)
      if (on) {
        g.strokeStyle = 'rgba(242,244,255,0.9)'; g.lineWidth = 1.5
        g.beginPath(); g.arc(x, y, size * 1.22, 0, TURN); g.stroke()
      }
      flower(g, x, y, size * (on ? 1.08 : 1), b, t)
    }

    // How late the bang of the chosen burst came, beside its thread.
    const c = bursts[this.chosen]
    if (c?.delay != null && c.late && now > (this.grown.get(c.key ?? this.chosen) ?? 0) + 400) {
      const [x, y] = this.spot(c), ex = this.x(c.time + c.delay), px = (x + ex) / 2, py = (y + floor - 30) / 2 + 10
      g.font = '500 17px Outfit, sans-serif'
      const right = px + 80 < w
      g.textAlign = right ? 'left' : 'right'
      g.lineWidth = 7; g.lineJoin = 'round'; g.strokeStyle = '#121a38'
      g.strokeText(c.late, px + (right ? 14 : -14), py); g.fillStyle = '#f2f4ff'; g.fillText(c.late, px + (right ? 14 : -14), py)
    }

    // While the film is read: how far it is.
    if (head != null) {
      const x = this.x(head)
      g.fillStyle = 'rgba(10,16,38,0.45)'; g.fillRect(x, 0, w - x, h - 28)
      g.strokeStyle = '#f2f4ff'; g.lineWidth = 2
      g.beginPath(); g.moveTo(x, 6); g.lineTo(x, h - 30); g.stroke()
    }
    if (moving) this.#wake()
  }
}
