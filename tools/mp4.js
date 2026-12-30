// Writes an MP4 or MOV file from encoded pictures and sound: only what the films of this folder need.
//   mp4({ video: { width, height, config, samples: [{ data, key, time, long }], turn }, audio: { rate, channels, config, samples }, created, last, quicktime })
// Times in seconds. `turn`: 90, 180 or 270 degrees, as phones write it. `last`: the index stands at the end, as phones do it.

const text = s => [...s].map(c => c.charCodeAt(0))
const u32 = v => [v >>> 24 & 255, v >>> 16 & 255, v >>> 8 & 255, v & 255], u16 = v => [v >>> 8 & 255, v & 255], fixed = v => u32(Math.round(v * 65536))
function box(name, ...parts) {
  const flat = parts.map(p => p instanceof Uint8Array ? p : Uint8Array.from(p.flat ? p.flat(3) : p)), size = 8 + flat.reduce((s, p) => s + p.length, 0), out = new Uint8Array(size)
  out.set(u32(size)); out.set(text(name), 4)
  let at = 8
  for (const p of flat) { out.set(p, at); at += p.length }
  return out
}
const full = (name, version, flags, ...parts) => box(name, [version, flags >> 16 & 255, flags >> 8 & 255, flags & 255], ...parts)
const MATRIX = { 0: [1, 0, 0, 1], 90: [0, 1, -1, 0], 180: [-1, 0, 0, -1], 270: [0, -1, 1, 0] }

function lengths(samples, scale) {
  // Runs of the same length.
  const steps = samples.map((s, i) => Math.round((samples[i + 1]?.time ?? s.time + s.long) * scale) - Math.round(s.time * scale)), runs = []
  for (const d of steps) runs.at(-1)?.[1] === d ? runs.at(-1)[0]++ : runs.push([1, d])
  return { runs, all: steps.reduce((a, b) => a + b, 0) }
}

export function mp4({ video, audio = null, created = 0, last = false, quicktime = false }) {
  const tracks = [{ ...video, kind: 'vide', scale: 90000 }, audio && { ...audio, kind: 'soun', scale: audio.rate }].filter(Boolean)
  // Pieces of about half a second, in turns, as cameras write them.
  const pieces = []
  for (const [t, track] of tracks.entries()) {
    track.pieces = []
    track.samples.forEach((s, i) => { const slot = Math.floor(s.time / 0.5); let p = track.pieces.at(-1); if (!p || p.slot !== slot) { p = { slot, t, samples: [], first: i }; track.pieces.push(p); pieces.push(p) } p.samples.push(s) })
  }
  pieces.sort((a, b) => a.slot - b.slot || a.t - b.t)
  const start = box('ftyp', text(quicktime ? 'qt  ' : 'isom'), u32(512), text(quicktime ? 'qt  ' : 'isomiso2avc1mp41'))
  const data = []
  let size = 0
  for (const p of pieces) { p.at = size; for (const s of p.samples) { data.push(s.data); size += s.data.length } }
  const stamp = u32((created / 1000 || Date.now() / 1000) + 2082844800)

  const index = offset => {
    const long = Math.max(...tracks.map(t => t.samples.at(-1).time + t.samples.at(-1).long))
    const traks = tracks.map((t, i) => {
      const { runs, all } = lengths(t.samples, t.scale), v = t.kind === 'vide', m = MATRIX[t.turn ?? 0], w = t.width, h = t.height
      const move = t.turn === 90 ? [h, 0] : t.turn === 270 ? [0, w] : t.turn === 180 ? [w, h] : [0, 0]
      const entry = v
        ? box(t.name ?? 'avc1', [0, 0, 0, 0, 0, 0], u16(1), new Uint8Array(16), u16(w), u16(h), u32(0x480000), u32(0x480000), u32(0), u16(1), new Uint8Array(32), u16(24), [255, 255], box(t.configName ?? 'avcC', t.config))
        : sound(t, quicktime)
      const head = v ? full('vmhd', 0, 1, new Uint8Array(8)) : full('smhd', 0, 0, new Uint8Array(4))
      const stbl = box('stbl', full('stsd', 0, 0, u32(1), entry), full('stts', 0, 0, u32(runs.length), runs.map(r => r.map(u32))),
        ...(v ? [full('stss', 0, 0, u32(t.samples.filter(s => s.key).length), t.samples.map((s, k) => s.key ? u32(k + 1) : []))] : []),
        full('stsc', 0, 0, u32(t.pieces.length), t.pieces.map((p, k) => [u32(k + 1), u32(p.samples.length), u32(1)])),
        full('stsz', 0, 0, u32(0), u32(t.samples.length), t.samples.map(s => u32(s.data.length))),
        full('stco', 0, 0, u32(t.pieces.length), t.pieces.map(p => u32(p.at + offset))))
      // What the encoder of the sound put in front (its warm-up) is skipped, as phones note it.
      const skip = Math.round((t.skip ?? 0) * t.scale), first = Math.round((t.start ?? 0) * 1000)
      const edits = skip || first ? [box('edts', full('elst', 0, 0, u32(first ? 2 : 1), ...(first ? [[u32(first), u32(0xffffffff), u16(1), u16(0)]] : []), [u32(Math.round((all - skip) / t.scale * 1000)), u32(skip), u16(1), u16(0)]))] : []
      return box('trak',
        full('tkhd', 0, 3, stamp, stamp, u32(i + 1), u32(0), u32(Math.round(all / t.scale * 1000)), new Uint8Array(8), u16(0), u16(0), u16(v ? 0 : 256), u16(0), fixed(m[0]), fixed(m[1]), u32(0), fixed(m[2]), fixed(m[3]), u32(0), fixed(move[0]), fixed(move[1]), u32(0x40000000), v ? [fixed(w), fixed(h)] : new Uint8Array(8)),
        ...edits,
        box('mdia', full('mdhd', 0, 0, stamp, stamp, u32(t.scale), u32(all), u16(0x55c4), u16(0)), full('hdlr', 0, 0, text(quicktime ? 'mhlr' : '\0\0\0\0'), text(t.kind), new Uint8Array(12), [0]),
          box('minf', head, box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1))), stbl)))
    })
    return box('moov', full('mvhd', 0, 0, stamp, stamp, u32(1000), u32(Math.round(long * 1000)), fixed(1), u16(256), new Uint8Array(10), [1, 0, 0, 0, 1, 0, 0, 0, 1].map((x, k) => k === 8 ? u32(0x40000000) : fixed(x)), new Uint8Array(24), u32(tracks.length + 1)), ...traks)
  }

  const moov = index(last ? start.length + 8 : start.length + index(0).length + 8), head = new Uint8Array(8)
  head.set(u32(size + 8)); head.set(text('mdat'), 4)
  return new Uint8Array(join(last ? [start, head, ...data, moov] : [start, moov, head, ...data]))
}

function sound(t, quicktime) {
  // The note for the decoder (two bytes or more) sits in nested little parcels.
  const c = [...t.config], parcel = (tag, body) => [tag, 0x80, 0x80, 0x80, body.length, ...body]
  const es = full('esds', 0, 0, parcel(3, [0, 0, 0, ...parcel(4, [0x40, 0x15, 0, 0, 0, ...u32(256000), ...u32(192000), ...parcel(5, c)]), ...parcel(6, [2])]))
  const plain = [new Uint8Array(6), u16(1), quicktime ? u16(1) : u16(0), new Uint8Array(6), u16(t.channels), u16(16), quicktime ? [255, 254] : [0, 0], u16(0), u16(t.rate), u16(0)]
  if (!quicktime) return box('mp4a', ...plain, es)
  // As iPhones write it: longer head, and the note inside a "wave" box.
  return box('mp4a', ...plain, u32(1024), u32(0), u32(0), u32(2), box('wave', box('frma', text('mp4a')), box('mp4a', u32(0)), es, u32(8), u32(0)))
}

function join(parts) {
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0))
  let at = 0
  for (const p of parts) { out.set(p, at); at += p.length }
  return out
}
