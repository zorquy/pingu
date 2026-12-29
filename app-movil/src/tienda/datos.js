// LO TUYO SI ERES UNA TIENDA: el stock, las ventas, la caja, las ofertas… Las mismas funciones de la
// base que usa el panel de la web y las mismas cuentas (js/tiendas-puro.js).
import { useEffect } from 'react'
import { onlineManager, useInfiniteQuery, useMutation, useQuery, keepPreviousData } from '@tanstack/react-query'
import { cliente, lanzar } from '../base/datos'
import { supabase } from '../base/supabase'
import { avisar } from '../base/avisar'
import { dicho } from '../base/red'
import { usarSesion, usarYo } from '../base/sesion'
import { cartasPorClaves } from '../../../js/mi-coleccion/datos.js'
import { cuentaDeCaja, periodoDeHoy, precioQueCuenta, rangoDePeriodo } from '../../../js/tiendas-puro.js'

export const ZONA = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Madrid'
const K = 'tienda-mia'
export const releer = () => cliente.invalidateQueries({ queryKey: [K] })
export const llamar = async (f, a) => lanzar(await supabase.rpc(f, a))
export const mensajeDe = (e, x = 'No se ha podido guardar') => (/PGRST202|schema cache|does not exist|42P01|42703/i.test(`${e?.code} ${e?.message}`) ? 'Falta un paso en la base para esto' : dicho(String(e?.message || x).replace(/^.*?ERROR:\s*/, '')))

// Cada línea, con la carta o el producto para pintarla.
export async function conDibujo(F) {
  const cs = F.filter((x) => x.card_id), ps = [...new Set(F.map((x) => x.product_id).filter(Boolean))]
  const [C, P] = await Promise.all([cs.length ? cartasPorClaves(cs) : new Map(), ps.length ? supabase.from('tcg_products').select('id,name,image').in('id', ps).then((r) => r.data || []) : []])
  return F.map((x) => ({ ...x, carta: x.card_id ? C.get(`${x.card_id}|${x.market || 'WEST'}`) || { id: x.card_id, market: x.market, name: x.nombre } : null, producto: x.product_id ? P.find((p) => p.id === x.product_id) || { id: x.product_id, name: x.nombre } : null }))
}

// Cada oferta con el dibujo de lo suyo y el de sus líneas.
export async function ofertasConDibujo(F) {
  const [O, L] = await Promise.all([conDibujo(F), conDibujo(F.flatMap((o) => (o.lineas || []).map((l) => ({ ...l, de: o.id }))))])
  return O.map((o) => (o.lineas ? { ...o, lineas: L.filter((l) => l.de === o.id) } : o))
}

export function usarStock(filtros, orden = 'recientes') {
  const yo = usarYo()
  return useInfiniteQuery({
    queryKey: [K, yo, 'stock', filtros, orden], placeholderData: keepPreviousData, initialPageParam: 0,
    getNextPageParam: (u, P) => { const n = P.reduce((a, x) => a + x.filas.length, 0); return u.filas.length && n < u.total ? n : undefined },
    queryFn: async ({ pageParam }) => { const d = await llamar('tienda_stock_lista', { p_filtros: filtros, p_orden: orden, p_desde: pageParam, p_cuantas: 60 }); return { ...d, filas: await conDibujo(d.filas || []) } },
  })
}
// Lo que se puede vender ahora mismo: con unidades y ya puesto a la venta. Entero en el móvil, para
// que el mostrador busque al instante y también sin cobertura.
export function usarVendible() {
  const yo = usarYo()
  return useQuery({ queryKey: [K, yo, 'vendible'], staleTime: 30_000, queryFn: async () => {
    const [d, p] = await Promise.all([llamar('tienda_stock_lista', { p_filtros: { unidades: ['una', 'varias'] }, p_orden: 'recientes', p_desde: 0, p_cuantas: 3000 }), supabase.from('tienda_stock').select('id').eq('tienda_id', yo).eq('por_poner', true).limit(1000)])
    const fuera = new Set((p.data || []).map((x) => x.id)); const F = (d.filas || []).filter((x) => !fuera.has(x.id))
    // Las fotos, de cien en cien: con mil líneas, de golpe no caben en la dirección.
    const T = []; for (let i = 0; i < F.length; i += 150) T.push(F.slice(i, i + 150))
    return (await Promise.all(T.map(conDibujo))).flat()
  } })
}
export function usarHoy(periodo) {
  const yo = usarYo(); const p = periodoDeHoy(periodo)
  return { p, ...useQuery({ queryKey: [K, yo, 'hoy', periodo, p.desde], placeholderData: keepPreviousData, queryFn: () => llamar('tienda_hoy', { p_desde: p.desde, p_hasta: p.hasta, p_antes_desde: p.antesDesde, p_antes_hasta: p.antesHasta, p_paso: p.paso, p_zona: ZONA }) }) }
}
// Lo que espera a la tienda. Una tabla que falte cuenta cero: el resto se ve igual.
export function usarPendientes() {
  const yo = usarYo(); const cuenta = (q) => q.then((r) => (r.error ? 0 : r.count || 0), () => 0)
  const de = (t) => supabase.from(t).select('id', { count: 'exact', head: true }).eq('tienda_id', yo)
  return useQuery({ queryKey: [K, yo, 'pendientes'], enabled: Boolean(yo), staleTime: 20_000, refetchInterval: 90_000, queryFn: async () => {
    const [ofertas, fotos, porPoner, lotes, reservas] = await Promise.all([cuenta(de('tienda_ofertas').eq('estado', 'abierta').eq('turno', 'tienda')), cuenta(de('tienda_fotos_pedidas').is('atendida_at', null)), cuenta(de('tienda_stock').eq('por_poner', true).gt('unidades', 0)), cuenta(de('tienda_lotes').eq('estado', 'por_desglosar')), cuenta(de('tienda_reservas'))])
    return { ofertas, fotos, porPoner, lotes, reservas }
  } })
}
export function usarCaja(periodo = 'hoy') {
  const yo = usarYo(); const r = rangoDePeriodo(periodo)
  return useQuery({ queryKey: [K, yo, 'caja', r.desde], queryFn: async () => {
    const entre = (q, f) => (r.desde ? q.gte(f, r.desde).lt(f, r.hasta) : q).order(f, { ascending: false }).limit(1000)
    const [V, C, X] = await Promise.all([
      entre(supabase.from('tienda_ventas').select('*'), 'vendida_el').then(lanzar), entre(supabase.from('tienda_compras').select('*'), 'comprada_el').then(lanzar),
      entre(supabase.from('tienda_cambios').select('*'), 'hecho_el').then((x) => x.data || [], () => []),
    ])
    return { cuenta: cuentaDeCaja(V, C, X), ventas: V, compras: C, cambios: X }
  } })
}
// Lo que has comprado, en los mismos montones que las ventas.
export function usarCompras(periodo, si) {
  const yo = usarYo(); const r = rangoDePeriodo(periodo)
  return useQuery({ queryKey: [K, yo, 'compras', periodo, r.desde], enabled: si, placeholderData: keepPreviousData, queryFn: async () => { const d = await llamar('tienda_compras_lista', { p_filtros: { desde: r.desde, hasta: r.hasta }, p_desde: 0, p_cuantas: 400 }); const F = await conDibujo(d.filas || []); const T = new Map(); for (const f of F) { const g = T.get(f.ticket) || { ticket: f.ticket, el: f.comprada_el, pago: f.pago, cliente: f.cliente, filas: [] }; g.filas.push({ ...f, precio: f.coste }); T.set(f.ticket, g) } return { ...d, tickets: [...T.values()] } } })
}
// Las ventas en montones: cada cobro, con lo que llevaba.
export function usarVentas(periodo) {
  const yo = usarYo(); const r = rangoDePeriodo(periodo)
  return useQuery({ queryKey: [K, yo, 'ventas', periodo, r.desde], placeholderData: keepPreviousData, queryFn: async () => { const d = await llamar('tienda_ventas_lista', { p_filtros: { desde: r.desde, hasta: r.hasta }, p_desde: 0, p_cuantas: 400 }); const F = await conDibujo(d.filas || []); const T = new Map(); for (const f of F) { const g = T.get(f.ticket) || { ticket: f.ticket, el: f.vendida_el, pago: f.pago, donde: f.donde, filas: [] }; g.filas.push(f); T.set(f.ticket, g) } return { ...d, tickets: [...T.values()] } } })
}
export function usarCifras(periodo) {
  const yo = usarYo(); const p = periodoDeHoy(periodo)
  return useQuery({ queryKey: [K, yo, 'cifras', periodo, p.desde], placeholderData: keepPreviousData, queryFn: async () => { await supabase.rpc('tienda_apuntar_valor', { p_zona: ZONA }); const d = await llamar('tienda_cifras', { p_desde: p.desde, p_hasta: p.hasta }); const Q = d.quietas?.filas || d.quietas?.lista || []; return { ...d, cartas: await conDibujo((d.cartas || []).slice(0, 12)), quietasL: await conDibujo(Q.slice(0, 12)) } } })
}
export function usarBuscan() { const yo = usarYo(); return useQuery({ queryKey: [K, yo, 'buscan'], staleTime: 6e5, queryFn: async () => conDibujo(await llamar('tienda_buscan_y_no_tienes', { p_limite: 12 })) }) }
export function usarPorPoner() {
  const yo = usarYo()
  return useQuery({ queryKey: [K, yo, 'por-poner'], queryFn: async () => { const F = lanzar(await supabase.from('tienda_stock').select('*').eq('tienda_id', yo).eq('por_poner', true).gt('unidades', 0).order('entro_el', { ascending: false }).limit(200)); return conDibujo(F) } })
}
export function usarLotes() { const yo = usarYo(); return useQuery({ queryKey: [K, yo, 'lotes'], queryFn: async () => lanzar(await supabase.from('tienda_lotes').select('*').eq('tienda_id', yo).order('creado_el', { ascending: false }).limit(60)) }) }
export function usarOfertas(que) { const yo = usarYo(); return useQuery({ queryKey: [K, yo, 'ofertas', que], refetchInterval: 60_000, queryFn: async () => { const d = await llamar('tienda_ofertas_lista', { p_que: que }); return { ...d, filas: await ofertasConDibujo(d.filas || []) } } }) }
export function usarFotosPedidas() { const yo = usarYo(); return useQuery({ queryKey: [K, yo, 'fotos-pedidas'], queryFn: async () => { const r = await supabase.rpc('tienda_fotos_pedidas_lista'); return r.error ? [] : conDibujo(r.data || []) } }) }
export function usarReservas() { const yo = usarYo(); return useQuery({ queryKey: [K, yo, 'reservas'], queryFn: async () => { await supabase.rpc('tienda_reservas_al_dia', {}); return conDibujo((await llamar('tienda_reservas_lista')) || []) } }) }
export function usarFicha() { const yo = usarYo(); return useQuery({ queryKey: [K, yo, 'ficha'], queryFn: async () => lanzar(await supabase.from('tiendas').select('*').eq('user_id', yo).maybeSingle()) }) }
export function usarCobros() { const yo = usarYo(); return useQuery({ queryKey: [K, yo, 'cobros'], queryFn: () => llamar('tienda_cobros_mios') }) }
export function usarNovedades() { const yo = usarYo(); return useQuery({ queryKey: [K, yo, 'novedades'], queryFn: async () => { const [e, L] = await Promise.all([llamar('tienda_novedades_estado'), supabase.from('tienda_novedades').select('id,texto,cartas,avisados,created_at').eq('tienda_id', yo).order('created_at', { ascending: false }).limit(12)]); return { ...e, lista: L.data || [] } } }) }
export function usarPlan() { const yo = usarYo(); return useQuery({ queryKey: [K, yo, 'plan'], staleTime: 36e5, queryFn: async () => { const r = await supabase.rpc('tienda_mi_plan'); return r.error ? null : r.data } }) }
export function usarFotosDeLinea(id) { const yo = usarYo(); return useQuery({ queryKey: [K, yo, 'fotos', id], enabled: Boolean(id), queryFn: async () => (await supabase.from('tienda_stock_fotos').select('stock_id,frente,dorso').eq('stock_id', id).maybeSingle()).data }) }

// Hacer algo y contarlo: el fallo se dice con las palabras de la base.
export function usarHacer(fn, dicho) {
  return useMutation({ mutationFn: fn, onSuccess: (r, v) => { releer(); const d = typeof dicho === 'function' ? dicho(r, v) : dicho; if (d) avisar(d) }, onError: (e) => avisar(mensajeDe(e), 'error') })
}
// Cambiar una línea del stock: se ve ya, y si la base dice que no, vuelve.
export function usarCambiarStock() {
  const yo = usarYo()
  const pintar = (id, c) => cliente.setQueriesData({ queryKey: [K, yo] }, (d) => { const p = (F) => F.map((x) => (x.id === id ? { ...x, ...c } : x)); return Array.isArray(d) ? p(d) : d?.pages ? { ...d, pages: d.pages.map((g) => (g.filas ? { ...g, filas: p(g.filas) } : g)) } : d })
  return useMutation({
    // `aLaVenta`: si esperaba en «Por poner», la base la saca de ahí y la enseña (con el precio nuevo o el que tuviera).
    mutationFn: async ({ id, aLaVenta, ...c }) => { const r = await supabase.from('tienda_stock').update({ ...c, updated_at: new Date().toISOString() }).eq('id', id).select('id'); if (r.error) throw r.error; if (!r.data?.length) throw new Error('No se ha podido guardar'); if (!aLaVenta) return 0; const v = await supabase.rpc('tienda_poner_a_la_venta', { p_ids: [id], p_precio: c.precio ?? null }); if (v.data?.puestas) avisar('A la venta'); return v.data?.puestas || 0 },
    onMutate: ({ id, aLaVenta, ...c }) => pintar(id, c), onError: (e) => avisar(mensajeDe(e), 'error'), onSettled: releer,
  })
}

// ── Vender, también sin cobertura ──
// La venta se apunta en el móvil y sube sola: por eso va por su clave (así sobrevive a cerrar la
// app) y en fila. Si al subir la base dice que no (alguien la reservó mientras), se guarda aparte
// para que la tienda lo resuelva: no se pierde ni se repite.
const PENDIENTES = 'pd-ventas-sin-subir'
const leer = () => { try { return JSON.parse(globalThis.localStorage?.getItem(PENDIENTES) || '[]') } catch { return [] } }
export const ventasConProblema = () => leer()
export const quitarProblema = (en) => { globalThis.localStorage?.setItem(PENDIENTES, JSON.stringify(leer().filter((x) => x.en !== en))); cliente.invalidateQueries({ queryKey: [K, 'problemas'] }) }
export const usarProblemas = () => useQuery({ queryKey: [K, 'problemas'], queryFn: leer, staleTime: 0, networkMode: 'always' })
cliente.setMutationDefaults(['tienda', 'vender'], {
  scope: { id: 'tienda-vender' }, networkMode: 'online',
  mutationFn: async ({ lineas, donde, pago }) => llamar('tienda_vender', { p_lineas: lineas, p_donde: donde, p_pago: pago }),
  onError: (e, v) => { if (v.sinRed) { globalThis.localStorage?.setItem(PENDIENTES, JSON.stringify([...leer(), { en: v.en, total: v.total, nombres: v.nombres, por: mensajeDe(e) }])); cliente.invalidateQueries({ queryKey: [K, 'problemas'] }); avisar('Una venta no ha entrado: está en tu Panel para que la repitas', 'error') } },
  onSettled: releer,
})
export function usarVender() {
  const yo = usarYo(); const m = useMutation({ mutationKey: ['tienda', 'vender'] })
  // Devuelve la venta, o { guardada: true } si no hay red.
  return async ({ lineas, donde, pago, total }) => {
    const sinRed = !onlineManager.isOnline()
    const v = { _yo: yo, lineas: lineas.map((l) => ({ stock_id: l.id, unidades: l.vender, precio: l.cobrado })), donde, pago, total, sinRed, en: Date.now(), nombres: lineas.map((l) => l.nombre) }
    const quitar = () => cliente.setQueryData([K, yo, 'vendible'], (L) => (L || []).map((x) => { const y = lineas.find((l) => l.id === x.id); return y ? { ...x, unidades: x.unidades - y.vender } : x }).filter((x) => x.unidades > 0))
    if (sinRed) { m.mutate(v); quitar(); return { guardada: true, total } }
    const r = await m.mutateAsync(v); quitar(); return r
  }
}
export const lineaDeVenta = (f) => ({ ...f, vender: 1, lista: precioQueCuenta(f), cobrar: null })
export const usarSoyTienda = () => usarSesion().perfil?.tipo === 'tienda'

// El filtro con el que otra pantalla quiere que se abra el stock («3 por debajo de mercado»).
let filtroPedido = null; const oyen = new Set()
export const pedirFiltro = (f) => { filtroPedido = f; oyen.forEach((x) => x()) }
export function usarFiltroPedido(alLlegar) { useEffect(() => { const x = () => { if (filtroPedido) { alLlegar(filtroPedido); filtroPedido = null } }; x(); oyen.add(x); return () => { oyen.delete(x) } }, []) }
