import { rarezaCrudaDeCarta } from '../rarezas-nombres.js'
import { casaDe, leerGradeo, OTRA } from './gradeo.js'
import { nombreDeSet } from '../catalogo-series.js'

export const ORDENES_COLECCION = [
  { id: 'valor', nombre: 'Precio', icono: 'coins' },
  { id: 'recientes', nombre: 'Añadidas hace poco', icono: 'clock' },
  { id: 'coleccion', nombre: 'Expansión', icono: 'layers' },
  { id: 'salida', nombre: 'Fecha de salida', icono: 'calendar' },
  { id: 'nombre', nombre: 'Nombre', icono: 'alignLeft' },
  { id: 'ilustrador', nombre: 'Ilustrador', icono: 'palette' },
  { id: 'dex', nombre: 'Número de Pokédex', icono: 'hash' },
  { id: 'cantidad', nombre: 'Cuántas tienes', icono: 'cards' },
  { id: 'energia', nombre: 'Tipo de energía', icono: 'droplet' },
  { id: 'rareza', nombre: 'Rareza', icono: 'gem' },
]

const SENTIDO_NATURAL = {
  valor: 'desc', recientes: 'desc', cantidad: 'desc', rareza: 'desc', salida: 'desc',
  coleccion: 'asc', nombre: 'asc', ilustrador: 'asc', dex: 'asc', energia: 'asc',
}

export function sentidoNatural(orden) {
  return SENTIDO_NATURAL[orden] || 'asc'
}

function claveDe(orden, linea, ayudas) {
  const { carta, nombre, valor, rango } = ayudas
  const c = carta(linea)
  switch (orden) {
    case 'valor': return valor(linea) || null
    case 'recientes': return Date.parse(linea.created_at) || null
    case 'cantidad': return Number(linea.cantidad) || 0
    case 'nombre': return nombre(c) || null
    case 'ilustrador': return c?.illustrator || null
    case 'dex': return Array.isArray(c?.dex_ids) && c.dex_ids.length ? Math.min(...c.dex_ids) : null
    case 'energia': return Array.isArray(c?.types) && c.types.length ? c.types[0] : null
    case 'rareza': return rango(rarezaCrudaDeCarta(c))
    case 'salida': return c?.tcg_sets?.release_date || null
    case 'coleccion': return nombreDeSet(c?.tcg_sets) || c?.set_id || null
    default: return null
  }
}

function comparaClaves(a, b) {
  if (typeof a === 'number' && typeof b === 'number') return a - b
  return String(a).localeCompare(String(b), 'es', { numeric: true })
}

function desempate(a, b, ayudas) {
  const ca = ayudas.carta(a)
  const cb = ayudas.carta(b)
  return String(ca?.set_id || '').localeCompare(String(cb?.set_id || '')) ||
    ayudas.porNumero(ca || {}, cb || {}) ||
    String(a.id).localeCompare(String(b.id))
}

export function ordenarLineas(lineas, orden, sentido, ayudas) {
  const vuelta = sentido === 'desc' ? -1 : 1
  const con = lineas.map((l) => ({ l, k: claveDe(orden, l, ayudas) }))
  const sabidas = con.filter((x) => x.k !== null && x.k !== undefined)
  const sinSaber = con.filter((x) => x.k === null || x.k === undefined)
  sabidas.sort((x, y) => vuelta * (comparaClaves(x.k, y.k) || desempate(x.l, y.l, ayudas)))
  sinSaber.sort((x, y) => desempate(x.l, y.l, ayudas))
  return [...sabidas, ...sinSaber].map((x) => x.l)
}

export const GRUPOS_FILTRO = [
  { id: 'tipo', nombre: 'Tipo de carta', de: (l, c, a) => (c?.category ? [a.categoriaEs(c.category)] : []) },
  { id: 'energia', nombre: 'Tipo de energía', de: (l, c, a) => (Array.isArray(c?.types) ? c.types.map(a.tipoEs) : []) },
  { id: 'entrenador', nombre: 'Tipo de entrenador', de: (l, c, a) => (c?.trainer_type ? [a.entrenadorEs(c.trainer_type)] : []) },
  { id: 'rareza', nombre: 'Rareza', de: (l, c, a) => (rarezaCrudaDeCarta(c) ? [a.rarezaEs(rarezaCrudaDeCarta(c))] : []) },
  { id: 'variante', nombre: 'Versión', de: (l, c, a) => [a.varianteDe(l.variante).nombre] },
  { id: 'estado', nombre: 'Estado', de: (l, c, a) => [a.estadoDe(l.estado).nombre] },
  { id: 'notas', nombre: 'Notas', de: (l) => [String(l.notas || '').trim() ? 'Con nota' : 'Sin nota'] },
  { id: 'ilustrador', nombre: 'Ilustrador', de: (l, c) => (c?.illustrator ? [String(c.illustrator).trim()] : []) },
  {
    id: 'gradeo',
    nombre: 'Gradeo',
    de: (l) => {
      if (!String(l.gradeo || '').trim()) return ['Sin gradear']
      const { casa } = leerGradeo(l.gradeo)
      return [casa === OTRA || !casa ? 'Otra casa' : casaDe(casa).nombre]
    },
  },
]

export function pasaLosFiltros(linea, carta, filtros, ayudas) {
  for (const g of GRUPOS_FILTRO) {
    const puestos = filtros[g.id]
    if (!puestos || !puestos.size) continue
    const suyos = g.de(linea, carta, ayudas)
    if (!suyos.some((v) => puestos.has(v))) return false
  }
  return true
}

export function filtrosVacios() {
  return Object.fromEntries(GRUPOS_FILTRO.map((g) => [g.id, new Set()]))
}

export const FILTROS_CATALOGO = [
  { id: 'category', nombre: 'Tipo de carta', columna: 'category', mapa: 'CATEGORIAS_ES' },
  { id: 'types', nombre: 'Tipo de energía', columna: 'types', mapa: 'TIPOS_ES', array: true },
  { id: 'trainer_type', nombre: 'Tipo de entrenador', columna: 'trainer_type', mapa: 'ENTRENADORES_ES' },
  { id: 'rarity', nombre: 'Rareza', columna: 'rarity', prefiere: 'rarity_en', mapa: 'RAREZAS_ES', mapaJp: 'RAREZAS_JP' },
]

export function filtrosCatalogoVacios() {
  return Object.fromEntries(FILTROS_CATALOGO.map((g) => [g.id, new Set()]))
}

export function cuantosFiltrosCatalogo(puestos) {
  return FILTROS_CATALOGO.reduce((n, g) => n + (puestos[g.id]?.size || 0), 0)
}

export const ORDENES_CATALOGO = [
  { id: 'nombre', nombre: 'Nombre', icono: 'alignLeft' },
  { id: 'salida', nombre: 'Fecha de salida', icono: 'calendar' },
  { id: 'coleccion', nombre: 'Expansión y número', icono: 'layers' },
  { id: 'ilustrador', nombre: 'Ilustrador', icono: 'palette' },
  { id: 'dex', nombre: 'Número de Pokédex', icono: 'hash' },
  { id: 'rareza', nombre: 'Rareza', icono: 'gem' },
]

export function ordenarCartas(cartas, orden, sentido, ayudas) {
  const envueltas = cartas.map((c) => ({ id: c.id, card_id: c.id, carta: c }))
  const puente = { ...ayudas, carta: (l) => l.carta }
  return ordenarLineas(envueltas, orden, sentido, puente).map((l) => l.carta)
}

export const MAPA_DE_GRUPO = { category: 'categoriaEs', types: 'tipoEs', trainer_type: 'entrenadorEs', rarity: 'rarezaEs' }

export function crudosDeGrupo(carta, g) {
  if (g.array) return Array.isArray(carta?.[g.columna]) ? carta[g.columna] : []
  const preferido = g.prefiere ? carta?.[g.prefiere] : null
  return [preferido || carta?.[g.columna]]
}

export function valoresDeCartas(cartas, ayudas) {
  return FILTROS_CATALOGO.map((g) => {
    const traducir = ayudas[MAPA_DE_GRUPO[g.id]] || ((v) => v)
    const porRotulo = new Map()
    for (const c of cartas) {
      const crudos = crudosDeGrupo(c, g)
      for (const v of crudos) {
        if (!v) continue
        const rotulo = traducir(v)
        if (!porRotulo.has(rotulo)) porRotulo.set(rotulo, new Set())
        porRotulo.get(rotulo).add(v)
      }
    }
    return {
      ...g,
      valores: [...porRotulo]
        .map(([rotulo, crudos]) => ({ rotulo, crudos: [...crudos] }))
        .sort((a, b) => a.rotulo.localeCompare(b.rotulo, 'es')),
    }
  }).filter((g) => g.valores.length > 1)
}

export function pasaFiltrosDeCarta(carta, puestos, ayudas = {}) {
  for (const g of FILTROS_CATALOGO) {
    const elegidos = puestos?.[g.id]
    if (elegidos && elegidos.size) {
      const traducir = ayudas[MAPA_DE_GRUPO[g.id]] || ((v) => v)
      const suyos = crudosDeGrupo(carta, g)
      if (!suyos.some((v) => v && elegidos.has(traducir(v)))) return false
    }
  }
  return true
}

export function pasaFiltrosCrudos(carta, puestos) {
  for (const g of FILTROS_CATALOGO) {
    const elegidos = puestos?.[g.id]
    if (!elegidos || !elegidos.size) continue
    const suyos = g.array ? (Array.isArray(carta?.[g.columna]) ? carta[g.columna] : []) : [carta?.[g.columna]]
    if (!suyos.some((v) => v && elegidos.has(v))) return false
  }
  return true
}
