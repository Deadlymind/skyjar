// Everything that can be heard: the real bang of a burst out of the film, or a computed one when the
// film is not there any more. Always as late after the light as it was that evening.

import { bang, loud } from './bang.js'

let room = null, playing = []
// Browsers allow sound only after a tap: call this from one.
export function speaker() {
  if (!room) {
    room = new (window.AudioContext ?? window.webkitAudioContext)()
    if (navigator.audioSession) try { navigator.audioSession.type = 'playback' } catch { /* the silent switch of a phone stays as it is */ }
  }
  if (room.state !== 'running') room.resume?.()?.catch?.(() => 0)
  return room
}
// How much later than asked the sound leaves the loudspeaker.
export const lag = () => room ? Math.min(0.5, room.outputLatency || room.baseLatency || 0) : 0
export const hush = () => { for (const s of playing.splice(0)) try { s.stop() } catch { /* over already */ } }

// A part of the sound of the film from second `from` on, as loud as its loudest place allows.
export function piece(sound, rate, from, long, soft = 0.012) {
  const n = Math.max(1, Math.round(long * rate)), out = new Float32Array(n), at = Math.round(from * rate), edge = Math.max(1, Math.round(soft * rate))
  let top = 0
  for (let i = Math.max(0, -at), end = Math.min(n, sound.length - at); i < end; i++) { out[i] = sound[i + at]; const v = Math.abs(out[i]); if (v > top) top = v }
  const gain = top > 1e-5 ? Math.min(60, 0.9 / top) : 0
  for (let i = 0; i < n; i++) out[i] *= gain * Math.min(1, i / edge, (n - 1 - i) / edge)
  return out
}
export function buffer(samples, rate) { const b = room.createBuffer(1, samples.length, rate); b.copyToChannel(samples, 0); return b }

// Plays the bang of a jar. `film`: { sound, rate } as long as the film is open.
// `after`: seconds from now to the light. Returns the seconds from now to the bang.
export function playBang(burst, { film = null, after = 0 } = {}) {
  const ctx = speaker(), delay = burst.delay ?? 0.35, real = film?.sound && burst.delay != null
  // In a flat or a train people do not wait for ever: more than five seconds late is not kept.
  hush()
  const samples = real ? piece(film.sound, film.rate, burst.time + burst.delay - 0.03, 2.6, 0.02) : bang(44100, { kind: burst.kind, away: burst.distance ?? 300, seed: burst.seed }), rate = real ? film.rate : 44100
  const s = ctx.createBufferSource(), g = ctx.createGain(), when = Math.max(0, after + delay - (real ? 0.03 : 0))
  s.buffer = buffer(samples, rate); g.gain.value = real ? 0.95 : 0.35 + 0.65 * loud(burst.distance ?? 300)
  s.connect(g).connect(ctx.destination); s.start(ctx.currentTime + when)
  playing.push(s); s.onended = () => { playing = playing.filter(o => o !== s) }
  return after + delay
}
