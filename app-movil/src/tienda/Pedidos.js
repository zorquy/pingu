// LO QUE TE PIDE LA GENTE: ofertas, fotos, reservas y mensajes. Aceptar una oferta reserva la carta
// siete días; cobrarla y entregarla la saca del stock. Los mismos pasos que en la web.
import { useLayoutEffect, useState } from 'react'
import { ScrollView, TextInput, View } from 'react-native'
import { FlashList } from '../piezas/Lista'
import { LinearGradient } from 'expo-linear-gradient'
import { useNavigation } from '@react-navigation/native'
import { usarParte } from '../navegacion'
import { LETRA, M, Seccion, usarAcento, usarTema } from '../base/tema'
import { usarYo } from '../base/sesion'
import { supabase } from '../base/supabase'
import { avisar } from '../base/avisar'
import { ListaDeMensajes } from '../pantallas/Mensajes'
import { Avatar, Boton, Fallo, Ficha, Siluetas, Vacio, nombreDe } from '../piezas/base'
import { FilaDeFiltros } from '../piezas/Desplegable'
import { Hoja } from '../piezas/Hoja'
import { Icono } from '../piezas/Icono'
import { ContestarPedido, ICONO_PAGO, LineasDePedido, nombreDePedido, quitarDelPedido } from '../piezas/Pedido'
import { Texto } from '../piezas/Texto'
import { Tirar } from '../piezas/Tirar'
import { Toque, vibrar } from '../piezas/Toque'
import { elegirFoto } from '../piezas/foto'
import { findOrCreateConversation } from '../../../js/messages.js'
import { haceCuanto } from '../../../js/foro-comun.js'
import { NOMBRE_PAGO, puntoDeOferta, textoDePaso, totalDeOferta } from '../../../js/tiendas-puro.js'
import { mensajeDe, releer, usarFotosPedidas, usarHacer, usarOfertas, usarReservas } from './datos'
import { avisarSacar } from './SacarDelAlbum'
import { AZUL, CampoDePrecio, Dibujo, E, Grande, Marcas, ROSA, Titulo, dia, nombreDeLinea, setDeLinea } from './piezas'
import { subirFotoDeTienda } from './fotos'

const MONTONES = [['responder', 'Por responder'], ['reservadas', 'Aceptadas'], ['esperando', 'Esperando'], ['cerradas', 'Cerradas']]
const VACIO = { responder: ['Todo contestado', 'Cuando alguien te ofrezca por una carta, te llega un aviso al móvil y sale aquí.'], reservadas: ['Nada apartado', 'Al aceptar una oferta, la carta se reserva siete días y sale aquí.'], esperando: ['No esperas a nadie', 'Aquí salen tus contraofertas.'], cerradas: ['Aún no hay ninguna cerrada', ''] }
const usarHablar = () => { const nav = useNavigation(); const yo = usarYo(); return async (c) => { try { nav.navigate('Conversacion', { id: await findOrCreateConversation(yo, c.id), persona: { id: c.id, username: c.username, display_name: c.nombre, avatar_url: c.avatar_url } }) } catch { avisar('No se ha podido abrir', 'error') } } }
const rpc = async (f, a) => { const r = await supabase.rpc(f, a); if (r.error) throw r.error; return r.data }

export function Ofertas() {
  const p = usarParte('ofertas'); const [que, setQue] = useState('responder'); const q = usarOfertas(que); const f = usarFotosPedidas(); const C = q.data?.cuentas || {}
  if (q.isError && !q.data) return <Fallo reintentar={q.refetch} />
  const L = q.data?.filas || []
  return <ScrollView {...p} contentContainerStyle={{ paddingBottom: p.abajo }} refreshControl={<Tirar onRefresh={releer} />}>
    <FilaDeFiltros>{MONTONES.map(([k, x]) => <Ficha key={k} texto={x} n={C[k] || undefined} puesta={que === k} onPress={() => setQue(k)} />)}</FilaDeFiltros>
    {que === 'responder' && (f.data || []).map((x) => <PideFotos key={x.id} x={x} />)}
    {q.isPending ? <Siluetas n={2} alto={240} /> : L.length ? L.map((o, i) => <Oferta key={o.id} o={o} grande={i === 0 && que === 'responder'} />) : !(que === 'responder' && f.data?.length) && <Vacio icono="tag" titulo={VACIO[que][0]} texto={VACIO[que][1]} />}
  </ScrollView>
}
function Oferta({ o, grande }) {
  const t = usarTema(); const a = usarAcento(); const hablar = usarHablar(); const [abre, setAbre] = useState(false); const [otro, setOtro] = useState(false); const [n, setN] = useState(null); const [seg, setSeg] = useState(''); const [cancela, setCancela] = useState(false)
  const pedido = Boolean(o.lineas), nombre = pedido ? nombreDePedido(o) : nombreDeLinea({ ...o, estado: o.estado_carta })
  const responder = usarHacer((v) => (v.que === 'quitar' ? quitarDelPedido(o.id, v.lineas) : rpc('tienda_oferta_responder', { p_oferta: o.id, p_accion: v.que, p_precio: v.precio ?? null })), (_, v) => ({ aceptar: pedido ? 'Aceptado: está todo reservado 7 días' : 'Aceptada: la tienes reservada 7 días', rechazar: pedido ? 'Rechazado' : 'Rechazada', contraoferta: 'Enviada', quitar: 'Quitada: se lo hemos dicho' }[v.que]))
  const paso = usarHacer((v) => rpc('tienda_oferta_paso', { p_oferta: o.id, p_paso: v.que, p_seguimiento: v.seg || null }), (_, v) => ({ pagada: 'Cobrada', hecha: pedido ? 'Entregado: ya está en tus ventas' : 'Entregada: ya está en tus ventas', cancelar: 'Cancelada: vuelve a tu stock', alargar: 'Siete días más' }[v.que]))
  const entregar = (v) => paso.mutate(v, { onSuccess: () => avisarSacar(pedido ? o.lineas.filter((l) => !l.quitada).map((l) => l.stock_id) : [o.stock_id]) })
  const quien = o.comprador || {}, toca = o.estado === 'abierta' && o.turno === 'tienda', g = o.coste != null ? Number(o.precio) - Number(o.coste) : null; const punto = puntoDeOferta(o, 'tienda'), x = { ...o, estado: o.estado_carta }
  const cab = <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Avatar perfil={{ id: quien.id, display_name: quien.nombre, avatar_url: quien.avatar_url }} tamano={28} /><Texto tipo="fuerte" numberOfLines={1} estilo={{ flexShrink: 1 }}>{nombreDe({ display_name: quien.nombre })}</Texto><Texto tipo="nota" color="medio">{haceCuanto(o.updated_at).replace(/^hace /, '')}</Texto></View>
  const datos = <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14, rowGap: 6 }}>{[[o.envio === 'correo' ? 'package' : 'users', o.envio === 'correo' ? `Envío ${o.envio_precio > 0 ? E(o.envio_precio) : ''}`.trim() : 'En mano'], [ICONO_PAGO[o.pago] || 'wallet', NOMBRE_PAGO[o.pago] || o.pago], o.unidades > 1 && ['layers', `${o.unidades} unidades`]].filter(Boolean).map(([i, y]) => <View key={y} style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}><Icono nombre={i} tamano={17} color="medio" /><Texto tipo="chico" color="medio">{y}</Texto></View>)}</View>
  const botones = toca && pedido ? <ContestarPedido o={o} va={responder.isPending} aceptar={() => responder.mutate({ que: 'aceptar' })} rechazar={() => responder.mutate({ que: 'rechazar' })} otroTotal={() => { setN(null); setOtro(true) }} quitarLineas={(L) => responder.mutate({ que: 'quitar', lineas: L })} /> : toca ? <View style={{ flexDirection: 'row', gap: 8 }}><Toque accessibilityLabel="Rechazar" vibra="toque" onPress={() => responder.mutate({ que: 'rechazar' })} estilo={{ width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(248,113,113,.2)' }}><Icono nombre="x" color="mal" /></Toque><Grande suave texto="Otro precio" vibra="toque" onPress={() => { setN(null); setOtro(true) }} estilo={{ flex: 1, height: 54, paddingHorizontal: 10, backgroundColor: t.cajaAlta }} /><Grande texto="Aceptar" desactivado={responder.isPending} onPress={() => responder.mutate({ que: 'aceptar' })} estilo={{ flex: 1, height: 54, paddingHorizontal: 10 }} /></View>
    : o.estado === 'aceptada' ? <Grande icono="banknote" texto="Ya me ha pagado" onPress={() => paso.mutate({ que: 'pagada' })} /> : o.estado === 'pagada' ? <Grande icono="check" texto={o.envio === 'correo' ? (pedido ? 'Ya lo he enviado' : 'Ya la he enviado') : pedido ? 'Entregado' : 'Entregada'} onPress={() => (o.envio === 'correo' ? setAbre(true) : entregar({ que: 'hecha' }))} /> : null
  return <View style={{ marginHorizontal: M, marginBottom: 14, borderRadius: 28, overflow: 'hidden', backgroundColor: t.caja }}>{grande && t.oscuro && <LinearGradient colors={['#14443f', '#1a2733']} style={{ position: 'absolute', inset: 0 }} />}
    <Toque hunde={0.99} onPress={() => setAbre(true)} estilo={{ flexDirection: 'row', gap: 16, padding: 16, paddingBottom: pedido ? 8 : 16 }}>{!pedido && <Dibujo x={x} ancho={grande ? 104 : 72} calidad={grande ? 'high' : 'low'} />}<View style={{ flex: 1, gap: 6 }}>{cab}<Texto tipo={grande ? 'cifra' : 'grande'} numberOfLines={1} adjustsFontSizeToFit>{E(o.precio)}</Texto><Texto tipo="chico" color="medio" numberOfLines={1}>{pedido ? nombreDePedido(o).replace('Pedido de ', '') : nombreDeLinea(x)}{o.precio_tienda && Number(o.precio_tienda) !== Number(o.precio) ? ` · pides ${E(o.precio_tienda)}` : ''}</Texto>{g != null && <Texto tipo="chico" color={g < 0 ? 'mal' : 'bien'} estilo={{ fontFamily: LETRA.fuerte }}>{g < 0 ? 'Pierdes' : 'Ganas'} {E(Math.abs(g))}</Texto>}{!pedido && <Marcas x={x} />}</View></Toque>{pedido && <LineasDePedido o={o} estilo={{ paddingHorizontal: 16, paddingBottom: 12 }} />}
    <View style={{ paddingHorizontal: 16, paddingBottom: 16, gap: 14 }}>{datos}{!toca && <Texto tipo="chico" color={punto.clase === 'fin' ? 'medio' : 'texto'}>{[punto.chapa, punto.frase].filter(Boolean).join('. ')}</Texto>}{botones}</View>
    <Hoja abierta={otro} alCerrar={() => setOtro(false)} titulo={`Tú pides ${E(o.precio_tienda ?? o.precio)}`} pie={<Boton ancho icono="send" texto={n > 0 ? `${pedido ? 'Dejárselas' : 'Ofrecérsela'} por ${E(n)}` : 'Escribe tu precio'} desactivado={!(n > 0)} onPress={() => { setOtro(false); responder.mutate({ que: 'contraoferta', precio: n }) }} />}><View style={{ alignItems: 'center', gap: 14, paddingVertical: 10 }}><CampoDePrecio grande foco valor={n} pista={String(o.precio).replace('.', ',')} alCambiar={setN} nombre="Tu precio" />{o.precio_tienda > 0 && <View style={{ flexDirection: 'row', gap: 8 }}>{[[o.precio_tienda, 'Mi precio'], [Math.round((Number(o.precio_tienda) + Number(o.precio)) / 2), 'A medias']].map(([v, y]) => <Ficha key={y} texto={`${y} · ${E(v)}`} puesta={n === Number(v)} onPress={() => setN(Number(v))} />)}</View>}</View></Hoja>
    <Hoja abierta={abre} alCerrar={() => { setAbre(false); setCancela(false) }} titulo={`${nombre} · ${E(totalDeOferta(o))}`} pie={o.estado === 'pagada' && o.envio === 'correo' ? <Boton ancho icono="send" texto={pedido ? 'Enviado' : 'Enviada'} onPress={() => { setAbre(false); entregar({ que: 'hecha', seg: seg.trim() }) }} /> : <Boton ancho suave icono="messageSquare" texto={`Escribir a ${quien.nombre || 'quien compra'}`} onPress={() => { setAbre(false); hablar(quien) }} />}><View style={{ paddingHorizontal: M, gap: 14 }}>
      {o.estado === 'pagada' && o.envio === 'correo' && <TextInput value={seg} onChangeText={setSeg} maxLength={80} placeholder="Número de seguimiento (si lo tienes)" placeholderTextColor={t.medio} style={{ height: 52, borderRadius: 26, paddingHorizontal: 20, backgroundColor: t.caja, color: t.texto, fontFamily: LETRA.normal, fontSize: 16 }} />}
      {(o.pasos || []).map((s, i) => <View key={i} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}><View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: i === o.pasos.length - 1 ? a.color : t.tenue }} /><Texto estilo={{ flex: 1 }}>{textoDePaso(s, { soy: 'tienda', nombreComprador: quien.nombre, pedido })}</Texto>{s.at && <Texto tipo="nota" color="medio">{dia(s.at)}</Texto>}</View>)}
      {o.reservada_hasta && ['aceptada', 'pagada'].includes(o.estado) && <><Texto tipo="chico" color="medio">{pedido ? 'Reservado' : 'Reservada'} hasta {dia(o.reservada_hasta).toLowerCase()}</Texto><View style={{ flexDirection: 'row', gap: 10 }}><Boton suave texto="Alargar 7 días" onPress={() => { setAbre(false); paso.mutate({ que: 'alargar' }) }} estilo={{ flex: 1 }} /><Boton suave texto={cancela ? 'Sí, cancelar' : 'Cancelar'} color={cancela ? '#b42828' : undefined} tinta={cancela ? '#fff' : undefined} onPress={() => { if (!cancela) { vibrar('mal'); return setCancela(true) } setAbre(false); paso.mutate({ que: 'cancelar' }) }} estilo={{ flex: 1 }} /></View></>}
    </View></Hoja></View>
}
function PideFotos({ x }) {
  const t = usarTema(); const yo = usarYo(); const [L, setL] = useState({}); const [va, setVa] = useState(false)
  const una = async (l) => { const f = await elegirFoto([5, 7]); if (f) setL((y) => ({ ...y, [l]: f })) }
  const mandar = async () => { setVa(true); try { const y = {}; for (const l of ['frente', 'dorso']) y[l] = L[l] ? await subirFotoDeTienda(yo, x.stock_id, l, L[l]) : null; const r = await supabase.from('tienda_stock_fotos').upsert({ stock_id: x.stock_id, tienda_id: yo, ...y, updated_at: new Date().toISOString() }, { onConflict: 'stock_id' }); if (r.error) throw r.error; avisar('Enviadas: le llega un aviso'); releer() } catch (e) { avisar(mensajeDe(e, 'No se han podido subir'), 'error') } finally { setVa(false) } }
  return <View style={{ marginHorizontal: M, marginBottom: 14, borderRadius: 28, padding: 16, gap: 14, backgroundColor: `${ROSA}26` }}><View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}><Dibujo x={x} ancho={56} /><View style={{ flex: 1, gap: 4 }}><Texto tipo="fuerte">{x.comprador?.nombre || 'Alguien'} quiere verla</Texto><Texto tipo="chico" color="medio" numberOfLines={1}>{nombreDeLinea(x)}</Texto></View></View><View style={{ flexDirection: 'row', gap: 10 }}>{[['frente', 'Por delante'], ['dorso', 'Por detrás']].map(([l, y]) => <Toque key={l} vibra="toque" onPress={() => una(l)} estilo={{ flex: 1, height: 52, borderRadius: 26, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: t.caja }}><Icono nombre={L[l] ? 'check' : 'camera'} tamano={19} color={L[l] ? 'bien' : 'texto'} /><Texto tipo="chico" estilo={{ fontFamily: LETRA.fuerte }}>{y}</Texto></Toque>)}</View>{(L.frente || L.dorso) && <Grande texto={va ? 'Subiendo…' : 'Mandárselas'} icono="send" desactivado={va} onPress={mandar} />}</View>
}

export function Reservas() {
  const p = usarParte('reservas'); const t = usarTema(); const nav = useNavigation(); const q = usarReservas(); const [x, setX] = useState(null)
  const recoger = usarHacer((r) => rpc('tienda_reserva_recoger', { p_reserva: r.id, p_precio: null, p_donde: 'mostrador' }), 'Entregada: ya está en tus ventas'); const soltar = usarHacer((r) => rpc('tienda_reserva_quitar', { p_reserva: r.id }), 'Vuelve a tu stock')
  if (q.isError && !q.data) return <Fallo reintentar={q.refetch} />
  const L = q.data || []; let antes = ''
  return <ScrollView {...p} contentContainerStyle={{ paddingBottom: p.abajo, paddingTop: 4 }} refreshControl={<Tirar onRefresh={releer} />}>{q.isPending ? <Siluetas n={4} /> : L.length ? L.map((r) => { const d = dia(r.hasta), cab = d !== antes; antes = d; return <View key={r.id}>{cab && <Titulo x={d === 'Hoy' ? 'Hasta hoy' : `Hasta ${d.toLowerCase()}`} arriba={18} />}<View style={{ marginHorizontal: M, marginBottom: 12, borderRadius: 24, padding: 14, backgroundColor: t.caja, flexDirection: 'row', gap: 12, alignItems: 'center' }}><Toque onPress={() => setX(r)} estilo={{ flex: 1, flexDirection: 'row', gap: 12, alignItems: 'center' }}><Dibujo x={r} ancho={52} /><View style={{ flex: 1, gap: 4 }}><Texto tipo="fuerte" numberOfLines={1}>{nombreDeLinea(r)}</Texto><Texto tipo="chico" color={t.oscuro ? AZUL : 'azul'} numberOfLines={1}>para {r.para}</Texto><Texto tipo="chico" color="medio">{r.precio != null ? E(r.precio * r.unidades) : 'A tu precio'}{r.unidades > 1 ? ` · ×${r.unidades}` : ''}</Texto></View></Toque><Boton texto="Entregar" onPress={() => { vibrar('bien'); recoger.mutate(r, { onSuccess: () => avisarSacar([r.stock_id]) }) }} estilo={{ minHeight: 44, paddingHorizontal: 16 }} /></View></View> }) : <Vacio icono="calendar" titulo="Nada reservado" texto="Aparta una carta para alguien desde su ficha: sale de la venta hasta que venga." boton="Ir al stock" onPress={() => nav.navigate('Secciones', { screen: 'Stock', params: { parte: { id: 'stock', en: Date.now() } } }, { pop: true })} />}
    <Hoja abierta={Boolean(x)} alCerrar={() => setX(null)} titulo={x ? `Para ${x.para}` : ' '} pie={<Boton ancho suave icono="refreshCw" texto="Ya no la quiere: devolver al stock" onPress={() => { soltar.mutate(x); setX(null) }} />}>{x && <View style={{ paddingHorizontal: M, gap: 10 }}><View style={{ flexDirection: 'row', gap: 14 }}><Dibujo x={x} ancho={86} /><View style={{ flex: 1, gap: 6, justifyContent: 'center' }}><Texto tipo="titulo">{nombreDeLinea(x)}</Texto><Texto tipo="chico" color="medio">{setDeLinea(x)}</Texto><Marcas x={x} /></View></View>{!!x.nota && <Texto color="medio">{x.nota}</Texto>}</View>}</Hoja></ScrollView>
}
// Apartar una carta para alguien.
export function Reservar({ route, navigation }) {
  const x = route.params.linea; const t = usarTema(); const [quien, setQuien] = useState(''); const [nota, setNota] = useState(''); const [n, setN] = useState(1); const [dias, setDias] = useState(3); const [precio, setPrecio] = useState(null)
  useLayoutEffect(() => navigation.setOptions({ title: 'Reservar' }), [])
  const poner = usarHacer(() => { const h = new Date(); h.setDate(h.getDate() + dias); h.setHours(23, 59, 0, 0); return rpc('tienda_apartar', { p_stock: x.id, p_unidades: n, p_para: quien.trim(), p_hasta: h.toISOString(), p_precio: precio, p_nota: nota.trim() || null, p_para_usuario: null }) }, 'Reservada')
  const campo = { height: 54, borderRadius: 27, paddingHorizontal: 20, backgroundColor: t.caja, color: t.texto, fontFamily: LETRA.normal, fontSize: 16 }
  return <Seccion value="Tienda"><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: M, gap: 16 }}><View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}><Dibujo x={x} ancho={72} /><View style={{ flex: 1, gap: 6 }}><Texto tipo="titulo">{nombreDeLinea(x)}</Texto><Marcas x={x} /></View></View>
    <TextInput autoFocus value={quien} onChangeText={setQuien} maxLength={80} placeholder="¿Para quién?" placeholderTextColor={t.medio} style={campo} />
    <View style={{ gap: 9 }}><Texto tipo="fuerte">Se la guardas</Texto><View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>{[[0, 'Hoy'], [1, 'Mañana'], [3, '3 días'], [7, 'Una semana'], [14, '2 semanas']].map(([d, y]) => <Ficha key={d} texto={y} puesta={dias === d} onPress={() => setDias(d)} />)}</View></View>
    <View style={{ flexDirection: 'row', alignItems: 'center', borderRadius: 24, padding: 14, backgroundColor: t.caja }}><Texto estilo={{ flex: 1 }}>A cuánto</Texto><CampoDePrecio valor={precio} pista={x.precio == null ? 'Tu precio' : String(x.precio).replace('.', ',')} alCambiar={setPrecio} /></View>
    {x.unidades > 1 && <View style={{ flexDirection: 'row', gap: 8 }}>{Array.from({ length: Math.min(5, x.unidades) }, (_, i) => <Ficha key={i} texto={`${i + 1}`} puesta={n === i + 1} onPress={() => setN(i + 1)} />)}</View>}
    <TextInput value={nota} onChangeText={setNota} maxLength={200} placeholder="Una nota para ti (si quieres)" placeholderTextColor={t.medio} style={campo} />
    <Grande icono="calendar" texto="Reservarla" desactivado={quien.trim().length < 1 || poner.isPending} onPress={() => poner.mutate(null, { onSuccess: () => navigation.goBack() })} /></ScrollView></Seccion>
}
export function MensajesDeTienda() { const p = usarParte('mensajes'); const nav = useNavigation(); return <ListaDeMensajes navigation={nav} lista={p} abajo={p.abajo} vacio="Quien te compre o te pregunte por una carta te escribe aquí." /> }
