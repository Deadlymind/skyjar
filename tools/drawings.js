import { format, say } from '../src/words.js'
// The small drawings of "How to film tonight": thin lines on a night sky, one for each sentence in words.js.
const night = (inner) => `<svg viewBox="0 0 168 112" aria-hidden="true"><rect width="168" height="112" rx="12" fill="#0a1026"/><g fill="none" stroke="#c9d3f7" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${inner}</g></svg>`
const burst = (x, y, r, ink, n = 12) => { let d = ''; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); d += `M${(x + c * r * 0.45).toFixed(1)} ${(y + s * r * 0.45).toFixed(1)}L${(x + c * r).toFixed(1)} ${(y + s * r).toFixed(1)}` } return `<path stroke="${ink}" d="${d}"/>` }
const roofs = (y, x0, x1, inside = '') => `<path ${inside} d="M${x0} ${y}h${(x1 - x0) * 0.16}l${(x1 - x0) * 0.09}-9 ${(x1 - x0) * 0.09} 9h${(x1 - x0) * 0.1}v-6h${(x1 - x0) * 0.12}v6h${(x1 - x0) * 0.08}l${(x1 - x0) * 0.1}-11 ${(x1 - x0) * 0.1} 11H${x1}"/>`
const GOLD = '#ffc96b', RED = '#ff7a6b', AQUA = '#5fe3d0', DIM = '#5b6796'

export const drawings = [
  // Leaning against a rucksack on a wall.
  night(`<path d="M14 92h140" stroke="${DIM}"/><path d="M88 92V58c0-11 7-18 19-18s19 7 19 18v34"/><path d="M99 40v-5a8 8 0 0 1 16 0v5M95 66h24v15H95z"/><path d="m45.500 88.500 31-37 5.500 4.600-31 37z"/><path d="M50 40 28 22M40 47 20 40" stroke="${DIM}" stroke-dasharray="1 6"/>${burst(22, 24, 11, GOLD, 10)}`),
  // Sideways, roofs at the bottom edge of the picture.
  night(`<rect x="20" y="20" width="128" height="72" rx="9"/><circle cx="140" cy="56" r="2.600"/>${roofs(82, 27, 130, `stroke="${GOLD}"`)}${burst(80, 46, 17, AQUA, 14)}`),
  // No zoom.
  night(`<rect x="20" y="16" width="128" height="58" rx="9" stroke="${DIM}"/>${burst(84, 44, 12, RED, 12)}<g stroke="none" font-family="Outfit, sans-serif" font-size="14" text-anchor="middle"><circle cx="84" cy="93" r="14" fill="#ffc96b"/><text x="84" y="98" fill="#0a1026" font-weight="500" data-zoom="1">${say('magnification', { value: 1 })}</text><text x="50" y="98" fill="#8b97c6">${format(0.5)}</text><text x="118" y="98" fill="#8b97c6">${format(2)}</text></g>`),
  // The bang must be heard, the loudspeaker stands far away.
  night(`${burst(40, 34, 15, GOLD, 12)}<path d="M62 44a30 30 0 0 1-2 17M73 40a42 42 0 0 1-4 29M84 36a54 54 0 0 1-6 41"/><rect x="100" y="62" width="17" height="32" rx="4"/><path d="M106.500 89h4"/><g stroke="${DIM}"><rect x="130" y="22" width="20" height="30" rx="3"/><circle cx="140" cy="41" r="5.500"/><circle cx="140" cy="29" r="1.800"/><path d="m126 18 28 38" stroke="${RED}"/></g>`),
  // One show, not two.
  night(`${burst(52, 38, 15, AQUA, 12)}${burst(70, 60, 9, GOLD, 10)}<g opacity="0.45">${burst(134, 40, 12, RED, 10)}</g><rect x="22" y="14" width="78" height="66" rx="8"/><path d="M14 97h140" stroke="${DIM}"/><path d="M118 80h30" stroke="${DIM}" stroke-dasharray="1 6"/>`),
  // Before the first rocket, some seconds after the last one.
  night(`<path d="M20 76h128"/><path d="M20 68v16M148 68v16"/>${burst(58, 44, 10, RED, 10)}${burst(84, 36, 12, GOLD, 12)}${burst(110, 46, 9, AQUA, 10)}<path d="m58 56 8 20M84 50l9 26M110 57l8 19" stroke="${DIM}"/><path d="M26 92h22M126 92h16" stroke="${GOLD}"/>`),
].map(s => s.replace(/\.(\d)00\b/g, '.$1'))
