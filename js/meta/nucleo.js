import { letraDeEnergia, esEnergiaBasica, PROMOS_SIN_GUION } from '../constructor/nucleo.js'

export const SECCIONES = [
  { campo: 'pokemon', titulo: 'Pokémon', live: 'Pokémon' },
  { campo: 'trainer', titulo: 'Entrenadores', live: 'Trainer' },
  { campo: 'energy', titulo: 'Energías', live: 'Energy' },
]

export const PERIODOS = [7, 14, 30, 90]
export const PERIODO_POR_DEFECTO = 14

// De dónde sale cada torneo (tanda 366). `null` es «todas».
export const FUENTES = [
  { id: null, nombre: 'Todos' },
  { id: 'oficial', nombre: 'Oficiales' },
  { id: 'online', nombre: 'Online' },
  { id: 'pokedoc', nombre: 'PokeDoc' },
]
export function fuenteDe(valor) {
  return FUENTES.some((f) => f.id === valor) ? valor : null
}
export const NOMBRE_DE_FUENTE = { oficial: 'Oficial', online: 'Online', pokedoc: 'PokeDoc' }

export function periodoDe(valor) {
  const n = Number(valor)
  return PERIODOS.includes(n) ? n : PERIODO_POR_DEFECTO
}

export const MIN_MAZOS_CON_MUESTRA = 30

// Limitless mete aquí lo que no sabe clasificar.
export const ARQUETIPO_OTROS = 'other'

export function urlDeIcono(icono, cdn) {
  const s = String(icono || '').toLowerCase()
  return /^[a-z0-9-]+$/.test(s) ? `${cdn}/${s}.png` : null
}

export function especieBaseDeIcono(icono) {
  const s = String(icono || '').toLowerCase()
  const base = s.replace(/-(mega|mega-x|mega-y)$/, '')
  return base !== s ? base : null
}

// ── Números que se leen ──
const fmt1 = new Intl.NumberFormat('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1, useGrouping: 'always' })
const fmt2 = new Intl.NumberFormat('es-ES', { minimumFractionDigits: 0, maximumFractionDigits: 2, useGrouping: 'always' })
const fmt0 = new Intl.NumberFormat('es-ES', { useGrouping: 'always' })

export function porcentaje(valor) {
  const n = Number(valor)
  return Number.isFinite(n) ? `${fmt1.format(n)} %` : '—'
}

export function copiasMedias(valor) {
  const n = Number(valor)
  return Number.isFinite(n) ? `×${fmt2.format(Math.round(n * 10) / 10)}` : ''
}

export function entero(valor) {
  const n = Number(valor)
  return Number.isFinite(n) ? fmt0.format(n) : '0'
}

export function tendencia(cuota, anterior) {
  const a = Number(cuota)
  const b = anterior === null || anterior === undefined ? NaN : Number(anterior)
  if (!Number.isFinite(a)) return null
  if (!Number.isFinite(b)) return { tipo: 'nuevo', diferencia: null }
  const d = Math.round((a - b) * 10) / 10
  if (Math.abs(d) < 0.5) return { tipo: 'igual', diferencia: d }
  return { tipo: d > 0 ? 'sube' : 'baja', diferencia: d }
}

export function textoTendencia(t) {
  if (!t) return ''
  if (t.tipo === 'nuevo') return 'Nuevo'
  if (t.tipo === 'igual') return '='
  return `${t.diferencia > 0 ? '+' : '−'}${fmt1.format(Math.abs(t.diferencia))}`
}

export function puestoOrdinal(puesto) {
  const n = Number(puesto)
  return Number.isFinite(n) && n > 0 ? `${n}.º` : '—'
}

export function resultado(v, d, e) {
  return `${v || 0}-${d || 0}-${e || 0}`
}

// ── La lista ──
export function totalDeLista(lista) {
  return SECCIONES.reduce((s, { campo }) => s + (lista?.[campo] || []).reduce((t, l) => t + (Number(l.count) || 0), 0), 0)
}

export function comoDecklist(lista) {
  const fuera = { total: totalDeLista(lista) }
  for (const { campo } of SECCIONES) {
    fuera[campo] = (lista?.[campo] || [])
      .filter((l) => Number(l.count) > 0 && l.name)
      .map((l) => ({ quantity: Number(l.count), name: String(l.name), set: String(l.set || ''), number: String(l.number || '') }))
  }
  return fuera
}

const PROMO_LIVE = Object.fromEntries(Object.entries(PROMOS_SIN_GUION).map(([live, limitless]) => [limitless, live]))

export function lineaTcgLive(l) {
  const n = Number(l.count) || 0
  const set = String(l.set || '').toUpperCase()
  const numero = String(l.number || '')
  if (esEnergiaBasica({ name: l.name, set_id: set.toLowerCase() })) {
    const letra = letraDeEnergia(l.name)
    if (letra) return `${n} Basic {${letra}} Energy ${set} ${numero}`.trim()
  }
  return `${n} ${l.name} ${PROMO_LIVE[set] || set} ${numero}`.replace(/\s+/g, ' ').trim()
}

export function textoTcgLive(lista) {
  const bloques = []
  for (const { campo, live } of SECCIONES) {
    const lineas = (lista?.[campo] || []).filter((l) => Number(l.count) > 0 && l.name)
    if (!lineas.length) continue
    const suma = lineas.reduce((s, l) => s + Number(l.count), 0)
    bloques.push(`${live}: ${suma}\n${lineas.map(lineaTcgLive).join('\n')}`)
  }
  return `${bloques.join('\n\n')}\n\nTotal Cards: ${totalDeLista(lista)}`
}

const BASE62 = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'

export function codigoLimitless(lista) {
  let s = '1'
  for (const { campo } of SECCIONES) {
    for (const l of lista?.[campo] || []) {
      const n = Number(l.count)
      const set = String(l.set || '').toUpperCase()
      const numero = String(l.number || '').replace(/^0+(?=\d)/, '')
      if (!(n >= 1 && n <= 61) || !/^[A-Z0-9-]{1,9}$/.test(set) || !/^[A-Za-z0-9]{1,9}$/.test(numero)) continue
      s += `0${BASE62[n]}${set.length}${numero.length}${set}${numero}`
    }
  }
  return s
}

export function enlaceConstructor(lista, nombre = '', { laboratorio = false } = {}) {
  const p = new URLSearchParams({ i: codigoLimitless(lista) })
  if (nombre) p.set('nombre', String(nombre).slice(0, 80))
  // `lab`: abre el laboratorio de pruebas nada más cargar (tanda 384).
  if (laboratorio) p.set('lab', '1')
  return `/constructor?${p.toString()}`
}

export function enlaceLimitless(torneoId, jugador) {
  if (!torneoId || !jugador) return null
  return `https://play.limitlesstcg.com/tournament/${encodeURIComponent(torneoId)}/player/${encodeURIComponent(jugador)}/decklist`
}

export const CORTE_DE_NUCLEO = 50

export function partirListaMedia(filas) {
  const fuera = {}
  for (const { campo } of SECCIONES) fuera[campo] = { nucleo: [], opciones: [] }
  for (const f of filas || []) {
    const sitio = fuera[f.seccion]
    if (!sitio) continue
    ;(Number(f.porcentaje) >= CORTE_DE_NUCLEO ? sitio.nucleo : sitio.opciones).push(f)
  }
  return fuera
}

export function cartasDelNucleo(filas) {
  return (filas || [])
    .filter((f) => Number(f.porcentaje) >= CORTE_DE_NUCLEO)
    .reduce((s, f) => s + Math.round(Number(f.media) || 0), 0)
}
