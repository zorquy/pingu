// TU PEDIDO A UNA TIENDA (1694): varias cartas, un total y un envío. El «+» de cada carta, la barra con lo que llevas y
// la hoja donde se repasa y se manda; y las líneas de un pedido ya hecho, para la conversación y para la tienda. Las
// cuentas son las de la web (js/tienda-pedido-puro.js) y lo que llevas se queda en este móvil, una lista por tienda.
import { useEffect, useRef, useState } from 'react'
import { View } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import Animated, { FadeInDown, FadeOutDown, LinearTransition, ZoomIn } from 'react-native-reanimated'
import { LETRA, M, usarAcento, usarTema } from '../base/tema'
import { usarYo } from '../base/sesion'
import { supabase } from '../base/supabase'
import { avisar } from '../base/avisar'
import { ofrecerAvisos } from '../base/ofrecer'
import { guardarPreferencia, leerPreferencia } from '../base/preferencias'
import { conDibujo, mensajeDe } from '../tienda/datos'
import { Dibujo, nombreDeLinea } from '../tienda/piezas'
import { Boton } from './base'
import { CampoDePrecio, E } from './dinero'
import { Hoja } from './Hoja'
import { Icono } from './Icono'
import { Senas } from './Senas'
import { Bandera } from './Bandera'
import { Texto } from './Texto'
import { Toque, vibrar } from './Toque'
import { MAX_LINEAS, alDia, cuantas, cuentaDelPedido, nCartas, poner, quitar, sePuedePedir } from '../../../js/tienda-pedido-puro.js'
import { PAGOS_TIENDA } from '../../../js/tiendas-puro.js'

const rpc = async (f, a) => { const r = await supabase.rpc(f, a); if (r.error) throw r.error; return r.data }
export const ICONO_PAGO = { bizum: 'smartphone', paypal: 'send', efectivo: 'banknote' }
export const usarCondiciones = (id) => useQuery({ queryKey: ['tienda-condiciones', id], staleTime: 3e5, enabled: Boolean(id), queryFn: () => rpc('tienda_condiciones', { p_tienda: id }).catch(() => null) })

// Lo que llevas de una tienda. Sin `pedidos` en sus condiciones (la base aún no sabe), no se ofrece.
export function usarPedido(tienda, sinPrecios) {
  const cond = usarCondiciones(tienda).data; const clave = `pedido:${tienda}`
  const [d, setD] = useState(() => { try { const v = JSON.parse(leerPreferencia(clave) || 'null'); return Array.isArray(v?.lineas) ? v : { lineas: [] } } catch { return { lineas: [] } } })
  const cambiar = (f) => setD((v) => { const n = { ...v, ...f(v) }; guardarPreferencia(clave, JSON.stringify(n)); return n })
  const tiene = (id) => d.lineas.some((l) => l.id === id)
  return {
    ...d, cond, activo: Boolean(cond?.pedidos), cambiar, tiene, vale: (x) => Boolean(cond?.pedidos) && sePuedePedir(x, sinPrecios),
    alternar: (x, n = 1) => {
      if (!tiene(x.id) && d.lineas.length >= MAX_LINEAS) return avisar(`Como mucho, ${MAX_LINEAS} cartas distintas`)
      vibrar(tiene(x.id) ? 'toque' : 'bien'); cambiar((v) => ({ lineas: v.lineas.some((l) => l.id === x.id) ? quitar(v.lineas, x.id) : poner(v.lineas, x, n) }))
    },
  }
}

export function BotonMas({ x, pedido, estilo }) {
  const a = usarAcento(); if (!pedido.vale(x)) return null
  const si = pedido.tiene(x.id)
  return <Toque hunde={0.86} hitSlop={8} accessibilityLabel={si ? `Quitar ${nombreDeLinea(x)} del pedido` : `Añadir ${nombreDeLinea(x)} al pedido`} accessibilityState={{ selected: si }} onPress={() => pedido.alternar(x)} estilo={[{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: si ? '#0b8a60' : a.color, elevation: 4, shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 6, shadowOffset: { width: 0, height: 3 } }, estilo]}><Animated.View key={si} entering={ZoomIn.duration(160)}><Icono nombre={si ? 'check' : 'plus'} tamano={21} color={si ? '#fff' : a.tinta} /></Animated.View></Toque>
}

export function BarraDePedido({ pedido, abrir }) {
  const t = usarTema(); const a = usarAcento(); const c = cuentaDelPedido(pedido.lineas, { envio: 'correo' })
  return <Animated.View entering={FadeInDown.duration(220)} exiting={FadeOutDown.duration(160)}><Toque hunde={0.98} vibra="toque" accessibilityLabel={`Ver tu pedido: ${nCartas(c.cartas)}, ${E(c.suma)}`} onPress={abrir} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 68, padding: 10, paddingLeft: 14, borderRadius: 34, backgroundColor: t.cajaAlta, elevation: 8, shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 12, shadowOffset: { width: 0, height: 5 } }}>
    <View style={{ flexDirection: 'row' }}>{pedido.lineas.slice(-3).map((l, i, L) => <View key={l.id} style={{ marginLeft: i ? -18 : 0, transform: [{ rotate: `${L.length > 1 ? (i - (L.length - 1) / 2) * 7 : 0}deg` }] }}><Dibujo x={l} ancho={32} /></View>)}</View>
    <View style={{ flex: 1, gap: 1 }}><Texto tipo="fuerte" numberOfLines={1}>{nCartas(c.cartas)} · {E(c.suma)}</Texto><Texto tipo="nota" color="medio" numberOfLines={1}>{c.cartas > 1 ? 'Un solo envío' : 'Añade más: un solo envío'}</Texto></View>
    <View style={{ height: 48, paddingHorizontal: 22, borderRadius: 24, justifyContent: 'center', backgroundColor: a.color }}><Texto tipo="boton" color={a.tinta}>Ver</Texto></View>
  </Toque></Animated.View>
}

const Elige = ({ si, onPress, icono, titulo, sub, no }) => { const t = usarTema(); const a = usarAcento(); return <Toque vibra="toque" disabled={no} accessibilityRole="radio" accessibilityState={{ selected: si, disabled: no }} onPress={onPress} estilo={{ flex: 1, gap: 3, padding: 14, borderRadius: 20, borderWidth: 2, borderColor: si ? a.color : 'transparent', backgroundColor: t.caja, opacity: no ? 0.4 : 1 }}><Icono nombre={icono} tamano={22} color={si ? a.color : 'medio'} /><Texto tipo="chico" numberOfLines={1} estilo={{ fontFamily: LETRA.fuerte, marginTop: 4 }}>{titulo}</Texto>{!!sub && <Texto tipo="nota" color="medio" numberOfLines={1} adjustsFontSizeToFit>{sub}</Texto>}</Toque> }
const Mueve = ({ nombre, icono, onPress, no }) => <Toque accessibilityLabel={nombre} vibra="toque" hitSlop={4} disabled={no} onPress={onPress} estilo={{ width: 38, height: 44, alignItems: 'center', justifyContent: 'center', opacity: no ? 0.3 : 1 }}><Icono nombre={icono} tamano={19} color="medio" /></Toque>

export function HojaDePedido({ abierta, cerrar, pedido, tienda, nombre, escribir }) {
  const t = usarTema(); const yo = usarYo(); const nav = useNavigation(); const qc = useQueryClient()
  const [total, setTotal] = useState(undefined); const [va, setVa] = useState(false); const [mal, setMal] = useState(''); const [antes, setAntes] = useState(null); const viva = useRef(false)
  const L = pedido.lineas, pagos = PAGOS_TIENDA.filter(([p]) => !pedido.cond?.pagos || pedido.cond.pagos.includes(p))
  const envio = pedido.envio || 'correo', sirve = pagos.filter(([p]) => p !== 'efectivo' || envio === 'mano'), pago = sirve.some(([p]) => p === pedido.pago) ? pedido.pago : sirve[0]?.[0]
  const c = cuentaDelPedido(L, { envio, total: total === undefined ? null : total || 0, minimo: pedido.cond?.minimo }), ofrece = total !== undefined
  // Lo que hay AHORA en la tienda manda: el precio de hoy, y fuera lo que ya no esté (se dice cuál).
  const alDiaTodo = async (lineas) => {
    const R = await Promise.all(lineas.map((l) => rpc('tienda_escaparate', { p_tienda: tienda, p_filtros: { id: l.id }, p_orden: 'recientes', p_desde: 0, p_cuantas: 1 }).then((r) => (r ? [l.id, r.filas?.[0] || null] : null), () => null)))
    const r = alDia(lineas, new Map(R.filter(Boolean)))
    if (r.fuera.length) avisar(`${r.fuera.map(nombreDeLinea).join(', ')}: ya no ${r.fuera.length === 1 ? 'está' : 'están'} en la tienda`)
    return r.lineas
  }
  useEffect(() => {
    viva.current = abierta; if (!abierta) return
    setTotal(undefined); setMal('')
    alDiaTodo(L).then((n) => pedido.cambiar((v) => ({ lineas: v.lineas.flatMap((l) => { const f = n.find((x) => x.id === l.id); return f ? [{ ...l, ...f, n: l.n > f.unidades ? f.unidades : l.n }] : L.some((x) => x.id === l.id) ? [] : [l] }) })))
    if (yo && !pedido.oferta) supabase.from('tienda_ofertas').select('id,cartas,precio').eq('comprador_id', yo).eq('tienda_id', tienda).eq('estado', 'abierta').eq('turno', 'tienda').not('cartas', 'is', null).order('created_at', { ascending: false }).limit(1).then((r) => viva.current && setAntes(r.data?.[0] || null), () => {})
  }, [abierta])
  useEffect(() => { if (abierta && !L.length) cerrar() }, [L.length])
  const mover = (id, n) => { setTotal(undefined); pedido.cambiar((v) => ({ lineas: cuantas(v.lineas, id, n) })) }
  const juntar = async () => {
    try {
      const o = await rpc('tienda_oferta_ver', { p_oferta: antes.id }), S = await conDibujo((o?.lineas || []).filter((l) => l.stock_id && !l.quitada).map((l) => ({ ...l, id: l.stock_id, n: undefined, tenia: l.unidades, unidades: l.quedan, precio: l.precio_tienda })))
      pedido.cambiar((v) => ({ oferta: antes.id, lineas: S.filter((l) => l.unidades > 0).reduce((A, l) => poner(A, l, l.tenia), v.lineas) })); setAntes(null); setTotal(undefined); vibrar('bien')
    } catch (e) { avisar(mensajeDe(e, 'No se ha podido juntar'), 'error') }
  }
  const mandar = async () => {
    if (!yo) { cerrar(); return nav.navigate('Entrar') }
    setVa(true); setMal('')
    const pide = (oferta) => rpc('tienda_pedido_enviar', { p_tienda: tienda, p_lineas: L.map((l) => ({ stock: l.id, unidades: l.n })), p_envio: envio, p_pago: pago, p_total: c.que === 'pide' ? null : c.ofrece, p_oferta: oferta })
    try {
      // Si el de antes ya lo ha contestado la tienda, este va aparte.
      const r = await pide(pedido.oferta || null).catch((e) => (pedido.oferta && /ya no se puede cambiar/.test(e.message || '') ? pide(null) : Promise.reject(e)))
      vibrar('bien'); pedido.cambiar(() => ({ lineas: [], oferta: null })); qc.invalidateQueries({ queryKey: ['conversaciones'] }); cerrar(); ofrecerAvisos('tienda')
      avisar(r?.que === 'ofrece' ? 'Oferta enviada' : 'Pedido enviado', 'bien', { texto: 'Ver', hacer: () => escribir() })
    } catch (e) { vibrar('mal'); setMal(mensajeDe(e, 'No se ha podido enviar')); alDiaTodo(L).then((n) => pedido.cambiar(() => ({ lineas: n }))) }
    setVa(false)
  }
  const corto = ofrece && !c.vale
  const pie = <View style={{ gap: 10 }}>
    <View style={{ gap: 3 }}>{[[nCartas(c.cartas), c.ofrece, c.que === 'ofrece' && c.suma], envio === 'correo' && ['Un solo envío', c.envio]].filter(Boolean).map(([y, v, a]) => <View key={y} style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Texto tipo="chico" color="medio">{y}</Texto><Texto tipo="chico" color="medio">{a ? <Texto tipo="chico" color="tenue" estilo={{ textDecorationLine: 'line-through' }}>{E(a)}</Texto> : null}{a ? '  ' : ''}{E(v)}</Texto></View>)}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}><Texto tipo="titulo">Total</Texto><Texto tipo="grande">{E(c.aPagar)}</Texto></View></View>
    {c.ahorra > 0 && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}><Icono nombre="check" tamano={17} color="bien" /><Texto tipo="chico" color="bien" estilo={{ fontFamily: LETRA.fuerte }}>Te ahorras {E(c.ahorra)} de envío</Texto></View>}
    {!!(mal || corto) && <Texto tipo="chico" color="mal" centro>{mal || (c.ofrece > 0 ? `No mira ofertas por debajo de ${E(c.minimo)}` : 'Escribe cuánto ofreces')}</Texto>}
    <Boton ancho desactivado={va || !c.vale || !pago} texto={!yo ? 'Crea tu cuenta para pedirlo' : va ? 'Enviando…' : c.que === 'pide' ? `${c.cartas === 1 ? 'Pedirla' : `Pedir las ${c.cartas}`} · ${E(c.aPagar)}` : `Ofrecer ${E(c.ofrece)}`} onPress={mandar} />
    <Toque vibra="toque" onPress={() => setTotal(ofrece ? undefined : null)} estilo={{ minHeight: 44, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' }}><Icono nombre={ofrece ? 'x' : 'edit'} tamano={17} color="medio" /><Texto tipo="chico" color="medio" estilo={{ fontFamily: LETRA.fuerte }}>{ofrece ? 'Mejor a su precio' : 'Ofrecer otro total'}</Texto></Toque>
  </View>
  return <Hoja abierta={abierta} alCerrar={cerrar} titulo={`Tu pedido a ${nombre}`} pie={pie}><View style={{ paddingHorizontal: M, gap: 14 }}>
    {antes && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, paddingLeft: 16, borderRadius: 22, backgroundColor: t.caja }}><Icono nombre="package" color="medio" /><Texto tipo="chico" estilo={{ flex: 1 }}>{antes.cartas === 1 ? 'Ya tienes una carta pedida' : `Ya tienes ${antes.cartas} cartas pedidas`} sin contestar ({E(antes.precio)})</Texto><Boton suave texto="Juntarlo" onPress={juntar} estilo={{ minHeight: 44, paddingHorizontal: 16, backgroundColor: t.cajaAlta }} /></View>}
    <View>{L.map((l) => <Animated.View key={l.id} layout={LinearTransition.duration(180)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9, borderBottomWidth: 1, borderColor: t.raya }}><Dibujo x={l} ancho={46} /><View style={{ flex: 1, gap: 6 }}><Texto tipo="fuerte" numberOfLines={1}>{nombreDeLinea(l)}</Texto>{l.product_id ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}><Bandera idioma={l.idioma} ancho={20} /><Texto tipo="nota" color="medio">Sellado</Texto></View> : <Senas x={l} />}</View><Texto tipo="fuerte">{E(l.precio * l.n)}</Texto>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginRight: -10 }}>{l.unidades > 1 && l.n > 0 ? <><Mueve nombre={l.n === 1 ? `Quitar ${nombreDeLinea(l)}` : 'Una menos'} icono={l.n === 1 ? 'x' : 'minus'} onPress={() => mover(l.id, l.n - 1)} /><Texto tipo="fuerte">{l.n}</Texto><Mueve nombre="Una más" icono="plus" no={l.n >= l.unidades} onPress={() => mover(l.id, l.n + 1)} /></> : <Mueve nombre={`Quitar ${nombreDeLinea(l)}`} icono="x" onPress={() => mover(l.id, 0)} />}</View></Animated.View>)}</View>
    <View style={{ flexDirection: 'row', gap: 10 }}><Elige si={envio === 'correo'} icono="package" titulo="Por correo" sub={`Un envío · ${E(cuentaDelPedido(L, { envio: 'correo', total: total || null }).envio)}`} onPress={() => pedido.cambiar(() => ({ envio: 'correo' }))} /><Elige si={envio === 'mano'} icono="mapPin" titulo="En mano" sub="Quedáis y listo" onPress={() => pedido.cambiar(() => ({ envio: 'mano' }))} /></View>
    <View style={{ flexDirection: 'row', gap: 10 }}>{pagos.map(([p, y]) => <Elige key={p} si={pago === p} no={p === 'efectivo' && envio === 'correo'} icono={ICONO_PAGO[p]} titulo={y} sub={p === 'efectivo' ? 'Al recogerlo' : 'Al aceptar'} onPress={() => pedido.cambiar(() => ({ pago: p }))} />)}</View>
    {ofrece && <View style={{ alignItems: 'center', gap: 6, paddingTop: 4 }}><Texto tipo="chico" color="medio">Tu total por {c.cartas === 1 ? 'la carta' : `las ${c.cartas} cartas`}</Texto><CampoDePrecio grande foco valor={total} pista={String(c.suma).replace('.', ',')} alCambiar={(v) => setTotal(v ?? null)} nombre="Tu total" /></View>}
  </View></Hoja>
}

// ── Un pedido ya hecho ──
export const nombreDePedido = (o) => `Pedido de ${nCartas(o.cartas)}`

export function LineasDePedido({ o, estilo }) {
  const t = usarTema(); const contesta = o.soy !== 'comprador' && o.estado === 'abierta'
  return <View style={estilo}>{o.lineas.map((l, i) => { const falta = contesta && !l.quitada && l.quedan < l.unidades; return <View key={l.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderColor: t.raya, opacity: l.quitada ? 0.55 : 1 }}><Dibujo x={l} ancho={40} /><View style={{ flex: 1, gap: 5 }}><Texto tipo="fuerte" numberOfLines={1} estilo={l.quitada && { textDecorationLine: 'line-through' }}>{nombreDeLinea(l)}{l.unidades > 1 ? ` × ${l.unidades}` : ''}</Texto><View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 7 }}>{l.product_id ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}><Bandera idioma={l.idioma} ancho={20} /><Texto tipo="nota" color="medio">Sellado</Texto></View> : <Senas x={l} />}{(l.quitada || falta) && <Texto tipo="nota" color={falta ? 'mal' : 'medio'}>{l.quitada ? 'Ya no la tenía' : l.quedan > 0 ? `Solo te ${l.quedan === 1 ? 'queda 1' : `quedan ${l.quedan}`}` : 'Ya no te queda'}</Texto>}</View></View><Texto tipo="fuerte" color={l.quitada ? 'medio' : 'texto'} estilo={l.quitada && { textDecorationLine: 'line-through' }}>{E(l.precio_tienda * l.unidades)}</Texto></View> })}</View>
}

// Lo que contesta la tienda a un pedido. Si de alguna ya no le queda, lo primero es quitarla: aceptar no se podría.
export function ContestarPedido({ o, va, aceptar, rechazar, otroTotal, quitarLineas }) {
  const t = usarTema(); const [abre, setAbre] = useState(false); const vivas = o.lineas.filter((l) => !l.quitada), faltan = vivas.filter((l) => l.quedan < l.unidades); const [puestas, setPuestas] = useState([])
  const elegir = () => { setPuestas(faltan.map((l) => l.id)); setAbre(true) }
  const chico = { flex: 1, paddingHorizontal: 8, backgroundColor: t.cajaAlta }, solo = faltan.length > 0 && vivas.length > 1
  return <View style={{ gap: 8 }}>
    {solo ? <Boton ancho icono="x" texto={faltan.length === 1 ? 'Quitar la que falta' : 'Quitar las que faltan'} desactivado={va} onPress={elegir} /> : <Boton ancho icono="check" texto={`${o.cartas === 1 ? 'Aceptarla' : `Aceptar las ${o.cartas}`} · ${E(o.precio)}`} desactivado={va || faltan.length > 0} onPress={aceptar} />}
    <View style={{ flexDirection: 'row', gap: 8 }}>{!solo && vivas.length > 1 && <Boton suave texto="No tengo una" desactivado={va} onPress={elegir} estilo={{ ...chico, flex: 1.25 }} />}<Boton suave texto="Otro total" desactivado={va} onPress={otroTotal} estilo={chico} /><Boton suave texto="Rechazar" desactivado={va} onPress={rechazar} estilo={chico} /></View>
    <Hoja abierta={abre} alCerrar={() => setAbre(false)} titulo="¿Cuál no tienes?" pie={<Boton ancho texto={puestas.length === vivas.length ? 'Si no tienes ninguna, recházalo' : puestas.length ? 'Quitar y decírselo' : 'Toca la que no tengas'} desactivado={!puestas.length || puestas.length === vivas.length} onPress={() => { setAbre(false); quitarLineas(puestas) }} />}><View style={{ paddingHorizontal: M }}>{vivas.map((l) => { const si = puestas.includes(l.id); return <Toque key={l.id} vibra="toque" accessibilityRole="checkbox" accessibilityState={{ checked: si }} onPress={() => setPuestas((v) => (si ? v.filter((x) => x !== l.id) : [...v, l.id]))} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 9, borderBottomWidth: 1, borderColor: t.raya }}><Dibujo x={l} ancho={44} /><View style={{ flex: 1, gap: 5 }}><Texto tipo="fuerte" numberOfLines={1}>{nombreDeLinea(l)}</Texto>{!l.product_id && <Senas x={l} />}</View><View style={{ width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', borderWidth: si ? 0 : 2, borderColor: t.tenue, backgroundColor: si ? '#c0392b' : 'transparent' }}>{si && <Icono nombre="x" tamano={18} color="#fff" />}</View></Toque> })}</View></Hoja>
  </View>
}
export const quitarDelPedido = (id, lineas) => rpc('tienda_pedido_quitar', { p_oferta: id, p_lineas: lineas })
