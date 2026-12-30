// Opens a film and reads it: first the sound, then picture after picture.
//
//   const film = await openFilm(file, video)            // fails with a Trouble: its `why` is a key of words.trouble
//   await film.listen(from, to)                          // { wave, bangs, length } or null: `film.deaf` says why
//   const { bursts } = await film.read({ from, to, step, news, tap })
//   film.stop()                                          // read() answers with what there is so far
//   film.screen                                          // shows the film while it is read
//
// There are two ways. Where the browser can, the pictures are taken out of the file one by one, see
// take.js. Else the film plays, and every picture that the browser shows is looked at.
// The film never leaves the device, and never stands in the memory as a whole.

import { lookInside, soundOf } from './box.js'
import { canTake, take, upright } from './take.js'

export const MOST = 60 // so many seconds are read at once
const LONG = 320 // the longer side of the pictures for the finder
const SMALL_ENOUGH = 120e6 // films of an unknown build are decoded as a whole, if they are not larger than this

export class Trouble extends Error { constructor(why) { super(why); this.why = why } }

// ---- the helper beside the page ----
// It comes together with the program and stays, so that a film can be read when the network has gone.
// A worker that did not come is asked for again: each new one goes to the network once more.
export let here = false
let helper = null, count = 0
const open = new Map()
const modules = () => { let yes = false; try { new Worker('data:text/javascript,', { get type() { yes = true; return 'module' } }).terminate() } catch { /* an old browser */ } return yes }
const one = () => new Promise((done, fail) => {
  const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' })
  const gone = () => {
    clearTimeout(timer); worker.terminate(); fail(new Trouble('offline'))
    if (worker !== now) return
    here = false; helper = now = null
    for (const [id, o] of open) { open.delete(id); o.fail(new Trouble('broken')) }
  }, timer = setTimeout(gone, 25000)
  worker.onerror = e => { e.preventDefault(); gone() }
  worker.onmessage = ({ data }) => {
    if (data.ready) { clearTimeout(timer); now = worker; return done(worker) }
    const o = open.get(data.id); open.delete(data.id); data.error ? o?.fail(new Trouble('broken')) : o?.done(data.answer)
  }
})
let now = null
async function hire() {
  // No module workers here: the same work in the page itself.
  if (!modules()) return import('./worker.js').catch(() => { throw new Trouble('offline') })
  for (let tries = 1; ; tries++) try { return await one() } catch (e) { if (tries > 4) throw e; await new Promise(done => setTimeout(done, 700 * tries)) }
}
// Fails with a Trouble that names the network. The next call tries again.
export const prepare = () => helper ??= hire().then(w => { here = true; return w }, e => { helper = null; throw e })
export async function ask(message, give = []) {
  const w = await prepare()
  if (w.handle) try { return w.handle(message) } catch { throw new Trouble('broken') }
  return new Promise((done, fail) => { const id = ++count; open.set(id, { done, fail }); w.postMessage({ id, ...message }, give) })
}

const once = (target, good, bad = [], ms = 15000) => new Promise((done, fail) => {
  const end = (f, v) => { clearTimeout(timer); for (const n of [...good, ...bad]) target.removeEventListener(n, on); f(v) }
  const on = e => good.includes(e.type) ? end(done) : end(fail, new Trouble('closed')), timer = setTimeout(() => end(fail, new Trouble('slow')), ms)
  for (const n of [...good, ...bad]) target.addEventListener(n, on)
})

export async function openFilm(file, video) {
  if (!file.size) throw new Trouble('empty')
  if (/^(image|audio|text)\//.test(file.type) || /\.(jpe?g|png|heic|gif|webp|mp3|m4a|wav|pdf|zip|txt)$/i.test(file.name ?? '')) throw new Trouble(/^image|\.(jpe?g|png|heic|gif|webp)$/i.test(file.type + file.name) ? 'photo' : 'other')
  const info = await lookInside(file), modern = /^(hvc1|hev1|dvh1|dvhe)$/.test(info?.codec ?? '')
  const closed = () => new Trouble(modern ? 'hevc' : 'closed')
  const address = URL.createObjectURL(file)
  video.muted = true; video.playsInline = true; video.preload = 'auto'; video.playbackRate = 1
  video.src = address
  try {
    const ready = once(video, ['loadedmetadata'], ['error'], 25000)
    video.load()
    await ready
    if (!video.videoWidth) throw closed()
    if (!Number.isFinite(video.duration)) { // films made in a browser do not know their length before they are read
      const known = once(video, ['durationchange', 'seeked'], ['error'], 8000).catch(() => 0)
      video.currentTime = 1e7; await known
      const back = once(video, ['seeked'], ['error'], 8000).catch(() => 0)
      video.currentTime = 0; await back
    }
  } catch (e) { if (video.src === address) video.removeAttribute('src'); URL.revokeObjectURL(address); throw e.why === 'slow' ? e : closed() }
  const film = new Film(file, video, info, address)
  film.way = await canTake(info?.video)
  if (film.way) film.screen = Object.assign(document.createElement('canvas'), film.screenSize)
  return film
}

class Film {
  constructor(file, video, info, address) {
    Object.assign(this, { file, video, info, address })
    this.length = Number.isFinite(video.duration) ? video.duration : info?.long || 0
    this.wide = video.videoWidth; this.high = video.videoHeight
    this.created = info?.created ?? null
    const k = Math.min(1, LONG / Math.max(this.wide, this.high))
    this.view = { width: Math.max(2, Math.round(this.wide * k)), height: Math.max(2, Math.round(this.high * k)) }
    this.sound = null; this.rate = 0; this.deaf = null
    this.way = null; this.screen = video
    const s = Math.min(1, 960 / Math.max(this.wide, this.high))
    this.screenSize = { width: Math.round(this.wide * s), height: Math.round(this.high * s) }
  }

  // The sound of a part of the film, as numbers. Null when there is none, `deaf` says why.
  async listen(from = 0, to = this.length) {
    this.sound = null; this.deaf = null
    const { file, info } = this
    try {
      if (info && !info.sound) { this.deaf = 'silent'; return null }
      const own = info && await soundOf(file, info, from, to)
      let buffer, first = 0
      if (own) {
        buffer = await decode(own.bytes.buffer, own.rate)
        // Some decoders swallow the warm-up of the sound: then the first sample is a little later.
        const gone = own.parts * 1024 / own.rate - buffer.duration
        first = own.start + (gone > 0.012 && gone < 0.08 ? gone : 0)
      } else if (file.size < SMALL_ENOUGH) buffer = await decode(await file.arrayBuffer(), info?.sound?.rate ?? 48000)
      else { this.deaf = 'strange'; return null }
      const rate = this.rate = buffer.sampleRate, n = Math.max(1, Math.round((to - from) * rate)), sound = new Float32Array(n), at = Math.round((from - first) * rate)
      for (let c = 0; c < buffer.numberOfChannels; c++) {
        const channel = buffer.getChannelData(c), part = 1 / buffer.numberOfChannels
        for (let i = Math.max(0, -at), end = Math.min(n, channel.length - at); i < end; i++) sound[i] += part * channel[i + at]
      }
      let top = 0
      for (let i = 0; i < n; i += 7) top = Math.max(top, Math.abs(sound[i]))
      if (top < 1e-4) { this.deaf = 'silent'; return null }
      this.sound = sound
      return await ask({ do: 'hear', sound, rate })
    } catch { this.deaf = 'strange'; this.sound = null; return null }
  }

  // Gives every picture of the part to the finder.
  //   step({ time, shift })   after every picture;   news(bursts)   bursts that have burned out
  //   tap()                   the browser wants a tap before it plays: answer with a promise
  //   fresh()                 the first way failed, everything starts again
  // One reading at a time: the next one waits until the one before has seen that it was stopped.
  async free() { await this.running?.catch(() => 0); this.halt = false }
  read(wish) { return this.running = this.look(wish) }
  async look({ from = 0, to = this.length, celsius = 5, step = () => {}, news = () => {}, tap = async () => {}, fresh = () => {} } = {}) {
    if (this.way) {
      try { return await this.pick(from, to, celsius, step, news) } catch (e) {
        if (e instanceof Trouble) throw e
        console.info('The film is played instead:', e.message)
        this.way = null; this.screen = this.video; fresh()
      }
    }
    return this.play(from, to, celsius, step, news, tap)
  }

  // The first way: picture by picture out of the file.
  async pick(from, to, celsius, step, news) {
    const { view: { width, height }, info: { video: table }, screen } = this, eye = new Eye(width, height), g = screen.getContext('2d', { alpha: false })
    await ask({ do: 'start', width, height })
    let last = -1, taken = 0, waiting = 0, broken = null, shown = 0, light = 0, bell = () => {}
    const count = await take(this.file, table, this.way, from, to, async (frame, time) => {
      const at = time - from, now = performance.now()
      if (at - last < 0.024) return
      const data = eye.look(frame, table.turn)
      if (now - shown > 30) { upright(g, frame, table.turn, screen.width, screen.height); shown = now }
      if (taken < 30) for (let i = 0; i < data.length; i += 41) light = Math.max(light, data[i - i % 4])
      else if (light < 3) throw new Error('all pictures are black')
      last = at; taken++; waiting++
      ask({ do: 'picture', data: data.buffer, time: at }, [data.buffer]).then(r => { waiting--; step({ time: at, shift: r.shift }); if (r.news.length) news(r.news); bell() }, e => { broken = e; bell() })
      while (waiting > 4 && !broken && !this.halt) await new Promise(done => { bell = done })
    }, () => this.halt || broken)
    if (broken) throw broken
    if (!count && !this.halt) throw new Error('no pictures')
    return this.answer(celsius, last, taken)
  }

  async answer(celsius, last, pictures) {
    const { sound, rate } = this, heard = sound && this.halt ? sound.subarray(0, Math.max(1, Math.round((last + 0.05) * rate))) : sound
    return { ...await ask({ do: 'end', sound: heard && heard.slice(), rate, celsius }), pictures, until: last }
  }

  // The second way: the film plays.
  async play(from, to, celsius, step, news, tap) {
    const { video, view: { width, height } } = this, eye = new Eye(width, height)
    await ask({ do: 'start', width, height })
    const fps = this.info?.fps > 5 && this.info.fps < 480 ? this.info.fps : 30, holes = new Set()
    let last = -1, taken = 0, waiting = 0, rate = fps > 26 ? 1.6 : 2, mark = { time: from, taken: 0 }, slowest = false, done, broken = null
    const over = new Promise(r => { done = r })

    const take = time => {
      const at = time - from
      if (time < from - 1e-3 || at - last < 0.024) return
      // Did the browser skip a part of the film? Then back to it, once for every place.
      if (taken && at - last > 0.13 && holes.size < 12 && !holes.has(Math.round(last * 4))) { holes.add(Math.round(last * 4)); video.currentTime = Math.max(0, from + last - 0.05); return }
      const data = eye.look(video).buffer
      last = at; taken++; waiting++
      ask({ do: 'picture', data, time: at }, [data]).then(r => {
        waiting--
        step({ time: at, shift: r.shift })
        if (r.news.length) news(r.news)
        if (waiting < 3 && video.paused && this.held && !this.halt) { this.held = false; play() }
      }, e => { broken = e; done() })
      // The finder is behind: wait for it, and play slower from now on.
      if (waiting > 8 && !video.paused) { this.held = true; video.pause(); slower() }
      // Fewer pictures than the film has? Once a second: slower, down to half the speed.
      if (at - mark.time > 1) { if (taken - mark.taken < 0.75 * Math.min(30, fps) * (at - mark.time) && !slowest) slower(); mark = { time: at, taken } }
    }
    const slower = () => { rate = Math.max(0.5, rate * 0.75); slowest = rate === 0.5; video.playbackRate = rate }
    const play = async () => { try { video.playbackRate = rate; await video.play(); video.playbackRate = rate } catch (e) { if (e.name === 'NotAllowedError') { this.tapping = true; await tap(); this.tapping = false; if (!this.halt) { try { await video.play() } catch { broken = new Trouble('closed'); done() } } } } }

    let alive = true, moved = performance.now()
    const see = (time) => { if (!alive) return; moved = performance.now(); if (time >= to - 1e-3) return done(); take(time) }
    const byPicture = 'requestVideoFrameCallback' in HTMLVideoElement.prototype
    const loop = () => { if (!alive) return; if (byPicture) video.requestVideoFrameCallback((_, m) => { see(m.mediaTime); loop() }); else requestAnimationFrame(() => { if (!video.paused && !video.seeking) see(video.currentTime); loop() }) }
    const ended = () => done(), wrong = () => { broken = new Trouble('torn'); done() }
    const hide = () => { if (document.hidden) { this.asleep = !video.paused || this.held; video.pause() } else if (this.asleep && !this.halt) { this.asleep = false; moved = performance.now(); play() } }
    video.addEventListener('ended', ended); video.addEventListener('error', wrong); document.addEventListener('visibilitychange', hide)
    // A film that does not move any more must not hold anybody up.
    const guard = setInterval(() => { if (document.hidden || this.held || this.tapping) { moved = performance.now(); return } if (performance.now() - moved > 9000) done() }, 500)
    this.end = done
    try {
      video.pause()
      if (Math.abs(video.currentTime - from) > 0.01) { const there = once(video, ['seeked'], ['error'], 9000).catch(() => 0); video.currentTime = from; await there }
      loop()
      await play()
      await over
    } finally {
      alive = false; clearInterval(guard); video.pause()
      video.removeEventListener('ended', ended); video.removeEventListener('error', wrong); document.removeEventListener('visibilitychange', hide)
    }
    if (broken && taken < 20) throw broken
    return this.answer(celsius, last, taken)
  }
  stop() { this.halt = true; this.end?.() }

  // Small pictures of a short part, for the loop where light and bang come together: [{ time, canvas }].
  async cut(from, to, high = 270) {
    const { video } = this, k = Math.min(1, high / Math.min(this.wide, this.high)), width = Math.round(this.wide * k), height = Math.round(this.high * k), list = []
    const grab = (picture, time, turn = 0) => { if (list.length && time < list.at(-1).time + 0.024) return; const canvas = Object.assign(document.createElement('canvas'), { width, height }), g = canvas.getContext('2d', { alpha: false }); g.imageSmoothingQuality = 'high'; upright(g, picture, turn, width, height); list.push({ time, canvas }) }
    if (this.way) try { await take(this.file, this.info.video, this.way, from, to, (frame, time) => grab(frame, time, this.info.video.turn)); if (list.length) return list } catch (e) { console.info('The film is played instead:', e.message); list.length = 0 }
    let byPicture = 'requestVideoFrameCallback' in HTMLVideoElement.prototype
    // Safari gives pictures only of a film that stands on the page: so it stands there for a moment, too small to be seen.
    const away = !video.isConnected
    if (away) { video.classList.add('beside'); document.body.append(video) }
    const there = once(video, ['seeked'], ['error'], 9000).catch(() => 0)
    video.pause(); video.currentTime = Math.max(0, from); await there
    await new Promise(done => {
      const end = () => { over = true; clearTimeout(timer); video.removeEventListener('ended', end); video.pause(); done() }, timer = setTimeout(end, (to - from) * 2500 + 4000)
      // No news of a picture for a while, though the film runs? Then the clock of the film has to do.
      const next = () => {
        if (!byPicture) return requestAnimationFrame(() => step(video.currentTime))
        let came = false
        video.requestVideoFrameCallback((_, m) => { if (!came) { came = true; step(m.mediaTime) } })
        const start = video.currentTime; setTimeout(() => { if (over) return; if (!came && video.currentTime > start) { came = true; byPicture = false; step(video.currentTime) } else if (!came) { came = true; next() } }, 400)
      }
      let over = false
      const step = time => { if (over) return; if (time >= from - 0.02) grab(video, time); if (time >= to || video.ended) return end(); next() }
      video.addEventListener('ended', end); video.playbackRate = 1; next()
      video.play().catch(end)
    })
    if (away) { video.classList.remove('beside'); if (video.parentNode === document.body) video.remove() }
    return list
  }
  close() { this.closed = true; this.stop(); if (this.video.src === this.address) { this.video.pause(); this.video.removeAttribute('src'); this.video.load() } URL.revokeObjectURL(this.address) }
}

// Makes the small pictures for the finder.
class Eye {
  constructor(width, height) {
    const make = (w, h, more) => { const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = canvas.getContext('2d', { alpha: false, ...more }); g.imageSmoothingQuality = 'high'; return g }
    Object.assign(this, { width, height, make, small: make(width, height, { willReadFrequently: true }), steps: [] })
    // Where a browser shrinks only roughly, thin sparks would flicker: there the picture is halved step by step.
    this.rough = !('imageSmoothingQuality' in this.small)
  }
  look(picture, turn = 0) {
    const { width, height, small, steps, rough } = this
    if (rough) {
      const wide = picture.videoWidth || picture.displayWidth || picture.width, high = picture.videoHeight || picture.displayHeight || picture.height
      if (!steps.length) for (let w = (turn % 180 ? high : wide) / 2, h = (turn % 180 ? wide : high) / 2; w > width * 1.2; w /= 2, h /= 2) steps.push(this.make(Math.round(w), Math.round(h)))
    }
    let from = picture, t = turn
    for (const g of steps) { upright(g, from, t, g.canvas.width, g.canvas.height); from = g.canvas; t = 0 }
    upright(small, from, t, width, height)
    return small.getImageData(0, 0, width, height).data
  }
}

async function decode(bytes, rate) {
  const Offline = window.OfflineAudioContext ?? window.webkitOfflineAudioContext
  let room
  try { room = new Offline(1, 1, rate) } catch { room = new Offline(1, 1, 44100) }
  return new Promise((done, fail) => { const p = room.decodeAudioData(bytes, done, fail); p?.catch?.(() => 0) })
}
