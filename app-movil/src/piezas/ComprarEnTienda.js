// Una cosa de una tienda: comprarla a su precio u ofrecer otro, pedir que la enseñe o escribirle.
// Y su oferta dentro de la conversación, con lo que te toca hacer. Las mismas funciones que la web.
import { useEffect, useRef, useState } from 'react'
import { View, useWindowDimensions } from 'react-native'
import { Image } from 'expo-image'
import * as Portapapeles from 'expo-clipboard'
import { useNavigation } from '@react-navigation/native'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { LETRA, M, usarAcento, usarTema } from '../base/tema'
import { usarYo } from '../base/sesion'
import { supabase } from '../base/supabase'
import { avisar } from '../base/avisar'
import { mirarLogros } from '../base/logros'
import { ofrecerAvisos } from '../base/ofrecer'
import { mensajeDe, ofertasConDibujo } from '../tienda/datos'
import { Dibujo, Marcas, nombreDeLinea } from '../tienda/piezas'
import { urlDeFotoDeTienda } from '../tienda/fotos'
import { CampoDePrecio, E, Segmento } from './dinero'
import { Boton, Siluetas } from './base'
import { Hoja } from './Hoja'
import { Icono } from './Icono'
import { ContestarPedido, ICONO_PAGO, LineasDePedido, nombreDePedido, quitarDelPedido } from './Pedido'
import { Texto } from './Texto'
import { Toque, vibrar } from './Toque'
import { Valorar, usarEstados } from './Valoraciones'
import { puedeNoLlega, seValora, textoDeNoLlego } from '../../../js/valoraciones-puro.js'
import { envioAutomatico } from '../../../js/cambio-propuesta-puro.js'
import { NOMBRE_PAGO, PAGOS_TIENDA, faltaRecibir, textoDeLlego, minimoDeOferta, puntoDeOferta, queEsLaOferta, textoDePaso, totalDeOferta } from '../../../js/tiendas-puro.js'

const DE_COLECCION = [['lineas'], ['deseos'], ['sellado'], ['valor-ahora'], ['valor-sellado'], ['cruces']]
const rpc = async (f, a) => { const r = await supabase.rpc(f, a); if (r.error) throw r.error; return r.data }

export function ComprarEnTienda({ x, cerrar, tienda, escribir, pedido }) {
  return <Hoja abierta={Boolean(x)} alCerrar={cerrar}>{x && <Dentro key={x.id} x={x} cerrar={cerrar} tienda={tienda} escribir={escribir} pedido={pedido} />}</Hoja>
}
function Dentro({ x, cerrar, tienda, escribir, pedido }) {
  const t = usarTema(); const a = usarAcento(); const yo = usarYo(); const nav = useNavigation(); const qc = useQueryClient(); const { width } = useWindowDimensions(); const k = ['comprar', x.id, yo]
  const q = useQuery({ queryKey: k, staleTime: 0, queryFn: async () => { const [c, v, p, f] = await Promise.all([rpc('tienda_condiciones', { p_tienda: tienda.id }).catch(() => null), yo ? supabase.from('tienda_ofertas').select('id,estado,turno,precio,unidades,envio').eq('comprador_id', yo).eq('stock_id', x.id).in('estado', ['abierta', 'aceptada', 'pagada']).maybeSingle() : {}, yo ? supabase.from('tienda_fotos_pedidas').select('stock_id').eq('comprador_id', yo).eq('stock_id', x.id).is('atendida_at', null).maybeSingle() : {}, supabase.from('tienda_stock_fotos').select('frente,dorso').eq('stock_id', x.id).maybeSingle()]); return { c, viva: v.data || null, pedida: Boolean(p.data), fotos: [f.data?.frente, f.data?.dorso].filter(Boolean).map(urlDeFotoDeTienda) } } })
  const [precio, setPrecio] = useState(x.precio == null ? null : Number(x.precio)); const [n, setN] = useState(1); const [envio, setEnvio] = useState('mano'); const [pagoPuesto, setPago] = useState(null); const [va, setVa] = useState(false); const [mal, setMal] = useState('')
  const d = q.data, pagos = PAGOS_TIENDA.filter(([p]) => !d?.c || d.c.pagos?.includes(p)).filter(([p]) => p !== 'efectivo' || envio === 'mano'), pago = pagos.some(([p]) => p === pagoPuesto) ? pagoPuesto : pagos[0]?.[0]
  const min = minimoDeOferta(x.precio, d?.c?.minimo), corto = min != null && precio > 0 && precio < min, porte = envio === 'correo' && precio > 0 ? envioAutomatico(precio * n, n)?.precio || 0 : 0
  const total = precio > 0 ? totalDeOferta({ precio, unidades: n, envio_precio: porte }) : null, pide = queEsLaOferta(precio, x.precio) === 'pide'
  const enviar = async () => {
    if (!yo) { cerrar(); return nav.navigate('Entrar') }
    setVa(true); setMal('')
    try { const r = await rpc('tienda_oferta_enviar', { p_stock: x.id, p_precio: precio, p_envio: envio, p_pago: pago, p_unidades: n }); vibrar('bien'); qc.invalidateQueries({ queryKey: ['conversaciones'] }); qc.invalidateQueries({ queryKey: k }); cerrar(); ofrecerAvisos('tienda'); avisar(r?.que === 'pide' ? 'Se la has pedido a la tienda' : 'Oferta enviada', 'bien', { texto: 'Ver', hacer: () => escribir() }) } catch (e) { vibrar('mal'); setMal(mensajeDe(e, e.message)) } setVa(false)
  }
  const fotos = async () => { if (!yo) { cerrar(); return nav.navigate('Entrar') } vibrar('toque'); qc.setQueryData(k, (y) => y && { ...y, pedida: true }); try { await rpc('tienda_pedir_fotos', { p_stock: x.id }); avisar('Te avisamos cuando las suba', 'bien') } catch (e) { q.refetch(); avisar(mensajeDe(e, e.message), 'error') } }
  const viva = d?.viva, cerrada = viva && viva.estado !== 'abierta'
  const Elige = ({ si, onPress, icono, texto }) => <Toque vibra="toque" accessibilityRole="radio" accessibilityState={{ selected: si }} onPress={onPress} estilo={{ flex: 1, minHeight: 68, alignItems: 'center', justifyContent: 'center', gap: 5, borderRadius: 20, borderWidth: 2, borderColor: si ? a.color : 'transparent', backgroundColor: t.caja }}><Icono nombre={icono} tamano={21} color={si ? 'texto' : 'medio'} /><Texto tipo="chico" color={si ? 'texto' : 'medio'} numberOfLines={1} estilo={{ fontFamily: LETRA.fuerte }}>{texto}</Texto></Toque>
  return <View style={{ paddingHorizontal: M, gap: 18 }}>
    <View style={{ flexDirection: 'row', gap: 16, alignItems: 'center' }}>
      <Toque disabled={!x.carta && !x.producto} onPress={() => { cerrar(); setTimeout(() => (x.carta ? nav.navigate('Carta', { id: x.carta.id, market: x.carta.market, carta: x.carta }) : nav.navigate('Producto', { producto: x.producto })), 200) }}><Dibujo x={x} ancho={Math.min(118, width * 0.3)} calidad="high" /></Toque>
      <View style={{ flex: 1, gap: 7 }}><Texto tipo="titulo" numberOfLines={2}>{nombreDeLinea(x)}</Texto><Marcas x={x} /><Texto tipo="cifra" color={x.precio_antes ? 'mal' : 'texto'}>{x.precio == null ? 'A consultar' : E(x.precio)}</Texto>{x.unidades > 0 && <Texto tipo="nota" color="medio">{x.unidades === 1 ? 'Queda 1' : `Quedan ${x.unidades}`}</Texto>}</View>
    </View>
    {d?.fotos?.length > 0 ? <View style={{ flexDirection: 'row', gap: 10 }}>{d.fotos.map((u, i) => <Toque key={u} accessibilityLabel={i ? 'Foto del dorso' : 'Foto del frente'} onPress={() => { cerrar(); setTimeout(() => nav.navigate('Foto', { src: u }), 200) }}><Image source={u} style={{ width: 84, height: 116, borderRadius: 12, backgroundColor: t.caja }} contentFit="cover" /></Toque>)}</View> : null}
    {q.isPending ? <Siluetas n={2} /> : cerrada ? <Boton suave icono="messageSquare" texto={`${puntoDeOferta(viva, 'comprador').chapa}: ver en Mensajes`} onPress={() => { cerrar(); escribir() }} /> : <>
      {viva && <Texto tipo="chico" color="medio" centro>Ya le ofreces {E(viva.precio)}. Si mandas otra, cambia esa.</Texto>}
      <View style={{ alignItems: 'center', gap: 10 }}><CampoDePrecio grande valor={precio} pista="0" alCambiar={setPrecio} nombre="Tu precio" />{corto && <Texto tipo="chico" color="mal">No mira ofertas por debajo de {E(min)}</Texto>}
        {x.unidades > 1 && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 20 }}>{[['minus', 'Una menos', -1], null, ['plus', 'Una más', 1]].map((b, i) => b ? <Toque key={i} accessibilityLabel={b[1]} vibra="toque" onPress={() => setN((y) => Math.max(1, Math.min(x.unidades, 10, y + b[2])))} estilo={{ width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: t.caja }}><Icono nombre={b[0]} /></Toque> : <Texto key={i} tipo="titulo">{n}</Texto>)}</View>}</View>
      <Segmento opciones={[['mano', 'En mano'], ['correo', porte ? `Por correo · ${E(porte)}` : 'Por correo']]} elegida={envio} alElegir={setEnvio} />
      <View style={{ flexDirection: 'row', gap: 10 }}>{pagos.map(([p, y]) => <Elige key={p} si={pago === p} icono={ICONO_PAGO[p]} texto={y} onPress={() => setPago(p)} />)}</View>
      {!!mal && <Texto tipo="chico" color="mal" centro>{mal}</Texto>}
      <Boton ancho texto={va ? 'Enviando…' : !(precio > 0) ? 'Pon un precio' : `${pide ? 'Comprar' : 'Ofrecer'} · ${E(total)}`} desactivado={va || !(precio > 0) || corto || !pago} onPress={enviar} />
      {pedido?.vale(x) && <Boton ancho suave icono={pedido.tiene(x.id) ? 'check' : 'plus'} texto={pedido.tiene(x.id) ? 'En tu pedido' : 'Añadir al pedido'} onPress={() => { const entra = !pedido.tiene(x.id); pedido.alternar(x, n); if (entra) cerrar() }} />}
    </>}
    <View style={{ flexDirection: 'row', gap: 10 }}>{!d?.fotos?.length && <Boton suave icono="camera" texto={d?.pedida ? 'Fotos pedidas' : 'Pedir fotos'} desactivado={d?.pedida} onPress={fotos} estilo={{ flex: 1, paddingHorizontal: 10 }} />}<Boton suave icono="messageSquare" texto="Escribir" onPress={() => { cerrar(); escribir({ ...x, nombre: nombreDeLinea(x) }) }} estilo={{ flex: 1, paddingHorizontal: 10 }} /></View>
  </View>
}

// La oferta en el hilo: solo la última línea de cada una enseña los botones.
// `alLlegar`: la tarjeta llega después que los mensajes y es alta; si es lo último, la lista vuelve a bajar hasta ella
// (más de una vez: el alto de la lista se sabe un instante después que el de la tarjeta).
export function OfertaEnHilo({ id, alLlegar }) {
  const t = usarTema(); const qc = useQueryClient(); const [otro, setOtro] = useState(false); const [n, setN] = useState(null); const [va, setVa] = useState(false); const k = ['oferta-tienda', id]
  const q = useQuery({ queryKey: k, staleTime: 0, queryFn: async () => { const y = await rpc('tienda_oferta_ver', { p_oferta: id }); return y && (await ofertasConDibujo([y]))[0] } }), o = q.data, baja = useRef(alLlegar)
  const valora = usarEstados(o && seValora(o) ? [id] : []).data?.[id]
  useEffect(() => { if (!o || !baja.current) return; const T = [60, 260, 600].map((ms) => setTimeout(baja.current, ms)); return () => T.forEach(clearTimeout) }, [Boolean(o)])
  if (!o) return q.isPending ? <View style={{ height: 260, marginHorizontal: 12, marginVertical: 8, borderRadius: 24, backgroundColor: t.caja, opacity: 0.5 }} /> : null
  const x = { ...o, estado: o.estado_carta }, p = puntoDeOferta(o, o.soy), toca = o.estado === 'abierta' && o.turno === o.soy, comprador = o.soy === 'comprador'
  const pedido = Boolean(o.lineas), quienes = { soy: o.soy, nombreTienda: o.tienda?.nombre, nombreComprador: o.comprador?.nombre, pedido }
  const haz = async (que, precio = null) => { setVa(true); try { await (que === 'quitar' ? quitarDelPedido(id, precio) : rpc('tienda_oferta_responder', { p_oferta: id, p_accion: que, p_precio: precio })); vibrar('bien') } catch (e) { vibrar('mal'); avisar(mensajeDe(e, e.message), 'error') } setVa(false); qc.invalidateQueries({ queryKey: k }); qc.invalidateQueries({ queryKey: ['hilo'] }) }
  // Confirmar que ha llegado (1747): la base mete las cartas en tu colección y las quita de «La quiero», así que se relee todo eso.
  const recibir = async (guardar) => { setVa(true); try { await rpc('tienda_oferta_recibida', { p_oferta: id, p_guardar: guardar }); vibrar('bien'); if (guardar) mirarLogros(o.comprador_id); avisar(!guardar ? 'Confirmado' : Number(o.cartas) > 1 || o.unidades > 1 ? 'Ya están en tu colección' : 'Ya está en tu colección') } catch (e) { vibrar('mal'); avisar(mensajeDe(e, e.message), 'error') } setVa(false); for (const q of [k, ['hilo'], ...(guardar ? DE_COLECCION : [])]) qc.invalidateQueries({ queryKey: q }) }
  const noLlega = async () => { setVa(true); try { await rpc('tienda_oferta_no_llega', { p_oferta: id }); vibrar('bien'); avisar('Se lo hemos dicho a la tienda') } catch (e) { vibrar('mal'); avisar(mensajeDe(e, e.message), 'error') } setVa(false); for (const q of [k, ['hilo']]) qc.invalidateQueries({ queryKey: q }) }
  return <View style={{ marginHorizontal: 12, marginVertical: 8, padding: 14, gap: 14, borderRadius: 24, backgroundColor: t.caja }}>
    {pedido ? <View style={{ gap: 8 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><View style={{ flex: 1, gap: 3 }}><Texto tipo="nota" color="medio">{p.chapa}</Texto><Texto tipo="titulo" numberOfLines={1}>{nombreDePedido(o)}</Texto></View><Texto tipo="titulo">{E(o.precio)}</Texto></View><LineasDePedido o={o} /></View> : <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}><Dibujo x={x} ancho={64} /><View style={{ flex: 1, gap: 5 }}><Texto tipo="nota" color="medio">{p.chapa}</Texto><Texto tipo="fuerte" numberOfLines={1}>{nombreDeLinea(x)}</Texto><Marcas x={x} /><Texto tipo="titulo">{E(o.precio)}{o.unidades > 1 ? ` × ${o.unidades}` : ''}</Texto></View></View>}
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14, rowGap: 6 }}>{[[o.envio === 'correo' ? 'package' : 'users', o.envio === 'correo' ? `${pedido ? 'Un envío' : 'Envío'} ${E(o.envio_precio)}` : 'En mano'], [ICONO_PAGO[o.pago] || 'wallet', NOMBRE_PAGO[o.pago] || o.pago], ['coins', `Total ${E(totalDeOferta(o))}`]].map(([i, y]) => <View key={y} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Icono nombre={i} tamano={17} color="medio" /><Texto tipo="chico" color="medio">{y}</Texto></View>)}</View>
    {!!p.frase && <Texto tipo="chico">{p.frase}</Texto>}
    {comprador && ['aceptada', 'pagada'].includes(o.estado) && !!o.cobro && <Toque vibra="toque" accessibilityLabel={`Copiar ${o.cobro}`} onPress={() => Portapapeles.setStringAsync(o.cobro).then(() => avisar('Copiado'), () => {})} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 50, paddingHorizontal: 16, borderRadius: 18, backgroundColor: t.cajaAlta }}><Icono nombre={ICONO_PAGO[o.pago] || 'wallet'} tamano={20} color="medio" /><Texto tipo="fuerte" numberOfLines={1} estilo={{ flex: 1 }}>{o.cobro}</Texto><Icono nombre="copy" tamano={19} color="medio" /></Toque>}
    {toca && pedido && !comprador ? <ContestarPedido o={o} va={va} aceptar={() => haz('aceptar')} rechazar={() => haz('rechazar')} otroTotal={() => { setN(null); setOtro(true) }} quitarLineas={(L) => haz('quitar', L)} />
      : toca ? <View style={{ flexDirection: 'row', gap: 8 }}><Boton suave texto={comprador ? 'Retirar' : 'Rechazar'} desactivado={va} onPress={() => haz(comprador ? 'retirar' : 'rechazar')} estilo={{ flex: 1, paddingHorizontal: 6, backgroundColor: t.cajaAlta }} /><Boton suave texto={pedido ? 'Otro total' : 'Otro precio'} desactivado={va} onPress={() => { setN(null); setOtro(true) }} estilo={{ flex: 1, paddingHorizontal: 6, backgroundColor: t.cajaAlta }} /><Boton texto="Aceptar" desactivado={va} onPress={() => haz('aceptar')} estilo={{ flex: 1, paddingHorizontal: 6 }} /></View>
      : faltaRecibir(o) ? <View style={{ gap: 8 }}><Boton ancho icono="check" texto={textoDeLlego(o)} desactivado={va} onPress={() => recibir(true)} /><Boton ancho suave texto="Ya lo tenía apuntado" desactivado={va} onPress={() => recibir(false)} estilo={{ backgroundColor: t.cajaAlta }} />{puedeNoLlega(o) && <Boton ancho suave texto={textoDeNoLlego(o)} desactivado={va} onPress={noLlega} estilo={{ backgroundColor: t.cajaAlta }} />}</View>
      : o.estado === 'abierta' && comprador ? <Boton suave texto={pedido ? 'Retirar el pedido' : 'Retirar la oferta'} desactivado={va} onPress={() => haz('retirar')} estilo={{ backgroundColor: t.cajaAlta }} /> : null}
    {valora && <Valorar que="oferta" id={id} nombre={o.tienda?.nombre || 'la tienda'} e={valora} estilo={{ paddingTop: 14, borderTopWidth: 1, borderColor: t.raya }} />}
    <Hoja abierta={otro} alCerrar={() => setOtro(false)} titulo={pedido ? '¿Cuánto por todas?' : '¿A cuánto?'} pie={<Boton ancho texto={n > 0 ? `Ofrecer ${E(n)}` : 'Escribe tu precio'} desactivado={!(n > 0)} onPress={() => { setOtro(false); haz('contraoferta', n) }} />}><View style={{ alignItems: 'center', paddingVertical: 14, gap: 12 }}><CampoDePrecio grande foco valor={n} pista={String(o.precio).replace('.', ',')} alCambiar={setN} nombre="Tu precio" />{(o.pasos || []).slice(-3).map((s, i) => <Texto key={i} tipo="chico" color="medio">{textoDePaso(s, quienes)}</Texto>)}</View></Hoja>
  </View>
}
