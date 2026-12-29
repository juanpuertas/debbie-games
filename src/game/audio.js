// Todo el sonido se sintetiza: no hay archivos que descargar.
// ASMR: texturas hechas de granos cortos y húmedos, panorámicas según dónde tocas (mejor con audífonos).
let ctx, out, noise, touch, chime, rain, wet, rub
export const audio = { on: true, asmr: true, vibrate: true }

function loop(type, f, q) {
  const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain()
  s.buffer = noise; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0
  s.connect(fl).connect(g); s.start(0, Math.random() * 2)
  return { f: fl, g }
}

export function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return
    ctx = new AC()
    const comp = ctx.createDynamicsCompressor()
    out = ctx.createGain(); out.gain.value = 1.7
    out.connect(comp).connect(ctx.destination)
    noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate)
    const d = noise.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    // Bus cercano: panorámica + un cuarto muy pequeño
    touch = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain()
    touch.connect(out)
    const ir = ctx.createBuffer(2, ctx.sampleRate * 0.35, ctx.sampleRate)
    for (let c = 0; c < 2; c++) { const b = ir.getChannelData(c); for (let i = 0; i < b.length; i++) b[i] = (Math.random() * 2 - 1) * (1 - i / b.length) ** 4 }
    const rev = ctx.createConvolver(), send = ctx.createGain(); rev.buffer = ir; send.gain.value = 0.22
    touch.connect(send).connect(rev).connect(out)
    chime = ctx.createGain(); chime.connect(out)
    wet = loop('bandpass', 420, 4); wet.g.connect(touch)
    rub = loop('bandpass', 900, 1); rub.g.connect(touch)
    rain = loop('lowpass', 700, 0.3); rain.g.connect(out)
    if (import.meta.env.DEV) window.__audio = { ctx, out, sfx }
  }
  if (ctx.state !== 'running') ctx.resume()
  applyMix()
}
export const suspend = () => ctx && ctx.state === 'running' && ctx.suspend()
export function applyMix() {
  if (!ctx) return
  const t = ctx.currentTime
  chime.gain.setTargetAtTime(audio.asmr ? 0.3 : 1, t, 0.05)
  rain.g.gain.setTargetAtTime(audio.on && audio.asmr ? 0.03 : 0, t, 0.6)
}

const ok = () => ctx && audio.on && ctx.state === 'running'
const R = (a, b) => a + Math.random() * (b - a)
function env(g, t, a, peak, d) {
  g.gain.setValueAtTime(0.0001, t)
  g.gain.linearRampToValueAtTime(peak, t + a)
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d)
}
function tone(type, f0, f1, dur, vol, delay = 0, to = touch) {
  const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain()
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur)
  env(g, t, 0.004, vol, dur); o.connect(g).connect(to); o.start(t); o.stop(t + dur + 0.05)
}
function hiss(f0, f1, q, dur, vol, delay = 0, to = touch) {
  const t = ctx.currentTime + delay, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
  s.buffer = noise; f.type = 'bandpass'; f.Q.value = q
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur)
  env(g, t, 0.003, vol, dur); s.connect(f).connect(g).connect(to); s.start(t, Math.random() * 2); s.stop(t + dur + 0.05)
}
// Dispara `fn` unas `rate` veces por segundo, a intervalos irregulares
const next = {}
function grains(id, rate, fn) {
  const t = ctx.currentTime
  if (!(next[id] > t - 0.2)) next[id] = t
  for (let i = 0; i < 4 && next[id] < t + 0.02; i++) { fn(Math.max(0, next[id] - t)); next[id] += R(0.35, 1.65) / rate }
}
const blup = (lo, hi, v, d) => { const f = R(lo, hi); tone('sine', f, f * R(1.5, 2.6), R(0.025, 0.06), v, d) }

const RUB = {
  sponge: { f: 750, q: 1.1, v: 0.3, g: (s, d) => (Math.random() < 0.6 ? hiss(R(500, 1500), 350, 5, 0.05, 0.28 * s, d) : blup(240, 520, 0.12 * s, d)), n: 24 },
  foam: { f: 3600, q: 0.7, v: 0.09, g: (s, d) => hiss(R(4500, 9000), 4000, 7, 0.014, 0.3 * s, d), n: 60 },
  razor: { f: 4300, q: 1.7, v: 0.26, g: (s, d) => hiss(R(2400, 6200), 2200, 9, 0.012, 0.6 * s, d), n: 46 },
  water: { f: 1200, q: 0.5, v: 0.3, g: (s, d) => blup(420, 1300, 0.12 * s, d), n: 30 },
  lotion: { f: 950, q: 0.9, v: 0.15, g: (s, d) => hiss(R(350, 900), 260, 4, 0.07, 0.26 * s, d), n: 13 },
}

export const sfx = {
  pan(v) { if (ctx && touch.pan) touch.pan.setTargetAtTime(Math.max(-0.75, Math.min(0.75, v)), ctx.currentTime, 0.03) },
  // Chapoteo mientras se aprieta: colchón grave + burbujas y chasquidos húmedos
  squeeze(level, pitch = 1) {
    if (!ctx) return
    const t = ctx.currentTime, on = ok() && level > 0
    wet.g.gain.setTargetAtTime(on ? level * 0.2 : 0, t, 0.05)
    wet.f.frequency.setTargetAtTime(240 + pitch * 480 + Math.sin(t * 31) * 90, t, 0.03)
    if (on) grains('wet', 10 + level * 26, (d) => {
      if (Math.random() < 0.45) blup(110, 330 + pitch * 220, 0.26 * level, d)
      else hiss(R(380, 1500), R(180, 420), R(3, 8), R(0.03, 0.09), 0.5 * level, d)
    })
  },
  // Roce continuo del afeitado; speed 0..1
  rub(kind, speed) {
    if (!ctx) return
    const t = ctx.currentTime, k = RUB[kind], on = ok() && k && speed > 0.02
    rub.g.gain.setTargetAtTime(on ? k.v * Math.min(1, 0.25 + speed) : 0, t, on ? 0.03 : 0.07)
    if (!on) return
    rub.f.frequency.setTargetAtTime(k.f * (0.8 + speed * 0.5), t, 0.04); rub.f.Q.value = k.q
    grains('rub', k.n * (0.4 + speed), (d) => k.g(0.4 + speed * 0.6, d))
  },
  pop(size = 1) {
    if (!ok()) return
    const v = audio.asmr ? 0.75 : 1
    tone('sine', 480 / size, 65 / size, 0.13 * size, 0.75 * v)
    hiss(1700 / size, 240, 0.9, 0.2 * size, 0.7 * v)
    for (let i = 0; i < 7; i++) hiss(R(500, 1600), 240, 6, 0.05, 0.4 * v, 0.05 + i * R(0.02, 0.05) * size)
    for (let i = 0; i < 3; i++) blup(140, 420, 0.25, 0.08 + i * 0.07)
    if (size > 1.4) tone('sine', 110, 28, 0.6, 0.85 * v)
  },
  plop() { if (ok()) { tone('sine', 190, 760, 0.09, 0.55); hiss(900, 2200, 3, 0.08, 0.3) } },
  tap() { if (ok()) { tone('sine', 230, 120, 0.07, 0.4); hiss(1500, 500, 3, 0.04, 0.35) } },
  crust() { if (ok()) for (let i = 0; i < 4; i++) hiss(R(1800, 4200), 1200, 8, 0.02, 0.6, i * R(0.01, 0.03)) },
  cut() { if (ok()) { hiss(5200, 2600, 4, 0.12, 0.5); tone('sine', 320, 160, 0.16, 0.25) } },
  rinse() { if (ok()) { hiss(700, 2400, 1, 0.28, 0.4); for (let i = 0; i < 6; i++) blup(400, 1200, 0.15, i * 0.04) } },
  coin(n = 0) { if (ok()) { const f = 700 * 1.0595 ** Math.min(n, 20); tone('triangle', f, f * 1.5, 0.11, 0.22, 0, chime) } },
  crit() { if (ok()) [0, 4, 7, 12].forEach((s, i) => tone('triangle', 600 * 2 ** (s / 12), 610 * 2 ** (s / 12), 0.16, 0.3, i * 0.045, chime)) },
  buy() { if (ok()) { tone('triangle', 520, 540, 0.09, 0.3, 0, out); tone('triangle', 780, 800, 0.15, 0.3, 0.07, out) } },
  no() { if (ok()) tone('triangle', 180, 120, 0.12, 0.3, 0, out) },
  win() { if (ok()) [0, 4, 7, 12, 16].forEach((s, i) => tone('sine', 440 * 2 ** (s / 12), 442 * 2 ** (s / 12), 0.4, 0.5, i * 0.1, chime)) },
  lose() { if (ok()) [0, -3, -7].forEach((s, i) => tone('triangle', 300 * 2 ** (s / 12), 260 * 2 ** (s / 12), 0.35, 0.4, i * 0.18, chime)) },
  boss() { if (ok()) { tone('sine', 70, 42, 1.1, 0.6); hiss(200, 80, 2, 1, 0.4) } },
  wipe() { if (ok()) hiss(500, 2400, 0.8, 0.6, 0.25) },
}
export const buzz = (p) => { if (audio.vibrate && navigator.vibrate) try { navigator.vibrate(p) } catch { /* sin vibración */ } }
