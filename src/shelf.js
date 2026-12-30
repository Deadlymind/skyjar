// The jars of all evenings on this device: only numbers and a name, some hundred letters for each.
// Two pages at the same time see the same shelf.

const KEY = 'skyjar.shelf', MOST = 400
let store = null, list = []
try { localStorage.setItem('skyjar.test', '1'); localStorage.removeItem('skyjar.test'); store = localStorage } catch { store = null }

const number = (v, low, high) => typeof v === 'number' && Number.isFinite(v) && v >= low && v <= high ? v : null
const KINDS = ['round', 'ring', 'willow', 'palm', 'crackling'], NAMES = ['red', 'orange', 'gold', 'yellow', 'green', 'turquoise', 'blue', 'violet', 'pink', 'white']

// Whatever comes from a link or from an old version: only what is right goes in. Null when it is no jar.
export function clean(j) {
  if (!j || typeof j !== 'object' || !KINDS.includes(j.kind)) return null
  const colors = (Array.isArray(j.colors) ? j.colors : []).filter(c => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)).slice(0, 2), names = (Array.isArray(j.names) ? j.names : []).filter(n => NAMES.includes(n)).slice(0, 2)
  if (!colors.length || !names.length) return null
  const delay = number(j.delay, 0.05, 30), distance = number(j.distance, 5, 12000), both = delay !== null && distance !== null
  return {
    id: typeof j.id === 'string' ? j.id.slice(0, 60) : '', kind: j.kind, colors: [colors[0], colors[1] ?? colors[0]], names, seed: Math.round(number(j.seed, 1, 1e9) ?? 1),
    delay: both ? delay : null, distance: both ? distance : null, wide: both ? number(j.wide, 1, 3000) : null, high: both ? number(j.high, 1, 3000) : null,
    date: number(j.date, 9e11, 4e12), own: typeof j.own === 'string' ? j.own.replace(/[\u0000-\u001f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, 40) : '',
  }
}

function read() {
  try { const raw = JSON.parse(store?.getItem(KEY) ?? '[]'); list = (Array.isArray(raw) ? raw : []).map(clean).filter(Boolean).slice(0, MOST) } catch { list = [] }
}
function write() { if (!store) return false; try { store.setItem(KEY, JSON.stringify(list)); return true } catch { return false } }
read()

export const shelf = {
  get jars() { return list },
  works: () => !!store,
  // New jars come first. The same film opened again replaces its old jars, names stay.
  put(jars, film = '') {
    read()
    const old = new Map(list.map(j => [j.id, j]))
    // Read again, a burst can lie a picture earlier or later: its name finds it anyhow.
    const moment = id => Number(id.slice(film.length + 1)), named = film ? list.filter(j => j.own && j.id.startsWith(film + '/')) : []
    const nameOf = j => old.get(j.id)?.own || named.find(o => Math.abs(moment(o.id) - moment(j.id)) < 12)?.own || ''
    const news = jars.map(clean).filter(Boolean).map(j => ({ ...j, own: j.own || nameOf(j) })), ids = new Set(news.map(j => j.id))
    list = [...news, ...list.filter(j => !ids.has(j.id) && !(film && j.id.startsWith(film + '/')))].slice(0, MOST)
    return write()
  },
  change(id, more) { read(); const j = list.find(j => j.id === id); if (!j) return false; Object.assign(j, clean({ ...j, ...more })); return write() },
  remove(id) { read(); const i = list.findIndex(j => j.id === id); if (i < 0) return null; const [j] = list.splice(i, 1); write(); return { jar: j, at: i } },
  back({ jar, at }) { read(); list.splice(at, 0, jar); write() },
}
window.addEventListener('storage', e => { if (e.key === KEY) { read(); shelf.changed?.() } })
