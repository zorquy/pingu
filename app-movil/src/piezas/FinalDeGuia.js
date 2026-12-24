// Lo que se hace al acabar una guía: decir que te ha servido, comentarla y avisar de un fallo.
import { useState } from 'react'
import { Alert, TextInput, View } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { LETRA, M, usarAcento, usarTema } from '../base/tema'
import { usarSesion, usarYo } from '../base/sesion'
import { supabase } from '../base/supabase'
import { lanzar } from '../base/datos'
import { avisar } from '../base/avisar'
import { usarBloqueados } from '../datos/bloqueos'
import { createNotification, notifyGuideComment } from '../../../js/notifications.js'
import { haceCuanto } from '../../../js/foro-comun.js'
import { Avatar, Boton, nombreDe } from './base'
import { Hoja } from './Hoja'
import { Icono } from './Icono'
import { MasDePersona } from './MasDePersona'
import { Texto } from './Texto'
import { Toque, vibrar } from './Toque'

export function FinalDeGuia({ g, noticia }) {
  const t = usarTema(); const a = usarAcento(); const yo = usarYo(); const { perfil } = usarSesion(); const nav = useNavigation(); const qc = useQueryClient(); const bloqueados = usarBloqueados()
  const [abre, setAbre] = useState(false); const [fallo, setFallo] = useState(false); const [x, setX] = useState(''); const [cita, setCita] = useState(null); const [va, setVa] = useState(false); const [mas, setMas] = useState(null)
  const kS = ['ha-servido', g.id, yo], kC = ['comentarios-guia', g.id]
  const s = useQuery({ queryKey: kS, queryFn: async () => { const [n, mio] = await Promise.all([supabase.from('guide_helpful').select('*', { count: 'exact', head: true }).eq('guide_id', g.id), yo ? supabase.from('guide_helpful').select('user_id').eq('guide_id', g.id).eq('user_id', yo).maybeSingle() : { data: null }]); return { n: n.count || 0, mio: Boolean(mio.data) } } }).data
  const c = useQuery({ queryKey: kC, queryFn: async () => { const L = lanzar(await supabase.from('guide_comments').select('*').eq('guide_id', g.id).order('created_at').limit(300)); const ids = [...new Set(L.map((y) => y.author_id))]; const P = ids.length ? (await supabase.from('user_profiles').select('id, username, display_name, avatar_url, is_admin, is_creator').in('id', ids)).data || [] : []; return L.map((y) => ({ ...y, p: P.find((z) => z.id === y.author_id) })) } })
  const L = c.data || []
  const con = (f) => () => (yo ? f() : nav.navigate('Entrar'))
  const servido = con(async () => { const si = !s?.mio; vibrar(si ? 'bien' : 'toque'); qc.setQueryData(kS, { n: Math.max(0, (s?.n || 0) + (si ? 1 : -1)), mio: si }); const { error } = si ? await supabase.from('guide_helpful').insert({ guide_id: g.id, user_id: yo }) : await supabase.from('guide_helpful').delete().eq('guide_id', g.id).eq('user_id', yo); if (error) { qc.invalidateQueries({ queryKey: kS }); avisar('No se ha podido guardar', 'error') } })
  const comentar = async () => {
    const body = x.trim(); if (!body || va) return; setVa(true)
    try { lanzar(await supabase.from('guide_comments').insert({ guide_id: g.id, author_id: yo, body, reply_to_id: cita?.id || null })); vibrar('bien'); setX(''); setCita(null); await c.refetch(); notifyGuideComment({ guideAuthorId: g.author_id, actorId: yo, guideTitle: g.title, guideSlug: g.slug, replyToAuthorId: cita?.author_id || null, esNoticia: noticia }).catch(() => {}) } catch { avisar('No se ha publicado. Prueba otra vez.', 'error') } setVa(false)
  }
  const borrar = (y) => Alert.alert('¿Borrar el comentario?', '', [{ text: 'No', style: 'cancel' }, { text: 'Borrar', style: 'destructive', onPress: async () => { const { error } = await supabase.from('guide_comments').delete().eq('id', y.id); if (error) avisar('No se ha podido borrar', 'error'); c.refetch() } }])
  const staff = perfil?.is_admin || perfil?.is_moderator
  const Bot = ({ icono, texto, onPress, si, color }) => <Toque vibra={null} accessibilityState={{ selected: Boolean(si) }} onPress={onPress} estilo={{ flex: 1, minHeight: 78, alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 22, backgroundColor: si ? `${color}2e` : t.caja }}><Icono nombre={icono} tamano={24} color={si ? color : 'texto'} /><Texto tipo="chico" numberOfLines={1} estilo={{ fontFamily: 'Inter_600SemiBold' }}>{texto}</Texto></Toque>
  const Uno = ({ y }) => { const deQuien = y.reply_to_id && L.find((z) => z.id === y.reply_to_id); return <View style={{ paddingHorizontal: M, paddingVertical: 14, gap: 8, borderTopWidth: 1, borderColor: t.raya }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Avatar perfil={y.p} tamano={34} /><Texto tipo="fuerte" numberOfLines={1} estilo={{ flex: 1 }}>{nombreDe(y.p)}</Texto><Texto tipo="nota" color="medio">{haceCuanto(y.created_at)}</Texto></View>
    {deQuien && <Texto tipo="nota" color={a.color}>A {nombreDe(deQuien.p)}</Texto>}
    <Texto>{y.body}</Texto>
    {yo && <View style={{ flexDirection: 'row', marginLeft: -10 }}><Toque onPress={() => { setCita(y); vibrar('toque') }} estilo={{ minHeight: 42, justifyContent: 'center', paddingHorizontal: 10 }}><Texto tipo="chico" color="medio">Responder</Texto></Toque>{y.author_id === yo || staff ? <Toque onPress={() => borrar(y)} estilo={{ minHeight: 42, justifyContent: 'center', paddingHorizontal: 10 }}><Texto tipo="chico" color="medio">Borrar</Texto></Toque> : null}{y.author_id !== yo && y.p && <Toque accessibilityLabel="Más opciones" onPress={() => { setAbre(false); setTimeout(() => setMas(y), 240) }} estilo={{ minHeight: 42, justifyContent: 'center', paddingHorizontal: 10 }}><Icono nombre="moreHorizontal" tamano={20} color="medio" /></Toque>}</View>}
  </View> }
  return <View style={{ gap: 12 }}>
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <Bot icono={s?.mio ? 'heartLleno' : 'heart'} si={s?.mio} color="#f16da4" texto={`${noticia ? 'Me gusta' : 'Me sirve'}${s?.n ? ` · ${s.n}` : ''}`} onPress={servido} />
      <Bot icono="messageSquare" texto={L.length ? `${L.length} ${L.length === 1 ? 'comentario' : 'comentarios'}` : 'Comentar'} onPress={() => { vibrar('toque'); setAbre(true) }} />
      <Bot icono="flag" texto="Hay un fallo" onPress={con(() => { vibrar('toque'); setFallo(true) })} />
    </View>
    <Hoja abierta={abre} alCerrar={() => setAbre(false)} titulo="Comentarios" pie={yo ? <View style={{ gap: 8 }}>{cita && <View style={{ flexDirection: 'row', alignItems: 'center' }}><Texto tipo="chico" color="medio" numberOfLines={1} estilo={{ flex: 1 }}>A {nombreDe(cita.p)}: {cita.body}</Texto><Toque accessibilityLabel="Quitar la respuesta" onPress={() => setCita(null)} estilo={{ padding: 8 }}><Icono nombre="x" tamano={18} color="medio" /></Toque></View>}<View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}><TextInput value={x} onChangeText={setX} placeholder="Escribe un comentario" placeholderTextColor={t.medio} multiline style={{ flex: 1, minHeight: 48, maxHeight: 120, paddingHorizontal: 17, paddingVertical: 13, borderRadius: 24, fontSize: 16, fontFamily: LETRA.normal, color: t.texto, backgroundColor: t.cajaAlta }} /><Toque accessibilityLabel="Publicar" disabled={!x.trim() || va} onPress={comentar} estilo={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: x.trim() ? a.color : t.cajaAlta }}><Icono nombre="send" tamano={20} color={x.trim() ? a.tinta : 'medio'} /></Toque></View></View> : <Boton texto="Entrar para comentar" onPress={() => { setAbre(false); nav.navigate('Entrar') }} />}>
      {L.filter((y) => !bloqueados?.includes(y.author_id)).map((y) => <Uno key={y.id} y={y} />)}
      {!L.length && !c.isPending && <Texto color="medio" centro estilo={{ padding: 30 }}>Aún no ha comentado nadie.</Texto>}
    </Hoja>
    <AvisarDeFallo abierta={fallo} cerrar={() => setFallo(false)} g={g} yo={yo} />
    {mas && <MasDePersona abierta cerrar={() => setMas(null)} persona={mas.p} compartir={false} reporte={['guide_comment', mas.id]} />}
  </View>
}
function AvisarDeFallo({ abierta, cerrar, g, yo }) {
  const t = usarTema(); const [x, setX] = useState(''); const [cita, setCita] = useState(''); const [va, setVa] = useState(false)
  const caja = { padding: 16, borderRadius: 18, fontSize: 16, fontFamily: LETRA.normal, color: t.texto, backgroundColor: t.caja }
  const mandar = async () => { setVa(true); const { error } = await supabase.from('guide_suggestions').insert({ guide_id: g.id, author_id: yo, quote: cita.trim() || null, body: x.trim() }); setVa(false); if (error) return avisar('No se ha podido enviar', 'error'); vibrar('bien'); setX(''); setCita(''); cerrar(); avisar('Enviado. ¡Gracias!', 'bien'); if (g.author_id && g.author_id !== yo) createNotification({ recipientId: g.author_id, actorId: yo, type: 'guide_suggestion', title: 'Te sugieren una corrección', body: g.title, link: `/perfil?sugerencias=${encodeURIComponent(g.id)}#guides` }).catch(() => {}) }
  return <Hoja abierta={abierta} alCerrar={cerrar} titulo="¿Qué está mal?" pie={<Boton texto={va ? 'Enviando…' : 'Enviar'} desactivado={va || !x.trim()} onPress={mandar} />}><View style={{ paddingHorizontal: M, gap: 10 }}><TextInput value={x} onChangeText={setX} multiline textAlignVertical="top" maxLength={1500} placeholder="Cuéntaselo a quien la escribió" placeholderTextColor={t.medio} style={{ ...caja, minHeight: 110 }} /><TextInput value={cita} onChangeText={setCita} maxLength={300} placeholder="¿En qué frase? (si quieres)" placeholderTextColor={t.medio} style={{ ...caja, minHeight: 54 }} /></View></Hoja>
}
