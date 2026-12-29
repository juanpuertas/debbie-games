import { useSyncExternalStore } from 'react'
import { TYPES, UPGRADES, TOOLS, ACHIEVEMENTS, upgradeCost, levelReward, valueOf, collagenGain, idleRate } from './config.js'
import { audio, applyMix } from './audio.js'

const KEY = 'revientalo-save-1'
const fresh = () => ({
  coins: 0, level: 1, maxLevel: 1, tool: 0, toolsOwned: 1, collagen: 0,
  up: Object.fromEntries(UPGRADES.map((u) => [u.id, 0])),
  stats: { pops: 0, ...Object.fromEntries(Object.keys(TYPES).map((k) => [k, 0])), shaves: 0, hairs: 0, elite: 0, bestCombo: 0, fevers: 0 },
  claimed: {}, seen: {}, sound: true, asmr: true, vibrate: true, rainbow: false, last: 0,
})
const num = (v, d) => (Number.isFinite(v) ? v : d)

function load() {
  const f = fresh()
  try {
    const s = JSON.parse(localStorage.getItem(KEY))
    if (!s) return f
    const m = { ...f, ...s, up: { ...f.up, ...s.up }, stats: { ...f.stats, ...s.stats } }
    m.coins = num(m.coins, 0)
    m.level = Math.max(1, num(m.level, 1))
    m.maxLevel = Math.max(m.level, num(m.maxLevel, 1))
    return m
  } catch { return f }
}

const saved = load()
let state = {
  s: saved,
  // Estado de pantalla (no se guarda)
  playing: false, sheet: null, left: 0, total: 1, boss: null, combo: 0, fever: 0, feverLeft: 0, shave: null, modal: null, wipe: 0, offline: 0,
}
const subs = new Set()
export const get = () => state
export function set(p) { state = { ...state, ...p }; subs.forEach((f) => f()) }
export const setS = (p) => set({ s: { ...state.s, ...p } })
export const useGame = (sel) => useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => sel(state))

export function save() {
  state.s.last = Date.now()
  try { localStorage.setItem(KEY, JSON.stringify(state.s)) } catch { /* sin almacenamiento */ }
}
setInterval(() => state.playing && save(), 5000)
document.addEventListener('visibilitychange', () => document.hidden && state.playing && save())
window.addEventListener('pagehide', () => state.playing && save())

export function syncSettings() { audio.on = state.s.sound; audio.asmr = state.s.asmr; applyMix(); audio.vibrate = state.s.vibrate }
syncSettings()

export function offlineGain() {
  const s = state.s
  if (!s.last) return 0
  const sec = Math.min(8 * 3600, (Date.now() - s.last) / 1000)
  return sec < 60 ? 0 : Math.floor(sec * idleRate(s))
}

export function buyUpgrade(u, max = false) {
  let { coins, up } = state.s, n = up[u.id], done = 0
  while ((!u.max || n < u.max) && coins >= upgradeCost(u, n)) { coins -= upgradeCost(u, n); n++; done++; if (!max) break }
  if (done) { setS({ coins, up: { ...up, [u.id]: n } }); save() }
  return done
}
export function buyTool(t) {
  const s = state.s
  if (t.id < s.toolsOwned) { setS({ tool: t.id }); save(); return true }
  if (t.id !== s.toolsOwned || s.coins < t.cost) return false
  setS({ coins: s.coins - t.cost, toolsOwned: t.id + 1, tool: t.id }); save()
  return true
}
export const achReward = (s, i) => Math.ceil(levelReward(s.maxLevel) * valueOf(s) * 12 * (i + 1))
export const achReady = (s, a) => { const i = s.claimed[a.id] || 0; return i < a.tiers.length && s.stats[a.stat] >= a.tiers[i] }
export function claim(a) {
  const s = state.s, i = s.claimed[a.id] || 0
  if (!achReady(s, a)) return
  setS({ coins: s.coins + achReward(s, i), claimed: { ...s.claimed, [a.id]: i + 1 } }); save()
}
export const anyAch = (s) => ACHIEVEMENTS.some((a) => achReady(s, a))
export const anyBuy = (s) => UPGRADES.some((u) => (!u.max || s.up[u.id] < u.max) && s.coins >= upgradeCost(u, s.up[u.id])) || (s.toolsOwned < TOOLS.length && s.coins >= TOOLS[s.toolsOwned].cost)

export function prestige() {
  const s = state.s, g = collagenGain(s.maxLevel)
  if (!g) return false
  const f = fresh()
  setS({ ...f, collagen: s.collagen + g, stats: s.stats, claimed: s.claimed, seen: s.seen, sound: s.sound, asmr: s.asmr, vibrate: s.vibrate, rainbow: s.rainbow })
  save()
  return true
}
export function resetAll() { set({ s: fresh() }); syncSettings(); save() }
