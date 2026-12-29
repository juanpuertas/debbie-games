import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import * as C from './config.js'
import { createSkin, baseZ, MAX_BUMPS, MAX_PRESS } from './skin.js'
import { Drops, Strand } from './fluids.js'
import { ToolPairs } from './tools.js'
import { sfx, buzz } from './audio.js'
import { Shave } from './shave.js'
import { get, set, setS } from './store.js'

const rand = (a, b) => a + Math.random() * (b - a)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const FOV = 36
const col = (c) => new THREE.Color(c)
const RAINBOW = ['#ff5d8f', '#ffc93d', '#4fe0a0', '#4cb8ff', '#b07bff'].map(col)

export class Engine {
  constructor(canvas, fx) {
    this.canvas = canvas; this.fx = fx
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false, stencil: false }))
    r.toneMapping = THREE.NeutralToneMapping
    r.toneMappingExposure = 0.8
    this.scene = new THREE.Scene()
    const pm = new THREE.PMREMGenerator(r)
    this.env = pm.fromScene(new RoomEnvironment(), 0.03).texture
    pm.dispose()
    this.scene.environment = this.env
    this.scene.environmentIntensity = 1
    const key = new THREE.DirectionalLight('#fff1e0', 2.1); key.position.set(-5, 6.2, 6.2)
    this.scene.add(key, new THREE.HemisphereLight('#fff3dc', '#c98a6a', 0.9))
    this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 90)

    this.skin = createSkin(); this.scene.add(this.skin.mesh)
    this.drops = new Drops(this.scene)
    this.wetMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, envMapIntensity: 1.1 })
    this.strands = Array.from({ length: 9 }, () => new Strand(this.scene, this.wetMat))
    this.tools = new ToolPairs(this.scene, 3)
    this.hairs = null
    this.shave = new Shave(this)

    this.pimples = []
    this.slots = new Array(MAX_BUMPS).fill(null)
    this.pointers = new Map()
    this.t = 0; this.shake = 0; this.zoom = 0; this.focus = { x: 0, y: 0 }
    this.combo = 0; this.comboT = 0; this.fever = 0; this.feverT = 0
    this.state = 'demo'; this.toSpawn = 0; this.spawnT = 0
    this.acc = 0; this.uiT = 0; this.ms = 16; this.slowT = 0
    this.dprMax = Math.min(window.devicePixelRatio || 1, 2); this.dpr = this.dprMax
    this.ray = new THREE.Raycaster(); this.v2 = new THREE.Vector2(); this.v3 = new THREE.Vector3()

    this.onResize = () => this.resize()
    window.addEventListener('resize', this.onResize)
    this.bind()
    this.resize()
    this.setZone(C.zoneOf(get().s.level))
    this.spawnDemo()
    this.last = performance.now()
    this.loop = (now) => {
      this.raf = requestAnimationFrame(this.loop)
      const raw = (now - this.last) / 1000; this.last = now
      // Antes de dibujar: cambiar el tamaño borra el lienzo
      this.adapt(raw); this.frame(clamp(raw, 0, 0.05))
    }
    this.raf = requestAnimationFrame(this.loop)
  }

  // Baja la resolución si el teléfono no llega a ~45 fps
  adapt(raw) {
    if (raw > 0.2 || document.hidden || this.t < 3) return
    this.ms += (raw * 1000 - this.ms) * 0.05
    this.slowT += raw
    if (this.slowT < 1.5) return
    if (this.ms > 22 && this.dpr > 0.8) { this.dpr = Math.max(0.8, this.dpr - 0.25); this.applySize(); this.slowT = 0; this.ms = 16 }
  }
  applySize() { this.renderer.setPixelRatio(this.dpr); this.renderer.setSize(this.w, this.h, false) }

  resize() {
    this.w = window.innerWidth; this.h = window.innerHeight
    this.applySize()
    const a = this.w / this.h
    this.camera.aspect = a
    const halfH = Math.max(6.4, 3.7 / a)
    this.halfH = halfH; this.halfW = halfH * a
    this.dist = halfH / Math.tan((FOV * Math.PI) / 360)
    this.camera.updateProjectionMatrix()
    this.skin.resize(this.halfW * 2 * 1.4 + 2, halfH * 2 * 1.5 + 2)
    this.skin.uniforms.uView.value.set(halfH * a, halfH)
    this.area = { x: Math.min(this.halfW, 7) - 0.95, y0: -halfH + halfH * 0.3, y1: halfH - halfH * 0.42 }
    if (this.zone) this.makeHair()
    if (this.shave.active) { this.shave.build(); if (this.hairs) this.hairs.visible = false }
  }

  setZone(z) {
    this.zone = z
    this.skin.setZone(z)
    this.pus = [col(z.pus), col(z.pus), col(z.pus2)]
    this.blood = col(z.deep)
    this.makeHair()
  }

  makeHair() {
    if (this.hairs) { this.scene.remove(this.hairs); this.hairs.geometry.dispose(); this.hairs.material.dispose(); this.hairs.dispose(); this.hairs = null }
    const z = this.zone
    if (!z.hair) return
    const n = Math.round(z.hair * this.halfW * this.halfH * 13)
    const g = new THREE.CylinderGeometry(0.003, 0.016, 1, 4, 4, true)
    g.translate(0, 0.5, 0)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + p.getY(i) ** 2 * 0.35)
    g.computeVertexNormals()
    const m = new THREE.MeshStandardMaterial({ color: z.hairColor, roughness: 0.55, transparent: z.hair < 0.9, opacity: z.hair < 0.9 ? 0.55 : 1 })
    const h = (this.hairs = new THREE.InstancedMesh(g, m, n)), o = new THREE.Object3D()
    o.rotation.order = 'ZXY'
    for (let i = 0; i < n; i++) {
      const x = rand(-1.2, 1.2) * this.halfW, y = rand(-1.25, 1.25) * this.halfH
      o.position.set(x, y, baseZ(x, y) - 0.02)
      o.rotation.set(rand(0.5, 1.15), rand(-0.6, 0.6), Math.PI + rand(-0.5, 0.5) + Math.sin(x * 0.7 + y * 0.4) * 0.5)
      const s = z.hairLen * rand(0.6, 1.2)
      o.scale.set(1, s, 1); o.updateMatrix(); h.setMatrixAt(i, o.matrix)
    }
    h.frustumCulled = false
    this.scene.add(h)
  }

  // ---------- Entrada táctil ----------
  bind() {
    const c = this.canvas
    const on = (e, f) => { this.handlers.push([e, f]); c.addEventListener(e, f, { passive: false }) }
    this.handlers = []
    on('pointerdown', (e) => {
      e.preventDefault()
      if (this.state !== 'play') return
      try { c.setPointerCapture(e.pointerId) } catch { /* puntero ya liberado */ }
      const w = this.toWorld(e), t = this.hit(w)
      const o = { ...w, target: t, x0: w.x, y0: w.y }
      this.pointers.set(e.pointerId, o)
      sfx.pan(w.x / this.halfW)
      if (this.shave.active) return
      if (t) this.press(t, o)
      else sfx.tap()
    })
    on('pointermove', (e) => { const o = this.pointers.get(e.pointerId); if (!o) return; e.preventDefault(); const w = this.toWorld(e); o.travel = (o.travel || 0) + Math.hypot(w.x - o.x, w.y - o.y); Object.assign(o, w) })
    const up = (e) => { if (this.pointers.delete(e.pointerId)) this.shave.lift() }
    on('pointerup', up); on('pointercancel', up)
    on('contextmenu', (e) => e.preventDefault())
  }
  toWorld(e) {
    this.v2.set((e.clientX / this.w) * 2 - 1, 1 - (e.clientY / this.h) * 2)
    this.ray.setFromCamera(this.v2, this.camera)
    const { origin: o, direction: d } = this.ray.ray
    let z = 0.2, x = 0, y = 0
    for (let i = 0; i < 3; i++) { const k = (z - o.z) / d.z; x = o.x + d.x * k; y = o.y + d.y * k; z = baseZ(x, y) + 0.25 }
    return { x, y }
  }
  hit(w) {
    let best = null, bd = 1e9
    for (const p of this.pimples) {
      if (p.phase !== 'live' && p.phase !== 'drain') continue
      const d = Math.hypot(p.x - w.x, p.y - w.y) - p.r
      if (d < 0.55 && d < bd) { bd = d; best = p }
    }
    return best
  }
  press(p) {
    buzz(8)
    if (p.def.mode === 'tap' && p.ripe < 1 && p.phase === 'live') {
      p.ripe = Math.min(1, p.ripe + 1 / p.def.taps + 0.001); p.jolt = 1
      sfx.tap(); buzz(18)
      if (p.ripe >= 1) { p.hintText = 'Ahora sí: aprieta'; this.fx.hint(p.id, p.hintText); sfx.plop() }
    }
  }

  // ---------- Granos ----------
  spawn(type, x, y, opt = {}) {
    const slot = this.slots.indexOf(null)
    if (slot < 0) return null
    const def = C.TYPES[type], z = this.zone
    const lv = this.demo ? 1 : get().s.level
    const gold = type === 'dorado'
    const p = {
      id: (this.ids = (this.ids || 0) + 1), slot, type, def, x, y, x0: x, y0: y, r: rand(...def.r), hm: rand(0.88, 1.12), phase: 'live', grow: 0,
      hp: C.levelHp(lv) * def.hp, p: 0, ripe: def.mode === 'tap' || def.pre ? 0 : 1, mult: 1, holdT: 0, power: this.demo ? 1 : C.masteryForce(get().s.stats[type] || 0), drained: 0, heal: 0, jolt: 0, out: 0, pulse: Math.random() * 6, life: gold ? 7 : Infinity,
      stage: 0, strand: null, auto: 0,
      color: gold ? col('#ffb300') : type === 'negro' ? col('#1c1210') : type === 'pelo' ? col(z.hairColor).lerp(col(z.deep), 0.35) : col(z.pus),
      gloss: type === 'negro' ? 0.35 : 1, ...opt,
    }
    if (type === 'costra') { p.pus = p.color; p.crust = col('#5a2a18'); p.color = p.crust.clone(); p.gloss = 0.12 }
    if (type === 'sensible') p.color = p.color.lerp(col('#ff9fc0'), 0.5)
    if (type === 'escurridizo') { const a = Math.random() * 6.28, v = 1 + Math.min(1.3, lv * 0.02); p.vx = Math.cos(a) * v; p.vy = Math.sin(a) * v }
    if (p.elite) { p.hp *= C.ELITE_HP; p.r *= 1.16; p.mult = C.elitePay(get().s); if (type !== 'negro' && type !== 'pelo' && !p.crust) p.color = p.color.clone().lerp(col('#7fae2e'), 0.6) }
    this.slots[slot] = p; this.pimples.push(p)
    if (p.elite && !get().s.seen.elite) { setS({ seen: { ...get().s.seen, elite: 1 } }); this.fx.hint(p.id, 'Infectado: aguanta ×3 y paga ×5'); return p }
    if (!this.demo && !get().s.seen[type]) {
      setS({ seen: { ...get().s.seen, [type]: 1 } })
      p.hintText = def.hint; p.pull = def.mode === 'pull'
      this.fx.hint(p.id, def.hint, p.pull)
    }
    return p
  }
  place(r) {
    const a = this.area
    for (let i = 0; i < 40; i++) {
      const x = rand(-a.x, a.x), y = rand(a.y0, a.y1)
      if (this.pimples.every((q) => Math.hypot(q.x0 - x, q.y0 - y) > (q.r + r) * 1.15 + 0.15)) return [x, y]
    }
    return null
  }
  spawnRandom(type, opt) {
    const at = this.place(C.TYPES[type].r[1] * (opt?.elite ? 1.16 : 1))
    return at ? this.spawn(type, ...at, opt) : null
  }
  spawnDemo() {
    this.demo = true
    const a = this.area
    this.spawn('quiste', a.x * 0.1, (a.y0 + a.y1) / 2 - 0.4, { r: 1.8, grow: 1 })
    for (let i = 0; i < 4; i++) this.spawnRandom('blanca')
  }

  startLevel(level) {
    const s = get().s
    this.demo = false
    for (const p of this.pimples) this.slots[p.slot] = null
    this.pimples.length = 0
    this.pointers.clear(); this.drops.clear(); this.strands.forEach((q) => q.kill())
    this.setZone(C.zoneOf(level)); this.tools.setKind(s.tool)
    this.combo = 0; this.comboT = 0
    this.total = C.levelCount(level); this.killed = 0; this.toSpawn = this.total; this.spawnT = 0
    this.bossP = null
    this.shave.stop(); this.fever = this.feverT > 0 ? 0 : this.fever
    if (C.isShave(level)) {
      this.toSpawn = 0; this.total = 1; this.hairs && (this.hairs.visible = false)
      this.shave.start()
    } else if (C.isBoss(level)) {
      const a = this.area
      this.toSpawn = 0
      this.bossP = this.spawn('jefe', 0, (a.y0 + a.y1) / 2)
      this.bossT = C.bossTime(level)
      sfx.boss(); buzz([60, 40, 120]); this.shake = 0.5
    } else for (let i = 0; i < 5; i++) this.trySpawn()
    this.state = 'play'
    this.pushUI()
  }
  trySpawn() {
    if (this.toSpawn <= 0) return
    const gold = Math.random() < C.goldChance(get().s.up.oro)
    if (this.spawnRandom(gold ? 'dorado' : C.pickType(get().s.level), { elite: !gold && Math.random() < C.eliteChance(get().s.level) })) this.toSpawn--
  }

  getStrand() { return this.strands.find((s) => !s.active) || null }
  colors(p) {
    if (get().s.rainbow) return RAINBOW
    if (p.type === 'dorado') return [col('#ffc020'), col('#ffe27a')]
    return p.type === 'jefe' || p.type === 'quiste' || p.type === 'ciego' ? [...this.pus, ...this.pus, this.blood] : [...this.pus, ...this.pus, ...this.pus, this.blood]
  }
  topZ(p) { return baseZ(p.x, p.y) + p.H + 0.12 }

  hurt(p, amount) {
    if (p.phase !== 'live') return
    amount *= p.power
    if (p.ripe < 1) { p.ripe = Math.min(1, p.ripe + amount / p.hp); return }
    if (p.def.mode === 'pull') { p.out = Math.min(1, p.out + amount / p.hp); return }
    p.p += amount / p.hp
    if (p.type === 'jefe') {
      const st = Math.floor(p.p * 4)
      if (st > p.stage && st < 4) {
        p.stage = st; p.jolt = 1
        this.drops.burst(p.x, p.y, this.topZ(p), 38, 5.5, 0.13, this.colors(p))
        sfx.pop(1.6); buzz(60); this.shake = 0.5; this.fx.lens(2, this.lensColor())
        this.gain(p, 0.12)
      }
    }
    if (p.p >= 1) this.burst(p)
  }
  lensColor() { return get().s.rainbow ? '#' + RAINBOW[(Math.random() * 5) | 0].getHexString() : this.zone.pus }

  gain(p, part, crit = 1) {
    if (this.demo) return 0
    const s = get().s
    const v = C.levelReward(s.level) * p.def.reward * p.mult * C.masteryPay(s.stats[p.type] || 0) * C.valueOf(s) * part * crit * (1 + this.combo * C.comboStep(s.up.combo)) * (this.feverT > 0 ? 2 : 1)
    setS({ coins: s.coins + v })
    return v
  }

  burst(p) {
    p.p = 1; p.phase = 'drain'; p.jolt = 1
    const z = this.topZ(p), big = p.r
    const mode = p.def.mode
    this.drops.burst(p.x, p.y, z, p.def.drops, 3.4 + big * 1.5, 0.05 + big * 0.034, this.colors(p))
    if (mode !== 'pull') {
      const st = this.getStrand()
      if (st) {
        const c = this.colors(p)
        st.start(p.x, p.y, z - 0.15, p.def.len, p.def.thick * rand(0.9, 1.15), p.type === 'dorado' ? c[1] : c[2], c[0])
        p.strand = st
      }
      sfx.pop(clamp(big, 0.8, 2.4)); buzz(big > 1.2 ? [30, 20, 60] : 28)
      this.shake = Math.max(this.shake, big * 0.16)
      if (big > 1.3 || Math.random() < 0.14) this.fx.lens(big > 2 ? 6 : 1, this.lensColor())
    }
    if (this.demo) return
    const s = get().s
    // Combo y fiebre
    this.combo++; this.comboT = C.comboWindow(s.up.combo)
    if (this.feverT <= 0) this.fever = Math.min(C.FEVER_AT, this.fever + 1)
    const st = { ...s.stats, pops: s.stats.pops + 1, bestCombo: Math.max(s.stats.bestCombo, this.combo) }
    if (p.type in st) st[p.type]++
    if (p.elite) st.elite++
    const ml = C.masteryLevel(st[p.type])
    if (ml > C.masteryLevel(s.stats[p.type])) this.fx.toast(`${p.def.name}: maestría ${ml}`)
    if (p.type === 'madre') for (let i = 0; i < 3; i++) {
      const a = (i / 3) * 6.283 + Math.random(), A = this.area
      const kid = this.spawn('blanca', clamp(p.x + Math.cos(a) * 1.75, -A.x, A.x), clamp(p.y + Math.sin(a) * 1.75, A.y0, A.y1))
      if (kid) { kid.r *= 0.8; this.total++ }
    }
    if (this.fever >= C.FEVER_AT && this.feverT <= 0) {
      this.feverT = C.feverTime(s.up.termo); this.fever = 0; st.fevers++
      this.fx.banner('¡FIEBRE!'); sfx.crit(); buzz([40, 30, 40, 30, 80])
    }
    setS({ stats: st })
    const crit = Math.random() < C.critChance(s.up.critico)
    const v = this.gain(p, 1, crit ? 5 : 1)
    sfx.pan(p.x / this.halfW)
    this.fx.float(this.project(p.x, p.y + p.r * 0.5, z + 0.5), '+' + C.fmt(v), crit ? 'crit' : p.type === 'dorado' ? 'gold' : '')
    if (crit) { sfx.crit(); this.shake = Math.max(this.shake, 0.3); this.drops.burst(p.x, p.y, z, 30, 7, 0.12, this.colors(p)) } else sfx.coin(this.combo)
    if (Math.random() < C.chainChance(s.up.cadena)) {
      const o = this.pimples.filter((q) => q.phase === 'live' && q !== p && q.type !== 'jefe').sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]
      if (o) { o.ripe = 1; o.chain = 0.22 }
    }
    this.fx.unhint(p.id)
  }

  finish(p) {
    p.phase = 'heal'; p.heal = 0
    if (p.strand) { p.strand.release((Math.random() - 0.5) * 0.05, 0.03, 0.05); p.strand = null; sfx.plop() }
    for (const o of this.pointers.values()) if (o.target === p) o.target = null
    if (this.demo) return
    this.killed++
    if (this.killed >= this.total && this.state === 'play') this.clear()
  }

  clear(bonus, text) {
    this.state = 'clear'
    const lv = get().s.level, boss = C.isBoss(lv)
    sfx.win(); buzz([30, 40, 30, 40, 90])
    bonus ??= C.levelReward(lv) * C.valueOf(get().s) * (boss ? 10 : 4)
    setS({ coins: get().s.coins + bonus })
    this.fx.banner(text || (boss ? '¡JEFE REVENTADO!' : '¡PIEL LIMPIA!'), '+' + C.fmt(bonus))
    this.later(1.5, () => {
      const s = get().s, next = s.level + 1
      setS({ level: next, maxLevel: Math.max(s.maxLevel, next) })
      this.travel()
    })
  }
  // Pasa la toalla y monta el nivel actual detrás de ella
  travel() {
    this.state = 'wipe'; sfx.wipe()
    this.timers = []
    set({ wipe: get().wipe + 1, boss: null, shave: null })
    this.later(0.42, () => { this.fx.clearLens(); this.startLevel(get().s.level) })
  }
  later(t, f) { (this.timers ||= []).push({ t, f }) }

  // ---------- Bucle ----------
  frame(dt) {
    this.t += dt
    const T = this.timers
    if (T?.length) { this.timers = []; for (const k of T) { k.t -= dt; if (k.t <= 0) k.f(); else this.timers.push(k) } }
    const G = get(), s = G.s, paused = !!G.sheet || !!G.modal
    if (this.tools.kind !== s.tool) this.tools.setKind(s.tool)
    const playing = this.state === 'play'

    if (playing && !paused) {
      if (this.comboT > 0 && (this.comboT -= dt) <= 0) this.combo = 0
      if (this.feverT > 0) this.feverT -= dt
      this.spawnT -= dt
      const live = this.pimples.reduce((n, p) => n + (p.phase === 'live'), 0)
      if (this.spawnT <= 0 && live < 7) { this.trySpawn(); this.spawnT = live < 3 ? 0.12 : 0.55 }
      if (this.bossP && this.bossP.phase === 'live' && (this.bossT -= dt) <= 0) {
        this.state = 'lost'; sfx.lose(); this.pointers.clear(); set({ modal: 'bossFail' })
      }
      // Crema: ataca el grano más avanzado
      const a = C.autoOf(s)
      if (a) {
        const q = this.pimples.filter((p) => p.phase === 'live' && p.grow > 0.8)
        const o = q.find((p) => p.auto) || q[0]
        if (o) { o.auto = 1; this.hurt(o, a * dt); if (Math.random() < dt * 9) this.drops.add(o.x + rand(-0.5, 0.5) * o.r, o.y + rand(-0.5, 0.5) * o.r, this.topZ(o), rand(-0.6, 0.6), rand(0, 1), 1.6, 0.05, col('#ffffff'), 0.5) }
      }
    }

    // Dedos sobre cada grano
    const held = new Map()
    if (playing && !paused) for (const o of this.pointers.values()) if (o.target) {
      const h = held.get(o.target) || []; h.push(o); held.set(o.target, h)
    }
    if (this.demo) { const d = this.pimples.find((p) => p.type === 'quiste'); if (d && this.t % 5 > 1.2 && (d.phase === 'live' || d.phase === 'drain')) held.set(d, [{ x: d.x, y: d.y }]) }

    const U = this.skin.uniforms
    for (const f of U.uF.value) f.w = 0
    let loud = 0, pitch = 0, ti = 0, fx = 0, fy = 0, fw = 0
    const force = this.demo ? 0.45 : C.forceOf(s) * (this.feverT > 0 ? 4 : 1)

    for (const p of this.pimples) {
      const ps = held.get(p), on = !!ps
      p.grow = Math.min(1, p.grow + dt * 2.6)
      p.jolt *= Math.exp(-dt * 7)
      if (p.chain && (p.chain -= dt) <= 0) { p.chain = 0; this.hurt(p, p.hp * 2) }
      if (p.life < Infinity && p.phase === 'live' && !paused && (p.life -= dt) <= 0) { p.gone = true; p.phase = 'heal'; p.heal = 0.4; if (!this.demo) { this.killed++; if (this.killed >= this.total && playing) this.clear() } }

      if (p.phase === 'live') {
        if (p.def.mode === 'pull') this.pull(p, ps, dt, force)
        else if (on && p.def.pre && p.ripe < 1) {
          // Costra: se arranca frotando
          let m = 0; for (const o of ps) { m += o.travel || 0; o.travel = 0 }
          if (m > 0) {
            p.ripe = Math.min(1, p.ripe + m / (p.elite ? 11 : 6)); p.rub = (p.rub || 0) + m
            if (p.rub > 0.7) { p.rub = 0; sfx.crust(); buzz(10); this.drops.burst(p.x, p.y, this.topZ(p), 3, 3, 0.06, [p.crust]) }
            if (p.ripe >= 1) { p.jolt = 1; sfx.plop(); this.fx.hint(p.id, 'Ahora sí: aprieta') }
          }
        } else if (on && p.type === 'sensible' && (p.holdT += dt) > 0.8) {
          // Sensible: si aprietas demasiado seguido se contrae
          p.p = Math.max(0, p.p - dt * 0.55); p.jolt = Math.max(p.jolt, 0.35)
          if (!p.warned) { p.warned = 1; this.fx.hint(p.id, 'Suelta y vuelve a apretar') }
        }
        else if (on && p.ripe >= 1) this.hurt(p, Math.min(force * (1 + 0.8 * (ps.length - 1)), p.hp / 0.15) * dt)
        else if (!on && !p.auto && p.type !== 'jefe') { p.holdT = 0; p.p = Math.max(0, p.p - dt * (p.type === 'sensible' ? 0.06 : p.elite ? 0.5 : 0.3)) }
        else if (!on && p.type === 'jefe') p.p = Math.max(p.stage / 4, p.p - dt * 0.03)
        if (on) { loud = Math.max(loud, 0.25 + p.p * 0.5); pitch = Math.max(pitch, p.p) }
      }
      if (!on) p.holdT = 0
      if (p.vx && p.phase === 'live' && !on && !paused && p.grow >= 1) {
        const A = this.area
        p.x += p.vx * dt; p.y += p.vy * dt
        if (Math.abs(p.x) > A.x) { p.x = clamp(p.x, -A.x, A.x); p.vx *= -1 }
        if (p.y < A.y0 || p.y > A.y1) { p.y = clamp(p.y, A.y0, A.y1); p.vy *= -1 }
        p.x0 = p.x; p.y0 = p.y
      }
      if (p.crust) { p.color.copy(p.crust).lerp(p.pus, p.ripe ** 3); p.gloss = 0.12 + 0.88 * p.ripe }
      if (p.phase === 'drain') {
        const d = p.def.drain
        if (!d) p.drained = 1
        else {
          const ds = (dt / d) * (on ? 1.5 : 0.8)
          p.drained = Math.min(1, p.drained + ds)
          p.strand?.extrude(ds * p.def.len, dt)
          if (Math.random() < dt * 26 * p.r) this.drops.burst(p.x, p.y, this.topZ(p), 1, 2.4, 0.07 * p.r, this.colors(p))
          loud = Math.max(loud, 0.75); pitch = Math.max(pitch, 1 - p.drained)
        }
        if (p.drained >= 1) this.finish(p)
      }
      if (p.phase === 'heal') p.heal += dt / 1.5

      // Forma actual
      const g = p.grow, eg = 1 + 2.7 * (g - 1) ** 3 + 1.7 * (g - 1) ** 2
      const dr = p.phase === 'live' ? 0 : p.phase === 'drain' ? p.drained : 1
      const hl = p.phase === 'heal' ? clamp(1 - p.heal, 0, 1) : 1
      const soft = p.def.mode === 'tap' ? 0.7 + 0.3 * p.ripe : 1
      const beat = Math.sin(this.t * (2.2 + p.p * 14) + p.pulse) * (0.03 + p.p * 0.05)
      const tremble = on && p.phase === 'live' ? Math.sin(this.t * 70) * 0.02 * (0.3 + p.p) : 0
      p.H = Math.max(0, p.def.h * p.hm * eg * soft * (1 + p.p * 0.55 + beat + tremble + p.jolt * 0.22) * (1 - dr * 0.86) * hl)
      const R = p.r * (1 + p.p * 0.07) * (1 - dr * 0.12) * (on ? 0.93 : 1)
      const drag = p.def.mode === 'pull' && p.tip ? 0.14 : 0
      const px = p.x + (drag ? clamp(p.tip.x - p.x0, -1, 1) * drag : 0), py = p.y + (drag ? clamp(p.tip.y - p.y0, -1, 1) * drag : 0)
      U.uA.value[p.slot].set(px, py, R, p.H)
      const hr = p.def.head * p.r * eg * (0.8 + 0.2 * soft) * (1 + p.p * 0.38)
      const open = p.phase === 'live' ? (p.def.mode === 'pull' ? p.out * 0.5 : 0) : p.gone ? 0 : hl
      const headA = p.phase === 'live' ? (p.def.mode === 'tap' ? p.ripe ** 2 : 1) * (p.def.mode === 'pull' ? 1 - p.out : 1) * Math.min(1, g * 1.5) : p.gone ? hl : p.phase === 'drain' && !p.def.drain ? 0 : Math.max(0, 1 - dr * 4) * hl * 0.5
      U.uB.value[p.slot].set(Math.max(0.02, hr * (0.55 + 0.45 * hl)), headA, (p.type === 'negro' ? 0.38 : 0.8) * eg * hl * (0.75 + p.p * 0.4 + p.jolt * 0.3 + (p.elite ? 0.35 : 0)), open)
      U.uC.value[p.slot].set(p.color.r, p.color.g, p.color.b, p.gloss)

      if (on && ti < 3) {
        const pulling = p.def.mode === 'pull', q = pulling && p.tip ? p.tip : p
        const gap = pulling ? 0.16 : R * (1.02 - 0.42 * p.p * (p.phase === 'live' ? 1 : 0.8))
        const z = pulling && p.tip ? p.tip.z : baseZ(p.x, p.y) + p.H * 0.35 + 0.1
        this.tools.place(ti, q.x, q.y, z, gap, 0.05, pulling && p.tip ? p.tip.dir : null)
        if (!pulling) for (const k of [-1, 1]) U.uF.value[ti * 2 + (k + 1) / 2].set(p.x + k * (gap + 0.12), p.y - 0.1, 0.5 + p.r * 0.12, 0.2 + 0.24 * p.p)
        ti++
        fx += p.x; fy += p.y; fw++
      }
      this.fx.move(p.id, () => this.project(p.x, p.y + p.r * 1.05, p.H * 0.5))
    }

    // Limpieza de granos curados
    for (let i = this.pimples.length - 1; i >= 0; i--) {
      const p = this.pimples[i]
      if (p.phase === 'heal' && p.heal >= 1) {
        U.uA.value[p.slot].set(0, 0, 0, 0); U.uB.value[p.slot].set(0, 0, 0, 0)
        this.slots[p.slot] = null; this.pimples.splice(i, 1); this.fx.unhint(p.id)
        if (this.demo) { if (p.type === 'quiste') this.spawn('quiste', p.x, p.y, { r: 1.8 }); else this.spawnRandom('blanca') }
      }
    }
    for (let i = 0; i < MAX_BUMPS; i++) if (!this.slots[i]) U.uA.value[i].z = 0

    this.shave.update(dt, this.pointers.values(), paused || !playing)
    sfx.squeeze(this.demo || paused ? 0 : loud, pitch)
    if (loud > 0.3 && !this.demo && (this.acc += dt) > 0.16) { this.acc = 0; buzz(6 + loud * 9) }

    this.drops.update(dt)
    for (const st of this.strands) if (st.active) {
      const p = this.pimples.find((q) => q.strand === st)
      st.update(dt, p ? { x: p.x, y: p.y, H: p.H, R: p.r } : null)
    }
    this.tools.update(dt)

    // Cámara
    this.shake *= Math.exp(-dt * 5.5)
    const k = 1 - Math.exp(-dt * 5)
    this.zoom += ((fw && !this.demo ? 1 : 0) - this.zoom) * k
    this.focus.x += ((fw ? (fx / fw) * 0.12 : 0) - this.focus.x) * k
    this.focus.y += ((fw ? (fy / fw) * 0.1 : 0) - this.focus.y) * k
    const sh = this.shake, d = this.dist * (1 - this.zoom * 0.07)
    const sx = Math.sin(this.t * 0.45) * 0.35 + (Math.random() - 0.5) * sh, sy = Math.cos(this.t * 0.37) * 0.25 + (Math.random() - 0.5) * sh
    this.camera.position.set(this.focus.x + sx, this.focus.y - d * 0.3 + sy, d * 0.955)
    this.camera.lookAt(this.focus.x + (Math.random() - 0.5) * sh * 0.3, this.focus.y - 0.2, 0)
    this.camera.updateMatrixWorld()
    U.uL1.value.set(-0.5 + Math.sin(this.t * 0.3) * 0.08, 0.62, 0.62)
    U.uTime.value = this.t
    U.uFever.value += ((this.feverT > 0 && !this.demo ? 0.8 : 0) - U.uFever.value) * k
    this.renderer.render(this.scene, this.camera)

    if ((this.uiT += dt) > 0.1) { this.uiT = 0; if (!this.demo) this.pushUI() }
  }

  // Granos de jalar: la punta sigue al dedo hasta donde la piel la deja
  pull(p, ps, dt, force) {
    const rootZ = baseZ(p.x, p.y) + p.H * 0.8
    if (ps) {
      const o = ps[0], dx = o.x - p.x, dy = o.y - p.y, d = Math.hypot(dx, dy)
      if (d > 0.35) p.out = Math.min(1, p.out + (Math.min(force * Math.min(1.6, d / 1.1), p.hp / 0.15) * dt) / p.hp)
      const L = p.def.len * 0.75, reach = Math.min(d, 0.3 + p.out * L)
      const tx = p.x + (dx / (d || 1)) * reach, ty = p.y + (dy / (d || 1)) * reach
      p.tip = { x: tx, y: ty, z: rootZ + 0.35 + p.out * 0.9, dir: d > 0.3 ? [dx / d, dy / d] : null }
      if (!p.pullStrand && p.out > 0.02) {
        const st = this.getStrand()
        if (st) {
          const rb = get().s.rainbow
          const dark = p.type === 'negro' ? col('#1c1210') : col(this.zone.hairColor)
          const body = p.type === 'negro' ? (rb ? RAINBOW[2] : col(this.zone.pus).lerp(col('#c9a877'), 0.35)) : dark
          st.start(p.x, p.y, rootZ, p.def.len, p.def.thick * (p.type === 'negro' ? p.r * 1.35 : 1), dark, body, { pull: true })
          p.pullStrand = st
        }
      }
      if (p.pullStrand) { p.pullStrand.root.z = rootZ - 0.1; p.pullStrand.stretchTo(tx, ty, p.tip.z, p.out) }
      p.p = p.out * 0.6
    } else {
      p.tip = null
      if (!p.auto && p.out < 1) p.out = Math.max(0, p.out - dt * 0.5)
      p.p = p.out * 0.6
      if (p.pullStrand) {
        const q = p.pullStrand
        q.root.z = rootZ - 0.1
        if (p.out <= 0.02) { q.kill(); p.pullStrand = null } else { q.n = Math.max(3, Math.round(2 + p.out * 38)); q.grab = null }
      }
    }
    if (p.out >= 1 && p.phase === 'live') {
      const q = p.pullStrand, t = p.tip
      if (q) { const l = t ? Math.hypot(t.x - p.x, t.y - p.y) || 1 : 1; q.release(t ? ((t.x - p.x) / l) * 0.09 : 0, t ? ((t.y - p.y) / l) * 0.09 : 0.03, 0.1); p.pullStrand = null }
      p.tip = null
      sfx.plop(); sfx.pop(0.75); buzz(35)
      this.burst(p)
    }
  }

  project(x, y, z) {
    this.v3.set(x, y, z).project(this.camera)
    return [(this.v3.x * 0.5 + 0.5) * this.w, (0.5 - this.v3.y * 0.5) * this.h]
  }
  pushUI() {
    const b = this.bossP
    set({
      shave: this.shave.active ? this.shave.ui() : null,
      left: this.killed, total: this.total, combo: this.combo, fever: this.fever / C.FEVER_AT, feverLeft: Math.max(0, this.feverT) / C.feverTime(get().s.up.termo),
      boss: b && b.phase !== 'heal' ? { hp: 1 - Math.min(1, b.p), time: Math.max(0, this.bossT) } : null,
    })
  }
  dispose() {
    cancelAnimationFrame(this.raf)
    window.removeEventListener('resize', this.onResize)
    for (const [e, f] of this.handlers) this.canvas.removeEventListener(e, f)
    this.shave.dispose(); this.skin.dispose(); this.env.dispose(); this.renderer.dispose()
  }
}
