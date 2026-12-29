import { useState } from 'react'
import { Icon } from './icons.jsx'
import { useGame, set, setS, buyUpgrade, buyTool, claim, achReady, achReward, prestige, resetAll, syncSettings, save } from '../game/store.js'
import { UPGRADES, TOOLS, ACHIEVEMENTS, ZONES, TYPES, TYPE_STARS, masteryLevel, masteryNext, isShave, LEVELS_PER_ZONE, upgradeCost, fmt, collagenGain, zoneIndex, idleRate } from '../game/config.js'
import { sfx, buzz } from '../game/audio.js'

const Price = ({ v }) => <><Icon n="drop" s={16} />{fmt(v)}</>
const TITLES = { up: 'Mejoras', tool: 'Equipo', map: 'Zonas', cup: 'Logros', gear: 'Ajustes' }

export function Sheet({ id, eng }) {
  const close = () => set({ sheet: null })
  const Body = { up: Upgrades, tool: Tools, map: Zones, cup: Achievements, gear: Settings }[id]
  return (
    <>
      <div className="scrim" onClick={close} />
      <section className="sheet" key={id} aria-label={TITLES[id]}>
        <header><h2>{TITLES[id]}</h2><Wallet /><button className="close" aria-label="Cerrar" onClick={close}><Icon n="x" s={20} /></button></header>
        <div className="list"><Body eng={eng} close={close} /></div>
      </section>
    </>
  )
}
function Wallet() {
  const c = useGame((g) => fmt(g.s.coins))
  return <span className="wallet"><Icon n="drop" s={17} />{c}</span>
}

function Upgrades() {
  const s = useGame((g) => g.s), [max, setMax] = useState(false), idle = idleRate(s)
  return (
    <>
      <div className="seg">
        <button className={max ? '' : 'on'} onClick={() => setMax(false)}>Comprar 1</button>
        <button className={max ? 'on' : ''} onClick={() => setMax(true)}>Comprar todo</button>
      </div>
      {UPGRADES.map((u) => {
        const n = s.up[u.id], full = u.max && n >= u.max, c = upgradeCost(u, n)
        return (
          <article key={u.id}>
            <div className="lv">{n}</div>
            <div className="txt"><h3>{u.name}</h3><p>{u.desc(n)}</p></div>
            <button className="buy" disabled={full || s.coins < c} onClick={() => { if (buyUpgrade(u, max)) { sfx.buy(); buzz(15) } else sfx.no() }}>{full ? 'Máx.' : <Price v={c} />}</button>
          </article>
        )
      })}
      {idle > 0 && <p className="note">Con el juego cerrado la crema gana {fmt(idle, 2)} por segundo, hasta 8 horas.</p>}
    </>
  )
}

const SWATCH = ['#fffaf2', '#3f6fe0', '#cfd8dd', '#ffc64a', '#4be8ff']
function Tools() {
  const s = useGame((g) => g.s)
  return TOOLS.map((t) => {
    const own = t.id < s.toolsOwned, on = s.tool === t.id, next = t.id === s.toolsOwned
    return (
      <article key={t.id} className={own || next ? '' : 'locked'}>
        <div className="lv" style={{ background: SWATCH[t.id], color: '#3a1424' }}>×{t.mult}</div>
        <div className="txt"><h3>{t.name}</h3><p>{t.desc}</p></div>
        <button className={'buy' + (own ? ' own' : '')} disabled={on || (!own && (!next || s.coins < t.cost))} onClick={() => { if (buyTool(t)) { sfx.buy(); buzz(20) } }}>
          {on ? 'En uso' : own ? 'Usar' : next ? <Price v={t.cost} /> : <Icon n="lock" s={18} />}
        </button>
      </article>
    )
  })
}

function Zones({ eng, close }) {
  const s = useGame((g) => g.s), gain = collagenGain(s.maxLevel), [ask, setAsk] = useState(false)
  const last = zoneIndex(s.maxLevel)
  const go = (lv) => { setS({ level: lv }); close(); eng.current.travel() }
  const from = Math.max(0, last - ZONES.length + 1)
  const rows = Array.from({ length: Math.max(ZONES.length, last + 2) - from }, (_, i) => from + i)
  return (
    <>
      {rows.map((i) => {
        const z = ZONES[i % ZONES.length], first = i * LEVELS_PER_ZONE + 1, open = first <= s.maxLevel, here = zoneIndex(s.level) === i
        return (
          <article key={i} className={'zone' + (open ? '' : ' locked') + (here ? ' here' : '')}>
            <div className="lv skin" style={{ background: `radial-gradient(circle at 36% 32%, #fff 0 5%, ${z.pus} 14% 24%, ${z.deep} 40%, ${z.skin} 68%)` }} />
            <div className="txt">
              <h3>{open ? z.name : '???'}{i >= ZONES.length && open ? ` ${Math.floor(i / ZONES.length) + 1}` : ''}</h3>
              <div className="lvls">{Array.from({ length: LEVELS_PER_ZONE }, (_, k) => {
                const lv = first + k
                return <button key={k} className={lv === s.level ? 'on' : ''} disabled={lv > s.maxLevel} onClick={() => go(lv)} aria-label={`Nivel ${lv}${isShave(lv) ? ', afeitado' : ''}`}>{k === LEVELS_PER_ZONE - 1 ? <Icon n="skull" s={17} /> : isShave(lv) ? <Icon n="razor" s={18} /> : lv}</button>
              })}</div>
            </div>
          </article>
        )
      })}
      <div className="renew">
        <h3>Renovar la piel</h3>
        <p>Vuelves al nivel 1 sin mejoras ni equipo, pero con colágeno permanente: cada uno da +15% de pus y +5% de fuerza.</p>
        <p><b>Tienes {s.collagen} de colágeno.</b> {gain ? `Ahora ganarías ${gain}.` : 'Se activa al llegar al nivel 16.'}</p>
        {ask
          ? <div className="two"><button className="buy" onClick={() => { if (prestige()) { sfx.win(); close(); eng.current.travel() } }}>Sí, empezar de nuevo</button><button className="alt" onClick={() => setAsk(false)}>Todavía no</button></div>
          : <button className="buy" disabled={!gain} onClick={() => setAsk(true)}>Renovar por {gain} de colágeno</button>}
      </div>
    </>
  )
}

function Achievements() {
  const [album, setAlbum] = useState(false)
  return (
    <>
      <div className="seg">
        <button className={album ? '' : 'on'} onClick={() => setAlbum(false)}>Premios</button>
        <button className={album ? 'on' : ''} onClick={() => setAlbum(true)}>Maestrías</button>
      </div>
      {album ? <Masteries /> : <Prizes />}
    </>
  )
}

function Masteries() {
  const s = useGame((g) => g.s)
  return (
    <>
      <p className="note">Cada nivel de maestría da +12% de paga y +6% de fuerza con ese tipo de grano.</p>
      {Object.entries(TYPES).map(([k, t]) => {
        const n = s.stats[k] || 0, lv = masteryLevel(n), goal = masteryNext(lv), prev = lv ? masteryNext(lv - 1) : 0, met = n > 0 || s.seen[k]
        return (
          <article key={k} className={met ? '' : 'locked'}>
            <div className="lv">{lv}</div>
            <div className="txt"><h3>{met ? t.name : '???'}</h3><p>{met ? `${fmt(n)} de ${fmt(goal)}` : 'Aún no lo encuentras'}</p><div className="mini"><i style={{ transform: `scaleX(${(n - prev) / (goal - prev)})` }} /></div></div>
            <div className="hard" role="img" aria-label={`Dificultad ${TYPE_STARS[k]} de 5`}>{[1, 2, 3, 4, 5].map((i) => <i key={i} className={i <= TYPE_STARS[k] ? 'on' : ''} />)}</div>
          </article>
        )
      })}
    </>
  )
}

function Prizes() {
  const s = useGame((g) => g.s)
  return ACHIEVEMENTS.map((a) => {
    const i = s.claimed[a.id] || 0, done = i >= a.tiers.length, goal = a.tiers[Math.min(i, a.tiers.length - 1)], v = Math.min(s.stats[a.stat], goal), ready = achReady(s, a)
    return (
      <article key={a.id}>
        <div className="lv">{i}</div>
        <div className="txt"><h3>{a.name}</h3><p>{fmt(v)} de {fmt(goal)} {a.unit}</p><div className="mini"><i style={{ transform: `scaleX(${v / goal})` }} /></div></div>
        <button className="buy" disabled={!ready} onClick={() => { claim(a); sfx.crit(); buzz(25) }}>{done ? 'Listo' : <Price v={achReward(s, i)} />}</button>
      </article>
    )
  })
}

function Settings({ eng, close }) {
  const s = useGame((g) => g.s), [ask, setAsk] = useState(false)
  const Toggle = ({ k, name, desc }) => (
    <label className="toggle"><span><b>{name}</b><small>{desc}</small></span>
      <input type="checkbox" checked={s[k]} onChange={(e) => { setS({ [k]: e.target.checked }); syncSettings(); save(); sfx.tap() }} /></label>
  )
  return (
    <>
      <Toggle k="sound" name="Sonido" desc="Pops, chapoteos y campanitas" />
      <Toggle k="asmr" name="Modo ASMR" desc="Lluvia suave y campanitas bajitas. Usa audífonos" />
      <Toggle k="vibrate" name="Vibración" desc="En iPhone el navegador no la permite" />
      <Toggle k="rainbow" name="Pus arcoíris" desc="Para estómagos delicados" />
      {ask
        ? <div className="two"><button className="buy danger" onClick={() => { resetAll(); close(); eng.current.travel() }}>Borrar todo</button><button className="alt" onClick={() => setAsk(false)}>Cancelar</button></div>
        : <button className="alt" onClick={() => setAsk(true)}>Borrar mi progreso</button>}
    </>
  )
}
