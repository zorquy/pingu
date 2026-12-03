import { normalizeSearch } from '../texto.js'
import { rarezaEs } from '../rarezas-nombres.js'

const EQUIVALE = [
  { suyo: 'normal', nuestro: 'normal', corto: 'N', nombre: 'Normal' },
  { suyo: 'reverse', nuestro: 'reverse', corto: 'RH', nombre: 'Reverse holo' },
  { suyo: 'holo', nuestro: 'holo', corto: 'H', nombre: 'Holo' },
  { suyo: 'firstEdition', nuestro: 'primera', corto: '1.ª', nombre: '1.ª edición' },
]

export const VARIANTE_POR_DEFECTO = 'normal'

const CLASICAS = { 'reverse holo': 'reverse', reverse: 'reverse', 'reverse holofoil': 'reverse', holo: 'holo', holofoil: 'holo', standard: 'normal', normal: 'normal', '1st edition': 'primera', 'first edition': 'primera' }
export function varianteDeEtiqueta(etiqueta) {
  const t = normalizeSearch(String(etiqueta || '')).replace(/\s+/g, ' ').trim()
  if (!t) return 'reverse'
  if (CLASICAS[t]) return CLASICAS[t]
  return t.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'reverse'
}
export const esClasica = (id) => EQUIVALE.some((e) => e.nuestro === id)

const NOMBRES = new Map()
const deId = (id) => String(id || '').split('-').map((p) => (p ? p[0].toUpperCase() + p.slice(1) : p)).join(' ')

const DIBUJOS_ELEGIDOS = new Map()
export const dibujoElegido = (id) => DIBUJOS_ELEGIDOS.get(id) || null

export function pegarVersiones(cartas, filas) {
  const por = new Map()
  for (const f of filas || []) {
    if (!f?.card_id) continue
    por.set(f.card_id, (por.get(f.card_id) || []).concat([f]))
    const id = varianteDeEtiqueta(f.etiqueta)
    if (f.etiqueta && !esClasica(id)) NOMBRES.set(id, String(f.etiqueta).trim())
    // El dibujo elegido a mano (934).
    if (f.icono) DIBUJOS_ELEGIDOS.set(id, f.icono)
  }
  for (const c of cartas || []) if (c && por.has(c.id)) c.versiones = por.get(c.id)
  return por
}

export function versionDeVariante(carta, id) {
  const todas = (carta?.versiones || []).filter((f) => varianteDeEtiqueta(f.etiqueta) === id)
  return todas.find((f) => f.imagen) || todas[0] || null
}

export const TODAS = EQUIVALE.slice()

export const SETS_SIN_VERSIONES_TCGGO = new Set(['me04', 'me05'])

export function variantesDeCarta(carta, siNoSeSabe = [EQUIVALE[0]]) {
  const ediciones = edicionesDe(carta)
  if (ediciones.length) return ediciones
  const v = carta?.variants
  const dichas = v && typeof v === 'object' ? EQUIVALE.filter((e) => v[e.suyo] === true) : []
  // Lo que la carta no dice se deduce de su expansión y su rareza (922).
  let base = dichas.length ? dichas : variantesDeducidas(carta) || []
  const deTcggo = (carta?.versiones || []).filter((f) => !f.origen).map((f) => varianteDeEtiqueta(f.etiqueta))
  if (deTcggo.length && !deTcggo.includes('reverse') && !SETS_SIN_VERSIONES_TCGGO.has(String(carta?.set_id || ''))) base = base.filter((e) => e.nuestro !== 'reverse')
  const extras = []
  for (const f of carta?.versiones || []) {
    if (esFilaDeLaCarta(f)) continue
    const id = varianteDeEtiqueta(f.etiqueta)
    if (base.some((e) => e.nuestro === id) || extras.some((e) => e.nuestro === id)) continue
    const e = EQUIVALE.find((x) => x.nuestro === id)
    extras.push(e ? { ...e, clase: f.clase || null } : { suyo: null, nuestro: id, corto: cortoDeVariante(id), nombre: nombreDeVariante(id), clase: f.clase || null })
  }
  if (base.length) return conSuBrillo([...base, ...extras], carta)
  // Si TCGGO la ha mirado (937), ya se sabe: la carta misma y lo que él dé.
  const mirada = (carta?.versiones || []).some(esFilaDeLaCarta)
  const soloNormal = Array.isArray(siNoSeSabe) && siNoSeSabe.length === 1 && siNoSeSabe[0] === EQUIVALE[0]
  if (!extras.length) return mirada || soloNormal ? conSuBrillo([EQUIVALE[0]], carta) : siNoSeSabe
  // Solo versiones de TCGGO: la Standard (la carta misma) existe seguro.
  const sin = !mirada && Array.isArray(siNoSeSabe) && siNoSeSabe.length ? siNoSeSabe : [EQUIVALE[0]]
  const todas = [...sin, ...extras.filter((e) => !sin.some((s) => s.nuestro === e.nuestro))]
  return sin === siNoSeSabe ? todas : conSuBrillo(todas, carta)
}

const RARA_HOLO_DESDE = { WEST: '2023-03-31', JP: '2016-12-09' }
const BRILLA_SIEMPRE_EN = /shiny|secret|ultra|rainbow|illustration|hyper|double|radiant|amazing|prism|gold|full art|gallery|\b(gx|v|vmax|vstar|ex|break|lv\.?x|prime|legend|ace)\b/i
const CONOCIDA = /^(Común|Infrecuente|Rara|Promo|Sin rareza)$|^Rara /
const MECANICA_QUE_BRILLA = /(?:^|[\s-])(EX|GX|V|VMAX|VSTAR|V-UNION|BREAK|LV\.X|LEGEND|Prime)$|\sex$|[◇☆]|^(Radiant|Shining)\s/
function brillaSiempre(carta) {
  const r = rarezaEs(carta?.rarity_en || carta?.rarity)
  if (r && SOLO_HOLO.has(r)) return true
  if (r && !CONOCIDA.test(r)) return BRILLA_SIEMPRE_EN.test(r)
  if (r && r !== 'Promo' && r !== 'Sin rareza') return false
  return MECANICA_QUE_BRILLA.test(String(carta?.name_en || carta?.name || '').trim())
}
export function brillaDeSerie(carta) {
  if (brillaSiempre(carta)) return true
  const r = rarezaEs(carta?.rarity_en || carta?.rarity)
  if (!r) return false
  if (/^Rara Holo\b/.test(r) || (!CONOCIDA.test(r) && /holo/i.test(r))) return true
  if (r !== 'Rara') return false
  const desde = RARA_HOLO_DESDE[carta?.market || 'WEST']
  const dia = String(carta?.tcg_sets?.release_date || carta?.release_date || '').slice(0, 10)
  return Boolean(desde && /^\d{4}-\d{2}-\d{2}$/.test(dia) && dia >= desde)
}
function conSuBrillo(lista, carta) {
  if (!Array.isArray(lista) || !brillaDeSerie(carta)) return lista
  let fuera = lista
  if (fuera.some((e) => e?.nuestro === 'normal') && !fuera.some((e) => e?.nuestro === 'holo')) {
    const holo = EQUIVALE.find((e) => e.nuestro === 'holo')
    fuera = fuera.map((e) => (e?.nuestro === 'normal' ? holo : e))
  } else if (fuera.some((e) => e?.nuestro === 'normal') && !(carta?.variants?.normal === true && carta?.variants?.holo === true)) {
    fuera = fuera.filter((e) => e?.nuestro !== 'normal')
  }
  const reverseDeTcggo = (carta?.versiones || []).some((f) => !f.origen && varianteDeEtiqueta(f.etiqueta) === 'reverse')
  if (brillaSiempre(carta) && fuera.length > 1) {
    const sin = fuera.filter((e) => e?.nuestro !== 'normal' && (reverseDeTcggo || e?.nuestro !== 'reverse'))
    if (sin.length) fuera = sin
  }
  return fuera
}

const RANGO_EDICION = { primera: 0, shadowless: 1, unlimited: 2 }
function edicionesDe(carta) {
  const filas = (carta?.versiones || []).filter((f) => f.origen === 'edicion')
  if (!filas.length) return []
  const vistas = new Set()
  const fuera = []
  const poner = (f) => {
    const id = varianteDeEtiqueta(f.etiqueta)
    if (vistas.has(id)) return
    vistas.add(id)
    const e = EQUIVALE.find((x) => x.nuestro === id)
    fuera.push(e ? { ...e, clase: f.clase || null } : { suyo: null, nuestro: id, corto: cortoDeVariante(id), nombre: nombreDeVariante(id), clase: f.clase || null })
  }
  const rango = (f) => RANGO_EDICION[varianteDeEtiqueta(f.etiqueta)] ?? 9
  for (const f of [...filas].sort((a, b) => rango(a) - rango(b) || Number(b.tcggo_id) - Number(a.tcggo_id))) poner(f)
  for (const f of carta.versiones) {
    if (f.origen === 'edicion' || f.origen === 'foto') continue
    const id = varianteDeEtiqueta(f.etiqueta)
    if (id === 'normal' || id === 'holo') continue
    poner(f)
  }
  return fuera
}

export const esFilaDeLaCarta = (f) => !f?.origen && f?.etiqueta === 'Standard'

export const cuentaParaMaestro = (v) => v?.clase !== 'adicional' && v?.clase !== 'sello'

const SETS_TODO_HOLO = new Set(['30th', '30th-c', 'cel25', 'cel25c', 'cel25cc'])
const SETS_PRIMERA = new Set(['base1', 'base2', 'base3', 'base5', 'gym1', 'gym2', 'neo1', 'neo2', 'neo3', 'neo4'])
const SETS_SIN_REVERSE = new Set([...SETS_PRIMERA, 'base4', 'basep', 'si1'])
// Rarezas que solo se imprimen en holo, en su nombre oficial en español.
const SOLO_HOLO = new Set(['Rara Doble', 'Rara Ultra', 'Rara Ilustración', 'Rara Ilustración Especial', 'Rara Híper', 'Rara Brillante', 'Rara Brillante Ultra', 'Rara Asombrosa', 'Rara Radiante', 'Rara ACE SPEC', 'Rara Ataque Mega', 'Rara Híper Mega', 'Rara Arcoíris', 'Rara Secreta', 'Rara Holo EX', 'Rara Holo GX', 'Rara Holo V', 'Rara Holo VMAX', 'Rara Holo VSTAR', 'Rara Holo LV.X', 'Rara BREAK', 'Rara Prime', 'Rara Prisma Estelar', 'Galería de Entrenadores'])
const SIN_HOLO = new Set(['Común', 'Infrecuente', 'Rara'])
const de = (...ids) => ids.map((id) => EQUIVALE.find((e) => e.nuestro === id))

export function variantesDeducidas(carta) {
  if (!carta) return null
  const set = String(carta.set_id || '')
  if (SETS_TODO_HOLO.has(set)) return de('holo')
  const rareza = rarezaEs(carta.rarity_en || carta.rarity)
  if (rareza && SOLO_HOLO.has(rareza)) return de('holo')
  if ((carta.market || 'WEST') !== 'WEST') return null
  const primera = SETS_PRIMERA.has(set) ? ['primera'] : []
  const reverse = SETS_SIN_REVERSE.has(set) ? [] : ['reverse']
  if (rareza === 'Rara Holo') return de('holo', ...reverse, ...primera)
  if (rareza && SIN_HOLO.has(rareza)) return de('normal', ...reverse, ...primera)
  return null
}

export function seSabenVariantes(carta) {
  const v = carta?.variants
  if (v && typeof v === 'object' && EQUIVALE.some((e) => v[e.suyo] === true)) return true
  return Boolean((carta?.versiones || []).length || variantesDeducidas(carta))
}

export function versionPosible(variante, carta) {
  const v = variante || VARIANTE_POR_DEFECTO
  if (v !== VARIANTE_POR_DEFECTO || !carta || !seSabenVariantes(carta)) return v
  const hay = variantesDeCarta(carta).map((e) => e.nuestro)
  return hay.length && !hay.includes(v) ? varianteDeCarta(carta) : v
}

export function corregirVersionesImposibles(lineas, cartaDe) {
  for (const l of lineas || []) {
    const v = versionPosible(l.variante, cartaDe(l))
    if (v !== (l.variante || VARIANTE_POR_DEFECTO)) l.variante = v
  }
  return lineas
}

export function tieneVarias(carta) {
  return variantesDeCarta(carta).length > 1
}

// El nombre largo de una versión, para el `aria-label` y el `title`.
export function nombreDeVariante(id) {
  return EQUIVALE.find((e) => e.nuestro === id)?.nombre || NOMBRES.get(id) || (id ? deId(id) : 'Normal')
}

export function cortoDeVariante(id) {
  const e = EQUIVALE.find((x) => x.nuestro === id)
  if (e) return e.corto
  return nombreDeVariante(id).split(/\s+/).map((p) => p[0] || '').join('').toUpperCase().slice(0, 3) || 'N'
}

export function varianteDeCarta(carta) {
  const vs = variantesDeCarta(carta)
  return (vs.find((v) => v.nuestro === 'unlimited') || vs[0])?.nuestro || VARIANTE_POR_DEFECTO
}
