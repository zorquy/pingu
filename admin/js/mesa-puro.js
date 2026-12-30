// ── La mesa de cartas, sin pantalla (tanda 1748) ──
//
// Las cartas de una colección tal como se tocan en la mesa, y lo que hay que
// mandar a la base para que quede así. Puro, para probarlo en Node.
//
// UNA REGLA manda sobre todo: lo que la mesa enseña es lo que la web ofrece.
// Las versiones de una carta salen de `variantesDeCarta` —la misma función que
// las pinta en la ficha y en la colección— y al guardar se compara con ella:
// si con lo que ya hay apuntado la web enseñaría otra cosa (cambiar la rareza
// a «Rara Doble» convierte la Normal en Holo), las versiones van también.
import { variantesDeCarta, varianteDeEtiqueta, nombreDeVariante, varianteDeCarta } from '../../js/mi-coleccion/variantes.js'
import { idDeNueva, numeroComparable } from './lista-set-puro.js'

export const VERSIONES = [
  ['normal', 'Normal', 'Normal'], ['holo', 'Holo', 'Holo'], ['reverse', 'Reverse', 'Reverse Holo'],
  ['primera', '1.ª ed.', '1st Edition'], ['unlimited', 'Unlimited', 'Unlimited'], ['shadowless', 'Shadowless', 'Shadowless'],
]
const ETIQUETA = Object.fromEntries(VERSIONES.map(([id, , e]) => [id, e]))
const CORTO = Object.fromEntries(VERSIONES.map(([id, c]) => [id, c]))
export const TIPOS = ['Grass', 'Fire', 'Water', 'Lightning', 'Psychic', 'Fighting', 'Darkness', 'Metal', 'Fairy', 'Dragon', 'Colorless']
export const CLASES_DE_ENTRENADOR = ['Item', 'Supporter', 'Stadium', 'Tool']
const JAPONES = /[ぁ-ヿ㐀-鿿]/

export const clave = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/♀/g, 'f').replace(/♂/g, 'm').toLowerCase().replace(/δ/g, 'delta').replace(/[^\p{L}\p{N}]+/gu, '')
const iguales = (a, b) => a.length === b.length && a.every((x) => b.includes(x))
let cuenta = 0
export const claveNueva = () => `c${++cuenta}`

export const porNumero = (a, b) => {
  const [x, y] = [parseInt(a.n, 10), parseInt(b.n, 10)]
  if (Number.isFinite(x) && Number.isFinite(y) && x !== y) return x - y
  return String(a.n).localeCompare(String(b.n), 'es', { numeric: true })
}

// ── Las versiones ──

export const nombreDe = (id, carta = null) => CORTO[id] || carta?.etq?.[id]?.etiqueta || nombreDeVariante(id)

// Lo que la web ofrece de una fila del catálogo, con su fecha.
const ofrece = (fila, versiones, fecha) => variantesDeCarta({ ...fila, versiones, tcg_sets: { release_date: fecha } }).map((v) => v.nuestro)

// ── De la base a la mesa ──

export function cartaDeFila(fila, versiones, fecha, copias = [], apuntada = false) {
  const v = ofrece(fila, versiones, fecha)
  const etq = {}
  for (const f of versiones) {
    const id = varianteDeEtiqueta(f.etiqueta)
    if (!ETIQUETA[id] && f.etiqueta) etq[id] = { etiqueta: String(f.etiqueta).trim(), clase: f.clase || null }
  }
  // Una copia «normal» de una carta que no sale en Normal cuenta en la que la
  // web enseña (`versionPosible`): es la misma regla, para no preguntar por
  // una versión que nadie ve.
  const defecto = varianteDeCarta({ ...fila, versiones, tcg_sets: { release_date: fecha } })
  const crudas = copias.map((c) => ({ de: c.variante, en: v.includes(c.variante) ? c.variante : defecto, personas: Number(c.personas) || 0 }))
  return {
    k: claveNueva(), id: fila.id, nueva: false, borrar: false, apuntada, n: String(fila.local_id ?? ''), name: fila.name || '', en: fila.name_en || '', es: fila.name_es || '',
    cat: fila.category || null, clase: fila.trainer_type || null, energia: fila.energy_type || null, tipos: [...(fila.types || [])],
    rareza: fila.rarity_en || fila.rarity || '', dex: [...(fila.dex_ids || [])], img: null, v, etq, crudas, mov: {}, solo: false, fila, versiones,
  }
}

// ── De lo leído a la mesa ──

export function cartaDeLeida(l, mercado) {
  const jp = mercado === 'JP'
  const a = l.name || '', b = l.name_en || ''
  // En el catálogo japonés `name` es el nombre japonés; de Bulbapedia viene el
  // inglés. El japonés que falte lo pone el catálogo, si lo conoce.
  const [name, en] = !jp ? [a, b || a] : b ? (JAPONES.test(b) ? [b, a] : [a, b]) : JAPONES.test(a) ? [a, ''] : [a, a]
  return {
    k: claveNueva(), id: null, nueva: true, borrar: false, apuntada: false, n: String(l.n || ''), name, en, es: '',
    cat: l.category || (l.types?.length ? 'Pokemon' : null), clase: l.trainer_type || null, energia: l.energy_type || null, tipos: [...(l.types || [])],
    rareza: l.rarity || '', dex: [], img: l.foto || null, v: ['normal'], etq: {}, crudas: [], mov: {}, solo: false,
  }
}

export const siguienteNumero = (cartas) => {
  const con = cartas.map((c) => /^([a-z]*)(\d+)$/i.exec(c.n)).filter(Boolean)
  const mayor = con.reduce((m, x) => (!m || Number(x[2]) > Number(m[2]) ? x : m), null)
  return mayor ? `${mayor[1]}${String(Number(mayor[2]) + 1).padStart(mayor[2].length, '0')}` : '001'
}

// Pegar una lista encima de lo que hay: por número (o por nombre, si la lista
// no trae números). De una que ya está solo se rellena lo VACÍO.
export function juntar(cartas, leidas, mercado, sinNumero = false) {
  const fuera = cartas.map((c) => ({ ...c }))
  const otras = []
  const usadas = new Set()
  let puestas = 0
  for (const l of leidas) {
    const nueva = cartaDeLeida(l, mercado)
    const suyo = [l.name, l.name_en].map(clave).filter(Boolean)
    const esElla = (c) => [c.name, c.en, c.es].map(clave).filter(Boolean).some((x) => suyo.includes(x))
    const c = sinNumero
      ? fuera.find((x) => !x.borrar && !usadas.has(x.k) && esElla(x))
      : fuera.find((x) => !x.borrar && numeroComparable(x.n) === numeroComparable(l.n))
    if (!c) {
      if (sinNumero && cartas.length) nueva.n = siguienteNumero(fuera)
      fuera.push(nueva); usadas.add(nueva.k); puestas++
      continue
    }
    usadas.add(c.k)
    if (!sinNumero && !esElla(c)) { otras.push(c.n); continue }
    if (!c.tipos.length && nueva.tipos.length) c.tipos = nueva.tipos
    for (const k of ['cat', 'clase', 'energia']) if (!c[k] && nueva[k]) c[k] = nueva[k]
    if (!c.rareza && nueva.rareza) c.rareza = nueva.rareza
    if (!c.en && nueva.en) c.en = nueva.en
  }
  return { cartas: fuera.sort(porNumero), nuevas: puestas, otras }
}

// ── Lo que el catálogo ya sabe ──

export const faltaTipo = (c) => !c.cat || (c.cat === 'Pokemon' && !c.tipos.length)
const nombreParaPreguntar = (c) => c.en || c.name
export const porPreguntar = (cartas, mercado) => [...new Set(cartas.filter((c) => !c.borrar && (faltaTipo(c) || (c.cat === 'Trainer' && !c.clase) || (c.nueva && (!c.dex.length || (mercado === 'JP' && !JAPONES.test(c.name)))))).map(nombreParaPreguntar).filter(Boolean))]

export function rellenar(c, sabe, mercado) {
  const s = sabe?.[nombreParaPreguntar(c)]
  const r = { ...c }
  if (s) {
    if (faltaTipo(r) && (!r.cat || r.cat === s.category) && s.category) {
      Object.assign(r, { cat: s.category, tipos: [...(s.types || [])], clase: s.trainer_type || null, energia: s.energy_type || null, solo: true })
    }
    if (r.cat === 'Trainer' && !r.clase && s.trainer_type) { r.clase = s.trainer_type; r.solo = true }
    if (r.cat === 'Pokemon' && !r.dex.length && s.dex_ids?.length) r.dex = [...s.dex_ids]
    if (r.nueva) {
      if (s.name_en && clave(s.name_en) === clave(r.en || r.name)) { if (r.name === r.en) r.name = s.name_en; r.en = s.name_en }
      if (mercado === 'JP' && s.name_ja && !JAPONES.test(r.name)) r.name = s.name_ja
    }
  }
  // La «T» de Bulbapedia es un Objeto; los demás llevan su propia letra.
  if (r.cat === 'Trainer' && !r.clase) r.clase = 'Item'
  return r
}

// ── Quitar una versión que alguien tiene ──

// A dónde van las copias guardadas como `x`: siguiendo lo elegido («Holo pasa
// a Normal», y luego «Normal pasa a Reverse»).
function destinoDe(c, x) {
  const vistas = new Set()
  while (x && !c.v.includes(x) && !vistas.has(x)) { vistas.add(x); x = c.mov[x] || null }
  return x && c.v.includes(x) ? x : null
}
export const personasEn = (c, id) => c.crudas.filter((x) => x.en === id).reduce((n, x) => n + x.personas, 0)
// Las versiones quitadas a las que les falta decir dónde van sus copias.
export const sinDestino = (c) => (c.borrar ? [] : [...new Set(c.crudas.filter((x) => !destinoDe(c, x.en)).map((x) => x.en))])

// ── Lo que se manda ──

const CAMPOS = [['local_id', 'n'], ['name', 'name'], ['name_en', 'en'], ['category', 'cat'], ['trainer_type', 'clase'], ['energy_type', 'energia']]
const nada = (x) => (x === '' || x === undefined ? null : x)

export function camposDe(c) {
  const f = c.fila || {}
  const fuera = {}
  for (const [col, k] of CAMPOS) {
    const antes = nada(f[col] ?? null), ahora = nada(typeof c[k] === 'string' ? c[k].trim() : c[k])
    if (antes !== ahora && !(c.nueva && ahora === null)) fuera[col] = ahora
  }
  // La web mira antes `rarity_en`: si la carta lo tiene, cambian los dos.
  if ((f.rarity_en || f.rarity || '') !== c.rareza) { fuera.rarity = c.rareza || null; if (f.rarity_en) fuera.rarity_en = c.rareza || null }
  for (const [col, k] of [['types', 'tipos'], ['dex_ids', 'dex']]) {
    if (!iguales((f[col] || []).map(String), c[k].map(String))) fuera[col] = c[k].length ? c[k] : null
  }
  if (c.img && c.img !== f.image_path) fuera.image_path = c.img
  return fuera
}

export const etiquetaDe = (c, id) => ({ etiqueta: ETIQUETA[id] || c.etq[id]?.etiqueta || nombreDe(id, c), ...(ETIQUETA[id] ? {} : { clase: c.etq[id]?.clase || 'adicional', ...(c.etq[id]?.salio_en ? { salio_en: c.etq[id].salio_en } : {}) }) })

export function loDeUnaCarta(c, setId, fecha) {
  if (c.borrar) return c.nueva ? null : { id: c.id, borrar: true }
  const campos = camposDe(c)
  const fila = { ...(c.fila || {}), ...campos, set_id: setId }
  const van = c.nueva || !iguales(ofrece(fila, c.versiones || [], fecha), c.v)
  if (!van && !Object.keys(campos).length) return null
  const mover = !van ? [] : c.crudas.map((x) => ({ de: x.de, a: destinoDe(c, x.en) })).filter((m) => m.a && m.a !== m.de && !c.v.includes(m.de))
  return {
    id: c.id || idDeNueva(setId, c.n), ...(c.nueva ? { nueva: true } : {}), ...(Object.keys(campos).length ? { campos } : {}),
    ...(van ? { versiones: c.v.map((id) => etiquetaDe(c, id)) } : {}), ...(mover.length ? { mover } : {}),
  }
}

// Por qué no se puede guardar aún, con las cartas a marcar.
export function problemas(cartas, set) {
  const vivas = cartas.filter((c) => !c.borrar)
  const p = []
  const cuales = (f) => new Set(vivas.filter(f).map((c) => c.k))
  if (set.nueva && !set.name.trim()) p.push({ texto: 'Falta el nombre de la colección', cartas: new Set() })
  if (set.nueva && !/^[a-z0-9][a-z0-9_-]*$/.test(set.id)) p.push({ texto: 'El identificador va en minúsculas y sin espacios', cartas: new Set() })
  const sinNombre = cuales((c) => !c.name.trim() || !c.n.trim())
  if (sinNombre.size) p.push({ texto: `${sinNombre.size === 1 ? 'Una carta no tiene' : `${sinNombre.size} cartas no tienen`} número o nombre`, cartas: sinNombre })
  const veces = new Map()
  for (const c of vivas) veces.set(numeroComparable(c.n), (veces.get(numeroComparable(c.n)) || 0) + 1)
  // Repetidas de antes no estorban: solo las que se han metido o renumerado.
  const dobles = cuales((c) => c.n.trim() && veces.get(numeroComparable(c.n)) > 1 && (c.nueva || c.n !== String(c.fila?.local_id ?? '')))
  if (dobles.size) p.push({ texto: `Hay números repetidos (${[...new Set(vivas.filter((c) => dobles.has(c.k)).map((c) => c.n))].slice(0, 4).join(', ')})`, cartas: dobles })
  const sinVersion = cuales((c) => !c.v.length)
  if (sinVersion.size) p.push({ texto: `${sinVersion.size === 1 ? 'Una carta se queda' : `${sinVersion.size} cartas se quedan`} sin ninguna versión`, cartas: sinVersion })
  const huerfanas = cuales((c) => c.v.length && sinDestino(c).length)
  if (huerfanas.size) p.push({ texto: 'Falta decir a dónde pasan las copias de quien ya la tiene', cartas: huerfanas })
  return p
}

export function planDeGuardar({ set, cartas }) {
  // Los borrados, primero: una nueva puede llevar el número de una que se va.
  const van = cartas.map((c) => loDeUnaCarta(c, set.id, set.fecha)).filter(Boolean).sort((a, b) => Number(Boolean(b.borrar)) - Number(Boolean(a.borrar)))
  const usados = new Set(cartas.filter((c) => !c.nueva && !c.borrar).map((c) => c.id))
  for (const x of van) if (x.nueva) { while (usados.has(x.id)) x.id += '-b'; usados.add(x.id) }
  const quedan = cartas.filter((c) => !c.borrar).length
  const campos = {}
  if (set.nueva) {
    campos.name = set.name.trim()
    if (set.en?.trim()) campos.name_en = set.en.trim()
    if (set.fecha) campos.release_date = set.fecha
    if (set.codigo?.trim()) campos.tcg_online_code = set.codigo.trim()
    if (set.era) campos.serie_id = set.era
  }
  // La cuenta sigue a las cartas mientras la lleve la mesa: en una colección
  // de una API, su número lo dice la API.
  if ((set.nueva || set.origen === 'mano') && quedan && quedan !== set.cuenta) { campos.card_count_total = quedan; campos.card_count_official = quedan }
  return { datos: { ...(set.nueva || Object.keys(campos).length ? { set: { crear: Boolean(set.nueva), campos } } : {}), cartas: van }, cuantas: van.length }
}

// ── Al cambiar de catálogo (1749) ──
//
// Las eras de los dos catálogos no comparten identificador («dp» y
// «diamond-pearl»), pero sí el nombre: por él se busca la pareja.
const claveDeEra = (t) => clave(String(t || '').replace(/\bseries\b/i, ''))
export const eraGemela = (nombre, eras) => (nombre && eras.find((e) => claveDeEra(e.nombre) === claveDeEra(nombre))?.id) || ''

// Los nombres, al estilo del catálogo nuevo: en el japonés manda el japonés, si
// se conoce; en el occidental, el occidental.
export const nombresParaPedir = (cartas) => [...new Set(cartas.filter((c) => !c.borrar && !JAPONES.test(c.name)).map(nombreParaPreguntar).filter(Boolean))]
export const enJapones = (c, sabe) => { const s = sabe?.[nombreParaPreguntar(c)]; return s?.name_ja && !JAPONES.test(c.name) ? { ...c, name: s.name_ja, en: c.en || c.name } : c }
export const enOccidental = (c) => (JAPONES.test(c.name) && c.en ? { ...c, name: c.en } : c)

// El identificador de una colección nueva: del nombre, sin repetir otra.
export function idDeColeccion(nombre, mercado, hay = new Set()) {
  const base = String(nombre || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40)
  if (!base) return ''
  const cola = mercado === 'JP' ? '_ja' : ''
  for (let i = 1; ; i++) { const id = `${base}${i > 1 ? `-${i}` : ''}${cola}`; if (!hay.has(id)) return id }
}

// ── Completar las que se hicieron a mano ──
//
// Las listas pegadas con el lector viejo dejaron nombres y tipos a medias:
//   · el icono del tipo leído como nombre («B», y el nombre de verdad en el
//     inglés; «I» y «Su» en el inglés de un Objeto y un Partidario);
//   · «Bulbasaur — Planta», el tipo pegado al nombre;
//   · y más de trescientas sin tipo.
const LETRA = { i: 'Item', su: 'Supporter', st: 'Stadium', tt: 'Tool', t: 'Item' }
const TIPO_PEGADO = { planta: 'Grass', fuego: 'Fire', agua: 'Water', rayo: 'Lightning', 'eléctrico': 'Lightning', 'psíquico': 'Psychic', 'psíquica': 'Psychic', lucha: 'Fighting', oscuro: 'Darkness', oscura: 'Darkness', siniestro: 'Darkness', oscuridad: 'Darkness', metal: 'Metal', 'metálico': 'Metal', acero: 'Metal', hada: 'Fairy', 'dragón': 'Dragon', incoloro: 'Colorless', incolora: 'Colorless' }
const CLASE_PEGADA = { objeto: 'Item', partidario: 'Supporter', estadio: 'Stadium', herramienta: 'Tool', entrenador: null }

export function enderezar(c) {
  const r = { ...c }
  // Un nombre de una letra solo es basura si el de verdad está al lado: hay un
  // Pokémon que se llama «N»… y un Entrenador, y son buenos.
  if (r.name.length <= 2 && r.en.length > 2 && !JAPONES.test(r.name)) r.name = r.en
  if (r.en.length <= 2 && r.name.length > 2 && LETRA[r.en.toLowerCase()]) { if (!r.cat || r.cat === 'Trainer') { r.cat = 'Trainer'; r.clase ||= LETRA[r.en.toLowerCase()]; r.tipos = [] } r.en = r.name }
  for (const k of ['name', 'en', 'es']) {
    // El último trozo, y lo que lleve entre paréntesis: «Entrenador (Partidario)».
    const m = /^(.+?)\s+[—–-]\s+(\p{L}+)(?:\s+\(?(\p{L}+)\)?)?$/u.exec(r[k])
    const [uno, dos] = m ? [m[2].toLowerCase(), (m[3] || '').toLowerCase()] : []
    if (uno === 'energía') { r[k] = m[1].trim(); if (!r.cat) r.cat = 'Energy'; continue }
    const t = dos in CLASE_PEGADA ? dos : uno
    if (!m || !(t in TIPO_PEGADO || t in CLASE_PEGADA) || (dos && t !== dos)) continue
    r[k] = m[1].trim()
    if (t in TIPO_PEGADO) { if (faltaTipo(r)) { r.cat = 'Pokemon'; r.tipos = [TIPO_PEGADO[t]] } }
    else if (!r.cat) { r.cat = 'Trainer'; r.clase = CLASE_PEGADA[t] }
  }
  return r
}

// Con lo que sabe el catálogo; y su manera de escribirlo («CharizardGX»).
export function completar(c, sabe, mercado) {
  const a = enderezar(c)
  const s = sabe?.[nombreParaPreguntar(a)]
  const r = rellenar(a, sabe, mercado)
  if (s?.name_en) for (const k of ['name', 'en']) if (r[k] && r[k] !== s.name_en && clave(r[k]) === clave(s.name_en)) r[k] = s.name_en
  // Sin saberlo el catálogo no se dice que un Entrenador es Objeto: aquí se
  // corrigen datos de hace meses, no una lista recién pegada.
  if (r.cat === 'Trainer' && !a.clase && !s?.trainer_type) r.clase = a.clase
  return r
}
