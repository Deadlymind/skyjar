// The sound of a firework, computed from numbers: bang(48000, { kind, away, seed }) gives one channel of samples.
// away: metres. Far away means: duller (air swallows the high part), softer, with more echo from houses and hills.
// The delay (away / 343 seconds) is not in the samples: start them that much later than the light.
export const RISE = 0.75; // seconds: the way of a rocket up to its light
export const late = (away, celsius = 5) => away / (331.3 * Math.sqrt(1 + celsius / 273.15));

const random = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// One pole, low pass, twice: the simplest thing that sounds like distance.
function dull(x, rate, hertz) { const k = 1 - Math.exp((-2 * Math.PI * hertz) / rate); let a = 0, b = 0; for (let i = 0; i < x.length; i++) { a += k * (x[i] - a); b += k * (a - b); x[i] = b; } return x; }

export function bang(rate, { kind = "round", away = 300, seed = 1 } = {}) {
  const r = random(seed * 7919 + 13), long = kind === "crackling" ? 3.4 : kind === "willow" ? 3.2 : 2.6, n = Math.round(rate * long), out = new Float32Array(n), km = Math.max(0.03, away / 1000), low = 52 + 16 * r(), boom = Math.round(rate * 0.9);
  // The blow itself: a falling thump, a burst of noise, and a short hard edge. Small speakers cannot play the thump,
  // so about a third of the strength lies above 300 Hz.
  const blow = new Float32Array(boom); let turn = 0, last = 0;
  for (let i = 0; i < boom; i++) { const t = i / rate, f = low + 210 * Math.exp(-t * 34); turn += (2 * Math.PI * f) / rate; const body = Math.sin(turn) * Math.exp(-t * 6.2), noise = (r() * 2 - 1), rough = noise * Math.exp(-t * 16) * 1.5 + (last = last * 0.90 + noise * 0.10) * Math.exp(-t * 5.5) * 5.2, edge = Math.exp(-t * 420) * 1.3; blow[i] = Math.tanh((body * 0.62 + rough * 0.95 + edge) * 1.6) * Math.min(1, i / (rate * 0.0012)) * Math.min(1, (boom - i) / (rate * 0.08)); }
  dull(blow, rate, 900 + 5600 * Math.exp(-km * 2.2));
  const add = (what, at, gain) => { const s = Math.round(at * rate); for (let i = 0; i < what.length && s + i < n; i++) out[s + i] += what[i] * gain; };
  add(blow, 0, 1);
  // Echoes: every one later, softer and duller. A town far away answers longer than a burst right above.
  const answer = dull(Float32Array.from(blow), rate, 760), rest = 0.16 + 0.34 * Math.min(1, km); let at = 0.10 + 0.05 * r(); while (at < long - 0.9) { add(answer, at, rest * Math.exp(-at * 1.9) * (0.45 + 0.75 * r()) * (r() < 0.5 ? -1 : 1)); at += 0.045 + 0.13 * r(); }
  // What the sparks do afterwards.
  if (kind === "crackling") { const pops = new Float32Array(n); for (let k = 0; k < 230; k++) { const t0 = 0.95 + 1.25 * Math.pow(r(), 0.85), s = Math.round(t0 * rate), size = 0.25 + 0.75 * r() ** 2, m = Math.round(rate * (0.004 + 0.006 * r())); for (let i = 0; i < m && s + i < n; i++) pops[s + i] += (r() * 2 - 1) * Math.exp((-i / m) * 5) * size; } dull(pops, rate, 1500 + 7000 * Math.exp(-km * 2.4)); for (let i = 0; i < n; i++) out[i] += pops[i] * 0.95; }
  if (kind === "willow" || kind === "palm") { const hiss = new Float32Array(n); for (let i = 0; i < n; i++) { const t = i / rate; hiss[i] = (r() * 2 - 1) * Math.min(1, t / 0.35) * Math.exp(-Math.max(0, t - 0.35) * 1.5); } dull(hiss, rate, 1100 + 5200 * Math.exp(-km * 2.4)); for (let i = 0; i < n; i++) out[i] += hiss[i] * (kind === "willow" ? 0.10 : 0.05); }
  // No slow drift, the same loudness for every kind, a soft end.
  let x0 = 0, y0 = 0, top = 0; for (let i = 0; i < n; i++) { const y = out[i] - x0 + 0.9975 * y0; x0 = out[i]; y0 = y; out[i] = y; top = Math.max(top, Math.abs(y)); }
  const soft = 0.86 / top, end = Math.round(rate * 0.4); for (let i = 0; i < n; i++) out[i] *= soft * Math.min(1, (n - 1 - i) / end);
  return out;
}
// How loud next to each other: a burst 200 m away is full, one 1.5 km away about a quarter.
export const loud = (away) => Math.min(1, Math.pow(200 / Math.max(200, away), 0.7));

// Plays it in the browser. Call it from a tap (browsers allow sound only then). Returns a function that stops it.
let room = null;
export function play(burst, { away = 300, celsius = 5, after = 0, samples = null, rate = 48000 } = {}) {
  room ??= new (window.AudioContext ?? window.webkitAudioContext)(); room.resume?.(); const x = samples ?? bang(rate, { kind: burst.kind, away, seed: burst.seed ?? 1 }), b = room.createBuffer(1, x.length, rate); b.copyToChannel(x, 0);
  const s = room.createBufferSource(), g = room.createGain(); s.buffer = b; g.gain.value = samples ? 1 : loud(away); s.connect(g).connect(room.destination); s.start(room.currentTime + 0.02 + after + late(away, celsius)); return () => { try { s.stop(); } catch { /* over */ } };
}
