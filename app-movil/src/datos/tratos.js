// Los cambios: traer tus tratos, proponer y dar cada paso. Las reglas son las de la web
// (js/cambio-propuesta-puro.js) y cada paso es una función de la base: la app no decide nada.
import { ofrecerAvisos } from '../base/ofrecer'
import { useQuery } from '@tanstack/react-query'
import { cliente, lanzar } from '../base/datos'
import { supabase } from '../base/supabase'
import { usarYo } from '../base/sesion'
import { cartasPorClaves, claveDeCarta, preciosGuardados } from '../../../js/mi-coleccion/datos.js'
import { cobrosDe, direccionesDe, ponerCobroEnTrato, ponerEnTrato } from '../../../js/cambio-direccion.js'
import { itemsParaRpc, pagaParaRpc } from '../../../js/cambio-propuesta-puro.js'

const COL_GENTE = 'id, username, display_name, avatar_url'
export const usarTratos = () => { const yo = usarYo(); return useQuery({ queryKey: ['tratos', yo], enabled: Boolean(yo), queryFn: () => traer(yo) }) }
async function traer(yo) {
  const O = lanzar(await supabase.from('trade_offers').select('*').or(`de.eq.${yo},para.eq.${yo}`).order('updated_at', { ascending: false }).limit(60))
  if (!O.length) return []
  const [I, G, dirs, cobros] = await Promise.all([
    supabase.from('trade_offer_items').select('*').in('oferta', O.map((o) => o.id)),
    supabase.from('user_profiles').select(COL_GENTE).in('id', [...new Set(O.map((o) => (o.de === yo ? o.para : o.de)))]),
    direccionesDe(O.filter((o) => o.envio === 'correo').map((o) => o.id)),
    cobrosDe(O.filter((o) => Number(o.dinero) > 0).map((o) => o.id)),
  ])
  const items = lanzar(I), C = items.length ? await cartasPorClaves(items) : new Map()
  return O.map((o) => ({ ...o, otro: (G.data || []).find((p) => p.id === (o.de === yo ? o.para : o.de)), direcciones: dirs ? dirs[o.id] || {} : null, cobros: cobros ? cobros[o.id] || {} : null,
    items: items.filter((x) => x.oferta === o.id).map((x) => ({ ...x, carta: C.get(claveDeCarta(x.card_id, x.market)) })) }))
}
export const releerTratos = () => Promise.all([['tratos'], ['lineas'], ['cruces'], ['valor-ahora'], ['conversaciones']].map((queryKey) => cliente.invalidateQueries({ queryKey })))
// Lo que tiene cada uno para poner en la mesa: lo tuyo entero (y lo que das primero) y lo que da.
export const usarParaCambiar = (otro) => { const yo = usarYo(); return useQuery({ queryKey: ['para-cambiar', yo, otro], enabled: Boolean(yo && otro), queryFn: async () => {
  const [mias, suyas, quiero, busca] = await Promise.all([supabase.rpc('cambio_lo_que_da', { p_user: yo }), supabase.rpc('cambio_lo_que_da', { p_user: otro }), supabase.from('user_wants').select('card_id').eq('user_id', yo).limit(1000), supabase.from('user_wants').select('card_id').eq('user_id', otro).limit(1000)])
  const M = lanzar(mias), S = lanzar(suyas), F = [...M, ...S]
  const [C, P] = await Promise.all([F.length ? cartasPorClaves(F) : new Map(), F.length ? preciosGuardados([...new Set(F.map((x) => x.card_id))]) : new Map()])
  const q = new Set((quiero.data || []).map((x) => x.card_id)), b = new Set((busca.data || []).map((x) => x.card_id))
  const con = (L, le) => L.map((l) => ({ ...l, market: l.market || 'WEST', carta: C.get(claveDeCarta(l.card_id, l.market)), pega: le.has(l.card_id) })).filter((l) => l.carta && l.libres !== 0).sort((x, y) => y.pega - x.pega)
  return { mias: con(M, b), suyas: con(S, q), P }
} }) }
export async function proponer({ para, items, dinero, envio, nota, anterior, dir, cobro }) {
  const id = lanzar(await supabase.rpc('cambio_proponer', { p_para: para, p_items: itemsParaRpc(items), p_dinero: Number(dinero.cantidad) || 0, p_paga: pagaParaRpc(dinero), p_como: Number(dinero.cantidad) > 0 ? dinero.como || null : null, p_nota: (nota || '').trim() || null, p_anterior: anterior || null }))
  const e = await supabase.rpc('cambio_envio_poner', { p_oferta: id, p_envio: envio })
  if (!e.error && envio === 'correo' && dir && items.some((x) => !x.mia)) await ponerEnTrato(id, dir)
  if (cobro && Number(dinero.cantidad) > 0 && !dinero.pagaYo) await ponerCobroEnTrato(id, cobro)
  await releerTratos()
  ofrecerAvisos('trato')
  return id
}
// Cada botón del trato, con la función de la base que le toca.
export async function darPaso(o, accion, extra = {}) {
  const [f, a] = { aceptar: o.envio ? ['cambio_aceptar', { p_oferta: o.id, p_envio: extra.envio || null }] : ['cambio_contestar', { p_oferta: o.id, p_accion: 'aceptar' }], rechazar: ['cambio_contestar', { p_oferta: o.id, p_accion: 'rechazar' }], anular: ['cambio_contestar', { p_oferta: o.id, p_accion: 'anular' }], 'lo-tengo': ['cambio_lo_tengo', { p_oferta: o.id }], pagado: ['cambio_pagado', { p_oferta: o.id }], toque: ['cambio_toque', { p_oferta: o.id }], enviado: ['cambio_enviado', { p_oferta: o.id, p_seguimiento: extra.seguimiento || null }], deshacer: ['cambio_deshacer', { p_oferta: o.id }], problema: ['cambio_problema', { p_oferta: o.id, p_motivo: extra.motivo || 'otro', p_texto: extra.texto || null }] }[accion]
  lanzar(await supabase.rpc(f, a))
  await releerTratos()
}
