import { numJornadas, rondasPorJornada, entreJornadas, proximaJornada } from './rondas-jornada.js'

export const ESTADOS = {
  draft: { texto: 'Borrador', clase: 'torneo-estado-borrador' },
  registration_open: { texto: 'Inscripciones abiertas', clase: 'torneo-estado-abierto' },
  registration_closed: { texto: 'Inscripciones cerradas', clase: 'torneo-estado-cerrado' },
  in_progress: { texto: 'En juego', clase: 'torneo-estado-jugando' },
  finished: { texto: 'Terminado', clase: 'torneo-estado-fin' },
  cancelled: { texto: 'Cancelado', clase: 'torneo-estado-fin' },
}

export function avisoDeMigracion(fichero) {
  return `Falta ejecutar ${fichero} en el SQL Editor de Supabase. Hasta entonces esto no se puede hacer.`
}

export function faltaLaRpc(error) {
  if (!error) return false
  return (
    error.code === 'PGRST202' ||
    error.code === '42883' ||
    /could not find the function|does not exist/i.test(String(error.message || ''))
  )
}

export function fechaBonita(iso) {
  const f = new Date(iso)
  return f.toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}

export const ESTADO_ENTRE_JORNADAS = { texto: 'Entre jornadas', clase: 'torneo-estado-cerrado', pausa: true }
export function estadoDeTorneo(t, rondas = null) {
  if (rondas && entreJornadas(t, rondas)) return { ...ESTADO_ENTRE_JORNADAS, proxima: proximaJornada(t, rondas) }
  return ESTADOS[t?.status] || ESTADOS.draft
}

export function textoFormato(t) {
  const corte = t.top_cut_size ? ` + top ${t.top_cut_size} BO${t.top_cut_bo}` : ''
  // Una liga cuenta jornadas, y si cada una son varias rondas lo dice (849).
  const rpj = rondasPorJornada(t)
  const base = t.format === 'league' ? `liga de ${numJornadas(t)} jornadas${rpj > 1 ? ` de ${rpj} rondas` : ''} BO${t.swiss_bo}` : `${t.swiss_rounds} suizas BO${t.swiss_bo}`
  return `${base}${corte} · ${t.round_time_minutes} min/ronda`
}

const SETS_LIVE = {
  SVI: 'Scarlet & Violet',
  PAL: 'Paldea Evolved',
  OBF: 'Obsidian Flames',
  MEW: '151',
  PAR: 'Paradox Rift',
  PAF: 'Paldean Fates',
  TEF: 'Temporal Forces',
  TWM: 'Twilight Masquerade',
  SFA: 'Shrouded Fable',
  SCR: 'Stellar Crown',
  SSP: 'Surging Sparks',
  PRE: 'Prismatic Evolutions',
  JTG: 'Journey Together',
  DRI: 'Destined Rivals',
  MEG: 'Mega Evolution',
  SSH: 'Sword & Shield',
  RCL: 'Rebel Clash',
  DAA: 'Darkness Ablaze',
  CPA: "Champion's Path",
  VIV: 'Vivid Voltage',
  SHF: 'Shining Fates',
  BST: 'Battle Styles',
  CRE: 'Chilling Reign',
  EVS: 'Evolving Skies',
  CEL: 'Celebrations',
  FST: 'Fusion Strike',
  BRS: 'Brilliant Stars',
  ASR: 'Astral Radiance',
  PGO: 'Pokémon GO',
  LOR: 'Lost Origin',
  SIT: 'Silver Tempest',
  CRZ: 'Crown Zenith',
  BLK: 'Black Bolt',
  WHT: 'White Flare',
  MEE: 'Mega Evolution Energy',
  PFL: 'Phantasmal Flames',
  ASC: 'Ascended Heroes',
  POR: 'Perfect Order',
  CRI: 'Chaos Rising',
  PBL: 'Pitch Black',
  '30C': '30th Celebration',
  MEP: 'MEP Black Star Promos',
  PIT: 'Pitch Black',
  SVE: 'Scarlet & Violet Energy',
}

export function nombreDeSetLive(codigo) {
  return SETS_LIVE[String(codigo || '').toUpperCase()] || null
}

export const ALIAS_DE_CODIGO_LIVE = {
  'PR-SV': 'svp', SVP: 'svp',
  'PR-SW': 'swshp', SP: 'swshp',
  'PR-SM': 'smp', SMP: 'smp',
  'PR-XY': 'xyp', XYP: 'xyp',
  'PR-BLW': 'bwp', BWP: 'bwp',
  'PR-ME': 'mep', MEP: 'mep',
  SVE: 'sve', MEE: 'mee',
}

export function variantesDeNumero(numero, codigos = []) {
  const n = String(numero ?? '').trim()
  if (!n) return []
  const sinCeros = n.replace(/^0+(?=\d)/, '')
  const formas = [n, n.padStart(3, '0'), sinCeros]
  for (const c of codigos) if (c) formas.push(`${c} ${n}`, `${c} ${sinCeros}`)
  return [...new Set(formas)]
}

export function codigoLiveDeNombreDeSet(nombre) {
  const buscado = String(nombre || '').trim().toLowerCase()
  if (!buscado) return null
  for (const [codigo, n] of Object.entries(SETS_LIVE)) if (n.toLowerCase() === buscado) return codigo
  return null
}

const COLORES_CARA = ['#2a6b96', '#be185d', '#0d9e6e', '#4f46e5', '#c8720a', '#0891b2', '#7c3aed']
export function colorDeNombre(nombre) {
  let suma = 0
  for (let i = 0; i < String(nombre).length; i++) suma = (suma * 17 + String(nombre).charCodeAt(i)) % 100000
  return COLORES_CARA[suma % COLORES_CARA.length]
}

export function puedeOrganizar(perfil) {
  return Boolean(perfil?.is_admin || perfil?.is_tournament_admin)
}

export function puedeLlevar(perfil, torneo, userId, esJuez = false) {
  if (puedeOrganizar(perfil)) return true
  if (esJuez && userId) return true
  return Boolean(userId && torneo?.admin_id && torneo.admin_id === userId)
}

export function puedeBorrarTorneo(perfil, torneo, userId) {
  return puedeLlevar(perfil, torneo, userId)
}

export const COLUMNAS_PUBLICAS_INSCRIPCION = [
  'id',
  'tournament_id',
  'user_id',
  'status',
  'registered_at',
  'dropped_at',
  'dropped_after_round_id',
]

export const PREMIOS_MAXIMO = 12
export const PUESTO_MAXIMO = 40
export const PREMIO_MAXIMO = 200

export function premiosDeTorneo(torneo) {
  const lista = Array.isArray(torneo?.prizes) ? torneo.prizes : []
  return lista
    .map((p) => ({
      puesto: String(p?.puesto ?? '').trim().slice(0, PUESTO_MAXIMO),
      premio: String(p?.premio ?? '').trim().slice(0, PREMIO_MAXIMO),
    }))
    .filter((p) => p.puesto && p.premio)
    .slice(0, PREMIOS_MAXIMO)
}

// Los tres primeros premios, si son el 1.º, el 2.º y el 3.º (puro).
export function podioDePremios(premios) {
  if (!Array.isArray(premios) || premios.length < 3) return null
  const n = (p) => Number(String(p.puesto).trim().match(/^(\d+)\s*(?:º|°|\.º|o|er|ero|do|ro|.)?$/i)?.[1])
  return n(premios[0]) === 1 && n(premios[1]) === 2 && n(premios[2]) === 3 ? premios.slice(0, 3) : null
}

export function hayPremios(torneo) {
  return premiosDeTorneo(torneo).length > 0
}

export function resumenDePremios(torneo, tope = 42) {
  const premios = premiosDeTorneo(torneo)
  if (!premios.length) return ''
  const texto = premios[0].premio
  return texto.length <= tope ? texto : `${texto.slice(0, tope - 1).trimEnd()}…`
}

export function premiosParaGuardar(filas) {
  const limpias = (Array.isArray(filas) ? filas : [])
    .map((p) => ({
      puesto: String(p?.puesto ?? '').trim().slice(0, PUESTO_MAXIMO),
      premio: String(p?.premio ?? '').trim().slice(0, PREMIO_MAXIMO),
    }))
    .filter((p) => p.puesto && p.premio)
    .slice(0, PREMIOS_MAXIMO)
  return limpias.length ? limpias : null
}

const ORDINALES = { primero: 1, primer: 1, segundo: 2, tercero: 3, tercer: 3, cuarto: 4, quinto: 5, sexto: 6, septimo: 7, octavo: 8 }
const POR_NOMBRE = { campeon: [1, 1], campeona: [1, 1], ganador: [1, 1], ganadora: [1, 1], finalista: [2, 2], subcampeon: [2, 2], subcampeona: [2, 2], semifinalista: [3, 4], semifinalistas: [3, 4] }

export function puestosDelPremio(texto) {
  const t = String(texto || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[ºª°.]/g, '')
    .replace(/\b(puestos?|plazas?|clasificados?|lugar(es)?)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (!t) return null
  if (/^(todos|todas|todo el mundo|cada participante|participantes?|participacion|por participar)\b/.test(t) || /^todos los (participantes|jugadores)$/.test(t)) return { todos: true }
  const n = (x) => (/^\d+$/.test(x) ? Number(x) : ORDINALES[x] ?? null)
  let m = t.match(/^top (\d+)$/)
  if (m) return { desde: 1, hasta: Number(m[1]) }
  if (POR_NOMBRE[t]) return { desde: POR_NOMBRE[t][0], hasta: POR_NOMBRE[t][1] }
  m = t.match(/^(?:del? )?(\w+) ?(?:-|–|a|al|y) ?(\w+)$/)
  if (m && n(m[1]) && n(m[2]) && n(m[2]) >= n(m[1])) return { desde: n(m[1]), hasta: n(m[2]) }
  if (n(t)) return { desde: n(t), hasta: n(t) }
  return null
}

export function quienSeLleva(premios, orden) {
  return premios.map((p) => {
    const r = puestosDelPremio(p.puesto)
    if (!r) return { ...p, jugadores: null }
    if (r.todos) return { ...p, jugadores: [...orden], todos: true }
    return { ...p, jugadores: orden.slice(r.desde - 1, r.hasta) }
  })
}
