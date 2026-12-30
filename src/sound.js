// Finds the bangs in the sound of a film, and says which bang belongs to which burst.
//
// A phone turns the sound level up and down all the time, so nothing here is absolute: a bang
// is a jump within some milliseconds, in several bands at once, against the moment before.
// What a real bang has more than voices, echoes and the thump of a mortar was learned from
// evenings made by the program in test/, with other seeds than those of the test.

const BANDS = [[90, 280], [280, 850], [850, 2600], [2600, 7500]]
const STEP = 0.002 // seconds
const FEW = 1e-12

export function listen(sound, rate) {
  const hop = Math.max(1, Math.round(rate * STEP)), step = hop / rate, n = Math.floor(sound.length / hop)
  const bands = BANDS.map(([low, high]) => {
    const energy = energies(sound, rate, low, Math.min(high, rate * 0.47), hop, n), sums = new Float64Array(n + 1)
    for (let i = 0; i < n; i++) sums[i + 1] = sums[i] + energy[i]
    return { sums, quiet: Float64Array.from(energy).sort()[Math.floor(n * 0.1)] || FEW }
  })
  const force = new Float32Array(n)
  for (const { sums, quiet } of bands) for (let i = 3; i < n - 6; i++) {
    const before = Math.max(mean(sums, i - 12, i - 1), mean(sums, i - 24, i - 12), mean(sums, i - 40, i - 24), 0.7 * mean(sums, i - 75, i - 40)) + 0.5 * quiet
    const rise = 10 * Math.log10(mean(sums, i, i + 4) / before + 1e-9) - 3
    if (rise > 0) force[i] += Math.min(rise, 20)
  }
  return { length: sound.length / rate, bangs: jumps(force, bands, step) }
}

function mean(sums, a, b) {
  if (a < 0) a = 0
  if (b > sums.length - 1) b = sums.length - 1
  return b > a ? (sums[b] - sums[a]) / (b - a) : 0
}

function energies(sound, rate, low, high, hop, n) {
  // A band filter of second order, then the energy of every 2 ms.
  const out = new Float64Array(n)
  if (high <= low) return out
  const mid = Math.sqrt(low * high), q = mid / (high - low), w = 2 * Math.PI * mid / rate, alpha = Math.sin(w) / (2 * q)
  const a0 = 1 + alpha, b0 = alpha / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - alpha) / a0
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0
  for (let k = 0, i = 0; k < n; k++) {
    let sum = 0
    for (const end = i + hop; i < end; i++) {
      const x = sound[i], y = b0 * (x - x2) - a1 * y1 - a2 * y2
      x2 = x1; x1 = x; y2 = y1; y1 = y
      sum += y * y
    }
    out[k] = sum / hop
  }
  return out
}

const dB = v => 10 * Math.log10(v + FEW)
const cut = (v, low, high) => v < low ? low : v > high ? high : v

function jumps(force, bands, step) {
  const n = force.length, list = [], wide = Math.round(0.025 / step)
  for (let i = 1; i < n - 1; i++) {
    if (force[i] < 9) continue
    let top = true
    for (let k = Math.max(0, i - wide); k <= Math.min(n - 1, i + wide); k++) if (force[k] > force[i] || (force[k] === force[i] && k < i)) { top = false; break }
    if (!top) continue
    const first = bands.map(b => dB(mean(b.sums, i, i + 4))), body = bands.map(b => dB(mean(b.sums, i + 6, i + 18)))
    list.push({
      time: i * step, force: force[i], first, sharp: first.map((v, k) => cut(v - body[k], -6, 24)),
      level: 10 * Math.log10(10 ** (first[0] / 10) + 10 ** (first[1] / 10)),
      last: dB(mean(bands[1].sums, i + 30, i + 100)) - dB(mean(bands[1].sums, i - 40, i - 1) + 0.5 * bands[1].quiet),
    })
  }
  const most = Math.max(...list.map(j => j.level))
  list.forEach((j, i) => { j.like = likeABang(j, i, list, most) })
  return list
}

// How much a jump looks like the bang of a shell (the logarithm of the odds, 0 is undecided).
function likeABang(jump, i, list, most) {
  // An echo or a voice comes soon after something louder.
  let before = -15, near = -15, after = -15, many = 0
  for (let k = i - 1; k >= 0 && jump.time - list[k].time < 1.75; k--) {
    const v = list[k].level - jump.level
    before = Math.max(before, v); many++
    if (jump.time - list[k].time < 0.45) near = Math.max(near, v)
  }
  for (let k = i + 1; k < list.length && list[k].time - jump.time < 1.75; k++) after = Math.max(after, list[k].level - jump.level)
  const force = cut(jump.force, 9, 80) / 10, { sharp, first } = jump
  return 3.029 + 1.207 * force - 0.0892 * force * force
    + 0.0523 * (sharp[0] + sharp[1]) - 0.0844 * (sharp[2] + sharp[3]) // strongest at its first moment
    - 0.0604 * cut(first[2] - first[0], -14, 6) + 0.376 * cut(first[3] - first[1], -18, 0)
    + 0.0167 * cut(jump.last, -10, 20) + 0.0113 * cut(before, -15, 15) - 0.0274 * cut(near, -15, 15) - 0.0044 * cut(after, -15, 15)
    + 0.447 * cut(jump.level - most, -30, 0) + 0.103 * Math.min(many, 6)
}

// ---- which bang belongs to which burst

// One bang alone can be anything. But most bursts of a show are nearly equally far away, so the
// right delay is the one that explains many bursts at once and leaves few strong bangs over.
// This tries all delays from 0.27 to 4.9 seconds (90 to 1,600 metres). A show can have two places,
// a near and a far one. The answer: `places` [{ delay, sure, bangs, bursts }], and for every burst
// { delay, sure, place, choices }. A delay of null means "not sure"; below 0.85 it is a "maybe".
// `choices` are up to three bangs that fit best, [{ delay, share }]: a person can listen and pick.
// `known`: the delays that a person has picked by ear, one for each place. The others flew from there too.

const HEARD = 0.6 // so many bursts have a bang that a film can hold
const bell = (x, sd) => Math.exp(-x * x / (2 * sd * sd)) / (sd * 2.5066)
// Bursts of one place: most are within two percent, some shells fly further apart.
const together = (off, delay) => 0.6 * bell(off, 0.008 + 0.015 * delay) + 0.4 * bell(off, 0.02 + 0.06 * delay)
const same = (a, b) => Math.abs(a - b) < 0.03 + 0.08 * Math.min(a, b)

export function delays(times, { length, bangs }, { sureFrom = 0.7, known = [] } = {}) {
  const own = times.map(() => ({ delay: null, sure: 0, place: null, choices: [] })), places = []
  let open = times.map((_, i) => i), free = bangs.filter(b => b.like > -2)
  const chance = (free.length + 1) / (length + 1) // so many jumps come in a second
  for (let place = 0; place < 3; place++) {
    const steps = []
    for (let delay = 0.27; delay < Math.min(4.9, length); delay *= 1.01) {
      if (known[place] && Math.abs(delay / known[place] - 1) > 0.1) continue
      steps.push(explain(delay, times, open, free, length, chance))
    }
    if (!steps.length || !steps.some(s => s.pairs.length)) break
    const best = steps.reduce((a, b) => b.points > a.points ? b : a)
    if (!place) own.forEach((o, i) => { o.choices = choices(times[i], steps, best, free) })
    // How much of the whole certainty is at this delay? The rest: other delays, or no bang at all.
    let near = 0, all = Math.exp((place ? -1 : -4) - best.points)
    for (const s of steps) {
      const v = Math.exp(s.points - best.points) / steps.length
      all += v
      if (same(s.delay, best.delay)) near += v
    }
    const told = !!known[place], sure = told ? 0.999 : near / all
    if (sure < (place ? 0.9 : 0.7)) break
    if (!told && !beatsChance(best, steps, times, open, free, length, chance)) break
    places.push({ delay: best.delay, sure, bangs: best.pairs.length, bursts: open.length })
    for (const pair of best.pairs) {
      const { i, bang, points } = pair
      if (points < 1) continue
      const delay = bang.time - times[i], one = certainty(sure, points, Math.abs(delay / best.delay - 1), told ? 5 : best.pairs.length, bang.like, alone(pair, best, times))
      Object.assign(own[i], { delay: one >= sureFrom ? delay : null, sure: one, place })
    }
    const used = best.pairs.map(p => p.bang)
    open = open.filter(i => own[i].place === null)
    free = free.filter(b => !used.includes(b) && !used.some(u => isEcho(b, u)))
    if (!open.length || !free.length) break
  }
  return { places, bursts: own, noisy: !places.length && chance > 0.8 }
}

// Firecrackers next door, or a whole town that shoots: with so many bangs some of them fit any times.
// So the same comparison is made again and again with times made by chance, in the same span and against
// the same sound. The true times have to do clearly better, the more so the more bangs there are. Counted on
// 204 evenings, 160 films with firecrackers and 100 with ten bursts in three seconds.
function beatsChance(best, steps, times, open, free, length, chance) {
  const first = Math.min(...open.map(i => times[i])), span = Math.max(...open.map(i => times[i])) - first, dice = numbers(Math.round(first * 1000) + open.length)
  const rounds = Math.round(cut(6e7 / (steps.length * open.length * free.length), 40, 200))
  let sum = 0, squares = 0
  for (let round = 0; round < rounds; round++) {
    const other = times.map(() => first + dice() * span)
    let most = -Infinity
    for (const { delay } of steps) most = Math.max(most, explain(delay, other, open, free, length, chance).points)
    sum += most; squares += most * most
  }
  const middle = sum / rounds, spread = Math.sqrt(Math.max(1e-6, squares / rounds - middle * middle))
  return (best.points - middle) / spread > 1 + 2 * Math.min(1, chance)
}
// Chance that is the same every time, so that a film always gets the same answer.
function numbers(seed) {
  return () => { seed = seed + 0x6D2B79F5 | 0; let v = Math.imul(seed ^ seed >>> 15, 1 | seed); v = v + Math.imul(v ^ v >>> 7, 61 | v) ^ v; return ((v ^ v >>> 14) >>> 0) / 4294967296 }
}

// The bangs that can belong to one burst: how well their delay explains the whole evening, and how
// much they sound like a bang.
function choices(time, steps, best, free) {
  const list = []
  for (const bang of free) {
    const delay = bang.time - time
    if (delay < 0.27 || delay > 4.9) continue
    const near = steps.filter(s => Math.abs(s.delay / delay - 1) < 0.03).map(s => s.points)
    if (near.length) list.push({ delay, share: Math.exp(Math.max(...near) - best.points + 0.8 * bang.like), force: bang.force, like: bang.like })
  }
  const all = list.reduce((sum, c) => sum + c.share, 0)
  return list.sort((a, b) => b.share - a.share).slice(0, 3).map(c => ({ ...c, share: c.share / all }))
}

// How sure is one pair, when the place is this sure? Counted on evenings of the program. When
// fireworks fly all over the town, one or two bangs fit by chance: that is never more than a "maybe".
function certainty(place, points, off, many, like, own) {
  const p = Math.min(place, 0.999), most = many === 1 ? 0.75 : many === 2 ? 0.84 : 1
  return Math.min(most, own / (1 + Math.exp(1.666 - 0.407 * Math.log(p / (1 - p)) - 0.456 * Math.min(8, points) - 6.8 * Math.min(0.12, off) - 0.174 * Math.min(5, many) + 0.129 * Math.min(4, like))))
}

// Two bursts at nearly the same time and one bang, or two bangs for one burst: who belongs to
// whom? Every other way to pair them up that gives another distance takes its share.
function alone({ i, bang, points }, { all, pairs }, times) {
  let others = 0
  for (const p of all) {
    if ((p.i === i) === (p.bang === bang)) continue // this pair itself, or one that has nothing to do with it
    const delay = bang.time - times[i], off = p.i === i ? p.bang.time - times[i] - delay : times[p.i] - times[i]
    if (Math.abs(off) < Math.max(0.045, 0.05 * delay)) continue // the same distance within the limits
    // The burst or the bang of the other way may have a partner already, who then loses it.
    const taken = p.i === i ? pairs.find(q => q.bang === p.bang) : pairs.find(q => q.i === p.i)
    let gain = p.points - points
    if (taken) { const back = all.find(q => p.i === i ? q.i === taken.i && q.bang === bang : q.i === i && q.bang === taken.bang); gain += (back?.points ?? 0) - taken.points }
    others += Math.exp(Math.min(3, gain))
  }
  return 1 / (1 + 1.5 * others)
}

const isEcho = (jump, bang) => jump.time > bang.time && jump.time < bang.time + 1.75 && jump.force < bang.force + 5

function explain(delay, times, open, free, length, chance) {
  const reach = 0.03 + 0.16 * delay, all = []
  let points = 0
  for (const i of open) {
    const at = times[i] + delay
    if (at > length) continue
    points += Math.log(1 - HEARD)
    // The bangs stand in the order of time: only those near this moment count.
    let low = 0, high = free.length
    while (low < high) { const mid = low + high >> 1; if (free[mid].time < at - reach) low = mid + 1; else high = mid }
    for (; low < free.length && free[low].time <= at + reach; low++) {
      const bang = free[low], off = bang.time - at
      const p = Math.log(HEARD * together(off, delay) / chance) + 0.8 * bang.like - Math.log(1 - HEARD)
      if (p > 0) all.push({ i, bang, points: p })
    }
  }
  all.sort((a, b) => b.points - a.points)
  const bursts = new Set(), bangs = new Set(), pairs = []
  for (const p of all) {
    if (bursts.has(p.i) || bangs.has(p.bang)) continue
    bursts.add(p.i); bangs.add(p.bang); pairs.push(p)
    points += p.points
  }
  // A strong bang that belongs to nothing speaks against this delay.
  for (const bang of free) if (bang.like > 0 && !bangs.has(bang) && !pairs.some(p => isEcho(bang, p.bang))) points -= 0.6 * bang.like
  return { delay, points, pairs, all }
}
