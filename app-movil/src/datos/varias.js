// Lo que se hace con varias cartas a la vez (1722). Cada función guarda, y devuelve qué decir y cómo deshacerlo.
import { supabase } from '../base/supabase'
import * as D from '../../../js/mi-coleccion/datos.js'
import { anadirDeseos } from '../../../js/mi-coleccion/cambios.js'
import { bolsilloDe, capacidadDe, conLaCarta, sitioLibre } from '../../../js/mi-coleccion/album-sitio.js'

const trozos = (L, n = 120) => Array.from({ length: Math.ceil(L.length / n) }, (_, i) => L.slice(i * n, i * n + n))
const bien = ({ error }) => { if (error) throw D.traducir(error) }
export const plural = (n, una, varias) => `${n} ${n === 1 ? una : varias}`
const clave = (l) => [l.market || 'WEST', l.card_id, l.idioma, l.estado, l.variante || 'normal'].join('|')

// La misma dos veces (dos deseos de una carta) entra como una línea con dos copias.
export const juntar = (F) => [...F.reduce((m, f) => { const k = clave(f), ya = m.get(k); return m.set(k, ya ? { ...ya, cantidad: ya.cantidad + f.cantidad } : { ...f }) }, new Map()).values()]
export async function anadirLas(yo, filas) {
  const F = juntar(filas), de = new Map(F.map((f) => [clave(f), f.cantidad])), hechas = [], tachados = []
  const deshacer = async () => {
    const fuera = [], bajan = []
    for (const l of hechas) { const queda = (Number(l.cantidad) || 1) - (de.get(clave(l)) || 1); queda > 0 ? bajan.push([l.id, queda, Math.min(l.cambio || 0, queda)]) : fuera.push(l.id) }
    for (const T of trozos(fuera)) bien(await supabase.from('user_collection').delete().eq('user_id', yo).in('id', T))
    for (const [id, cantidad, cambio] of bajan) await D.actualizar(id, { cantidad, cambio })
    await volverAQuerer(yo, tachados)
  }
  try {
    for (const market of new Set(F.map((f) => f.market || 'WEST'))) for (const T of trozos(F.filter((f) => (f.market || 'WEST') === market))) { const r = await D.anadirVarias(yo, T.map(({ market: _, ...f }) => f), market); hechas.push(...r.map((l) => ({ market, ...l }))); tachados.push(...D.deseosTachadosPor(r)) }
  } catch (e) { if (hechas.length) e.message = `Se han añadido ${hechas.length} de ${F.length}. ${e.message}`; throw e }
  const n = F.reduce((s, f) => s + f.cantidad, 0)
  return { texto: `${plural(n, 'carta añadida', 'cartas añadidas')}${tachados.length ? ` · ${plural(tachados.length, 'sale', 'salen')} de Quiero` : ''}`, deshacer }
}
const volverAQuerer = async (yo, L) => { for (const T of trozos(L)) bien(await supabase.from('user_wants').insert(T.map((d) => ({ user_id: yo, card_id: d.card_id, idioma: d.idioma || null, ...(d.variante ? { variante: d.variante } : {}), ...(d.notas ? { notas: d.notas } : {}), ...(d.prioridad ? { prioridad: d.prioridad } : {}), ...(d.created_at ? { created_at: d.created_at } : {}) })))) }
const quitarDeseos = async (yo, L) => { for (const T of trozos(L)) bien(await supabase.from('user_wants').delete().eq('user_id', yo).in('id', T.map((d) => d.id))) }
export async function quererLas(yo, cartas) {
  const r = await anadirDeseos(yo, [...new Set(cartas.map((c) => c.id))].map((card_id) => ({ card_id })))
  return r.length ? { texto: `${r.length} en Quiero`, deshacer: () => quitarDeseos(yo, r) } : { texto: 'Ya las tenías en Quiero' }
}
export async function dejarDeQuererLas(yo, deseos) { await quitarDeseos(yo, deseos); return { texto: `${plural(deseos.length, 'quitada', 'quitadas')} de Quiero`, deshacer: () => volverAQuerer(yo, deseos) } }

const ponerCambio = async (yo, L) => { const por = new Map(); for (const [id, n] of L) por.set(n, [...(por.get(n) || []), id]); for (const [cambio, ids] of por) for (const T of trozos(ids)) bien(await supabase.from('user_collection').update({ cambio }).eq('user_id', yo).in('id', T)) }
export async function darLas(yo, lineas, sinTener = 0) {
  const L = lineas.filter((l) => !(l.cambio > 0)); await ponerCambio(yo, L.map((l) => [l.id, 1]))
  return { texto: `${plural(L.length, 'carta', 'cartas')} en lo que das${sinTener ? ` · ${sinTener} no ${sinTener === 1 ? 'la tienes' : 'las tienes'}` : ''}`, deshacer: () => ponerCambio(yo, L.map((l) => [l.id, 0])) }
}
export async function dejarDeDarLas(yo, lineas) { await ponerCambio(yo, lineas.map((l) => [l.id, 0])); return { texto: `Ya no das ${plural(lineas.length, 'carta', 'cartas')}`, deshacer: () => ponerCambio(yo, lineas.map((l) => [l.id, l.cambio])) } }

// Una copia de cada una. Lo que se borra vuelve entero al deshacer: tu precio, tu nota y su fecha.
const ENTERA = ['card_id', 'market', 'idioma', 'estado', 'variante', 'cantidad', 'cambio', 'gradeo', 'valor_manual', 'precio_compra', 'notas', 'created_at']
export async function quitarLas(yo, lineas) {
  const fuera = lineas.filter((l) => !(l.cantidad > 1)), bajan = lineas.filter((l) => l.cantidad > 1)
  for (const T of trozos(fuera)) bien(await supabase.from('user_collection').delete().eq('user_id', yo).in('id', T.map((l) => l.id)))
  for (const l of bajan) await D.actualizar(l.id, { cantidad: l.cantidad - 1, cambio: Math.min(l.cambio || 0, l.cantidad - 1) })
  return { texto: plural(lineas.length, 'copia quitada', 'copias quitadas'), deshacer: async () => {
    for (const T of trozos(fuera)) bien(await supabase.from('user_collection').insert(T.map((l) => ({ user_id: yo, ...Object.fromEntries(ENTERA.filter((k) => l[k] !== undefined).map((k) => [k, l[k]])) }))))
    for (const l of bajan) await D.actualizar(l.id, { cantidad: l.cantidad, cambio: l.cambio || 0 })
  } }
}
// Al álbum: primero los huecos y luego al final. La que ya está no se repite.
export function llenarAlbum(album, cartas) {
  const k = (id, m) => `${id}|${m || 'WEST'}`, C = Array.isArray(album.cartas) ? album.cartas : [], hay = new Set(C.filter((b) => b?.id).map((b) => k(b.id, b.m))), cabe = capacidadDe(album)
  let L = C, entran = 0, estaban = 0, fuera = 0
  for (const c of cartas) { if (hay.has(k(c.id, c.market))) { estaban++; continue } if (sitioLibre({ ...album, cartas: L }) >= cabe) { fuera++; continue } L = conLaCarta({ ...album, cartas: L }, bolsilloDe(c, c.__variante)); hay.add(k(c.id, c.market)); entran++ }
  return { cartas: L, entran, estaban, fuera }
}
export async function meterLasEnAlbum(id, cartas) {
  const { data: a, error } = await supabase.from('user_albums').select('*').eq('id', id).maybeSingle(); if (error || !a) throw new Error('No se ha podido abrir el álbum')
  const guardar = async (c) => bien(await supabase.from('user_albums').update({ cartas: c, updated_at: new Date().toISOString() }).eq('id', id))
  const r = llenarAlbum(a, cartas); if (r.entran) await guardar(r.cartas)
  return { texto: [r.entran ? `${r.entran} en ${a.nombre}` : null, r.estaban ? `${r.estaban} ya ${r.estaban === 1 ? 'estaba' : 'estaban'}` : null, r.fuera ? `${r.fuera} no ${r.fuera === 1 ? 'cabe' : 'caben'}` : null].filter(Boolean).join(' · '), deshacer: r.entran ? () => guardar(a.cartas || []) : null }
}
