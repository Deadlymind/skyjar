// A ring over the film: it shows which burst is meant, and a person can move it and pull it wider.
//
//   const ring = new Ring(stage)              stage: the element around the film
//   ring.set({ x, y, r })                     in parts of the film's width; ring.set(null) takes it away
//   ring.hold({ change, place })              from now on fingers, mouse and keys can use it:
//                                             change({ x, y, r }) while it is pulled, place({ x, y }) for a tap beside it
//   ring.label, ring.name                     what a screen reader says to the ring, and to the picture under it

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

export class Ring {
  constructor(stage) {
    this.stage = stage
    this.el = document.createElement('div'); this.el.className = 'ring'; this.el.hidden = true
    stage.append(this.el)
    this.now = null
  }
  set(ring, soft = false) {
    this.now = ring
    this.el.hidden = !ring
    this.el.classList.toggle('soft', soft)
    if (!ring) return
    const { x, y, r } = ring, { style } = this.el
    style.width = `${200 * r}%`; style.left = `${100 * (x - r)}%`; style.top = `calc(${100 * (y - r)} * var(--unit))`
  }
  hold({ change, place }) {
    const { stage, el } = this, wide = () => stage.getBoundingClientRect(), at = e => { const b = wide(); return { x: (e.clientX - b.left) / b.width, y: (e.clientY - b.top) / b.width, px: b.width } }
    stage.classList.add('tap'); el.classList.add('held'); el.tabIndex = 0; el.setAttribute('role', 'group'); el.setAttribute('aria-label', this.label ?? '')
    let how = null
    // Without a finger or a mouse: Enter puts the ring into the middle.
    stage.tabIndex = 0; stage.setAttribute('role', 'button'); stage.setAttribute('aria-label', this.name ?? '')
    stage.addEventListener('keydown', e => { if (e.target !== stage || (e.key !== 'Enter' && e.key !== ' ')) return; e.preventDefault(); const b = wide(); place({ x: 0.5, y: 0.5 * b.height / b.width }); el.focus({ preventScroll: true }) })
    stage.addEventListener('pointerdown', e => {
      if (e.button > 0) return
      const p = at(e), { now } = this
      e.preventDefault()
      if (now) {
        const d = Math.hypot(p.x - now.x, p.y - now.y), edge = 26 / p.px
        if (d < now.r + edge) {
          // Near the edge the ring gets wider or smaller, further in it moves. A small ring moves from its middle.
          how = d > Math.max(now.r * 0.62, now.r - edge) || (now.r < edge && d > now.r * 0.8) ? { pull: now.r - d } : { dx: now.x - p.x, dy: now.y - p.y }
          stage.setPointerCapture(e.pointerId); el.classList.remove('soft'); return
        }
      }
      place(p)
    })
    stage.addEventListener('pointermove', e => {
      if (!how) return
      const p = at(e), { now } = this
      if (!now) return
      this.set('pull' in how ? { ...now, r: clamp(Math.hypot(p.x - now.x, p.y - now.y) + how.pull, 0.012, 0.6) } : { ...now, x: clamp(p.x + how.dx, 0, 1), y: clamp(p.y + how.dy, 0, wide().height / p.px) })
      change(this.now)
    })
    for (const n of ['pointerup', 'pointercancel']) stage.addEventListener(n, () => { how = null })
    el.addEventListener('keydown', e => {
      const step = { ArrowLeft: ['x', -0.01], ArrowRight: ['x', 0.01], ArrowUp: ['y', -0.01], ArrowDown: ['y', 0.01], '+': ['r', 0.008], '-': ['r', -0.008] }[e.key], { now } = this
      if (!step || !now) return
      e.preventDefault()
      const [k, d] = e.shiftKey && step[0] !== 'r' ? ['r', step[1] > 0 ? 0.008 : -0.008] : step
      this.set({ ...now, [k]: clamp(now[k] + d, k === 'r' ? 0.012 : 0, k === 'r' ? 0.6 : 1) }); change(this.now)
    })
  }
}
