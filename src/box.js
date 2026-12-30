// Looks into the file of a film (MP4 or MOV, as phones make them) without loading it: when it was
// filmed, where each picture lies, and where its sound lies. The film can be some hundred megabytes:
// only the parts that are needed are read, one after the other.
//
//   const info = await lookInside(file)          // null: not such a file, or it is built in another way
//   const { bytes, start } = await soundOf(file, info, 0, 60)     // an AAC file; `start`: the film time of its first sample

const RATES = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350]
const MOST = 60e6 // an index is far smaller than this

export async function lookInside(file) {
  try {
    const index = await findIndex(file)
    return index && read(new View(index))
  } catch { return null }
}

// The boxes at the top of the file, one after the other, until the index ("moov") is found. Phones write it at the end.
async function findIndex(file) {
  for (let at = 0, n = 0; at + 8 <= file.size && n < 200; n++) {
    const head = new DataView(await file.slice(at, at + 16).arrayBuffer()), name = letters(head, 4)
    let size = head.getUint32(0)
    if (size === 1 && head.byteLength >= 16) size = Number(head.getBigUint64(8))
    if (size === 0) size = file.size - at
    if (size < 8 || !/^[\w ©-]{4}$/.test(name)) return null
    if (name === 'moov') return size < MOST ? file.slice(at, at + size).arrayBuffer() : null
    at += size
  }
  return null
}
const letters = (view, at) => String.fromCharCode(view.getUint8(at), view.getUint8(at + 1), view.getUint8(at + 2), view.getUint8(at + 3))

class View extends DataView {
  // The boxes inside of a part of the file: [name, from, to].
  * inside(from, to) {
    for (let at = from; at + 8 <= to;) {
      let size = this.getUint32(at), head = 8
      if (size === 1) { size = Number(this.getBigUint64(at + 8)); head = 16 }
      if (size === 0) size = to - at
      if (size < head || at + size > to) return
      yield [letters(this, at + 4), at + head, at + size]
      at += size
    }
  }
  find([from, to], ...names) {
    let place = [from, to]
    for (const name of names) {
      let next = null
      for (const [n, a, b] of this.inside(...place)) if (n === name) { next = [a, b]; break }
      if (!next) return null
      place = next
    }
    return place
  }
}

function read(v) {
  const all = v.find([0, v.byteLength], 'moov'), out = { created: null, long: 0, pictures: 0, fps: 0, codec: null, turn: 0, sound: null }
  let scale = 1000
  const head = v.find(all, 'mvhd')
  if (head) {
    const big = v.getUint8(head[0]) === 1, at = head[0] + 4, made = big ? Number(v.getBigUint64(at)) : v.getUint32(at)
    movieScale = scale = v.getUint32(at + (big ? 16 : 8))
    out.long = (big ? Number(v.getBigUint64(at + 20)) : v.getUint32(at + 12)) / scale
    // Seconds since 1904. Cameras without a clock write nothing useful.
    if (made > 2082844800 + 1e9) out.created = (made - 2082844800) * 1000
  }
  for (const [name, a, b] of v.inside(...all)) {
    if (name !== 'trak') continue
    const track = [a, b], who = v.find(track, 'mdia', 'hdlr'), kind = who && letters(v, who[0] + 8)
    if (kind === 'vide' && !out.codec) Object.assign(out, pictures(v, track))
    if (kind === 'soun' && !out.sound?.offsets) out.sound = soundTrack(v, track) // newer iPhones add a second, spatial one
  }
  return out.codec || out.sound ? out : null
}

function clock(v, track) {
  const [at] = v.find(track, 'mdia', 'mdhd'), big = v.getUint8(at) === 1
  return v.getUint32(at + 4 + (big ? 16 : 8))
}

function pictures(v, track) {
  const table = v.find(track, 'mdia', 'minf', 'stbl'), [entries] = v.find(table, 'stsd'), codec = letters(v, entries + 12)
  const scale = clock(v, track), times = v.find(table, 'stts'), runs = Math.min(v.getUint32(times[0] + 4), 1e6)
  let n = 0, long = 0
  for (let i = 0, at = times[0] + 8; i < runs; i++, at += 8) { n += v.getUint32(at); long += v.getUint32(at) * v.getUint32(at + 4) }
  const [head] = v.find(track, 'tkhd'), m = head + (v.getUint8(head) === 1 ? 52 : 40), [p, q, r, s] = [0, 4, 12, 16].map(k => v.getInt32(m + k) / 65536), turn = (Math.round(Math.atan2(q, p) * 2 / Math.PI) * 90 + 360) % 360
  const out = { codec, pictures: n, fps: long ? n * scale / long : 0, turn, video: null }
  // Straight from the file only when nothing is unusual: not mirrored, square pixels.
  const width = v.getUint16(entries + 40), height = v.getUint16(entries + 42), wide = v.getUint32(m + 36) / 65536, high = v.getUint32(m + 40) / 65536
  if (p * s - q * r > 0.9 && p * s - q * r < 1.1 && Math.abs(wide / high / (width / height) - 1) < 0.02) try { out.video = pictureTable(v, track, table, entries, codec, { width, height, turn, scale }) } catch { /* then the film is played instead */ }
  return out
}

// What a decoder needs to take the pictures one by one: the note for it, and place, size and time of each.
function pictureTable(v, track, table, entries, codec, look) {
  const inside = [entries + 8 + 8 + 78, entries + 8 + v.getUint32(entries + 8)], hex = (at, n) => Array.from({ length: n }, (_, i) => v.getUint8(at + i).toString(16).padStart(2, '0')).join('')
  let name = null, note = null
  if (codec === 'avc1' || codec === 'avc3') { note = v.find(inside, 'avcC'); name = note && `${codec}.${hex(note[0] + 1, 3)}` }
  if (codec === 'hvc1' || codec === 'hev1') {
    note = v.find(inside, 'hvcC')
    if (note) {
      const [at] = note, one = v.getUint8(at + 1), fits = [...v.getUint32(at + 2).toString(2).padStart(32, '0')].reverse().join('')
      let more = Array.from({ length: 6 }, (_, i) => v.getUint8(at + 6 + i)); while (more.length && !more.at(-1)) more.pop()
      name = [codec, ['', 'A', 'B', 'C'][one >> 6] + (one & 31), parseInt(fits, 2).toString(16), (one & 32 ? 'H' : 'L') + v.getUint8(at + 12), ...more.map(b => b.toString(16))].join('.')
    }
  }
  if (!name) return null
  const { offsets, lengths, when } = samples(v, table), count = lengths.length, { pause, skip } = editsOf(v, track, look.scale), early = v.find(table, 'ctts'), firsts = v.find(table, 'stss'), key = new Uint8Array(count)
  if (early) { const signed = v.getUint8(early[0]) === 1; for (let i = 0, k = 0, n = v.getUint32(early[0] + 4); i < n; i++) for (let c = v.getUint32(early[0] + 8 + 8 * i), d = signed ? v.getInt32(early[0] + 12 + 8 * i) : v.getUint32(early[0] + 12 + 8 * i); c > 0 && k < count; c--, k++) when[k] += d }
  if (firsts) for (let i = 0, n = v.getUint32(firsts[0] + 4); i < n; i++) { const k = v.getUint32(firsts[0] + 8 + 4 * i) - 1; if (k < count) key[k] = 1 } else key.fill(1)
  return { codec: name, note: new Uint8Array(v.buffer.slice(note[0], note[1])), ...look, offsets, lengths, key, times: Float64Array.from(when, t => pause + t / look.scale - skip) }
}

// Where the samples of a track lie, how large they are, and when they are decoded (in its own clock).
function samples(v, table) {
  const [sizes] = v.find(table, 'stsz'), same = v.getUint32(sizes + 4), count = Math.min(v.getUint32(sizes + 8), 5e6)
  const [runs] = v.find(table, 'stsc'), many = v.getUint32(runs + 4), far = v.find(table, 'co64'), places = far ?? v.find(table, 'stco'), pieces = v.getUint32(places[0] + 4)
  const [times] = v.find(table, 'stts'), offsets = new Float64Array(count), lengths = new Uint32Array(count), when = new Float64Array(count)
  for (let piece = 0, run = 0, k = 0; piece < pieces && k < count; piece++) {
    while (run + 1 < many && v.getUint32(runs + 8 + 12 * (run + 1)) <= piece + 1) run++
    let at = far ? Number(v.getBigUint64(places[0] + 8 + 8 * piece)) : v.getUint32(places[0] + 8 + 4 * piece)
    for (let n = v.getUint32(runs + 12 + 12 * run); n > 0 && k < count; n--, k++) { lengths[k] = same || v.getUint32(sizes + 12 + 4 * k); offsets[k] = at; at += lengths[k] }
  }
  for (let i = 0, k = 0, t = 0, n = v.getUint32(times + 4); i < n; i++) for (let c = v.getUint32(times + 8 + 8 * i), d = v.getUint32(times + 12 + 8 * i); c > 0 && k < count; c--, k++) { when[k] = t; t += d }
  return { offsets, lengths, when }
}

// The edit list: a pause at the start, and how much of the track is skipped (the warm-up of a sound).
let movieScale = 1000
function editsOf(v, track, scale) {
  let pause = 0, skip = 0
  const list = v.find(track, 'edts', 'elst')
  if (list) {
    const big = v.getUint8(list[0]) === 1, n = Math.min(v.getUint32(list[0] + 4), 20)
    for (let i = 0, at = list[0] + 8; i < n; i++, at += big ? 20 : 12) {
      const long = big ? Number(v.getBigUint64(at)) : v.getUint32(at), from = big ? Number(v.getBigInt64(at + 8)) : v.getInt32(at + 4)
      if (from < 0) pause += long / movieScale
      else { skip = from / scale; break }
    }
  }
  return { pause, skip }
}

function soundTrack(v, track) {
  const table = v.find(track, 'mdia', 'minf', 'stbl'), stsd = v.find(table, 'stsd'), codec = letters(v, stsd[0] + 12), scale = clock(v, track)
  if (codec !== 'mp4a') return { codec }
  // The note for the decoder: search for "esds", which phones hide in different depths.
  let es = 0
  for (let at = stsd[0] + 16; at < stsd[1] - 4; at++) if (v.getUint32(at) === 0x65736473) { es = at + 8; break }
  const note = es && decoderNote(v, es, stsd[1])
  if (!note) return { codec }

  const { offsets, lengths, when } = samples(v, table), { pause, skip } = editsOf(v, track, scale)
  return { codec, ...note, offsets, lengths, start: Float64Array.from(when, t => pause + t / scale - skip) }
}

function decoderNote(v, at, end) {
  // Parcels inside of parcels: 3 holds 4, 4 holds 5, and 5 is the note itself.
  const parcel = () => { const tag = v.getUint8(at++); let size = 0; for (let k = 0; k < 4; k++) { const b = v.getUint8(at++); size = size << 7 | b & 127; if (b < 128) break } return [tag, size] }
  while (at < end - 2) {
    const [tag, size] = parcel()
    if (tag === 3) { const flags = v.getUint8(at + 2); at += 3 + (flags & 128 ? 2 : 0) + (flags & 32 ? 2 : 0) } else if (tag === 4) at += 13
    else if (tag === 5) {
      const a = v.getUint8(at), b = v.getUint8(at + 1), kind = a >> 3, step = (a & 7) << 1 | b >> 7
      if (kind === 31 || step >= RATES.length) return null
      return { kind, step, rate: RATES[step], channels: b >> 3 & 15 }
    } else at += size
  }
  return null
}

// The sound from second `from` to second `to` as a small AAC file that every browser can decode. Null if that does not work.
export async function soundOf(file, info, from = 0, to = Infinity) {
  const s = info?.sound
  if (!s?.offsets?.length || !s.channels || ![2, 5, 29].includes(s.kind)) return null
  const { offsets, lengths, start } = s
  let a = 0, b = start.length
  while (a < b - 1 && start[a + 1] <= from - 0.05) a++ // one part more at the start: the decoder needs it to warm up
  while (b > a + 1 && start[b - 1] > to) b--
  let total = 0
  for (let k = a; k < b; k++) total += lengths[k] + 7
  if (total > 40e6) return null
  const bytes = new Uint8Array(total)
  let out = 0
  for (let k = a; k < b;) {
    // Neighbours in the file are read together.
    let end = k + 1, stop = offsets[k] + lengths[k]
    while (end < b && offsets[end] === stop && stop - offsets[k] < 4e6) { stop += lengths[end]; end++ }
    const part = new Uint8Array(await file.slice(offsets[k], stop).arrayBuffer())
    if (part.length < stop - offsets[k]) return null // the file is cut off
    for (let q = k, at = 0; q < end; at += lengths[q], q++) {
      const size = lengths[q] + 7
      bytes.set([0xff, 0xf1, 1 << 6 | s.step << 2 | s.channels >> 2, (s.channels & 3) << 6 | size >> 11, size >> 3 & 255, (size & 7) << 5 | 0x1f, 0xfc], out)
      bytes.set(part.subarray(at, at + lengths[q]), out + 7)
      out += size
    }
    k = end
  }
  return { bytes, start: start[a], rate: s.rate, parts: b - a }
}
