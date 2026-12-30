// Small drawings of a burst on a canvas: for the time line, and in place of the glass jar where a
// browser cannot show 3D. The same numbers as everywhere: kind and colours.

const TURN = Math.PI * 2
function random(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }

// `open` runs from 0 (just lit) to 1 (in full bloom).
export function flower(g, x, y, r, { kind = 'round', colors = ['#ffd27a'], seed = 1 }, open = 1) {
  const roll = random(seed * 7 + 3), one = colors[0], two = colors[1] ?? one, big = r * (1 - (1 - open) ** 3)
  g.save()
  g.translate(x, y)
  g.globalCompositeOperation = 'lighter'
  g.lineCap = 'round'
  const glow = g.createRadialGradient(0, 0, 0, 0, 0, Math.max(1, big * 1.25))
  glow.addColorStop(0, one + '66'); glow.addColorStop(0.5, one + '22'); glow.addColorStop(1, one + '00')
  g.fillStyle = glow
  g.beginPath(); g.arc(0, 0, big * 1.25, 0, TURN); g.fill()
  const dot = (px, py, size, ink) => { g.fillStyle = ink; g.beginPath(); g.arc(px, py, size, 0, TURN); g.fill() }
  const thick = Math.max(1, r / 17)

  if (kind === 'ring') {
    const n = r > 16 ? 26 : 18, lean = -0.42, flat = 0.6
    for (let i = 0; i < n; i++) {
      const a = i / n * TURN, px = Math.cos(a) * big, py = Math.sin(a) * big * flat
      dot(px * Math.cos(lean) - py * Math.sin(lean), px * Math.sin(lean) + py * Math.cos(lean), thick * 1.25, i % 2 ? one : two)
    }
  } else if (kind === 'willow' || kind === 'palm') {
    // Trails that bend down.
    const n = kind === 'palm' ? 9 : 17
    g.lineWidth = kind === 'palm' ? thick * 1.9 : thick * 1.05
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + ((i + 0.5) / n - 0.5) * (kind === 'palm' ? 4.5 : 4.9), far = big * (0.86 + 0.16 * roll()), fall = big * (kind === 'palm' ? 0.34 : 0.52)
      const ex = Math.cos(a) * far, ey = Math.sin(a) * far * 0.86 + fall * 0.62
      const ink = g.createLinearGradient(0, 0, ex, ey)
      ink.addColorStop(0, one + '30'); ink.addColorStop(1, i % 3 ? one : two)
      g.strokeStyle = ink
      g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(ex * 0.72, ey - fall, ex, ey); g.stroke()
    }
  } else {
    const rings = kind === 'crackling' ? [[1, 15], [0.66, 10], [0.3, 5]] : [[1, 17], [0.56, 10]]
    for (const [part, n] of rings) for (let i = 0; i < n; i++) {
      const a = (i + (part < 1 ? 0.5 : 0) + 0.25 * roll()) / n * TURN, far = big * part * (kind === 'crackling' ? 0.82 + 0.3 * roll() : 0.95 + 0.08 * roll()), px = Math.cos(a) * far, py = Math.sin(a) * far, ink = part < 1 ? two : one
      if (kind === 'round') {
        const from = 0.6
        const tail = g.createLinearGradient(px * from, py * from, px, py)
        tail.addColorStop(0, ink + '00'); tail.addColorStop(1, ink)
        g.strokeStyle = tail; g.lineWidth = thick * 1.15
        g.beginPath(); g.moveTo(px * from, py * from); g.lineTo(px, py); g.stroke()
        dot(px, py, thick * 0.9, ink)
      } else {
        // Crackling stars: little crosses.
        const s = thick * (1 + 1.5 * roll())
        g.strokeStyle = roll() < 0.35 ? '#fff6dc' : ink; g.lineWidth = Math.max(0.9, thick * 0.6)
        g.beginPath(); g.moveTo(px - s, py); g.lineTo(px + s, py); g.moveTo(px, py - s); g.lineTo(px, py + s); g.stroke()
      }
    }
  }
  g.restore()
}

// The jar as a plain drawing, with the flower in it.
export function drawnJar(g, x, foot, high, burst, open = 1) {
  const w = high * 0.8, neck = w * 0.8, top = foot - high, r = w * 0.13
  g.save()
  const light = g.createRadialGradient(x, foot, 0, x, foot, w * 1.1)
  light.addColorStop(0, burst.colors[0] + '55'); light.addColorStop(1, burst.colors[0] + '00')
  g.save(); g.translate(0, foot * 0.78); g.scale(1, 0.22); g.fillStyle = light; g.beginPath(); g.arc(x, foot, w * 1.1, 0, TURN); g.fill(); g.restore()
  g.beginPath()
  g.moveTo(x - neck / 2, top + high * 0.12)
  g.bezierCurveTo(x - neck / 2, top + high * 0.17, x - w / 2, top + high * 0.15, x - w / 2, top + high * 0.26)
  g.lineTo(x - w / 2, foot - r); g.quadraticCurveTo(x - w / 2, foot, x - w / 2 + r, foot); g.lineTo(x + w / 2 - r, foot); g.quadraticCurveTo(x + w / 2, foot, x + w / 2, foot - r)
  g.lineTo(x + w / 2, top + high * 0.26); g.bezierCurveTo(x + w / 2, top + high * 0.15, x + neck / 2, top + high * 0.17, x + neck / 2, top + high * 0.12)
  g.closePath()
  g.fillStyle = 'rgba(150,175,240,0.09)'; g.fill()
  g.strokeStyle = 'rgba(190,208,255,0.75)'; g.lineWidth = Math.max(1.5, high / 150); g.stroke()
  g.fillStyle = 'rgba(200,215,255,0.13)'; g.fillRect(x - w * 0.33, top + high * 0.27, w * 0.09, high * 0.6)
  if (burst) flower(g, x, top + high * 0.58, w * 0.4, burst, open)
  const lid = g.createLinearGradient(x - neck / 2, 0, x + neck / 2, 0)
  lid.addColorStop(0, '#6b4a22'); lid.addColorStop(0.35, '#b98d4c'); lid.addColorStop(0.7, '#8a6230'); lid.addColorStop(1, '#5a3d1c')
  g.fillStyle = lid; g.beginPath(); g.roundRect?.(x - neck * 0.54, top, neck * 1.08, high * 0.12, high * 0.02); g.fill()
  g.restore()
}

// The whole window as a drawing, for a device without 3D: the night, the sill, the jar and its paper label.
//   x: the middle of the jar, top: how much of the picture belongs to words, tag: up to three lines
export function drawnWindow(g, w, h, { x, top, burst, tag = [], open = 1, panorama = false }) {
  const back = h * 0.74, front = h * 0.93, foot = h * 0.86, high = Math.max(80, Math.min(foot - top, w * 0.92, h * 0.7)), wood = '#1b2547'
  const down = (y0, y1, ...inks) => { const l = g.createLinearGradient(0, y0, 0, y1); inks.forEach((ink, i) => l.addColorStop(i / (inks.length - 1), ink)); return l }
  if (!panorama) {
  g.fillStyle = down(0, back, '#070b1d', '#0d1534', '#1c2350', '#33294f'); g.fillRect(0, 0, w, back)
  const roll = random(11)
  for (let i = 0; i < w / 14; i++) { g.fillStyle = `rgba(${['255,190,110', '255,214,160', '170,205,255', '255,235,205'][Math.floor(roll() * 4)]},${0.10 + 0.22 * roll()})`; g.beginPath(); g.arc(roll() * w, back - h * (0.02 + 0.11 * roll() ** 2), h * (0.004 + 0.010 * roll()), 0, TURN); g.fill() }
  g.fillStyle = wood; g.fillRect(0, h * 0.3, w, h * 0.022); g.fillRect(x + high * 0.62, 0, h * 0.032, back)
  }
  g.fillStyle = down(back, front, '#262d52', '#343b63'); g.fillRect(0, back, w, front - back)
  g.fillStyle = down(front, h, '#2a2f4d', '#1a1f3a'); g.fillRect(0, front, w, h - front)
  g.fillStyle = 'rgba(4,8,24,0.38)'; g.beginPath(); g.ellipse(x, foot, high * 0.46, high * 0.06, 0, 0, TURN); g.fill()
  if (!burst) return
  drawnJar(g, x, foot, high, burst, open)
  if (!tag[0]) return
  // The label hangs at the neck, a little crooked.
  const wide = high * 0.44, tall = wide * 0.62
  g.save(); g.translate(x + high * 0.13, foot - high * 0.66); g.rotate(-0.05)
  g.strokeStyle = '#b9a98f'; g.lineWidth = Math.max(1, high / 220); g.beginPath(); g.moveTo(wide * 0.1, 0); g.quadraticCurveTo(-wide * 0.06, -tall * 0.5, -wide * 0.12, -tall * 0.62); g.stroke()
  g.shadowColor = 'rgba(4,8,24,0.5)'; g.shadowBlur = high / 30; g.shadowOffsetY = high / 90
  g.fillStyle = '#e6e0d2'; g.beginPath(); g.moveTo(wide * 0.1, -tall / 2); g.lineTo(wide, -tall / 2); g.lineTo(wide, tall / 2); g.lineTo(wide * 0.1, tall / 2); g.lineTo(0, tall * 0.28); g.lineTo(0, -tall * 0.28); g.closePath(); g.fill()
  g.shadowColor = 'transparent'; g.fillStyle = '#0d1534'; g.beginPath(); g.arc(wide * 0.09, 0, tall * 0.045, 0, TURN); g.fill()
  const rows = tag.slice(0, 3), fit = (text, size, weight) => { do { g.font = `${weight} ${size}px Outfit, sans-serif`; size -= 1 } while (size > 7 && g.measureText(text).width > wide * 0.74); return size }
  g.fillStyle = '#1a2145'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'
  rows.forEach((text, i) => { fit(text, tall * (i ? 0.16 : 0.31), i ? 400 : 600); g.fillText(text, wide * 0.18, i ? tall * (rows.length > 2 ? 0.1 + 0.24 * (i - 1) : 0.26) : tall * (rows.length > 2 ? -0.13 : rows.length > 1 ? 0 : 0.1), wide * 0.75) })
  g.restore()
}
