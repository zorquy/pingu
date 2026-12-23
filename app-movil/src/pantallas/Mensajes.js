// Mensajes: la lista y la conversación. Llegan al momento (Supabase en directo) y lo que mandas
// se ve en el acto, con su estado.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ActivityIndicator, TextInput, View, useWindowDimensions } from 'react-native'
import { FlashList } from '@shopify/flash-list'
import { Image } from 'expo-image'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { KeyboardAvoidingView } from 'react-native-keyboard-controller'
import { useHeaderHeight } from '@react-navigation/elements'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { LETRA, M, Seccion, usarAcento, usarTema } from '../base/tema'
import { usarYo } from '../base/sesion'
import { supabase } from '../base/supabase'
import { lanzar } from '../base/datos'
import { avisar } from '../base/avisar'
import { Tirar } from '../piezas/Tirar'
import { Texto } from '../piezas/Texto'
import { Toque, vibrar } from '../piezas/Toque'
import { Icono } from '../piezas/Icono'
import { Avatar, Fallo, Fila, Siluetas, Vacio, deLaWeb, nombreDe } from '../piezas/base'
import { getOtherParticipant, listConversations, loadThreadMessages, markConversationRead, otherLastReadAt, sendMessage } from '../../../js/messages.js'
import { adjuntosDe, cartasDe, etiquetaDeDia, horaDe, propuestaDe, resumenDeUltimo } from '../../../js/mensajes-puro.js'
import { haceCuanto } from '../../../js/foro-comun.js'
import { BotonDeCabecera } from '../navegacion'
import { SinCuenta } from './Coleccion'
import { AvisoDeBloqueo, MasDePersona } from '../piezas/MasDePersona'
import { usarBloqueados } from '../datos/bloqueos'

const corto = (iso) => haceCuanto(iso).replace(/^hace /, '').replace('un momento', 'ahora')
const resumen = (m, yo) => { const r = resumenDeUltimo(m, m?.sender_id === yo); return typeof r === 'string' ? r : r?.texto || m?.body || '' }
export default function Mensajes({ navigation }) {
  const yo = usarYo(); const t = usarTema(); const a = usarAcento('Comunidad')
  const q = useQuery({ queryKey: ['conversaciones', yo], enabled: Boolean(yo), queryFn: () => listConversations(yo) })
  useLayoutEffect(() => navigation.setOptions({ title: 'Mensajes' }), [])
  if (!yo) return <SinCuenta icono="mail" titulo="Tus mensajes" texto="Entra para hablar con la gente de PokeDoc." />
  const L = (q.data || []).filter((c) => !c.archivadaAt && c.otherProfile)
  return <Seccion value="Comunidad"><FlashList data={L} keyExtractor={(c) => c.conversationId} contentContainerStyle={{ paddingBottom: 60 }} refreshControl={<Tirar onRefresh={q.refetch} />} ListEmptyComponent={q.isPending ? <Siluetas n={7} /> : q.isError ? <Fallo reintentar={q.refetch} /> : <Vacio icono="mail" titulo="Aún no hay mensajes" texto="Abre la ficha de alguien y toca «Escribir»." />} renderItem={({ item: c }) => <Fila izquierda={<Avatar perfil={c.otherProfile} tamano={52} />} titulo={nombreDe(c.otherProfile)} debajo={<Texto tipo="chico" color={c.unread ? 'texto' : 'medio'} numberOfLines={1} estilo={c.unread && { fontFamily: LETRA.fuerte }}>{resumen(c.lastMessage, yo)}</Texto>} derecha={<View style={{ alignItems: 'flex-end', gap: 5 }}><Texto tipo="nota" color={c.unread ? a.color : 'medio'}>{c.lastMessage && corto(c.lastMessage.created_at)}</Texto>{c.unread && <View style={{ minWidth: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: a.color }}><Texto tipo="nota" color={a.tinta} estilo={{ fontFamily: LETRA.negrita }}>{c.noLeidos}</Texto></View>}</View>} onPress={() => navigation.navigate('Conversacion', { id: c.conversationId, persona: c.otherProfile })} />} /></Seccion>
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
  const envia = useMutation({ mutationFn: (x) => sendMessage(id, yo, x), onMutate: (x) => { const antes = qc.getQueryData(k); qc.setQueryData(k, (d) => d && { ...d, m: [...d.m, { id: `mio-${Date.now()}`, sender_id: yo, body: x, created_at: new Date().toISOString(), enviando: true }] }); return { antes } }, onError: (e, x, c) => { qc.setQueryData(k, c.antes); setEscrito(x); avisar('No se ha enviado. Prueba otra vez.', 'error') }, onSuccess: () => { qc.invalidateQueries({ queryKey: k }); qc.invalidateQueries({ queryKey: ['conversaciones'] }) } })
  const filas = useMemo(() => { const F = []; let dia = null; for (const m of q.data?.m || []) { const d = m.created_at.slice(0, 10); if (d !== dia) { dia = d; F.push({ id: `d-${d}`, dia: etiquetaDeDia(m.created_at) }) } F.push(m) } return F }, [q.data])
  const ultimoVisto = q.data?.l && [...(q.data.m || [])].reverse().find((m) => m.sender_id === yo && m.created_at <= q.data.l)?.id
  const mandar = () => { const x = escrito.trim(); if (!x) return; vibrar('golpe'); setEscrito(''); envia.mutate(x) }
  return <Seccion value="Comunidad"><KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" keyboardVerticalOffset={alto - s.bottom}>
    {q.isError ? <Fallo reintentar={q.refetch} /> : q.isPending ? <Siluetas n={6} alto={44} /> : <FlashList ref={lista} data={filas} keyExtractor={(m) => m.id} maintainVisibleContentPosition={{ startRenderingFromBottom: true, autoscrollToBottomThreshold: 0.3 }} contentContainerStyle={{ paddingVertical: 14 }} keyboardDismissMode="interactive" ListEmptyComponent={<Vacio icono="messageSquare" titulo="Di hola" />} renderItem={({ item: m }) => {
      if (m.dia) return <Texto tipo="nota" color="medio" centro estilo={{ paddingVertical: 14 }}>{m.dia}</Texto>
      const mio = m.sender_id === yo, F = adjuntosDe(m) || [], C = cartasDe(m) || [], P = propuestaDe(m)
      if (P) return <Toque disabled={!P.oferta} onPress={() => navigation.navigate('Trato', { id: P.oferta })} estilo={{ alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 8, marginVertical: 6, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 18, backgroundColor: t.caja }}><Icono nombre="arrowLeftRight" tamano={18} color="ambar" /><Texto tipo="chico">{resumen(m, yo) || 'Una propuesta de cambio'}</Texto></Toque>
      return <View style={{ alignItems: mio ? 'flex-end' : 'flex-start', paddingHorizontal: 12, marginBottom: 5, opacity: m.enviando ? 0.6 : 1 }}>{F.filter((f) => f.url || f.src).map((f, i) => <Toque key={i} onPress={() => navigation.navigate('Foto', { src: f.url || f.src })}><Image source={deLaWeb(f.url || f.src)} style={{ width: width * 0.62, height: width * 0.62, borderRadius: 20, marginBottom: 4 }} contentFit="cover" /></Toque>)}{C.length > 0 && <View style={{ padding: 12, borderRadius: 18, backgroundColor: t.caja, marginBottom: 4 }}>{C.map((c, i) => <Texto key={i} tipo="fuerte">{c.nombre || c.name}</Texto>)}</View>}{(m.deleted_at || !!m.body) && <View style={{ maxWidth: '80%', paddingHorizontal: 15, paddingVertical: 10, borderRadius: 22, borderBottomRightRadius: mio ? 6 : 22, borderBottomLeftRadius: mio ? 22 : 6, backgroundColor: mio ? a.color : t.caja }}><Texto selectable color={mio ? a.tinta : 'texto'}>{m.deleted_at ? 'Mensaje borrado' : m.body}</Texto><Texto tipo="nota" color={mio ? a.tinta : 'medio'} estilo={{ alignSelf: 'flex-end', opacity: 0.75, marginTop: 1 }}>{m.enviando ? '…' : horaDe(m.created_at)}</Texto></View>}{m.id === ultimoVisto && <Texto tipo="nota" color="medio" estilo={{ marginTop: 2 }}>Visto</Texto>}</View> }} />}
    {p && bloqueados?.includes(p.id) ? <AvisoDeBloqueo persona={p} estilo={{ marginHorizontal: 12, marginBottom: s.bottom + 10 }} /> : <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: 12, paddingTop: 8, paddingBottom: s.bottom + 8, borderTopWidth: 1, borderColor: t.raya, backgroundColor: t.barra }}><TextInput value={escrito} onChangeText={setEscrito} placeholder="Escribe un mensaje" placeholderTextColor={t.medio} multiline style={{ flex: 1, minHeight: 46, maxHeight: 130, paddingHorizontal: 17, paddingVertical: 12, borderRadius: 23, fontSize: 16, fontFamily: LETRA.normal, color: t.texto, backgroundColor: t.oscuro ? '#22303c' : t.cajaAlta }} /><Toque accessibilityLabel="Enviar" disabled={!escrito.trim()} onPress={mandar} estilo={{ width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: escrito.trim() ? a.color : t.cajaAlta }}><Icono nombre="send" tamano={20} color={escrito.trim() ? a.tinta : 'medio'} /></Toque></View>}
    {p && <MasDePersona abierta={mas} cerrar={() => setMas(false)} persona={p} compartir={false} />}
  </KeyboardAvoidingView></Seccion>
}
