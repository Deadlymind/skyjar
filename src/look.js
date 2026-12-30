import { decimal, say } from './words.js'

// From the numbers of the finder to what people see and read: inks, colour words, rounded lengths.

const NAMES = [[12, 'red'], [22, 'orange'], [44, 'gold'], [66, 'yellow'], [160, 'green'], [200, 'turquoise'], [250, 'blue'], [292, 'violet'], [345, 'pink'], [361, 'red']]
export const nameOf = hue => hue === null ? 'white' : NAMES.find(([to]) => ((hue % 360) + 360) % 360 < to)[1]

// A hue as the light of a star on a dark sky: every colour about equally bright.
// `deep` is the same star when it burns out: darker, and warm colours a little redder.
export function inkOf(hue, deep = false) {
  if (hue === null) return deep ? '#a9bbf0' : '#eef3ff'
  if (deep) hue += hue > 20 && hue < 70 ? -13 : 0
  const h = ((hue % 360) + 360) % 360, light = [[0, 66], [30, 66], [48, 68], [120, 68], [175, 66], [230, 72], [270, 74], [320, 72], [360, 66]]
  const k = light.findIndex(([at]) => at >= h) || 1, [a, la] = light[k - 1], [b, lb] = light[k], L = (la + (lb - la) * (h - a) / (b - a || 1) - (deep ? 9 : 0)) / 100
  const s = 1, c = (1 - Math.abs(2 * L - 1)) * s, f = n => { const q = (n + h / 30) % 12; return L - c / 2 * Math.max(-1, Math.min(q - 3, 9 - q, 1)) }
  return '#' + [f(0), f(8), f(4)].map(v => Math.round(255 * Math.max(0, Math.min(1, v))).toString(16).padStart(2, '0')).join('')
}

// The two strongest colours of a burst, as inks and as words without repeating one.
export function inksOf(colours) {
  const list = (colours?.length ? colours : [{ hue: 38, share: 1 }]).slice(0, 3), main = list[0], other = list.slice(1).find(c => c.share > 0.18 && nameOf(c.hue) !== nameOf(main.hue))
  return { colors: [inkOf(main.hue), other ? inkOf(other.hue) : inkOf(main.hue, true)], names: other ? [nameOf(main.hue), nameOf(other.hue)] : [nameOf(main.hue)] }
}

// Lengths as people say them: 640 m, 1.2 km. Nothing here is known to the metre.
export const roughly = (metres, step = 10) => metres >= 995
  ? say('kilometres', { value: decimal(metres / 1000) })
  : say('metres', { value: Math.max(step, Math.round(metres / step) * step) })
