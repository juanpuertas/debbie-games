import * as THREE from 'three'

// Cada herramienta es una punta en el origen con el mango hacia +Y. Se usan en pares.
function build(kind) {
  const g = new THREE.Group()
  const add = (geo, mat, y = 0, sc) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; if (sc) m.scale.set(...sc); g.add(m); return m }
  const std = (color, roughness, metalness = 0, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...o })
  if (kind === 0) {
    add(new THREE.CapsuleGeometry(0.25, 0.5, 8, 18), std('#fffaf2', 0.95), 0.5)
    add(new THREE.CylinderGeometry(0.075, 0.075, 9, 10), std('#6cc7d6', 0.4), 5)
  } else if (kind === 1) {
    // Dedo enguantado: perfil torneado con nudillos y arrugas de nitrilo
    const pts = [[0, 0], [0.2, 0.03], [0.36, 0.14], [0.46, 0.34], [0.49, 0.62], [0.47, 0.95], [0.45, 1.3], [0.48, 1.6], [0.465, 1.68], [0.49, 1.76], [0.475, 1.84], [0.5, 1.94], [0.49, 2.4], [0.5, 3], [0.55, 3.4], [0.53, 3.5], [0.56, 3.62], [0.56, 9]].map((a) => new THREE.Vector2(...a))
    add(new THREE.LatheGeometry(new THREE.SplineCurve(pts).getPoints(70), 22), std('#3f6fe0', 0.36, 0, { envMapIntensity: 1.2 }), 0, [1, 1, 0.86])
  } else {
    const mat = kind === 2 ? std('#dfe6ea', 0.16, 1) : kind === 3 ? std('#ffc64a', 0.18, 1) : std('#2b2340', 0.3, 0.8)
    const ring = add(new THREE.TorusGeometry(0.27, 0.065, 10, 26), mat, 0.32)
    ring.rotation.y = 0.5
    add(new THREE.CylinderGeometry(0.11, 0.06, 1.3, 14), mat, 1.2)
    for (let i = 0; i < 6; i++) add(new THREE.CylinderGeometry(0.17, 0.17, 0.09, 16), mat, 1.95 + i * 0.16)
    add(new THREE.CylinderGeometry(0.14, 0.13, 7, 14), mat, 6.2)
    if (kind === 4) {
      const glow = new THREE.MeshBasicMaterial({ color: '#7dfff0', toneMapped: false })
      add(new THREE.SphereGeometry(0.17, 14, 10), glow, 0.32)
      add(new THREE.CylinderGeometry(0.175, 0.175, 0.05, 16), glow, 2.03)
      add(new THREE.SphereGeometry(0.42, 14, 10), new THREE.MeshBasicMaterial({ color: '#4be8ff', transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }), 0.32)
    }
  }
  return g
}

const UP = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3()

export class ToolPairs {
  constructor(scene, count = 3) {
    this.scene = scene
    this.kind = -1
    this.pairs = Array.from({ length: count }, () => ({ a: new THREE.Group(), b: new THREE.Group(), show: 0, used: false, x: 0, y: 0, z: 0, gap: 1 }))
    for (const p of this.pairs) { scene.add(p.a, p.b); p.a.visible = p.b.visible = false }
  }
  setKind(k) {
    if (k === this.kind) return
    this.kind = k
    for (const p of this.pairs) for (const s of [p.a, p.b]) {
      s.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose() } })
      s.clear(); s.add(build(k)); s.scale.setScalar(k === 1 ? 0.78 : 1)
    }
  }
  place(i, x, y, z, gap, sink, dir) {
    const p = this.pairs[i]
    if (p.show < 0.02) { p.x = x; p.y = y; p.z = z; p.gap = gap + 1.2 }
    p.used = true; p.dir = dir; p.tx = x; p.ty = y; p.tz = z; p.tg = gap; p.sink = sink
  }
  update(dt) {
    const k = 1 - Math.exp(-dt * 22)
    for (const p of this.pairs) {
      p.show += ((p.used ? 1 : 0) - p.show) * (1 - Math.exp(-dt * (p.used ? 20 : 11)))
      const vis = p.show > 0.02
      p.a.visible = p.b.visible = vis
      if (vis && p.used) { p.x += (p.tx - p.x) * k; p.y += (p.ty - p.y) * k; p.z += (p.tz - p.z) * k; p.gap += (p.tg - p.gap) * k }
      if (vis) for (const [g, s] of [[p.a, -1], [p.b, 1]]) {
        const lift = (1 - p.show) * 5
        g.position.set(p.x + s * (p.gap + lift * 0.5), p.y - 0.12 - lift * 0.6, p.z + lift - (p.sink || 0))
        // Al jalar, los mangos siguen la dirección del dedo para no tapar lo que sale
        if (p.dir) { V.set(p.dir[0] + p.dir[1] * s * 0.22, p.dir[1] - p.dir[0] * s * 0.22, 0.6).normalize(); g.position.set(p.x + p.dir[1] * s * p.gap, p.y - p.dir[0] * s * p.gap, p.z + lift) }
        else V.set(s * 0.95, -0.95, 0.75).normalize()
        g.quaternion.setFromUnitVectors(UP, V)
      }
      p.used = false
    }
  }
}
