// LOS ÁLBUMES DE UNA TIENDA (1746), sus datos: las funciones de la web (supabase-migration-1745) con las mismas cuentas
// (js/tienda-albumes-puro.js). Van bajo la clave de «lo tuyo de tienda», así que una venta, que relee todo eso, también
// vacía el hueco en el álbum que tengas abierto.
import { Alert } from 'react-native'
import { useInfiniteQuery, useQuery, keepPreviousData } from '@tanstack/react-query'
import { cliente, lanzar } from '../base/datos'
import { supabase } from '../base/supabase'
import { avisar } from '../base/avisar'
import { usarYo } from '../base/sesion'
import { vibrar } from '../piezas/Toque'
import { conDibujo, llamar, mensajeDe, releer, usarPlan } from './datos'
import { ALBUMES_GRATIS, casarHoja, ocupa, ordenarPara } from '../../../js/tienda-albumes-puro.js'
import { puede } from '../../../js/tienda-plan-puro.js'

const K = 'tienda-mia'
const claveDe = (yo, id) => [K, yo, 'album', id]

export function usarAlbumesMios(si = true) {
  const yo = usarYo()
  return useQuery({ queryKey: [K, yo, 'albumes'], enabled: Boolean(yo && si), queryFn: async () => {
    const d = await llamar('tienda_albumes_lista')
    const M = await conDibujo(d.albumes.map((x) => x.muestra?.[0]).filter(Boolean))
    return { ...d, albumes: d.albumes.map((x) => ({ ...x, carta: M.find((m) => m.id === x.muestra?.[0]?.id)?.carta })) }
  } })
}
export function usarAlbumMio(id) {
  const yo = usarYo()
  return useQuery({ queryKey: claveDe(yo, id), queryFn: async () => { const d = await llamar('tienda_album_abrir', { p_album: id }); return d ? { ...d, huecos: await conDibujo(d.huecos) } : null } })
}
// Lo que se puede meter: las del stock que no están en ningún álbum o, si se pide, todas.
export function usarCandidatas(q, todas, si) {
  const yo = usarYo()
  return useInfiniteQuery({
    queryKey: [K, yo, 'album-candidatas', q, todas], enabled: Boolean(si), placeholderData: keepPreviousData, initialPageParam: 0,
    getNextPageParam: (u, P) => { const n = P.reduce((a, x) => a + x.filas.length, 0); return u.filas.length && n < u.total ? n : undefined },
    queryFn: async ({ pageParam }) => { const d = await llamar('tienda_album_candidatas', { p_q: q || null, p_todas: todas, p_orden: 'recientes', p_desde: pageParam, p_cuantas: 60 }); return { ...d, filas: await conDibujo(d.filas || []) } },
  })
}
// En qué hueco están estas líneas. Sin la migración no hay función: no hay álbumes y no se dice nada.
export function usarSitios(ids) {
  const yo = usarYo(); const L = [...new Set((ids || []).filter(Boolean))].sort()
  return useQuery({ queryKey: [K, yo, 'album-sitios', L.join()], enabled: L.length > 0, staleTime: 0, queryFn: async () => { const r = await supabase.rpc('tienda_album_sitios', { p_stock: L }); return r.error || !Array.isArray(r.data) ? [] : conDibujo(r.data) } })
}

// ¿Cabe otro? Uno lo tiene cualquiera; sin límite, desde Puesto. Sin saber el plan, sí.
export function usarCabeOtro() {
  const L = usarAlbumesMios().data?.albumes; const plan = usarPlan().data?.plan
  return () => {
    if ((L?.length || 0) < ALBUMES_GRATIS || !plan || puede(plan, 'albumes')) return true
    vibrar('mal'); Alert.alert('Tu plan trae un álbum', 'Desde el plan Puesto puedes tener todos los que quieras. El que ya tienes sigue igual.'); return false
  }
}

export async function crearAlbum(yo, { nombre, tapa = 'azul', rejilla = '3x3' }) {
  return lanzar(await supabase.from('tienda_albumes').insert({ tienda_id: yo, nombre: nombre.trim().slice(0, 80), tapa, rejilla }).select('id').single()).id
}
export const meterEn = async (album, ids, { nueva = false, posiciones = null } = {}) => llamar('tienda_album_meter', { p_album: album, p_stock: ids, p_pagina_nueva: nueva, p_posiciones: posiciones })

// Las cartas de un «Dónde está» pasan a su álbum, por número de colección.
export async function meterLasDe(sitio, album) {
  const suyas = []
  for (let desde = 0; ; desde += 300) {
    const d = await llamar('tienda_album_candidatas', { p_q: sitio, p_todas: false, p_orden: 'numero', p_desde: desde, p_cuantas: 300 })
    suyas.push(...d.filas.filter((f) => String(f.ubicacion || '').trim() === sitio))
    if (!d.filas.length || desde + d.filas.length >= d.total) break
  }
  const ids = ordenarPara(suyas, 'numero').map((f) => f.id)
  for (let i = 0; i < ids.length; i += 500) await meterEn(album, ids.slice(i, i + 500))
  return ids.length
}

export function usarCambiarAlbumMio(id) {
  const yo = usarYo(); const clave = claveDe(yo, id)
  const pintar = (f) => cliente.setQueryData(clave, (x) => x && f(x))
  const falla = (e, x) => { vibrar('mal'); avisar(mensajeDe(e, x), 'error'); releer() }
  return {
    // Se ve ya; si la base dice que no, vuelve.
    mover: async (de, a) => { if (de === a) return; vibrar('bien'); pintar((x) => ({ ...x, huecos: x.huecos.map((h) => (h.posicion === de ? { ...h, posicion: a } : h.posicion === a ? { ...h, posicion: de } : h)) })); try { await llamar('tienda_album_mover', { p_album: id, p_de: de, p_a: a }) } catch (e) { falla(e, 'No se ha podido mover') } },
    sacar: async (h) => { vibrar('golpe'); pintar((x) => ({ ...x, huecos: x.huecos.filter((y) => y.id !== h.id) })); const r = await supabase.from('tienda_album_huecos').delete().eq('stock_id', h.id); if (r.error) falla(r.error, 'No se ha podido sacar'); else releer() },
    guardar: async (c, dicho) => { pintar((x) => ({ ...x, ...c })); const r = await supabase.from('tienda_albumes').update({ ...c, updated_at: new Date().toISOString() }).eq('id', id).select('id'); if (r.error || !r.data?.length) return falla(r.error || {}, 'No se ha podido guardar'); releer(); if (dicho) avisar(dicho) },
    borrar: async () => { const r = await supabase.from('tienda_albumes').delete().eq('id', id); if (r.error) { falla(r.error, 'No se ha podido borrar'); return false } vibrar('bien'); releer(); avisar('Álbum borrado. Sus cartas siguen en tu stock'); return true },
  }
}

// Una página de verdad, leída con la cámara: cada carta, a su hueco. Lo que ya está en su sitio no se toca, y un hueco con
// OTRA carta tampoco: la foto puede ser de una página que en PokeDoc va por otro lado, y quitar no se deshace solo.
export async function ponerPagina(yo, album, base, leidas) {
  const a = await llamar('tienda_album_abrir', { p_album: album.id }); if (!a) throw new Error('Ese álbum ya no está')
  const S = lanzar(await supabase.from('tienda_stock').select('id,card_id,market,idioma,variante,unidades').eq('tienda_id', yo).in('card_id', [...new Set(leidas.map((h) => h.card_id))]).gt('unidades', 0).limit(1000))
  const en = new Map(a.huecos.filter(ocupa).map((h) => [h.posicion, h])); const igual = (h, x) => x && x.card_id === h.card_id && x.market === h.market
  const quietas = new Set(leidas.filter((h) => igual(h, en.get(base + h.i))).map((h) => en.get(base + h.i).id))
  const { puestas, faltan } = casarHoja(leidas.filter((h) => !igual(h, en.get(base + h.i))), S.filter((l) => !quietas.has(l.id)))
  const mueven = new Set(puestas.map((x) => x.id)), libre = (x) => { const o = en.get(base + x.i); return !o || mueven.has(o.id) }
  const van = puestas.filter(libre)
  if (van.length) { await meterEn(album.id, van.map((x) => x.id), { posiciones: van.map((x) => base + x.i) }); releer() }
  // Una segunda copia de una que ya está en su hueco no falta: va en el mismo.
  const sobran = S.filter((l) => quietas.has(l.id)).map((l) => ({ ...l, unidades: l.unidades - 1 })), otra = (h) => { const l = sobran.find((y) => igual(h, y) && y.unidades > 0); if (l) l.unidades--; return Boolean(l) }
  return { puestas: van.length, ocupados: puestas.length - van.length, faltan: faltan.filter((h) => !otra(h) && !en.get(base + h.i)) }
}
