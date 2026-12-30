// Takes the pictures straight out of the film file, each one exactly once and with its exact time.
// That is faster than playing the film, no picture is lost, no tap is needed to start, and it goes
// on while the page is hidden. Browsers that cannot do it play the film instead, see reader.js.

// `table` comes from box.js. The answer is the setting for the decoder, or null.
export async function canTake(table) {
  if (!table?.times.length || typeof VideoDecoder !== 'function' || typeof EncodedVideoChunk !== 'function') return null
  const setting = { codec: table.codec, codedWidth: table.width, codedHeight: table.height, description: table.note }
  try { return (await VideoDecoder.isConfigSupported(setting)).supported ? setting : null } catch { return null }
}

const breathe = () => new Promise(done => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); done() }; c.port2.postMessage(0) })

// Gives every picture from second `from` to second `to` to `each(frame, time)`, in the order of time.
// `each` may answer with a promise: the next pictures wait for it. `halted()` ends it early.
export async function take(file, table, setting, from, to, each, halted = () => false) {
  const { times, key, offsets, lengths } = table, ready = []
  let first = 0, last = -1, trouble = null, over = false, fed = false, sleepers = []
  for (let i = 0; i < times.length; i++) { if (key[i] && times[i] <= from + 1e-3) first = i; if (times[i] < to) last = i }
  const bell = () => { for (const wake of sleepers.splice(0)) wake() }, rest = () => new Promise(done => { const t = setTimeout(done, 250); sleepers.push(() => { clearTimeout(t); done() }) })
  const decoder = new VideoDecoder({ output: f => { if (over) f.close(); else { ready.push(f); bell() } }, error: e => { trouble = e; bell() } })
  decoder.addEventListener?.('dequeue', bell)

  const feed = async () => {
    for (let k = first; k <= last;) {
      // Neighbours in the file are read together, two megabytes at the most.
      let end = k + 1, stop = offsets[k] + lengths[k], at = 0
      while (end <= last && offsets[end] === stop && stop - offsets[k] < 2e6) stop += lengths[end++]
      const part = new Uint8Array(await file.slice(offsets[k], stop).arrayBuffer())
      if (part.length < stop - offsets[k]) break // the file is cut off: what is there is used
      for (; k < end; at += lengths[k++]) {
        while (!over && !trouble && (decoder.decodeQueueSize > 6 || ready.length > 3)) await rest()
        if (over || trouble) return
        decoder.decode(new EncodedVideoChunk({ type: key[k] || k === first ? 'key' : 'delta', timestamp: Math.round(times[k] * 1e6), data: part.subarray(at, at + lengths[k]) }))
      }
    }
    await decoder.flush()
  }

  try {
    decoder.configure(setting)
    feed().catch(e => { trouble ??= e }).then(() => { fed = true; bell() })
    let count = 0, moved = performance.now(), mark = moved
    while (!halted()) {
      const frame = ready.shift(), now = performance.now()
      if (!frame) {
        if (trouble) throw trouble
        if (fed) break
        if (now - moved > 9000) throw new Error('the decoder stands still')
        await rest(); continue
      }
      moved = now
      try { const time = frame.timestamp / 1e6; if (time >= from - 1e-3 && time < to) { count++; await each(frame, time) } } finally { frame.close() }
      moved = performance.now()
      bell()
      if (moved - mark > 12) { await breathe(); mark = performance.now() }
    }
    return count
  } finally {
    over = true
    for (const f of ready) f.close()
    if (decoder.state !== 'closed') decoder.close()
    bell()
  }
}

// Draws a picture upright: phones store them lying and only note how the camera was held.
export function upright(g, picture, turn, width, height) {
  if (!turn) return g.drawImage(picture, 0, 0, width, height)
  const [w, h] = turn % 180 ? [height, width] : [width, height]
  g.setTransform(...{ 90: [0, 1, -1, 0], 180: [-1, 0, 0, -1], 270: [0, -1, 1, 0] }[turn], width / 2, height / 2)
  g.drawImage(picture, -w / 2, -h / 2, w, h)
  g.setTransform(1, 0, 0, 1, 0, 0)
}
