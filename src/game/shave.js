import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { baseZ } from './skin.js'
import * as C from './config.js'
import { sfx, buzz } from './audio.js'
import { get, setS } from './store.js'

// Afeitado en 5 pasos. Una textura pintada en CPU guarda el estado de la piel:
// R = suciedad, G = espuma, B = agua, A = irritación.
const W = 128, H = 256, HAIRS = 1500, MARGIN = 1.14, LIFT = 0.5
const SOUND = ['sponge', 'foam', 'razor', 'water', 'lotion']
// Hacia dónde termina de ir cada canal al completar un paso (null = se queda igual)
const SETTLE = [[0, null, 220, null], [null, 255, null, null], [null, null, null, null], [0, 0, 230, null], [0, 0, 90, 0]]
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const O = new THREE.Object3D()
const WATER = new THREE.Color('#d8f2ff'), WHITE = new THREE.Color('#ffffff'), LOTION = new THREE.Color('#ffd9e6')

function toolMeshes() {
  const std = (color, roughness, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness })
  const make = (parts) => { const g = new THREE.Group(); for (const [geo, mat, x, y, z] of parts) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m) } g.visible = false; return g }
  // El mango sale hacia abajo y hacia la cámara, como lo sostendría el jugador
  const handle = (g, geo, mat, len, from = 0.1) => {
    const m = new THREE.Mesh(geo, mat), d = new THREE.Vector3(0.28, -0.86, 0.5).normalize()
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d); m.position.copy(d).multiplyScalar(len / 2 + from); g.add(m)
    return g
  }
  const steel = std('#dfe6ea', 0.18, 1)
  const sponge = make([[new RoundedBoxGeometry(1.5, 1, 0.42, 4, 0.16), std('#ffd23f', 0.95), 0, 0, 0.42], [new RoundedBoxGeometry(1.5, 1, 0.16, 3, 0.07), std('#2fa56a', 1), 0, 0, 0.14]])
  const bristle = new THREE.LatheGeometry([[0, -0.15], [0.35, -0.12], [0.6, 0.02], [0.62, 0.25], [0.42, 0.75], [0.3, 1.05]].map((a) => new THREE.Vector2(...a)), 24)
  const brush = new THREE.Group(), inner = make([[bristle, std('#f3e6cf', 0.95), 0, 0, 0], [new THREE.CylinderGeometry(0.34, 0.32, 0.3, 24), std('#e8b84a', 0.2, 1), 0, 1.12, 0], [new THREE.CapsuleGeometry(0.32, 1.1, 8, 20), std('#5a2230', 0.25), 0, 1.95, 0]])
  inner.visible = true; inner.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0.25, -0.62, 0.75).normalize()); brush.add(inner); brush.visible = false
  const razor = make([
    [new RoundedBoxGeometry(1.5, 0.42, 0.16, 3, 0.06), std('#2c3a55', 0.35), 0, 0, 0.2],
    [new THREE.BoxGeometry(1.36, 0.035, 0.05), steel, 0, 0.1, 0.29], [new THREE.BoxGeometry(1.36, 0.035, 0.05), steel, 0, 0.02, 0.29], [new THREE.BoxGeometry(1.36, 0.035, 0.05), steel, 0, -0.06, 0.29],
    [new THREE.BoxGeometry(1.4, 0.07, 0.05), std('#63dcb4', 0.4), 0, 0.17, 0.29],
  ])
  handle(razor, new THREE.CapsuleGeometry(0.15, 3.4, 8, 16), steel, 3.4, 0.35)
  const shower = make([[new THREE.SphereGeometry(0.66, 28, 14, 0, 6.2832, 0, 1.45).rotateX(Math.PI / 2).scale(1, 1, 0.5), std('#4aa9c9', 0.28), 0, 0, 0.95], [new THREE.TorusGeometry(0.64, 0.07, 10, 32), std('#9fb2bd', 0.3, 0.9), 0, 0, 1], [new THREE.TorusGeometry(0.3, 0.035, 8, 28), std('#d8f2ff', 0.3), 0, 0, 1.24]])
  const sh = handle(new THREE.Group(), new THREE.CapsuleGeometry(0.17, 3.4, 8, 16), steel, 3.4, 0.4); sh.position.z = 1.1; shower.add(sh)
  const pad = make([[new THREE.SphereGeometry(0.62, 26, 16).scale(1, 1, 0.6), std('#f3b3c8', 0.95), 0, 0, 0.36]])
  return [sponge, brush, razor, shower, pad]
}

export class Shave {
  constructor(engine) {
    this.e = engine; this.active = false
    this.data = new Uint8Array(W * H * 4)
    this.done = new Uint8Array(W * H)
    this.tex = new THREE.DataTexture(this.data, W, H, THREE.RGBAFormat)
    this.tex.magFilter = this.tex.minFilter = THREE.LinearFilter
    this.tex.needsUpdate = true
    engine.skin.uniforms.uMask.value = this.tex
    this.tools = toolMeshes()
    engine.scene.add(...this.tools)
    this.seed = Array.from({ length: HAIRS }, () => ({ u: Math.random() * 2 - 1, v: Math.random() * 2 - 1, a: Math.random(), b: Math.random(), c: Math.random() }))
    this.cut = new Uint8Array(HAIRS)
    // Restos de espuma que deja la navaja: grumos sueltos de tamaño irregular
    this.grit = new Float32Array(W * H)
    for (let n = 0; n < 420; n++) {
      const cx = Math.random() * W, cy = Math.random() * H, r = 0.7 + Math.random() ** 2 * 2.2
      for (let b = Math.max(0, Math.floor(cy - r * 2)); b < Math.min(H, cy + r * 2); b++) for (let a = Math.max(0, Math.floor(cx - r * 2)); a < Math.min(W, cx + r * 2); a++) {
        const i = b * W + a; this.grit[i] = Math.max(this.grit[i], Math.exp(-((a - cx) ** 2 + (b - cy) ** 2) / (r * r)))
      }
    }
  }

  start() {
    this.active = true; this.step = 0; this.cuts = 0; this.clog = 0; this.pct = 0; this.settling = 0; this.msg = ''; this.msgT = 0; this.over = false; this.hairCount = 0
    for (let i = 0; i < W * H; i++) { this.data[i * 4] = 255; this.data[i * 4 + 1] = this.data[i * 4 + 2] = this.data[i * 4 + 3] = 0 }
    this.cut.fill(0); this.done.fill(0); this.tex.needsUpdate = true
    this.e.skin.uniforms.uShave.value = 1
    this.build()
    this.e.fx.banner(C.SHAVE_STEPS[0].banner)
  }
  stop() {
    this.active = false; this.e.skin.uniforms.uShave.value = 0
    this.tools.forEach((t) => (t.visible = false))
    this.dropHair(); sfx.rub(null, 0)
  }
  dropHair() { if (this.hair) { this.e.scene.remove(this.hair); this.hair.geometry.dispose(); this.hair.material.dispose(); this.hair.dispose(); this.hair = null } }

  // Coordenadas relativas a la pantalla: al girar o entrar en pantalla completa no se pierde lo afeitado
  build() {
    const e = this.e, z = e.zone
    this.sx = e.halfW * MARGIN; this.sy = e.halfH * MARGIN
    e.skin.uniforms.uMaskS.value.set(0.5 / this.sx, 0.5 / this.sy)
    this.area = { x: 0.93 / MARGIN, y0: -0.7 / MARGIN, y1: 0.6 / MARGIN }
    this.dropHair()
    const g = new THREE.CylinderGeometry(0.004, 0.021, 1, 4, 4, true); g.translate(0, 0.5, 0)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + p.getY(i) ** 2 * 0.3)
    g.computeVertexNormals()
    this.hairColor = new THREE.Color(z.fur || z.hairColor)
    const h = (this.hair = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: this.hairColor, roughness: 0.5 }), HAIRS))
    h.frustumCulled = false
    for (let i = 0; i < HAIRS; i++) this.setHair(i)
    e.scene.add(h)
  }
  setHair(i) {
    const s = this.seed[i], x = s.u * this.sx, y = s.v * this.sy
    O.position.set(x, y, baseZ(x, y) - 0.03); O.rotation.order = 'ZXY'
    O.rotation.set(0.5 + s.a * 0.6, (s.b - 0.5) * 1.2, Math.PI + (s.c - 0.5) * 0.9 + Math.sin(x * 0.7 + y * 0.4) * 0.4)
    if (this.cut[i]) O.scale.setScalar(0.0001); else O.scale.set(1, 0.5 + s.b * 0.45, 1)
    ; O.updateMatrix(); this.hair.setMatrixAt(i, O.matrix)
  }
  counts(s) { return Math.abs(s.u) < this.area.x && s.v > this.area.y0 && s.v < this.area.y1 }

  say(msg) { this.msg = msg; this.msgT = 1.8 }

  // Pinta una cápsula entre dos puntos. k = intensidad según lo recorrido
  paint(x0, y0, x1, y1, r, k) {
    const d = this.data, st = this.step
    const X = (x) => ((x / this.sx) * 0.5 + 0.5) * W, Y = (y) => ((y / this.sy) * 0.5 + 0.5) * H
    const a0 = clamp(Math.floor(X(Math.min(x0, x1) - r)), 0, W - 1), a1 = clamp(Math.ceil(X(Math.max(x0, x1) + r)), 0, W - 1)
    const b0 = clamp(Math.floor(Y(Math.min(y0, y1) - r)), 0, H - 1), b1 = clamp(Math.ceil(Y(Math.max(y0, y1) + r)), 0, H - 1)
    const dx = x1 - x0, dy = y1 - y0, L = dx * dx + dy * dy || 1e-6
    for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) {
      const x = ((a + 0.5) / W * 2 - 1) * this.sx, y = ((b + 0.5) / H * 2 - 1) * this.sy
      const t = clamp(((x - x0) * dx + (y - y0) * dy) / L, 0, 1), q = Math.hypot(x - x0 - dx * t, y - y0 - dy * t) / r
      if (q >= 1) continue
      const w = q < 0.6 ? 1 : 1 - (q - 0.6) / 0.4, i = b * W + a, j = i * 4, m = Math.min(1, w * k)
      this.done[i] = Math.min(255, this.done[i] + m * 255 + 1)
      if (st === 0) { d[j] *= 1 - m; d[j + 2] = Math.max(d[j + 2], w * 220) }
      else if (st === 1) d[j + 1] = Math.min(255, d[j + 1] + m * 255 + 1)
      else if (st === 2) { d[j + 1] = Math.min(d[j + 1], 255 * (1 - w) + this.grit[i] * 210); d[j + 3] = Math.max(d[j + 3], w * 70) }
      else if (st === 3) { d[j + 1] *= 1 - m; d[j + 2] = Math.max(d[j + 2], w * 240) }
      else { d[j + 3] *= 1 - m; d[j + 2] = Math.max(d[j + 2] * (1 - m), 110 * w) }
    }
    this.tex.needsUpdate = true
  }

  // Corta los pelos bajo la navaja. Con poca fuerza para el nivel, algunos resisten y piden otra pasada
  mow(x0, y0, x1, y1, r) {
    const s = get().s, grip = clamp((C.forceOf(s) / C.levelHp(s.level)) * 0.75, 0.3, 1)
    const dx = x1 - x0, dy = y1 - y0, L = dx * dx + dy * dy || 1e-6
    let n = 0
    for (let i = 0; i < HAIRS; i++) {
      if (this.cut[i]) continue
      const h = this.seed[i], x = h.u * this.sx, y = h.v * this.sy
      const t = clamp(((x - x0) * dx + (y - y0) * dy) / L, 0, 1)
      if (Math.hypot(x - x0 - dx * t, y - y0 - dy * t) > r * 0.92 || Math.random() > grip) continue
      this.cut[i] = 1; this.setHair(i); n++
      if (n < 5) this.e.drops.add(x, y, baseZ(x, y) + 0.4, (Math.random() - 0.5) * 2, Math.random() * 1.5, 2 + Math.random() * 2, 0.035, this.hairColor, 0.7)
    }
    if (n) { this.hair.instanceMatrix.needsUpdate = true; this.hairCount += n }
  }

  update(dt, pointers, paused) {
    if (!this.active) return
    const e = this.e, s = get().s, tool = this.tools[Math.min(this.step, 4)]
    this.tools.forEach((t) => { if (t !== tool) t.visible = false })
    if ((this.msgT -= dt) <= 0) this.msg = ''
    let speed = 0, vis = false
    if (this.settling > 0) this.settle(dt)
    else if (!paused && !this.over) for (const o of pointers) {
      const x = o.x, y = o.y + LIFT
      if (o.lx === undefined) { o.lx = x; o.ly = y; o.v = 0 }
      const dist = Math.hypot(x - o.lx, y - o.ly), r = C.shaveRadius(s.up.filo) * (this.step === 2 ? 1 : 1.25)
      o.v += (dist / Math.max(dt, 0.008) - o.v) * 0.25
      if (this.step !== 2) { this.paint(o.lx, o.ly, x, y, r, dist * 1.1 + dt * 1.2); this.spray(dt, x, y, dist, r) }
      else if (dist > 0.004) this.shaveStroke(o, x, y, dist, r)
      speed = Math.max(speed, Math.min(1, o.v / 11)); vis = true
      if (!tool.visible) tool.position.set(x, y, 3)
      const foam = this.step === 1 || this.step === 2 ? 0.2 : 0.02
      tool.position.lerp(O.position.set(x, y, baseZ(x, y) + foam), 1 - Math.exp(-dt * 30))
      tool.rotation.z += (clamp((x - o.lx) * -1.6, -0.5, 0.5) - tool.rotation.z) * 0.15
      o.lx = x; o.ly = y
      sfx.pan(x / e.halfW)
    }
    tool.visible = vis
    sfx.rub(vis ? SOUND[this.step] : null, speed + (this.step === 3 && vis ? 0.35 : 0))
    if (vis && speed > 0.15 && (this.bz = (this.bz || 0) + dt) > 0.11) { this.bz = 0; buzz(this.step === 2 ? 9 : 5) }
    if (!this.settling && !this.over && (this.ct = (this.ct || 0) + dt) > 0.15) { this.ct = 0; this.measure() }
  }

  spray(dt, x, y, dist, r) {
    const rate = this.step === 3 ? 60 : dist * 26, D = this.e.drops
    if (Math.random() > rate * (this.step === 3 ? dt : 0.12)) return
    const c = this.step === 1 ? WHITE : this.step === 4 ? LOTION : WATER, a = Math.random() * 6.28, k = Math.random() * r
    D.add(x + Math.cos(a) * k, y + Math.sin(a) * k, baseZ(x, y) + (this.step === 3 ? 1 : 0.3), Math.cos(a) * 1.5, Math.sin(a) * 1.5, this.step === 3 ? -6 : 1.5, 0.03 + Math.random() * 0.05, c, 0.6)
  }

  shaveStroke(o, x, y, dist, r) {
    const s = get().s
    this.clog += dist * 0.085 / (1 + s.up.filo * 0.04)
    if (this.clog >= 1) { if (!this.msg) { this.say('Navaja llena: levanta el dedo'); buzz(30) } return }
    this.paint(o.lx, o.ly, x, y, r, 1); this.mow(o.lx, o.ly, x, y, r)
    if (Math.random() < 0.3) this.e.drops.add(x, y, baseZ(x, y) + 0.4, (Math.random() - 0.5) * 2, -1, 2, 0.06 + Math.random() * 0.06, WHITE, 0.9)
    // Ir demasiado rápido corta; el margen se estrecha con los niveles
    const limit = Math.max(18, 32 - s.level * 0.15)
    this.coolCut = Math.max(0, (this.coolCut || 0) - dist)
    if (o.v > limit && !this.coolCut) {
      this.cuts++; this.coolCut = 9; o.v = 0
      this.e.drops.burst(x, y, baseZ(x, y) + 0.2, 9, 2.4, 0.06, [this.e.blood])
      this.scar(x, y)
      this.say('¡Corte! Más despacio'); sfx.cut(); buzz([40, 30, 40]); this.e.shake = 0.25
    }
  }
  scar(x, y) {
    for (let b = 0; b < H; b++) for (let a = 0; a < W; a++) {
      const px = ((a + 0.5) / W * 2 - 1) * this.sx - x, py = ((b + 0.5) / H * 2 - 1) * this.sy - y, q = (px * px + py * py * 5) / 0.3
      if (q < 1) this.data[(b * W + a) * 4 + 3] = 255
    }
  }
  lift() { if (this.active && this.step === 2 && this.clog > 0.15 && !this.settling) { this.clog = 0; sfx.rinse(); if (this.msgT > 0 && this.msg.startsWith('Navaja')) this.msg = '' } }

  measure() {
    let n = 0, ok = 0
    if (this.step === 2) { for (let i = 0; i < HAIRS; i++) if (this.counts(this.seed[i])) { n++; ok += this.cut[i] } }
    else {
      const a0 = Math.floor((0.5 - this.area.x / 2) * W), a1 = Math.ceil((0.5 + this.area.x / 2) * W), b0 = Math.floor((this.area.y0 / 2 + 0.5) * H), b1 = Math.ceil((this.area.y1 / 2 + 0.5) * H)
      for (let b = b0; b < b1; b += 2) for (let a = a0; a < a1; a += 2) { n++; if (this.done[b * W + a] > 130) ok++ }
    }
    this.pct = Math.min(1, ok / n / 0.95)
    if (this.pct >= 1) {
      this.settling = 0.55; sfx.win(); buzz([20, 30, 40])
      const v = (C.levelReward(get().s.level) * C.valueOf(get().s)) * 1.5
      setS({ coins: get().s.coins + v })
      this.e.fx.float([innerWidth / 2, innerHeight * 0.4], '+' + C.fmt(v), 'gold')
    }
  }
  // Completa lo poco que faltaba y pasa al siguiente paso
  settle(dt) {
    const d = this.data, T = SETTLE[this.step], k = 1 - Math.exp(-dt * 9)
    for (let c = 0; c < 4; c++) { const t = T[c]; if (t !== null) for (let j = c; j < d.length; j += 4) d[j] += Math.trunc((t - d[j]) * k) || Math.sign(t - d[j]) }
    if (this.step === 2 && this.settling === 0.55) {
      for (let i = 0; i < HAIRS; i++) if (!this.cut[i]) { this.cut[i] = 1; this.setHair(i) }
      this.hair.instanceMatrix.needsUpdate = true
      for (let i = 0; i < W * H; i++) d[i * 4 + 1] = Math.min(d[i * 4 + 1], this.grit[i] * 210)
    }
    this.tex.needsUpdate = true
    if ((this.settling -= dt) > 0) return
    this.settling = 0; this.done.fill(0); this.msg = ''
    if (++this.step < 5) { this.pct = 0; this.clog = 0; this.e.fx.banner(C.SHAVE_STEPS[this.step].banner); return }
    this.step = 4; this.over = true
    const s = get().s, stars = this.cuts === 0 ? 3 : this.cuts <= 2 ? 2 : 1
    setS({ stats: { ...s.stats, shaves: s.stats.shaves + 1, hairs: s.stats.hairs + this.hairCount } })
    this.e.clear(C.shaveReward(s, stars), ['', '¡AFEITADO!', '¡BIEN HECHO!', '¡PERFECTO!'][stars])
  }
  ui() { return { step: this.step, pct: Math.round(this.pct * 100), cuts: this.cuts, clog: Math.min(1, this.clog), msg: this.msg } }
  dispose() { this.dropHair(); this.tex.dispose() }
}
