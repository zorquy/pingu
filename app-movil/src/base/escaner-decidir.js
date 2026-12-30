// QUÉ CARTA HAY EN EL MARCO. El móvil da dos cosas (modules/lector): a cuáles del catálogo se
// parece el dibujo, sumando fotogramas, y lo que va leyendo. El dibujo propone; el número, el
// nombre y el idioma desempatan cuando el mismo dibujo salió en varias expansiones o en japonés.
// Puro: se prueba sin cámara (herramientas/escaner en `pruebas`).
import { entenderLineas, formasDeNumero, parecido } from '../../../js/mi-coleccion/escaner-leer.js'
import { codigoDeHoy } from '../../../js/carta-ruta.js'
import { idiomaDeTexto, sumarIdioma } from './idioma-de-texto.js'

// Una fila de cartas.tsv, con la forma de una fila de tcg_cards.
export function cartaDeFila(fila) {
  const [id, market, set_id, local_id, name, name_es, name_en, total, codigo, setNombre] = String(fila).split('\t')
  return { id: codigoDeHoy(id), market, set_id: codigoDeHoy(set_id), local_id, name, name_es: name_es || null, name_en: name_en || null, tcg_sets: { name: setNombre, card_count_official: Number(total) || null, tcg_online_code: codigo || null } }
}

// Lo que se necesita para darla por buena, medido con las fotos de prueba.
export const SEPARA = 0.06
// Todo se parece a algo: con 0,5, un libro rojo era una energía Fuego. Con 0,75 pasan todas las cartas de la prueba
// (480 fotos difíciles) y se cuela el 0,8 % de lo que no lo es (1.060 imágenes); con 0,5 se colaba el 75 % (1716).
export const PARECE = 0.75
// Las Trainer Gallery van dos veces en la lista del móvil, con el código de antes y el de hoy (1752): la misma carta
// con el mismo parecido, y nunca se daba por segura. Se queda la primera, que es la que más se parece.
const sinRepetir = (L) => { const y = new Set(); return L.filter(({ c }) => { const k = `${c.market}|${c.id}`; return !y.has(k) && y.add(k) }) }
// Lo que hay delante no es una carta de Pokémon, o no se ve: ni se añade ni se propone.
export const noEsCarta = (j) => !j.carta || (j.fuerza < PARECE && !j.casa)

const mas = (m, k, n = 1) => { if (k) m.set(k, (m.get(k) || 0) + n) }
const mejor = (m) => [...m].sort((a, b) => b[1] - a[1])[0] || [null, 0]

export function mirador({ codigos = [], promos = [], idioma = '' } = {}) {
  let e = nueva(-1)
  function nueva(serie) { return { serie, desde: Date.now(), vistas: 0, V: [], N: [], numeros: new Map(), codigos: new Map(), nombres: [], P: {}, leidas: 0 } }
  return {
    get serie() { return e.serie },
    get edad() { return Date.now() - e.desde },
    get vistas() { return e.vistas },
    // Lo que da el dibujo. `true` si es otra carta que antes.
    visto(x) {
      const otra = x.serie !== e.serie; if (otra) e = nueva(x.serie)
      if (x.hay) { if (!e.vistas) e.desde = Date.now(); e.vistas = x.vistas ?? e.vistas + 1; e.V = sinRepetir(x.parecidas.map((p) => ({ c: p.carta || cartaDeFila(p.fila), s: p.parecido }))) }
      return otra
    },
    // Lo que pone. Llega tarde: si ya hay otra carta en el marco, no es de esta.
    leido(x) {
      if (x.serie !== e.serie || !x.lineas?.length) return false
      const l = entenderLineas(x.lineas, { codigos, promos })
      e.leidas++
      if (l.numero) mas(e.numeros, `${l.numero}/${l.total || ''}`, x.toda ? 1 : 2)
      mas(e.codigos, l.codigo)
      if (l.nombre) { e.nombres.push(l.nombre); if (e.nombres.length > 8) e.nombres.shift() }
      sumarIdioma(e.P, idiomaDeTexto(x.lineas), l)
      return true
    },
    // Lo leído con más fuerza, para pedirle al móvil las que llevan ese número; y las que da.
    get numero() { const [k] = mejor(e.numeros); const [n, t] = String(k || '').split('/'); return n && Number(t) ? { clave: `${e.serie}|${k}`, serie: e.serie, formas: formasDeNumero(n), total: Number(t) } : null },
    sumar(serie, P) { if (serie === e.serie) for (const p of P) { const c = p.carta || cartaDeFila(p.fila); if (!e.N.some((x) => x.c.id === c.id && x.c.market === c.market)) e.N.push({ c, s: p.parecido }) } },
    juzgar: () => juzgar(e, idioma),
  }
}

export const ASIATICOS = ['ja', 'zh', 'ko'], esAsiatico = (l) => ASIATICOS.includes(l)
export function juzgar(e, idioma = '') {
  const lengua = lenguaDe(e.P)
  const [cod] = mejor(e.codigos), N = [...e.numeros].map(([k, n]) => { const [num, total] = k.split('/'); return { F: new Set(formasDeNumero(num)), total: Number(total) || 0, n } })
  const enJp = idioma ? esAsiatico(idioma) : esAsiatico(lengua.idioma) ? true : lengua.segura ? false : null
  const T = [...e.V, ...(e.N || []).filter((x) => !e.V.some((y) => y.c.id === x.c.id && y.c.market === x.c.market))]
  const R = T.filter(({ c }) => !idioma || (c.market === 'JP') === esAsiatico(idioma)).map(({ c, s }) => {
    let p = s, casa = false
    const t = c.tcg_sets?.card_count_official
    // De los números leídos, el que mejor le va a esta carta; si se ha leído más veces, pesa más.
    let k = 0
    for (const n of N) { const f = Math.min(1, 0.6 + 0.2 * n.n), num = n.F.has(c.local_id), tot = n.total && n.total === t; const v = (num && tot ? 0.25 : num ? 0.1 : tot ? 0.05 : 0) * f; if (v > k) { k = v; casa = Boolean(num && tot) } }
    p += k
    if (cod && c.tcg_sets?.tcg_online_code === cod) p += 0.08
    const nom = Math.max(0, ...e.nombres.map((n) => Math.max(...[c.name, c.name_es, c.name_en].map((x) => parecido(n, x)))))
    p += 0.1 * nom
    // Un número también lo lleva una carta de otro juego: solo, sin que se le parezca nada, no vale.
    if (casa && s < 0.5 && nom <= 0.6) casa = false
    // El número, el total y el nombre a la vez son casi su matrícula, aunque el brillo engañe al dibujo.
    if (casa && nom > 0.75) p += 0.2
    if (enJp !== null) p += (c.market === 'JP') === enJp ? 0.12 : 0
    return { c, s, p, casa }
  }).sort((a, b) => b.p - a.p)
  const [a, b] = R
  if (!a) return { carta: null, otras: [], segura: false, idioma: null, fuerza: 0 }
  // Con su gemela del otro catálogo igual de parecida, decide el texto: hasta leer algo no se da por buena (1729).
  const gemela = R.some((x) => (x.c.market === 'JP') !== (a.c.market === 'JP') && a.s - x.s < 0.12), aciegas = !idioma && gemela && !e.leidas && Date.now() - e.desde < 1500
  const segura = !aciegas && a.p - (b?.p ?? 0) >= SEPARA && (a.s >= PARECE || a.casa)
  // Si no es segura, las que quedan cerca: son las que se enseñan.
  const otras = R.slice(1).filter((x) => a.p - x.p < 0.2).slice(0, 5).map((x) => x.c)
  const [num, veces] = mejor(e.numeros)
  return { carta: a.c, otras, segura, fuerza: a.s, separa: a.p - (b?.p ?? 0), numero: num, numeroFirme: veces >= 4 && /\/\d/.test(num || ''), casa: a.casa, codigo: cod, nombre: e.nombres.at(-1) || null, ...idiomaDe(a.c, lengua, e) }
}

// El idioma de ESTA carta: las japonesas, en japonés; las demás, lo que diga el texto, y sabiendo
// ya cuál es, también cómo se llama en cada idioma.
function idiomaDe(c, lengua, e) {
  if (c.market === 'JP') return { idioma: ASIATICOS.find((l) => l !== 'ja' && l === lengua.idioma) || 'ja', idiomaSeguro: true }
  const P = { ...e.P }; for (const l of ASIATICOS) delete P[l]
  const es = c.name_es, en = c.name_en || c.name
  if (es && en && parecido(es, en) < 0.75) for (const n of e.nombres) { const x = parecido(n, es), y = parecido(n, en); if (Math.max(x, y) > 0.7 && Math.abs(x - y) > 0.2) P[x > y ? 'es' : 'en'] = (P[x > y ? 'es' : 'en'] || 0) + 1.5 }
  const l = lenguaDe(P)
  return { idioma: l.idioma, idiomaSeguro: l.segura }
}
function lenguaDe(P) {
  const O = Object.entries(P).sort((a, b) => b[1] - a[1]); if (!O.length || O[0][1] < 1.5) return { idioma: null, segura: false }
  return { idioma: O[0][0], segura: O[0][1] >= 3 && O[0][1] >= 1.4 * (O[1]?.[1] || 0) }
}
