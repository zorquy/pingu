// QUÉ CARTA ES, A PARTIR DE LO QUE PONE (tanda 1625). El lector del móvil
// (plugin PokeDoc: Vision en el iPhone, ML Kit en Android) da líneas con su
// sitio; aquí se saca el número, el total impreso, el código de la expansión, el
// nombre y el idioma. Puro, para probarlo sin cámara.
//
// Lo que manda es «199/165»: el número y cuántas cartas imprimieron casi solo los
// tiene UNA carta. El escáner de la 447 se fiaba del nombre, que es lo que peor se
// lee (letra con sombra encima del dibujo), y por eso se escondió (758).
import { nombreDeLaFranja } from './escaner.js'
import { normalizeSearch, tieneCJK } from '../texto.js'

// Lo que un lector confunde dentro de un número.
const cifras = (t) => t.replace(/[OoQD]/g, '0').replace(/[IlL|!]/g, '1').replace(/[Ss]/g, '5').replace(/B/g, '8').replace(/Z/g, '2')
const N = '[0-9OQILl|S]'
// 199/165, TG12/TG30, GG05/GG70, SV049/SV122, 012/SV-P. La letra de delante, solo
// de las que existen: «HP70/…» no es un número de carta.
const PREFIJO = '(?:TG|GG|SV|RC|SH|SL|H|AR|XY|SM|DP|HGSS)?'
const CON_TOTAL = new RegExp(`(${PREFIJO})\\s?(${N}{1,3})\\s?[/⁄∕]\\s?(${PREFIJO})\\s?(${N}{1,3})(?![0-9])`)
const PROMO_JP = new RegExp(`(${N}{3})\\s?/\\s?([A-Z]{1,2}-P)`)
// Las promos y las de colección especial no llevan total: SWSH123, SM45, XY67.
const PROMO = /\b(SWSH|SM|XY|BW|HGSS|DP)\s?-?\s?([0-9OoIl]{1,3})\b/

// El idioma viene escrito en las modernas («OBF ES 199/197») y, en las demás, en
// las palabras de la carta.
const POR_CODIGO = { ES: 'es', EN: 'en', FR: 'fr', DE: 'de', IT: 'it', PT: 'pt', BR: 'pt' }
const POR_PALABRA = [
  ['es', /debilidad|resistencia|retirada|evoluciona de|ilus\./i],
  ['en', /weakness|resistance|retreat|evolves from|illus\./i],
  ['fr', /faiblesse|r[ée]sistance|retraite|[ée]volution de/i],
  ['de', /schw[äa]che|resistenz|r[üu]ckzug|entwickelt sich/i],
  ['it', /debolezza|resistenza|ritirata|si evolve da/i],
  ['pt', /fraqueza|resist[êe]ncia|recuo|evolui de/i],
]

// `promos`: los códigos de las colecciones que no imprimen total (SVP, MEP). En
// las demás, un número suelto de abajo no es el de la carta: es un año o un
// «199/165» a medio leer.
export function entenderLineas(lineas, { codigos = [], promos = [] } = {}) {
  const todas = (lineas || []).filter((l) => l?.texto?.trim())
  const fuera = { numero: null, total: null, codigo: null, nombre: null, idioma: null }
  if (!todas.length) return fuera
  // El número va abajo; si hay varios «a/b», el más bajo (arriba no hay ninguno).
  for (const l of [...todas].sort((a, b) => b.y - a.y)) {
    if (l.y < 0.55) break
    const t = l.texto.normalize('NFKC').toUpperCase()
    const jp = t.match(PROMO_JP)
    if (jp) { fuera.numero = cifras(jp[1]); fuera.codigo = jp[2]; break }
    const m = t.match(CON_TOTAL)
    if (m) {
      fuera.numero = m[1] + cifras(m[2])
      fuera.total = Number(cifras(m[4]))
      if (fuera.total > 0) break
    }
  }
  const conocidos = new Set(codigos.filter(Boolean).map((c) => c.toUpperCase()))
  const sinTotal = new Set(promos.filter(Boolean).map((c) => c.toUpperCase()))
  for (const l of todas) {
    if (l.y < 0.8) continue
    const t = l.texto.normalize('NFKC').toUpperCase()
    // «OBF ES», «OBFES» o «OBF» suelto, pegados o no al número.
    for (const p of t.split(/[^A-Z0-9]+/).filter(Boolean)) {
      const m = p.match(/^([A-Z0-9]{2,4}?)(ES|EN|FR|DE|IT|PT|BR)?$/)
      if (conocidos.has(p)) fuera.codigo ||= p
      else if (m?.[2] && conocidos.has(m[1])) { fuera.codigo ||= m[1]; fuera.idioma ||= POR_CODIGO[m[2]] }
      else if (fuera.codigo && POR_CODIGO[p]) fuera.idioma ||= POR_CODIGO[p]
    }
    if (!fuera.numero) {
      const pr = t.match(PROMO)
      if (pr) { fuera.numero = pr[1] + cifras(pr[2]); fuera.promo = true }
      else if (sinTotal.has(fuera.codigo)) { const s = t.match(/\b([0-9OIl]{3})\b/); if (s) fuera.numero = cifras(s[1]) }
    }
  }
  // El nombre: lo más grande de la franja de arriba, sin «Básico», los PS ni la fase.
  const arriba = todas.filter((l) => l.y < 0.15)
  const candidatas = arriba.map((l) => ({ t: nombreDeLaFranja(l.texto), h: l.h || 0 })).filter((x) => /\p{L}{2}/u.test(x.t))
  if (candidatas.length) fuera.nombre = candidatas.reduce((a, b) => (b.h > a.h ? b : a)).t
  const junto = todas.map((l) => l.texto).join(' ')
  const kana = (junto.match(/[\p{Script=Hiragana}\p{Script=Katakana}]/gu) || []).length
  if (kana >= 4) fuera.idioma = 'ja'
  else if (!fuera.idioma) fuera.idioma = POR_PALABRA.map(([id, re]) => [id, (junto.match(new RegExp(re.source, 'gi')) || []).length]).filter(([, n]) => n).sort((a, b) => b[1] - a[1])[0]?.[0] || null
  return fuera
}

// Cuánto se parecen dos nombres, de 0 a 1 (parejas de letras en común).
export function parecido(a, b) {
  const x = normalizeSearch(a || '').replace(/\s+/g, '')
  const y = normalizeSearch(b || '').replace(/\s+/g, '')
  if (!x || !y) return 0
  if (x === y) return 1
  if (x.length < 2 || y.length < 2) return 0
  const parejas = (t) => { const m = new Map(); for (let i = 0; i < t.length - 1; i++) { const p = t.slice(i, i + 2); m.set(p, (m.get(p) || 0) + 1) } return m }
  const X = parejas(x)
  let comunes = 0
  for (const [p, n] of parejas(y)) comunes += Math.min(n, X.get(p) || 0)
  return (2 * comunes) / (x.length + y.length - 2)
}

// Las formas en que puede estar guardado un número: 1, 01 y 001; TG5 y TG05.
export function formasDeNumero(numero) {
  const m = String(numero || '').match(/^([A-Za-z]*)0*(\d+)([a-z]?)$/)
  if (!m) return numero ? [String(numero)] : []
  const [, letra, n, cola] = m
  return [...new Set([n, n.padStart(2, '0'), n.padStart(3, '0')].map((x) => `${letra}${x}${cola}`))]
}

// De las que casan con el número, cuál es. `segura`: no hace falta preguntar.
export function elegir(cartas, leido) {
  const lista = (cartas || []).filter((c) => !c.tcg_sets?.oculto)
  const puntos = (c) => {
    const p = Math.max(...[c.name, c.name_es, c.name_en].map((n) => parecido(leido.nombre, n)))
    const cod = leido.codigo && (c.tcg_sets?.tcg_online_code || '').toUpperCase() === leido.codigo ? 0.5 : 0
    return p + cod
  }
  const orden = lista.map((c) => ({ c, p: puntos(c) })).sort((a, b) => b.p - a.p)
  if (!orden.length) return { carta: null, otras: [], segura: false }
  const [primera, segunda] = orden
  // Un nombre en francés no se parece al nuestro aunque la carta sea esa: ahí
  // basta con que el número y el total no los tenga ninguna más.
  const nuestro = !leido.idioma || ['es', 'en', 'ja'].includes(leido.idioma)
  const latino = !tieneCJK(leido.nombre || '')
  const unica = orden.length === 1 && Boolean(leido.total || leido.codigo)
  // Sin total no hay con qué comprobarlo: si el nombre tampoco casa, no es esa.
  if (!leido.total && nuestro && latino && primera.p < 0.5) return { carta: null, otras: [], segura: false }
  const segura = unica ? primera.p >= 0.3 || !nuestro || !leido.nombre || !latino : primera.p >= 0.5 && primera.p - (segunda?.p || 0) >= 0.15
  return { carta: primera.c, otras: orden.slice(1, 6).map((x) => x.c), segura }
}

// UNA LECTURA NO ES UNA CARTA: con la mano moviéndose sale un «19/165» de una
// «199/165». Hace falta leer lo mismo dos veces seguidas; y, dada una, no se
// repite hasta que esa carta sale del marco (así dos iguales cuentan dos).
export function lectorDeSeguidas({ veces = 2, huecos = 3 } = {}) {
  let ultima = null
  let seguidas = 0
  let dada = null
  let nada = 0
  return (leido) => {
    const clave = leido?.numero ? `${leido.codigo && !leido.total ? leido.codigo : ''}${leido.numero}/${leido.total || ''}` : null
    if (!clave) {
      if (++nada >= huecos) dada = null
      seguidas = 0
      ultima = null
      return null
    }
    nada = 0
    seguidas = clave === ultima ? seguidas + 1 : 1
    ultima = clave
    if (seguidas < veces || clave === dada) return null
    dada = clave
    return clave
  }
}

// Una foto entera, no la cámara: la carta puede no llenarla. Primero se lee tal cual; si
// no se entiende, se estira lo leído de arriba abajo, como si la primera línea fuera el
// nombre y la última, la del número. Pura.
export function lineasDeFoto(lineas) {
  const ys = lineas.map((l) => l.y)
  const [a, b] = [Math.min(...ys), Math.max(...ys)]
  return b - a < 0.05 ? lineas : lineas.map((l) => ({ ...l, y: 0.03 + ((l.y - a) / (b - a)) * 0.92 }))
}
