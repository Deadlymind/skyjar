// The jars of all evenings on this device: only numbers and a name, some hundred letters for each.
// Two pages at the same time see the same shelf.

const KEY = 'skyjar.shelf', MOST = 400
const REMOVED = 'skyjar.removed'
let list = [], removed = [], available = false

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

function unique(jars) {
  const seen = new Set()
  return jars.filter(j => j && !seen.has(j.id) && seen.add(j.id))
}

function read() {
  try {
    const jars = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    const history = JSON.parse(localStorage.getItem(REMOVED) ?? '[]')
    if (!Array.isArray(jars) || !Array.isArray(history)) return false
    list = unique(jars.map(clean)).slice(0, MOST)
    removed = history.map(entry => ({
      jar: clean(entry?.jar), at: number(entry?.at, 0, MOST) ?? 0,
      reason: entry?.reason === 'limit' ? 'limit' : 'taken',
    })).filter(entry => entry.jar && !list.some(j => j.id === entry.jar.id)).slice(0, MOST)
    return available = true
  } catch { available = false; return false }
}

// Keep the original array format. Record recovery data before replacing anything,
// so that even an interrupted removal has a copy. A failed write never edits the view.
function commit(next) {
  const ordered = unique(next), keep = ordered.slice(0, MOST)
  const ids = new Set(keep.map(j => j.id))
  const out = list.flatMap((jar, at) => ids.has(jar.id) ? [] : [{
    jar, at, reason: ordered.includes(jar) ? 'limit' : 'taken',
  }])
  const undo = [...out, ...removed.filter(entry => !ids.has(entry.jar.id))].slice(0, MOST)
  let before
  try {
    before = localStorage.getItem(REMOVED)
    const backup = JSON.stringify(undo)
    if (before !== backup) localStorage.setItem(REMOVED, backup)
    const text = JSON.stringify(keep)
    localStorage.setItem(KEY, text)
    if (localStorage.getItem(KEY) !== text) throw new Error('Shelf changed')
  } catch {
    try {
      if (before === null) localStorage.removeItem(REMOVED)
      else if (before !== undefined) localStorage.setItem(REMOVED, before)
    } catch { /* The shelf itself is unchanged. */ }
    read()
    return false
  }
  list = keep; removed = undo
  shelf.changed?.()
  return true
}
read()

export const shelf = {
  get jars() { return list },
  get removed() { return removed },
  works: () => available,
  file() { return JSON.stringify({ skyjar: 1, jars: list }) },
  merge(text) {
    try {
      if (text.length > 2_000_000) return 'badShelf'
      const raw = JSON.parse(text)
      if (raw?.skyjar !== 1 || !Array.isArray(raw.jars) || !raw.jars.length || raw.jars.length > MOST) return 'badShelf'
      const jars = raw.jars.map(clean)
      if (jars.some(j => !j?.id) || unique(jars).length !== jars.length) return 'badShelf'
      if (!read()) return 'noChange'
      const ids = new Set(list.map(j => j.id))
      const fresh = jars.filter(j => !ids.has(j.id))
      if (fresh.length + list.length > MOST) return 'tooMany'
      return !fresh.length || commit([...fresh, ...list]) ? fresh.length : 'noChange'
    } catch { return 'badShelf' }
  },
  // Use the latest shelf, including changes made in another tab.
  put(jars, film = '') {
    if (!read() || jars.length > MOST) return false
    const old = new Map(list.map(j => [j.id, j]))
    const moment = id => Number(id.slice(film.length + 1)), named = film ? list.filter(j => j.own && j.id.startsWith(film + '/')) : []
    const nameOf = j => old.get(j.id)?.own ?? named.find(o => Math.abs(moment(o.id) - moment(j.id)) < 12)?.own ?? ''
    const news = jars.map(clean)
    if (news.some(j => !j)) return false
    // Keep names on a fresh reading of a film, but honour an explicit blank.
    const fresh = news.map((j, i) => jars[i].nameEdited || j.own ? j : { ...j, own: nameOf(j) })
    return commit([...fresh, ...list.filter(j => !film || !j.id.startsWith(film + '/'))])
  },
  change(id, more) {
    if (!read()) return false
    const i = list.findIndex(j => j.id === id)
    if (i < 0) return false
    const jar = clean({ ...list[i], ...more, id })
    return !!jar && commit(list.with(i, jar))
  },
  remove(id) {
    if (!read()) return null
    const i = list.findIndex(j => j.id === id)
    return i >= 0 && commit(list.toSpliced(i, 1)) ? removed[0] : null
  },
  back({ jar }) {
    if (!read()) return false
    if (list.some(j => j.id === jar.id)) return true
    const entry = removed.find(r => r.jar.id === jar.id)
    if (!entry) return false
    return commit(list.toSpliced(list.length < MOST ? entry.at : 0, 0, entry.jar))
  },
}
window.addEventListener('storage', e => {
  if (e.key === KEY || e.key === REMOVED || e.key === null) { read(); shelf.changed?.() }
})
