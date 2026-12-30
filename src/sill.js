// A window sill at night with glass jars on it, and a small firework in each jar.
//   const sill = new Sill(canvas, { still }); sill.show([{ kind, colors, seed }]); sill.light(0); sill.hands()
// kinds: round, ring, willow, palm, crackling. A jar can also stand open and empty: sill.empty(0).
import * as THREE from "../vendor/three.module.min.js";
import { RISE } from "./bang.js";

const LIGHTS = 8, SPARKS = 460, SEGMENTS = 9;
// How each kind of firework moves: sparks, slowing, fall, life in seconds, length of the trail in seconds, thickness.
export const kinds = {
  round: { n: 420, slow: 2.6, fall: 0.10, life: 1.9, trail: 0.24, wide: 1.5, spread: 0.10 },
  ring: { n: 130, slow: 2.4, fall: 0.08, life: 1.8, trail: 0.20, wide: 1.8, spread: 0.03 },
  willow: { n: 230, slow: 2.0, fall: 0.27, life: 3.6, trail: 1.25, wide: 1.25, spread: 0.18 },
  palm: { n: 30, slow: 1.9, fall: 0.24, life: 2.7, trail: 0.85, wide: 3.4, spread: 0.12 },
  crackling: { n: 260, slow: 2.6, fall: 0.10, life: 2.5, trail: 0.20, wide: 1.3, spread: 0.14 },
};
// A burst opens fast and then hangs in the air: after 0.6 seconds its time runs slower.
const slowly = (t) => (t < 0.6 ? t : 0.6 + (t - 0.6) * 0.68), after = (t) => (t < 0.6 ? t : 0.6 + (t - 0.6) / 0.68);
export const lasts = (kind) => after((kinds[kind] ?? kinds.round).life); // seconds from the light to the last spark
const UP = new THREE.Vector3(0, 1, 0), R = 0.9, HEART = 1.18; // rocket time, reach inside the jar, height of the burst

const noise = /* glsl */ `
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }`;
// The room behind the viewer, as the glass sees it: a warm lamp at the right, a cool window with a cross at the left.
const room = /* glsl */ `
float box(vec2 p, vec2 c, vec2 h, float s) { vec2 d = smoothstep(h + s, h - s, abs(p - c)); return d.x * d.y; }
vec3 room(vec3 r, float blur) {
  float a = atan(r.x, r.z), e = asin(clamp(r.y, -1.0, 1.0));
  float w = box(vec2(a, e), vec2(-1.02, 0.30), vec2(0.30, 0.62), 0.05 + blur);
  w *= 1.0 - 0.85 * smoothstep(0.045 + blur, 0.02, abs(a + 1.02)); w *= 1.0 - 0.85 * smoothstep(0.05 + blur, 0.025, abs(e - 0.34));
  float l = box(vec2(a, e), vec2(1.06, 0.42), vec2(0.13, 0.40), 0.10 + blur);
  return vec3(0.50, 0.62, 0.95) * w * 0.95 + vec3(1.0, 0.74, 0.46) * l * 1.25 + vec3(0.05, 0.06, 0.12) * (0.6 + 0.4 * r.y);
}`;

// The jar as a turned shape: outside of the glass from the middle of the bottom to the rim.
const arc = (x, y, r, a, b, n) => Array.from({ length: n + 1 }, (_, i) => { const t = a + ((b - a) * i) / n; return [x + r * Math.cos(t), y + r * Math.sin(t)]; });
const outside = [[0, 0.03], [0.5, 0.02], [0.8, 0.0], ...arc(0.86, 0.14, 0.14, -Math.PI / 2, 0, 8), [1.0, 0.4], [1.0, 0.9], [1.0, 1.4], [1.0, 1.78], ...arc(0.78, 1.8, 0.22, 0, Math.PI / 2.3, 10), [0.822, 2.05], [0.80, 2.1], [0.80, 2.14], [0.835, 2.17], [0.80, 2.2], [0.80, 2.24], [0.835, 2.27], [0.80, 2.3], [0.80, 2.34], ...arc(0.80, 2.375, 0.035, -Math.PI / 2, Math.PI / 2, 6)];
const lidLine = [[0.86, 0.0], [0.9, 0.0], [0.905, 0.015], [0.89, 0.03], [0.885, 0.17], [0.86, 0.205], [0.78, 0.235], [0.6, 0.25], [0, 0.255]];
const turned = (line, n = 96) => new THREE.LatheGeometry(line.map(([x, y]) => new THREE.Vector2(x, y)), n);

function random(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const linear = (hex) => new THREE.Color(hex);

// The city far away, out of focus, and the frame of the window. Painted once.
function city(w, h, seed = 7) {
  const c = Object.assign(document.createElement("canvas"), { width: w, height: h }), x = c.getContext("2d"), r = random(seed);
  const sky = x.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, "#070b1d"); sky.addColorStop(0.45, "#0d1534"); sky.addColorStop(0.72, "#1c2350"); sky.addColorStop(0.84, "#3a2f58"); sky.addColorStop(0.92, "#2a2347"); sky.addColorStop(1, "#14142e");
  x.fillStyle = sky; x.fillRect(0, 0, w, h);
  const warm = ["255,190,110", "255,214,160", "255,150,80", "255,235,205", "170,205,255", "255,96,80", "120,220,200"];
  x.globalCompositeOperation = "lighter";
  for (let i = 0; i < 34; i++) { const px = r() * w, py = h * (0.80 + 0.13 * r()), s = h * (0.05 + 0.10 * r()), g = x.createRadialGradient(px, py, 0, px, py, s); g.addColorStop(0, `rgba(${warm[Math.floor(r() * 4)]},0.10)`); g.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = g; x.fillRect(px - s, py - s, 2 * s, 2 * s); }
  for (let i = 0; i < 230; i++) {
    const deep = r(), px = r() * w, py = h * (0.905 - 0.25 * Math.pow(r(), 1.9) * (0.4 + deep)), s = h * (0.008 + 0.021 * deep * deep), a = 0.10 + 0.34 * r(), ink = warm[Math.floor(Math.pow(r(), 1.3) * warm.length)];
    const g = x.createRadialGradient(px, py, 0, px, py, s); g.addColorStop(0, `rgba(${ink},${a * 0.72})`); g.addColorStop(0.78, `rgba(${ink},${a * 0.86})`); g.addColorStop(0.92, `rgba(${ink},${a})`); g.addColorStop(1, `rgba(${ink},0)`);
    x.fillStyle = g; x.beginPath(); x.arc(px, py, s, 0, 7); x.fill();
  }
  x.globalCompositeOperation = "source-over";
  return c;
}

const spark = /* glsl */ `
uniform float t, life, slow, fall, reach, trail, wide, ring; uniform vec2 size; uniform vec3 c1, c2; uniform float crackle;
attribute vec3 dir; attribute vec4 seed; attribute vec2 strip; varying vec3 vInk; varying float vAcross; varying float vGlow;
vec3 place(float s) { float e = 1.0 - exp(-slow * s); vec3 p = dir * reach * e; p.y -= fall * (s - e / slow); float far = length(p.xz); if (far > 0.90) p.xz *= 0.90 / far; p.y = max(p.y, -1.06); return p; }
float glow(float s) { float age = s / (life * (0.78 + 0.34 * seed.x)); float g = smoothstep(1.0, 0.55, age); g *= mix(1.0, 0.45 + 0.75 * step(0.5, fract(sin(floor(s * 31.0) * 12.9 + seed.y * 78.2) * 43758.5)), smoothstep(0.5, 0.9, age)); return g; }
vec3 ink(float s) { float age = clamp(s / life, 0.0, 1.0); vec3 c = mix(c1, c2, smoothstep(0.28 + 0.2 * seed.z, 0.62 + 0.2 * seed.z, age)); return mix(vec3(1.0, 0.93, 0.78), c, smoothstep(0.0, 0.13, s)); }`;

export class Sill {
  constructor(canvas, { still = false, fixed = null, landscape = null } = {}) { // fixed: { w, h, high, only, lift } for pictures of a given size, see photo()
    this.landscape = landscape;
    this.canvas = canvas; this.still = still; this.fixed = fixed; this.jars = []; this.clock = 0; this.wake = 0;
    const g = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
    g.outputColorSpace = THREE.LinearSRGBColorSpace; g.autoClear = false; THREE.ColorManagement.enabled = false;
    this.scene = new THREE.Scene(); this.behind = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(24, 1, 0.5, 60);
    this.target = new THREE.WebGLRenderTarget(8, 8, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.shared = { size: { value: new THREE.Vector2(1, 1) }, behind: { value: this.target.texture }, lights: { value: Array.from({ length: LIGHTS * 3 }, () => new THREE.Vector4(0, 0, 0, 0)) }, inks: { value: Array.from({ length: 3 }, () => new THREE.Vector3()) }, spots: { value: Array.from({ length: 3 }, () => new THREE.Vector3(99, 0, 1)) }, world: { value: new THREE.Matrix4() }, eye: { value: new THREE.Vector3() } };
    this.#window(); this.#sill();
    this.tick = this.tick.bind(this); this.seen = true;
    new IntersectionObserver(([e]) => { this.seen = e.isIntersecting; if (this.seen) this.go(); }).observe(canvas);
    document.addEventListener("visibilitychange", () => this.go());
  }
  #window() {
    const map = new THREE.CanvasTexture(this.landscape ?? city(3072, 768)); map.colorSpace = THREE.NoColorSpace; map.generateMipmaps = false; map.minFilter = THREE.LinearFilter;
    const m = this.wall = new THREE.ShaderMaterial({ depthWrite: false, depthTest: false, uniforms: { map: { value: map }, hush: { value: 0 }, look: { value: new THREE.Vector4(1, 1, 0, 0) }, bar: { value: new THREE.Vector4(0.7, 0.02, 0.2, 0.02) }, foot: { value: 0.3 }, ...this.shared, haze: { value: Array.from({ length: 3 }, () => new THREE.Vector3(0, 0, 0)) } },
      vertexShader: `varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0.999, 1.0); }`,
      fragmentShader: `${noise} varying vec2 v; uniform sampler2D map; uniform vec4 look, bar; uniform float foot, hush; uniform vec2 size; uniform vec3 inks[3]; uniform vec3 haze[3];
        void main() {
          vec2 u = vec2((v.x - 0.5) * look.x + look.z, clamp((v.y - foot) / (1.0 - foot), 0.0, 1.0));
          vec3 c = texture2D(map, u).rgb; float k = size.x / size.y; c = mix(c, vec3(0.045, 0.062, 0.150) * (0.55 + 0.75 * smoothstep(0.35, 0.9, 1.0 - u.y)), hush * smoothstep(0.50, 0.30, v.x));
          for (int i = 0; i < 3; i++) { vec2 d = (v - haze[i].xy) * vec2(k, 1.0); c += inks[i] * haze[i].z * (0.16 * exp(-dot(d, d) * 14.0) + 0.05 * exp(-dot(d, d) * 2.6)); }
          float x = (v.x - bar.x) * k, y = v.y - bar.z, up = smoothstep(bar.y + 0.006, bar.y - 0.006, abs(x)), across = smoothstep(bar.w + 0.006, bar.w - 0.006, abs(y));
          vec3 wood = vec3(0.118, 0.136, 0.232); vec3 post = wood * (0.72 + 0.9 * smoothstep(0.35, -1.0, x / bar.y)) , rail = wood * (0.70 + 0.8 * smoothstep(0.2, -1.0, y / bar.w));
          for (int i = 0; i < 3; i++) { vec2 d = (v - haze[i].xy) * vec2(k, 1.0); post += inks[i] * haze[i].z * 0.30 * exp(-dot(d, d) * 5.0); rail += inks[i] * haze[i].z * 0.16 * exp(-dot(d, d) * 5.0); }
          c = mix(c, rail, across); c = mix(c, post, up);
          c *= 1.0 - 0.35 * smoothstep(0.5, 1.15, length((v - vec2(0.55, 0.45)) * vec2(0.9, 1.0)));
          gl_FragColor = vec4(c + (hash(v * size) - 0.5) / 255.0 * 2.0, 1.0);
        }` });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); quad.frustumCulled = false; quad.renderOrder = -10; this.scene.add(quad);
    const twin = quad.clone(); this.behind.add(twin);
  }
  #sill() {
    // The board: its top, a rounded front edge and the front. White paint in the dark.
    const line = [[-3.2, 0], [1.9, 0]]; for (let i = 1; i <= 10; i++) { const a = (i / 10) * Math.PI / 2; line.push([1.9 + 0.16 * Math.sin(a), -0.16 + 0.16 * Math.cos(a)]); } line.push([2.06, -0.5], [2.06, -4]);
    const p = [], n = [], index = []; line.forEach(([z, y], i) => { const [z0, y0] = line[Math.max(0, i - 1)], [z1, y1] = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(z1 - z0, y1 - y0); for (const x of [-30, 30]) { p.push(x, y, z); n.push(0, (z1 - z0) / l, -(y1 - y0) / l); } if (i) { const k = i * 2; index.push(k - 2, k, k - 1, k, k + 1, k - 1); } });
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3)); g.setIndex(index);
    const m = this.board = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: this.shared, defines: { LIGHTS },
      vertexShader: `varying vec3 p, n; void main() { p = position; n = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `${noise} varying vec3 p, n; uniform vec3 eye; uniform vec4 lights[LIGHTS * 3]; uniform vec3 inks[3]; uniform vec3 spots[3];
        void main() {
          vec3 N = normalize(n), V = normalize(eye - p), H = reflect(-V, N); float grain = soft(vec2(p.x * 3.0, p.z * 46.0)) * 0.6 + soft(vec2(p.x * 9.0, p.z * 140.0)) * 0.4;
          N = normalize(N + vec3(0.0, 0.0, (grain - 0.5) * 0.05));
          // Night light from the window (behind), a little warm light from the room (in front).
          float back = smoothstep(2.0, -3.0, p.z); vec3 c = vec3(0.86, 0.86, 0.90) * (vec3(0.185, 0.195, 0.275) * (0.42 + 0.95 * back) * max(N.y, 0.0) + vec3(0.215, 0.205, 0.300) * pow(max(N.z, 0.0), 1.2) * (0.50 + 0.85 * smoothstep(-0.42, -0.02, p.y)) + vec3(0.055, 0.053, 0.070));
          c += vec3(0.10, 0.12, 0.24) * pow(max(dot(H, normalize(vec3(0.0, 0.32, -1.0))), 0.0), 10.0) * N.y * (0.8 + 0.4 * grain);
          c *= 0.90 + 0.16 * grain;
          for (int j = 0; j < 3; j++) {
            vec2 d = p.xz - spots[j].xy; float r = length(d) / spots[j].z, a = atan(d.x, d.y);
            float under = 0.40 + 0.60 * (smoothstep(0.80, 1.30, r) * 0.55 + 0.45 * smoothstep(0.9, 2.6, r)); c *= mix(1.0, under, step(-0.01, p.y) * step(spots[j].x, 90.0));
            vec3 sum = vec3(0.0), shine = vec3(0.0);
            for (int i = 0; i < LIGHTS; i++) { vec4 L = lights[j * LIGHTS + i]; vec3 q = L.xyz - p; float l2 = dot(q, q); vec3 u = q / sqrt(l2); sum += max(dot(N, u), 0.0) * L.w / (0.45 + l2); shine += pow(max(dot(H, u), 0.0), 46.0) * L.w * 0.30; }
            // Thick glass bends light into rings around the foot of the jar.
            float w = 0.75 + 0.45 * sin(a * 3.0 + 1.0) * sin(a * 7.0 + float(j)); float rings = exp(-pow((r - 1.17) / 0.045, 2.0)) * 0.9 + exp(-pow((r - 1.42 - 0.05 * sin(a * 2.0)) / 0.09, 2.0)) * 0.42 + exp(-pow((r - 1.85 - 0.10 * cos(a * 2.0)) / 0.17, 2.0)) * 0.20;
            float power = lights[j * LIGHTS].w; c += inks[j] * (sum * 0.40 * mix(0.35, 1.0, smoothstep(0.95, 1.6, r)) + shine * 0.55 * smoothstep(0.96, 1.1, r) + rings * w * power * 0.46 * N.y) * vec3(0.95, 0.97, 1.0);
          }
          float top = max(c.r, max(c.g, c.b)); c *= (1.0 - exp(-1.15 * top)) / max(top, 1e-4) * 1.04;
          gl_FragColor = vec4(c + (hash(gl_FragCoord.xy) - 0.5) / 255.0 * 1.5, 1.0);
        }` });
    this.scene.add(new THREE.Mesh(g, m)); this.behind.add(new THREE.Mesh(g, m));
  }
  // One jar with everything that belongs to it.
  #jar(slot) {
    const group = new THREE.Group(), own = { slot: { value: slot } }, uniforms = { ...this.shared, ...own }, defines = { LIGHTS, SLOT: slot };
    const vertex = `varying vec3 p, n, o; void main() { o = position; vec4 w = modelMatrix * vec4(position, 1.0); p = w.xyz; n = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;
    const head = `${noise} ${room} varying vec3 p, n, o; uniform vec3 eye; uniform vec2 size; uniform sampler2D behind; uniform mat4 world; uniform vec4 lights[LIGHTS * 3]; uniform vec3 inks[3];
      vec3 glints(vec3 H, float tight, float wide) { vec3 s = vec3(0.0); for (int i = 0; i < LIGHTS; i++) { vec4 L = lights[SLOT * LIGHTS + i]; vec3 q = L.xyz - p; float l = length(q), d = max(dot(H, q / l), 0.0); s += (pow(d, tight) * 0.9 + pow(d, wide) * 0.10) * L.w / (0.35 + l * l) * inks[SLOT]; } return s; }`;
    const glass = turned(outside);
    // What stands behind, bent by the glass.
    const bend = new THREE.Mesh(glass, new THREE.ShaderMaterial({ uniforms, defines, vertexShader: vertex, fragmentShader: `${head}
      void main() { vec3 N = normalize(n), V = normalize(eye - p); float f = clamp(dot(N, V), 0.0, 1.0), e = 1.0 - f; vec3 side = (world * vec4(N, 0.0)).xyz; vec2 u = gl_FragCoord.xy / size;
        float push = 0.018 * e + 0.17 * pow(e, 3.2); u += -side.xy * push * vec2(size.y / size.x, 1.0);
        float foot = smoothstep(0.20, 0.03, o.y); u.y += foot * 0.03 * sin(o.x * 7.0); vec3 c = texture2D(behind, clamp(u, 0.0, 1.0)).rgb;
        c *= mix(vec3(0.90, 0.94, 0.95), vec3(0.42, 0.50, 0.55), smoothstep(0.45, 0.95, e)); c *= 1.0 - 0.38 * foot; gl_FragColor = vec4(c, 1.0); }` })); bend.renderOrder = 1; group.add(bend);
    // The far wall of the glass: faint lines and the reflections of the sparks.
    const far = new THREE.Mesh(glass, new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms, defines, vertexShader: vertex, fragmentShader: `${head}
      void main() { vec3 N = -normalize(n), V = normalize(eye - p), H = reflect(-V, N); float e = 1.0 - clamp(dot(N, V), 0.0, 1.0); vec3 c = room(H, 0.06) * (0.03 + 0.35 * pow(e, 4.0));
        c += glints(H, 320.0, 9.0) * (0.42 + 1.9 * pow(e, 2.0)); c += inks[SLOT] * lights[SLOT * LIGHTS].w * (0.05 + 0.5 * pow(e, 6.0)); c += vec3(0.30, 0.42, 0.62) * exp(-pow((e - 0.93) / 0.035, 2.0)) * 0.30; gl_FragColor = vec4(c, 0.0); }` })); far.renderOrder = 2; group.add(far);
    group.add(...this.#sparks(slot, own));
    // The near wall: bright and dark lines at the edge, the room in it, light in the thick foot, the rim and the thread.
    const near = new THREE.Mesh(glass, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthFunc: THREE.LessEqualDepth, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms, defines, vertexShader: vertex, fragmentShader: `${head}
      void main() { vec3 N = normalize(n), V = normalize(eye - p), H = reflect(-V, N); float e = 1.0 - clamp(dot(N, V), 0.0, 1.0), F = 0.04 + 0.96 * pow(e, 5.0); float power = lights[SLOT * LIGHTS].w; vec3 ink = inks[SLOT];
        vec3 c = room(H, 0.0) * (0.17 + 0.9 * F); float a = 0.0;
        float dark = smoothstep(0.55, 0.74, e) * (1.0 - smoothstep(0.76, 0.88, e)), line = smoothstep(0.80, 0.90, e) * (1.0 - smoothstep(0.93, 0.995, e)), body = smoothstep(0.30, 0.5, o.y) * (1.0 - smoothstep(1.7, 1.9, o.y));
        a += dark * 0.42 * (0.5 + 0.5 * body); c += vec3(0.42, 0.56, 0.86) * line * (0.42 + 0.25 * soft(vec2(o.y * 2.0, 3.0))); c += ink * power * (line * (0.35 + 0.75 * soft(vec2(o.y * 3.1, atan(o.x, o.z) * 2.0))) + dark * 0.08);
        float foot = smoothstep(0.19, 0.10, o.y); c += foot * (vec3(0.10, 0.14, 0.24) * (0.4 + 0.6 * smoothstep(0.2, 0.9, e)) + ink * power * (0.55 * exp(-pow((o.y - 0.135) / 0.028, 2.0)) + 0.75 * exp(-pow((o.y - 0.045) / 0.030, 2.0)) * (0.5 + 0.5 * sin(atan(o.x, o.z) * 9.0 + 2.0 * sin(atan(o.x, o.z) * 4.0)))));
        a += foot * 0.16; float neck = smoothstep(1.98, 2.06, o.y); c += neck * (ink * power * 0.30 * pow(e, 1.5) + room(H, 0.05) * 0.22); c += glints(H, 90.0, 5.0) * 0.14;
        gl_FragColor = vec4(c, clamp(a, 0.0, 1.0)); }` })); near.renderOrder = 5; group.add(near);
    // The lid: brushed brass, a milled edge.
    const lid = new THREE.Mesh(turned(lidLine), new THREE.ShaderMaterial({ transparent: true, uniforms, defines, vertexShader: vertex, fragmentShader: `${head}
      void main() { float a = atan(o.x, o.z); vec3 N = normalize(n); float edge = smoothstep(0.03, 0.05, o.y) * (1.0 - smoothstep(0.155, 0.175, o.y)); vec3 T = normalize(vec3(N.z, 0.0, -N.x) + 1e-5); N = normalize(N + T * edge * 0.20 * sin(a * 84.0)); vec3 V = normalize(eye - p), H = reflect(-V, N);
        float scratch = soft(vec2(length(o.xz) * 90.0, a * 3.0)) * 0.5 + soft(vec2(o.y * 160.0, a * 5.0)) * 0.5; vec3 brass = mix(vec3(0.80, 0.60, 0.33), vec3(0.93, 0.76, 0.48), scratch);
        float lamp = max(dot(N, normalize(vec3(0.75, 0.55, 0.70))), 0.0), moon = max(dot(N, normalize(vec3(-0.85, 0.35, 0.25))), 0.0); vec3 c = brass * (vec3(0.085, 0.085, 0.125) + vec3(1.0, 0.80, 0.56) * (0.24 * lamp + 0.55 * pow(lamp, 9.0)) + vec3(0.42, 0.52, 0.86) * (0.16 * moon + 0.42 * pow(moon, 7.0)) + room(H, 0.30) * 0.40 + vec3(0.26, 0.30, 0.52) * pow(1.0 - max(dot(N, V), 0.0), 3.0) * 0.7); c *= 0.82 + 0.30 * scratch; c *= 1.0 - 0.55 * smoothstep(0.03, 0.0, o.y); c += inks[SLOT] * brass * lights[SLOT * LIGHTS].w * 0.55 * smoothstep(0.05, 0.0, o.y); gl_FragColor = vec4(c, 1.0); }` }));
    lid.renderOrder = 6; group.add(lid); this.scene.add(group);
    // A paper tag on a thread around the neck. The words on it are painted by tag().
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.5, 12, 1), new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, depthTest: false, uniforms: { ...uniforms, map: { value: null } }, defines, vertexShader: `varying vec2 q; ${vertex.replace("vec4 w =", "q = uv; vec3 bent = position; bent.z += 0.05 * cos(position.x * 3.4); vec4 w =").replace("vec4(position, 1.0); p", "vec4(bent, 1.0); p")}`, fragmentShader: `${head} uniform sampler2D map; varying vec2 q;
      void main() { vec4 m = texture2D(map, q); if (!gl_FrontFacing) m.rgb = vec3(0.93, 0.91, 0.86) * (0.97 + 0.03 * soft(q * vec2(60.0, 9.0))); vec3 c = m.rgb * (vec3(0.70, 0.66, 0.66) * (0.92 + 0.16 * q.y) + inks[SLOT] * lights[SLOT * LIGHTS].w * 0.34); gl_FragColor = vec4(c, m.a); }` }));
    const swing = new THREE.Group(), hole = -0.298; paper.renderOrder = 8; paper.position.set(-hole, 0, 0); paper.visible = false; swing.rotation.set(0.02, 0.42, -0.10); swing.position.set(0.70, 1.52, 0.92).add(new THREE.Vector3(hole, 0, 0).applyEuler(swing.rotation)); swing.add(paper);
    const line = [[0.84, 2.09, 0.15], [0.80, 2.05, 0.52], [0.66, 1.98, 0.80], [0.50, 1.86, 0.98], [0.42, 1.74, 1.05]].map((v) => new THREE.Vector3(...v));
    const thread = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), 24, 0.0075, 5), new THREE.MeshBasicMaterial({ color: 0xb9a98f, transparent: true, depthTest: false })); thread.renderOrder = 7; thread.visible = false; group.add(thread, swing);
    return { group, lid, slot, paper, thread, swing, turn: 0, push: 0, open: 0, to: 0, tilt: 0, sway: 0, flip: null, held: false };
  }
  // Writes on the tag of a jar: tag(0, "640 m", "away"). Nothing: no tag.
  tag(slot, big, small = "", third = "") {
    const jar = this.jars[slot]; if (!jar) return; jar.paper.visible = jar.thread.visible = !!big; if (!big) return this.draw();
    const c = Object.assign(document.createElement("canvas"), { width: 780, height: 500 }), x = c.getContext("2d"), r = random(slot + 5);
    x.fillStyle = "#f4efe3"; x.beginPath(); x.moveTo(96, 24); x.lineTo(730, 24); x.quadraticCurveTo(756, 24, 756, 50); x.lineTo(756, 450); x.quadraticCurveTo(756, 476, 730, 476); x.lineTo(96, 476); x.lineTo(24, 390); x.lineTo(24, 110); x.closePath(); x.fill();
    x.save(); x.clip(); for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(120,96,60,${0.02 + 0.05 * r()})`; x.fillRect(r() * 780, r() * 500, 2 + r() * 26, 1); } const edge = x.createLinearGradient(0, 0, 0, 500); edge.addColorStop(0, "rgba(255,255,255,0.35)"); edge.addColorStop(0.2, "rgba(255,255,255,0)"); edge.addColorStop(1, "rgba(110,84,50,0.16)"); x.fillStyle = edge; x.fillRect(0, 0, 780, 500); x.restore();
    x.globalCompositeOperation = "destination-out"; x.beginPath(); x.arc(92, 250, 20, 0, 7); x.fill(); x.globalCompositeOperation = "source-over"; x.strokeStyle = "#b98d4c"; x.lineWidth = 9; x.beginPath(); x.arc(92, 250, 25, 0, 7); x.stroke();
    x.fillStyle = "#1a2145"; x.textAlign = "left"; const fit = (text, s, least) => { for (;; s -= 6) { x.font = `600 ${s}px Outfit, sans-serif`; if (x.measureText(text).width <= 570 || s <= least) return s; } };
    let s = fit(big, 172, 60), rows = [big];
    // A long name stands in two lines, broken where both become about the same.
    if (s < 104 && /\S \S/.test(big)) { const parts = big.split(" "), two = parts.slice(1).map((_, i) => [parts.slice(0, i + 1).join(" "), parts.slice(i + 1).join(" ")]).sort((a, b) => Math.max(...a.map((r) => x.measureText(r).width)) - Math.max(...b.map((r) => x.measureText(r).width)))[0]; rows = two; s = Math.min(...two.map((r) => fit(r, 124, 44))); third = null; }
    x.font = `600 ${s}px Outfit, sans-serif`; const low = rows.length > 1 ? 268 : third ? 218 : small ? 268 : 310; rows.forEach((r, i) => x.fillText(r, 150, low - (rows.length - 1 - i) * s * 1.04, 590)); const line = (text, y, z) => { do { x.font = `400 ${z}px Outfit, sans-serif`; z -= 3; } while (x.measureText(text).width > 580 && z > 40); x.fillText(text, 154, y, 590); }; if (small) line(small, third ? 322 : 392, third ? 84 : 92); if (third) { x.fillStyle = "#4a5274"; line(third, 418, 64); }
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.NoColorSpace; map.anisotropy = 4; jar.paper.material.uniforms.map.value?.dispose(); jar.paper.material.uniforms.map.value = map; this.draw();
  }
  #sparks(slot) {
    const uniforms = { size: this.shared.size, t: { value: -9 }, life: { value: 2 }, slow: { value: 2.5 }, fall: { value: 0.1 }, reach: { value: R }, trail: { value: 0.2 }, wide: { value: 1.5 }, ring: { value: 0 }, crackle: { value: 0 }, c1: { value: new THREE.Vector3(1, 0.6, 0.2) }, c2: { value: new THREE.Vector3(1, 0.3, 0.1) }, unit: { value: 1 } };
    const strip = [], index = []; for (let i = 0; i <= SEGMENTS; i++) { strip.push(i / SEGMENTS, -1, i / SEGMENTS, 1); if (i) { const k = i * 2; index.push(k - 2, k - 1, k, k - 1, k + 1, k); } }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(strip.length / 2 * 3), 3)); g.setAttribute("strip", new THREE.Float32BufferAttribute(strip, 2)); g.setIndex(index);
    const dir = new THREE.InstancedBufferAttribute(new Float32Array(SPARKS * 3), 3), seed = new THREE.InstancedBufferAttribute(new Float32Array(SPARKS * 4), 4); g.setAttribute("dir", dir); g.setAttribute("seed", seed); g.instanceCount = 0;
    const look = { transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms };
    const lines = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...look, vertexShader: `${spark} uniform float unit;
      void main() { float s = max(t - seed.w * 0.03, 0.0), back = trail * strip.x * smoothstep(0.0, 0.25, s), s0 = max(s - back, 0.0); vec3 a = place(s0), b = place(max(s0 - 0.02, 0.0)); if (s0 < 0.021) b = a - dir * 0.01;
        vec4 A = projectionMatrix * modelViewMatrix * vec4(a, 1.0), B = projectionMatrix * modelViewMatrix * vec4(b, 1.0); vec2 d = (A.xy / A.w - B.xy / B.w) * size; d = length(d) < 1e-4 ? vec2(0.0, 1.0) : normalize(d); float g = glow(s) * step(0.0, t);
        float w = wide * unit * (1.0 - 0.72 * strip.x) * (0.55 + 0.45 * g); A.xy += vec2(-d.y, d.x) * strip.y * w / size * 2.0 * A.w; vAcross = strip.y; vInk = ink(s0); float deep = 0.62 + 0.38 * smoothstep(-0.8, 0.8, (modelViewMatrix * vec4(a, 1.0)).z - (modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0)).z); vGlow = g * pow(1.0 - strip.x, 1.35) * deep; gl_Position = A; }`,
      fragmentShader: `varying vec3 vInk; varying float vAcross, vGlow; void main() { float c = 1.0 - vAcross * vAcross; gl_FragColor = vec4((vInk * c + vec3(0.75) * pow(c, 5.0) * vGlow * 0.6) * vGlow, 1.0); }` })); lines.renderOrder = 3; lines.frustumCulled = false;
    const h = new THREE.InstancedBufferGeometry(); h.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); h.setIndex([0, 1, 2, 0, 2, 3]); h.setAttribute("dir", dir); h.setAttribute("seed", seed); h.instanceCount = 0;
    const heads = new THREE.Mesh(h, new THREE.ShaderMaterial({ ...look, vertexShader: `${spark.replace("attribute vec2 strip;", "")} uniform float unit; varying vec2 q;
      void main() { float s = max(t - seed.w * 0.03, 0.0); vec4 A = projectionMatrix * modelViewMatrix * vec4(place(s), 1.0); float g = glow(s) * step(0.0, t); float pop = crackle * step(0.86, fract(sin(floor(s * 17.0 + seed.x * 9.0) * 91.7 + seed.y * 311.0) * 4375.5)) * smoothstep(0.85, 1.15, s) * smoothstep(life * 1.05, life * 0.7, s);
        float w = unit * (8.5 + 1.2 * wide) * (0.5 + 0.5 * g) * (1.0 + pop * 0.9); A.xy += position.xy * w / size * 2.0 * A.w; q = position.xy; vInk = mix(ink(s), vec3(1.0, 0.95, 0.82), pop); vGlow = max(g, pop * 1.6); vAcross = 0.0; gl_Position = A; }`,
      fragmentShader: `varying vec3 vInk; varying float vAcross, vGlow; varying vec2 q; void main() { float r = dot(q, q); float g = exp(-r * 4.5) * 0.17 + exp(-r * 44.0) * 0.9; gl_FragColor = vec4(vInk * (g - 0.0019) * vGlow, 1.0); }` })); heads.renderOrder = 4; heads.frustumCulled = false;
    // The rocket on its way up, the flash, and the light that hangs in the jar.
    const flash = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { ...uniforms, power: { value: 0 }, tone: { value: new THREE.Vector3() }, rocket: { value: -1 } },
      vertexShader: `varying vec2 q; void main() { q = position.xy * vec2(0.97, 1.16); vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); c.xy += q * length(modelMatrix[0].xyz); gl_Position = projectionMatrix * c; }`,
      fragmentShader: `${noise} varying vec2 q; uniform float power, t, rocket; uniform vec3 tone; void main() { float r = length(q); vec3 c = tone * power * 0.115 * smoothstep(1.0, 0.0, r / 0.97) * (0.7 + 0.5 * soft(q * 3.5 + t * 0.3)); c += vec3(1.0, 0.95, 0.86) * exp(-r * r * 34.0) * exp(-max(t, 0.0) * 15.0) * step(0.0, t) * 1.5;
        if (rocket >= 0.0) { float y = mix(-1.05, 0.0, 1.0 - pow(1.0 - rocket, 1.7)), wob = 0.016 * sin(rocket * 26.0); float d = q.y - y; c += vec3(1.0, 0.78, 0.45) * (exp(-(pow(q.x - wob, 2.0) + d * d) * 2600.0) * 1.3 + exp(-pow((q.x - wob * 0.5) / 0.011, 2.0)) * smoothstep(-0.42, 0.0, d) * step(d, 0.0) * 0.55); }
        gl_FragColor = vec4(c, 1.0); }` })); flash.renderOrder = 3; flash.frustumCulled = false;
    for (const m of [lines, heads, flash]) m.position.y = HEART;
    this.fire ??= []; this.fire[slot] = { uniforms, g, h, dir, seed, flash: flash.material.uniforms, spin: [lines, heads] };
    return [flash, lines, heads];
  }
  // Fills a jar: burst = { kind, colors: ["#ffcc66", "#ff5533"], seed, tilt }
  fill(slot, { kind = "round", colors = ["#ffd27a", "#ff7a3c"], seed = 1 + slot * 77, tilt = 0.5, reach = 1 }) {
    const f = this.fire[slot], k = kinds[kind] ?? kinds.round, r = random(seed), c = [linear(colors[0]), linear(colors[1] ?? colors[0])];
    for (let i = 0; i < k.n; i++) {
      let x, y, z; if (kind === "ring") { const a = (i / k.n) * Math.PI * 2; x = Math.cos(a); z = Math.sin(a); y = 0; [y, z] = [y * Math.cos(tilt) - z * Math.sin(tilt), y * Math.sin(tilt) + z * Math.cos(tilt)]; const u = 0.42; [x, y] = [x * Math.cos(u) - y * Math.sin(u), x * Math.sin(u) + y * Math.cos(u)]; } else { y = 1 - (2 * (i + 0.5)) / k.n; const a = i * 2.399963 + r() * 0.35, s = Math.sqrt(1 - y * y); x = Math.cos(a) * s; z = Math.sin(a) * s; if (kind === "palm" || kind === "willow") y = y * 0.72 + 0.26; }
      const v = 1 - k.spread + 2 * k.spread * r() - (kind === "round" && i % 3 === 0 ? 0.42 : 0); f.dir.setXYZ(i, x * v, y * v, z * v); f.seed.setXYZW(i, r(), r(), r(), r());
    }
    f.dir.needsUpdate = f.seed.needsUpdate = true; f.g.instanceCount = f.h.instanceCount = k.n; f.k = k; f.n = k.n; f.colors = c;
    Object.assign(f.uniforms, {}); const u = f.uniforms; u.life.value = k.life; u.slow.value = k.slow; u.fall.value = k.fall; u.trail.value = k.trail; u.wide.value = k.wide; u.reach.value = R * reach; u.crackle.value = kind === "crackling" ? 1 : 0; u.c1.value.set(c[0].r, c[0].g, c[0].b); u.c2.value.set(c[1].r, c[1].g, c[1].b); f.start = null; f.blank = false;
    f.pick = Array.from({ length: LIGHTS }, (_, i) => Math.floor(((i + 0.5) / LIGHTS) * k.n));
  }
  show(list) {
    while (this.jars.length < Math.min(3, list.length)) this.jars.push(this.#jar(this.jars.length));
    for (const j of this.jars) if (j.flip) { j.turn = j.flip.from; j.paper.rotation.x = 0; j.flip = null; }
    list.slice(0, 3).forEach((b, i) => this.fill(i, b)); this.list = [...list]; this.resize();
  }
  // An empty jar that waits, with its lid beside it.
  empty(slot) { const f = this.fire[slot]; if (!f) return; f.start = null; f.blank = true; this.tag(slot); this.lid(slot, true, this.still); }
  // The same firework never bursts twice in the same way: a new throw of the dice for the sparks.
  again(slot, wait = 0) { const b = this.list?.[slot]; if (!b || this.fire[slot]?.blank) return; if (!this.still) this.fill(slot, { ...b, seed: Math.floor(Math.random() * 1e6) + 1 }); this.light(slot, wait); }
  // A push for the paper tag: the bang has arrived.
  jolt(slot, much = 1) { const j = this.jars[slot]; if (!j || this.still) return; j.sway += 2.2 * much; this.go(); }
  // light(0) sends the rocket up now, light(0, 1) in a second; light(0, -1.1) shows a burst that is open already.
  light(slot, wait = 0) { const f = this.fire[slot]; if (!f || f.blank) return; if (this.still) { f.start = this.clock - RISE - after(f.k.life * 0.42); return this.draw(); } f.start = this.clock + wait; this.go(); }
  // As long as `this.turns` is on, the jars burst by turns: one of them always glows, and the front one is
  // never dark for longer than a second.
  #turns() {
    const f = this.fire?.[0], j = this.jars[0]; if (!this.turns || this.still || this.bare || !f || f.blank || j.flip || j.held) return;
    const end = (i) => { const f = this.fire[i]; return f.start === null ? -1 : f.start + RISE + after(f.k.life); }, last = end(0);
    const beside = (i, when) => { const j = this.jars[i]; if (!j || this.clock < when || j.done === last || this.fire[i].blank || j.flip || j.held || this.clock < end(i) - 0.9) return; j.done = last; this.again(i); };
    beside(1, last - RISE - 0.5); // the second jar bridges the dark moment
    if (this.round % 2) beside(2, last - 2.6);
    if (this.clock > last - 0.2) { this.round = (this.round ?? 0) + 1; this.again(0); this.lit?.(0); }
  }
  // Where things stand. `this.bare`: no jars for a while, a film stands there. Wide pages have the words at the left, upright ones above the front jar:
  // `this.clearance` says how many pixels at the top belong to words. The front jar is as large as fits.
  resize() {
    const own = this.fixed, b = own ? { width: own.w, height: own.h } : this.canvas.getBoundingClientRect(), dpr = own ? 1 : Math.min(2, devicePixelRatio || 1) * (this.ease ?? 1), w = Math.max(1, Math.round(b.width)), h = Math.max(1, Math.round(b.height)), k = w / h, wide = !own && (this.side ?? k > 1.2); this.wide = wide; // `side`: the words stand beside the jar, not above it
    if (w < 8 || h < 8) return; // not on the page right now
    this.renderer.setPixelRatio(dpr); this.renderer.setSize(w, h, false); this.shared.size.value.set(w * dpr, h * dpr); this.target.setSize(Math.round(w * dpr / 2), Math.round(h * dpr / 2));
    const c = this.camera, tan = Math.tan((12 * Math.PI) / 180), v = new THREE.Vector3(); c.aspect = k; c.fov = 24;
    const frame = (high) => {
      c.position.set(0, 2.5, high / 2 / tan); c.rotation.set(0, 0, 0); c.updateMatrixWorld(); c.updateProjectionMatrix();
      c.projectionMatrix.elements[9] += v.set(0, -0.34, 2.06).project(c).y - 2 * (own?.lift ?? 0) + 1; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
      return (1 - v.set(0, 2.44 * 1.06, 0.2).project(c).y) / 2 * h; // the top of the front lid in pixels
    };
    let high = own?.high ?? (wide ? 4.3 : Math.max(3.35 / k, 3.7)); frame(high);
    if (!own) for (let step = 0; step < 60 && frame(high) < (this.clearance ?? 0); step++) high *= 1.02;
    this.shared.world.value.copy(c.matrixWorldInverse); this.shared.eye.value.copy(c.position);
    // Very wide and low windows show all three jars, others the first two and a part of the third.
    const half = (high / 2) * k, x0 = half - 4.3 > 0.15 * half ? half - 4.3 : half * 0.33, spots = wide ? [[x0, 0.35, 1.06], [Math.min(half * 0.88, x0 + 1.95), -0.9, 0.74], [x0 + 3.5, -1.5, 0.66]] : [[0, 0.2, 1.05], [Math.max(half * 0.98, 1.5), -1.6, 0.74], [-Math.max(half * 1.02, 1.55), -1.9, 0.64]];
    this.jars.forEach(({ group, lid }, i) => { const [x, z, s] = spots[i]; group.position.set(this.rtl ? -x : x, 0, z); group.scale.setScalar(s); lid.position.y = 2.185; this.shared.spots.value[i].set(this.bare ? 99 : group.position.x, z, s); group.visible = !this.bare; if (this.bare) this.fire[i].start = null; this.#pose(this.jars[i], i); });
    const foot = (v.set(0, 0, -3.2).project(c).y + 1) / 2 - 0.004; this.wall.uniforms.foot.value = foot; this.wall.uniforms.hush.value = wide ? 0.72 : 0; const part = k / (4 * (1 - foot)), pane = own?.pane; this.wall.uniforms.look.value.set(part, 1, pane === undefined ? (wide ? 0.42 : 0.3) : part * (0.5 + pane % Math.max(1, Math.floor(1 / part))), 0); this.wall.uniforms.bar.value.set(pane !== undefined ? 0 : wide ? 0.478 : 0.17, 0.0155, wide ? 0.915 : 0.93, 0.0125); // `pane`: one of many windows side by side
    if (this.landscape) {
      this.wall.uniforms.look.value.set(1, 1, 0.5, 0);
      this.wall.uniforms.bar.value.set(-1, 0.02, -1, 0.02);
    }
    this.jars.forEach(({ group }, i) => { const q = new THREE.Vector3(group.position.x, HEART * group.scale.x, group.position.z).project(c); this.wall.uniforms.haze.value[i].set((q.x + 1) / 2, (q.y + 1) / 2, 0); });
    this.fire?.forEach((f) => (f.uniforms.unit.value = (h * dpr) / 900 * (wide ? 1 : 0.9) * 4.45 / high)); this.draw();
  }
  // Light of a jar at a moment: how strong, which colour, and eight of its sparks as lamps.
  #glow(slot) {
    const f = this.fire[slot], { group } = this.jars[slot], t = f.start === null ? -9 : slowly(this.clock - f.start - RISE), u = f.uniforms, k = f.k; u.t.value = t; f.flash.t.value = t;
    f.flash.rocket.value = t < 0 && t > -RISE ? 1 + t / RISE : -1;
    const age = t / k.life, power = t < 0 ? 0 : Math.min(1, t / 0.05) * Math.max(0, 1 - Math.pow(Math.min(1, age / 1.02), 2.2)) * (0.72 + 0.6 * Math.exp(-t * 7)), mixed = Math.min(1, Math.max(0, (age - 0.38) / 0.34)), white = Math.exp(-Math.max(0, t) * 11);
    const ink = this.shared.inks.value[slot], [a, b] = f.colors; ink.set(a.r + (b.r - a.r) * mixed, a.g + (b.g - a.g) * mixed, a.b + (b.b - a.b) * mixed).lerp(new THREE.Vector3(1, 0.93, 0.8), white * 0.8); f.flash.power.value = power; f.flash.tone.value.copy(ink); this.wall.uniforms.haze.value[slot].z = power;
    const s = Math.max(t, 0), e = 1 - Math.exp(-k.slow * s), g = group.scale.x, P = new THREE.Vector3();
    f.pick.forEach((n, i) => { P.set(f.dir.getX(n), f.dir.getY(n), f.dir.getZ(n)).multiplyScalar(u.reach.value * e); P.y = Math.max(-1.0, P.y - k.fall * (s - e / k.slow)) + HEART; P.applyAxisAngle(UP, this.jars[slot].turn); P.multiplyScalar(g).add(group.position); this.shared.lights.value[slot * LIGHTS + i].set(P.x, P.y, P.z, power); });
    return f.start !== null && t < k.life * 1.2;
  }
  draw() {
    this.busy = false; this.jars.forEach((_, i) => { if (this.#glow(i)) this.busy = true; });
    const g = this.renderer; g.setRenderTarget(this.target); g.clear(); g.render(this.behind, this.camera); g.setRenderTarget(null); g.clear(); g.render(this.scene, this.camera);
  }
  // Moves lids, tags and jars that somebody has turned. Returns true while something still moves.
  #move(dt) {
    let still = true; this.jars.forEach((j, i) => { const f = this.fire[i], before = j.push;
      // While a hand holds a burning jar, time nearly stands still at the finest moment, so that one can look around the burst.
      if (j.held && f?.start !== null) { const t = slowly(this.clock - f.start - RISE), best = f.k.life * 0.42; if (t > best) f.start += dt * 0.965; }
      if (j.flip) { const m = j.flip; m.t += dt / 0.95; const e = m.t >= 1 ? 1 : m.t * m.t * (3 - 2 * m.t); j.turn = m.from + e * Math.PI * 2; j.paper.rotation.x = -e * Math.PI * 2; if (!m.done && m.t > 0.5) { m.done = true; this.fill(i, m.burst); this.tag(i, ...m.tag); } if (m.t >= 1) { j.flip = null; j.paper.rotation.x = 0; j.turn = m.from; m.then?.(); } }
      else if (!j.held) { j.turn += j.push * dt; j.push *= Math.exp(-2.1 * dt); if (Math.abs(j.push) < 0.03) j.push = 0; }
      const way = j.to - j.open; j.open = Math.abs(way) < 0.002 ? j.to : j.open + way * (1 - Math.exp(-dt * (j.to ? 5 : 4.2)));
      j.sway += (-46 * j.tilt - 3.4 * j.sway - (j.push - (j.was ?? before)) * 2.6) * dt; j.tilt = Math.max(-0.3, Math.min(0.3, j.tilt + j.sway * dt)); j.was = j.push; if (Math.abs(j.tilt) + Math.abs(j.sway) < 0.004) j.tilt = j.sway = 0;
      this.#pose(j, i); if (j.flip || j.held || j.push || j.open !== j.to || j.tilt || j.sway) still = false; });
    return !still;
  }
  #pose(j, i) {
    const u = j.open, up = u * u; j.lid.position.set(0.42 * up, 2.185 + 0.10 * u + 0.62 * up, 0.10 * up); j.lid.rotation.set(0.10 * up, j.turn - 3.4 * u, -0.30 * up, "ZXY"); j.swing.rotation.z = -0.10 + j.tilt; for (const m of this.fire[i]?.spin ?? []) m.rotation.y = j.turn;
  }
  // The lid: lid(0, true) takes it off at once, lid(0, false) screws it on again (about a second).
  lid(slot, open, now = false) { const j = this.jars[slot]; if (!j) return; j.to = open ? 1 : 0; if (now) { j.open = j.to; this.#pose(j, slot); this.draw(); } this.go(); }
  // A hand on a jar: grab, turn by an angle (radians), let go with a speed (radians per second).
  grab(slot) { const j = this.jars[slot], f = this.fire[slot]; if (!j || j.flip) return; j.held = true; j.push = 0; const t = f.start === null ? 99 : slowly(this.clock - f.start - RISE); if (this.still) { if (f.start === null) this.light(slot); } else if (t < 0 || t > f.k.life * 0.72) { f.start = this.clock - RISE; this.lit?.(slot); } this.go(); }
  turn(slot, by) { const j = this.jars[slot]; if (!j || j.flip) return; j.turn += by; this.#pose(j, slot); this.go(); }
  free(slot, speed = 0) { const j = this.jars[slot]; if (!j) return; j.held = false; j.push = Math.max(-9, Math.min(9, speed)); this.go(); }
  // Another firework in the same jar: the jar turns once, its tag flips over, and the new one is lit.
  swap(slot, burst, tag = []) { const j = this.jars[slot]; if (!j) return; if (this.still) { this.fill(slot, burst); this.tag(slot, ...tag); this.list[slot] = burst; this.fire[slot].start = this.clock - RISE - after(this.fire[slot].k.life * 0.42); return this.draw(); } this.fire[slot].start = null; this.list[slot] = burst; j.held = false; j.push = 0; j.flip = { t: 0, from: j.turn, burst, tag, then: () => { this.light(slot); this.lit?.(slot); } }; this.go(); }
  // Which jar is under a point of the canvas (in its own pixels): 0, 1, 2 or -1.
  under(x, y) { const b = this.canvas.getBoundingClientRect(), c = this.camera, q = new THREE.Vector3(); for (let i = 0; i < this.jars.length; i++) { const g = this.jars[i].group, s = g.scale.x, at = (dx, dy) => { q.set(g.position.x + dx * s, dy * s, g.position.z).project(c); return [(q.x + 1) / 2 * b.width, (1 - q.y) / 2 * b.height]; }, [l, low] = at(-1.02, 0), [r, top] = at(1.02, 2.4); if (x > l && x < r && y > top && y < low + 12) return i; } return -1; }
  // Mouse, finger and keyboard: a drag to the side turns a jar, a tap lights it, the page still scrolls up and down.
  hands() {
    const el = this.canvas; el.style.touchAction = "pan-y pinch-zoom"; let on = null; const place = (e) => { const b = el.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top, b.width]; };
    el.addEventListener("pointerdown", (e) => { if (e.button) return; const [x, y] = place(e), slot = this.under(x, y); if (slot < 0) return; on = { id: e.pointerId, slot, x, x0: x, y0: y, time: e.timeStamp, speed: 0, drag: false }; });
    el.addEventListener("pointermove", (e) => { const [x, y] = place(e); if (!on) { if (e.pointerType === "mouse") el.style.cursor = this.under(x, y) < 0 ? "" : "grab"; return; } if (e.pointerId !== on.id) return;
      if (!on.drag && Math.abs(x - on.x0) > 6) { on.drag = true; on.x = x; try { el.setPointerCapture(on.id); } catch { /* gone */ } this.grab(on.slot); el.style.cursor = "grabbing"; }
      if (on.drag) { const half = Math.max(60, this.span(on.slot)), by = (x - on.x) / half, dt = Math.max(1, e.timeStamp - on.time) / 1000; on.speed = on.speed * 0.6 + (by / dt) * 0.4; this.turn(on.slot, by); on.x = x; on.time = e.timeStamp; } });
    const end = (e) => { if (!on || e.pointerId !== on.id) return; const { slot, drag, speed, time } = on; on = null; el.style.cursor = ""; if (drag) this.free(slot, e.timeStamp - time > 90 ? 0 : speed); else if (e.type === "pointerup") { this.light(slot); this.lit?.(slot, true); } };
    el.addEventListener("pointerup", end); el.addEventListener("pointercancel", end); el.addEventListener("lostpointercapture", end);
    el.addEventListener("keydown", (e) => { const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (by) { e.preventDefault(); if (this.still) { this.turn(0, by * 0.35); this.draw(); } else this.free(0, by * 2.4); } else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); this.light(0); this.lit?.(0, true); } });
  }
  span(slot) { const g = this.jars[slot].group, b = this.canvas.getBoundingClientRect(), c = this.camera, x = (dx) => new THREE.Vector3(g.position.x + dx * g.scale.x, 1, g.position.z).project(c).x * b.width / 2; return Math.abs(x(1) - x(0)); }
  // A picture of one firework in its jar, as a canvas: for a shelf of small jars and for cards to share.
  // photo({ kind, colors, seed }, { w: 1080, h: 1350, high: 5.2, tag: ["640 m", "away"] }); high: how much of the world fits (3.75 = jar only, 5 = with sky for words). lift: moves everything up by that part of the height, below it comes more of the board's front, room for words too.
  static photo(burst, { w = 480, h = 600, high = 3.75, lift = high < 4.2 ? -0.13 : 0, moment = 0.42, turn = 0, tag = [], beside = [], pane } = {}) {
    const s = (Sill.studio ??= new Sill(document.createElement("canvas"), { still: true, fixed: { w, h } })); s.fixed = { w, h, high, lift, pane }; s.clock = 0; s.show([burst, ...beside]); s.jars.forEach((j, i) => { j.group.visible = i <= beside.length; j.turn = i ? 0 : turn; s.#pose(j, i); if (i > beside.length) { s.shared.spots.value[i].set(99, 0, 1); s.fire[i].start = null; } else s.fire[i].start = -RISE - after(s.fire[i].k.life * moment * (i ? 0.8 : 1)); }); s.tag(0, ...tag); s.draw();
    const c = Object.assign(document.createElement("canvas"), { width: w, height: h }); c.getContext("2d").drawImage(s.canvas, 0, 0, w, h); return c;
  }
  static done() { const s = Sill.studio; if (!s) return; Sill.studio = null; s.renderer.dispose(); s.renderer.forceContextLoss(); }
  at(moment) { this.clock = moment; this.draw(); }
  go() { if (!this.wake && this.seen && !document.hidden) { this.last = performance.now(); this.wake = requestAnimationFrame(this.tick); } }
  tick(now) {
    const gap = now - this.last; this.wake = 0; const dt = Math.min(0.05, gap / 1000); if (!this.still) this.clock += dt; this.last = now; this.#turns(); const moving = this.#move(dt); this.draw(); this.busy = moving || (this.busy && !this.still);
    // A slow device gets a coarser picture instead of a jerky one.
    if (gap < 200) { this.slow = (this.slow ?? 16) * 0.95 + gap * 0.05; this.count = (this.count ?? 0) + 1; if (this.count > 45 && this.slow > 26 && (this.ease ?? 1) > 0.55) { this.ease = (this.ease ?? 1) * 0.8; this.count = 0; this.slow = 16; this.resize(); } }
    this.each?.(this.clock); if (this.seen && !document.hidden && (this.busy || this.each || (this.turns && !this.still && !this.bare))) this.wake = requestAnimationFrame(this.tick); }
}
