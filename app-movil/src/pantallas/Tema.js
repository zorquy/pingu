// Un tema del foro: se lee como una conversación y se contesta abajo, con el teclado pegado.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Alert, ScrollView, TextInput, View } from 'react-native'
import { FlashList } from '../piezas/Lista'
import { usarFlechas } from '../piezas/Flechas'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { KeyboardAvoidingView } from 'react-native-keyboard-controller'
import { useHeaderHeight } from '@react-navigation/elements'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { BotonDeCabecera } from '../navegacion'
import { LETRA, M, Seccion, usarAcento, usarTema } from '../base/tema'
import { usarSesion, usarYo } from '../base/sesion'
import { supabase } from '../base/supabase'
import { lanzar } from '../base/datos'
import { avisar } from '../base/avisar'
import { WEB } from '../base/arranque'
import { textoPlano } from '../base/html'
import { Tirar } from '../piezas/Tirar'
import { Texto } from '../piezas/Texto'
import { Toque, vibrar } from '../piezas/Toque'
import { Icono } from '../piezas/Icono'
import { Html } from '../piezas/Html'
import { Hoja } from '../piezas/Hoja'
import { MasDePersona } from '../piezas/MasDePersona'
import { usarBloqueados } from '../datos/bloqueos'
import { Avatar, Boton, Fallo, Ficha, Fila, Siluetas, Vacio, nombreDe } from '../piezas/base'
import { haceCuanto } from '../../../js/foro-comun.js'
import { usarSalas } from './Foro'
import { fuera } from '../enlaces'
import { CrearEncuesta, Encuesta, encuestaVacia, falloDeEncuesta } from '../piezas/Encuesta'
import { crearEncuesta } from '../../../js/encuesta.js'
import { AVISO_VENTA, MOTIVOS, cerrarTemas, hablaDeVenderFuera, motivoDe } from '../../../js/foro-cierre.js'

const irACambios = (nav) => nav.navigate('Secciones', { screen: 'Colección', params: { parte: { id: 'cambios' } } }, { pop: true })

const escapar = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
export const aHtml = (s) => s.trim().split(/\n{2,}/).map((p) => `<p>${escapar(p).replace(/\n/g, '<br>')}</p>`).join('')

export default function Tema({ route, navigation }) {
  const { id } = route.params
  const t = usarTema()
  const a = usarAcento('Comunidad')
  const s = useSafeAreaInsets()
  const yo = usarYo()
  const { perfil } = usarSesion()
  const qc = useQueryClient()
  const lista = useRef(null); const { p: alMover, flecha, lejos } = usarFlechas(lista)
  const alto = useHeaderHeight()
  const [escrito, setEscrito] = useState('')
  const [cita, setCita] = useState(null); const [edita, setEdita] = useState(null); const [mio, setMio] = useState(null); const [deTema, setDeTema] = useState(false); const [titulo, setTitulo] = useState(null)
  // Reportar o bloquear a quien ha escrito; y lo de quien tienes bloqueado, plegado hasta que lo tocas.
  const [mas, setMas] = useState(null); const bloqueados = usarBloqueados(); const [vistos, setVistos] = useState([])
  const k = ['tema', id]
  const q = useQuery({ queryKey: k, queryFn: async () => {
    const tema = lanzar(await supabase.from('forum_threads').select('*').eq('id', id).maybeSingle())
    if (!tema) return null
    const M = lanzar(await supabase.from('forum_posts').select('id, author_id, body_html, created_at, edited_at, reply_to_id').eq('thread_id', id).is('oculto_spam_at', null).order('created_at').limit(500))
    const ids = [...new Set(M.map((m) => m.author_id).filter(Boolean))]
    const [P, R] = await Promise.all([ids.length ? supabase.from('user_profiles').select('id, username, display_name, avatar_url, is_admin, is_moderator, is_creator').in('id', ids) : { data: [] }, M.length ? supabase.from('forum_post_reactions').select('post_id, user_id, kind').in('post_id', M.map((m) => m.id)) : { data: [] }])
    return { tema, mensajes: M, gente: P.data || [], gracias: R.data || [] }
  } })
  const d = q.data
  // Desde un aviso se llega a SU mensaje, marcado: por el ancla del enlace o, si no lleva, el último que había entonces.
  const voy = useRef(route.params.mensaje); const [marcado, setMarcado] = useState(null)
  useEffect(() => {
    if (!voy.current || !d?.mensajes || q.isFetching) return
    const L = d.mensajes, hasta = Date.parse(route.params.cuando) + 5000 || Infinity
    const n = voy.current === 'ultimo' ? L.findLastIndex((m) => Date.parse(m.created_at) <= hasta) : L.findIndex((m) => String(m.id) === voy.current)
    if (n < 0 && voy.current !== 'ultimo') avisar('Ese mensaje ya no está')
    voy.current = null
    if (n < 0) return
    setMarcado(L[n].id)
    const T = n ? [150, 500].map((ms) => setTimeout(() => lista.current?.scrollToIndex({ index: n, animated: false }), ms)) : []
    return () => T.forEach(clearTimeout)
  }, [d, q.isFetching])
  useEffect(() => { if (d?.tema) supabase.rpc('forum_ver_tema', { p_thread: id }).then(() => {}, () => {}); if (yo && d?.tema) supabase.from('forum_thread_reads').upsert({ user_id: yo, thread_id: id, last_read_at: new Date().toISOString() }).then(() => {}, () => {}) }, [Boolean(d), yo])
  const sigo = useQuery({ queryKey: ['sigo', id, yo], enabled: Boolean(yo), queryFn: async () => Boolean(lanzar(await supabase.from('forum_subscriptions').select('thread_id').eq('user_id', yo).eq('thread_id', id).maybeSingle())) })
  // Lo mismo que deja la base: lo tuyo lo cambias tú; el equipo, lo de todos.
  const staff = Boolean(perfil?.is_admin || perfil?.is_moderator), mando = Boolean(d?.tema && (staff || d.tema.author_id === yo))
  const [cierra, setCierra] = useState(false)
  const cerrarCon = async (m) => { setCierra(false); vibrar('golpe'); const antes = qc.getQueryData(k); qc.setQueryData(k, (x) => ({ ...x, tema: { ...x.tema, is_locked: true, cierre: m.id } })); const { data, error } = await cerrarTemas(supabase, [id], m.id); if (error || !data?.length) { qc.setQueryData(k, antes); avisar('No se ha podido cerrar', 'error') } else { avisar('Cerrado'); qc.invalidateQueries({ queryKey: ['temas'] }) } }
  const cambiarTema = async (c, dicho) => { setDeTema(false); setTitulo(null); const antes = qc.getQueryData(k); qc.setQueryData(k, (x) => ({ ...x, tema: { ...x.tema, ...c } })); vibrar('golpe'); const { error } = await supabase.from('forum_threads').update(c).eq('id', id); if (error) { qc.setQueryData(k, antes); avisar('No se ha podido guardar', 'error') } else { avisar(dicho); qc.invalidateQueries({ queryKey: ['temas'] }) } }
  const borrarTema = () => { setDeTema(false); Alert.alert('¿Borrar el tema entero?', 'No se puede recuperar.', [{ text: 'No', style: 'cancel' }, { text: 'Borrar', style: 'destructive', onPress: async () => { const { error } = await supabase.from('forum_threads').delete().eq('id', id); if (error) return avisar('No se ha podido borrar', 'error'); qc.invalidateQueries({ queryKey: ['temas'] }); navigation.goBack() } }]) }
  const borrarMensaje = (m) => { setMio(null); Alert.alert('¿Borrar el mensaje?', '', [{ text: 'No', style: 'cancel' }, { text: 'Borrar', style: 'destructive', onPress: async () => { const antes = qc.getQueryData(k); qc.setQueryData(k, (x) => ({ ...x, mensajes: x.mensajes.filter((y) => y.id !== m.id) })); const { error } = await supabase.from('forum_posts').delete().eq('id', m.id); if (error) { qc.setQueryData(k, antes); avisar('No se ha podido borrar', 'error') } } }]) }
  // Aquí solo se corrige texto: un mensaje con fotos, enlaces o negritas las perdería, y se cambia en la web.
  const sencillo = (h) => !/<(?!\/?p\b|br\b)/i.test(h || '')
  const campo = useRef(null)
  const corregir = (m) => { setMio(null); setTimeout(() => campo.current?.focus(), 350); setCita(null); setEdita(m); setEscrito(m.body_html.replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>\s*<p[^>]*>/gi, '\n\n').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')) }
  const guardarEdicion = async () => { const m = edita, html = aHtml(escrito), texto = escrito, antes = qc.getQueryData(k); setEdita(null); setEscrito(''); qc.setQueryData(k, (x) => ({ ...x, mensajes: x.mensajes.map((y) => (y.id === m.id ? { ...y, body_html: html, edited_at: new Date().toISOString() } : y)) })); const { error } = await supabase.from('forum_posts').update({ body_html: html }).eq('id', m.id); if (error) { qc.setQueryData(k, antes); setEdita(m); setEscrito(texto); avisar('No se ha podido guardar', 'error') } else vibrar('bien') }
  const seguir = async () => { const si = !sigo.data; qc.setQueryData(['sigo', id, yo], si); vibrar('golpe'); const { error } = si ? await supabase.from('forum_subscriptions').insert({ user_id: yo, thread_id: id }) : await supabase.from('forum_subscriptions').delete().eq('user_id', yo).eq('thread_id', id); if (error) { qc.setQueryData(['sigo', id, yo], !si); avisar('No se ha podido guardar', 'error') } else avisar(si ? 'Te avisamos cuando contesten' : 'Ya no lo sigues') }
  useLayoutEffect(() => navigation.setOptions({ title: '', headerRight: () => yo ? <View style={{ flexDirection: 'row' }}><BotonDeCabecera icono="bookmark" nombre={sigo.data ? 'Dejar de seguir' : 'Seguir el tema'} punto={Boolean(sigo.data)} onPress={seguir} />{mando && <BotonDeCabecera icono="moreHorizontal" nombre="Opciones del tema" onPress={() => setDeTema(true)} />}</View> : null }), [sigo.data, yo, mando])
  const enviar = useMutation({
    mutationFn: async (v) => lanzar(await supabase.from('forum_posts').insert({ thread_id: id, author_id: yo, body_html: v.html, reply_to_id: v.cita?.id || null }).select('id').single()),
    onMutate: (v) => { const antes = qc.getQueryData(k); qc.setQueryData(k, (x) => ({ ...x, mensajes: [...x.mensajes, { id: `mio-${Date.now()}`, author_id: yo, body_html: v.html, created_at: new Date().toISOString(), reply_to_id: v.cita?.id, enviando: true }], gente: x.gente.some((p) => p.id === yo) ? x.gente : [...x.gente, perfil || { id: yo }] })); setTimeout(() => lista.current?.scrollToEnd({ animated: true }), 80); return { antes } },
    onError: (e, v, c) => { qc.setQueryData(k, c.antes); setEscrito(v.texto); setCita(v.cita); avisar('No se ha podido publicar', 'error') },
    onSuccess: () => { vibrar('bien'); qc.invalidateQueries({ queryKey: k }); qc.invalidateQueries({ queryKey: ['temas'] }) },
  })
  const mandar = () => { if (!escrito.trim()) return; if (edita) return guardarEdicion(); enviar.mutate({ html: aHtml(escrito), texto: escrito, cita }); setEscrito(''); setCita(null) }
  const gracias = async (m) => { if (!yo) return navigation.navigate('Entrar'); const mia = d.gracias.some((r) => r.post_id === m.id && r.user_id === yo); vibrar('golpe'); qc.setQueryData(k, (x) => ({ ...x, gracias: mia ? x.gracias.filter((r) => !(r.post_id === m.id && r.user_id === yo)) : [...x.gracias, { post_id: m.id, user_id: yo, kind: 'like' }] })); const { error } = mia ? await supabase.from('forum_post_reactions').delete().eq('post_id', m.id).eq('user_id', yo) : await supabase.from('forum_post_reactions').insert({ post_id: m.id, user_id: yo, kind: 'like' }); if (error) q.refetch() }
  if (q.isError && !d) return <Fallo reintentar={q.refetch} />
  if (d === null) return <Vacio icono="messageSquare" titulo="Este tema ya no está" texto="Lo han borrado o cambiado de sitio." boton="Ir al foro" onPress={() => navigation.navigate('Comunidad', { parte: { id: 'foro', en: Date.now() } })} />
  const de = (x) => d.gente.find((p) => p.id === x)
  return (
    <Seccion value="Comunidad">
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" keyboardVerticalOffset={alto - s.bottom}>
        {/* Arriba del todo, quieta; ya metido en el hilo (o llegando de un aviso), lo que crezca por encima no te mueve lo que lees. */}
        <View style={{ flex: 1 }}><FlashList ref={lista} {...alMover} maintainVisibleContentPosition={{ disabled: !lejos && !route.params.mensaje }} data={d?.mensajes || []} keyExtractor={(m) => m.id} contentContainerStyle={{ paddingBottom: 24 }} keyboardDismissMode="interactive" keyboardShouldPersistTaps="handled" refreshControl={<Tirar onRefresh={q.refetch} />}
          ListHeaderComponent={<View style={{ paddingHorizontal: M, paddingBottom: 6 }}><Texto tipo="grande" estilo={{ fontSize: 24, lineHeight: 29 }}>{d?.tema?.title || route.params.titulo || ''}</Texto><Encuesta tema={id} /></View>}
          ListEmptyComponent={q.isPending ? <Siluetas n={4} alto={110} /> : null}
          renderItem={({ item: m, index }) => { const p = de(m.author_id), citado = m.reply_to_id && d.mensajes.find((x) => x.id === m.reply_to_id), G = d.gracias.filter((r) => r.post_id === m.id), mia = G.some((r) => r.user_id === yo); if (bloqueados?.includes(m.author_id) && !vistos.includes(m.id)) return <Toque hunde={0.985} onPress={() => setVistos((L) => [...L, m.id])} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: M, minHeight: 54, borderTopWidth: 1, borderColor: t.raya }}><Icono nombre="ban" tamano={18} color="medio" /><Texto tipo="chico" color="medio" estilo={{ flex: 1 }}>Mensaje de alguien que has bloqueado</Texto><Texto tipo="chico">Ver</Texto></Toque>; return (
            <View style={{ paddingHorizontal: M, paddingVertical: 16, gap: 12, borderTopWidth: index ? 1 : 0, borderColor: t.raya, opacity: m.enviando ? 0.6 : 1, backgroundColor: m.id === marcado ? `${a.color}1c` : 'transparent' }}>
              <Toque hunde={0.985} disabled={!p?.username} onPress={() => navigation.navigate('Persona', { username: p.username, id: p.id, perfil: p })} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}><Avatar perfil={p || { display_name: 'PokeDoc' }} tamano={40} /><View style={{ flex: 1 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Texto tipo="fuerte" color={p?.is_admin ? 'ambar' : 'texto'}>{p ? nombreDe(p) : 'PokeDoc'}</Texto>{p?.is_creator && <Icono nombre="checkCircle" tamano={15} color="#3b9fe0" />}</View><Texto tipo="nota" color="medio">{m.enviando ? 'Enviando…' : haceCuanto(m.created_at)}{m.edited_at ? ' · editado' : ''}</Texto></View></Toque>
              {citado && <View style={{ paddingLeft: 12, borderLeftWidth: 3, borderColor: a.color }}><Texto tipo="nota" color={a.color}>{nombreDe(de(citado.author_id))}</Texto><Texto tipo="chico" color="medio" numberOfLines={2}>{textoPlano(citado.body_html)}</Texto></View>}
              <Html html={m.body_html} chico />
              {!m.enviando && <View style={{ flexDirection: 'row', gap: 8, marginLeft: -8 }}><Toque accessibilityLabel="Dar las gracias" accessibilityState={{ selected: mia }} hunde={0.9} onPress={() => gracias(m)} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 10 }}><Icono nombre="heart" tamano={20} color={mia ? '#f16da4' : 'medio'} />{G.length > 0 && <Texto tipo="chico" color={mia ? '#f16da4' : 'medio'}>{G.length}</Texto>}</Toque>{yo && !d.tema.is_locked && <Toque hunde={0.92} onPress={() => { setCita(m); vibrar() }} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 10 }}><Icono nombre="messageSquare" tamano={19} color="medio" /><Texto tipo="chico" color="medio">Responder</Texto></Toque>}{yo && m.author_id === yo && <Toque accessibilityLabel="Opciones de tu mensaje" hunde={0.9} onPress={() => { vibrar(); setMio(m) }} estilo={{ minHeight: 44, paddingHorizontal: 10, justifyContent: 'center' }}><Icono nombre="moreHorizontal" tamano={20} color="medio" /></Toque>}{staff && m.author_id !== yo && <Toque accessibilityLabel="Borrar el mensaje" hunde={0.9} onPress={() => borrarMensaje(m)} estilo={{ minHeight: 44, paddingHorizontal: 10, justifyContent: 'center' }}><Icono nombre="trash" tamano={19} color="medio" /></Toque>}{yo && p && m.author_id !== yo && <Toque accessibilityLabel="Más opciones" hunde={0.9} onPress={() => setMas({ p, id: m.id })} estilo={{ width: 44, minHeight: 44, marginLeft: 'auto', marginRight: -10, alignItems: 'center', justifyContent: 'center' }}><Icono nombre="moreHorizontal" tamano={20} color="medio" /></Toque>}</View>}
            </View>) }} />{flecha}</View>
        {d?.tema?.is_locked && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: M, paddingTop: 14, paddingBottom: s.bottom + 14, borderTopWidth: 1, borderColor: t.raya, backgroundColor: t.barra }}><Icono nombre="lock" tamano={22} color="medio" /><View style={{ flex: 1 }}><Texto tipo="fuerte">Tema cerrado{motivoDe(d.tema).id ? ` · ${motivoDe(d.tema).nombre}` : ''}</Texto><Texto tipo="chico" color="medio">{motivoDe(d.tema).nota}</Texto></View>{d.tema.cierre === 'venta' && <Boton texto="Cambios" onPress={() => irACambios(navigation)} />}</View>}
        <Hoja abierta={cierra} alCerrar={() => setCierra(false)} titulo="¿Por qué lo cierras?">{MOTIVOS.map((m, k) => <Fila key={m.nombre} sinRaya={k === MOTIVOS.length - 1} titulo={m.nombre} izquierda={<Icono nombre={m.icono} color="medio" />} onPress={() => cerrarCon(m)} />)}</Hoja>
        {yo && d?.tema && !d.tema.is_locked && <View style={{ paddingHorizontal: 12, paddingTop: 8, paddingBottom: s.bottom + 8, borderTopWidth: 1, borderColor: t.raya, backgroundColor: t.barra, gap: 8 }}>
          {edita && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 10, borderLeftWidth: 3, borderColor: a.color }}><Texto tipo="chico" color="medio" estilo={{ flex: 1 }}>Corrigiendo tu mensaje</Texto><Toque accessibilityLabel="Dejarlo como estaba" onPress={() => { setEdita(null); setEscrito('') }} estilo={{ padding: 8 }}><Icono nombre="x" tamano={18} color="medio" /></Toque></View>}
          {cita && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 10, borderLeftWidth: 3, borderColor: a.color }}><Texto tipo="chico" color="medio" numberOfLines={1} estilo={{ flex: 1 }}>{nombreDe(de(cita.author_id))}: {textoPlano(cita.body_html)}</Texto><Toque accessibilityLabel="Quitar la cita" onPress={() => setCita(null)} estilo={{ padding: 8 }}><Icono nombre="x" tamano={18} color="medio" /></Toque></View>}
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}><TextInput ref={campo} value={escrito} onChangeText={setEscrito} placeholder="Escribe una respuesta" placeholderTextColor={t.medio} multiline style={{ flex: 1, minHeight: 46, maxHeight: 140, paddingHorizontal: 17, paddingTop: 12, paddingBottom: 12, borderRadius: 23, fontSize: 16, fontFamily: LETRA.normal, color: t.texto, backgroundColor: t.oscuro ? '#22303c' : t.cajaAlta }} /><Toque accessibilityLabel="Enviar" vibra="golpe" disabled={!escrito.trim()} onPress={mandar} estilo={{ width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: escrito.trim() ? a.color : t.cajaAlta }}><Icono nombre={edita ? 'check' : 'send'} tamano={20} color={escrito.trim() ? a.tinta : 'medio'} /></Toque></View>
        </View>}
        <Hoja abierta={Boolean(mio)} alCerrar={() => setMio(null)}>{mio && <>{sencillo(mio.body_html) ? <Fila titulo="Corregir" izquierda={<Icono nombre="edit" color="medio" />} onPress={() => corregir(mio)} /> : <Fila titulo="Corregir en la web" debajo="Lleva fotos o formato" izquierda={<Icono nombre="edit" color="medio" />} onPress={() => { setMio(null); fuera(`${WEB}/tema/${id}#mensaje-${mio.id}`) }} />}<Fila sinRaya titulo="Borrar" izquierda={<Icono nombre="trash" color="#f0525f" />} onPress={() => borrarMensaje(mio)} /></>}</Hoja>
        <Hoja abierta={deTema} alCerrar={() => { setDeTema(false); setTitulo(null) }} titulo={titulo == null ? undefined : 'El título'} pie={titulo == null ? null : <Boton ancho texto="Guardar" desactivado={titulo.trim().length < 4} onPress={() => cambiarTema({ title: titulo.trim() }, 'Título cambiado')} />}>{d?.tema && (titulo != null ? <TextInput autoFocus value={titulo} onChangeText={setTitulo} multiline maxLength={140} style={{ marginHorizontal: M, padding: 16, borderRadius: 20, fontSize: 19, fontFamily: LETRA.titulo, color: t.texto, backgroundColor: t.caja }} /> : <><Fila titulo="Cambiar el título" izquierda={<Icono nombre="edit" color="medio" />} onPress={() => setTitulo(d.tema.title)} />{staff && <Fila titulo={d.tema.is_pinned ? 'Quitar de arriba' : 'Fijar arriba'} izquierda={<Icono nombre="fijar" color="medio" />} onPress={() => cambiarTema({ is_pinned: !d.tema.is_pinned }, d.tema.is_pinned ? 'Ya no está fijado' : 'Fijado')} />}{staff && <Fila titulo={d.tema.is_locked ? 'Abrir el tema' : 'Cerrar el tema'} debajo={d.tema.is_locked ? undefined : 'Nadie más podrá contestar'} izquierda={<Icono nombre="lock" color="medio" />} onPress={() => { if (d.tema.is_locked) return cambiarTema({ is_locked: false, ...('cierre' in d.tema ? { cierre: null } : {}) }, 'Abierto'); setDeTema(false); setTimeout(() => setCierra(true), 350) }} />}{(staff || (d.tema.post_count || 0) <= 1) && <Fila sinRaya titulo="Borrar el tema" izquierda={<Icono nombre="trash" color="#f0525f" />} onPress={borrarTema} />}</>)}</Hoja>
        {mas && <MasDePersona abierta={Boolean(mas.id)} cerrar={() => setMas((x) => x && { ...x, id: null })} persona={mas.p} compartir={false} reporte={['forum_post', mas.id]} />}
      </KeyboardAvoidingView>
    </Seccion>
  )
}
export function TemaNuevo({ route, navigation }) {
  const t = usarTema()
  const yo = usarYo()
  const qc = useQueryClient()
  const salas = usarSalas()
  const S = (salas.data?.salas || []).filter((x) => x.post_policy === 'todos')
  const [sala, setSala] = useState(route.params?.board || null)
  const [elegir, setElegir] = useState(false)
  const [titulo, setTitulo] = useState('')
  const [texto, setTexto] = useState('')
  const [manda, setManda] = useState(false); const [encuesta, setEncuesta] = useState(null)
  const vale = sala && titulo.trim().length > 3 && texto.trim().length > 1 && !manda
  const publicar = async () => {
    const mal = falloDeEncuesta(encuesta); if (mal) return avisar(mal, 'error')
    setManda(true)
    try {
      const tema = lanzar(await supabase.from('forum_threads').insert({ board_id: sala.id, author_id: yo, title: titulo.trim() }).select('id').single())
      const { error } = await supabase.from('forum_posts').insert({ thread_id: tema.id, author_id: yo, body_html: aHtml(texto) })
      if (error) { await supabase.from('forum_threads').delete().eq('id', tema.id); throw error }
      if (encuesta && await crearEncuesta(tema.id, { ...encuesta, pregunta: encuesta.pregunta.trim(), etiquetas: encuesta.etiquetas.map((x) => x.trim()).filter(Boolean) })) avisar('El tema está publicado, pero la encuesta no ha llegado', 'error')
      vibrar('bien'); qc.invalidateQueries({ queryKey: ['temas'] }); navigation.replace('Tema', { id: tema.id, titulo: titulo.trim() })
    } catch (e) { setManda(false); avisar('No se ha podido publicar', 'error') }
  }
  useLayoutEffect(() => navigation.setOptions({ title: 'Tema nuevo', headerRight: () => <Boton texto={manda ? '…' : 'Publicar'} desactivado={!vale} onPress={publicar} estilo={{ minHeight: 40, paddingHorizontal: 16 }} /> }), [vale, manda, sala, titulo, texto, encuesta])
  return (
    <Seccion value="Comunidad"><KeyboardAvoidingView automaticOffset style={{ flex: 1 }} behavior="padding"><View style={{ flex: 1, padding: M, gap: 14 }}>
      <Toque onPress={() => setElegir(true)} estilo={{ flexDirection: 'row', alignSelf: 'flex-start', alignItems: 'center', gap: 6, height: 42, paddingHorizontal: 16, borderRadius: 21, backgroundColor: t.caja }}><Texto tipo="chico" estilo={{ fontFamily: 'Inter_600SemiBold' }}>{sala?.name || '¿En qué foro?'}</Texto><Icono nombre="chevronDown" tamano={16} color="medio" /></Toque>
      <TextInput value={titulo} onChangeText={setTitulo} placeholder="Título" placeholderTextColor={t.tenue} multiline maxLength={140} autoFocus style={{ fontSize: 26, lineHeight: 31, fontFamily: LETRA.titulo, color: t.texto, padding: 0 }} />
      <TextInput value={texto} onChangeText={setTexto} placeholder="Cuéntalo…" placeholderTextColor={t.tenue} multiline textAlignVertical="top" style={{ flex: 1, fontSize: 17, lineHeight: 25, fontFamily: LETRA.normal, color: t.texto, padding: 0 }} />
      {hablaDeVenderFuera(`${titulo} ${texto}`) && <View style={{ borderRadius: 22, padding: 16, gap: 12, backgroundColor: t.caja }}><View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}><Icono nombre="arrowLeftRight" tamano={26} color="medio" /><View style={{ flex: 1 }}><Texto tipo="fuerte">{AVISO_VENTA.titulo}</Texto><Texto tipo="chico" color="medio">{AVISO_VENTA.texto}</Texto></View></View><Boton ancho texto={AVISO_VENTA.boton} onPress={() => irACambios(navigation)} /></View>}
      {encuesta ? <ScrollView style={{ flexGrow: 0, maxHeight: 330 }} keyboardShouldPersistTaps="handled"><CrearEncuesta x={encuesta} poner={setEncuesta} /></ScrollView> : <Toque vibra="toque" onPress={() => setEncuesta(encuestaVacia())} estilo={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, height: 46, paddingHorizontal: 16, borderRadius: 23, backgroundColor: t.caja }}><Icono nombre="barChart" tamano={19} color="medio" /><Texto tipo="chico" estilo={{ fontFamily: 'Inter_600SemiBold' }}>Añadir una encuesta</Texto></Toque>}
      <Hoja abierta={elegir} alCerrar={() => setElegir(false)} titulo="¿En qué foro?"><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: M }}>{S.map((x) => <Ficha key={x.id} texto={x.name} puesta={sala?.id === x.id} onPress={() => { setSala(x); setElegir(false) }} />)}</View></Hoja>
    </View></KeyboardAvoidingView></Seccion>
  )
}
