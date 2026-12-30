// An evening made by a program: pictures and sound of a firework as a phone records them,
// and the truth about it. Written from what fireworks, air and phones do. It knows nothing
// about the finder, and the finder knows nothing about it.
//
// World: metres. The phone stands at (0, 1.6, 0) and looks along z; x is right, y is up.
//
// Where the numbers come from
// - Shell sizes: tables of display shells (75 mm: about 110 m high and 65 m wide, 150 mm: 185 m
//   and 155 m, 300 mm: 335 m and 350 m). Rockets for everybody: 40 to 80 m high, 15 to 35 m wide.
// - Stars: burning pellets of 6 to 45 mm and 1.8 g/cm3 with quadratic drag (Cd 0.6) that get
//   smaller while they burn, so they stop faster and faster, and fall.
// - A phone picture: a star is a spot of 2 to 5 pixels of the full film. What is brighter than
//   the sensor can hold is cut off for each colour alone, which makes strong stars white.
// - Sound: level in dB at 100 m by calibre, 1/r, the air eats high notes, a pressure wave with a
//   hard front, echoes, wind and voices at the microphone, then the level control of the phone.

const TAU = Math.PI * 2
const GRAVITY = 9.81
const EYE = 1.6

// ---------------------------------------------------------------- chance

export function dice(seed, name = '') {
  let a = (seed ^ 0x9e3779b9) >>> 0
  for (const c of name) a = Math.imul(a ^ c.charCodeAt(0), 0x01000193) >>> 0
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  next(); next()
  return {
    next,
    roll: (low, high) => low + (high - low) * next(),
    whole: (low, high) => low + Math.floor(next() * (high - low + 1)),
    log: (low, high) => low * Math.pow(high / low, next()),
    bell: (mean = 0, sd = 1) => mean + sd * Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(TAU * next()),
    chance: p => next() < p,
    pick: list => list[Math.floor(next() * list.length)],
  }
}

const NOISE_SIZE = 1 << 18
const NOISE = new Float32Array(NOISE_SIZE)
{
  const r = dice(77, 'noise')
  for (let i = 0; i < NOISE_SIZE; i++) NOISE[i] = r.bell()
}

const GRAINS = 1 << 16 // the part of it that the pictures use

const clamp = (v, low, high) => v < low ? low : v > high ? high : v
const smooth = v => { const t = clamp(v, 0, 1); return t * t * (3 - 2 * t) }

// ---------------------------------------------------------------- colours

// Burning colours as they stand on a screen when they are well exposed (0 to 1, gamma coded).
export const COLOURS = {
  red: [1, 0.22, 0.17],
  orange: [1, 0.55, 0.16],
  gold: [1, 0.70, 0.32],
  yellow: [1, 0.86, 0.30],
  green: [0.32, 1, 0.42],
  aqua: [0.28, 0.95, 0.90],
  blue: [0.28, 0.40, 1],
  violet: [0.62, 0.30, 1],
  pink: [1, 0.30, 0.72],
  white: [0.96, 0.97, 1],
}
const STRENGTH = { red: 0.8, orange: 0.9, gold: 0.8, yellow: 1.1, green: 1, aqua: 0.8, blue: 0.45, violet: 0.5, pink: 0.7, white: 1.4 }

export function hueOf([r, g, b]) {
  const high = Math.max(r, g, b), low = Math.min(r, g, b), d = high - low
  if (d <= 0) return { hue: 0, strength: 0 }
  const h = high === r ? ((g - b) / d + 6) % 6 : high === g ? (b - r) / d + 2 : (r - g) / d + 4
  return { hue: h * 60, strength: d / high }
}

const toLinear = v => Math.pow(v, 2.2)

function dye(name, r) {
  const c = COLOURS[name].map(v => clamp(v + r.bell(0, 0.025), 0.02, 1))
  const top = Math.max(...c)
  const screen = c.map(v => v / top)
  return { name, screen, linear: screen.map(v => toLinear(v) * STRENGTH[name]), ...hueOf(screen) }
}

// ---------------------------------------------------------------- stars in the air

const STEP = 1 / 120

function directions(kind, n, r) {
  const list = []
  if (kind === 'ring') {
    // A ring lies in the shell as it was packed, so it can point anywhere.
    const z = r.roll(-1, 1), a = r.roll(0, TAU), s = Math.sqrt(1 - z * z)
    const normal = [s * Math.cos(a), z, s * Math.sin(a)]
    const help = Math.abs(normal[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]
    const u = unit(cross(normal, help)), v = cross(normal, u)
    const start = r.roll(0, TAU)
    for (let i = 0; i < n; i++) {
      const t = start + (i + r.bell(0, 0.12)) * TAU / n, off = r.bell(0, 0.03)
      list.push(unit([0, 1, 2].map(k => u[k] * Math.cos(t) + v[k] * Math.sin(t) + normal[k] * off)))
    }
    return { list, normal }
  }
  const turnA = r.roll(0, TAU), tilt = r.roll(0, Math.PI), turnB = r.roll(0, TAU)
  const wobble = kind === 'palm' ? 0.16 : 0.09
  for (let i = 0; i < n; i++) {
    const y = 1 - 2 * (i + 0.5) / n, s = Math.sqrt(1 - y * y), a = i * 2.399963 + turnA
    let p = [s * Math.cos(a), y, s * Math.sin(a)]
    p = [p[0], p[1] * Math.cos(tilt) - p[2] * Math.sin(tilt), p[1] * Math.sin(tilt) + p[2] * Math.cos(tilt)]
    p = [p[0] * Math.cos(turnB) - p[2] * Math.sin(turnB), p[1], p[0] * Math.sin(turnB) + p[2] * Math.cos(turnB)]
    list.push(unit(p.map(v => v + r.bell(0, wobble))))
  }
  return { list }
}
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l) }

// Drag per metre of a burning pellet: 3/4 * Cd * air / (density * diameter), with the pellet
// down to a fifth of its size when it goes out.
const dragOf = (diameter, age, burn) => 0.75 * 0.6 * 1.25 / (1800 * diameter * (1 - 0.8 * clamp(age / burn, 0, 1)))

function sideways(speed, diameter, burn) {
  let x = 0, vx = speed, vy = 0
  for (let t = 0; t < burn; t += STEP) {
    const k = dragOf(diameter, t, burn), v = Math.hypot(vx, vy)
    vx -= k * v * vx * STEP
    vy -= (k * v * vy + GRAVITY) * STEP
    x += vx * STEP
  }
  return x
}

function speedFor(radius, diameter, burn) {
  let low = 2, high = 400
  for (let i = 0; i < 20; i++) {
    const mid = (low + high) / 2
    if (sideways(mid, diameter, burn) < radius) low = mid
    else high = mid
  }
  return (low + high) / 2
}

function flight({ list, speeds, diameter, burn, wind, start, life }) {
  const n = list.length, steps = Math.ceil(life / STEP) + 2
  const x = new Float32Array(n * steps), y = new Float32Array(n * steps), z = new Float32Array(n * steps)
  for (let i = 0; i < n; i++) {
    let vx = list[i][0] * speeds[i] + start[0], vy = list[i][1] * speeds[i] + start[1], vz = list[i][2] * speeds[i] + start[2]
    let px = 0, py = 0, pz = 0
    for (let s = 0, q = i * steps; s < steps; s++, q++) {
      x[q] = px; y[q] = py; z[q] = pz
      const k = dragOf(diameter, s * STEP, burn)
      const ax = vx - wind[0], az = vz - wind[2], v = Math.sqrt(ax * ax + vy * vy + az * az)
      const pull = Math.min(k * v * STEP, 0.9)
      vx -= pull * ax; vy -= pull * vy + GRAVITY * STEP; vz -= pull * az
      px += vx * STEP; py += vy * STEP; pz += vz * STEP
    }
  }
  return { n, steps, x, y, z }
}

// ---------------------------------------------------------------- one shell

function makeShell(kind, at, time, calibre, evening, r, own = {}) {
  const wide = 0.38 * Math.pow(calibre, 1.2) * r.roll(0.82, 1.18) * { round: 1, ring: 0.85, willow: 1, palm: 0.95, crackling: 0.9 }[kind]
  const radius = wide / 2
  const burn = {
    round: () => clamp((0.8 + calibre / 120) * r.roll(0.8, 1.2), 0.9, 3.2),
    ring: () => clamp((0.8 + calibre / 120) * r.roll(0.8, 1.2), 0.9, 3),
    willow: () => clamp((2.4 + calibre / 90) * r.roll(0.85, 1.25), 2.6, 6),
    palm: () => clamp((1.4 + calibre / 150) * r.roll(0.8, 1.2), 1.4, 3.2),
    crackling: () => clamp((0.8 + calibre / 150) * r.roll(0.8, 1.2), 0.8, 2.2),
  }[kind]()
  const diameter = {
    round: 0.004 + calibre * 6e-5, ring: 0.004 + calibre * 6e-5, crackling: 0.004 + calibre * 5e-5,
    willow: 0.008 + calibre * 7e-5, palm: 0.014 + calibre * 1.2e-4,
  }[kind]
  const count = {
    round: () => Math.round((36 + calibre * 0.55) * r.roll(0.75, 1.3)),
    ring: () => r.whole(18, 44),
    willow: () => Math.round((40 + calibre * 0.3) * r.roll(0.8, 1.3)),
    palm: () => r.whole(6, 13),
    crackling: () => Math.round((34 + calibre * 0.4) * r.roll(0.75, 1.3)),
  }[kind]()

  const bright = evening.bright * r.log(0.6, 1.7)
  const names = Object.keys(COLOURS)
  const vivid = ['red', 'red', 'green', 'green', 'blue', 'violet', 'pink', 'yellow', 'orange', 'aqua', 'white', 'gold']
  const main = own.colour ? dye(own.colour, r) : dye({
    round: () => r.pick(vivid), ring: () => r.pick(vivid),
    willow: () => r.pick(['gold', 'gold', 'gold', 'orange', 'white']),
    palm: () => r.pick(['gold', 'gold', 'orange', 'white', 'green', 'red', 'violet']),
    crackling: () => r.pick(['gold', 'red', 'green', 'white', 'blue', 'violet']),
  }[kind](), r)
  const spread = { round: 0.035, ring: 0.02, willow: 0.06, palm: 0.06, crackling: 0.05 }[kind]
  // The shell still moves a little when it breaks near its highest point.
  const start = [r.bell(0, 3), r.roll(-5, 7), r.bell(0, 3)]
  const groups = []

  const add = (options) => {
    const { list, normal } = directions(options.kind, options.count, r)
    const speed = speedFor(options.radius, options.diameter, options.burn)
    const life = options.burn * 1.12 + (options.crackle ? options.crackle.last : 0)
    const path = flight({
      list, speeds: list.map(() => speed * (1 + r.bell(0, options.spread))),
      diameter: options.diameter, burn: options.burn, wind: evening.wind, start, life: Math.min(life, 8.5),
    })
    const ends = Float32Array.from(list, () => options.burn * (1 + r.bell(0, 0.05)))
    groups.push({ ...options, ...path, ends, normal, life, twinkle: r.whole(0, NOISE_SIZE - 1) })
  }

  const trail = {
    round: () => r.chance(0.5) ? { tau: r.roll(0.2, 0.55), share: r.roll(0.4, 1.1) } : null,
    ring: () => r.chance(0.3) ? { tau: r.roll(0.12, 0.35), share: r.roll(0.3, 0.7) } : null,
    willow: () => ({ tau: r.roll(0.7, 1.6), share: r.roll(3, 7) }),
    palm: () => ({ tau: r.roll(0.35, 0.9), share: r.roll(1.4, 3) }),
    crackling: () => r.chance(0.4) ? { tau: r.roll(0.15, 0.4), share: r.roll(0.3, 0.8) } : null,
  }[kind]()
  if (trail) trail.dye = kind === 'willow' || r.chance(0.4) ? main : dye(r.pick(['gold', 'gold', 'white']), r)

  let second = null
  if (own.colour) second = own.second ? dye(own.second, r) : null
  else if ((kind === 'round' || kind === 'ring') && r.chance(0.3)) second = dye(r.pick(names.filter(n => n !== main.name)), r)
  const power = { round: 1, ring: 1.2, willow: 0.35, palm: 2.4, crackling: 0.8 }[kind]
  const crackle = kind === 'crackling' ? { each: r.whole(4, 11), last: r.roll(0.5, 1.4), power: r.roll(3, 9), dye: dye(r.pick(['white', 'gold']), r) } : null
  const change = second ? r.roll(0.4, 0.65) : 0
  add({
    kind, count, radius, diameter, burn, spread, dye: main, second, change, trail, crackle,
    power: bright * power, prime: r.chance(0.5) ? r.roll(0.05, 0.14) : 0,
  })
  if (kind === 'round' && !second && r.chance(0.3)) {
    add({
      kind: 'round', count: Math.round(count * 0.35), radius: radius * r.roll(0.4, 0.55), diameter: diameter * 0.8, burn: burn * r.roll(0.75, 1),
      spread, dye: dye(r.pick(names.filter(n => n !== main.name)), r), power: bright * 0.8, prime: 0, change: 0,
    })
  }

  const soft = { round: 1, ring: 1, willow: 0.35, palm: 0.5, crackling: 0.9 }[kind]
  const shell = {
    kind, at, time, calibre, radius, burn, groups, start, main,
    flash: { power: bright * r.log(2, 25) * soft, tau: r.roll(0.012, 0.04), size: 0.5 + calibre / 130, linear: [1, 0.86, 0.66] },
    end: time + Math.max(...groups.map(g => g.life + (g.trail ? 3 * g.trail.tau : 0))),
    // Peak level 100 m away.
    level: 100 + 30 * Math.log10(calibre / 30) + r.bell(0, 3) - (kind === 'willow' ? 6 : 0),
    puff: { grow: r.roll(1.2, 3), thick: r.log(0.06, 0.6), fade: r.roll(7, 18), blobs: Array.from({ length: 6 }, () => [r.bell(0, 0.42), r.bell(0, 0.36), r.roll(0.35, 0.7)]) },
  }

  // The way up.
  const rocket = calibre < 60
  const climb = clamp((rocket ? 0.55 : 0.85) * Math.sqrt(2 * at[1] / GRAVITY), 0.9, 7)
  shell.rise = {
    climb, rocket, start: time - climb,
    from: [at[0] + r.bell(0, 0.08) * at[1], 0, at[2]],
    power: r.chance(rocket ? 0.9 : 0.5) ? bright * r.log(0.04, 0.45) : 0,
    tau: r.roll(0.12, 0.5), stop: r.roll(0, 0.18) * climb, linear: dye(r.pick(['gold', 'gold', 'white']), r).linear,
    whistle: rocket && r.chance(0.3),
  }
  return shell
}

// ---------------------------------------------------------------- the plan of an evening

const KINDS = ['round', 'round', 'round', 'round', 'ring', 'ring', 'willow', 'willow', 'palm', 'palm', 'crackling', 'crackling']

// `wish` fixes what chance would decide. `wish.plan` names every shell of the evening, for the
// example film of the page: [{ time, kind, far, calibre, side, colour, second }].
export function makeEvening(seed, wish = {}) {
  const r = dice(seed, 'plan')
  const nominal = wish.fps ?? r.pick([24, 24, 24, 30, 30, 30, 30, 60])
  const fps = nominal === 24 ? r.pick([24, 23.976]) : nominal === 30 ? r.pick([30, 29.97]) : r.pick([60, 59.94])
  const upright = wish.upright ?? r.chance(0.45)
  const long = wish.size ?? 320, short = Math.round(long * 9 / 16)
  const width = upright ? short : long, height = upright ? long : short
  const count = wish.bursts ?? r.whole(1, 8)

  const far = wish.distance ?? r.log(95, 1450)
  const shellsAt = distance => {
    const low = Math.max(28, 0.06 * distance), high = Math.min(300, 20 + 0.55 * distance)
    return { low, high, usual: r.log(low, high) }
  }
  const sites = [{ far, side: 0, ...shellsAt(far) }]
  if (wish.sites === 2 || (wish.sites === undefined && count >= 3 && wish.distance === undefined && r.chance(0.22))) {
    // A second firework at another distance that stands in the same part of the sky.
    const angle = site => (35 + site.usual) / site.far, first = sites[0]
    for (let tries = 0; tries < 80; tries++) {
      const other = r.log(95, 1450), site = { far: other, side: r.roll(-0.12, 0.12), ...shellsAt(other) }
      if (Math.abs(Math.log(other / far)) < 0.25 || Math.abs(angle(site) - angle(first)) > 0.1) continue
      sites.push(site)
      break
    }
  }

  const warmth = r.roll(-8, 28)
  const breeze = r.roll(0, 7), heading = r.roll(0, TAU)
  const wind = [breeze * Math.cos(heading), 0, breeze * Math.sin(heading)]
  const evening = { wind, bright: wish.bright ?? r.log(2, 22) }

  // When: a calm show with a few salvos.
  const times = []
  let clock = r.roll(0.7, 2.6)
  const pace = r.roll(1, 3.2)
  for (let i = 0; i < count; i++) {
    times.push(clock)
    clock += r.chance(0.22) ? r.roll(0, 0.45) : 0.35 - pace * Math.log(1 - r.next()) * 0.9
  }

  const plans = times.map((time, i) => {
    const s = sites.length > 1 && r.chance(0.45) ? 1 : 0
    const c = sites[s]
    return { i, time, s, calibre: clamp(c.usual * r.log(0.72, 1.4), c.low, c.high), kind: wish.kind ?? r.pick(KINDS) }
  })

  // Where: heights by calibre, some metres left and right.
  if (wish.plan) {
    sites.splice(0, 9, ...[...new Set(wish.plan.map(p => p.far))].map(far => ({ far, side: wish.plan.find(p => p.far === far).side ?? 0, ...shellsAt(far) })))
    plans.splice(0, 99, ...wish.plan.map((p, i) => ({ i, time: p.time, s: sites.findIndex(s => s.far === p.far), calibre: p.calibre, kind: p.kind, colour: p.colour, second: p.second })))
  }
  const lean = r.roll(0.12, 0.5)
  const place = plan => {
    const site = sites[plan.s]
    const high = (35 + plan.calibre) * r.roll(0.85, 1.15)
    return [site.side * site.far + r.bell(0, lean * high), high, site.far + r.bell(0, 5 + 0.08 * high)]
  }
  for (const plan of plans) plan.at = place(plan)

  // How the phone is held: zoomed until the firework fills a fair part of the picture.
  const typical = plans.map(p => 0.19 * Math.pow(p.calibre, 1.2) / Math.hypot(...p.at)).sort((a, b) => a - b)[plans.length >> 1]
  const wideAngle = r.roll(58, 68) * Math.PI / 180
  const plain = long / 2 / Math.tan(wideAngle / 2)
  const zoomed = r.log(14, 58) * (long / 320) / (plain * typical)
  const zoom = wish.zoom ?? (zoomed < 1.3 ? 1 : Math.min(zoomed, 6))
  const focal = plain * zoom
  const angles = plans.map(p => [Math.atan2(p.at[0], p.at[2]), Math.atan2(p.at[1] - EYE, Math.hypot(p.at[0], p.at[2]))])
  const mean = k => angles.reduce((sum, a) => sum + a[k], 0) / angles.length
  const yaw = mean(0) + r.roll(-0.08, 0.08) * width / focal
  const pitch = mean(1) + r.roll(-0.09, 0.07) * height / focal + (wish.nod ?? 0)
  const camera = makeCamera(width, height, focal, yaw, pitch, r.bell(0, 0.6) * Math.PI / 180)
  const inside = at => { const [x, y] = camera.see(...at); return x > width * 0.07 && x < width * 0.93 && y > height * 0.07 && y < height * 0.9 }
  for (const plan of plans) {
    for (let tries = 0; tries < 120 && !inside(plan.at); tries++) plan.at = place(plan)
    // Still outside: people film what they see, so this shell breaks where the phone looks.
    if (!inside(plan.at)) plan.at = camera.point(r.roll(0.12, 0.88) * width, r.roll(0.12, 0.8) * height, sites[plan.s].far)
  }

  const shells = plans.map(p => makeShell(p.kind, p.at, p.time, p.calibre, evening, r, p))
  shells.forEach((shell, i) => { shell.silent = wish.silent ?? r.chance(0.1); shell.site = plans[i].s })

  // Many people press the button when a shell already burns. Nobody can say when that one broke.
  const already = []
  if (wish.already ?? r.chance(0.15)) {
    const plan = { ...r.pick(plans) }
    plan.at = place(plan)
    if (inside(plan.at)) already.push(makeShell(r.pick(KINDS), plan.at, -r.roll(0.15, 1.3), plan.calibre, evening, r))
  }

  const speed = 331.3 + 0.606 * warmth
  for (const shell of [...already, ...shells]) {
    shell.distance = Math.hypot(shell.at[0], shell.at[1] - EYE, shell.at[2])
    // Wind that blows from the firework to the phone carries the sound along.
    const toward = -(wind[0] * shell.at[0] + wind[2] * shell.at[2]) / shell.distance
    shell.delay = shell.distance / (speed + toward)
  }
  const lastLight = shells.at(-1).time + r.roll(1.2, 3)
  const lastBang = Math.max(...shells.map(s => s.time + s.delay)) + r.roll(0.3, 1.5)
  // One film in ten stops before the last bang is there.
  const duration = Math.min(60, wish.duration ?? (r.chance(0.1) ? lastLight : Math.max(lastLight, lastBang)))

  const info = {
    seed, width, height, fps, nominal, duration, zoom,
    angle: 2 * Math.atan(width / 2 / focal) * 180 / Math.PI,
    groundY: camera.see(1e5 * Math.sin(yaw), EYE, 1e5 * Math.cos(yaw))[1],
    warmth, typedWarmth: Math.round(warmth + r.bell(0, 2)),
    rate: r.pick([44100, 48000]), sites: sites.length,
  }
  const show = { ...info, info, shells, already, camera, wind, evening, speed, seed }
  show.truth = shells.map(shell => truthOf(shell, show))
  show.frames = () => film(show, wish)
  show.sound = () => record(show, wish)
  return show
}

function makeCamera(width, height, focal, yaw, pitch, roll) {
  const sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch)
  const ahead = [sy * cp, sp, cy * cp], right = [cy, 0, -sy], up = [-sy * sp, cp, -cy * sp]
  const cr = Math.cos(roll), sr = Math.sin(roll)
  return {
    focal,
    // Picture place of a point, in canvas pixels: the middle of the first pixel is 0.5.
    see(x, y, z) {
      const e = y - EYE
      const X = x * right[0] + z * right[2], Y = x * up[0] + e * up[1] + z * up[2], Z = x * ahead[0] + e * ahead[1] + z * ahead[2]
      const u = focal * X / Z, v = focal * Y / Z
      return [width / 2 + u * cr + v * sr, height / 2 - v * cr + u * sr]
    },
    // How far a point is in front of the camera, along its axis: this sets how large things look.
    depth: (x, y, z) => x * ahead[0] + (y - EYE) * ahead[1] + z * ahead[2],
    // The point at a pixel, so far away over the ground.
    point(px, py, far) {
      const a = px - width / 2, b = height / 2 - py
      const u = a * cr - b * sr, v = b * cr + a * sr
      const d = [0, 1, 2].map(k => ahead[k] * focal + right[k] * u + up[k] * v), long = far / Math.hypot(d[0], d[2])
      return [d[0] * long, Math.max(25, EYE + d[1] * long), d[2] * long]
    },
    // How high above the horizon a pixel looks, in radians.
    rise(px, py) {
      const a = px - width / 2, b = height / 2 - py
      const u = a * cr - b * sr, v = b * cr + a * sr
      const d = [0, 1, 2].map(k => ahead[k] * focal + right[k] * u + up[k] * v)
      return Math.asin(d[1] / Math.hypot(...d))
    },
    right,
  }
}

// ---------------------------------------------------------------- the truth

const glowOf = (age, end, burn) => age < 0 ? 0 : Math.min(1, age / 0.04) * (1 - 0.3 * age / burn) * (1 - smooth((age - 0.82 * end) / (0.18 * end)))

function truthOf(shell, show) {
  const { camera } = show
  const g = shell.groups[0]
  const [x, y] = camera.see(...shell.at)
  // How wide it really was, as seen from the phone: from the outermost star on the left to the
  // outermost on the right, while these stars still burn. A ring is as wide as its diameter,
  // however it is turned.
  let wide = 0
  const curve = []
  const perMetre = camera.focal / camera.depth(...shell.at)
  for (let s = 0; s < g.steps; s += 4) {
    let left = 0, right = 0
    const alive = []
    for (let i = 0; i < g.n; i++) {
      if (glowOf(s * STEP, g.ends[i], g.burn) < 0.35) continue
      const q = i * g.steps + s
      const side = g.x[q] * camera.right[0] + g.z[q] * camera.right[2]
      left = Math.min(left, side); right = Math.max(right, side)
      alive.push(q)
    }
    if (alive.length < g.n * 0.5) continue
    let across = right - left
    if (shell.kind === 'ring') {
      across = 0
      for (const p of alive) for (const q of alive) across = Math.max(across, Math.hypot(g.x[p] - g.x[q], g.y[p] - g.y[q], g.z[p] - g.z[q]))
    }
    wide = Math.max(wide, across)
    curve.push([s * STEP, across / 2 * perMetre])
  }

  // The colours, with their share of the light.
  const share = new Map()
  for (const group of shell.groups) {
    const total = group.count * group.power * (group.burn)
    const put = (d, v) => share.set(d, (share.get(d) ?? 0) + v)
    put(group.dye, total * (group.second ? group.change : 1) * Math.max(...group.dye.linear))
    if (group.second) put(group.second, total * (1 - group.change) * Math.max(...group.second.linear))
    if (group.trail) put(group.trail.dye, total * group.trail.share * Math.max(...group.trail.dye.linear))
  }
  const all = [...share.values()].reduce((a, b) => a + b, 0)
  const colours = [...share].map(([d, v]) => ({ name: d.name, hue: d.hue, strength: d.strength, screen: d.screen, share: v / all }))
    .sort((a, b) => b.share - a.share)
  return {
    time: shell.time, x, y, kind: shell.kind, colours,
    distance: shell.distance, delay: shell.delay, high: shell.at[1], wide, curve,
    radiusPx: wide / 2 * perMetre, silent: shell.silent, site: shell.site,
  }
}

// ---------------------------------------------------------------- pictures

const MARGIN = 10

function* film(show, wish) {
  const { width: W, height: H, camera, duration, fps, evening, seed } = show, shells = [...show.already, ...show.shells]
  const r = dice(seed, 'film')
  const scale = Math.max(W, H) / 320
  const shutter = (fps > 50 ? r.roll(0.85, 1) : r.roll(0.5, 1)) / fps
  const stamp = r.pick([0, 0, 0.5]) * shutter // some phones write the middle of the exposure
  const shaking = wish.shake ?? (r.chance(0.12) ? 0.0005 : r.roll(0.001, 0.01))
  const shake = [makeShake(r, shaking * W), makeShake(r, shaking * W * r.roll(0.6, 1))]

  const scene = paintScene(show, r, wish)
  const { base, SW, SH, top } = scene
  const shifted = new Array(16)

  const stars = new Float32Array(W * H * 3)
  const CW = Math.ceil(W / 4) + 2, CH = Math.ceil(H / 4) + 2
  const glare = new Float32Array(CW * CH * 3), haze = new Float32Array(CW * CH * 3), help = new Float32Array(CW * CH * 3)
  const coded = new Uint8ClampedArray(W * H * 3), strip = new Float32Array(W * 8 * 3)
  const row = W * 3, line = new Float32Array(row), hazeLine = new Float32Array(CW * 3)
  const paint = { W, H, SW, CW, stars, haze, strip, line, hazeLine, coded }

  // Lens and focus.
  const soft = r.roll(0.17, 0.27), blurred = r.chance(0.1) ? 2 : 1
  const veil = r.log(0.008, 0.05), ghost = r.chance(0.35) ? r.log(3e-4, 3e-3) : 0
  const ghostTint = r.pick([[0.35, 1, 0.6], [0.4, 0.8, 1], [0.8, 1, 0.5]])

  // Tone curve: 0 to 2 in 4096 steps, 1 is where the sensor is full.
  const black = r.roll(0, 0.03), punch = r.roll(1, 1.25), grain = r.log(0.4, 1.7)
  const TONE = 4096, tone = new Float32Array(TONE), rough = new Float32Array(TONE)
  for (let i = 0; i < TONE; i++) {
    let v = i / TONE * 2
    if (v > 0.6) v = 0.6 + 0.4 * (1 - Math.exp(-(v - 0.6) / 0.4))
    v = v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055
    v = clamp((v - black) / (1 - black), 0, 1)
    const curve = v < 0.5 ? 0.5 * Math.pow(2 * v, punch) : 1 - 0.5 * Math.pow(2 - 2 * v, punch)
    tone[i] = 255 * curve
    rough[i] = grain * (0.6 + 1.1 * Math.sqrt(curve) * (1 - curve * 0.7))
  }

  Object.assign(paint, { tone, rough, TONE })

  const messenger = wish.messenger ?? r.chance(0.25)
  const codec = messenger
    ? { block: 6, skip: r.roll(2.2, 3.6), step: r.roll(6, 12), key: r.pick([2, 3]) }
    : { block: 3, skip: r.roll(1, 2.2), step: r.roll(1.5, 4), key: r.pick([1, 1, 2]) }

  // Exposure control.
  const auto = r.chance(0.72), aim = r.roll(26, 52), react = r.roll(0.18, 0.7), lowest = r.roll(0.12, 0.4)
  let gain = 1
  const metered = []

  const puffs = makePuffs(show, r)
  const extras = makeExtras(show, scene, r, wish)
  for (const shell of shells) seeStars(shell, camera, evening)

  let time = 0, number = 0, lastKey = -9
  const phase = r.roll(0, 1 / fps)
  while (true) {
    const open = phase + number / fps + r.bell(0, 0.0004)
    number++
    time = open + stamp
    if (time >= duration) return
    if (r.chance(0.003)) continue // a picture that the phone lost
    const mid = open + shutter / 2, shut = open + shutter

    const dx = Math.round(shake[0](mid) * 4) / 4, dy = Math.round(shake[1](mid) * 4) / 4

    // Light of the stars.
    const box = { x0: W, y0: H, x1: -1, y1: -1 }
    glare.fill(0)
    const lights = []
    const draw = { stars, glare, W, H, CW, box, gain, dx, dy, top, open, shut, shutter, scale }
    for (const shell of shells) {
      if (shut < shell.rise.start || open > shell.end) continue
      lights.push({ at: shell.at, sum: drawShell(shell, draw, r) })
    }
    for (const extra of extras) extra(draw, mid)
    const lit = box.x1 >= box.x0
    if (lit) {
      box.x0 = Math.max(1, box.x0 - 3); box.y0 = Math.max(1, box.y0 - 3)
      box.x1 = Math.min(W - 2, box.x1 + 3); box.y1 = Math.min(H - 2, box.y1 + 3)
      for (let k = 0; k < blurred; k++) blurBox(stars, W, box, soft)
    }

    // Light that spreads: glare in the lens and smoke lit by the stars.
    let hazy = false
    haze.fill(0)
    if (lights.length) {
      blurCoarse(glare, help, CW, CH, 2)
      const sum = spread(glare, haze, veil / 16)
      if (ghost) addGhost(haze, glare, CW, CH, ghost / 4, ghostTint, W, H, dx, dy)
      hazy = sum > 1e-3
    }
    if (puffs.light(haze, CW, CH, mid, lights, gain, dx, dy)) hazy = true

    // The still scene, moved by the hand (quarter pixels are painted once and kept).
    const ix = Math.floor(dx), iy = Math.floor(dy), quarter = ((dy - iy) * 4) * 4 + (dx - ix) * 4
    const still = shifted[quarter] ??= movePart(base, SW, SH, dx - ix, dy - iy)
    const key = open - lastKey >= codec.key
    if (key) lastKey = open
    Object.assign(paint, { gain, still, ix, iy, hazy, lit, codec, key, grains: Math.floor(r.next() * (GRAINS - row - 1)) })
    develop(paint, box)
    if (lit) wipe(stars, W, H, box)

    if (auto) {
      let sum = 0, n = 0
      for (let i = 1; i < coded.length; i += 51) { sum += coded[i]; n++ }
      metered.push(sum / n)
      const seen = metered.length > 3 ? metered.shift() : metered[0]
      gain = clamp(gain * Math.exp(Math.log(aim / Math.max(seen, 2)) * (1 / fps) / react), lowest, 1)
    }
    yield { time, data: coded, shift: [dx, dy], gain }
  }
}

function makeShake(r, most) {
  const parts = [[r.roll(0.25, 0.7), 0.42], [r.roll(0.7, 1.6), 0.3], [r.roll(1.8, 3.6), 0.2], [r.roll(6, 10), 0.08]].map(([f, a]) => [f * TAU, a * most, r.roll(0, TAU)])
  return t => parts.reduce((sum, [f, a, p]) => sum + a * Math.sin(f * t + p), 0)
}

function develop({ W, H, SW, CW, stars, haze, strip, line, hazeLine, tone, rough, TONE, gain, still, ix, iy, hazy, lit, grains, coded, codec, key }, box) {
  // Light to picture: the still scene, the stars and the haze, then the tone curve and the
  // noise, then the codec. Block row by block row, so that the memory stays warm.
  const row = W * 3, factor = gain * TONE / 2, unitLight = TONE / 2
  for (let y0 = 0; y0 < H; y0 += codec.block) {
    const y1 = Math.min(H, y0 + codec.block)
    for (let y = y0; y < y1; y++) {
      const from = ((y + MARGIN - iy) * SW + MARGIN - ix) * 3, bright = lit && y >= box.y0 && y <= box.y1
      if (grains > GRAINS - row - 1) grains = (grains * 7919) % (GRAINS - row - 1)
      if (!bright && !hazy) developRow(still, from, factor, strip, (y - y0) * row, row, tone, rough, grains)
      else {
        for (let i = 0; i < row; i++) line[i] = still[from + i] * factor
        if (bright) {
          const at = y * row
          for (let i = box.x0 * 3, end = box.x1 * 3 + 2; i <= end; i++) line[i] += stars[at + i] * unitLight
        }
        if (hazy) hazeRow(haze, hazeLine, line, CW, W, y, unitLight)
        developRow(line, 0, 1, strip, (y - y0) * row, row, tone, rough, grains)
      }
      grains += row >> 1
    }
    encode(strip, coded, y0, y1, W, codec, key)
  }
}

function developRow(light, from, factor, strip, out, row, tone, rough, grains) {
  // One part of the noise is the same for all three colours, one is not.
  for (let i = 0; i < row; i += 3, out += 3) {
    const shared = 0.72 * NOISE[grains + i]
    const a = light[from + i] * factor, ka = a > 4095 ? 4095 : a | 0
    strip[out] = tone[ka] + rough[ka] * (shared + 0.66 * NOISE[grains + i + 1])
    const b = light[from + i + 1] * factor, kb = b > 4095 ? 4095 : b | 0
    strip[out + 1] = tone[kb] + rough[kb] * (shared + 0.5 * NOISE[grains + i + 2])
    const c = light[from + i + 2] * factor, kc = c > 4095 ? 4095 : c | 0
    strip[out + 2] = tone[kc] + rough[kc] * (shared + 0.8 * NOISE[grains + i + 3])
  }
}

function hazeRow(haze, between, line, CW, W, y, unitLight) {
  // The coarse light (one value for 4 x 4 pixels) drawn out smoothly over one row.
  const cy = (y + 0.5) / 4 + 0.5, cy0 = Math.floor(cy), fy = cy - cy0, q = cy0 * CW * 3, next = CW * 3
  let any = 0
  for (let i = 0; i < next; i++) any += between[i] = (haze[q + i] * (1 - fy) + haze[q + i + next] * fy) * unitLight
  if (any < 0.5) return
  for (let x = 0, i = 0; x < W; x++, i += 3) {
    const cx = (x + 0.5) / 4 + 0.5, c = cx | 0, fx = cx - c, k = c * 3
    line[i] += between[k] + (between[k + 3] - between[k]) * fx
    line[i + 1] += between[k + 1] + (between[k + 4] - between[k + 1]) * fx
    line[i + 2] += between[k + 2] + (between[k + 5] - between[k + 2]) * fx
  }
}

function movePart(base, SW, SH, fx, fy) {
  // The scene moves right and down by a part of a pixel.
  if (!fx && !fy) return base
  const out = new Float32Array(base.length), row = SW * 3
  const a = (1 - fx) * (1 - fy), b = fx * (1 - fy), c = (1 - fx) * fy, d = fx * fy
  for (let y = 1; y < SH; y++) for (let i = y * row + 3; i < (y + 1) * row; i++) out[i] = a * base[i] + b * base[i - 3] + c * base[i - row] + d * base[i - row - 3]
  return out
}

function wipe(stars, W, H, box) {
  // The blur also leaves light in the pixels beside its box.
  for (let y = Math.max(0, box.y0 - 1); y <= Math.min(H - 1, box.y1 + 1); y++) stars.fill(0, (y * W + Math.max(0, box.x0 - 1)) * 3, (y * W + Math.min(W - 1, box.x1 + 1) + 1) * 3)
}

const rowA = new Float32Array(4096 * 3), rowB = new Float32Array(4096 * 3)
function blurBox(buf, W, { x0, y0, x1, y1 }, side) {
  const middle = 1 - 2 * side, row = W * 3
  for (let y = y0; y <= y1; y++) {
    const from = (y * W + x0) * 3, to = (y * W + x1) * 3 + 2
    let a0 = buf[from - 3], a1 = buf[from - 2], a2 = buf[from - 1]
    for (let i = from; i <= to; i += 3) {
      const b0 = buf[i], b1 = buf[i + 1], b2 = buf[i + 2]
      buf[i] = middle * b0 + side * (a0 + buf[i + 3])
      buf[i + 1] = middle * b1 + side * (a1 + buf[i + 4])
      buf[i + 2] = middle * b2 + side * (a2 + buf[i + 5])
      a0 = b0; a1 = b1; a2 = b2
    }
  }
  const n = (x1 - x0 + 1) * 3
  let before = rowA, now = rowB
  before.set(buf.subarray((y0 - 1) * row + x0 * 3, (y0 - 1) * row + x0 * 3 + n))
  for (let y = y0; y <= y1; y++) {
    const at = y * row + x0 * 3
    now.set(buf.subarray(at, at + n))
    for (let k = 0; k < n; k++) buf[at + k] = middle * now[k] + side * (before[k] + buf[at + k + row])
    const swap = before; before = now; now = swap
  }
}

function spread(glare, haze, part) {
  let sum = 0
  for (let i = 0; i < glare.length; i++) sum += haze[i] = glare[i] * part
  return sum
}

function blurCoarse(a, b, CW, CH, passes) {
  const row = CW * 3
  for (let pass = 0; pass < passes; pass++) {
    b.fill(0)
    for (let y = 0; y < CH; y++) for (let i = y * row + 6; i < (y + 1) * row - 6; i++) b[i] = (a[i - 6] + a[i - 3] + a[i] + a[i + 3] + a[i + 6]) / 5
    a.fill(0)
    for (let i = 2 * row; i < (CH - 2) * row; i++) a[i] = (b[i - 2 * row] + b[i - row] + b[i] + b[i + row] + b[i + 2 * row]) / 5
  }
}

function addGhost(haze, glare, CW, CH, strength, tint, W, H, dx, dy) {
  // Light that goes twice through the lens comes out on the other side of the middle.
  const cx = (W / 4) + 1 - 1 + 0, cy = (H / 4) + 1 - 1 + 0
  for (let y = 0; y < CH; y++) {
    const my = Math.round(cy - y)
    if (my < 0 || my >= CH) continue
    for (let x = 0; x < CW; x++) {
      const mx = Math.round(cx - x)
      if (mx < 0 || mx >= CW) continue
      const q = (y * CW + x) * 3, s = (my * CW + mx) * 3
      haze[q] += glare[s] * strength * tint[0]
      haze[q + 1] += glare[s + 1] * strength * tint[1]
      haze[q + 2] += glare[s + 2] * strength * tint[2]
    }
  }
}

// A film codec, seen from far away: blocks that hardly change are not sent again, small
// differences are rounded away, and every second or so the whole picture is sent anew.
function encode(strip, coded, y0, y1, W, { block, skip, step }, key) {
  const q = key ? step * 1.25 : step, back = 1 / q, row = W * 3, first = y0 * row
  for (let x0 = 0; x0 < W; x0 += block) {
    const x1 = Math.min(W, x0 + block)
    let sum0 = 0, sum1 = 0, sum2 = 0, change = 0, most = 0, n = 0
    for (let y = y0; y < y1; y++) {
      for (let i = y * row - first + x0 * 3, end = y * row - first + x1 * 3; i < end; i += 3) {
        const a = strip[i], b = strip[i + 1], c = strip[i + 2]
        sum0 += a; sum1 += b; sum2 += c; n++
        const d = Math.abs(a - coded[first + i]) * 0.3 + Math.abs(b - coded[first + i + 1]) * 0.55 + Math.abs(c - coded[first + i + 2]) * 0.15
        change += d
        if (d > most) most = d
      }
    }
    if (!key && change < skip * n && most < skip * 3.5) continue
    sum0 /= n; sum1 /= n; sum2 /= n
    for (let y = y0; y < y1; y++) {
      for (let i = y * row - first + x0 * 3, end = y * row - first + x1 * 3; i < end; i += 3) {
        coded[first + i] = sum0 + quant(strip[i] - sum0, q, back)
        coded[first + i + 1] = sum1 + quant(strip[i + 1] - sum1, q, back)
        coded[first + i + 2] = sum2 + quant(strip[i + 2] - sum2, q, back)
      }
    }
  }
}
const quant = (v, q, back) => { const s = v * back; return s > -0.62 && s < 0.62 ? 0 : (s > 0 ? Math.floor(s + 0.4) : Math.ceil(s - 0.4)) * q }

// ---------------------------------------------------------------- drawing light

// Light that the sensor holds of a spot with a peak P: beyond 1 it is cut off, only the rim of the
// spot still grows.
const held = p => p < 1 ? p : 1 + Math.log(p)

function spot(d, x, y, r, g, b, glow) {
  // x and y in canvas pixels, without the hand.
  const px = x - 0.5 + d.dx, py = y - 0.5 + d.dy
  const xi = Math.floor(px), yi = Math.floor(py)
  if (xi < 1 || yi < 1 || xi >= d.W - 2 || yi >= d.H - 2) return
  if (y > d.top[clamp(Math.round(x) + MARGIN, 0, d.top.length - 1)]) return
  if (glow > 0) {
    const c = ((((yi >> 2) + 1) * d.CW) + (xi >> 2) + 1) * 3
    d.glare[c] += glow * r; d.glare[c + 1] += glow * g; d.glare[c + 2] += glow * b
    r = held(r); g = held(g); b = held(b)
  }
  const fx = px - xi, fy = py - yi, W3 = d.W * 3
  const p = (yi * d.W + xi) * 3, w0 = (1 - fx) * (1 - fy), w1 = fx * (1 - fy), w2 = (1 - fx) * fy, w3 = fx * fy
  const s = d.stars
  s[p] += r * w0; s[p + 1] += g * w0; s[p + 2] += b * w0
  s[p + 3] += r * w1; s[p + 4] += g * w1; s[p + 5] += b * w1
  s[p + W3] += r * w2; s[p + W3 + 1] += g * w2; s[p + W3 + 2] += b * w2
  s[p + W3 + 3] += r * w3; s[p + W3 + 4] += g * w3; s[p + W3 + 5] += b * w3
  const box = d.box
  if (xi < box.x0) box.x0 = xi
  if (xi + 1 > box.x1) box.x1 = xi + 1
  if (yi < box.y0) box.y0 = yi
  if (yi + 1 > box.y1) box.y1 = yi + 1
}

function bigSpot(d, x, y, sigma, r, g, b) {
  const reach = Math.ceil(sigma * 3), s2 = 1 / (2 * sigma * sigma)
  for (let j = -reach; j <= reach; j++) for (let i = -reach; i <= reach; i++) {
    const w = Math.exp(-(i * i + j * j) * s2)
    if (w > 0.01) spot(d, x + i, y + j, r * w, g * w, b * w, 0)
  }
  const cx = ((x + d.dx) >> 2) + 1, cy = ((y + d.dy) >> 2) + 1, light = TAU * sigma * sigma
  if (cx > 0 && cy > 0 && cx < d.CW && cy * d.CW * 3 < d.glare.length && y < d.top[clamp(Math.round(x) + MARGIN, 0, d.top.length - 1)]) {
    const c = (cy * d.CW + cx) * 3
    d.glare[c] += r * light; d.glare[c + 1] += g * light; d.glare[c + 2] += b * light
  }
}

function seeStars(shell, camera, evening) {
  // Where every star stands in the picture at every step, once for the whole film.
  const [cx, cy, cz] = shell.at
  for (const g of shell.groups) {
    if (g.u) continue
    g.u = new Float32Array(g.x.length); g.v = new Float32Array(g.x.length)
    for (let q = 0; q < g.x.length; q++) {
      const p = camera.see(cx + g.x[q], cy + g.y[q], cz + g.z[q])
      g.u[q] = p[0]; g.v[q] = p[1]
    }
  }
  const per = camera.focal / Math.hypot(...shell.at)
  // Sparks that a star leaves behind hang in the air, sink slowly and go with the wind.
  shell.drift = [(evening.wind[0] * camera.right[0] + evening.wind[2] * camera.right[2]) * per, 2.5 * per]
  shell.per = per
  shell.camera = camera
}

function drawShell(shell, d, r) {
  const sum = [0, 0, 0]
  const add = (c, v) => { sum[0] += c[0] * v; sum[1] += c[1] * v; sum[2] += c[2] * v }
  const rise = shell.rise
  if (d.shut > rise.start && d.open < shell.time + 3 * rise.tau && rise.power) drawRise(shell, d, add)
  if (d.shut <= shell.time) return sum
  const a1 = Math.max(0, d.open - shell.time), a2 = d.shut - shell.time, part = (a2 - a1) / d.shutter

  // The flash of the breaking charge.
  const f = shell.flash
  const flash = f.power * d.gain * f.tau * (Math.exp(-a1 / f.tau) - Math.exp(-a2 / f.tau)) / d.shutter
  if (flash > 0.02) {
    const [x, y] = [shell.groups[0].u[0], shell.groups[0].v[0]]
    const sigma = Math.max(0.6 * d.scale, f.size * shell.per)
    bigSpot(d, x, y, sigma, flash * f.linear[0], flash * f.linear[1], flash * f.linear[2])
    add(f.linear, flash * TAU * sigma * sigma)
  }

  for (const g of shell.groups) {
    if (a1 > g.life + (g.trail ? 3 * g.trail.tau : 0)) continue
    const s1 = a1 / STEP, s2 = a2 / STEP, last = g.steps - 2
    for (let i = 0; i < g.n; i++) {
      const at = i * g.steps
      if (g.trail) drawTrail(g, i, at, a2, shell, d, add)
      const glow = glowOf(Math.max(a2 - d.shutter / 2, a2 / 2), g.ends[i], g.burn)
      if (glow <= 0.01 || s1 > last) continue
      const m1 = Math.min(s1 | 0, last), m2 = Math.min(s2 | 0, last), e1 = Math.min(s1 - m1, 1), e2 = Math.min(s2 - m2, 1)
      const x1 = g.u[at + m1] + (g.u[at + m1 + 1] - g.u[at + m1]) * e1, y1 = g.v[at + m1] + (g.v[at + m1 + 1] - g.v[at + m1]) * e1
      const x2 = g.u[at + m2] + (g.u[at + m2 + 1] - g.u[at + m2]) * e2, y2 = g.v[at + m2] + (g.v[at + m2 + 1] - g.v[at + m2]) * e2
      const long = Math.hypot(x2 - x1, y2 - y1), n = Math.ceil(long / 0.8) + 1
      const unsteady = 1 + 0.18 * NOISE[(g.twinkle + i * 977 + ((a2 * 40) | 0) * 31) & (NOISE_SIZE - 1)]
      const power = g.power * d.gain * glow * part * Math.max(0.3, unsteady)
      const dyeNow = a2 < g.prime ? PRIME : g.second && a2 > g.change * g.burn ? g.second.linear : g.dye.linear
      // A moving star spreads its light along its way.
      const thin = power / Math.max(1, long), each = Math.max(1, long) / n
      for (let k = 0; k < n; k++) {
        const t = n > 1 ? k / (n - 1) : 0.5
        spotStreak(d, x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, dyeNow, thin, each)
      }
      add(dyeNow, power)
    }
    if (g.crackle) drawCrackle(g, a1, a2, shell, d, add)
  }
  return sum
}
const PRIME = [1, 0.62, 0.22]

function spotStreak(d, x, y, c, thin, each) {
  const px = x - 0.5 + d.dx, py = y - 0.5 + d.dy
  const xi = Math.floor(px), yi = Math.floor(py)
  if (xi < 1 || yi < 1 || xi >= d.W - 2 || yi >= d.H - 2) return
  if (y > d.top[clamp(Math.round(x) + MARGIN, 0, d.top.length - 1)]) return
  const cc = ((((yi >> 2) + 1) * d.CW) + (xi >> 2) + 1) * 3
  d.glare[cc] += thin * c[0] * each; d.glare[cc + 1] += thin * c[1] * each; d.glare[cc + 2] += thin * c[2] * each
  const r = held(thin * c[0]) * each, g = held(thin * c[1]) * each, b = held(thin * c[2]) * each
  const fx = px - xi, fy = py - yi, W3 = d.W * 3
  const p = (yi * d.W + xi) * 3, w0 = (1 - fx) * (1 - fy), w1 = fx * (1 - fy), w2 = (1 - fx) * fy, w3 = fx * fy
  const s = d.stars
  s[p] += r * w0; s[p + 1] += g * w0; s[p + 2] += b * w0
  s[p + 3] += r * w1; s[p + 4] += g * w1; s[p + 5] += b * w1
  s[p + W3] += r * w2; s[p + W3 + 1] += g * w2; s[p + W3 + 2] += b * w2
  s[p + W3 + 3] += r * w3; s[p + W3 + 4] += g * w3; s[p + W3 + 5] += b * w3
  const box = d.box
  if (xi < box.x0) box.x0 = xi
  if (xi + 1 > box.x1) box.x1 = xi + 1
  if (yi < box.y0) box.y0 = yi
  if (yi + 1 > box.y1) box.y1 = yi + 1
}

function drawTrail(g, i, at, now, shell, d, add) {
  const { tau, share } = g.trail, c = g.trail.dye.linear
  const end = Math.min(now, g.ends[i])
  const from = Math.max(0, now - 3.5 * tau)
  if (end <= from) return
  const s0 = (from / STEP) | 0, s1 = Math.min((end / STEP) | 0, g.steps - 2)
  let s = s1, total = 0
  while (s > s0) {
    // One spark for every 0.9 pixel of the way.
    const fast = Math.hypot(g.u[at + s] - g.u[at + s - 1], g.v[at + s] - g.v[at + s - 1])
    const stride = clamp(Math.floor(0.9 / (fast + 1e-4)), 1, 12)
    const age = now - s * STEP
    const power = g.power * d.gain * share / tau * Math.exp(-age / tau) * stride * STEP * glowOf(s * STEP, g.ends[i], g.burn)
    if (power > 0.002) {
      spotStreak(d, g.u[at + s] + shell.drift[0] * age, g.v[at + s] + shell.drift[1] * age, c, power, 1)
      total += power
    }
    s -= stride
  }
  add(c, total)
}

function drawRise(shell, d, add) {
  const { rise, at } = shell
  const see = rise.see ??= (() => {
    const list = [], { camera } = shell
    for (let t = 0; t <= rise.climb; t += 1 / 60) {
      const u = t / rise.climb, high = at[1] * (1 - (1 - u) * (1 - u))
      list.push(camera.see(rise.from[0] + (at[0] - rise.from[0]) * u, high, at[2]))
    }
    return list
  })()
  const now = d.shut - rise.start
  let total = 0
  for (let age = 0; age < 3 * rise.tau; age += 1 / 60) {
    const t = now - age
    if (t < 0) break
    if (t > rise.climb - rise.stop) continue
    const p = see[Math.min(see.length - 1, (t * 60) | 0)]
    const power = rise.power * d.gain * (age < 1 / 60 ? 1 : 0.5 / 60 / rise.tau * 2.5 * Math.exp(-age / rise.tau))
    spotStreak(d, p[0], p[1] + 2 * age * shell.per, rise.linear, power, 1)
    total += power
  }
  add(rise.linear, total)
}

function drawCrackle(g, a1, a2, shell, d, add) {
  const c = g.crackle
  if (!c.list) {
    const r = dice(Math.round(shell.time * 1e4), 'crackle')
    c.list = []
    for (let i = 0; i < g.n; i++) for (let k = 0; k < c.each; k++) {
      const age = g.ends[i] * r.roll(0.86, 1) + c.last * Math.pow(r.next(), 1.3)
      const s = Math.min((age / STEP) | 0, g.steps - 1), q = i * g.steps + s
      const wide = 0.05 * g.radius * shell.per
      c.list.push([age, g.u[q] + r.bell(0, wide), g.v[q] + r.bell(0, wide), g.power * c.power * r.log(0.4, 1.6)])
    }
    c.list.sort((a, b) => a[0] - b[0])
  }
  for (const [age, x, y, power] of c.list) {
    if (age < a1) continue
    if (age > a2) break
    // A crack lasts about 6 ms.
    const p = power * d.gain * Math.min(1, 0.006 / d.shutter * 3)
    spotStreak(d, x, y, c.dye.linear, p, 1)
    add(c.dye.linear, p)
  }
}

// ---------------------------------------------------------------- the still scene

function paintScene(show, r, wish) {
  const { width: W, height: H, camera, shells } = show
  const SW = W + 2 * MARGIN, SH = H + 2 * MARGIN, base = new Float32Array(SW * SH * 3)
  const sky = wish.sky ?? r.log(0.0015, 0.02), town = r.roll(0.5, 6)
  const tint = r.pick([[1.15, 1, 0.8], [1.25, 1, 0.65], [0.8, 0.95, 1.25], [1, 1, 1]])
  const clouds = r.chance(0.5) ? r.roll(0.15, 0.6) : 0
  const lumps = Array.from({ length: 24 }, () => [r.roll(0.01, 0.05), r.roll(0.02, 0.09), r.roll(0, TAU), r.roll(0.2, 1)])

  // Roofs and trees: never higher than half of the lowest burst.
  const lowest = Math.min(...shells.map(s => camera.rise(...camera.see(...s.at))))
  const roof = Math.min(lowest * r.roll(0.15, 0.55), 0.21)
  const top = new Float32Array(SW)
  let left = 0, level = 1
  const trees = r.chance(0.4)
  for (let x = 0; x < SW; x++) {
    if (left-- <= 0) { left = r.whole(5, 34); level = r.roll(0.35, 1) }
    const high = roof * (trees ? 0.75 + 0.25 * Math.sin(x * 0.13) + 0.08 * Math.sin(x * 0.9) : level)
    // The first row from above that looks lower than the roof.
    let low = -MARGIN, deep = H + MARGIN
    while (deep - low > 0.5) {
      const mid = (low + deep) / 2
      if (camera.rise(x - MARGIN + 0.5, mid) > high) low = mid
      else deep = mid
    }
    top[x] = deep
  }
  for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) {
    const px = x - MARGIN + 0.5, py = y - MARGIN + 0.5
    const above = camera.rise(px, py) * 180 / Math.PI
    let v = sky * (1 + town * Math.exp(-Math.max(0, above) / 9))
    if (clouds) {
      let c = 0
      for (let k = 0; k < 8; k++) c += lumps[k][3] * Math.sin(px * lumps[k][0] + py * lumps[k][1] + lumps[k][2])
      v *= clamp(1 + clouds * c * 0.6, 0.35, 2.4)
    }
    const under = py > top[x]
    if (under) v = sky * 0.25
    const i = (y * SW + x) * 3
    base[i] = v * tint[0]; base[i + 1] = v * tint[1]; base[i + 2] = v * tint[2]
  }

  // Lit windows.
  const lampList = []
  const dab = (x, y, c, size, halo) => {
    const reach = Math.ceil(halo ? 26 : size * 3)
    const xi = Math.round(x + MARGIN - 0.5), yi = Math.round(y + MARGIN - 0.5)
    for (let j = -reach; j <= reach; j++) for (let i = -reach; i <= reach; i++) {
      const sx = xi + i, sy = yi + j
      if (sx < 0 || sy < 0 || sx >= SW || sy >= SH) continue
      const d2 = (sx - x - MARGIN + 0.5) ** 2 + (sy - y - MARGIN + 0.5) ** 2
      const w = Math.exp(-d2 / (2 * size * size)) + (halo ? halo / Math.pow(1 + d2 / (size * size * 4), 1.4) : 0)
      if (w < 1e-4) continue
      const q = (sy * SW + sx) * 3
      base[q] += c[0] * w; base[q + 1] += c[1] * w; base[q + 2] += c[2] * w
    }
  }
  const windows = r.whole(0, 70)
  for (let k = 0; k < windows; k++) {
    const x = r.roll(-MARGIN, W + MARGIN), t = top[clamp(Math.round(x + MARGIN), 0, SW - 1)]
    const y = t + r.roll(2, 30)
    const strong = r.log(0.02, 0.5), c = r.pick([[1, 0.6, 0.26], [1, 0.78, 0.5], [0.7, 0.88, 1]]).map(v => v * strong)
    if (y < H + MARGIN - 1) dab(x, y, c, 0.55, 0)
  }
  // Street lamps: most of them low, one in five near the phone and high in the picture.
  const lamps = wish.lamps ?? (r.chance(0.2) ? 0 : r.whole(1, 7))
  for (let k = 0; k < lamps; k++) {
    const x = r.roll(0, W), t = Math.min(H * 0.98, top[clamp(Math.round(x + MARGIN), 0, SW - 1)])
    const y = r.chance(0.2) ? r.roll(H * 0.35, H * 0.95) : t + r.roll(-6, 14)
    const strong = r.log(1.2, 14), c = r.pick([[1, 0.42, 0.08], [1, 0.42, 0.08], [1, 0.9, 0.7], [0.8, 0.93, 1]]).map(v => v * strong)
    const size = r.log(0.7, 2.6)
    if (y < H + 4) { dab(x, y, c, size, r.log(0.004, 0.05)); lampList.push([x, y]) }
  }
  return { base, SW, SH, top, lamps: lampList }
}

// ---------------------------------------------------------------- smoke

function makePuffs(show, r) {
  const { camera, shells, wind, width: W, height: H } = show
  const puffs = []
  // Smoke of earlier shells hangs there already in half of the evenings.
  if (r.chance(0.5)) {
    for (let k = r.whole(1, 5); k > 0; k--) {
      const s = r.pick(shells)
      puffs.push({
        at: [s.at[0] + r.bell(0, s.radius), s.at[1] + r.bell(0, s.radius * 0.6), s.at[2] + r.bell(0, s.radius)], born: -r.roll(4, 14), size: s.radius * r.roll(0.4, 0.8),
        puff: { grow: 2, thick: r.log(0.05, 0.6), fade: r.roll(8, 20), blobs: Array.from({ length: 6 }, () => [r.bell(0, 0.6), r.bell(0, 0.3), r.roll(0.3, 0.7)]) },
      })
    }
  }
  for (const s of shells) puffs.push({ at: s.at, born: s.time, size: s.radius * 0.55, puff: s.puff })
  const grey = r.log(0.004, 0.03)

  return {
    light(haze, CW, CH, now, lights, gain, dx, dy) {
      let any = false
      for (const p of puffs) {
        const age = now - p.born
        if (age < 0 || age > p.puff.fade * 2.5) continue
        // The shape changes slowly, so it is painted seven times a second.
        const tick = Math.floor(now * 7)
        if (p.tick !== tick) { p.tick = tick; stamp(p, age, camera, wind, CW, CH, W, H) }
        if (!p.shape) continue
        const centre = [p.at[0] + wind[0] * age, p.at[1] + 0.5 * age, p.at[2] + wind[2] * age]
        // A puff of optical depth t sends t/4 * (size/distance)^2 of a lamp's light to the phone,
        // spread over the pixels that it covers.
        const size = p.shape.size, area = Math.max(12, Math.PI * p.shape.pixels * p.shape.pixels)
        let a = grey, b = grey * 0.9, c = grey * 0.85
        for (const { at, sum } of lights) {
          const far = (at[0] - centre[0]) ** 2 + (at[1] - centre[1]) ** 2 + (at[2] - centre[2]) ** 2
          const w = 0.25 * size * size / (far + 0.6 * size * size) / area
          a += sum[0] / gain * w; b += sum[1] / gain * w; c += sum[2] / gain * w
        }
        const thick = p.puff.thick * Math.min(1, 0.25 + age / 1.2) * Math.exp(-age / p.puff.fade) * gain
        a *= thick; b *= thick; c *= thick
        if (a + b + c < 3e-4) continue
        any = true
        const { x0, y0, w, h, data } = p.shape
        const sx = Math.round(dx / 4), sy = Math.round(dy / 4)
        for (let y = 0; y < h; y++) {
          const ty = y + y0 + sy
          if (ty < 0 || ty >= CH) continue
          for (let x = 0; x < w; x++) {
            const tx = x + x0 + sx
            if (tx < 0 || tx >= CW) continue
            const v = data[y * w + x]
            if (v < 0.004) continue
            const q = (ty * CW + tx) * 3
            haze[q] += a * v; haze[q + 1] += b * v; haze[q + 2] += c * v
          }
        }
      }
      return any
    },
  }

  function stamp(p, age, camera, wind, CW, CH) {
    const size = p.size * (0.35 + 0.65 * (1 - Math.exp(-age / p.puff.grow))) + 0.6 * age
    const blobs = p.puff.blobs.map(([bx, by, bs]) => {
      const [u, v] = camera.see(p.at[0] + wind[0] * age + bx * size * camera.right[0], p.at[1] + 0.5 * age + by * size, p.at[2] + wind[2] * age + bx * size * camera.right[2])
      const s = bs * size * camera.focal / Math.hypot(...p.at) / 4
      return [u / 4 + 0.5, v / 4 + 0.5, Math.max(0.8, s)]
    })
    const x0 = Math.max(0, Math.floor(Math.min(...blobs.map(b => b[0] - 2.3 * b[2])))), x1 = Math.min(CW - 1, Math.ceil(Math.max(...blobs.map(b => b[0] + 2.3 * b[2]))))
    const y0 = Math.max(0, Math.floor(Math.min(...blobs.map(b => b[1] - 2.3 * b[2])))), y1 = Math.min(CH - 1, Math.ceil(Math.max(...blobs.map(b => b[1] + 2.3 * b[2]))))
    const w = x1 - x0 + 1, h = y1 - y0 + 1
    if (w <= 0 || h <= 0) { p.shape = null; return }
    const data = p.shape?.data.length === w * h ? p.shape.data.fill(0) : new Float32Array(w * h)
    for (const [bx, by, bs] of blobs) {
      const k = 1 / (2 * bs * bs)
      for (let y = 0; y < h; y++) {
        const dy2 = (y + y0 - by) ** 2 * k
        if (dy2 > 4) continue
        for (let x = 0; x < w; x++) {
          const e = (x + x0 - bx) ** 2 * k + dy2
          if (e < 4) data[y * w + x] += Math.exp(-e) - 0.018
        }
      }
    }
    p.shape = { x0, y0, w, h, data, size, pixels: size * camera.focal / Math.hypot(...p.at) }
  }
}

// ---------------------------------------------------------------- other lights of the town

function makeExtras(show, scene, r, wish) {
  const { width: W, height: H, camera } = show
  const list = []
  if (wish.quiet) return list
  const { top } = scene
  const roofAt = x => top[clamp(Math.round(x + MARGIN), 0, top.length - 1)]
  // A red light on a tower: on and off once in one to two seconds.
  if (r.chance(0.22)) {
    const x = r.roll(W * 0.05, W * 0.95), y = Math.max(8, Math.min(H * 0.97, roofAt(x)) - r.roll(2, 30)), every = r.roll(1, 2.2), on = r.roll(0.2, 0.6) * every, p = r.log(0.6, 6), t0 = r.next()
    list.push((d, t) => { if ((t + t0) % every < on) spotStreak(d, x, y, [1, 0.12, 0.08], p * d.gain, 1.3) })
  }
  // An aeroplane: a steady light and a white flash once a second.
  if (r.chance(0.15)) {
    const x0 = r.roll(0, W), y0 = r.roll(H * 0.1, H * 0.6), v = r.roll(2, 9) * r.pick([-1, 1]), p = r.log(0.4, 3), t0 = r.next()
    list.push((d, t) => {
      const x = x0 + v * t, y = y0 + v * 0.1 * t
      spotStreak(d, x, y, [1, 0.8, 0.7], p * 0.3 * d.gain, 1)
      if ((t + t0) % 1 < 0.05) spotStreak(d, x, y, [1, 1, 1], p * 4 * d.gain, 1.5)
    })
  }
  // Cars on a street in front.
  if (r.chance(0.2)) {
    const y = Math.min(H - 6, roofAt(W / 2) + r.roll(6, 20)), v = r.roll(20, 90) * r.pick([-1, 1]), t0 = r.roll(0, 6), p = r.log(2, 15)
    if (y < H - 4) list.push((d, t) => {
      const x = (v > 0 ? -20 : W + 20) + v * (t - t0)
      if (x < 2 || x > W - 6) return
      const covered = d.top
      d.top = CLEAR
      for (const off of [0, 4]) spotStreak(d, x + off, y, v > 0 ? [1, 0.95, 0.8] : [1, 0.1, 0.06], p * d.gain, 1.4)
      d.top = covered
    })
  }
  // Bangers behind the roofs: the sky flashes there, nothing opens.
  if (r.chance(0.2)) {
    const flashes = Array.from({ length: r.whole(1, 6) }, () => [r.roll(0, show.duration), r.roll(0, W), r.log(0.05, 1)])
    list.push((d, t) => {
      for (const [at, x, p] of flashes) {
        const age = t - at
        if (age < 0 || age > 0.12) continue
        const y = Math.min(H - 3, roofAt(x)) - 1, glow = p * d.gain * Math.exp(-age / 0.03)
        if (y > 8) bigSpot(d, x, y - 2, 4.5, glow, glow * 0.85, glow * 0.6)
      }
    })
  }
  // Comets that go up and die without opening.
  if (r.chance(0.12)) {
    for (let k = r.whole(1, 3); k > 0; k--) {
      const site = r.pick(show.shells), t0 = r.roll(0, show.duration), T = r.roll(1.2, 2.6), high = site.at[1] * r.roll(0.5, 1), side = r.bell(0, 0.2) * high
      const c = dye(r.pick(['gold', 'red', 'green', 'white']), r).linear, p = show.evening.bright * r.roll(0.3, 1), tau = r.roll(0.1, 0.3)
      list.push((d, t) => {
        const now = t - t0
        if (now < 0 || now > T + 3 * tau) return
        for (let age = 0; age < 3 * tau; age += 1 / 60) {
          const u = (now - age) / T
          if (u < 0 || u > 1) continue
          const [x, y] = camera.see(site.at[0] + side * u, high * (1 - (1 - u) ** 2), site.at[2])
          spotStreak(d, x, y, c, p * d.gain * (age < 1 / 60 ? 1 - u * u : 0.03 / tau * Math.exp(-age / tau) * (1 - u * u)), 1)
        }
      })
    }
  }
  return list
}
const CLEAR = new Float32Array(1).fill(1e9)

// ---------------------------------------------------------------- sound

// Sound pressure in units of the threshold of hearing: 94 dB is about 50,000.
const loud = db => Math.pow(10, db / 20)

function record(show, wish = {}) {
  const { shells, already, duration, rate, seed, speed } = show
  const r = dice(seed, 'sound')
  const N = Math.ceil(duration * rate)
  const bangs = new Float32Array(N), rest = new Float32Array(N)
  const late = r.bell(0, 0.009) // sound and picture of a phone are not exactly together

  // The place: how much houses are in the way, and what throws the sound back.
  const hidden = r.chance(0.22) ? r.roll(5, 14) : 0
  const walls = Array.from({ length: r.whole(0, 6) }, () => ({ extra: r.log(0.03, 1.7), part: r.roll(0.08, 0.55) * (hidden ? 1.5 : 1), dull: r.roll(500, 2500) }))
  const roll = { level: r.roll(-32, -17), last: r.roll(0.15, 0.7) }

  const bang = (at, far, level, length, blocked, target, echo = 1) => {
    const peak = loud(level - 20 * Math.log10(far / 100) - blocked)
    const dull = Math.min(blocked ? 900 : 12000, 11000 * Math.pow(100 / far, 0.75))
    wave(target, rate, at, peak, length, dull)
    for (const wall of walls) wave(target, rate, at + wall.extra, peak * loud(blocked) * wall.part * echo * far / (far + 340 * wall.extra), length * 1.3, Math.min(dull * 1.5, wall.dull))
    rumble(target, rate, at + 0.004, peak * loud(roll.level) * echo, roll.last, Math.floor(r.next() * NOISE_SIZE))
  }
  const heard = []
  for (const shell of shells) {
    const at = shell.time + shell.delay + late, long = 0.0016 + shell.calibre * 1.7e-5
    const own = { shell, at, peak: 0 }
    heard.push(own)
    if (!shell.silent) bang(at, shell.distance, shell.level, long, hidden, bangs)
    // The mortar on the ground: a duller thump, seconds before.
    const ground = Math.hypot(shell.rise.from[0], shell.at[2])
    const up = shell.rise.start + ground / speed + late
    if (!shell.rise.rocket) bang(up, ground, shell.level - r.roll(7, 15), long * 2.6, hidden + 3, rest)
    else hiss(rest, rate, up, shell.rise.climb, loud(shell.level - 34 - 20 * Math.log10(ground / 100)), shell.rise.whistle, r)
    const g = shell.groups[0]
    if (g.crackle && !shell.silent) {
      const c = dice(Math.round(shell.time * 1e4), 'pops')
      for (let k = 0; k < g.n * g.crackle.each; k++) {
        const age = g.burn * 0.95 + g.crackle.last * Math.pow(c.next(), 1.3)
        wave(rest, rate, at + age, loud(shell.level - c.roll(20, 32) - 20 * Math.log10(shell.distance / 100) - hidden), 0.0004, 9000 * Math.pow(100 / shell.distance, 0.75) + 300)
      }
    }
  }
  for (const shell of already) bang(shell.time + shell.delay + late, shell.distance, shell.level, 0.0016 + shell.calibre * 1.7e-5, hidden, rest)
  // Bangers of the neighbours: loud, and not in the picture.
  if (r.chance(0.3)) {
    const often = r.log(0.05, 0.4)
    for (let t = -Math.log(1 - r.next()) / often; t < duration; t -= Math.log(1 - r.next()) / often) bang(t, r.log(40, 600), r.roll(92, 108), 0.002, r.chance(0.5) ? 8 : 0, rest)
  }

  // The air at the microphone.
  const town = loud(r.roll(38, 60)), gusty = loud(r.roll(40, 76))
  murmur(rest, rate, town, r)
  gusts(rest, rate, gusty, r)
  const people = r.whole(0, 3)
  for (let k = 0; k < people; k++) talk(rest, rate, duration, r, loud(r.roll(56, 76)))
  if (r.chance(0.6)) {
    // Ooh and aah, half a second after the light.
    for (const shell of shells) if (r.chance(0.55)) cheer(rest, rate, shell.time + r.roll(0.25, 1.3), r, loud(r.roll(60, 80)))
  }
  if (r.chance(0.12)) for (let k = r.whole(1, 5); k > 0; k--) wave(rest, rate, r.roll(0, duration), loud(r.roll(72, 92)), 0.0007, 7000)

  // Could a person hear this bang? Its first 40 ms against everything else around it.
  for (const own of heard) {
    const { shell } = own
    show.truth[shells.indexOf(shell)].heard = !shell.silent && audible(bangs, rest, rate, own.at)
  }

  return microphone(bangs, rest, rate, r)
}

function wave(out, rate, at, peak, long, dull) {
  // A blast wave: a hard front, then a dip (Friedlander), with the high notes taken by the air.
  const from = Math.round(at * rate), n = Math.ceil(long * 9 * rate + 4 * rate / dull)
  const a = 1 - Math.exp(-TAU * dull / rate)
  let one = 0, two = 0
  for (let i = 0; i < n; i++) {
    const t = i / rate / long
    const v = t < 8 ? peak * (1 - t) * Math.exp(-t) : 0
    one += (v - one) * a; two += (one - two) * a
    const q = from + i
    if (q >= 0 && q < out.length) out[q] += two
  }
}

function rumble(out, rate, at, level, last, grain) {
  const from = Math.max(0, Math.round(at * rate)), n = Math.min(out.length - from, Math.ceil(last * 5 * rate))
  const fall = Math.exp(-1 / (last * rate)), a = 1 - Math.exp(-TAU * 700 / rate)
  let v = level * 3, low = 0
  for (let i = 0; i < n; i++) {
    low += (NOISE[(grain + i) & (NOISE_SIZE - 1)] * v - low) * a
    out[from + i] += low
    v *= fall
  }
}

function hiss(out, rate, at, long, level, whistle, r) {
  const from = Math.round(at * rate), n = Math.ceil(long * rate), g = r.whole(0, NOISE_SIZE - 1), tone = r.roll(1800, 3400)
  let phase = 0, old = 0
  for (let i = Math.max(0, -from); i < n && from + i < out.length; i++) {
    const u = i / n, v = NOISE[(g + i) & (NOISE_SIZE - 1)], env = Math.min(1, u * 12) * (1 - u) ** 1.5
    phase += TAU * tone * (1 - 0.25 * u) / rate
    out[from + i] += env * level * ((v - old) * 0.7 + (whistle ? 2.5 * Math.sin(phase) : 0))
    old = v
  }
}

function murmur(out, rate, level, r) {
  const g = r.whole(0, NOISE_SIZE - 1), a = 1 - Math.exp(-TAU * 500 / rate)
  let low = 0
  for (let i = 0; i < out.length; i++) {
    const v = NOISE[(g + i) & (NOISE_SIZE - 1)]
    low += (v - low) * a
    out[i] += level * (2.6 * low + 0.12 * v)
  }
}

function gusts(out, rate, level, r) {
  const g = r.whole(0, NOISE_SIZE - 1), a = 1 - Math.exp(-TAU * r.roll(30, 110) / rate)
  const f1 = r.roll(0.15, 0.5) * TAU, f2 = r.roll(0.6, 1.7) * TAU, p1 = r.roll(0, TAU), p2 = r.roll(0, TAU)
  let one = 0, two = 0, env = 0
  for (let i = 0; i < out.length; i++) {
    if ((i & 255) === 0) { const t = i / rate; env = Math.max(0, 0.35 + 0.5 * Math.sin(f1 * t + p1) + 0.3 * Math.sin(f2 * t + p2)) }
    one += (NOISE[(g + 2 * i) & (NOISE_SIZE - 1)] - one) * a
    two += (one - two) * a
    out[i] += level * env * 22 * two
  }
}

const VOWELS = [[730, 1090, 2440], [530, 1840, 2480], [270, 2290, 3010], [570, 840, 2410], [300, 870, 2240]]
function voiceTable(f0, vowel, kid) {
  const table = new Float32Array(512), tall = kid ? 1.25 : 1
  for (let h = 1; h * f0 < 5000 && h < 40; h++) {
    let a = 0
    vowel.forEach((f, k) => { const w = 90 + 40 * k; a += [1, 0.5, 0.25][k] / (1 + ((h * f0 - f * tall) / w) ** 2) })
    a = (a + 0.02) / Math.sqrt(h)
    const p = h * h * 0.7
    for (let i = 0; i < 512; i++) table[i] += a * Math.sin(TAU * h * i / 512 + p)
  }
  let power = 0
  for (const v of table) power += v * v
  const k = 1 / Math.sqrt(power / 512)
  return table.map(v => v * k)
}

function syllable(out, rate, at, long, f0, f1, vowel, level, kid, r, hard) {
  const table = voiceTable((f0 + f1) / 2, vowel, kid), from = Math.round(at * rate), n = Math.round(long * rate)
  const attack = r.roll(0.018, 0.06) * rate, release = Math.min(0.08, long * 0.4) * rate
  let phase = 0
  for (let i = 0; i < n; i++) {
    const q = from + i
    phase += (f0 + (f1 - f0) * i / n) * (1 + 0.012 * Math.sin(i / rate * 34)) * 512 / rate
    if (q < 0 || q >= out.length) continue
    const env = Math.min(1, i / attack) * Math.min(1, (n - i) / release)
    out[q] += level * env * table[phase & 511]
  }
  if (hard) {
    // t, k, p, s in front of the vowel.
    const m = Math.round(hard * rate), g = r.whole(0, NOISE_SIZE - 1)
    let old = 0
    for (let i = 0; i < m; i++) {
      const q = from - m + i, v = NOISE[(g + i) & (NOISE_SIZE - 1)]
      if (q >= 0 && q < out.length) out[q] += level * r.roll(0.5, 0.52) * (v - old) * Math.exp(-3 * i / m)
      old = v
    }
  }
}

function talk(out, rate, duration, r, level) {
  const kid = r.chance(0.3), pitch = kid ? r.roll(240, 360) : r.roll(95, 230)
  let t = r.roll(0, 3)
  while (t < duration) {
    const many = r.whole(2, 11)
    for (let k = 0; k < many && t < duration; k++) {
      const long = r.roll(0.09, 0.26), f0 = pitch * r.roll(0.85, 1.25)
      syllable(out, rate, t, long, f0, f0 * r.roll(0.85, 1.1), r.pick(VOWELS), level * r.log(0.5, 1.4), kid, r, r.chance(0.5) ? r.log(0.006, 0.06) : 0)
      t += long + r.roll(0.02, 0.09)
    }
    t += r.log(0.4, 4)
  }
}

function cheer(out, rate, at, r, level) {
  for (let k = r.whole(1, 4); k > 0; k--) {
    const kid = r.chance(0.4), f0 = kid ? r.roll(300, 450) : r.roll(140, 300)
    syllable(out, rate, at + r.roll(0, 0.25), r.roll(0.4, 1.3), f0, f0 * r.roll(0.7, 1.2), r.pick([VOWELS[0], VOWELS[3], VOWELS[4]]), level * r.log(0.5, 1), kid, r, 0)
  }
}

function audible(bangs, rest, rate, at) {
  // Without the deep rumble that ears hardly notice: above about 120 Hz.
  const power = (buf, t0, t1) => {
    const a = 1 - Math.exp(-TAU * 120 / rate)
    let low = 0, sum = 0, n = 0
    const i0 = Math.max(0, Math.round((t0 - 0.02) * rate)), i1 = Math.min(buf.length, Math.round(t1 * rate)), start = Math.round(t0 * rate)
    for (let i = i0; i < i1; i++) {
      low += (buf[i] - low) * a
      if (i >= start) { sum += (buf[i] - low) ** 2; n++ }
    }
    return n ? sum / n : 0
  }
  if ((at + 0.06) * rate >= rest.length) return false
  const own = power(bangs, at - 0.002, at + 0.04)
  const others = Math.max(power(rest, at - 0.15, at + 0.04), power(bangs, at - 0.15, at - 0.004))
  return own > 4 * others
}

function microphone(bangs, rest, rate, r) {
  const N = rest.length, out = new Float32Array(N)
  // Small microphones do not hear deep notes. Then the level control: down in some
  // milliseconds, up again in a second, and a soft ceiling.
  const a = 1 - Math.exp(-TAU * r.roll(60, 130) / rate)
  const down = 1 - Math.exp(-1 / (r.log(0.002, 0.03) * rate)), up = 1 - Math.exp(-1 / (r.log(0.25, 2.2) * rate))
  const aim = r.roll(0.1, 0.25), firm = r.roll(0.45, 0.95), most = 1 / loud(r.roll(48, 60)) * 0.12
  const least = 1 / loud(r.roll(112, 122))
  let low = 0, level = loud(55)
  const hiss = 0.00025
  let g = Math.floor(r.next() * NOISE_SIZE)
  for (let i = 0; i < N; i++) {
    const p = bangs[i] + rest[i]
    low += (p - low) * a
    const v = p - low, size = Math.abs(v) * 1.4
    level += (size - level) * (size > level ? down : up)
    const wanted = Math.pow(loud(72) / Math.max(level, 1), firm) * aim / loud(72)
    const s = v * Math.min(most, Math.max(least, wanted)) + hiss * NOISE[g++ & (NOISE_SIZE - 1)]
    out[i] = s > 0.7 || s < -0.7 ? Math.sign(s) * (0.7 + 0.29 * (1 - Math.exp(-(Math.abs(s) - 0.7) / 0.29))) : s
  }
  return out
}
