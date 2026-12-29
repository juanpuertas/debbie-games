// Capa DOM para textos flotantes, pistas y salpicaduras en la pantalla.
// Va fuera de React porque se mueve en cada cuadro.
export class Fx {
  constructor(root) { this.root = root; this.hints = new Map(); this.floats = 0 }
  el(cls, ms, html = '') {
    const e = document.createElement('div')
    e.className = cls; e.innerHTML = html
    this.root.appendChild(e)
    if (ms) setTimeout(() => e.remove(), ms)
    return e
  }
  float([x, y], text, cls) {
    if (this.floats > 14) return
    this.floats++
    setTimeout(() => this.floats--, 900)
    const e = this.el('float ' + cls, 950)
    e.textContent = text
    e.style.left = Math.max(44, Math.min(innerWidth - 44, x)) + 'px'; e.style.top = y + 'px'
  }
  hint(id, text, pull) {
    let h = this.hints.get(id)
    if (!h) this.hints.set(id, (h = this.el('hint' + (pull ? ' pull' : ''))))
    h.textContent = text
  }
  move(id, at) {
    const h = this.hints.get(id)
    if (!h) return
    const [x, y] = at(), w = h.offsetWidth / 2 + 10
    h.style.transform = `translate(${Math.max(w, Math.min(innerWidth - w - 38, x))}px,${Math.max(200, y)}px) translate(-50%,-100%)`
  }
  unhint(id) { this.hints.get(id)?.remove(); this.hints.delete(id) }
  clearHints() { for (const id of [...this.hints.keys()]) this.unhint(id) }
  banner(text, sub) {
    const e = this.el('banner', 1500), b = document.createElement('b')
    b.textContent = text; e.append(b)
    if (sub) { const s = document.createElement('span'); s.textContent = sub; e.append(s) }
  }
  toast(text) { const e = this.el('toast', 2200); e.textContent = text }
  lens(n, color) {
    for (let i = 0; i < n; i++) {
      if (this.root.querySelectorAll('.lens').length > 9) return
      const e = this.el('lens', 3600), s = 22 + Math.random() ** 2 * 62
      const a = [0, 0, 0, 0].map(() => 36 + Math.random() * 28)
      e.style.cssText = `left:${Math.random() * 90}%;top:${8 + Math.random() * 62}%;width:${s}px;height:${s * (0.9 + Math.random() * 0.4)}px;--c:${color};border-radius:${a[0]}% ${100 - a[0]}% ${a[1]}% ${100 - a[1]}% / ${a[2]}% ${a[3]}% ${100 - a[3]}% ${100 - a[2]}%;--d:${60 + Math.random() * 180}px;animation-delay:${Math.random() * 0.12}s`
    }
  }
  clearLens() { this.root.querySelectorAll('.lens').forEach((e) => e.remove()); this.clearHints() }
}
