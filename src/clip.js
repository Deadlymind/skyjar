import { say } from './words.js'

// A short film of what you paint, with sound, as an MP4 file that phones and other apps open.
// Two ways: picture by picture with exact times (WebCodecs; faster than real time, the page may even be in the background),
// and where the browser cannot do that, a recording in real time (MediaRecorder; MP4 or WebM; sound and picture there can be a tenth of a second apart).
//
//   const file = await film({ w: 720, h: 1280, seconds: 6, paint: (x, t) => { ... }, sound: audioBuffer, onstep: (k) => { ... }, signal, name: "my-evening" });
//
// paint(x, t) draws the picture at t seconds on the 2D context x. For a WebGL canvas: draw it, then x.drawImage(it, ...) in the same call.
// bits: how many bits for one pixel, 0.12; calm pictures need less (0.08), which makes smaller files.
// sound: an AudioBuffer (render it with an OfflineAudioContext) or nothing. Sizes that divide by 16 are the safest: 720 x 1280, 720 x 896, 1280 x 720.
// Errors: "cannot" (no way in this browser: offer a picture instead), "stopped" (your signal), "left" (real time only: the page went into the background).
const RATE = 48000, sizes = [["avc1.640028", "high"], ["avc1.4d0028", "main"], ["avc1.42e028", "base"]];
const rest = () => new Promise((ok) => { const c = new MessageChannel(); c.port1.onmessage = () => ok(); c.port2.postMessage(0); });

async function plan(w, h, rate, loud, bits = 0.12) {
  if (typeof VideoEncoder !== "function" || typeof VideoFrame !== "function" || (loud && typeof AudioEncoder !== "function")) return null;
  const ask = async (kind, want) => { try { return (await kind.isConfigSupported(want)).supported ? want : null; } catch { return null; } }; let video = null, audio = null;
  for (const [codec] of sizes) if ((video = await ask(VideoEncoder, { codec, width: w, height: h, framerate: rate, bitrate: Math.round(w * h * rate * bits), avc: { format: "avc" } }))) break;
  if (loud) for (const codec of ["mp4a.40.2", "opus"]) if ((audio = await ask(AudioEncoder, { codec, sampleRate: RATE, numberOfChannels: 2, bitrate: 160_000 }))) break;
  return video && (!loud || audio) ? { video, audio } : null;
}
const tapes = [["video/mp4;codecs=avc1.640028,mp4a.40.2", "mp4"], ["video/mp4;codecs=avc1.42E028,mp4a.40.2", "mp4"], ["video/mp4", "mp4"], ["video/webm;codecs=vp9,opus", "webm"], ["video/webm;codecs=vp8,opus", "webm"], ["video/webm", "webm"]];
const tapeOf = () => (typeof MediaRecorder === "function" && MediaRecorder.isTypeSupported && typeof HTMLCanvasElement.prototype.captureStream === "function" ? tapes.find(([type]) => MediaRecorder.isTypeSupported(type)) : null);
// "exact", "live" or "" (then do not offer a film).
export const canFilm = async (loud = true, w = 720, h = 1280) => ((await plan(w, h, 30, loud)) ? "exact" : tapeOf() ? "live" : "");

export async function film(o) {
  const all = { seconds: 6, rate: 30, name: "film", ...o, w: (o.w ?? 720) & ~1, h: (o.h ?? 1280) & ~1 }, way = all.way === "live" ? null : await plan(all.w, all.h, all.rate, !!all.sound, all.bits);
  if (way) { try { return await exact(all, way); } catch (e) { if (e.message === "stopped" || e.mine) throw e; } } // an encoder can fail on the way: then the other way
  return live(all);
}

async function exact({ w, h, seconds, rate, paint, sound, onstep, signal, name }, { video, audio }) {
  const canvas = Object.assign(document.createElement("canvas"), { width: w, height: h }), x = canvas.getContext("2d", { alpha: false }), count = Math.max(1, Math.round(seconds * rate)), half = count >> 1, shots = [], heard = []; let trouble = null, eye = null, ear = null, probe = null, last = performance.now();
  const see = new VideoEncoder({ output: (c, m) => { if (m?.decoderConfig) eye = m.decoderConfig; const b = new Uint8Array(c.byteLength); c.copyTo(b); shots.push({ b, at: c.timestamp, key: c.type === "key" }); }, error: (e) => (trouble = e) });
  try {
    see.configure(video);
    for (let i = 0; i < count; i++) {
      if (signal?.aborted) throw new Error("stopped"); if (trouble) throw trouble;
      try { await paint(x, i / rate); } catch (e) { e.mine = true; throw e; }
      const f = new VideoFrame(canvas, { timestamp: Math.round((i * 1e6) / rate), duration: Math.round(1e6 / rate) }); see.encode(f, { keyFrame: i % (rate * 2) === 0 || i === half }); f.close(); if (i === half) probe = x.getImageData(0, 0, w, h); onstep?.((0.95 * (i + 1)) / count);
      while (see.encodeQueueSize > 3 && !trouble) await Promise.race([new Promise((ok) => see.addEventListener("dequeue", ok, { once: true })), new Promise((ok) => setTimeout(ok, 50))]);
      if (performance.now() - last > 24) { await rest(); last = performance.now(); }
    }
    await see.flush(); if (trouble || !eye?.description || shots.length !== count) throw trouble ?? new Error("no picture"); eye.matrix = await rule(shots[half], eye, probe); probe = null;
  } finally { if (see.state !== "closed") see.close(); }
  if (sound) {
    const long = Math.round(seconds * RATE), out = new OfflineAudioContext(2, long, RATE), s = out.createBufferSource(); s.buffer = sound; s.connect(out.destination); s.start(); const pcm = await out.startRendering();
    const hear = new AudioEncoder({ output: (c, m) => { if (m?.decoderConfig) ear = m.decoderConfig; const b = new Uint8Array(c.byteLength); c.copyTo(b); heard.push({ b, long: audio.codec === "opus" ? Math.round(((c.duration ?? 20000) * RATE) / 1e6) : 1024 }); }, error: (e) => (trouble = e) });
    try { hear.configure(audio); for (let i = 0; i < long; i += 4800) { const n = Math.min(4800, long - i), data = new Float32Array(n * 2); for (const k of [0, 1]) data.set(pcm.getChannelData(k).subarray(i, i + n), k * n); const a = new AudioData({ format: "f32-planar", sampleRate: RATE, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round((i * 1e6) / RATE), data }); hear.encode(a); a.close(); } await hear.flush(); if (trouble || !heard.length) throw trouble ?? new Error("no sound"); } finally { if (hear.state !== "closed") hear.close(); }
  }
  onstep?.(1); return new File([pack({ w, h, rate, seconds, shots, eye, heard, ear, opus: audio?.codec === "opus" })], `${name}.mp4`, { type: "video/mp4" });
}

// By which rule did the browser turn colours into brightness? Firefox 162 names the wrong one (then reds get orange in every player),
// so one picture is opened again and its brightness compared with what was painted. null: cannot be said (a grey picture, for example), then we believe the browser.
const RULES = { smpte170m: [0.299, 0.114], bt709: [0.2126, 0.0722] }, light = ([r, g, b], [kr, kb]) => kr * r + (1 - kr - kb) * g + kb * b;
const mistaken = (c, a, b) => { const y = light(c, a), u = (c[2] - y) / (1 - a[1]), v = (c[0] - y) / (1 - a[0]), r = y + v * (1 - b[0]), q = y + u * (1 - b[1]); return [r, (y - b[0] * r - b[1] * q) / (1 - b[0] - b[1]), q].map((s) => Math.max(0, Math.min(255, s))); }; // painted with rule a, read with rule b
async function rule(shot, eye, { data, width, height }) {
  let seen = null, open = null; try {
    seen = await new Promise((ok, no) => { open = new VideoDecoder({ output: ok, error: no }); open.configure({ codec: eye.codec, codedWidth: width, codedHeight: height, description: eye.description }); open.decode(new EncodedVideoChunk({ type: "key", timestamp: 0, data: shot.b })); open.flush().catch(no); setTimeout(() => no(new Error("late")), 2000); });
    const kind = seen.format ?? "", planes = /^(I420|NV12)/.test(kind), named = eye.colorSpace?.matrix === "smpte170m" ? "smpte170m" : "bt709", other = named === "bt709" ? "smpte170m" : "bt709"; if (!planes && !/^(BGR|RGB)[AX]$/.test(kind)) return null;
    const b = new Uint8Array(seen.allocationSize()), [y] = await seen.copyTo(b), wide = !!(seen.colorSpace?.fullRange ?? eye.colorSpace?.fullRange), blue = kind.startsWith("B") ? 0 : 2; let right = 0, wrong = 0, n = 0; // how far from what we should see if the browser names the right rule, and if it names the wrong one
    for (let j = 9; j < height; j += 23) for (let i = 9; i < width; i += 19) { const k = (j * width + i) * 4, c = [data[k], data[k + 1], data[k + 2]]; n++;
      if (planes) { const v = b[y.offset + j * y.stride + i], say = (s) => (wide ? s : 16 + s * (219 / 255)); right += Math.abs(v - say(light(c, RULES[named]))); wrong += Math.abs(v - say(light(c, RULES[other]))); }
      else { const p = y.offset + j * y.stride + i * 4, got = [b[p + 2 - blue], b[p + 1], b[p + blue]], bad = mistaken(c, RULES[other], RULES[named]); for (const q of [0, 1, 2]) { right += Math.abs(got[q] - c[q]) / 3; wrong += Math.abs(got[q] - bad[q]) / 3; } } }
    return Math.abs(right - wrong) / n < 0.8 ? null : right < wrong ? named : other;
  } catch { return null; } finally { seen?.close?.(); if (open && open.state !== "closed") open.close(); }
}

// ---- The MP4 file itself (ISO 14496-12, -14, -15): boxes with a length, a name and content.
const u16 = (n) => [(n >>> 8) & 255, n & 255], u32 = (n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255], text = (s) => [...s].map((c) => c.charCodeAt(0)), none = (n) => new Array(n).fill(0), bytes = (d) => [...(d instanceof Uint8Array ? d : ArrayBuffer.isView(d) ? new Uint8Array(d.buffer, d.byteOffset, d.byteLength) : new Uint8Array(d))];
const box = (name, ...parts) => { const body = parts.flat(); return [...u32(body.length + 8), ...text(name), ...body]; }, full = (name, version, flags, ...parts) => box(name, [version, ...u32(flags).slice(1)], ...parts), MATRIX = [0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000].flatMap(u32);
const runs = (list) => { const out = []; for (const v of list) if (out.length && out.at(-1)[1] === v) out.at(-1)[0]++; else out.push([1, v]); return out; };
export function pack({ w, h, rate, seconds, shots, eye, heard, ear, opus }) {
  const UNIT = 512, scale = rate * UNIT, now = u32(Math.floor(Date.now() / 1000) + 2082844800), ms = Math.round(seconds * 1000), tracks = [], order = shots.map((s, i) => Math.round((s.at * scale) / 1e6) - i * UNIT), low = Math.min(0, ...order);
  const c = eye.colorSpace ?? {}, colour = { bt709: 1, bt470bg: 5, smpte170m: 6, "iec61966-2-1": 13, rgb: 0, bt2020: 9, "bt2020-ncl": 9 };
  const colr = box("colr", text("nclx"), u16(colour[c.primaries] ?? 1), u16(colour[c.transfer] ?? 13), u16(colour[eye.matrix ?? c.matrix] ?? 6), [c.fullRange ? 128 : 0]); globalThis.filmRule = [eye.matrix, c.matrix];
  tracks.push({ list: shots, id: 1, scale, long: shots.map(() => UNIT), total: shots.length * UNIT, skip: -low, kind: "vide", said: say('pictureTrack'), head: full("vmhd", 0, 1, none(8)), size: [...u32(w * 65536), ...u32(h * 65536)], loud: 0, entry: box("avc1", none(6), u16(1), none(16), u16(w), u16(h), u32(0x480000), u32(0x480000), none(4), u16(1), none(32), u16(24), [255, 255], box("avcC", bytes(eye.description)), colr), more: [full("stss", 0, 0, u32(shots.filter((s) => s.key).length), shots.flatMap((s, i) => (s.key ? u32(i + 1) : []))), order.some((v) => v !== low) ? full("ctts", 0, 0, (() => { const r = runs(order.map((v) => v - low)); return [...u32(r.length), ...r.flatMap(([n, v]) => [...u32(n), ...u32(v)])]; })()) : []] });
  if (heard.length) {
    const own = ear?.description ? bytes(ear.description) : null, tag = (id, body) => [id, body.length, ...body], first = opus ? (own ? own[10] | (own[11] << 8) : 312) : 0; // Opus says how much silence it puts in front; AAC: see lead()
    const special = opus ? box("dOps", [0, 2], u16(first), u32(RATE), [0, 0, 0]) : full("esds", 0, 0, tag(3, [0, 2, 0, ...tag(4, [0x40, 0x15, 0, 0, 0, ...u32(160_000), ...u32(160_000), ...tag(5, own ?? [0x11, 0x90])]), ...tag(6, [2])]));
    tracks.push({ list: heard, id: 2, scale: RATE, long: heard.map((s) => s.long), total: heard.reduce((a, s) => a + s.long, 0), skip: first, kind: "soun", said: say('soundTrack'), head: full("smhd", 0, 0, none(4)), size: none(8), loud: 0x100, entry: box(opus ? "Opus" : "mp4a", none(6), u16(1), none(8), u16(2), u16(16), none(4), u32(RATE * 65536), special), more: [] });
  }
  // Half a second of pictures, half a second of sound, and so on: the way players like to read it.
  const line = []; for (const t of tracks) { t.parts = []; let at = 0, k = -1; t.list.forEach((s, i) => { const half = Math.floor((at / t.scale) * 2); if (half !== k) { k = half; t.parts.push({ n: 0, size: 0, k, t, from: i }); } const p = t.parts.at(-1); p.n++; p.size += s.b.length; at += t.long[i]; }); line.push(...t.parts); } line.sort((a, b) => a.k - b.k || a.t.id - b.t.id);
  const start = box("ftyp", text("isom"), u32(512), text("isomiso2avc1mp41")), moov = () => box("moov", full("mvhd", 0, 0, now, now, u32(1000), u32(ms), u32(0x10000), u16(0x100), none(10), MATRIX, none(24), u32(tracks.length + 1)), ...tracks.map((t) => { const times = runs(t.long), per = runs(t.parts.map((p) => p.n)); let first = 1;
    return box("trak", full("tkhd", 0, 3, now, now, u32(t.id), none(4), u32(ms), none(8), none(2), u16(t.id - 1), u16(t.loud), none(2), MATRIX, t.size), box("edts", full("elst", 0, 0, u32(1), u32(ms), u32(t.skip), u32(0x10000))), box("mdia", full("mdhd", 0, 0, now, now, u32(t.scale), u32(t.total), u16(0x55c4), none(2)), full("hdlr", 0, 0, none(4), text(t.kind), none(12), text(t.said), [0]), box("minf", t.head, box("dinf", full("dref", 0, 0, u32(1), full("url ", 0, 1))), box("stbl", full("stsd", 0, 0, u32(1), t.entry), full("stts", 0, 0, u32(times.length), times.flatMap(([n, v]) => [...u32(n), ...u32(v)])), ...t.more, full("stsc", 0, 0, u32(per.length), per.flatMap(([n, v]) => { const e = [...u32(first), ...u32(v), ...u32(1)]; first += n; return e; })), full("stsz", 0, 0, u32(0), u32(t.list.length), t.list.flatMap((s) => u32(s.b.length))), full("stco", 0, 0, u32(t.parts.length), t.parts.flatMap((p) => u32(p.at ?? 0))))))); }));
  let at = start.length + moov().length + 8; for (const p of line) { p.at = at; at += p.size; } const head = [...start, ...moov()], size = at - head.length, out = new Uint8Array(at); out.set(head); out.set([...u32(size), ...text("mdat")], head.length); for (const p of line) { let k = p.at; for (let i = p.from; i < p.from + p.n; i++) { out.set(p.t.list[i].b, k); k += p.t.list[i].b.length; } } return out;
}

// ---- The other way: record in real time.
async function live({ w, h, seconds, rate, paint, sound, onstep, signal, name }) {
  const found = tapeOf(); if (!found) throw new Error("cannot"); const canvas = Object.assign(document.createElement("canvas"), { width: w, height: h }), x = canvas.getContext("2d", { alpha: false });
  canvas.setAttribute("aria-hidden", "true"); canvas.style.cssText = "position:fixed;right:0;bottom:0;width:2px;height:2px;opacity:.01;pointer-events:none"; document.body.append(canvas); // some browsers film only what is in the page
  const ctx = sound ? new AudioContext() : null, ear = ctx?.createMediaStreamDestination(), parts = [], stream = canvas.captureStream(rate); let tape, wake = 0;
  try {
    if (ctx) { await Promise.race([ctx.resume(), new Promise((ok) => setTimeout(ok, 500))]); const hush = ctx.createConstantSource(); hush.offset.value = 0; hush.connect(ear); hush.start(); for (const t of ear.stream.getAudioTracks()) stream.addTrack(t); }
    paint(x, 0); tape = new MediaRecorder(stream, { mimeType: found[0], videoBitsPerSecond: Math.round(w * h * rate * 0.16), audioBitsPerSecond: 160_000 }); tape.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); }; const over = new Promise((ok, no) => { tape.onstop = ok; tape.onerror = (e) => no(e.error ?? new Error("cannot")); }); over.catch(() => {});
    tape.start(500); await new Promise((ok) => { tape.onstart = ok; setTimeout(ok, 400); }); let zero = performance.now(); if (ctx) { const s = ctx.createBufferSource(); s.buffer = sound; s.connect(ear); s.start(); }
    await new Promise((ok, no) => {
      const out = (why) => { cancelAnimationFrame(wake); document.removeEventListener("visibilitychange", left); signal?.removeEventListener("abort", stop); why ? no(typeof why === "string" ? new Error(why) : why) : ok(); }, left = () => { if (document.hidden) out("left"); }, stop = () => out("stopped"); document.addEventListener("visibilitychange", left); signal?.addEventListener("abort", stop); if (document.hidden) return left(); if (signal?.aborted) return stop();
      const step = () => { const t = Math.min(seconds, (performance.now() - zero) / 1000); try { paint(x, t)?.catch?.(out); } catch (e) { out(e); return; } onstep?.(t / seconds); if (t < seconds) wake = requestAnimationFrame(step); else setTimeout(() => out(), 120); }; wake = requestAnimationFrame(step);
    }); tape.stop(); await over; const type = found[0].split(";")[0]; return new File(parts, `${name}.${found[1]}`, { type });
  } finally { if (tape && tape.state !== "inactive") tape.stop(); for (const t of stream.getTracks()) t.stop(); ctx?.close(); canvas.remove(); }
}

// Hands a picture, film or PDF to the visitor: the share sheet on phones, a download everywhere else. Call it straight from a click:
// after some seconds of work the first click is too old for Safari, so show the finished film with a button "Send it".
export async function give(file, { title, text: words, always } = {}) {
  if ((matchMedia("(pointer: coarse)").matches || always) && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title, text: words }); return "shared"; } catch (e) { if (e.name === "AbortError") return "closed"; } }
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(file), download: file.name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60_000); return "saved";
}
