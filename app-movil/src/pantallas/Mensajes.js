// Mensajes: la lista y la conversación. Llegan al momento (Supabase en directo) y lo que mandas
// se ve en el acto, con su estado.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ActivityIndicator, Pressable, TextInput, View, useWindowDimensions } from 'react-native'
import * as Clipboard from 'expo-clipboard'
import { FlashList } from '@shopify/flash-list'
import { Image } from 'expo-image'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { KeyboardAvoidingView } from 'react-native-keyboard-controller'
import { useNavigation } from '@react-navigation/native'
import { useHeaderHeight } from '@react-navigation/elements'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { LETRA, M, Seccion, usarAcento, usarTema } from '../base/tema'
import { fondoDeFoto } from '../piezas/FotoProducto'
import { usarYo } from '../base/sesion'
import { supabase } from '../base/supabase'
import { lanzar } from '../base/datos'
import { avisar } from '../base/avisar'
import { ENVIAR } from '../datos/mensajes'
import { Tirar } from '../piezas/Tirar'
import { Texto } from '../piezas/Texto'
import { Toque, vibrar } from '../piezas/Toque'
import { Icono } from '../piezas/Icono'
import { Avatar, Fallo, Ficha, Fila, Siluetas, Vacio, nombreDe } from '../piezas/base'
import { deleteMessage, getOtherParticipant, listConversations, loadThreadMessages, markConversationRead, otherLastReadAt, ponerEnConversacion, reaccionar, reaccionesDe, sendMessage } from '../../../js/messages.js'
import { REACCIONES_MENSAJE, adjuntosDe, cartasDe, etiquetaDeDia, horaDe, ordenarConversaciones, fotosTiendaDe, ofertaTiendaDe, propuestaDe, reaccionesDeMensaje, ultimosDeOfertas, resumenDeUltimo } from '../../../js/mensajes-puro.js'
import { haceCuanto } from '../../../js/foro-comun.js'
import { BotonDeCabecera } from '../navegacion'
import { SinCuenta } from './Coleccion'
import { AvisoDeBloqueo, MasDePersona } from '../piezas/MasDePersona'
import { usarBloqueados } from '../datos/bloqueos'
import { borrarFotos, subirFotos, usarAdjuntos } from '../datos/adjuntos'
import { MandarAlgo } from '../piezas/MandarAlgo'
import { OfertaEnHilo } from '../piezas/ComprarEnTienda'
import { Hoja } from '../piezas/Hoja'
import { Carta } from '../piezas/Carta'
import { E } from '../piezas/dinero'
import { Marcas } from '../tienda/piezas'
import { claveDeCarta } from '../../../js/mi-coleccion/datos.js'

const corto = (iso) => haceCuanto(iso).replace(/^hace /, '').replace('un momento', 'ahora')
const resumen = (m, yo) => { const r = resumenDeUltimo(m, m?.sender_id === yo); return typeof r === 'string' ? r : r?.texto || m?.body || '' }
export default function Mensajes({ navigation }) {
  useLayoutEffect(() => navigation.setOptions({ title: 'Mensajes' }), [])
  return <Seccion value="Comunidad"><ListaDeMensajes navigation={navigation} acento="Comunidad" /></Seccion>
}
// También es la parte «Mensajes» de una tienda (Pedidos): `lista` es lo de esa parte.
export function ListaDeMensajes({ vacio = 'Abre la ficha de alguien y toca «Escribir».', navigation, lista, abajo = 60, acento }) {
  const yo = usarYo(); const t = usarTema(); const a = usarAcento(acento)
  const q = useQuery({ queryKey: ['conversaciones', yo], enabled: Boolean(yo), queryFn: () => listConversations(yo) })
  const qc = useQueryClient(); const [guardadas, setGuardadas] = useState(false); const [de, setDe] = useState(null)
  if (!yo) return <SinCuenta icono="mail" titulo="Tus mensajes" texto="Entra para hablar con la gente de PokeDoc." />
  const todas = ordenarConversaciones((q.data || []).filter((c) => c.otherProfile)); const archivadas = todas.filter((c) => c.archivadaAt)
  const L = guardadas && archivadas.length ? archivadas : todas.filter((c) => !c.archivadaAt)
  const poner = async (que, si) => { const c = de; setDe(null); vibrar('golpe'); qc.setQueryData(['conversaciones', yo], (X) => (X || []).map((x) => (x.conversationId !== c.conversationId ? x : que === 'fijar' ? { ...x, fijadaAt: si ? new Date().toISOString() : null, archivadaAt: si ? null : x.archivadaAt } : { ...x, archivadaAt: si ? new Date().toISOString() : null, fijadaAt: si ? null : x.fijadaAt }))); try { await ponerEnConversacion(c.conversationId, yo, que, si) } catch { avisar('No se ha podido guardar', 'error') } qc.invalidateQueries({ queryKey: ['conversaciones'] }) }
  return <View style={{ flex: 1 }}><FlashList {...lista} data={L} ListHeaderComponent={archivadas.length ? <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: M, paddingBottom: 6 }}><Ficha texto="Todos" puesta={!guardadas} onPress={() => setGuardadas(false)} /><Ficha texto="Archivados" n={archivadas.length} puesta={guardadas} onPress={() => setGuardadas(true)} /></View> : null} keyExtractor={(c) => c.conversationId} contentContainerStyle={{ paddingBottom: abajo }} refreshControl={<Tirar onRefresh={q.refetch} />} ListEmptyComponent={q.isPending ? <Siluetas n={7} /> : q.isError ? <Fallo reintentar={q.refetch} /> : <Vacio icono="mail" titulo="Aún no hay mensajes" texto={vacio} />} renderItem={({ item: c }) => <Fila izquierda={<Avatar perfil={c.otherProfile} tamano={52} />} titulo={<View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Texto tipo="fuerte" numberOfLines={1}>{nombreDe(c.otherProfile)}</Texto>{c.fijadaAt && <Icono nombre="fijar" tamano={14} color="ambar" />}</View>} onLongPress={() => { vibrar('golpe'); setDe(c) }} debajo={<Texto tipo="chico" color={c.unread ? 'texto' : 'medio'} numberOfLines={1} estilo={c.unread && { fontFamily: LETRA.fuerte }}>{resumen(c.lastMessage, yo)}</Texto>} derecha={<View style={{ alignItems: 'flex-end', gap: 5 }}><Texto tipo="nota" color={c.unread ? a.color : 'medio'}>{c.lastMessage && corto(c.lastMessage.created_at)}</Texto>{c.unread && <View style={{ minWidth: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: a.color }}><Texto tipo="nota" color={a.tinta} estilo={{ fontFamily: LETRA.negrita }}>{c.noLeidos}</Texto></View>}</View>} onPress={() => navigation.navigate('Conversacion', { id: c.conversationId, persona: c.otherProfile })} />} />
    <Hoja abierta={Boolean(de)} alCerrar={() => setDe(null)} titulo={de ? nombreDe(de.otherProfile) : undefined}>{de && <><Fila titulo={de.fijadaAt ? 'Quitar de arriba' : 'Fijar arriba'} izquierda={<Icono nombre="fijar" color="medio" />} onPress={() => poner('fijar', !de.fijadaAt)} /><Fila titulo={de.archivadaAt ? 'Sacar de archivados' : 'Archivar'} izquierda={<Icono nombre="folder" color="medio" />} onPress={() => poner('archivar', !de.archivadaAt)} /></>}</Hoja></View>
}
export function Conversacion({ route, navigation }) {
  const { id, persona } = route.params
  const yo = usarYo(); const t = usarTema(); const a = usarAcento('Comunidad'); const s = useSafeAreaInsets(); const alto = useHeaderHeight(); const qc = useQueryClient(); const { width } = useWindowDimensions()
  const lista = useRef(null)
  const [escrito, setEscrito] = useState(route.params.texto || '')
  const [mas, setMas] = useState(false); const bloqueados = usarBloqueados()
  const k = ['hilo', id]
  const q = useQuery({ queryKey: k, enabled: Boolean(yo), queryFn: async () => { const [m, p, l] = await Promise.all([loadThreadMessages(id), persona?.username ? persona : getOtherParticipant(id, yo), otherLastReadAt(id, yo)]); return { m, p, l } } })
  const p = q.data?.p || persona
  useLayoutEffect(() => navigation.setOptions({ headerRight: () => p ? <BotonDeCabecera icono="moreHorizontal" nombre="Más opciones" onPress={() => setMas(true)} /> : null, headerTitle: () => <Toque onPress={() => p?.username && navigation.navigate('Persona', { username: p.username, id: p.id, perfil: p })} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Avatar perfil={p} tamano={36} /><Texto tipo="fuerte" numberOfLines={1}>{nombreDe(p)}</Texto></Toque> }), [p?.id])
  useEffect(() => { if (!yo) return; const leer = () => markConversationRead(id, yo).then(() => { qc.invalidateQueries({ queryKey: ['no-leidos'] }); qc.invalidateQueries({ queryKey: ['conversaciones'] }) }, () => {}); leer(); const c = supabase.channel(`hilo-${id}`).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'private_messages', filter: `conversation_id=eq.${id}` }, (e) => { if (e.new.sender_id !== yo) vibrar(); qc.invalidateQueries({ queryKey: k }); leer() }).on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'conversation_participants', filter: `conversation_id=eq.${id}` }, () => qc.invalidateQueries({ queryKey: k })).subscribe(); return () => { supabase.removeChannel(c) } }, [id, yo])
  const A = usarAdjuntos(q.data?.m); const [mandaAlgo, setMandaAlgo] = useState(false); const [toca, setToca] = useState(null)
  const reac = useQuery({ queryKey: ['reacciones', id], enabled: Boolean(yo), queryFn: () => reaccionesDe(id) })
  const pon = async (m, kind) => { const actual = reaccionesDeMensaje(reac.data, m.id, yo).mia, k2 = actual === kind ? null : kind; setToca(null); vibrar('golpe'); qc.setQueryData(['reacciones', id], (L) => [...(L || []).filter((r) => !(r.message_id === m.id && r.user_id === yo)), ...(k2 ? [{ message_id: m.id, user_id: yo, kind: k2 }] : [])]); try { await reaccionar({ messageId: m.id, conversationId: id, myId: yo, kind: k2, actual }) } catch { reac.refetch() } }
  const borra = async (m) => { setToca(null); qc.setQueryData(k, (d) => d && { ...d, m: d.m.map((x) => (x.id === m.id ? { ...x, deleted_at: new Date().toISOString(), body: '', adjuntos: [] } : x)) }); try { await deleteMessage(m.id); const F = adjuntosDe(m); if (F.length) borrarFotos(F) } catch { avisar('No se ha podido borrar', 'error'); q.refetch() } }
  // Fotos o una carta: el mensaje sale al momento, atenuado hasta que llega.
  const conAdjuntos = async (hacer, provisional) => { const x = escrito.trim(), n = `mio-${Date.now()}`; setEscrito(''); vibrar('golpe'); qc.setQueryData(k, (d) => d && { ...d, m: [...d.m, { id: n, sender_id: yo, body: x, adjuntos: provisional, created_at: new Date().toISOString(), enviando: true }] }); try { await sendMessage(id, yo, x, await hacer()) } catch { setEscrito(x); avisar('No se ha enviado. Prueba otra vez.', 'error'); qc.setQueryData(k, (d) => d && { ...d, m: d.m.filter((y) => y.id !== n) }) } qc.invalidateQueries({ queryKey: k }); qc.invalidateQueries({ queryKey: ['conversaciones'] }) }
  const envia = useMutation({ mutationKey: ENVIAR, onMutate: ({ texto: x, _id }) => { const antes = qc.getQueryData(k); qc.setQueryData(k, (d) => d && { ...d, m: [...d.m, { id: _id, sender_id: yo, body: x, created_at: new Date().toISOString(), enviando: true }] }); return { antes } }, onError: (e, v, c) => { qc.setQueryData(k, (d) => (c?.antes && d ? { ...d, m: d.m.filter((y) => y.id !== v._id) } : d)); setEscrito((y) => y || v.texto); avisar('No se ha enviado. Prueba otra vez.', 'error') } })
  const filas = useMemo(() => { const F = []; let dia = null; for (const m of q.data?.m || []) { const d = m.created_at.slice(0, 10); if (d !== dia) { dia = d; F.push({ id: `d-${d}`, dia: etiquetaDeDia(m.created_at) }) } F.push(m) } return F }, [q.data])
  const conBotones = useMemo(() => ultimosDeOfertas(q.data?.m || []), [q.data])
  const ultimoVisto = q.data?.l && [...(q.data.m || [])].reverse().find((m) => m.sender_id === yo && m.created_at <= q.data.l)?.id
  const mandar = () => { const x = escrito.trim(); if (!x) return; vibrar('golpe'); setEscrito(''); envia.mutate({ conv: id, texto: x, _yo: yo, _id: `mio-${Date.now()}` }) }
  const abreToca = (m) => { if (m.enviando || m.deleted_at) return; vibrar('golpe'); setToca(m) }
  return <Seccion value="Comunidad"><KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" keyboardVerticalOffset={alto - s.bottom}>
    {q.isError && !q.data ? <View style={{ flex: 1 }}><Fallo reintentar={q.refetch} /></View> : q.isPending ? <View style={{ flex: 1 }}><Siluetas n={6} alto={44} /></View> : <FlashList ref={lista} data={filas} keyExtractor={(m) => m.id} maintainVisibleContentPosition={{ startRenderingFromBottom: true, autoscrollToBottomThreshold: 0.3 }} contentContainerStyle={{ paddingVertical: 14 }} keyboardDismissMode="interactive" ListEmptyComponent={<Vacio icono="messageSquare" titulo="Di hola" />} renderItem={({ item: m }) => {
      if (m.dia) return <Texto tipo="nota" color="medio" centro estilo={{ paddingVertical: 14 }}>{m.dia}</Texto>
      const mio = m.sender_id === yo, F = adjuntosDe(m) || [], C = cartasDe(m) || [], P = propuestaDe(m), O = ofertaTiendaDe(m)
      if (O && conBotones.has(m.id)) return <OfertaEnHilo id={O.oferta} alLlegar={m.id === filas.at(-1).id ? () => lista.current?.scrollToEnd({ animated: false }) : null} />
      if (O || fotosTiendaDe(m)) return <Texto tipo="chico" color="medio" centro estilo={{ paddingHorizontal: 40, paddingVertical: 8 }}>{m.body}</Texto>
      if (P) return <Toque disabled={!P.oferta} onPress={() => navigation.navigate('Trato', { id: P.oferta })} estilo={{ alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 8, marginVertical: 6, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 18, backgroundColor: t.caja }}><Icono nombre="arrowLeftRight" tamano={18} color="ambar" /><Texto tipo="chico">{resumen(m, yo) || 'Una propuesta de cambio'}</Texto></Toque>
      return <View style={{ alignItems: mio ? 'flex-end' : 'flex-start', paddingHorizontal: 12, marginBottom: 5, opacity: m.enviando ? 0.6 : 1 }}>{F.map((f, i) => { const u = f.local || A.fotos.get(f.ruta), w = width * 0.62, h = Math.min(w * 1.35, f.w && f.h ? (w * f.h) / f.w : w); return <Toque key={i} disabled={!u} onLongPress={() => abreToca(m)} onPress={() => navigation.navigate('Foto', { src: u })}><Image source={u} style={{ width: w, height: h, borderRadius: 20, marginBottom: 4, backgroundColor: t.caja }} contentFit="cover" /></Toque> })}{C.map((c, i) => <CartaDeMensaje key={i} x={c} A={A.cartas} alMantener={() => abreToca(m)} />)}{(m.deleted_at || !!m.body) && <Pressable delayLongPress={260} onLongPress={() => abreToca(m)} style={{ maxWidth: '80%', paddingHorizontal: 15, paddingVertical: 10, borderRadius: 22, borderBottomRightRadius: mio ? 6 : 22, borderBottomLeftRadius: mio ? 22 : 6, backgroundColor: mio ? a.color : t.caja }}><Texto color={mio ? a.tinta : 'texto'}>{m.deleted_at ? 'Mensaje borrado' : m.body}</Texto><Texto tipo="nota" color={mio ? a.tinta : 'medio'} estilo={{ alignSelf: 'flex-end', opacity: 0.75, marginTop: 1 }}>{m.enviando ? '…' : horaDe(m.created_at)}</Texto></Pressable>}<Reacciones L={reaccionesDeMensaje(reac.data, m.id, yo)} onPress={() => abreToca(m)} />{m.id === ultimoVisto && <Texto tipo="nota" color="medio" estilo={{ marginTop: 2 }}>Visto</Texto>}</View> }} />}
    {p && bloqueados?.includes(p.id) ? <AvisoDeBloqueo persona={p} estilo={{ marginHorizontal: 12, marginBottom: s.bottom + 10 }} /> : <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: 12, paddingTop: 8, paddingBottom: s.bottom + 8, borderTopWidth: 1, borderColor: t.raya, backgroundColor: t.barra }}><Toque accessibilityLabel="Mandar una foto o una carta" vibra="toque" onPress={() => setMandaAlgo(true)} estilo={{ width: 42, height: 46, alignItems: 'center', justifyContent: 'center', marginLeft: -4 }}><Icono nombre="plus" tamano={26} color="medio" /></Toque><TextInput value={escrito} onChangeText={setEscrito} placeholder="Escribe un mensaje" placeholderTextColor={t.medio} multiline style={{ flex: 1, minHeight: 46, maxHeight: 130, paddingHorizontal: 17, paddingVertical: 12, borderRadius: 23, fontSize: 16, fontFamily: LETRA.normal, color: t.texto, backgroundColor: t.oscuro ? '#22303c' : t.cajaAlta }} /><Toque accessibilityLabel="Enviar" disabled={!escrito.trim()} onPress={mandar} estilo={{ width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: escrito.trim() ? a.color : t.cajaAlta }}><Icono nombre="send" tamano={20} color={escrito.trim() ? a.tinta : 'medio'} /></Toque></View>}
    <MandarAlgo abierta={mandaAlgo} cerrar={() => setMandaAlgo(false)} conFotos={(L) => conAdjuntos(() => subirFotos(id, L), L.map((f) => ({ ruta: f.uri, local: f.uri, w: f.width, h: f.height })))} conCarta={(x) => conAdjuntos(async () => [x], [x])} proponer={() => navigation.navigate('Proponer', { otro: p })} />
    <Hoja abierta={Boolean(toca)} alCerrar={() => setToca(null)}>{toca && <><View style={{ flexDirection: 'row', justifyContent: 'center', gap: 14, paddingBottom: 14 }}>{REACCIONES_MENSAJE.map(([kind, icono, que]) => { const si = reaccionesDeMensaje(reac.data, toca.id, yo).mia === kind; return <Toque key={kind} accessibilityLabel={que} accessibilityState={{ selected: si }} onPress={() => pon(toca, kind)} estilo={{ width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center', backgroundColor: si ? a.color : t.caja }}><Icono nombre={icono} tamano={26} color={si ? a.tinta : COLOR_REACCION[kind]} /></Toque> })}</View>{!!toca.body && <Fila titulo="Copiar" izquierda={<Icono nombre="copy" color="medio" />} onPress={() => { Clipboard.setStringAsync(toca.body).then(() => avisar('Copiado'), () => {}); setToca(null) }} />}{toca.sender_id === yo ? <Fila titulo="Borrar para los dos" izquierda={<Icono nombre="trash" color="#f0525f" />} onPress={() => borra(toca)} /> : <Fila titulo="Reportar" izquierda={<Icono nombre="flag" color="medio" />} onPress={() => { setToca(null); setTimeout(() => setMas(true), 240) }} />}</>}</Hoja>
    {p && <MasDePersona abierta={mas} cerrar={() => setMas(false)} persona={p} compartir={false} />}
  </KeyboardAvoidingView></Seccion>
}
const COLOR_REACCION = { like: '#7cbae4', love: '#f16da4', laugh: '#e4b44a', wow: '#9d7bf5' }
function Reacciones({ L, onPress }) {
  const t = usarTema(); if (!L.cuentas.length) return null
  return <Toque onPress={onPress} accessibilityLabel="Reacciones" estilo={{ flexDirection: 'row', gap: 8, marginTop: -8, paddingHorizontal: 9, height: 28, alignItems: 'center', borderRadius: 14, borderWidth: 2, borderColor: t.fondo, backgroundColor: t.cajaAlta }}>{L.cuentas.map((x) => <View key={x.kind} style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}><Icono nombre={REACCIONES_MENSAJE.find((r) => r[0] === x.kind)[1]} tamano={14} color={COLOR_REACCION[x.kind]} />{x.n > 1 && <Texto tipo="nota">{x.n}</Texto>}</View>)}</Toque>
}
// Una carta o un producto mandado en el hilo: con su foto, y al tocarla se abre.
function CartaDeMensaje({ x, A, alMantener }) {
  const t = usarTema(); const nav = useNavigation(); const carta = x.card_id && A.c.get(claveDeCarta(x.card_id, x.market)), caja = x.product_id && A.p.get(Number(x.product_id))
  return <Toque hunde={0.98} onLongPress={alMantener} onPress={() => (carta ? nav.navigate('Carta', { id: carta.id, market: carta.market, carta }) : caja && nav.navigate('Producto', { producto: caja }))} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 12, width: 268, padding: 10, borderRadius: 20, marginBottom: 4, backgroundColor: t.caja }}>{carta ? <Carta carta={carta} ancho={62} /> : <View style={{ width: 62, height: 86, borderRadius: 8, padding: 5, backgroundColor: caja ? fondoDeFoto(t) : t.cajaAlta }}>{caja && <Image source={caja.image} style={{ flex: 1 }} contentFit="contain" />}</View>}<View style={{ flex: 1, gap: 6 }}><Texto tipo="fuerte" numberOfLines={2}>{x.nombre || 'Una carta'}</Texto>{x.idioma && <Marcas x={{ ...x, product_id: x.product_id || null }} sinVersion />}{x.precio > 0 && <Texto tipo="titulo">{E(x.precio)}</Texto>}</View></Toque>
}
