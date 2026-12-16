import { normalizeSearch } from '../texto.js'
import { nombreDeCarta } from '../catalogo-series.js'
import { CASAS } from './gradeo.js'

export function separadorDe(texto) {
  const primera = String(texto || '').split(/\r?\n/, 1)[0] || ''
  let mejor = ','
  let cuenta = -1
  for (const sep of [',', ';', '\t']) {
    let n = 0
    let dentro = false
    for (const ch of primera) {
      if (ch === '"') dentro = !dentro
      else if (ch === sep && !dentro) n++
    }
    if (n > cuenta) [mejor, cuenta] = [sep, n]
  }
  return mejor
}

export function leerCsv(texto, sep = separadorDe(texto)) {
  const s = String(texto || '').replace(/^﻿/, '')
  const filas = []
  let fila = []
  let celda = ''
  let dentro = false
  for (let i = 0; i < s.length; i++) {
    const ch = s[i]
    if (dentro) {
      if (ch === '"') {
        if (s[i + 1] === '"') {
          celda += '"'
          i++
        } else dentro = false
      } else celda += ch
    } else if (ch === '"') dentro = true
    else if (ch === sep) {
      fila.push(celda)
      celda = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && s[i + 1] === '\n') i++
      fila.push(celda)
      if (fila.some((c) => c.trim() !== '')) filas.push(fila)
      fila = []
      celda = ''
    } else celda += ch
  }
  fila.push(celda)
  if (fila.some((c) => c.trim() !== '')) filas.push(fila)
  return filas.map((f) => f.map((c) => c.trim()))
}

const SINONIMOS = {
  id: ['tcgdex_id', 'tcgdex id', 'card_id', 'card id', 'id', 'id carta', 'identificador'],
  cardmarket: ['cardmarket_id', 'cardmarket id', 'cardmarketid', 'idproduct', 'id product', 'cm_id', 'cm id', 'id de cardmarket'],
  nombre: ['name', 'card name', 'card_name', 'card', 'carta', 'nombre', 'pokemon', 'pokémon'],
  set: ['set', 'set name', 'set_name', 'expansion', 'expansión', 'expansion name', 'coleccion', 'colección', 'edition'],
  codigo: ['set code', 'set_code', 'set id', 'set_id', 'code', 'codigo', 'código', 'ptcgo code', 'ptcgl code', 'abbreviation', 'abbr', 'set abbreviation', 'expansion code'],
  numero: ['number', 'card number', 'card_number', 'collector number', 'collector_number', 'no', 'no.', '#', 'num', 'numero', 'número', 'card no', 'card no.'],
  cantidad: ['quantity', 'qty', 'count', 'amount', 'cantidad', 'copias', 'copies', 'owned', 'unidades', 'stock'],
  estado: ['condition', 'cond', 'estado', 'state'],
  idioma: ['language', 'lang', 'idioma'],
  variante: ['variant', 'variante', 'finish', 'version', 'versión', 'printing', 'foil', 'type of print', 'edition type'],
  // Cardmarket lo dice con un sí/no (1329): en lo moderno, un foil es la Reverse.
  foil: ['isfoil', 'is foil', 'foil?'],
  casa: ['grading company', 'grade company', 'grade_company', 'grading_company', 'company', 'casa', 'grader'],
  gradeo: ['grade', 'grade_value', 'grade value', 'grading', 'gradeo', 'graded', 'nota'],
  precioCompra: ['purchase price', 'purchase_price', 'price paid', 'paid', 'precio de compra', 'precio compra', 'precio_compra', 'lo que pagaste', 'lo que pagaste (€)', 'buy price', 'cost', 'coste'],
  valor: ['tu valor', 'tu valor (€)', 'valor_manual', 'valor manual', 'my value', 'custom price', 'custom value'],
  notas: ['notes', 'note', 'notas', 'comment', 'comments', 'comentario'],
  precioVenta: ['pvp', 'precio venta', 'precio de venta', 'precio_venta', 'sell price', 'selling price', 'sale price', 'tu precio', 'tu precio (€)'],
  ubicacion: ['ubicacion', 'ubicación', 'location', 'donde esta', 'dónde está', 'storage'],
  visible: ['visible', 'escaparate', 'en escaparate'],
}

const plegar = (t) => normalizeSearch(t).replace(/\s+/g, ' ').trim()

const COLUMNAS_THC = {
  coleccion: 'coleccion',
  tiene: 'estado',
  nombre: 'carta',
  set: 'set',
  numero: 'numero',
  variante: 'variante',
  idioma: 'idioma',
  estado: 'estado_carta',
  casa: 'empresa_gradeo',
  gradeo: 'nota_gradeo',
  precioCompra: 'precio_compra',
  notas: 'notas',
  cardmarket: 'cardmarket_id',
}
export const esDeTheHobbyClub = (plegadas) => ['coleccion', 'carta', 'estado_carta', 'cardmarket_id'].every((c) => plegadas.includes(c))

export function reconocerColumnas(cabecera) {
  const columnas = {}
  const plegadas = cabecera.map(plegar)
  if (esDeTheHobbyClub(plegadas)) {
    for (const [campo, nombre] of Object.entries(COLUMNAS_THC)) {
      const i = plegadas.indexOf(nombre)
      if (i >= 0) columnas[campo] = i
    }
    const sinUsar = cabecera.filter((_, i) => !Object.values(columnas).includes(i))
    return { columnas, origen: 'TheHobbyClub', sinUsar }
  }
  for (const [campo, nombres] of Object.entries(SINONIMOS)) {
    const i = plegadas.findIndex((c, idx) => nombres.includes(c) && !Object.values(columnas).includes(idx))
    if (i >= 0) columnas[campo] = i
  }
  const tiene = (c) => plegadas.includes(c)
  const origen = tiene('id') && tiene('expansion') && tiene('tu valor (€)')
    ? 'PokeDoc'
    : tiene('grading company') && tiene('date added')
      ? 'Collectr'
      : tiene('tcgdex_id')
        ? 'TCG Vault'
        : tiene('price paid') || (tiene('set') && tiene('number') && tiene('variant'))
          ? 'Dex'
          : tiene('simple name') || (tiene('product id') && tiene('printing'))
            ? 'TCGplayer'
            : tiene('idproduct') || tiene('cardmarketid') || tiene('isfoil')
              ? 'Cardmarket'
              : null
  const sinUsar = cabecera.filter((_, i) => !Object.values(columnas).includes(i))
  return { columnas, origen, sinUsar }
}

export function faltanColumnas({ columnas }) {
  if (columnas.id !== undefined || columnas.cardmarket !== undefined) return []
  const faltan = []
  if (columnas.set === undefined && columnas.codigo === undefined) faltan.push('la expansión (nombre o código)')
  if (columnas.numero === undefined) faltan.push('el número de la carta')
  return faltan
}

const ESTADOS = [
  [/^(mt|mint|m|gem mint|menta)$/, 'MT'],
  [/^(nm|near ?mint|nm\/m|nm-mt|casi nueva|nueva)$/, 'NM'],
  [/^(ex|excellent|excelente|lp|lightly played|light play|slightly played|sp)$/, 'EX'],
  [/^(gd|good|buena|mp|moderately played|moderate play)$/, 'GD'],
  [/^(light played|lightplayed|lplayed)$/, 'LP'],
  [/^(pl|played|jugada|hp|heavily played|heavy play)$/, 'PL'],
  [/^(po|poor|damaged|dmg|d|pobre|dañada|danada)$/, 'PO'],
]
export function estadoDe(texto, porDefecto = 'NM') {
  const t = plegar(texto)
  if (!t) return porDefecto
  for (const [re, id] of ESTADOS) if (re.test(t)) return id
  return porDefecto
}

const IDIOMAS = [
  [/^(es|esp|spa|spanish|espanol|español|castellano)$/, 'es'],
  [/^(en|eng|english|ingles|inglés|us|uk)$/, 'en'],
  [/^(fr|fra|french|frances|francés|francais|français)$/, 'fr'],
  [/^(de|deu|ger|german|aleman|alemán|deutsch)$/, 'de'],
  [/^(it|ita|italian|italiano)$/, 'it'],
  [/^(pt|por|portuguese|portugues|portugués|br|pt-br)$/, 'pt'],
  [/^(ja|jp|jpn|japanese|japones|japonés)$/, 'ja'],
  [/^(ko|kor|korean|coreano)$/, 'ko'],
  [/^(zh|chi|chinese|chino|zh-tw|zh-cn)$/, 'zh'],
]
export function idiomaDe(texto, porDefecto = 'es') {
  const t = plegar(texto)
  if (!t) return porDefecto
  for (const [re, id] of IDIOMAS) if (re.test(t)) return id
  return porDefecto
}

export function varianteDe(texto) {
  const t = plegar(texto)
  if (/reverse|rev\b|rh\b|reverso/.test(t)) return 'reverse'
  if (/1st|first|primera/.test(t)) return 'primera'
  if (/holo|foil/.test(t)) return 'holo'
  return 'normal'
}

const palabrasThc = (t) => String(t || '').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').toLowerCase().trim()
export function varianteDeTheHobbyClub(texto) {
  const t = palabrasThc(texto)
  if (/\brh\b|reverse/.test(t)) return 'reverse'
  if (/first edition/.test(t)) return 'primera'
  if (/holofoil|\bholo\b/.test(t)) return 'holo'
  return 'normal'
}
const SELLOS_THC = {
  'league stamp': 'Sello de Liga',
  'winner stamp': 'Sello «Winner»',
  'world championships stamp': 'Sello del Mundial',
  'anniversary stamp': 'Sello de aniversario',
  'play pokemon stamp holofoil': 'Sello Play! Pokémon',
  'cardmarket only': 'Versión que solo vende Cardmarket',
  'cardmarket only rh': 'Versión que solo vende Cardmarket',
  'rocket reverse holofoil': 'Reverse del Team Rocket',
  'poke ball reverse holofoil': 'Reverse Poké Ball',
  'cosmos holofoil': 'Holo cósmico',
  'peelable ditto': 'Ditto despegable',
}
export function selloDeTheHobbyClub(texto) {
  const t = palabrasThc(texto)
  if (!t || ['normal', 'holofoil', 'reverse holofoil', 'first edition', 'first edition holofoil', 'unlimited holofoil'].includes(t)) return null
  return SELLOS_THC[t] || `Versión de TheHobbyClub: ${String(texto).trim()}`
}

export function numeroDeTheHobbyClub(texto, cardmarket = null) {
  const t = String(texto || '').trim()
  if (!t || (cardmarket && t === String(cardmarket)) || /^\d{5,}$/.test(t)) return ''
  const i = t.lastIndexOf('-')
  return numeroDe(i > 0 ? t.slice(i + 1) : t)
}

export const nombreSinCorchetes = (n) => String(n || '').replace(/\s*\[[^\]]*\]/g, '').replace(/\s+/g, ' ').trim()

export function gradeoDe(casa, nota) {
  const c = String(casa || '').trim()
  const n = String(nota || '').trim()
  if (!c && !n) return null
  const conocida = c ? CASAS.find((x) => x.id.toLowerCase() === c.toLowerCase() || plegar(x.nombre).startsWith(plegar(c))) : null
  if (conocida && n) return `${conocida.id} ${n}`.slice(0, 20)
  // «PSA 10» en una sola celda, o solo una nota sin casa.
  return (c && n ? `${c} ${n}` : c || n).slice(0, 20) || null
}

// «1,50 €», «$3.20», «3,2» → 3.2. Vacío o raro → null.
export function dineroDe(texto) {
  const t = String(texto || '').replace(/[^\d.,-]/g, '')
  if (!t) return null
  // La coma como decimal si es el último separador («1.234,56» y «1,5»).
  const normal = t.lastIndexOf(',') > t.lastIndexOf('.') ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '')
  const n = Number(normal)
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null
}

// El número impreso en la carta, tal cual, sin el «/198» de detrás.
export function numeroDe(texto) {
  return String(texto || '').trim().split('/')[0].trim()
}

export function numeroComparable(n) {
  const s = String(n ?? '').trim().toLowerCase()
  return s ? s.replace(/\d+/g, (d) => String(Number(d))) : ''
}

export function entradasDe(filas, columnas, { idiomaSiFalta = 'es', origen = null } = {}) {
  const celda = (fila, campo) => (columnas[campo] === undefined ? '' : fila[columnas[campo]] || '')
  const thc = origen === 'TheHobbyClub'
  return filas.map((fila, i) => {
    const cantidad = Math.max(1, Math.min(999, Math.round(Number(celda(fila, 'cantidad')) || 1)))
    const cardmarket = Number(String(celda(fila, 'cardmarket')).replace(/\D/g, '')) || null
    const tiene = plegar(celda(fila, 'tiene'))
    const casaThc = thc && celda(fila, 'casa').trim()
    // TCGplayer pega el número al nombre («Pikachu ex - 063/191»).
    const nombreCrudo = celda(fila, 'nombre').trim().replace(/\s+-\s+[\w-]+\/[\w-]+$/, '')
    return {
      fila: i + 2, // la línea del fichero, con la cabecera en la 1
      id: celda(fila, 'id').trim() || null,
      cardmarket,
      nombre: nombreSinCorchetes(nombreCrudo),
      // El de la fila tal cual, para enseñar lo que no casa como lo escribió.
      nombreOriginal: nombreCrudo,
      set: celda(fila, 'set').trim(),
      codigo: celda(fila, 'codigo').trim(),
      numero: thc ? numeroDeTheHobbyClub(celda(fila, 'numero'), cardmarket) : numeroDe(celda(fila, 'numero')),
      cantidad,
      estado: estadoDe(celda(fila, 'estado')),
      idioma: columnas.idioma === undefined ? idiomaSiFalta : idiomaDe(celda(fila, 'idioma'), idiomaSiFalta),
      // ¿Lo dice el fichero? (1592) Si no, y la carta acaba en el catálogo japonés, es japonesa.
      idiomaDelFichero: columnas.idioma !== undefined && Boolean(String(celda(fila, 'idioma')).trim()),
      variante: thc
        ? varianteDeTheHobbyClub(celda(fila, 'variante'))
        : columnas.variante === undefined && /^(1|true|yes|si|sí|x)$/i.test(celda(fila, 'foil').trim()) ? 'reverse' : varianteDe(celda(fila, 'variante')),
      varianteDada: thc || columnas.variante !== undefined || columnas.foil !== undefined,
      sello: thc ? selloDeTheHobbyClub(celda(fila, 'variante')) : null,
      // TheHobbyClub pone la nota sin casa cuando no está gradeada: sin casa, nada.
      gradeo: thc && !casaThc ? null : gradeoDe(celda(fila, 'casa'), celda(fila, 'gradeo')),
      precio_compra: dineroDe(celda(fila, 'precioCompra')),
      valor_manual: dineroDe(celda(fila, 'valor')),
      notas: celda(fila, 'notas').trim().slice(0, 280) || null,
      destino: columnas.tiene === undefined ? null : tiene === 'have' ? 'coleccion' : tiene === 'missing' ? 'deseo' : 'nada',
      coleccion: celda(fila, 'coleccion').trim() || null,
    }
  })
}

export function clavesDeNombreDeSet(nombre) {
  const base = plegar(nombre).replace(/\s*[—–-]\s*/g, ' - ')
  if (!base) return []
  const claves = new Set([base])
  const sinSerie = base.split(/:\s*|\s-\s/).pop().trim()
  if (sinSerie) claves.add(sinSerie)
  for (const k of [...claves]) {
    claves.add(k.replace(/&/g, 'and'))
    claves.add(k.replace(/\band\b/g, '&'))
  }
  return [...claves].map((k) => k.replace(/\s+/g, ' ').trim()).filter(Boolean)
}

export function indiceDeSets(sets) {
  const porCodigo = new Map()
  const porId = new Map()
  const porNombre = new Map()
  for (const s of sets || []) {
    if (s.tcg_online_code) porCodigo.set(String(s.tcg_online_code).toUpperCase(), s)
    porId.set(String(s.id).toLowerCase(), s)
    for (const n of [s.name, s.name_en]) {
      for (const k of clavesDeNombreDeSet(n)) if (!porNombre.has(k)) porNombre.set(k, s)
    }
  }
  return { porCodigo, porId, porNombre }
}

export function setDeEntrada(entrada, indice) {
  const codigo = entrada.codigo
  if (codigo) {
    const s = indice.porCodigo.get(codigo.toUpperCase()) || indice.porId.get(codigo.toLowerCase())
    if (s) return s
  }
  for (const k of clavesDeNombreDeSet(entrada.set)) {
    const s = indice.porNombre.get(k)
    if (s) return s
  }
  // El código a veces viene EN la columna del set («PAL» en «Set»).
  if (entrada.set) {
    const s = indice.porCodigo.get(entrada.set.toUpperCase()) || indice.porId.get(entrada.set.toLowerCase())
    if (s) return s
  }
  const sinAdicionales = String(entrada.set || '').replace(/\s*:?\s*additionals?\s*$/i, '')
  if (sinAdicionales && sinAdicionales !== entrada.set) return setDeEntrada({ ...entrada, set: sinAdicionales, codigo: '' }, indice)
  return null
}

export function clavesDeNombre(nombre) {
  const t = String(nombre || '')
  const base = plegar(nombreSinCorchetes(t).replace(/\s+lv\.?\s*\d+\b/gi, ''))
  if (!base) return []
  // Con marca, SOLO con ella: «Empoleon [FB]» no es el Empoleon a secas.
  const marcas = [...t.matchAll(/\[([^\]|]{1,4})\]/g)].map((m) => plegar(m[1]))
  return marcas.length ? [...new Set(marcas.map((x) => `${base} ${x}`))] : [base]
}
const casaNombre = (carta, nombre) => {
  const quiero = clavesDeNombre(nombre)
  if (!quiero.length) return false
  return [carta?.name, carta?.name_es, carta?.name_en].some((n) => n && clavesDeNombre(n).some((k) => quiero.includes(k)))
}
export const ataquesDelNombre = (nombre) => [...String(nombre || '').matchAll(/\[([^\]]*\|[^\]]*|[^\]]{5,})\]/g)]
  .flatMap((m) => m[1].split('|'))
  .map((x) => plegar(x))
  .filter(Boolean)

export async function emparejar(entradas, { sets, cartasDeSet, cartaPorId = async () => null, cartasPorCardmarket = async () => new Map(), ataquesDe = async () => new Map(), mercado = 'WEST' }) {
  const indice = indiceDeSets(sets)
  const cache = new Map()
  const cartasDe = async (setId) => {
    if (!cache.has(setId)) cache.set(setId, await cartasDeSet(setId).catch(() => []))
    return cache.get(setId)
  }
  const idsCm = [...new Set(entradas.map((e) => e.cardmarket).filter(Boolean))]
  const porCm = idsCm.length ? await cartasPorCardmarket(idsCm).catch(() => new Map()) : new Map()
  const listas = []
  const perdidas = []
  for (const e of entradas) {
    if (e.destino === 'nada') {
      perdidas.push({ entrada: e, motivo: 'el fichero no dice si la tienes o te falta' })
      continue
    }
    let carta = null
    let variante = e.variante
    let via = ''
    let motivo = ''
    const set = setDeEntrada(e, indice)
    const delCm = e.cardmarket ? porCm.get(e.cardmarket) || [] : []
    if (delCm.length) {
      const ids = [...new Set(delCm.map((x) => x.carta.id))]
      const puntua = (id) => {
        const c = delCm.find((x) => x.carta.id === id).carta
        return (set && c.set_id === set.id ? 4 : 0) + (casaNombre(c, e.nombreOriginal || e.nombre) ? 2 : 0) + (/^(tcggo|mano)-/.test(id) ? 0 : 1)
      }
      const elegido = ids.sort((a, b) => puntua(b) - puntua(a) || a.localeCompare(b))[0]
      const suyas = delCm.filter((x) => x.carta.id === elegido)
      carta = suyas[0].carta
      const versiones = suyas.map((x) => x.variante).filter(Boolean)
      if (versiones.length && !versiones.includes(e.variante) && !suyas.some((x) => !x.variante)) variante = versiones[0]
      via = 'cardmarket'
    }
    if (!carta && e.id) {
      carta = await cartaPorId(e.id).catch(() => null)
      if (carta) via = 'id'
    }
    if (!carta) {
      if (!set) motivo = e.set || e.codigo ? `no conozco la expansión «${e.set || e.codigo}»` : 'sin expansión'
      else if (!e.numero) {
        const delSet = e.nombre ? await cartasDe(set.id) : []
        let suyas = delSet.filter((c) => casaNombre(c, e.nombreOriginal || e.nombre))
        const corto = String(e.nombreOriginal || e.nombre || '').split(' - ')[0]
        if (!suyas.length && corto !== (e.nombreOriginal || e.nombre)) suyas = delSet.filter((c) => casaNombre(c, corto))
        if (suyas.length > 1 && new Set(suyas.map((c) => numeroComparable(c.local_id))).size === 1) {
          suyas = [suyas.find((c) => !/^(tcggo|mano)-/.test(c.id)) || suyas[0]]
        }
        const ataques = ataquesDelNombre(e.nombreOriginal)
        if (suyas.length > 1 && ataques.length) {
          const suyos = await ataquesDe(suyas.map((c) => c.id)).catch(() => new Map())
          const casan = suyas.filter((c) => {
            const de = (suyos.get(c.id) || []).map((x) => plegar(x))
            return de.length && ataques.every((a) => de.includes(a))
          })
          if (casan.length === 1) suyas = casan
        }
        if (suyas.length > 1 && e.sello && suyas.every((c) => c.category && !['Pokemon', 'Pokémon'].includes(c.category))) {
          const n = (c) => {
            const x = parseInt(String(c.local_id || '').replace(/^\D+/, ''), 10)
            return Number.isFinite(x) ? x : Infinity
          }
          suyas = [[...suyas].sort((a, b) => n(a) - n(b))[0]]
        }
        if (suyas.length === 1) {
          carta = suyas[0]
          via = 'nombre'
        } else motivo = suyas.length ? `en ${set.name || set.id} hay ${suyas.length} cartas que se llaman así y no trae número` : 'sin número'
      } else {
        const quiero = numeroComparable(e.numero)
        const suyas = await cartasDe(set.id)
        carta = suyas.find((c) => numeroComparable(c.local_id) === quiero) || null
        if (carta) via = 'numero'
        else motivo = `en ${set.name || set.id} no hay ninguna carta con el número ${e.numero}`
      }
    }
    if (!carta) {
      if (e.idioma === 'ja' && mercado !== 'JP') motivo = 'es japonesa: en «Catálogo», elige «Según el idioma» o «Japonés»'
      perdidas.push({ entrada: e, motivo })
      continue
    }
    // El nombre, si viene, solo AVISA: puede ser el mismo en otro idioma.
    const nombreCasa = !e.nombre || casaNombre(carta, e.nombreOriginal || e.nombre)
    const notas = e.notas || (e.sello && via !== 'cardmarket' ? e.sello : null)
    listas.push({
      entrada: e,
      carta,
      nombreCasa,
      via,
      destino: e.destino || null,
      linea: {
        card_id: carta.id,
        market: carta.market || mercado,
        idioma: e.idioma,
        estado: e.estado,
        variante,
        cantidad: e.cantidad,
        gradeo: e.gradeo,
        valor_manual: e.valor_manual,
        precio_compra: e.precio_compra,
        notas,
      },
    })
  }
  return { listas, perdidas }
}

// En qué catálogo se busca cada línea (1592, Mikel: «tengo tanto español como
// japonés… sin tener que cambiar la región»). `modo`: 'auto' (por su idioma: la
// japonesa en el japonés, el resto en el occidental), 'WEST' o 'JP' (todas ahí).
export const mercadoDeEntrada = (e, modo = 'auto') => (modo === 'WEST' || modo === 'JP' ? modo : e?.idioma === 'ja' ? 'JP' : 'WEST')

// Si en su catálogo no se conoce la expansión (o es japonesa y se buscó en el
// occidental), se prueba en el otro: un CSV no siempre trae bien el idioma.
export const merecePorElOtro = (perdida) => /^(no conozco la expansión|es japonesa)/.test(perdida?.motivo || '')

export function juntarLineas(lineas) {
  const porClave = new Map()
  for (const l of lineas || []) {
    const k = [l.card_id, l.market, l.idioma, l.estado, l.variante, l.gradeo || ''].join('|')
    const ya = porClave.get(k)
    if (ya) ya.cantidad = Math.min(999, (Number(ya.cantidad) || 1) + (Number(l.cantidad) || 1))
    else porClave.set(k, { ...l })
  }
  return [...porClave.values()]
}

export function destinoDe(item, elegido = 'coleccion') {
  if (elegido === 'deseo' || item?.destino === 'deseo') return 'deseo'
  return elegido === 'cambio' ? 'cambio' : 'coleccion'
}

export function deseosDeImportar(items, ya = []) {
  const clave = (d) => [d.card_id, d.idioma || '', d.variante || ''].join('|')
  const vistos = new Set((ya || []).map(clave))
  const out = []
  for (const { linea: l, entrada: e } of items || []) {
    const d = { card_id: l.card_id, idioma: l.idioma || null, variante: e?.varianteDada === false ? null : l.variante || null }
    if (vistos.has(clave(d))) continue
    vistos.add(clave(d))
    out.push(d)
  }
  return out
}

// ── 5. Y al revés: exportar ──

const CABECERA_EXPORT = ['Id', 'Carta', 'Expansión', 'Código', 'Número', 'Idioma', 'Estado', 'Versión', 'Cantidad', 'Gradeo', 'Tu valor (€)', 'Lo que pagaste (€)', 'Notas']

function celdaCsv(v) {
  const s = v === null || v === undefined ? '' : String(v)
  return /[",\n\r;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function exportarCsv(lineas, cartaDe) {
  const filas = [CABECERA_EXPORT]
  for (const l of lineas || []) {
    const c = cartaDe(l) || {}
    filas.push([
      l.card_id,
      nombreDeCarta(c) || '',
      c.tcg_sets?.name || c.tcg_sets?.name_en || c.set_id || '',
      c.tcg_sets?.tcg_online_code || '',
      c.local_id || '',
      l.idioma || '',
      l.estado || '',
      l.variante || 'normal',
      l.cantidad ?? 1,
      l.gradeo || '',
      l.valor_manual ?? '',
      l.precio_compra ?? '',
      l.notas || '',
    ])
  }
  return filas.map((f) => f.map(celdaCsv).join(',')).join('\r\n') + '\r\n'
}
