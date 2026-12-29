// Los álbumes de una tienda (1745), sin pantalla: lo que comparten la web y las apps.
import { rejillaDe } from './mi-coleccion/album-forma.js'

// En el plan Gratis, uno (PINGU, 1745). La puerta está aquí y en la app, no en la base, como las demás de los planes:
// si el plan baja, los que ya tuviera siguen ahí y se enseñan; solo no puede crear otro.
export const ALBUMES_GRATIS = 1
export const MAX_PAGINAS = 120

export const NOMBRE_REJILLA = { '2x2': '4 cartas', '3x3': '9 cartas', '3x4': '12 cartas', '4x4': '16 cartas' }
export const ORDENES_ALBUM = [
  ['tocadas', 'Como las he tocado'],
  ['numero', 'Por número'],
  ['precio', 'De más cara a menos'],
  ['nombre', 'Por nombre'],
]

// Dónde está un hueco, contando desde 1, como se dice delante del álbum.
export function lugarDe(posicion, rejilla) {
  const r = rejillaDe(rejilla)
  const i = posicion % r.porPagina
  return { pagina: Math.floor(posicion / r.porPagina) + 1, fila: Math.floor(i / r.columnas) + 1, columna: (i % r.columnas) + 1, i, ...r }
}
export function textoDeLugar(posicion, rejilla) {
  const l = lugarDe(posicion, rejilla)
  return `Página ${l.pagina} · fila ${l.fila}, hueco ${l.columna}`
}

// ¿Ocupa su hueco? Con una copia o con alguna reservada (la carta sigue ahí). Es la regla de `tienda_linea_ocupa`.
export const ocupa = (h) => Boolean(h) && (Number(h.unidades) > 0 || Number(h.reservadas) > 0)

export function paginasDe(album) {
  const { porPagina } = rejillaDe(album?.rejilla)
  const ultima = Math.max(-1, ...(album?.huecos || []).map((h) => h.posicion))
  return Math.max(1, Number(album?.paginas) || 1, Math.floor(ultima / porPagina) + 1)
}

export function cuentaDe(album) {
  const vivas = (album?.huecos || []).filter(ocupa)
  return {
    cartas: vivas.length,
    valor: vivas.reduce((s, h) => s + (Number(h.precio) || 0) * (Number(h.unidades) || 0), 0),
    vendidas: (album?.huecos || []).length - vivas.length,
    huecos: paginasDe(album) * rejillaDe(album?.rejilla).porPagina - vivas.length,
  }
}

const numeroDe = (f) => { const n = parseInt(String(f.numero || '').replace(/^\D+/, ''), 10); return Number.isFinite(n) ? n : 1e9 }
export function ordenarPara(filas, orden) {
  const l = [...filas]
  if (orden === 'precio') return l.sort((a, b) => (Number(b.precio) || 0) - (Number(a.precio) || 0) || String(a.nombre).localeCompare(String(b.nombre), 'es'))
  if (orden === 'nombre') return l.sort((a, b) => String(a.nombre || '').localeCompare(String(b.nombre || ''), 'es') || numeroDe(a) - numeroDe(b))
  if (orden === 'numero') return l.sort((a, b) => String(a.set_id || '').localeCompare(String(b.set_id || ''), 'es', { numeric: true }) || numeroDe(a) - numeroDe(b) || String(a.numero || '').localeCompare(String(b.numero || '')))
  return l
}

// La dirección de un álbum: la del escaparate con el suyo abierto. Con `qr`, la visita se cuenta como de QR (1073).
export function enlaceDeAlbum(usuario, id, { qr = false } = {}) {
  return `https://pokedoc.es/tiendas/${encodeURIComponent(usuario || '')}?album=${encodeURIComponent(id)}${qr ? '&utm_source=qr' : ''}`
}

export const cartasTexto = (n) => `${Number(n || 0).toLocaleString('es-ES')} ${Number(n) === 1 ? 'carta' : 'cartas'}`

// Lo que dice el hueco de una vendida: «hoy, 64 €», «ayer, 12 €», «el 3 de enero».
export function textoDeVendida(v, euros, ahora = new Date()) {
  if (!v?.el) return 'Ya no te quedan'
  const d = new Date(v.el)
  const dia = (x) => x.toLocaleDateString('sv')
  const ayer = new Date(ahora)
  ayer.setDate(ayer.getDate() - 1)
  const cuando = dia(d) === dia(ahora) ? 'hoy' : dia(d) === dia(ayer) ? 'ayer' : `el ${d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}`
  return v.precio != null ? `${cuando}, ${euros(Number(v.precio))}` : cuando
}

// Una página leída con la cámara contra el stock: qué línea va en cada hueco. `leidas`: [{ i, card_id, market, idioma,
// variante }]; `lineas`: las del stock de esas cartas. Entre varias de la misma carta gana la del idioma y la versión que
// se ha visto. Dos iguales en la hoja y una línea con dos copias: van en un hueco, así que la segunda no falta.
export function casarHoja(leidas, lineas) {
  const usadas = new Map()
  const puestas = []
  const faltan = []
  const nota = (l, h) => (l.idioma === h.idioma ? 2 : 0) + ((l.variante || 'normal') === (h.variante || 'normal') ? 1 : 0)
  for (const h of leidas) {
    const suyas = lineas.filter((l) => l.card_id === h.card_id && (l.market || 'WEST') === (h.market || 'WEST') && l.unidades > 0).sort((a, b) => nota(b, h) - nota(a, h))
    const libre = suyas.find((l) => !usadas.has(l.id))
    if (libre) {
      usadas.set(libre.id, 1)
      puestas.push({ i: h.i, id: libre.id })
      continue
    }
    const otra = suyas.find((l) => usadas.get(l.id) < l.unidades)
    if (otra) usadas.set(otra.id, usadas.get(otra.id) + 1)
    else faltan.push(h)
  }
  return { puestas, faltan }
}
