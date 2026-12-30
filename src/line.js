import { format, say } from './words.js'

// The time line of a film: above the bursts as small flowers, below the sound, and a thread from
// every light to its bang. The more a thread leans, the later the bang, the farther away the burst.
//
//   const line = new Line(box); line.show({ length, wave, bangs, bursts })
//   bursts: [{ time, up, kind, colors, seed, delay, name }]   up: 0 at the ground, 1 at the top of the picture
//
// It is also a tool: line.pull({ i, delay, from, to, wave, ... }) comes near to one burst, and a person
// pulls the end of its thread along the sound until light and bang belong together.
// line.pick(i) hears which flower was chosen; while line.seek(time) is there, it hears the moment instead.

import { flower } from './flower.js'

const TURN = Math.PI * 2, out = t => 1 - (1 - t) ** 3, clamp = (v, a, b) => Math.max(a, Math.min(b, v))

export class Line {
  constructor(box, { still = false } = {}) {
    this.box = box
    this.still = still
    this.canvas = document.createElement('canvas')
    this.spots = document.createElement('div')
    // For the keyboard and for screen readers: the end of the thread as an ordinary slider.
    this.range = Object.assign(document.createElement('input'), { type: 'range', step: 0.01, hidden: true })
    box.append(this.canvas, this.spots, this.range)
    this.data = { length: 10, wave: [], bangs: [], bursts: [] }
    this.chosen = -1
    this.born = new Map() // when a flower came, for its way into the picture
    this.grown = new Map() // and its thread
    this.view = [0, 10] // the seconds that can be seen, on their way to `goal`
    this.goal = null
    new ResizeObserver(() => this.#fit()).observe(box)
    this.canvas.addEventListener('click', e => { if (this.tool) return; if (this.seek) { const [a, b] = this.view; return this.seek(clamp(a + (this.#px(e) - this.pad) / (this.w - 2 * this.pad) * (b - a), 0, this.data.length)) } const i = this.nearest(e); if (i >= 0) this.pick?.(i) })
    this.canvas.addEventListener('pointermove', e => { if (this.held) return this.#drag(e); if (e.pointerType === 'mouse') this.canvas.style.cursor = this.tool ? (Math.abs(this.#px(e) - this.x(this.#end())) < 40 ? 'grab' : 'pointer') : this.nearest(e) < 0 && !this.seek ? '' : 'pointer' })
    this.canvas.addEventListener('pointerdown', e => {
      if (!this.tool || this.tool.off) return
      const px = this.#px(e), end = this.x(this.#end())
      this.held = { grip: Math.abs(px - end) < 44 ? end - px : 0, id: e.pointerId }
      this.canvas.setPointerCapture(e.pointerId); this.canvas.style.cursor = 'grabbing'
      this.#drag(e)
    })
    for (const n of ['pointerup', 'pointercancel']) this.canvas.addEventListener(n, () => { if (!this.held) return; this.held = null; this.canvas.style.cursor = ''; this.tool?.rest?.(this.tool.delay); this.#wake() })
    this.range.addEventListener('input', () => this.#set(Number(this.range.value)))
    for (const n of ['focus', 'blur']) this.range.addEventListener(n, () => this.#wake())
  }

  // Shows a film, or more of it. New flowers and threads grow into the picture, unless `quiet`.
  show(data, { quiet = false } = {}) {
    Object.assign(this.data, data)
    const now = performance.now(), { bursts } = this.data
    if (data.fresh) { this.born.clear(); this.grown.clear(); this.tool = null; this.range.hidden = true }
    if (!this.goal || !this.tool) this.#look([0, this.data.length], data.fresh)
    bursts.forEach((b, i) => {
      if (!this.born.has(b.key ?? i)) this.born.set(b.key ?? i, quiet || this.still ? -1e9 : now + (data.fresh ? 90 * i : 0))
      if (b.delay != null && !this.grown.has(b.key ?? i)) this.grown.set(b.key ?? i, quiet || this.still ? -1e9 : now + 350 + 110 * i)
      if (b.delay == null) this.grown.delete(b.key ?? i)
    })
    this.#buttons()
    this.#wake()
  }

  choose(i) { this.chosen = i; this.#buttons(); this.#wake() }

  // One thread in the hand of the person.
  //   { i, delay, least, most, from, to }   the burst, how late the bang comes, and what can be seen
  //   { wave, bangs }                       the sound of this part, finer; and the bangs where the thread catches
  //   text(delay)                           what stands beside the thread
  //   move(delay), rest(delay)              while it is pulled, and when it is let go
  //   time()                                the moment that is shown just now
  // Without an argument the line goes back to the whole film.
  pull(tool = null) {
    this.tool = tool; this.held = null; this.canvas.style.cursor = ''
    this.range.hidden = !tool
    if (tool) {
      Object.assign(this.range, { min: tool.least, max: tool.most, value: tool.delay }); this.range.setAttribute('aria-label', tool.label ?? '')
      this.#say(); this.#look([tool.from, tool.to])
    } else this.#look([0, this.data.length])
    this.#buttons(); this.#wake()
  }
  // The thread goes to another bang, by itself.
  set delay(v) { if (this.tool) { this.tool.delay = v; this.range.value = v; this.#say(); this.#wake() } }
  off(is) { if (this.tool) { this.tool.off = is; this.range.disabled = is; this.#wake() } }

  #end() { return this.data.bursts[this.tool.i].time + this.tool.delay }
  #px(e) { return e.clientX - this.canvas.getBoundingClientRect().left }
  #drag(e) {
    const { tool } = this, light = this.data.bursts[tool.i].time, [a, b] = this.view, per = (this.w - 2 * this.pad) / (b - a), px = this.#px(e) + this.held.grip
    let time = a + (px - this.pad) / per, best = 0
    // Near a bang the thread catches at its beginning.
    const reach = 9 / per, free = time
    for (const g of tool.bangs ?? []) { const d = Math.abs(g.time - free), v = d < reach ? (g.force ?? 1) * (1 - d / reach) : 0; if (v > best) { best = v; time = g.time } }
    this.#set(time - light)
  }
  #set(delay) {
    const { tool } = this, v = clamp(delay, tool.least, tool.most)
    if (Math.abs(v - tool.delay) < 1e-4) return
    tool.delay = v; this.range.value = v
    this.#say(); this.#wake(); tool.move?.(v)
  }
  #say() { this.range.setAttribute('aria-valuetext', this.tool.text?.(this.tool.delay) ?? '') }
  #look(goal, now = false) { this.goal = goal; if (now || this.still || !this.w) this.view = [...goal]; this.#wake() }

  // Where a moment stands, and where a flower stands, in pixels of the box.
  x(time) { const { pad, w, view: [a, b] } = this; return pad + (w - 2 * pad) * (time - a) / (b - a || 1) }
  spot(b) { return [this.x(b.time), this.high + 16 + (1 - clamp(b.up ?? 0.5, 0, 1)) * (this.floor - this.high - 74)] }

  nearest(e) {
    const r = this.canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top
    let best = -1, near = 34
    this.data.bursts.forEach((b, i) => { const [bx, by] = this.spot(b), d = Math.hypot(x - bx, y - by); if (d < near) { near = d; best = i } })
    return best
  }

  #fit() {
    const r = this.box.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1)
    if (r.width < 10) return
    const first = !this.w
    this.w = r.width; this.h = r.height; this.k = k
    if (first && this.goal) this.view = [...this.goal]
    this.canvas.width = Math.round(this.w * k); this.canvas.height = Math.round(this.h * k)
    this.pad = clamp(this.w * 0.05, 20, 72)
    this.high = 12; this.floor = this.h - 62 // the middle of the sound
    this.#buttons()
    this.#draw()
  }

  #buttons() {
    if (!this.w) return
    const { bursts } = this.data, inside = t => t >= this.goal[0] - 1e-6 && t <= this.goal[1] + 1e-6
    while (this.spots.children.length > bursts.length) this.spots.lastChild.remove()
    const [a, b] = this.goal ?? this.view, x = t => this.pad + (this.w - 2 * this.pad) * (t - a) / (b - a || 1)
    bursts.forEach((b, i) => {
      let e = this.spots.children[i]
      if (!e) { e = document.createElement('button'); e.type = 'button'; e.addEventListener('click', () => this.pick?.(i)); this.spots.append(e) }
      e.hidden = !!this.tool || !inside(b.time)
      e.style.left = x(b.time) + 'px'; e.style.top = this.spot(b)[1] + 'px'
      e.setAttribute('aria-label', b.name ?? ''); e.setAttribute('aria-pressed', String(i === this.chosen))
    })
  }

  #wake() { if (!this.wake) this.wake = requestAnimationFrame(() => { this.wake = 0; this.#draw() }) }

  #draw() {
    const { canvas, w, h, k, floor, tool } = this
    if (!w || !canvas.isConnected) return
    const g = canvas.getContext('2d'), { bangs, bursts, length, head } = this.data, now = performance.now()
    let moving = false
    // The way to the part that shall be seen.
    if (this.goal) {
      const far = Math.max(Math.abs(this.goal[0] - this.view[0]), Math.abs(this.goal[1] - this.view[1]))
      if (far > 0.004 * (this.goal[1] - this.goal[0])) { this.view = this.view.map((v, i) => v + (this.goal[i] - v) * 0.16); moving = true } else this.view = [...this.goal]
    }
    const [a, b] = this.view, x0 = this.pad, x1 = w - this.pad, wide = x1 - x0
    g.setTransform(k, 0, 0, k, 0, 0)
    g.clearRect(0, 0, w, h)

    // The sound: thin upright strokes. Near to a burst from finer numbers.
    const near = tool?.wave && this.view[1] - this.view[0] < 1.6 * (tool.to - tool.from) ? tool : null
    const wave = near ? near.wave : this.data.wave, from = near ? near.from : 0, to = near ? near.to : length
    const step = w < 600 ? 3 : 4, n = Math.floor(wide / step), tall = near ? 34 : 26
    g.lineCap = 'round'
    if (wave.length) {
      g.strokeStyle = 'rgba(150,166,220,0.55)'; g.lineWidth = step * 0.45
      g.beginPath()
      for (let i = 0; i <= n; i++) {
        const t0 = a + (b - a) * i / (n + 1), t1 = a + (b - a) * (i + 1) / (n + 1), p = Math.floor((t0 - from) / (to - from) * wave.length), q = Math.max(p + 1, Math.floor((t1 - from) / (to - from) * wave.length))
        if (q <= 0 || p >= wave.length) continue
        let v = 0
        for (let j = Math.max(0, p); j < q && j < wave.length; j++) v = Math.max(v, wave[j])
        const y = Math.max(0.6, tall * v ** 0.7), x = x0 + i * step
        g.moveTo(x, floor - y); g.lineTo(x, floor + y)
      }
      g.stroke()
    } else {
      g.strokeStyle = 'rgba(150,166,220,0.35)'; g.lineWidth = 1
      g.beginPath(); g.moveTo(x0, floor); g.lineTo(x1, floor); g.stroke()
    }

    // Seconds, from the beginning of the film.
    const gap = [1, 2, 5, 10, 20].find(s => s / (b - a) * wide > 62) ?? 30
    g.fillStyle = '#aeb9e0'; g.font = '400 15px Outfit, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'
    for (let s = Math.ceil(a / gap - 1e-6) * gap; s <= Math.min(b, length) + 1e-6; s += gap) g.fillText(s === 0 ? say('seconds', { t: s }) : format(Math.round(s)), this.x(s), h - 8)

    const inside = x => x > x0 - 30 && x < x1 + 30
    // Bangs that belong to nobody are short and pale.
    const owned = tool ? [] : bursts.filter(b => b.delay != null).map(b => b.time + b.delay)
    for (const { time, like = 1 } of bangs) {
      const x = this.x(time)
      if (like < -1.5 || !inside(x) || owned.some(t => Math.abs(t - time) < 0.045)) continue
      g.strokeStyle = 'rgba(210,220,255,0.5)'; g.lineWidth = 1.5
      g.beginPath(); g.moveTo(x, floor - 15); g.lineTo(x, floor + 15); g.stroke()
    }

    // The moment that is shown and heard just now: it runs beside the thread.
    if (tool?.time) {
      const t = tool.time()
      if (t != null) {
        moving = true
        g.save(); g.strokeStyle = 'rgba(242,244,255,0.55)'; g.lineWidth = 1.5
        const x = this.x(t), e = this.x(t + tool.delay)
        g.beginPath(); g.moveTo(x, 6); g.lineTo(x, 26); g.lineTo(e, floor - 30); g.lineTo(e, floor + 30); g.stroke(); g.restore()
      }
    }

    // Threads, the chosen one last.
    const order = bursts.map((_, i) => i).sort((a, b) => (a === this.chosen) - (b === this.chosen))
    for (const i of order) {
      const b = bursts[i], mine = tool?.i === i, delay = mine ? tool.delay : b.delay
      if (delay == null || (tool && !mine)) continue
      const t = mine ? 1 : clamp((now - (this.grown.get(b.key ?? i) ?? 0)) / 620, 0, 1), on = i === this.chosen
      if (t < 1) moving = true
      if (t <= 0) continue
      const [x, y] = this.spot(b), ex = this.x(b.time + delay), ey = floor - 30, u = out(t), mx = (x + ex) / 2 + 3, my = (y + ey) / 2 + 7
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
        if (!mine) { g.fillStyle = b.colors[0]; g.beginPath(); g.arc(ex, floor - 30, on ? 4.5 : 3, 0, TURN); g.fill() }
      }
      g.restore()
    }

    // Flowers.
    const size = Math.min(clamp(w / 42, 17, 33), Math.max(11, 0.72 * wide / Math.max(1, tool ? 5 : bursts.length))) // smaller when there are many
    for (const i of order) {
      const b = bursts[i], t = clamp((now - (this.born.get(b.key ?? i) ?? 0)) / 520, 0, 1), on = i === this.chosen
      if (t < 1) moving = true
      const [x, y] = this.spot(b)
      if (t <= 0 || !inside(x)) continue
      g.save()
      if (tool && tool.i !== i) g.globalAlpha = 0.35
      if (on) {
        g.strokeStyle = 'rgba(242,244,255,0.9)'; g.lineWidth = 1.5
        g.beginPath(); g.arc(x, y, size * 1.22, 0, TURN); g.stroke()
      }
      if (b.maybe) g.globalAlpha *= 0.4 // only a guess
      flower(g, x, y, size * (on ? 1.08 : 1), b, t)
      g.restore()
    }

    // How late the bang of the chosen burst came, beside its thread.
    const c = bursts[tool ? tool.i : this.chosen], late = tool ? tool.text?.(tool.delay) : c?.late
    if (c && late && (tool || (c.delay != null && now > (this.grown.get(c.key ?? this.chosen) ?? 0) + 400))) {
      const [x, y] = this.spot(c), ex = this.x(c.time + (tool ? tool.delay : c.delay)), px = (x + ex) / 2, py = (y + floor - 30) / 2 + 10
      g.font = `500 ${tool ? 20 : 17}px Outfit, sans-serif`
      const long = g.measureText(late).width, right = px < w / 2
      const room = Math.max(20, (right ? w - px : px) - 22)
      if (long > room) g.font = '500 ' + Math.max(12, Math.floor((tool ? 20 : 17) * room / long)) + 'px Outfit, sans-serif'
      g.textAlign = right ? 'left' : 'right'
      g.lineWidth = 7; g.lineJoin = 'round'; g.strokeStyle = this.back ?? '#121a38'
      g.strokeText(late, px + (right ? 14 : -14), py, room); g.fillStyle = '#f2f4ff'; g.fillText(late, px + (right ? 14 : -14), py, room)
    }

    // The knob at the end of the thread.
    if (tool && c) {
      const x = this.x(c.time + tool.delay), y = floor, big = this.held ? 17 : 15
      g.save()
      if (tool.off) g.globalAlpha = 0.5
      if (this.range.matches(':focus-visible')) { g.strokeStyle = '#ffc96b'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, big + 6, 0, TURN); g.stroke() }
      g.fillStyle = '#fff'; g.shadowColor = 'rgba(4,8,24,0.7)'; g.shadowBlur = 10; g.shadowOffsetY = 2
      g.beginPath(); g.arc(x, y, big, 0, TURN); g.fill()
      g.shadowColor = 'transparent'; g.strokeStyle = '#0a1026'; g.lineWidth = 2; g.lineCap = g.lineJoin = 'round'
      for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x + s * 4, y - 4.5); g.lineTo(x + s * 8.5, y); g.lineTo(x + s * 4, y + 4.5); g.stroke() }
      g.restore()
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
