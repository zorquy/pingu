// ── Los productos hechos a mano, sin DOM ni base (tanda 1753) ──
//
// Leer una lista pegada, adivinar el tipo por el nombre, sacar el número de
// Cardmarket de lo que se pegue, casar fotos por el nombre del fichero y
// decidir qué se manda a guardar. Así se prueba en Node.
import { TIPOS, tipoDeProducto } from '../../js/productos.js'

export const TIPOS_DE_PRODUCTO = [...TIPOS.map(({ id, nombre }) => ({ id, nombre })), { id: 'otro', nombre: 'Otro' }]
let cuenta = 0
export const claveNueva = () => `n${++cuenta}`

const llano = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

// TCGGO los llama en inglés; a mano se pueden escribir en español.
const EN_ESPANOL = [
  ['etb', /entrenador elite/], ['bundle', /\bbundle\b|paquete de (6|seis) sobres/], ['caja', /(caja|display) de (\d+ )?sobres/], ['blister', /blister|\b(tri|bi)?pack\b.*sobres/],
  ['lata', /\blatas?\b/], ['mazo', /\b(mazos?|barajas?)\b/], ['coleccion', /coleccion|\bcaja\b|archivador|\bset de\b/], ['sobre', /\bsobres?\b/],
]
export function tipoPorNombre(nombre) {
  const n = llano(nombre)
  return EN_ESPANOL.find(([, r]) => r.test(n))?.[0] || tipoDeProducto(nombre)
}

// Los de siempre de una expansión, con el nombre que les da TCGGO: así salen
// igual que los demás y los encuentra el buscador («lata» busca «tin»).
export const LOS_DE_SIEMPRE = [
  ['Sobre', 'Booster'], ['Caja de sobres', 'Booster Box'], ['Caja de Entrenador Élite', 'Elite Trainer Box'], ['Bundle', 'Booster Bundle'], ['Blíster', '3-Pack Blister'], ['Lata', 'Tin'], ['Mazo', 'Deck'],
]

// «My First Battle: Charmander Deck» ya es el mazo: no se llama «… Deck Deck».
export const nombreDeSiempre = (set, cola) => (set.toLowerCase().endsWith(cola.toLowerCase()) ? set : `${set} ${cola}`)

export const numeroDe = (v) => {
  const s = String(v ?? '').replace(/[€\s]/g, '')
  if (!s) return null
  // «1.234,50» y «1,234.50»: el último separador es el de los decimales.
  const t = /,\d{1,2}$/.test(s) ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '')
  const n = Number(t)
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null
}

// El número del producto en Cardmarket: escrito tal cual, en una dirección con
// `idProduct=` o en la de su foto (…/52/ABC/271913/271913.jpg). La dirección
// normal de la página no lo lleva.
export function idDeCardmarket(v) {
  const s = String(v ?? '').trim()
  const m = /^#?(\d{3,9})$/.exec(s) || /idProduct=(\d{3,9})/i.exec(s) || /cardmarket\.com\/.*\/(\d{3,9})\/\1\.\w+/i.exec(s)
  return m ? Number(m[1]) : null
}
export function idDeTcgplayer(v) {
  const s = String(v ?? '').trim()
  const m = /^#?(\d{3,9})$/.exec(s) || /tcgplayer\.com\/product\/(\d{3,9})/i.exec(s)
  return m ? Number(m[1]) : null
}

const MESES = { ene: 1, jan: 1, feb: 2, mar: 3, abr: 4, apr: 4, may: 5, jun: 6, jul: 7, ago: 8, aug: 8, sep: 9, set: 9, oct: 10, nov: 11, dic: 12, dec: 12 }
export function fechaDe(v) {
  const s = llano(v).trim()
  const iso = (a, m, d) => (m >= 1 && m <= 12 && d >= 1 && d <= 31 ? `${a}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}` : null)
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s)
  if (m) return iso(m[1], +m[2], +m[3])
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(s)
  if (m) return iso(m[3], +m[2], +m[1])
  m = /^(\d{1,2})(?: de)? ([a-z]{3,})\.?(?: de|,)? (\d{4})$/.exec(s)
  if (m && MESES[m[2].slice(0, 3)]) return iso(m[3], MESES[m[2].slice(0, 3)], +m[1])
  m = /^([a-z]{3,})\.? (\d{1,2})(?:st|nd|rd|th)?,? (\d{4})$/.exec(s)
  if (m && MESES[m[1].slice(0, 3)]) return iso(m[3], MESES[m[1].slice(0, 3)], +m[2])
  return null
}

export const productoNuevo = (campos = {}) => ({
  k: claveNueva(), id: null, nuevo: true, origen: 'mano', name: '', tipo: 'otro', image: '', fecha: '', pvp: '', precio: '', cm: '', tp: '', dentro: [], tocado: false, borrar: false, ...campos,
})

export const productoDeFila = (f, dentro = [], extra = {}) => ({
  k: `p${f.id}`, id: f.id, nuevo: false, origen: f.origen || null, name: f.name, tipo: f.tipo || 'otro', image: f.image || '', fecha: String(f.release_date || '').slice(0, 10),
  pvp: f.pvp_eur ?? '', precio: f.cm_lowest ?? '', cm: Number(f.cardmarket_id) || '', tp: Number(f.tcgplayer_id) || '',
  dentro: dentro.map((d) => ({ tipo: d.contenido_tipo, id: Number(d.contenido_id), n: d.cantidad, nombre: d.nombre, image: d.image })), tocado: false, borrar: false, ...extra,
})

const TITULO = /^(name|nombre|product|producto|type|tipo|release( date)?|fecha|date|price|precio|pvp|msrp|image|imagen|foto)$/i
const FOTO = /^https:\/\/\S+\.(png|jpe?g|webp|avif)(\?\S*)?$/i
const TIPO_ESCRITO = new Map(TIPOS_DE_PRODUCTO.flatMap((t) => [[t.id, t.id], [llano(t.nombre), t.id]]))

// Una línea por producto: el nombre y, si vienen, la fecha, el PVP en euros, la
// foto y su Cardmarket, en el orden que sea.
export function leerProductos(texto) {
  const productos = [], raras = []
  for (const linea of String(texto || '').split(/\r?\n/)) {
    if (!linea.trim()) continue
    const celdas = (/\t/.test(linea) ? linea.split('\t') : /[|;]/.test(linea) ? linea.split(/[|;]/) : linea.split(/\s{2,}| · /)).map((x) => x.trim()).filter(Boolean)
    if (celdas.length > 1 && celdas.every((c) => TITULO.test(c))) continue
    const p = {}
    for (const c0 of celdas) {
      const c = c0.replace(/^[-•*]\s+/, '')
      const fecha = fechaDe(c)
      if (fecha) { p.fecha ||= fecha; continue }
      if (/^\d+([.,]\d+)*\s*€$|^€\s*\d+([.,]\d+)*$/.test(c)) { p.pvp ??= numeroDe(c); continue }
      if (/cardmarket\.com/i.test(c) && idDeCardmarket(c)) { p.cm ||= idDeCardmarket(c); continue }
      if (FOTO.test(c)) { p.image ||= c; continue }
      if (/^https?:/i.test(c) || /^[$£¥]?\s*[\d.,]+\s*[$£¥]?$/.test(c)) continue
      if (p.name && TIPO_ESCRITO.has(llano(c))) { p.tipo = TIPO_ESCRITO.get(llano(c)); continue }
      p.name ||= c
    }
    if (!p.name) { raras.push(linea.trim().slice(0, 90)); continue }
    productos.push({ ...p, tipo: p.tipo || tipoPorNombre(p.name) })
  }
  return { productos, raras }
}

const palabras = (s) => new Set(llano(s).replace(/\.[a-z0-9]{2,5}$/, '').split(/[^a-z0-9]+/).filter((x) => x.length > 1 || /\d/.test(x)))
export const mismoNombre = (a, b) => { const [x, y] = [palabras(a), palabras(b)]; return x.size > 0 && x.size === y.size && [...x].every((p) => y.has(p)) }

// De qué producto es cada foto, por el nombre del fichero. Con dos igual de
// parecidos no se elige a ciegas; con una foto y un hueco, es ese.
export function casarFotos(nombres, productos) {
  const sin = productos.filter((p) => !p.image)
  if (nombres.length === 1 && sin.length === 1) return [sin[0].k]
  const usados = new Set()
  return nombres.map((n) => {
    const f = palabras(n)
    const notas = productos.map((p) => { const q = palabras(p.name); const c = [...q].filter((x) => f.has(x)).length; return { k: p.k, nota: q.size ? c / Math.max(q.size, Math.min(f.size, q.size + 3)) : 0 } }).filter((x) => x.nota >= 0.6).sort((a, b) => b.nota - a.nota)
    if (!notas.length || notas[1]?.nota === notas[0].nota || usados.has(notas[0].k)) return null
    usados.add(notas[0].k)
    return notas[0].k
  })
}

const CAMPOS = { name: ['name', (v) => String(v).trim()], tipo: ['tipo', (v) => v], image: ['image', (v) => v || null], fecha: ['release_date', (v) => v || null], pvp: ['pvp_eur', numeroDe], precio: ['cm_lowest', numeroDe], cm: ['cardmarket_id', (v) => Number(v) || null], tp: ['tcgplayer_id', (v) => Number(v) || null] }

export function problemas(lista) {
  const vivos = lista.filter((p) => !p.borrar)
  const L = []
  const sin = vivos.filter((p) => !String(p.name).trim())
  if (sin.length) L.push({ texto: sin.length === 1 ? 'hay un producto sin nombre' : `hay ${sin.length} productos sin nombre`, cuales: sin.map((p) => p.k) })
  return L
}
export const repetidos = (lista) => lista.filter((p) => p.nuevo && !p.borrar && lista.some((o) => o !== p && !o.borrar && mismoNombre(o.name, p.name))).map((p) => p.k)

// Solo lo que ha cambiado: lo demás lo sigue llevando TCGGO.
export function planDeGuardar(lista, antes) {
  const datos = [], claves = []
  for (const p of lista) {
    const era = antes.get(p.k)
    if (p.borrar) { datos.push({ id: p.id, borrar: true, ...(p.pasaA ? { pasa_a: p.pasaA.id } : {}) }); claves.push(p.k); continue }
    if (p.devolver) { datos.push({ id: p.id, devolver: true }); claves.push(p.k); continue }
    const campos = {}
    for (const [de, [a, f]] of Object.entries(CAMPOS)) {
      if (de === 'precio' && p.origen !== 'mano') continue
      const v = f(p[de])
      if (p.nuevo ? v != null && v !== '' : v !== f(era[de])) campos[a] = v
    }
    const x = { ...(p.nuevo ? { nueva: true } : { id: p.id }), campos }
    if (p.tocado) x.contenido = p.dentro.map((d) => ({ tipo: d.tipo, id: d.id, cantidad: d.n }))
    if (p.moverA) x.mover_a = p.moverA.id
    if (p.nuevo || Object.keys(campos).length || x.contenido || x.mover_a) { datos.push(x); claves.push(p.k) }
  }
  return { datos, claves }
}
