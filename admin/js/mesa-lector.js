// ── El lector de la mesa de cartas (tanda 1748) ──
//
// PINGU copia la lista de un mazo o una colección de Bulbapedia (o de donde
// sea) y la pega. El lector viejo iba línea a línea y se atragantaba con lo
// que no esperaba: la cantidad («2×»), una lista sin números, el icono del
// tipo que llega como una letra (así se guardaron 37 cartas llamadas «B»).
// Este mira la tabla por COLUMNAS: qué es cada una lo dice lo que lleva
// dentro, y si se equivoca se cambia con un desplegable y se vuelve a leer.
//
// Lo que no es una tabla (el texto de una captura, líneas mezcladas) lo sigue
// entendiendo mejor `filasDeLista`: se prueban los dos y gana quien lea más.
//
// Puro: solo `celdasDeHtml` toca el navegador (DOMParser).
import { filasDeLista, rarezaDe } from './lista-set-puro.js'

const TIPOS = {
  grass: 'Grass', planta: 'Grass', fire: 'Fire', fuego: 'Fire', water: 'Water', agua: 'Water',
  lightning: 'Lightning', electric: 'Lightning', rayo: 'Lightning', eléctrico: 'Lightning', psychic: 'Psychic', psíquico: 'Psychic', psíquica: 'Psychic',
  fighting: 'Fighting', lucha: 'Fighting', darkness: 'Darkness', dark: 'Darkness', oscura: 'Darkness', oscuro: 'Darkness', siniestro: 'Darkness',
  metal: 'Metal', steel: 'Metal', acero: 'Metal', metálica: 'Metal', fairy: 'Fairy', hada: 'Fairy', dragon: 'Dragon', dragón: 'Dragon',
  colorless: 'Colorless', incolora: 'Colorless', incoloro: 'Colorless',
}
// Una «T» suelta es Entrenador sin decir cuál: eso lo pone luego el catálogo.
const ENTRENADOR = {
  t: null, trainer: null, entrenador: null, i: 'Item', item: 'Item', objeto: 'Item', su: 'Supporter', supporter: 'Supporter', partidario: 'Supporter',
  st: 'Stadium', stadium: 'Stadium', estadio: 'Stadium', tt: 'Tool', tool: 'Tool', 'pokémon tool': 'Tool', 'pokemon tool': 'Tool', herramienta: 'Tool',
}
const ENERGIA = new Set(['e', 'energy', 'energía', 'energia'])

export const USOS = ['numero', 'nombre', 'ingles', 'tipo', 'rareza', 'cantidad', 'nada']

const plano = (s) => String(s ?? '').replace(/\u00a0/g, ' ').trim()
const limpio = (s) => plano(s).toLowerCase().replace(/\.(png|svg|gif)$/, '').replace(/[-_ ]?(attack|icon|type)$/, '').trim()
const esNumero = (s) => /^#?[a-z]{0,5}-?\d{1,4}[a-z]?(\s*\/\s*[a-z]{0,5}-?\d{1,4}(-?[a-z]{1,3})?)?$/i.test(s)
const esCantidad = (s) => /^(\d{1,2}\s*[x×]|[x×]\s*\d{1,2})$/i.test(s)
const esGuion = (s) => /^[—–―-]*$/.test(s)
const esFoto = (s) => /^https?:\/\/\S+$/i.test(s)
const ENERGIA_BASICA = /^(basic\s+)?(grass|fire|water|lightning|psychic|fighting|darkness|metal|fairy) energy$/i

// «Lightning», «T», «Lightning E», «Su»… → qué clase de carta y de qué tipo.
export function tipoDe(s) {
  const t = limpio(s)
  if (!t) return null
  const trozos = t.split(/\s+/)
  if (t in ENTRENADOR) return { category: 'Trainer', trainer_type: ENTRENADOR[t], types: [] }
  if (ENERGIA.has(t)) return { category: 'Energy', trainer_type: null, types: [] }
  if (TIPOS[t]) return { category: 'Pokemon', trainer_type: null, types: [TIPOS[t]] }
  if (trozos.length > 3) return null
  const tipos = [...new Set(trozos.map((x) => TIPOS[x]).filter(Boolean))]
  if (!tipos.length) return null
  if (trozos.some((x) => ENERGIA.has(x))) return { category: 'Energy', trainer_type: null, types: tipos.slice(0, 1) }
  // Dos iconos juntos: un Pokémon de dos tipos. Con otra palabra al lado, es un nombre.
  return tipos.length === trozos.length ? { category: 'Pokemon', trainer_type: null, types: tipos } : null
}

// La tabla copiada CON su HTML: el tipo llega como un icono, y su nombre está
// en el `alt`. Es la diferencia entre «Lightning» y una «L» suelta.
export function celdasDeHtml(html) {
  if (!html || !/<tr[\s>]/i.test(html) || typeof DOMParser === 'undefined') return null
  const d = new DOMParser().parseFromString(html, 'text/html')
  const filas = [...d.querySelectorAll('tr')].filter((tr) => !tr.querySelector('table')).map((tr) => [...tr.children].map((td) => {
    const alt = [...td.querySelectorAll('img')].map((i) => i.alt || i.title || i.closest('a')?.title || '').filter(Boolean).join(' ')
    const t = plano(td.textContent).replace(/\s+/g, ' ')
    return t && alt && t.length <= 2 ? `${alt} ${t}` : t || alt
  }))
  return filas.some((f) => f.length > 1) ? filas : null
}

// Y sin HTML, el texto: tabuladores, «·», «|», dos espacios… o todo con uno.
export function celdasDeTexto(texto) {
  return String(texto || '').split(/\r?\n/).filter((l) => l.trim()).map((l) => {
    if (/\t/.test(l)) return l.split('\t').map(plano)
    if (/[|;·]/.test(l)) return l.split(/\s*[|;·]\s*/).map(plano)
    if (/\S\s{2,}\S/.test(l)) return l.trim().split(/\s{2,}/)
    // Con un solo espacio: el número delante; la cantidad y el tipo, por detrás.
    let r = plano(l)
    let n = '', c = '', t = ''
    const a = /^(#?[a-z]{0,4}\d{1,4}[a-z]?(?:\/\d{1,4})?|[—–-])\s+(.+)$/i.exec(r)
    if (a) { n = a[1]; r = a[2] }
    const b = /^(.+?)\s+(\d{1,2}\s*[x×]|[x×]\s*\d{1,2})$/i.exec(r)
    if (b) { r = b[1]; c = b[2] }
    const e = /^(.+?)\s+(\S+)$/.exec(r)
    if (e && tipoDe(e[2]) && !/^energy$/i.test(e[2])) { r = e[1]; t = e[2] }
    return [n, r, t, c]
  })
}

// Qué es cada columna, por lo que lleva dentro.
export function usosDeColumnas(filas) {
  const ancho = Math.max(0, ...filas.map((f) => f.length))
  const col = [...Array(ancho).keys()].map((j) => {
    const v = filas.map((f) => plano(f[j])).filter((x) => !esGuion(x) && !esFoto(x))
    const parte = (f) => (v.length ? v.filter(f).length / v.length : 0)
    if (!v.length) return 'nada'
    if (parte(esCantidad) > 0.6) return 'cantidad'
    if (parte(esNumero) > 0.6) return 'numero'
    if (parte((x) => tipoDe(x)) > 0.6) return 'tipo'
    // Una columna de una o dos letras no es un nombre (el caso de la «B»).
    if (parte((x) => rarezaDe(x)) > 0.6) return 'rareza'
    if (v.every((x) => x.length <= 2)) return 'nada'
    return 'texto'
  })
  let numero = false, textos = 0
  return col.map((u) => {
    if (u === 'numero') { if (numero) return 'nada'; numero = true }
    if (u === 'texto') return ['nombre', 'ingles'][textos++] || 'nada'
    return u
  })
}

const TITULO = /^(no\.?|nº|#|num\.?|number|número|card|card name|card no\.?|name|nombre|carta|english|type|tipo|quantity|qty\.?|cantidad|rarity|rareza|mark|promotion|)$/i
const SUELTA = /\b(deck|set|collection|colecci[oó]n|expansion|expansi[oó]n|pack|kit|box)\b/i

export function leerTabla(filas0, usos = null) {
  let titulo = null
  const filas = filas0.filter((f) => {
    const con = f.map(plano).filter(Boolean)
    if (!con.length) return false
    if (con.length > 1 && f.every((x) => TITULO.test(plano(x)))) return false
    if (con.length === 1 && SUELTA.test(con[0])) { titulo ||= con[0]; return false }
    return true
  })
  const u = usos || usosDeColumnas(filas)
  const de = (f, k) => (u.includes(k) ? plano(f[u.indexOf(k)]) : '')
  const hayNumeros = u.includes('numero') && filas.some((f) => esNumero(de(f, 'numero')))
  const cartas = [], aparte = [], raras = []
  for (const f of filas) {
    const name = de(f, 'nombre')
    const texto = f.map(plano).filter(Boolean).join(' · ')
    if (!name || esGuion(name)) { if (texto) raras.push({ texto, motivo: 'falta el nombre' }); continue }
    const num = de(f, 'numero')
    const rareza = de(f, 'rareza')
    const c = {
      n: null, name, name_en: de(f, 'ingles') || null, category: null, trainer_type: null, types: [], ...(tipoDe(de(f, 'tipo')) || {}),
      rarity: rareza && !esGuion(rareza) ? rarezaDe(rareza) || rareza : null, foto: f.map(plano).find(esFoto) || null,
    }
    if ((hayNumeros && !esNumero(num)) || (!hayNumeros && ENERGIA_BASICA.test(name))) { aparte.push(c); continue }
    if (hayNumeros) c.n = num.split('/')[0].replace('#', '').trim()
    if (c.n && cartas.some((x) => x.n.toLowerCase() === c.n.toLowerCase())) { raras.push({ texto, motivo: `el número ${c.n} está dos veces` }); continue }
    cartas.push({ ...c, n: c.n || String(cartas.length + 1).padStart(3, '0') })
  }
  return { titulo, usos: u, cartas, aparte, raras, sinNumero: !hayNumeros && cartas.length > 0, muestra: filas[0] || [] }
}

// Lo de `filasDeLista` (una captura, líneas sueltas) con la misma forma.
function porLineas(texto) {
  const { filas, raras } = filasDeLista(texto)
  return {
    titulo: null, usos: null, aparte: [], muestra: [], raras: raras.map((r) => ({ texto: r.texto, motivo: r.motivo })),
    sinNumero: filas.length > 0 && filas.every((f) => f.sinNumero),
    cartas: filas.map((f) => ({ n: f.local_id, name: f.name, name_en: f.name_en, category: f.category || (f.types.length ? 'Pokemon' : null), trainer_type: f.trainer_type, energy_type: f.energy_type, types: f.types, rarity: f.rarity, foto: f.image_path })),
  }
}

export function leerLista({ html = '', texto = '', usos = null } = {}) {
  const deHtml = celdasDeHtml(html)
  const filas = deHtml || celdasDeTexto(texto)
  const tabla = leerTabla(filas, usos)
  if (deHtml || usos) return tabla
  const lineas = String(texto).split(/\r?\n/).filter((l) => l.trim())
  if (lineas.filter((l) => /\t/.test(l)).length > lineas.length * 0.6) return tabla
  // Gana la lectura que entiende más cosas de cada carta, no la que saca más
  // líneas: «Pineco C» es una carta común, no una que se llama así.
  const otra = porLineas(texto)
  const nota = (r) => [...r.cartas, ...r.aparte].reduce((n, c) => n + 3 + (c.rarity ? 1 : 0) + (c.category || c.types.length ? 1 : 0) + (c.name_en ? 1 : 0), 0) + (r.titulo ? 3 : 0)
  return nota(otra) > nota(tabla) ? otra : tabla
}
