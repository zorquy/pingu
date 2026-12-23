// Comunidad: el foro (recientes y salas), los eventos, la gente y los creadores.
import { memo, useLayoutEffect, useMemo, useState } from 'react'
import { RefreshControl, ScrollView, TextInput, View } from 'react-native'
import { FlashList } from '@shopify/flash-list'
import { Image } from 'expo-image'
import { useNavigation } from '@react-navigation/native'
import { useQuery } from '@tanstack/react-query'
import { BotonDeCabecera, SeccionDePartes, usarParte } from '../navegacion'
import { LETRA, M, Seccion, usarAcento, usarTema } from '../base/tema'
import { usarYo } from '../base/sesion'
import { supabase } from '../base/supabase'
import { lanzar } from '../base/datos'
import { Texto } from '../piezas/Texto'
import { Toque } from '../piezas/Toque'
import { Icono } from '../piezas/Icono'
import { PestanasArriba } from '../piezas/PestanasArriba'
import { Avatar, Fallo, Fila, Siluetas, Tramo, Vacio, nombreDe } from '../piezas/base'
import { usarNoLeidos } from '../datos/avisos'
import { haceCuanto } from '../../../js/foro-comun.js'
import { nivelDeXp } from '../../../js/niveles.js'
import { textoPlano } from '../base/html'

export const PARTES = [
  { id: 'foro', texto: 'Foro', icono: 'messageSquare', Pantalla: ElForo, botones: Sobre },
  { id: 'eventos', texto: 'Eventos', icono: 'calendar', Pantalla: Eventos },
  { id: 'gente', texto: 'Gente', icono: 'users', Pantalla: Gente },
  { id: 'creadores', texto: 'Creadores', icono: 'sparkles', Pantalla: Creadores },
]
export default function Comunidad({ route }) { return <SeccionDePartes nombre="Comunidad" partes={PARTES} irA={route.params?.parte} /> }
function Sobre() { const nav = useNavigation(); const yo = usarYo(); const { mensajes } = usarNoLeidos(); return yo ? <BotonDeCabecera icono="mail" nombre="Mensajes" punto={mensajes > 0} onPress={() => nav.navigate('Mensajes')} /> : null }

export const FilaDeTema = memo(function FilaDeTema({ x, sinSala }) {
  const nav = useNavigation()
  const n = Math.max(0, (x.post_count || 1) - 1)
  return <Fila titulo={x.title} debajo={[nombreDe(x.quien), !sinSala && x.sala].filter(Boolean).join(' · ')} izquierda={<Avatar perfil={x.quien} />} onPress={() => nav.navigate('Tema', { id: x.id, titulo: x.title })}
    derecha={<View style={{ alignItems: 'flex-end', gap: 4 }}><Texto tipo="nota" color="medio">{haceCuanto(x.last_post_at).replace(/^hace /, '').replace('un momento', 'ahora')}</Texto>{n > 0 && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><Icono nombre="messageSquare" tamano={13} color="tenue" /><Texto tipo="nota" color="medio">{n}</Texto></View>}</View>} />
})
const TEMAS = 'id, title, prefix, post_count, last_post_at, author_id, last_post_author_id, board_id, is_pinned, solved_post_id'
const conGente = async (temas) => {
  const ids = [...new Set(temas.map((t) => t.last_post_author_id || t.author_id).filter(Boolean))]
  const P = ids.length ? lanzar(await supabase.from('user_profiles').select('id, username, display_name, avatar_url').in('id', ids)) : []
  return temas.map((t) => ({ ...t, quien: P.find((p) => p.id === (t.last_post_author_id || t.author_id)) }))
}
export const usarSalas = () => useQuery({ queryKey: ['salas'], staleTime: 5 * 60_000, queryFn: async () => { const [s, b] = await Promise.all([supabase.from('forum_sections').select('*').order('position'), supabase.from('forum_boards_resumen').select('*').order('position')]); return { secciones: lanzar(s), salas: lanzar(b).filter((x) => !x.is_hidden) } } })
function ElForo() {
  const p = usarParte('foro')
  const yo = usarYo()
  const t = usarTema()
  const nav = useNavigation()
  const a = usarAcento()
  const [ver, setVer] = useState('recientes')
  const salas = usarSalas()
  const S = salas.data?.salas || []
  const q = useQuery({ queryKey: ['temas', ver, yo], enabled: S.length > 0 && ver !== 'salas', queryFn: async () => {
    let c = supabase.from('forum_threads').select(TEMAS).in('board_id', S.map((x) => x.id)).order('last_post_at', { ascending: false }).limit(40)
    if (ver === 'sin') c = c.eq('post_count', 1)
    if (ver === 'sigo') { const L = lanzar(await supabase.from('forum_subscriptions').select('thread_id').eq('user_id', yo).limit(1000)); if (!L.length) return []; c = c.in('id', L.map((x) => x.thread_id)) }
    return conGente(lanzar(await c))
  } })
  const nombres = useMemo(() => new Map(S.map((x) => [x.id, x.name])), [S])
  const opciones = [{ id: 'recientes', texto: 'Recientes', icono: 'clock' }, { id: 'salas', texto: 'Salas', icono: 'layoutGrid' }, ...(yo ? [{ id: 'sigo', texto: 'Siguiendo', icono: 'bookmark' }] : []), { id: 'sin', texto: 'Sin respuesta', icono: 'helpCircle' }]
  return (
    <View style={{ flex: 1 }}>
      <PestanasArriba opciones={opciones} elegida={ver} alElegir={setVer} />
      {ver === 'salas'
        ? <ScrollView {...p} contentContainerStyle={{ paddingBottom: p.abajo }}>{(salas.data?.secciones || []).map((s) => { const L = S.filter((x) => x.section_id === s.id && !x.parent_id); return L.length ? <View key={s.id}><Tramo titulo={s.name} estilo={{ marginBottom: 2 }} />{L.map((x) => <Fila key={x.id} titulo={x.name} debajo={x.last_thread_title ? `Último: ${x.last_thread_title}` : x.description} derecha={<Texto tipo="nota" color="medio">{x.thread_count}</Texto>} onPress={() => nav.navigate('Sala', { slug: x.slug, titulo: x.name })} />)}</View> : null })}</ScrollView>
        : <FlashList key={ver} {...p} data={q.data || []} keyExtractor={(x) => x.id} contentContainerStyle={{ paddingBottom: p.abajo }} refreshControl={<RefreshControl refreshing={false} onRefresh={q.refetch} tintColor={t.medio} />} ListEmptyComponent={q.isError || salas.isError ? <Fallo reintentar={() => { salas.refetch(); q.refetch() }} /> : q.isPending ? <Siluetas n={8} /> : <Vacio icono="messageSquare" titulo={ver === 'sigo' ? 'No sigues ningún tema' : 'Todo contestado'} texto={ver === 'sigo' ? 'En un tema, toca «Seguir» y saldrá aquí.' : ''} />} renderItem={({ item: x }) => <FilaDeTema x={{ ...x, sala: nombres.get(x.board_id) }} />} />}
      {yo && <Toque accessibilityLabel="Escribir un tema" vibra="golpe" onPress={() => nav.navigate('TemaNuevo', {})} estilo={{ position: 'absolute', right: M, bottom: 92, width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center', backgroundColor: a.color, boxShadow: '0 8px 22px rgba(0,0,0,.3)' }}><Icono nombre="edit" tamano={24} color={a.tinta} /></Toque>}
    </View>
  )
}
export function Sala({ route, navigation }) {
  const { slug } = route.params
  const t = usarTema()
  const yo = usarYo()
  const q = useQuery({ queryKey: ['sala', slug], queryFn: async () => { const b = lanzar(await supabase.from('forum_boards_resumen').select('*').eq('slug', slug).maybeSingle()); if (!b) return null; const T = await conGente(lanzar(await supabase.from('forum_threads').select(TEMAS).eq('board_id', b.id).order('is_pinned', { ascending: false }).order('last_post_at', { ascending: false }).limit(60))); return { b, T } } })
  useLayoutEffect(() => navigation.setOptions({ title: route.params.titulo || q.data?.b?.name || '', headerRight: () => yo && q.data?.b?.post_policy === 'todos' ? <BotonDeCabecera icono="edit" nombre="Escribir un tema" onPress={() => navigation.navigate('TemaNuevo', { board: q.data.b })} /> : null }), [q.data, yo])
  return <Seccion value="Comunidad"><FlashList data={q.data?.T || []} keyExtractor={(x) => x.id} contentContainerStyle={{ paddingBottom: 60 }} refreshControl={<RefreshControl refreshing={false} onRefresh={q.refetch} tintColor={t.medio} />} ListHeaderComponent={q.data?.b?.description ? <Texto color="medio" estilo={{ paddingHorizontal: M, paddingBottom: 8 }}>{q.data.b.description}</Texto> : null} ListEmptyComponent={q.isPending ? <Siluetas n={8} /> : q.isError ? <Fallo reintentar={q.refetch} /> : <Vacio icono="messageSquare" titulo="Aún no hay temas" />} renderItem={({ item: x }) => <FilaDeTema x={x} sinSala />} /></Seccion>
}
// ── Eventos ──
const TIPO_EVENTO = { card_show: 'Card show', trade_night: 'Trade night', torneo: 'Torneo', prerelease: 'Prerelease' }
function Eventos() {
  const p = usarParte('eventos')
  const nav = useNavigation()
  const t = usarTema()
  const q = useQuery({ queryKey: ['eventos'], queryFn: async () => lanzar(await supabase.rpc('eventos_lista')) || [] })
  const [vienen, pasados] = useMemo(() => { const h = Date.now() - 12 * 36e5; const L = q.data || []; return [L.filter((e) => new Date(e.termina || e.empieza) >= h).sort((a, b) => new Date(a.empieza) - new Date(b.empieza)), L.filter((e) => new Date(e.termina || e.empieza) < h).sort((a, b) => new Date(b.empieza) - new Date(a.empieza))] }, [q.data])
  const fila = (e, i) => { const d = new Date(e.empieza); return <Toque key={e.id} hunde={0.985} onPress={() => nav.navigate('Evento', { slug: e.slug, evento: e })} estilo={{ marginHorizontal: M, marginBottom: 12, borderRadius: 22, overflow: 'hidden', backgroundColor: t.caja }}>{e.cartel_url ? <Image source={e.cartel_url} style={{ height: 150 }} contentFit="cover" /> : null}<View style={{ flexDirection: 'row', gap: 14, padding: 14, alignItems: 'center' }}><View style={{ width: 54, height: 58, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: `${e.color || '#be185d'}33` }}><Texto tipo="titulo">{d.getDate()}</Texto><Texto tipo="nota" color="medio">{d.toLocaleDateString('es-ES', { month: 'short' })}</Texto></View><View style={{ flex: 1, gap: 2 }}><Texto tipo="fuerte" numberOfLines={2}>{e.nombre}</Texto><Texto tipo="chico" color="medio" numberOfLines={1}>{[TIPO_EVENTO[e.tipo], e.ciudad].filter(Boolean).join(' · ')}</Texto></View>{e.logo_url && !e.cartel_url && <Image source={e.logo_url} style={{ width: 52, height: 52, borderRadius: 14 }} contentFit="contain" cachePolicy="memory-disk" />}{e.van > 0 && <View style={{ alignItems: 'center' }}><View style={{ flexDirection: 'row' }}>{(e.caras || []).slice(0, 3).map((c, k) => <View key={c.id} style={{ marginLeft: k ? -10 : 0 }}><Avatar perfil={c} tamano={28} aro={t.caja} /></View>)}</View><Texto tipo="nota" color="medio">{e.van} {e.van === 1 ? 'va' : 'van'}</Texto></View>}</View></Toque> }
  return <ScrollView {...p} contentContainerStyle={{ paddingBottom: p.abajo, paddingTop: 6 }} refreshControl={<RefreshControl refreshing={false} onRefresh={q.refetch} tintColor={t.medio} />}>{q.isPending ? <Siluetas n={3} alto={110} /> : q.isError ? <Fallo reintentar={q.refetch} /> : <>{vienen.length ? vienen.map(fila) : <Vacio icono="calendar" titulo="Nada a la vista" texto="Card shows, trade nights y torneos: en cuanto haya uno, saldrá aquí." />}{pasados.length > 0 && <><Tramo titulo="Ya pasaron" />{pasados.slice(0, 8).map(fila)}</>}</>}</ScrollView>
}
// ── Gente ──
export function CampoDeBuscar({ valor, alCambiar, pista, foco, alEnviar }) {
  const t = usarTema()
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, height: 48, marginHorizontal: M, paddingHorizontal: 16, borderRadius: 24, backgroundColor: t.caja }}><Icono nombre="search" tamano={20} color="medio" /><TextInput value={valor} onChangeText={alCambiar} placeholder={pista} placeholderTextColor={t.medio} autoFocus={foco} autoCorrect={false} autoCapitalize="none" returnKeyType="search" onSubmitEditing={alEnviar} style={{ flex: 1, height: 48, fontSize: 16, fontFamily: LETRA.normal, color: t.texto, padding: 0 }} />{valor ? <Toque accessibilityLabel="Borrar" onPress={() => alCambiar('')} estilo={{ padding: 8, marginRight: -8 }}><Icono nombre="x" tamano={18} color="medio" /></Toque> : null}</View>
}
const limpio = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[%_,()]/g, ' ').trim()
function Gente() {
  const p = usarParte('gente')
  const nav = useNavigation()
  const [b, setB] = useState('')
  const q = useQuery({ queryKey: ['gente', limpio(b)], placeholderData: (x) => x, queryFn: async () => { let c = supabase.from('user_profiles').select('id, username, display_name, avatar_url, total_xp, current_streak, last_active_date').is('borrado_at', null).eq('is_banned', false).eq('tipo', 'persona'); if (limpio(b)) c = c.ilike('search_norm', `%${limpio(b)}%`); return lanzar(await c.order('last_active_date', { ascending: false, nullsFirst: false }).order('total_xp', { ascending: false }).limit(60)) } })
  return <View style={{ flex: 1 }}><View style={{ paddingVertical: 8 }}><CampoDeBuscar valor={b} alCambiar={setB} pista="Busca a alguien" /></View><FlashList {...p} data={q.data || []} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" keyExtractor={(x) => x.id} contentContainerStyle={{ paddingBottom: p.abajo }} ListEmptyComponent={q.isPending ? <Siluetas n={8} /> : q.isError ? <Fallo reintentar={q.refetch} /> : <Vacio icono="users" titulo="Nadie se llama así" />} renderItem={({ item: x }) => <Fila izquierda={<Avatar perfil={x} tamano={48} />} titulo={nombreDe(x)} debajo={[nivelDeXp(x.total_xp).level, x.current_streak > 1 && `${x.current_streak} días seguidos`].filter(Boolean).join(' · ')} onPress={() => nav.navigate('Persona', { username: x.username, id: x.id, perfil: x })} />} /></View>
}
function Creadores() {
  const p = usarParte('creadores')
  const nav = useNavigation()
  const q = useQuery({ queryKey: ['creadores'], queryFn: async () => lanzar(await supabase.from('user_profiles').select('id, username, display_name, avatar_url, banner_url, bio').eq('is_creator', true).eq('is_banned', false)) })
  const t = usarTema()
  return <FlashList {...p} data={q.data || []} keyExtractor={(x) => x.id} contentContainerStyle={{ paddingBottom: p.abajo, paddingTop: 6 }} ListEmptyComponent={q.isPending ? <Siluetas n={3} alto={150} /> : q.isError ? <Fallo reintentar={q.refetch} /> : <Vacio icono="sparkles" titulo="Muy pronto" />} renderItem={({ item: x }) => <Toque hunde={0.985} onPress={() => nav.navigate('Persona', { username: x.username, id: x.id, perfil: x })} estilo={{ marginHorizontal: M, marginBottom: 14, borderRadius: 22, overflow: 'hidden', backgroundColor: t.caja }}>{x.banner_url ? <Image source={x.banner_url} style={{ height: 96 }} contentFit="cover" cachePolicy="memory-disk" /> : <View style={{ height: 96, backgroundColor: '#2b6a93' }} />}<View style={{ flexDirection: 'row', gap: 12, padding: 14, paddingTop: 0, alignItems: 'flex-end' }}><View style={{ marginTop: -24 }}><Avatar perfil={x} tamano={64} aro={t.caja} /></View><View style={{ flex: 1, paddingTop: 10 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Texto tipo="fuerte">{nombreDe(x)}</Texto><Icono nombre="checkCircle" tamano={16} color="#3b9fe0" /></View>{!!x.bio && <Texto tipo="chico" color="medio" numberOfLines={2}>{x.bio}</Texto>}</View></View></Toque>} />
}
