import * as THREE from 'three'
import { baseZ } from './skin.js'

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), D = new THREE.Vector3()
const Z = new THREE.Vector3(0, 0, 1)

// ---------- Gotas: vuelan, se estrellan contra la piel y resbalan ----------
export class Drops {
  constructor(scene, max = 340) {
    this.max = max
    this.mat = new THREE.MeshStandardMaterial({ roughness: 0.16, metalness: 0, envMapIntensity: 1.1 })
    this.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), this.mat, max)
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    this.mesh.frustumCulled = false
    this.mesh.count = 0
    this.mesh.setColorAt(0, new THREE.Color(1, 1, 1))
    scene.add(this.mesh)
    this.list = []
    this.pool = []
  }
  add(x, y, z, vx, vy, vz, size, color, life = 2.6) {
    if (this.list.length >= this.max) this.pool.push(this.list.shift())
    const d = this.pool.pop() || { c: new THREE.Color() }
    d.x = x; d.y = y; d.z = z; d.vx = vx; d.vy = vy; d.vz = vz
    d.s = size; d.stuck = false; d.t = life * (0.7 + Math.random() * 0.6); d.sx = 1; d.fl = 0
    d.c.copy(color)
    this.list.push(d)
  }
  burst(x, y, z, n, power, size, colors) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, k = Math.pow(Math.random(), 0.6)
      const sp = power * (0.35 + Math.random() * 0.9)
      this.add(x, y, z, Math.cos(a) * k * sp, Math.sin(a) * k * sp + power * 0.2, sp * (1.3 - k * 0.8),
        size * (0.35 + Math.pow(Math.random(), 2.5) * 1.5), colors[(Math.random() * colors.length) | 0])
    }
  }
  update(dt) {
    let w = 0
    const L = this.list
    for (let i = 0; i < L.length; i++) {
      const d = L[i]
      if (!d.stuck) {
        d.vz -= 15 * dt; d.vy -= 5 * dt
        d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt
        const g = baseZ(d.x, d.y)
        if (d.z < g + d.s * 0.3 && d.vz < 0) {
          d.stuck = true; d.z = g; d.sx = 1.25 + Math.random() * 0.5
          d.vy = -(0.25 + Math.random() * 0.9) * Math.min(1.6, d.s * 9)
        }
      } else {
        d.t -= dt; d.fl = Math.min(1, d.fl + dt * 9)
        d.vy *= Math.exp(-dt * 0.9)
        d.y += d.vy * dt; d.z = baseZ(d.x, d.y)
      }
      if (d.t <= 0) { this.pool.push(d); continue }
      L[w++] = d
      const f = Math.min(1, d.t * 1.6)
      P.set(d.x, d.y, d.z)
      if (d.stuck) {
        const e = 1 + (d.sx - 1) * d.fl
        Q.identity(); S.set(d.s * e * f, d.s * e * f * (1 - d.vy * 0.35), d.s * (1 - 0.68 * d.fl) * f)
      } else {
        const v = Math.hypot(d.vx, d.vy, d.vz)
        D.set(d.vx, d.vy, d.vz).multiplyScalar(1 / (v || 1))
        Q.setFromUnitVectors(Z, D)
        const st = 1 + Math.min(1.8, v * 0.085)
        S.set(d.s / Math.sqrt(st), d.s / Math.sqrt(st), d.s * st)
      }
      this.mesh.setMatrixAt(w - 1, M.compose(P, Q, S))
      this.mesh.setColorAt(w - 1, d.c)
    }
    L.length = w
    this.mesh.count = w
    this.mesh.instanceMatrix.needsUpdate = true
    this.mesh.instanceColor.needsUpdate = true
  }
  clear() { this.pool.push(...this.list); this.list.length = 0 }
}

// ---------- Cordón: cadena de Verlet dibujada como tubo. Sirve para pus, tapones y pelos ----------
const MAXP = 40, RAD = 8
const _t = new THREE.Vector3(), _u = new THREE.Vector3(), _v = new THREE.Vector3()

export class Strand {
  constructor(scene, material) {
    const g = (this.geo = new THREE.BufferGeometry())
    const n = MAXP * RAD
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage))
    const idx = []
    for (let i = 0; i < MAXP - 1; i++) for (let j = 0; j < RAD; j++) {
      const a = i * RAD + j, b = i * RAD + ((j + 1) % RAD)
      idx.push(a, b, a + RAD, b, b + RAD, a + RAD)
    }
    g.setIndex(idx)
    this.mesh = new THREE.Mesh(g, material)
    this.mesh.frustumCulled = false
    this.mesh.visible = false
    scene.add(this.mesh)
    this.p = Array.from({ length: MAXP }, () => ({ x: 0, y: 0, z: 0, ox: 0, oy: 0, oz: 0, r: 0 }))
    this.active = false
  }
  // Punto 0 = punta libre; el último = raíz en el poro
  start(x, y, z, len, thick, cTip, cBody, { pull = false } = {}) {
    this.active = true; this.mesh.visible = true
    this.root = { x, y, z }; this.held = true; this.pull = pull; this.grab = null
    this.seg = len / (MAXP - 2); this.len = len; this.thick = thick
    this.cTip = cTip; this.cBody = cBody; this.life = 1.7; this.n = 2; this.acc = 0; this.spin = Math.random() * 6.28
    this.dir = Math.random() < 0.5 ? 1 : -1
    for (const q of this.p) this._set(q, x, y, z)
    this.p[0].z += 0.01; this._radii()
  }
  _set(q, x, y, z) { q.x = q.ox = x; q.y = q.oy = y; q.z = q.oz = z; q.r = 1 }
  _radii() { for (const q of this.p) q.r = this.pull ? 1 : 0.9 + Math.random() * 0.2 }
  // Empuja material nuevo desde la raíz
  extrude(ds, dt) {
    this.acc += ds
    while (this.acc >= this.seg && this.n < MAXP) {
      this.acc -= this.seg
      const q = this.p[this.n], r = this.root
      this.spin += 0.3 * this.dir
      const c = 0.55, l = Math.hypot(c, 1)
      this._set(q, r.x, r.y, r.z)
      const b = this.p[this.n - 1], k = (this.seg * 0.9) / l
      b.x = r.x + Math.cos(this.spin) * c * k; b.y = r.y + Math.sin(this.spin) * c * k; b.z = r.z + k
      const s = Math.min(0.13, ds * 0.9)
      b.ox = b.x - Math.cos(this.spin) * c * s; b.oy = b.y - Math.sin(this.spin) * c * s; b.oz = b.z - s
      this.n++
    }
  }
  // Modo jalar: la parte visible llega hasta (x,y,z)
  stretchTo(x, y, z, out) {
    this.n = Math.max(3, Math.min(MAXP, Math.round(2 + out * (MAXP - 2))))
    this.grab = { x, y, z }
  }
  release(vx = 0, vy = 0, vz = 0) {
    this.held = false; this.grab = null
    for (let i = 0; i < this.n; i++) { const q = this.p[i]; q.ox = q.x - vx; q.oy = q.y - vy; q.oz = q.z - vz }
  }
  update(dt, bump) {
    if (!this.active) return
    if (!this.held) { this.life -= dt; if (this.life <= 0) { this.active = false; this.mesh.visible = false; return } }
    const n = this.n, p = this.p, h = Math.min(dt, 0.025), damp = this.held ? 0.9 : 0.965
    for (let i = 0; i < n; i++) {
      const q = p[i], vx = (q.x - q.ox) * damp, vy = (q.y - q.oy) * damp, vz = (q.z - q.oz) * damp
      q.ox = q.x; q.oy = q.y; q.oz = q.z
      q.x += vx; q.y += vy - 15 * h * h; q.z += vz - (this.held ? 5 : 7) * h * h
    }
    const rest = this.pull && this.grab
      ? Math.max(0.01, Math.hypot(this.grab.x - this.root.x, this.grab.y - this.root.y, this.grab.z - this.root.z) / (n - 1)) : this.seg
    for (let it = 0; it < 7; it++) {
      if (this.held) { const e = p[n - 1]; e.x = this.root.x; e.y = this.root.y; e.z = this.root.z }
      if (this.grab) { p[0].x = this.grab.x; p[0].y = this.grab.y; p[0].z = this.grab.z }
      for (let i = 0; i < n - 1; i++) {
        const a = p[i], b = p[i + 1], dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-4, k = ((d - rest) / d) * 0.5
        a.x += dx * k; a.y += dy * k; a.z += dz * k; b.x -= dx * k; b.y -= dy * k; b.z -= dz * k
      }
    }
    // Rigidez a la flexión: evita que el cordón se arrugue
    if (!this.grab) for (let it = 0; it < 3; it++) for (let i = 0; i < n - 2; i++) {
      const a = p[i], b = p[i + 2], dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-4, min = rest * 1.86
      if (d >= min) continue
      const k = ((d - min) / d) * 0.4, m = this.held && i + 2 === n - 1 ? 0 : 1
      a.x += dx * k; a.y += dy * k; a.z += dz * k; b.x -= dx * k * m; b.y -= dy * k * m; b.z -= dz * k * m
    }
    for (let i = 0; i < n - (this.held ? 2 : 0); i++) {
      const q = p[i]
      let g = baseZ(q.x, q.y) + this.thick
      if (bump) { const dx = q.x - bump.x, dy = q.y - bump.y; g += bump.H * Math.exp((-1.9 * (dx * dx + dy * dy)) / (bump.R * bump.R)) }
      if (q.z < g) { q.z = g; q.ox += (q.x - q.ox) * 0.45; q.oy += (q.y - q.oy) * 0.45 }
    }
    this._mesh()
  }
  _mesh() {
    const n = this.n, p = this.p, pos = this.geo.attributes.position.array, nor = this.geo.attributes.normal.array, col = this.geo.attributes.color.array
    const fade = Math.min(1, this.life * 2.2)
    _u.set(1, 0, 0)
    for (let i = 0; i < n; i++) {
      const a = p[Math.max(0, i - 1)], b = p[Math.min(n - 1, i + 1)], q = p[i]
      _t.set(b.x - a.x, b.y - a.y, b.z - a.z).normalize()
      _u.addScaledVector(_t, -_u.dot(_t))
      if (_u.lengthSq() < 1e-4) _u.set(-_t.y, _t.x, 0.01)
      _u.normalize(); _v.crossVectors(_t, _u)
      const tip = i === 0 ? 0.05 : Math.min(1, 0.55 + i * 0.16)
      const end = !this.held ? (i === n - 1 ? 0.05 : Math.min(1, 0.6 + (n - 1 - i) * 0.14)) : 1
      const r = this.thick * q.r * tip * end * fade
      const m = this.pull ? Math.min(1, i / 5) : Math.min(1, i / 9)
      for (let j = 0; j < RAD; j++) {
        const an = (j / RAD) * 6.28318, c = Math.cos(an), s = Math.sin(an), k = (i * RAD + j) * 3
        const nx = _u.x * c + _v.x * s, ny = _u.y * c + _v.y * s, nz = _u.z * c + _v.z * s
        pos[k] = q.x + nx * r; pos[k + 1] = q.y + ny * r; pos[k + 2] = q.z + nz * r
        nor[k] = nx; nor[k + 1] = ny; nor[k + 2] = nz
        col[k] = this.cTip.r + (this.cBody.r - this.cTip.r) * m
        col[k + 1] = this.cTip.g + (this.cBody.g - this.cTip.g) * m
        col[k + 2] = this.cTip.b + (this.cBody.b - this.cTip.b) * m
      }
    }
    this.geo.setDrawRange(0, (n - 1) * RAD * 6)
    this.geo.attributes.position.needsUpdate = this.geo.attributes.normal.needsUpdate = this.geo.attributes.color.needsUpdate = true
  }
  kill() { this.active = false; this.mesh.visible = false }
}
