import { rejillaDe } from './album-forma.js'
import { tapado } from './encaje.js'

// Un álbum no pasa de aquí (lo comparte albumes.js).
export const MAX_CARTAS = 1080

const esHueco = (c) => !c?.id
export const esDeSet = (a) => a?.tipo === 'set' && Boolean(a.set_id)
const bolsillos = (a) => (Array.isArray(a?.cartas) ? a.cartas : [])

export function sitioLibre(album) {
  const cartas = bolsillos(album)
  const forma = rejillaDe(album?.rejilla)
  // Un bolsillo con una imagen encima (1762) está ocupado: ahí la carta la taparía sin pedirlo.
  let i = 0
  while (!esHueco(cartas[i]) || tapado(album?.fondos, i, forma)) i++
  return i
}

export function capacidadDe(album) {
  const n = Number(album?.paginas) || 0
  return n > 0 ? Math.min(MAX_CARTAS, rejillaDe(album.rejilla).porPagina * n) : MAX_CARTAS
}

// El bolsillo donde está la carta (cualquier versión), o -1.
export function dondeEsta(album, cardId) {
  return bolsillos(album).findIndex((c) => c?.id === cardId)
}

// Página y hueco de un bolsillo, contando desde 1, como se dice.
export function lugarDe(album, i) {
  const { porPagina } = rejillaDe(album?.rejilla)
  return { pagina: Math.floor(i / porPagina) + 1, hueco: (i % porPagina) + 1 }
}

export function bolsilloDe(carta, variante = null) {
  const b = { id: carta.id }
  if (variante) b.v = variante
  if (carta.market && carta.market !== 'WEST') b.m = carta.market
  return b
}

// La lista nueva de bolsillos con la carta en el primer hueco libre.
export function conLaCarta(album, bolsillo) {
  const r = [...bolsillos(album)]
  const i = sitioLibre(album)
  while (r.length < i) r.push({})
  r[i] = bolsillo
  return r
}

export function resumenParaCarta(albumes, carta) {
  const conElla = []
  const opciones = []
  let suSet = null
  for (const a of albumes || []) {
    const i = dondeEsta(a, carta.id)
    if (esDeSet(a)) {
      const mismo = a.set_id === carta.set_id && (a.set_market || 'WEST') === (carta.market || 'WEST')
      if (i >= 0) conElla.push({ album: a, ...lugarDe(a, i) })
      if (mismo || i >= 0) suSet = suSet || { album: a, dentro: i >= 0, ...(i >= 0 ? lugarDe(a, i) : {}) }
      continue
    }
    if (i >= 0) {
      const l = lugarDe(a, i)
      conElla.push({ album: a, ...l })
      opciones.push({ album: a, estado: 'ya', ...l })
      continue
    }
    const sitio = sitioLibre(a)
    if (sitio >= capacidadDe(a)) opciones.push({ album: a, estado: 'lleno' })
    else opciones.push({ album: a, estado: 'va', ...lugarDe(a, sitio) })
  }
  return { conElla, opciones, suSet }
}

export function enlaceAAlbum(id, pagina = null, hueco = null) {
  const p = new URLSearchParams({ ver: 'carpetas', album: id })
  if (pagina) p.set('pag', String(pagina))
  if (pagina && hueco) p.set('hueco', String(hueco))
  return `/mi-coleccion?${p}`
}

// Lo que dice cada opción, debajo del nombre.
export function textoDeOpcion(o) {
  if (o.estado === 'ya') return `Ya está · pág. ${o.pagina}`
  if (o.estado === 'lleno') return 'Lleno: no le cabe otra'
  return `Va en la pág. ${o.pagina}, hueco ${o.hueco}`
}
