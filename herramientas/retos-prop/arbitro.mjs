import fs from 'fs'
import { xpDe } from '/home/user/pingu/js/retos-xp.js'
export const D = JSON.parse(fs.readFileSync(new URL('./datos.json', import.meta.url)))
const T = { tcg_cards: D.cartas, tcg_sets: D.cartas.map((c) => ({ ...c.tcg_sets, market: 'WEST' })) }
const RESPUESTAS_DE_RETOS = new Set(['carta', 'caro', 'silueta', 'ordena', 'expansion', 'parejas'])
function retoInicial(juego, dia, f) {
  const base = { dia }
  if (juego === 'carta') return { ...base, intentos: [], acertada: false }
  if (juego === 'caro') return { ...base, respuestas: [] }
  if (juego === 'silueta') return { ...base, elegidos: [], acertada: false }
  if (juego === 'ordena') return { ...base, intentos: [], acertada: false }
  if (juego === 'expansion') return { ...base, elegidas: [], tira: [] }
  return { ...base, movimientos: 0, hechas: [], tira: [], abierta: null, mesa: f?.mesa || [0, 1, 2, 3, 4, 5, 5, 4, 3, 2, 1, 0] }
}
function retoTerminado(juego, e) {
  if (e.cerrada) return true
  if (juego === 'carta') return Boolean(e.acertada) || e.intentos.length >= 6
  if (juego === 'caro') return e.respuestas.length >= 5
  if (juego === 'silueta') return Boolean(e.acertada) || e.elegidos.length - (e.acertada ? 1 : 0) >= 3
  if (juego === 'ordena') return Boolean(e.acertada) || e.intentos.length >= 3
  if (juego === 'expansion') return e.elegidas.length >= 5
  return e.hechas.length >= 6
}
const errorDeReto = (m) => Object.assign(new Error(`reto: ${m}`), { reto: true })
function ordenaBien(precios, orden) {
  const bueno = Object.keys(precios).sort((a, b) => precios[a] - precios[b] || (a < b ? -1 : 1))
  return orden.map((k, i) => k === bueno[i])
}
async function retoMover(juego, f, e, j) {
  const d = f.datos || {}
  if (retoTerminado(juego, e)) throw errorDeReto('esta partida ya está acabada')
  e = JSON.parse(JSON.stringify(e))
  if (juego === 'carta') {
    const { compararDetallado } = await import('/home/user/pingu/js/carta-del-dia.js')
    const { mismaFamilia } = await import('/home/user/pingu/js/familias-pokemon.js')
    const g = T.tcg_cards.find((c) => c.id === j.carta && (c.market || 'WEST') === 'WEST')
    if (!g) throw errorDeReto('esa carta no está en el catálogo')
    const set = T.tcg_sets.find((x) => x.id === g.set_id && (x.market || 'WEST') === 'WEST') || g.tcg_sets || {}
    const det = compararDetallado({ ...g, tcg_sets: set }, f.respuesta, { familia: mismaFamilia })
    e.intentos.push({ id: g.id, det })
    if (det.nombre.estado === 'si') e.acertada = true
    return { e, eco: { det } }
  }
  if (juego === 'caro') {
    if (!['mas', 'menos'].includes(j.respuesta)) throw errorDeReto('respuesta desconocida')
    const n = e.respuestas.length
    const a = d.precios[n]
    const b = d.precios[n + 1]
    const bien = (j.respuesta === 'mas' && b > a) || (j.respuesta === 'menos' && b < a)
    e.respuestas.push(bien)
    return { e, eco: { bien, precio: b } }
  }
  if (juego === 'silueta') {
    if (!d.opciones.includes(j.dex)) throw errorDeReto('esa opción no está')
    if (e.elegidos.includes(j.dex)) throw errorDeReto('esa ya la has dicho')
    e.elegidos.push(j.dex)
    const bien = j.dex === d.buena
    if (bien) e.acertada = true
    return { e, eco: { bien } }
  }
  if (juego === 'ordena') {
    const ks = Object.keys(d.precios)
    if (!Array.isArray(j.orden) || j.orden.length !== ks.length || new Set(j.orden).size !== ks.length || j.orden.some((k) => !ks.includes(k))) throw errorDeReto('ese orden no vale')
    const bien = ordenaBien(d.precios, j.orden)
    e.intentos.push(j.orden)
    if (bien.every(Boolean)) e.acertada = true
    return { e, eco: { bien } }
  }
  if (juego === 'expansion') {
    const n = e.elegidas.length
    if (!d.opciones?.[n]?.includes(j.set)) throw errorDeReto('esa expansión no está entre las de esta carta')
    const bien = j.set === d.buenas[n]
    e.elegidas.push(j.set)
    e.tira.push(bien)
    return { e, eco: { bien, buena: d.buenas[n] } }
  }
  const k = Number(j.hueco)
  if (!(k >= 0 && k <= 11)) throw errorDeReto('ese hueco no existe')
  const carta = e.mesa[k]
  if (e.hechas.includes(carta)) throw errorDeReto('esa pareja ya está hecha')
  if (e.abierta == null) { e.abierta = k; return { e, eco: { hueco: k, carta } } }
  if (e.abierta === k) throw errorDeReto('esa ya está vuelta')
  const otro = e.abierta
  const pareja = e.mesa[otro] === carta
  e.abierta = null
  e.movimientos++
  e.tira.push(pareja)
  if (pareja) e.hechas.push(carta)
  return { e, eco: { hueco: k, carta, otro, otraCarta: e.mesa[otro], pareja } }
}
function retoVista(juego, f, e) {
  const d = f.datos || {}
  const fin = retoTerminado(juego, e)
  const { mesa, abierta, cerrada, ...pub } = e
  if (juego === 'carta') {
    const n = e.intentos.length
    const pistas = {}
    ;['era', 'tipo', 'rareza', 'ilustrador', 'inicial'].forEach((k, i) => { if (fin || i < n) pistas[k] = d.pistas?.[k] ?? null })
    return { ...pub, terminada: fin, pistas, foto: fin ? null : d.fotos?.[Math.min(n, 5)] ?? null, respuesta: fin ? d.respuesta?.id : null }
  }
  if (juego === 'caro') return { ...pub, terminada: fin, precios: d.precios.slice(0, e.respuestas.length + 1) }
  if (juego === 'silueta') {
    const fallos = e.elegidos.length - (e.acertada ? 1 : 0)
    return { ...pub, terminada: fin, foto: fin ? null : d.fotos?.[Math.min(fallos, 2)] ?? null, buena: fin ? d.buena : null }
  }
  if (juego === 'ordena') return { ...pub, terminada: fin, bien: e.intentos.map((o) => ordenaBien(d.precios, o)), precios: fin ? d.precios : null }
  if (juego === 'expansion') return { ...pub, terminada: fin, buenas: (d.buenas || []).slice(0, e.elegidas.length) }
  const descubiertas = {}
  e.mesa.forEach((c, h) => { if (e.hechas.includes(c)) descubiertas[h] = c })
  return { ...pub, terminada: fin, descubiertas, abierta: e.abierta != null ? { hueco: e.abierta, carta: e.mesa[e.abierta] } : null }
}
function retoResultado(juego, e) {
  if (juego === 'carta') return { aciertos: e.acertada ? 1 : 0, total: 1, intentos: e.intentos.length, acertada: Boolean(e.acertada) }
  if (juego === 'caro') return { aciertos: e.respuestas.filter(Boolean).length, total: 5, tira: e.respuestas }
  if (juego === 'silueta') return { aciertos: e.acertada ? 1 : 0, total: 1, intentos: e.elegidos.length, acertada: Boolean(e.acertada) }
  if (juego === 'ordena') return { aciertos: e.acertada ? 1 : 0, total: 1, intentos: e.intentos.length, acertada: Boolean(e.acertada) }
  if (juego === 'expansion') return { aciertos: e.tira.filter(Boolean).length, total: 5, tira: e.tira }
  return { aciertos: 6, total: 6, intentos: e.movimientos, acertada: true, tira: e.tira }
}

// La partida va en la ficha, en claro: cada pestaña lleva la suya.
export async function jugar({ p_juego: j, p_dia: dia, p_jugada: jugada, p_ficha: ficha }) {
  const f = D.falsos[j]; let e = null, eco = null
  try { e = JSON.parse(Buffer.from(ficha, 'base64').toString()).e } catch {}
  if (!e) e = retoInicial(j, dia, f)
  if (jugada) ({ e, eco } = await retoMover(j, f, e, jugada))
  const fin = retoTerminado(j, e), r = fin ? retoResultado(j, e) : null
  return { juego: j, dia, cuenta: true, estado: retoVista(j, f, e), eco, ficha: Buffer.from(JSON.stringify({ e })).toString('base64'), guardado: fin ? { nuevo: true, xp: xpDe(j, r) } : null }
}
// Las partidas de ejemplo: a medias y acabadas.
export const JUGADAS = {
  carta1: ['carta', [{ carta: 'sv03.5-004' }]], carta2: ['carta', [{ carta: 'sv03.5-004' }, { carta: 'sm9-7' }]], carta3: ['carta', [{ carta: 'sv03.5-004' }, { carta: 'sm9-7' }, { carta: 'sm1-4' }]], cartaF: ['carta', [{ carta: 'sv03.5-004' }, { carta: 'sm9-7' }, { carta: 'sm115-4' }]],
  caro2: ['caro', [{ respuesta: 'mas' }, { respuesta: 'menos' }]], caroF: ['caro', [{ respuesta: 'mas' }, { respuesta: 'menos' }, { respuesta: 'mas' }, { respuesta: 'menos' }, { respuesta: 'menos' }]],
  silueta1: ['silueta', [{ dex: 93 }]], siluetaF: ['silueta', [{ dex: 93 }, { dex: 94 }]],
  ordena1: ['ordena', [{ orden: ['c', 'a', 'b', 'd'] }]], ordenaF: ['ordena', [{ orden: ['c', 'a', 'b', 'd'] }, { orden: ['c', 'b', 'a', 'd'] }]],
  expansion2: ['expansion', [{ set: 'sm115' }, { set: 'sv06' }]], expansionF: ['expansion', [{ set: 'sm115' }, { set: 'sv06' }, { set: 'swsh7' }, { set: 'xy6' }, { set: 'sv03' }]],
  parejas3: ['parejas', [0, 11, 1, 9, 1, 10, 2, 9].map((h) => ({ hueco: h }))], parejasF: ['parejas', [0, 11, 1, 9, 1, 10, 2, 9, 3, 8, 4, 7, 5, 6].map((h) => ({ hueco: h }))],
}
export async function partidaHecha(n) { const [j, L] = JUGADAS[n]; let ficha = null, r; for (const x of L) { r = await jugar({ p_juego: j, p_dia: D.dia, p_jugada: x, p_ficha: ficha }); ficha = r.ficha } return { j, ficha, estado: r.estado, eco: r.eco } }
