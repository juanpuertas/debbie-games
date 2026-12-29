import { useEffect, useRef, useState } from 'react'
import { Engine } from '../game/engine.js'
import { Fx } from './fx.js'
import { Icon } from './icons.jsx'
import { Sheet } from './Sheets.jsx'
import { get, set, setS, save, useGame, offlineGain, anyAch, anyBuy } from '../game/store.js'
import { fmt, zoneOf, isBoss, LEVELS_PER_ZONE, SHAVE_STEPS } from '../game/config.js'
import { unlock, suspend, sfx } from '../game/audio.js'

let wake
const keepAwake = async () => { try { wake = await navigator.wakeLock?.request('screen') } catch { wake = null } }

export default function App() {
  const canvas = useRef(), layer = useRef(), eng = useRef()
  const playing = useGame((g) => g.playing)
  const [error, setError] = useState(false)

  useEffect(() => {
    let e
    try { e = eng.current = new Engine(canvas.current, new Fx(layer.current)) } catch (err) { console.error(err); setError(true); return }
    if (import.meta.env.DEV) window.__game = { engine: e, get, set, setS }
    const vis = () => { if (document.hidden) suspend(); else if (get().playing) { unlock(); keepAwake() } }
    document.addEventListener('visibilitychange', vis)
    return () => { document.removeEventListener('visibilitychange', vis); e.dispose() }
  }, [])

  const play = () => {
    unlock()
    // Pantalla completa y orientación vertical donde el navegador lo permita
    const el = document.documentElement
    if (matchMedia('(pointer: coarse)').matches && el.requestFullscreen && !document.fullscreenElement)
      el.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation?.lock?.('portrait')).catch(() => {})
    keepAwake()
    const g = offlineGain()
    set({ playing: true, offline: g, modal: g > 0 ? 'offline' : null })
    if (g > 0) setS({ coins: get().s.coins + g })
    save()
    eng.current.travel()
  }

  return (
    <>
      <canvas ref={canvas} />
      <div className="fx" ref={layer} />
      {playing ? <Game eng={eng} /> : !error && <Start play={play} />}
      <Towel />
      {error && <div className="modal"><div className="card"><h2>No se pudo iniciar el 3D</h2><p>Tu navegador no tiene WebGL activo. Prueba con Chrome o Safari actualizados.</p></div></div>}
    </>
  )
}

function Start({ play }) {
  const lv = useGame((g) => g.s.maxLevel)
  return (
    <div className="start">
      <h1><span>¡Revién</span><span>talo!</span></h1>
      <div className="go">
        <button className="big" onClick={play}>{lv > 1 ? `Seguir en el nivel ${get().s.level}` : 'Jugar'}</button>
        <p>Juégalo con los dedos y con sonido</p>
      </div>
    </div>
  )
}

function Towel() {
  const n = useGame((g) => g.wipe)
  return n ? <div className="towel" key={n} /> : null
}

function Coins() {
  const c = useGame((g) => fmt(g.s.coins))
  return <div className="pill coins"><Icon n="drop" s={20} /><b>{c}</b></div>
}

function Progress() {
  const level = useGame((g) => g.s.level), left = useGame((g) => g.left), total = useGame((g) => g.total)
  const hp = useGame((g) => (g.boss ? Math.ceil(g.boss.hp * 100) : null)), time = useGame((g) => (g.boss ? Math.ceil(g.boss.time) : 0))
  const z = zoneOf(level), boss = isBoss(level)
  return (
    <div className={'progress' + (boss ? ' boss' : '')}>
      <div className="row">
        <b>{boss ? z.boss : z.name}</b>
        <span>{boss ? (hp != null ? `${time} s` : 'Jefe') : `Nivel ${level}`}</span>
      </div>
      <div className="bar"><i style={{ transform: `scaleX(${boss ? (hp ?? 0) / 100 : left / total})` }} /></div>
      <div className="dots">{Array.from({ length: LEVELS_PER_ZONE }, (_, i) => {
        const at = (level - 1) % LEVELS_PER_ZONE
        return <i key={i} className={(i < at ? 'done' : i === at ? 'now' : '') + (i === LEVELS_PER_ZONE - 1 ? ' last' : '')} />
      })}</div>
    </div>
  )
}

const STEP_ICONS = ['sponge', 'foam', 'razor', 'drop', 'heart']
function ShaveBar({ v }) {
  const st = SHAVE_STEPS[v.step]
  return (
    <div className="progress">
      <div className="row"><b>{st.name}</b><span>{v.pct}%</span></div>
      <div className="bar"><i style={{ transform: `scaleX(${v.pct / 100})` }} /></div>
      <div className="steps">{STEP_ICONS.map((n, i) => <i key={n} className={i < v.step ? 'done' : i === v.step ? 'now' : ''}><Icon n={n} s={19} /></i>)}</div>
      <p className={v.msg ? 'warn' : ''}>{v.msg || st.tip}</p>
      {v.step === 2 && <div className="clog"><span>Navaja</span><div className="mini"><i style={{ transform: `scaleX(${v.clog})` }} /></div><span>{v.cuts ? `Cortes: ${v.cuts}` : 'Sin cortes'}</span></div>}
    </div>
  )
}

function Fever() {
  const f = useGame((g) => Math.round((g.feverLeft > 0 ? g.feverLeft : g.fever) * 40) / 40), on = useGame((g) => g.feverLeft > 0)
  return (
    <div className={'thermo' + (on ? ' on' : '')} role="meter" aria-label="Fiebre" aria-valuenow={Math.round(f * 100)}>
      <div className="tube"><i style={{ transform: `scaleY(${f})` }} /></div><div className="bulb" />
    </div>
  )
}

function Combo() {
  const c = useGame((g) => g.combo)
  return c > 1 ? <div className="combo" key={c}><b>×{c}</b><span>combo</span></div> : null
}

function Game({ eng }) {
  const sheet = useGame((g) => g.sheet), buy = useGame((g) => anyBuy(g.s)), ach = useGame((g) => anyAch(g.s)), shave = useGame((g) => g.shave)
  const tabs = [['up', 'Mejoras', buy], ['tool', 'Equipo'], ['map', 'Zonas'], ['cup', 'Logros', ach]]
  return (
    <>
      <div className="hud">
        <div className="top">
          <Coins />
          <button className="pill gear" aria-label="Ajustes" onClick={() => set({ sheet: 'gear' })}><Icon n="gear" /></button>
        </div>
        {shave ? <ShaveBar v={shave} /> : <><Progress /><Combo /><Fever /></>}
      </div>
      <nav>
        {tabs.map(([id, name, dot]) => (
          <button key={id} className={sheet === id ? 'on' : ''} onClick={() => { unlock(); sfx.tap(); set({ sheet: sheet === id ? null : id }) }}>
            <Icon n={id} s={25} />{name}{dot && <i className="dot" />}
          </button>
        ))}
      </nav>
      {sheet && <Sheet id={sheet} eng={eng} />}
      <Modal eng={eng} />
    </>
  )
}

function Modal({ eng }) {
  const m = useGame((g) => g.modal), gain = useGame((g) => g.offline), level = useGame((g) => g.s.level)
  if (!m) return null
  const close = () => set({ modal: null })
  if (m === 'offline')
    return (
      <div className="modal"><div className="card">
        <h2>La crema siguió trabajando</h2>
        <p>Mientras no estabas reventó granos por ti.</p>
        <div className="prize"><Icon n="drop" s={34} />{fmt(gain)}</div>
        <button className="big" onClick={() => { sfx.crit(); close() }}>Recoger</button>
      </div></div>
    )
  return (
    <div className="modal"><div className="card">
      <h2>{zoneOf(level).boss} resistió</h2>
      <p>Sube tu fuerza y usa dos dedos: aprietan casi el doble.</p>
      <button className="big" onClick={() => { close(); eng.current.travel() }}>Reintentar</button>
      <button className="alt" onClick={() => { setS({ level: level - 1 }); close(); eng.current.travel() }}>Juntar pus en el nivel {level - 1}</button>
      <button className="alt" onClick={() => { close(); set({ sheet: 'up' }); eng.current.travel() }}>Ver mejoras</button>
    </div></div>
  )
}
