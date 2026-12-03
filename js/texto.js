const TILDES = /[\u0300-\u036f]/g

export function plegarTexto(texto) {
  return String(texto ?? '')
    .normalize('NFD')
    .replace(TILDES, '')
    .toLowerCase()
}

export function plegarConMapa(texto) {
  const original = String(texto ?? '')
  let plegado = ''
  const mapa = []
  for (let i = 0; i < original.length; i++) {
    const pieza = original[i].normalize('NFD').replace(TILDES, '').toLowerCase()
    for (const c of pieza) {
      plegado += c
      mapa.push(i)
    }
  }
  mapa.push(original.length)
  return { plegado, mapa }
}

export function contienePlegado(texto, consultaPlegada) {
  if (!consultaPlegada) return true
  return plegarTexto(texto).includes(consultaPlegada)
}

export function normalizeSearch(texto) {
  return String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u2018\u2019\u02bc]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u00e6/g, 'ae').replace(/\u00c6/g, 'AE')
    .replace(/\u0153/g, 'oe').replace(/\u0152/g, 'OE')
    .replace(/\u00df/g, 'ss')
    .replace(/\u00bf/g, '?').replace(/\u00a1/g, '!')
    .replace(/[\u00f8\u00d8]/g, 'o')
    .normalize('NFC')
    .toLowerCase()
    .trim()
}

const CJK = /[\u3000-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uff00-\uffef\uac00-\ud7af]/

export function tieneCJK(texto) {
  return CJK.test(String(texto || ''))
}

const TIPO_DE_ENERGIA = { Grass: 'Planta', Fire: 'Fuego', Water: 'Agua', Lightning: 'Rayo', Psychic: 'Psíquica', Fighting: 'Lucha', Darkness: 'Oscura', Metal: 'Metálica', Fairy: 'Hada', Dragon: 'Dragón', Colorless: 'Incolora' }
const TIPO_SUSTANTIVO = { Grass: 'Planta', Fire: 'Fuego', Water: 'Agua', Lightning: 'Rayo', Psychic: 'Psíquico', Fighting: 'Lucha', Darkness: 'Oscuro', Metal: 'Metal', Fairy: 'Hada', Dragon: 'Dragón', Colorless: 'Incoloro' }
const TIPOS_EN = 'Grass|Fire|Water|Lightning|Psychic|Fighting|Darkness|Metal|Fairy|Dragon|Colorless'
const ENERGIA_CON_TIPO = new RegExp(`^(Energía) (${TIPOS_EN})(?= |$)`)
const AMULETO_CON_TIPO = new RegExp(`^(Amuleto Hada) (${TIPOS_EN})$`)

export function corregirNombreEs(nombre) {
  if (typeof nombre !== 'string' || !nombre) return nombre
  return nombre
    .replace(ENERGIA_CON_TIPO, (m, e, t) => `${e} ${TIPO_DE_ENERGIA[t]}`)
    .replace(AMULETO_CON_TIPO, (m, a, t) => `${a} ${TIPO_SUSTANTIVO[t]}`)
}

const MARCAS = [
  ['か', 'が'], ['き', 'ぎ'], ['く', 'ぐ'], ['け', 'げ'], ['こ', 'ご'],
  ['さ', 'ざ'], ['し', 'じ'], ['す', 'ず'], ['せ', 'ぜ'], ['そ', 'ぞ'],
  ['た', 'だ'], ['ち', 'ぢ'], ['つ', 'づ'], ['て', 'で'], ['と', 'ど'],
  ['は', 'ば'], ['ひ', 'び'], ['ふ', 'ぶ'], ['へ', 'べ'], ['ほ', 'ぼ'],
  ['は', 'ぱ'], ['ひ', 'ぴ'], ['ふ', 'ぷ'], ['へ', 'ぺ'], ['ほ', 'ぽ'],
  ['カ', 'ガ'], ['キ', 'ギ'], ['ク', 'グ'], ['ケ', 'ゲ'], ['コ', 'ゴ'],
  ['サ', 'ザ'], ['シ', 'ジ'], ['ス', 'ズ'], ['セ', 'ゼ'], ['ソ', 'ゾ'],
  ['タ', 'ダ'], ['チ', 'ヂ'], ['ツ', 'ヅ'], ['テ', 'デ'], ['ト', 'ド'],
  ['ハ', 'バ'], ['ヒ', 'ビ'], ['フ', 'ブ'], ['ヘ', 'ベ'], ['ホ', 'ボ'],
  ['ハ', 'パ'], ['ヒ', 'ピ'], ['フ', 'プ'], ['ヘ', 'ペ'], ['ホ', 'ポ'],
  ['ウ', 'ヴ'],
]

const CAMBIOS = new Map()
for (const [sin, con] of MARCAS) {
  if (!CAMBIOS.has(sin)) CAMBIOS.set(sin, [])
  if (!CAMBIOS.has(con)) CAMBIOS.set(con, [])
  CAMBIOS.get(sin).push(con)
  CAMBIOS.get(con).push(sin)
}

export function variantesDeMarcas(texto, tope = 12) {
  const t = String(texto || '')
  const unaMarca = (cadena) => {
    const salida = []
    for (let i = 0; i < cadena.length; i++) {
      for (const otro of CAMBIOS.get(cadena[i]) || []) {
        salida.push({ texto: cadena.slice(0, i) + otro + cadena.slice(i + 1), desde: i })
      }
    }
    return salida
  }
  const fuera = [t]
  const mete = (v) => {
    if (fuera.length <= tope && !fuera.includes(v)) fuera.push(v)
  }
  // Primero las de UNA marca, que es el error normal.
  const primeras = unaMarca(t)
  for (const v of primeras) mete(v.texto)
  for (const v of primeras) {
    for (const w of unaMarca(v.texto)) {
      if (w.desde > v.desde) mete(w.texto)
    }
  }
  return fuera.slice(0, tope + 1)
}
