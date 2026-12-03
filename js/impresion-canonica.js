import { rangoDeCarta } from './rareza-escala.js'

export function ordenDeNumero(localId) {
  const s = String(localId ?? '').trim()
  return /^\d+$/.test(s) ? [0, Number(s), s] : [1, Number.POSITIVE_INFINITY, s.toUpperCase()]
}

function compararNumeros(a, b) {
  const [ga, na, sa] = ordenDeNumero(a)
  const [gb, nb, sb] = ordenDeNumero(b)
  if (ga !== gb) return ga - gb
  if (na !== nb) return na - nb
  return sa < sb ? -1 : sa > sb ? 1 : 0
}

export function fueraDeLaColeccion(carta, oficiales) {
  const [grupo, n] = ordenDeNumero(carta?.local_id)
  const tope = Number(oficiales) || 0
  if (!tope) return false
  return grupo === 1 || n > tope
}

const ataquesDe = (c) =>
  (Array.isArray(c?.attacks) ? c.attacks : [])
    .map((a) => String(a?.name || '').trim().toLowerCase())
    .filter(Boolean)
    .join('|')

const esPokemon = (c) => /^pok/i.test(String(c?.category || ''))

export function mismaCarta(a, b) {
  if (!a || !b || !a.name_key || a.name_key !== b.name_key) return false
  if (!esPokemon(a) && !esPokemon(b)) return true
  const [x, y] = [ataquesDe(a), ataquesDe(b)]
  return Boolean(x) && x === y
}

export function impresionBase(carta, delSet, oficiales) {
  if (!carta || !fueraDeLaColeccion(carta, oficiales)) return carta
  const candidatas = (delSet || []).filter(
    (c) => c.set_id === carta.set_id && c.id !== carta.id && !fueraDeLaColeccion(c, oficiales) && mismaCarta(c, carta)
  )
  if (!candidatas.length) return carta
  return [...candidatas].sort((a, b) => compararNumeros(a.local_id, b.local_id))[0]
}

export function esColeccionDePromos(setId, codigo = '') {
  const c = String(codigo || '').toUpperCase()
  return /^PR-/.test(c) || /^(SVP|MEP|SWSHP|SMP|XYP|BWP|SP)$/.test(c) || /(^|[a-z])p$/i.test(String(setId || ''))
}

export function juntarReimpresiones(entradas, codigoDeSet = () => '') {
  const grupos = []
  for (const e of entradas || []) {
    const g = e.carta ? grupos.find((x) => x.some((o) => o.carta && (o.carta.id === e.carta.id || mismaCarta(o.carta, e.carta)))) : null
    if (g) g.push(e)
    else grupos.push([e])
  }
  return grupos.map((g) => {
    if (g.length === 1) return g[0]
    const elegida = [...g].sort((a, b) => {
      const pa = esColeccionDePromos(a.carta?.set_id, codigoDeSet(a.carta?.set_id)) ? 1 : 0
      const pb = esColeccionDePromos(b.carta?.set_id, codigoDeSet(b.carta?.set_id)) ? 1 : 0
      if (pa !== pb) return pa - pb
      return (Number(b.n) || 0) - (Number(a.n) || 0) || g.indexOf(a) - g.indexOf(b)
    })[0]
    return { ...elegida, n: g.reduce((s, x) => s + (Number(x.n) || 0), 0), juntadas: g.length }
  })
}

const RANGO_DE_PROMO = 3.5
const limpio = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()

const esDePocket = (c) => /^(P-[A-Z]|[AB]\d+[a-z]?)$/.test(String(c?.set_id || ''))

const esPromo = (c) => /^promo$/i.test(String(c?.rarity_en || c?.rarity || '').trim()) || esColeccionDePromos(c?.set_id)
const tieneImagen = (c) => Boolean(c?.image_path || c?.image_scrydex || c?.image_tcggo)
const nombresDe = (c) => new Set([c?.name_key, limpio(c?.name), limpio(c?.name_es)].filter(Boolean))

function formaDeJuego(c) {
  const ataques = Array.isArray(c?.attacks) ? c.attacks : null
  if (!ataques?.length) return ''
  return `${Number(c.hp) || 0}·${ataques.map((a) => `${(a?.cost || []).length}:${String(a?.damage ?? '').replace(/\D/g, '')}`).join('|')}`
}

export function mismaCartaEntreIdiomas(a, b) {
  if (!a || !b) return false
  const A = nombresDe(a)
  if (![...nombresDe(b)].some((n) => A.has(n))) return false
  if (![a, b].some(esPokemon)) return true
  if (mismaCarta(a, b)) return true
  const forma = formaDeJuego(a)
  return forma !== '' && forma === formaDeJuego(b)
}

export function impresionMasComun(carta, candidatas, { legales = [], fechaDeSet = () => '', codigoDeSet = () => '' } = {}) {
  if (!carta) return carta
  const rango = (c) => (esPromo(c) ? RANGO_DE_PROMO : rangoDeCarta(c))
  const marca = (c) => String(c.regulation_mark || '')
  const legal = (c) => legales.includes(marca(c))
  const propia = rango(carta)
  const sinImagen = !tieneImagen(carta)
  const mejores = (candidatas || []).filter((c) => {
    if (!c || c.id === carta.id || !tieneImagen(c) || esDePocket(c)) return false
    if (esPromo(c) && !esPromo(carta)) return false
    if (legal(carta) && !legal(c)) return false
    if (marca(carta) && !marca(c)) return false
    if (codigoDeSet(carta.set_id) && !codigoDeSet(c.set_id)) return false
    const r = rango(c)
    if (r == null || !mismaCartaEntreIdiomas(c, carta)) return false
    // Si la propia no se sabe, solo se cambia la que no tiene dibujo.
    return propia == null ? sinImagen : r < propia || (sinImagen && r <= propia)
  })
  if (!mejores.length) return carta
  return [...mejores].sort((a, b) => {
    if (rango(a) !== rango(b)) return rango(a) - rango(b)
    const sa = a.set_id === carta.set_id ? 0 : 1
    const sb = b.set_id === carta.set_id ? 0 : 1
    if (sa !== sb) return sa - sb
    const la = legal(a) ? 0 : 1
    const lb = legal(b) ? 0 : 1
    if (la !== lb) return la - lb
    if (marca(a) !== marca(b)) return marca(b).localeCompare(marca(a))
    const fa = String(fechaDeSet(a.set_id) || '')
    const fb = String(fechaDeSet(b.set_id) || '')
    if (fa !== fb) return fb.localeCompare(fa)
    return compararNumeros(a.local_id, b.local_id)
  })[0]
}
