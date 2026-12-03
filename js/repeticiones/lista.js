import { plano } from '../constructor/nucleo.js'
import { SIN_VER } from './posicion.js'
import { nombreDeCarta } from '../catalogo-series.js'
import { corregirNombreEs } from '../texto.js'

const nombresDe = (c) => [...new Set([c?.name_es, c?.name].filter(Boolean).flatMap((n) => [n, corregirNombreEs(n)]).map(plano))]

function buscadorDeEntradas(porNombre, cartaDe) {
  return (nombre) => {
    for (const n of [plano(nombre), ...nombresDe(cartaDe(nombre))]) if (porNombre.get(n)?.length) return porNombre.get(n)
    return []
  }
}

export function mazoConLista(lista, vistas, cartaDe = () => null) {
  const entradas = lista.map((e) => ({ carta: e.carta, n: e.n }))
  const porNombre = new Map()
  for (const e of entradas) for (const n of nombresDe(e.carta)) porNombre.set(n, [...(porNombre.get(n) || []), e])
  const entradasDe = buscadorDeEntradas(porNombre, cartaDe)
  const copiasDe = (es) => es.reduce((k, e) => k + e.n, 0)
  const fuera = []
  const usadas = new Map()
  for (const v of vistas || []) {
    const es = entradasDe(v.nombre)
    const ya = es.length ? usadas.get(es[0]) || 0 : 0
    if (es.length && copiasDe(es) >= ya + v.copias) {
      usadas.set(es[0], ya + v.copias)
      continue
    }
    const faltan = ya + v.copias - copiasDe(es)
    fuera.push({ nombre: v.nombre, copias: faltan })
    if (es.length) {
      es[0].n += faltan
      usadas.set(es[0], ya + v.copias)
    } else {
      const carta = cartaDe(v.nombre) || { id: `suelta:${plano(v.nombre)}`, name: v.nombre, name_es: v.nombre, category: v.tipo === 'pokemon' ? 'Pokemon' : v.tipo === 'energia' ? 'Energy' : 'Trainer' }
      const nueva = { carta, n: faltan }
      entradas.push(nueva)
      porNombre.set(plano(v.nombre), [nueva])
    }
  }
  const total = entradas.reduce((k, e) => k + e.n, 0)
  if (total < 60) entradas.push({ carta: SIN_VER, n: 60 - total })
  return { entradas, idDe: (nombre) => entradasDe(nombre)[0]?.carta.id ?? null, fuera }
}

export function sinVerEnLaFoto(lista, s, jugador, cartaDe = () => null) {
  const p = s?.jugadores?.[jugador]
  const cuenta = new Map()
  const porNombre = new Map()
  for (const e of lista) {
    const fila = { carta: e.carta, nombre: nombreDeCarta(e.carta), n: e.n }
    cuenta.set(e.carta.id, fila)
    for (const n of nombresDe(e.carta)) porNombre.set(n, [...(porNombre.get(n) || []), fila])
  }
  const filasDe = buscadorDeEntradas(porNombre, cartaDe)
  if (!p) return { cartas: [...cuenta.values()], total: lista.reduce((k, e) => k + e.n, 0) }
  const vistas = [
    ...[p.activo, ...p.banca].filter(Boolean).flatMap((x) => [...x.cartas, ...x.energias, ...(x.herramienta ? [x.herramienta] : [])]),
    ...p.descarte,
    ...p.manoConocida.slice(0, p.mano),
    ...(s.estadio?.dueno === jugador ? [s.estadio.carta] : []),
  ]
  for (const nombre of vistas) {
    const fila = filasDe(nombre).find((f) => f.n > 0)
    if (fila) fila.n--
  }
  const cartas = [...cuenta.values()].filter((f) => f.n > 0).sort((a, b) => b.n - a.n || a.nombre.localeCompare(b.nombre, 'es'))
  return { cartas, total: cartas.reduce((k, f) => k + f.n, 0) }
}

export function premiosCogidos(eventos, jugador) {
  const cartas = []
  let ocultas = 0
  for (let i = 0; i < eventos.length; i++) {
    const e = eventos[i]
    if (e.tipo !== 'premio' || e.jugador !== jugador) continue
    let faltan = e.n
    for (let k = i + 1; k < eventos.length && faltan > 0 && eventos[k].tipo === 'llegaAMano' && eventos[k].jugador === jugador; k++) {
      const c = eventos[k].cartas || []
      if (c.length) cartas.push(...c)
      else ocultas++
      faltan--
    }
    ocultas += faltan
  }
  return { cartas, ocultas }
}

export const probabilidadDeRobar = (n, total) => (total > 0 ? n / total : 0)
