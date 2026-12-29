// Datos y fórmulas del juego. Sin dependencias de Three ni React.

// pre: 'rub' = hay que frotarlo antes de poder apretar
export const TYPES = {
  blanca: { name: 'Espinilla', mode: 'squeeze', r: [0.8, 1.05], h: 0.62, head: 0.36, hp: 1, reward: 1, drain: 0.8, len: 3.4, thick: 0.08, drops: 26, hint: 'Mantén presionado' },
  negro: { name: 'Punto negro', mode: 'pull', r: [0.6, 0.8], h: 0.26, head: 0.19, hp: 0.8, reward: 1.3, len: 2.1, thick: 0.1, drops: 6, hint: 'Arrastra para sacarlo' },
  ciego: { name: 'Grano ciego', mode: 'tap', r: [1.05, 1.3], h: 0.6, head: 0.4, hp: 1.3, reward: 2.2, drain: 1.0, len: 4.2, thick: 0.1, drops: 34, taps: 4, hint: '¡Toca rápido para madurarlo!' },
  pelo: { name: 'Pelo encarnado', mode: 'pull', r: [0.75, 0.95], h: 0.42, head: 0.2, hp: 1.2, reward: 2, len: 4.2, thick: 0.034, drops: 8, hint: 'Jala el pelo' },
  quiste: { name: 'Quiste', mode: 'squeeze', r: [1.35, 1.6], h: 1.0, head: 0.5, hp: 2.8, reward: 4.5, drain: 2.0, len: 7.5, thick: 0.15, drops: 50, hint: 'Aprieta con dos dedos: más fuerza' },
  costra: { name: 'Costra', mode: 'squeeze', pre: 'rub', r: [0.95, 1.2], h: 0.6, head: 0.46, hp: 1.6, reward: 3, drain: 1, len: 4, thick: 0.11, drops: 34, hint: 'Frota para quitar la costra' },
  sensible: { name: 'Grano sensible', mode: 'squeeze', r: [0.95, 1.15], h: 0.75, head: 0.38, hp: 1.9, reward: 3.6, drain: 0.9, len: 3.8, thick: 0.09, drops: 34, hint: 'Aprieta y suelta: no aguanta mucho' },
  escurridizo: { name: 'Escurridizo', mode: 'squeeze', r: [0.75, 0.9], h: 0.66, head: 0.4, hp: 1.2, reward: 3.4, drain: 0.7, len: 3, thick: 0.08, drops: 28, hint: '¡Se mueve! Atrápalo' },
  madre: { name: 'Grano madre', mode: 'squeeze', r: [1.4, 1.6], h: 1, head: 0.55, hp: 3.4, reward: 5.5, drain: 1.2, len: 5, thick: 0.13, drops: 60, hint: 'Al reventar suelta tres hijos' },
  dorado: { name: 'Grano de oro', mode: 'squeeze', r: [0.85, 1], h: 0.7, head: 0.42, hp: 0.8, reward: 12, drain: 0.8, len: 3.6, thick: 0.09, drops: 44, hint: '¡Oro! Rápido, antes de que se vaya' },
  jefe: { name: 'Jefe', mode: 'squeeze', r: [2.5, 2.5], h: 1.8, head: 0.52, hp: 9, reward: 16, drain: 3, len: 12, thick: 0.25, drops: 110, hint: '¡Aprieta con todo!' },
}

export const LEVELS_PER_ZONE = 5

// skin: color base · deep: color de la sangre bajo la piel · spot: manchas · pus / pus2: color del contenido
export const ZONES = [
  { name: 'Frente adolescente', boss: 'El Volcán', skin: '#e9b193', deep: '#c8402f', spot: '#c98763', spotK: 1.5, spots: 0.12, oil: 0.45, pore: 0.34, bump: 0.55, hair: 0.35, hairColor: '#8a5a3c', hairLen: 0.5, pus: '#fbe48a', pus2: '#efc03c', mix: { blanca: 1 } },
  { name: 'Nariz grasosa', fur: '#5a3a28', boss: 'Don Poro', skin: '#dd9f80', deep: '#c23a2c', spot: '#b5694e', spotK: 1.5, spots: 0.12, oil: 0.95, pore: 0.26, bump: 0.85, hair: 0, hairColor: '#8a5a3c', hairLen: 0.4, pus: '#f8de86', pus2: '#e3b440', mix: { blanca: 4, negro: 6 } },
  { name: 'Barbilla con barba', boss: 'La Raíz', skin: '#cf9673', deep: '#b13226', spot: '#8f5a40', spotK: 1.5, spots: 0.1, oil: 0.4, pore: 0.34, bump: 0.7, hair: 1, hairColor: '#241712', hairLen: 0.32, pus: '#fae18c', pus2: '#e6b640', mix: { blanca: 4, negro: 2, pelo: 5, costra: 2 } },
  { name: 'Espalda de gimnasio', boss: 'La Bestia', skin: '#9a6243', deep: '#8c2119', spot: '#6d3f28', spotK: 1.3, spots: 0.25, oil: 0.7, pore: 0.3, bump: 0.65, hair: 0.2, hairColor: '#20130d', hairLen: 0.5, pus: '#f9de88', pus2: '#e4ae3a', mix: { blanca: 3, negro: 2, ciego: 3, pelo: 1, sensible: 3 } },
  { name: 'Hombro pecoso', boss: 'Madre Quiste', skin: '#f2c6ad', deep: '#d14a3c', spot: '#b8683d', spotK: 1.7, spots: 0.6, oil: 0.4, pore: 0.36, bump: 0.5, hair: 0.3, hairColor: '#c4793f', hairLen: 0.55, pus: '#fce795', pus2: '#eec148', mix: { blanca: 3, negro: 2, ciego: 2, quiste: 3, escurridizo: 3 } },
  { name: 'Mejilla de zombi', boss: 'El Podrido', skin: '#93a274', deep: '#5b2a3c', spot: '#59643f', spotK: 0.55, spots: 0.6, sat: 0.95, oil: 0.55, pore: 0.22, bump: 1.0, hair: 0.15, hairColor: '#2b2b20', hairLen: 0.5, pus: '#b9dc4a', pus2: '#6f9a22', mix: { blanca: 2, negro: 2, costra: 4, quiste: 2, pelo: 1, madre: 2 } },
  { name: 'Lomo de alien', fur: '#1fe0c8', boss: 'Nebulosa', skin: '#8569c2', deep: '#d1328e', spot: '#37b8c4', spotK: 0.5, spots: 0.75, sat: 0.95, oil: 1, pore: 0.2, bump: 0.7, hair: 0, hairColor: '#000000', hairLen: 0.4, pus: '#6ff5d6', pus2: '#1fb7c9', mix: { blanca: 3, ciego: 2, quiste: 2, escurridizo: 5, sensible: 3 } },
  { name: 'Papada de ogro', boss: 'Gruñón', skin: '#7c9f4c', deep: '#8a3a1e', spot: '#4f6b2b', spotK: 0.8, spots: 0.55, sat: 0.92, oil: 0.6, pore: 0.2, bump: 1.15, hair: 0.6, hairColor: '#1f2412', hairLen: 0.55, pus: '#f1c765', pus2: '#c98422', mix: { blanca: 1, negro: 2, pelo: 4, costra: 3, quiste: 2, madre: 3 } },
  { name: 'Escamas de dragón', fur: '#ffc060', boss: 'Magma', skin: '#b0452f', deep: '#ff7a1c', spot: '#5e1a1c', spotK: 0.5, spots: 0.5, sat: 0.92, oil: 0.85, pore: 0.11, bump: 1.7, hair: 0, hairColor: '#000000', hairLen: 0.4, pus: '#ffc23d', pus2: '#ff5a14', mix: { blanca: 2, ciego: 3, quiste: 4, sensible: 4, costra: 3 } },
  { name: 'Luna de queso', fur: '#7a8a3a', boss: 'Rey Gruyer', skin: '#eac55c', deep: '#d9771e', spot: '#c4912f', spotK: 0.6, spots: 0.6, sat: 0.88, oil: 0.75, pore: 0.13, bump: 1.0, hair: 0, hairColor: '#000000', hairLen: 0.4, pus: '#fff6d8', pus2: '#ffd977', mix: { blanca: 2, negro: 3, escurridizo: 4, quiste: 3, madre: 3 } },
  { name: 'Oreja con cerilla', boss: 'Tapón Real', skin: '#e3a486', deep: '#b8392c', spot: '#b87848', spotK: 1.1, spots: 0.35, oil: 1, pore: 0.3, bump: 0.6, hair: 0.5, hairColor: '#6b5140', hairLen: 0.6, pus: '#f0a838', pus2: '#b8691a', mix: { negro: 5, costra: 4, pelo: 3, blanca: 2, sensible: 2 } },
  { name: 'Pie de abuelo', boss: 'Don Callo', skin: '#d9ae8c', deep: '#96413a', spot: '#a37a58', spotK: 0.9, spots: 0.5, oil: 0.15, pore: 0.15, bump: 1.3, hair: 0.3, hairColor: '#e8e2d8', hairLen: 0.7, pus: '#f1e2ae', pus2: '#cda858', mix: { costra: 6, quiste: 3, ciego: 3, pelo: 3, madre: 2 } },
  { name: 'Cuello de vampiro', boss: 'Conde Pústula', skin: '#c9c3d3', deep: '#8a1030', spot: '#8d7fa3', spotK: 0.8, spots: 0.3, oil: 0.6, pore: 0.36, bump: 0.45, hair: 0.2, hairColor: '#17121f', hairLen: 0.5, pus: '#d8203c', pus2: '#7d0a20', sat: 0.95, mix: { sensible: 6, escurridizo: 4, blanca: 2, quiste: 3, madre: 2 } },
  { name: 'Lomo de sapo', fur: '#c8d860', boss: 'Croac', skin: '#6f8f3e', deep: '#a34a1c', spot: '#394f1c', spotK: 0.7, spots: 0.8, oil: 1, pore: 0.14, bump: 1.2, hair: 0, hairColor: '#28340f', hairLen: 0.4, pus: '#f4f0c0', pus2: '#c8c45a', sat: 0.95, mix: { escurridizo: 6, madre: 5, ciego: 3, blanca: 2, quiste: 2 } },
  { name: 'Momia destapada', boss: 'Faraón Granón', skin: '#b39770', deep: '#5e3322', spot: '#6f5636', spotK: 0.6, spots: 0.6, oil: 0.05, pore: 0.12, bump: 1.7, hair: 0.25, hairColor: '#3a2a1a', hairLen: 0.6, pus: '#4fd0b0', pus2: '#1f7f78', sat: 0.92, mix: { costra: 7, madre: 4, sensible: 3, pelo: 3, quiste: 3 } },
  { name: 'Barriga de yeti', boss: 'Avalancha', skin: '#8fb8dc', deep: '#3a4fae', spot: '#e8f4ff', spotK: 0.9, spots: 0.5, oil: 0.7, pore: 0.24, bump: 0.8, hair: 1, hairColor: '#f4f9ff', hairLen: 0.8, pus: '#d9f7ff', pus2: '#7fd0f2', sat: 0.95, mix: { pelo: 6, sensible: 4, escurridizo: 4, madre: 4, costra: 3 } },
]

export const zoneIndex = (level) => Math.floor((level - 1) / LEVELS_PER_ZONE)
export const zoneOf = (level) => ZONES[zoneIndex(level) % ZONES.length]
export const isBoss = (level) => level % LEVELS_PER_ZONE === 0
// El tercer nivel de cada zona es de afeitado
export const isShave = (level) => level % LEVELS_PER_ZONE === 3
export const SHAVE_STEPS = [
  { id: 'limpiar', name: 'Limpia la zona', banner: '¡A LIMPIAR!', tip: 'Frota con la esponja' },
  { id: 'crema', name: 'Echa la crema', banner: 'ECHA CREMA', tip: 'Cubre todo con la brocha' },
  { id: 'afeitar', name: 'Pasa la navaja', banner: '¡A AFEITAR!', tip: 'Pasadas cortas y sin correr' },
  { id: 'enjuagar', name: 'Enjuaga', banner: 'ENJUAGA', tip: 'Quita los restos con agua' },
  { id: 'locion', name: 'Pon loción', banner: 'LOCIÓN', tip: 'Calma la piel irritada' },
]
export const shaveReward = (s, stars) => levelReward(s.level) * valueOf(s) * 18 * Math.pow(1.13, s.up.filo) * [0, 0.8, 1.15, 1.6][stars]
export const shaveRadius = (n) => 0.72 * (1 + 0.03 * n)

// Granos infectados: aparecen desde el nivel 7 y cada vez son más comunes
export const eliteChance = (level) => (level < 7 ? 0 : Math.min(0.35, 0.05 + (level - 7) * 0.005))
export const ELITE_HP = 3
export const elitePay = (s) => 5 * (1 + 0.2 * s.up.antibiotico)
export const feverTime = (n) => 7 + 0.5 * n

// Maestría: cada tipo de grano sube de nivel al reventarlo (10, 20, 40, 80…)
export const masteryLevel = (n) => (n < 10 ? 0 : Math.floor(Math.log2(n / 10)) + 1)
export const masteryNext = (lv) => 10 * 2 ** lv
export const masteryPay = (n) => 1 + 0.12 * masteryLevel(n)
export const masteryForce = (n) => 1 + 0.06 * masteryLevel(n)
export const TYPE_STARS = { blanca: 1, negro: 1, pelo: 2, dorado: 2, ciego: 2, costra: 3, escurridizo: 3, sensible: 4, quiste: 4, madre: 5, jefe: 5 }

export const levelCount = (level) => (isBoss(level) ? 1 : 7 + Math.min(11, Math.floor(level / 3)))
export const levelHp = (level) => 0.75 * Math.pow(1.21, level - 1)
export const levelReward = (level) => 4 * Math.pow(1.2, level - 1)
export const bossTime = () => 30

export const UPGRADES = [
  { id: 'fuerza', name: 'Fuerza de dedos', base: 12, grow: 1.27, desc: (n) => `Aprietas ×${fmt(Math.pow(1.12, n), 2)}` },
  { id: 'valor', name: 'Pus concentrado', base: 20, grow: 1.3, desc: (n) => `Cada grano paga ×${fmt(Math.pow(1.14, n), 2)}` },
  { id: 'auto', name: 'Crema explosiva', base: 90, grow: 1.32, desc: (n) => (n ? `Revienta sola: ${fmt(autoPower(n), 2)} de fuerza/s` : 'Revienta granos sin tocarlos') },
  { id: 'critico', name: 'Megaexplosión', base: 110, grow: 1.6, max: 25, desc: (n) => `${Math.round(critChance(n) * 100)}% de pagar ×5` },
  { id: 'cadena', name: 'Reacción en cadena', base: 180, grow: 1.7, max: 20, desc: (n) => `${Math.round(chainChance(n) * 100)}% de reventar al vecino` },
  { id: 'combo', name: 'Ritmo de combo', base: 140, grow: 1.6, max: 20, desc: (n) => `+${Math.round(comboStep(n) * 100)}% por combo · ${comboWindow(n).toFixed(1)} s` },
  { id: 'oro', name: 'Suerte dorada', base: 260, grow: 1.75, max: 15, desc: (n) => `${Math.round(goldChance(n) * 100)}% de granos de oro` },
  { id: 'filo', name: 'Navaja fina', base: 60, grow: 1.42, max: 25, desc: (n) => `Afeitar paga ×${fmt(Math.pow(1.13, n), 2)} y la pasada es ${Math.round(3 * n)}% más ancha` },
  { id: 'antibiotico', name: 'Antibiótico', base: 400, grow: 1.5, max: 30, desc: (n) => `Los infectados pagan ×${fmt(5 * (1 + 0.2 * n), 2)}` },
  { id: 'termo', name: 'Fiebre larga', base: 300, grow: 1.7, max: 14, desc: (n) => `La fiebre dura ${feverTime(n).toFixed(1)} s` },
]

export const TOOLS = [
  { id: 0, name: 'Hisopos', cost: 0, mult: 1, desc: 'Suaves y de algodón' },
  { id: 1, name: 'Guantes de nitrilo', cost: 500, mult: 1.6, desc: 'Agarre profesional' },
  { id: 2, name: 'Extractor de acero', cost: 15000, mult: 2.6, desc: 'El favorito de los dermatólogos' },
  { id: 3, name: 'Extractor de oro', cost: 9e5, mult: 4.4, desc: 'Lujo innecesario, presión real' },
  { id: 4, name: 'Pinzas de plasma', cost: 1.5e8, mult: 8, desc: 'Prohibidas en 14 planetas' },
]

export const ACHIEVEMENTS = [
  { id: 'pops', name: 'Reventador', unit: 'granos reventados', stat: 'pops', tiers: [10, 75, 300, 1000, 5000, 20000] },
  { id: 'negro', name: 'Aspiradora humana', unit: 'puntos negros', stat: 'negro', tiers: [5, 40, 150, 600, 2500] },
  { id: 'pelo', name: 'Peluquería', unit: 'pelos encarnados', stat: 'pelo', tiers: [5, 30, 120, 500, 2000] },
  { id: 'quiste', name: 'Mano de cirujano', unit: 'quistes', stat: 'quiste', tiers: [3, 25, 100, 400, 1500] },
  { id: 'dorado', name: 'Fiebre del oro', unit: 'granos de oro', stat: 'dorado', tiers: [1, 10, 50, 200, 800] },
  { id: 'jefe', name: 'Cazajefes', unit: 'jefes vencidos', stat: 'jefe', tiers: [1, 5, 15, 40, 100] },
  { id: 'combo', name: 'Sin respirar', unit: 'de combo máximo', stat: 'bestCombo', tiers: [8, 20, 40, 80, 150] },
  { id: 'shaves', name: 'Barbero', unit: 'afeitadas completas', stat: 'shaves', tiers: [1, 5, 20, 60, 200] },
  { id: 'hairs', name: 'Al ras', unit: 'pelos afeitados', stat: 'hairs', tiers: [1000, 10000, 40000, 150000, 500000] },
  { id: 'elite', name: 'Desinfectante', unit: 'granos infectados', stat: 'elite', tiers: [3, 25, 100, 400, 1500] },
  { id: 'fever', name: 'Con fiebre', unit: 'fiebres activadas', stat: 'fevers', tiers: [1, 10, 40, 150, 500] },
]

export const upgradeCost = (u, n) => Math.ceil(u.base * Math.pow(u.grow, n))
export const autoPower = (n) => (n ? 0.22 * Math.pow(1.17, n) : 0)
export const critChance = (n) => 0.03 + 0.015 * n
export const chainChance = (n) => 0.035 * n
export const comboStep = (n) => 0.04 + 0.008 * n
export const comboWindow = (n) => 2.4 + 0.1 * n
export const goldChance = (n) => 0.02 + 0.008 * n
export const FEVER_AT = 14

export const collagenMult = (c) => 1 + 0.15 * c
export const forceOf = (s) => Math.pow(1.12, s.up.fuerza) * TOOLS[s.tool].mult * (1 + 0.05 * s.collagen)
export const autoOf = (s) => autoPower(s.up.auto) * (1 + 0.05 * s.collagen)
export const valueOf = (s) => Math.pow(1.14, s.up.valor) * collagenMult(s.collagen)
export const collagenGain = (maxLevel) => (maxLevel < 16 ? 0 : Math.floor(Math.pow((maxLevel - 10) / 4, 1.5)))
// Ganancia pasiva por segundo (solo cuenta con la crema): granos por segundo × paga, a media eficiencia
export const idleRate = (s) => {
  const a = autoOf(s)
  if (!a) return 0
  return Math.min(1.2, a / (levelHp(s.level) * 1.5)) * levelReward(s.level) * valueOf(s) * 0.5
}

const UNITS = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc']
export function fmt(n, dec = 0) {
  if (n < 1000) return dec ? (Math.round(n * 100) / 100).toString() : Math.floor(n).toString()
  const e = Math.floor(Math.log10(n) / 3 + 1e-9)
  if (e >= UNITS.length) return n.toExponential(2).replace('+', '')
  const v = n / Math.pow(1000, e)
  return (v >= 100 ? Math.floor(v) : v >= 10 ? Math.floor(v * 10) / 10 : Math.floor(v * 100) / 100) + UNITS[e]
}

export function pickType(level) {
  const mix = zoneOf(level).mix
  let t = 0
  for (const k in mix) t += mix[k]
  let r = Math.random() * t
  for (const k in mix) if ((r -= mix[k]) <= 0) return k
  return 'blanca'
}
