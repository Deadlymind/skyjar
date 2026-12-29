// Measures the found bursts from their rays: how wide, how fast they opened, which kind, which
// colours. Bursts cover each other, so everything is done twice: first every burst alone, then
// again without the places where another one stood.
//
// Rays are kept in 48 directions here: number 0 and 1 lie on both sides of "to the right".

import { RAYS, HUES, run } from './burst.js'

const SIDES = 2 * RAYS
const UX = Array.from({ length: SIDES }, (_, f) => Math.cos((f - 0.5) * Math.PI / RAYS))
const UY = Array.from({ length: SIDES }, (_, f) => -Math.sin((f - 0.5) * Math.PI / RAYS))
const TAUS = [0.06, 0.1, 0.16, 0.25, 0.4, 0.62, 1, 1.6]

export function part(list, p) {
  const a = list.filter(v => v === v).sort((q, r) => q - r)
  return a.length ? a[Math.round(p * (a.length - 1))] : NaN
}
const middle = list => part(list, 0.5)

export function measure(bursts) {
  const looks = bursts.map(burst => {
    const look = { burst, unit: burst.watch.unit, views: lasting(burst), end: 1.1, front: null }
    settle(look)
    return look
  })
  const covered = looks.map(look => cover(look, looks.filter(o => o !== look && o.front)))
  looks.forEach((look, i) => { if (covered[i]) settle(look) })
  return looks.map(look => ({ ...look.burst, look, ...result(look) }))
}

// ---- preparing

// Sparks and cracks are in one picture only, stars in many: keep what the next picture has too.
function lasting({ time, watch: { rays, unit } }) {
  return rays.map((v, k) => {
    const next = rays[k + 1] && rays[k + 1].time - v.time < 0.1 ? rays[k + 1] : null, { far, fine } = v
    const ray = new Uint8Array(fine.length)
    let pops = 0
    for (let f = 0, i = 0; f < SIDES; f++) for (let r = 0; r < far; r++, i++) {
      if (!next || !fine[i]) { ray[i] = fine[i]; continue }
      const from = f * next.far
      let most = 0
      for (let q = r ? r - 1 : 0; q <= r + 2 && q < next.far; q++) if (next.fine[from + q] > most) most = next.fine[from + q]
      ray[i] = fine[i] < most ? fine[i] : most
      if (fine[i] - ray[i] > 60) pops++
    }
    return { age: v.time - time + 0.01, time: v.time, far, ray, pops, known: null, rows: null }
  })
}

// Marks what lies behind other bursts as unknown.
function cover(look, others) {
  const { burst, unit, views } = look
  let any = false
  for (const v of views) {
    for (const o of others) {
      const age = v.time - o.burst.time
      if (age < 0 || age > o.end + 0.8) continue
      const size = 1.15 * o.front.common * run(Math.min(age, o.end) + 0.03, o.front.tau) + 4 * unit
      const dx = o.burst.x - burst.x, dy = o.burst.y - burst.y
      for (let f = 0; f < SIDES; f++) {
        const along = dx * UX[f] + dy * UY[f], aside = dx * UY[f] - dy * UX[f], room = size * size - aside * aside
        if (room <= 0) continue
        const half = Math.sqrt(room), from = Math.max(0, Math.floor(along - half)), to = Math.min(v.far - 1, Math.ceil(along + half))
        if (to < from) continue
        v.known ??= new Uint8Array(SIDES * v.far).fill(1)
        v.known.fill(0, f * v.far + from, f * v.far + to + 1)
        any = true
      }
    }
    if (v.known) v.rows = null
  }
  return any
}

// ---- the front

// The light of one picture as rows, from the middle outwards: 24 directions, then what lies to
// the right and to the left (the brightest of each column). A row has a value for every pixel,
// and -1 where another burst covers the place.
function rowsOf(v, unit) {
  const { far, ray, known } = v, rows = []
  for (let s = 0; s < RAYS; s++) {
    const row = new Int16Array(far)
    for (let r = 0, a = 2 * s * far, b = a + far; r < far; r++, a++, b++) row[r] = known && !(known[a] && known[b]) ? -1 : Math.max(ray[a], ray[b])
    rows.push(row)
  }
  for (const sign of [1, -1]) {
    const row = new Int16Array(far), hidden = new Uint8Array(far), all = new Uint8Array(far)
    for (let f = 0; f < SIDES; f++) {
      const c = UX[f] * sign
      if (c < 0.55) continue
      for (let r = 0, i = f * far; r < far; r++, i++) {
        const x = Math.round(r * c)
        all[x]++
        if (known && !known[i]) hidden[x]++
        else if (ray[i] > row[x]) row[x] = ray[i]
      }
    }
    for (let x = 0; x < far; x++) if (hidden[x] > 0.35 * all[x]) row[x] = -1
    rows.push(row)
  }
  return rows.map(row => ({ row, edge: edgesOf(row, unit) }))
}

// How strongly the light ends at each distance: bright here, dark a little further out.
function edgesOf(row, unit) {
  const out = new Float32Array(row.length), a = Math.round(4 * unit), b = Math.round(6 * unit)
  for (let r = 1; r + b < row.length; r++) {
    if (row[r] < 0 || row[r + b] < 0) { out[r] = -1; continue }
    const here = Math.max(row[r - 1], row[r], row[r + 1])
    if (here < 12) continue
    let beyond = 0
    for (let q = r + a; q <= r + b; q++) if (row[q] > beyond) beyond = row[q]
    const e = (here - beyond - 6) / (0.4 * here + 4)
    out[r] = e < 0 ? 0 : e > 1 ? 1 : e
  }
  return out
}

const thin = (list, most) => list.length <= most ? list : Array.from({ length: most }, (_, i) => list[Math.round(i * (list.length - 1) / (most - 1))])

// The curve that the edges follow from the middle outwards. The brake (tau) is the same for all
// rows, the size is not. The outermost curve that many pictures agree with is the front.
function fronts(views, picked, unit) {
  const reach = Math.max(...views.map(v => v.far)), sizes = []
  for (let a = 4 * unit; a < reach; a *= 1.05) sizes.push(a)
  let best = null
  for (const tau of TAUS) {
    const steps = views.map(v => run(v.age, tau))
    let total = 0, n = 0
    const list = picked.map(p => {
      const votes = sizes.map(size => {
        let sum = 0, clear = 0
        for (let k = 0; k < views.length; k++) {
          const r = Math.round(size * steps[k]), e = r < views[k].far ? views[k].rows[p].edge[r] : 0
          if (e >= 0) { sum += e; clear++ }
        }
        return clear >= 0.35 * views.length ? sum / clear : -1
      })
      const top = Math.max(...votes)
      if (top >= 0) { total += top; n++ }
      return { votes, top }
    })
    if (n && (!best || total / n > best.fit)) best = { tau, fit: total / n, list, clear: n }
  }
  if (!best) return null
  const lines = best.list.map(({ votes, top }) => {
    if (top < 0.2) return { fit: Math.max(0, top), size: NaN, known: top >= 0 }
    let at = votes.length - 1
    while (at > 0 && !(votes[at] >= 0.7 * top && votes[at] >= (votes[at - 1] ?? 0))) at--
    return { fit: votes[at], size: sizes[at], known: true }
  })
  return { tau: best.tau, fit: best.fit, clear: best.clear, lines }
}

const ALL = Array.from({ length: RAYS }, (_, s) => s), ASIDE = [RAYS, RAYS + 1]

function settle(look) {
  const { views, unit } = look
  for (const v of views) v.rows ??= rowsOf(v, unit)
  for (let turn = 0; turn < 3; turn++) {
    const used = thin(views.filter(v => v.age > 0.08 && v.age <= look.end), 30)
    if (used.length < 3) break
    const front = fronts(used, ALL, unit)
    if (!front) break
    const sizes = front.lines.filter(l => l.fit > 0.4).map(l => l.size)
    front.common = part(sizes, 0.6)
    if (!(front.common > 0)) break
    look.front = front
    const end = lastLight(look)
    if (Math.abs(end - look.end) < 0.05) break
    look.end = end
  }
  if (look.front) look.aside = fronts(thin(views.filter(v => v.age > 0.08 && v.age <= look.end), 30), ASIDE, unit)
}

const frontAt = (look, s, age) => {
  const line = look.front.lines[s]
  return (line.fit > 0.4 ? line.size : look.front.common) * run(age, look.front.tau)
}

function lastLight(look) {
  const { views, unit } = look
  const level = look.level = views.map(v => {
    const list = []
    for (let s = 0; s < RAYS; s++) {
      const r = frontAt(look, s, v.age), from = Math.max(0, Math.floor(0.85 * r - 2 * unit)), to = Math.min(v.far - 1, Math.ceil(1.1 * r + 2 * unit)), { row } = v.rows[s]
      let most = 0, clear = 0
      for (let q = from; q <= to; q++) if (row[q] >= 0) { clear++; if (row[q] > most) most = row[q] }
      if (clear > 0.6 * (to - from)) list.push(most)
    }
    return list.length > 3 ? part(list, 0.7) : NaN
  })
  // Stars get weaker all the time; at the end they go out in a moment.
  let last = 0.3, dark = 0
  for (let k = 0; k < views.length; k++) {
    const { age } = views[k]
    if (level[k] !== level[k]) continue
    const before = middle(level.filter((l, i) => views[i].age < age && views[i].age > Math.max(0.1, age - 0.5)))
    if (level[k] > 14 && !(level[k] < 0.45 * before)) { last = Math.max(last, age); dark = 0 }
    else { dark ||= age; if (age > dark + 0.15 && age > 0.5) break }
  }
  return last
}

// ---- the results

function result(look) {
  if (!look.front || !look.aside) return { radius: NaN }
  const { views, unit, end, aside } = look
  const spans = views.filter(v => v.age > 0.12 && v.age <= end + 0.02).map(v => {
    const [right, left] = ASIDE.map((p, i) => tip(v.rows[p].row, aside.lines[i], run(v.age, aside.tau), unit))
    return { age: v.age, right, left }
  })
  return { spans }
}

// The outermost star near the curve.
function tip(row, line, step, unit) {
  if (!(line.size > 0)) return NaN
  const guess = line.size * step, r1 = Math.min(row.length - 2, Math.ceil(guess * 1.12 + 2.5 * unit)), r0 = Math.max(1, Math.floor(guess * 0.8 - 2 * unit))
  let most = 0, hidden = 0
  for (let r = r0; r <= r1; r++) { most = Math.max(most, row[r]); if (row[r] < 0) hidden++ }
  if (most < 14 || hidden > 0.4 * (r1 - r0)) return NaN
  for (let r = r1; r >= r0; r--) if (row[r] >= 0.4 * most && row[r - 1] <= row[r]) return r
  return NaN
}
