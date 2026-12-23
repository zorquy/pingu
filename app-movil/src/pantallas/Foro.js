// Comunidad: el foro (recientes y salas), los eventos, la gente y los creadores.
import { memo, useLayoutEffect, useMemo, useState } from 'react'
import { RefreshControl, ScrollView, TextInput, View, useWindowDimensions } from 'react-native'
import { FlashList } from '@shopify/flash-list'
import { Image } from 'expo-image'
import { useNavigation } from '@react-navigation/native'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { avisar } from '../base/avisar'
import { BotonDeCabecera, SeccionDePartes, usarParte } from '../navegacion'
import { LETRA, M, Seccion, usarAcento, usarTema } from '../base/tema'
import { usarYo } from '../base/sesion'
import { supabase } from '../base/supabase'
import { lanzar } from '../base/datos'
import { Texto } from '../piezas/Texto'
import { Toque, vibrar } from '../piezas/Toque'
import { Icono } from '../piezas/Icono'
import { PestanasArriba } from '../piezas/PestanasArriba'
import { Avatar, Boton, Fallo, Ficha, Fila, Siluetas, Tramo, Vacio, deLaWeb, nombreDe } from '../piezas/base'
import { Caras, Cifras, anchoDe, num } from '../piezas/bloques'
import { Desplegable, FilaDeFiltros } from '../piezas/Desplegable'
import { iconoDeSala } from '../../../js/foro-salas.js'
import { TEMAS as TEMAS_CREADOR } from '../../../js/perfil-redes.js'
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
  const opciones = [{ id: 'recientes', texto: 'Recientes', icono: 'clock' }, { id: 'salas', texto: 'Categorías', icono: 'layoutGrid' }, ...(yo ? [{ id: 'sigo', texto: 'Siguiendo', icono: 'bookmark' }] : []), { id: 'sin', texto: 'Sin respuesta', icono: 'helpCircle' }]
  return (
    <View style={{ flex: 1 }}>
      <PestanasArriba opciones={opciones} elegida={ver} alElegir={setVer} />
      {ver === 'salas'
        ? <Categorias p={p} salas={salas} />
        : <FlashList key={ver} {...p} data={q.data || []} keyExtractor={(x) => x.id} contentContainerStyle={{ paddingBottom: p.abajo }} refreshControl={<RefreshControl refreshing={false} onRefresh={q.refetch} tintColor={t.medio} />} ListEmptyComponent={q.isError || salas.isError ? <Fallo reintentar={() => { salas.refetch(); q.refetch() }} /> : q.isPending ? <Siluetas n={8} /> : <Vacio icono="messageSquare" titulo={ver === 'sigo' ? 'No sigues ningún tema' : 'Todo contestado'} texto={ver === 'sigo' ? 'En un tema, toca «Seguir» y saldrá aquí.' : ''} />} renderItem={({ item: x }) => <FilaDeTema x={{ ...x, sala: nombres.get(x.board_id) }} />} />}
      {yo && <Toque accessibilityLabel="Escribir un tema" vibra="golpe" onPress={() => nav.navigate('TemaNuevo', {})} estilo={{ position: 'absolute', right: M, bottom: 92, width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center', backgroundColor: a.color, boxShadow: '0 8px 22px rgba(0,0,0,.3)' }}><Icono nombre="edit" tamano={24} color={a.tinta} /></Toque>}
    </View>
  )
}
// El foro por categorías, como en el PC: cada bloque con su color, y cada foro con su dibujo,
// lo último que se ha dicho y cuánto hay dentro.
const DE_BLOQUE = { comunidad: ['#f16da4', 'users'], coleccion: ['#e4b44a', 'cards'], juego: ['#9d7bf5', 'trophy'], 'off-topic': ['#58b7c9', 'messageSquare'] }
function Categorias({ p, salas }) {
  const nav = useNavigation(); const t = usarTema()
  const S = salas.data?.salas || []
  const g = useQuery({ queryKey: ['foro-gente'], queryFn: async () => { const ids = [...new Set(S.map((x) => x.last_post_author_id).filter(Boolean))]; const hoy = new Date().toISOString().slice(0, 10); const desde = new Date(Date.now() - 15 * 6e4).toISOString(); const [u, n, h] = await Promise.all([ids.length ? supabase.from('user_profiles').select('id, username, display_name, avatar_url').in('id', ids) : { data: [] }, supabase.from('online_now').select('user_id').gte('last_seen', desde), supabase.from('user_profiles').select('id, username, display_name, avatar_url', { count: 'exact' }).eq('last_active_date', hoy).or('hide_activity.is.null,hide_activity.eq.false').order('total_xp', { ascending: false }).limit(6)]); return { u: u.data || [], ahora: (n.data || []).length, hoy: h.data || [], cuantos: h.count || 0 } }, enabled: S.length > 0 })
  const suma = (k) => S.reduce((a, x) => a + (x[k] || 0), 0)
  return <ScrollView {...p} contentContainerStyle={{ paddingBottom: p.abajo, paddingTop: 16, gap: 16 }}>
    <View style={{ marginHorizontal: M, padding: 14, borderRadius: 22, flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: t.caja }}><Caras gente={g.data?.hoy} tamano={36} max={5} total={0} /><View style={{ flex: 1 }}><Texto tipo="fuerte">{g.data ? `${g.data.cuantos} por aquí hoy` : ' '}</Texto><View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: t.bien }} /><Texto tipo="chico" color="medio">{g.data?.ahora || 0} ahora · {num(suma('thread_count'))} temas</Texto></View></View></View>
    {(salas.data?.secciones || []).map((s) => { const L = S.filter((x) => x.section_id === s.id && !x.parent_id); if (!L.length) return null; const [color, icono] = DE_BLOQUE[limpio(s.name).replace(/ /g, '-')] || ['#7cbae4', 'layers']
      return <View key={s.id} style={{ marginHorizontal: M, borderRadius: 24, overflow: 'hidden', backgroundColor: t.caja }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, height: 52, backgroundColor: `${color}2b` }}><Icono nombre={icono} tamano={21} color={color} /><Texto tipo="titulo" color={t.oscuro ? color : 'texto'} estilo={{ flex: 1 }}>{s.name}</Texto><Texto tipo="chico" color="medio">{num(L.reduce((a, x) => a + x.thread_count, 0))} temas</Texto></View>
        {L.map((x, i) => { const hijos = S.filter((y) => y.parent_id === x.id), u = g.data?.u.find((y) => y.id === x.last_post_author_id); return <Toque key={x.id} hunde={0.985} onPress={() => nav.navigate('Sala', { slug: x.slug, titulo: x.name })} estilo={{ flexDirection: 'row', gap: 13, paddingHorizontal: 14, paddingVertical: 13, borderTopWidth: i ? 1 : 0, borderColor: t.raya }}>
          <View style={{ width: 44, height: 44, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: `${color}26` }}><Icono nombre={iconoDeSala(x)} tamano={22} color={color} /></View>
          <View style={{ flex: 1, gap: 3 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Texto tipo="fuerte" numberOfLines={1} estilo={{ flex: 1 }}>{x.name}</Texto><Icono nombre="messageSquare" tamano={13} color="tenue" /><Texto tipo="nota" color="medio">{x.thread_count}</Texto></View>
            {x.last_thread_title ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>{u && <Avatar perfil={u} tamano={20} />}<Texto tipo="chico" color="medio" numberOfLines={1} estilo={{ flex: 1 }}>{x.last_thread_title}</Texto><Texto tipo="nota" color="tenue">{haceCuanto(x.last_post_at).replace(/^hace /, '')}</Texto></View> : <Texto tipo="chico" color="medio" numberOfLines={1}>{x.description}</Texto>}
            {hijos.length > 0 && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 5 }}>{hijos.map((y) => <Toque key={y.id} onPress={() => nav.navigate('Sala', { slug: y.slug, titulo: y.name })} estilo={{ height: 32, paddingHorizontal: 12, borderRadius: 16, justifyContent: 'center', backgroundColor: t.cajaAlta }}><Texto tipo="nota">{y.name}</Texto></Toque>)}</View>}</View></Toque> })}
      </View> })}
  </ScrollView>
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
const ICONO_EVENTO = { card_show: 'cards', trade_night: 'moon', trade_day: 'arrowLeftRight', torneo: 'trophy', prerelease: 'package' }
function Eventos() {
  const p = usarParte('eventos'); const yo = usarYo(); const qc = useQueryClient(); const nav = useNavigation(); const t = usarTema(); const a = usarAcento(); const { width } = useWindowDimensions(); const w2 = anchoDe(width, 2, 12)
  const [tipo, setTipo] = useState(''); const [ciudad, setCiudad] = useState('')
  const q = useQuery({ queryKey: ['eventos'], queryFn: async () => lanzar(await supabase.rpc('eventos_lista')) || [] })
  const T = q.data || []
  const [vienen, pasados] = useMemo(() => { const h = Date.now() - 12 * 36e5; const L = T.filter((e) => (!tipo || e.tipo === tipo) && (!ciudad || e.ciudad === ciudad)); return [L.filter((e) => new Date(e.termina || e.empieza) >= h).sort((x, y) => new Date(x.empieza) - new Date(y.empieza)), L.filter((e) => new Date(e.termina || e.empieza) < h).sort((x, y) => new Date(y.empieza) - new Date(x.empieza))] }, [q.data, tipo, ciudad])
  const dias = (e) => { const x = new Date(e.empieza), y = new Date(e.termina || e.empieza); return x.toDateString() === y.toDateString() ? `${x.getDate()}` : `${x.getDate()}–${y.getDate()}` }
  const fondo = (e, alto) => <><View style={{ position: 'absolute', inset: 0, backgroundColor: e.color || '#2b6a93', opacity: 0.55 }} />{(e.cartel_url || e.logo_url) && <Image source={e.cartel_url || e.logo_url} blurRadius={e.cartel_url ? 0 : 26} style={{ position: 'absolute', inset: 0, opacity: e.cartel_url ? 1 : 0.6 }} contentFit="cover" />}{e.logo_url && <Image source={e.logo_url} style={{ width: alto * 0.62, height: alto * 0.62, borderRadius: 18 }} contentFit="contain" />}</>
  const hoja = (e, chica) => <View style={{ position: 'absolute', top: 10, right: 10, minWidth: chica ? 44 : 56, paddingHorizontal: 8, paddingVertical: chica ? 4 : 7, borderRadius: 14, alignItems: 'center', backgroundColor: '#fff' }}><Texto tipo="nota" color="#be185d" estilo={{ fontFamily: 'Inter_700Bold', fontSize: chica ? 10 : 12 }}>{new Date(e.empieza).toLocaleDateString('es-ES', { month: 'short' }).toUpperCase()}</Texto><Texto tipo={chica ? 'fuerte' : 'titulo'} color="#0d1b2a">{dias(e)}</Texto></View>
  const abrir = (e) => nav.navigate('Evento', { slug: e.slug, evento: e })
  const voy = async (e) => { if (!yo) return nav.navigate('Entrar'); const si = !e.voy; vibrar(si ? 'bien' : 'toque'); const antes = qc.getQueryData(['eventos']); qc.setQueryData(['eventos'], (L) => L?.map((x) => (x.id === e.id ? { ...x, voy: si, van: Math.max(0, Number(x.van || 0) + (si ? 1 : -1)) } : x))); const { error } = await supabase.rpc('evento_voy', { p_evento: e.id, p_voy: si, p_oculto: false }); if (error) { qc.setQueryData(['eventos'], antes); avisar('No se ha podido guardar', 'error') } qc.invalidateQueries({ queryKey: ['evento'] }) }
  const quedan = (e) => Math.max(0, Math.ceil((new Date(e.empieza) - Date.now()) / 864e5))
  return <ScrollView {...p} contentContainerStyle={{ paddingBottom: p.abajo }} refreshControl={<RefreshControl refreshing={false} onRefresh={q.refetch} tintColor={t.medio} />}>
    <FilaDeFiltros><Desplegable titulo="Dónde" opciones={[{ id: '', texto: 'Toda España', icono: 'mapPin' }, ...[...new Set(T.map((e) => e.ciudad).filter(Boolean))].map((c) => ({ id: c, texto: c, icono: 'mapPin' }))]} elegida={ciudad} alElegir={setCiudad} />{[...new Set(T.map((e) => e.tipo))].map((k) => <Ficha key={k} texto={TIPO_EVENTO[k] || 'Trade day'} icono={ICONO_EVENTO[k] || 'calendar'} puesta={tipo === k} onPress={() => setTipo(tipo === k ? '' : k)} />)}</FilaDeFiltros>
    {q.isPending ? <Siluetas n={3} alto={180} /> : q.isError ? <Fallo reintentar={q.refetch} /> : <>
      {vienen.map((e) => <Toque key={e.id} hunde={0.985} onPress={() => abrir(e)} estilo={{ marginHorizontal: M, marginBottom: 14, borderRadius: 26, overflow: 'hidden', backgroundColor: t.caja }}><View style={{ height: 176, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>{fondo(e, 176)}{hoja(e)}<View style={{ position: 'absolute', left: 12, top: 12, flexDirection: 'row', alignItems: 'center', gap: 6, height: 32, paddingHorizontal: 12, borderRadius: 16, backgroundColor: 'rgba(8,16,24,.8)' }}><Icono nombre={ICONO_EVENTO[e.tipo] || 'calendar'} tamano={16} color="#fff" /><Texto tipo="nota" color="#fff" estilo={{ fontFamily: 'Inter_600SemiBold' }}>{TIPO_EVENTO[e.tipo] || 'Trade day'}</Texto></View></View>
        <View style={{ padding: 16, gap: 10 }}><Texto tipo="grande" estilo={{ fontSize: 23, lineHeight: 28 }}>{e.nombre}</Texto><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14, rowGap: 6 }}>{[['clock', `Faltan ${quedan(e)} días`], ['mapPin', e.ciudad || e.sitio], ['ticket', null]].filter(([, x]) => x).map(([i, x]) => <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Icono nombre={i} tamano={17} color="medio" /><Texto tipo="chico" color="medio">{x}</Texto></View>)}</View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 4 }}><View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 9 }}>{e.caras?.length ? <><Caras gente={e.caras} tamano={32} max={4} total={0} /><Texto tipo="chico" color="medio">{e.van === 1 ? 'Va 1' : `Van ${e.van}`}</Texto></> : <Texto tipo="chico" color="medio">Sé el primero</Texto>}</View><Boton texto={e.voy ? 'Vas' : '¡Voy!'} icono={e.voy ? 'check' : 'plus'} suave={Boolean(e.voy)} onPress={() => voy(e)} estilo={{ minHeight: 46 }} /></View></View></Toque>)}
      {!vienen.length && <Vacio icono="calendar" titulo="Nada a la vista" texto="Card shows, trade nights y torneos: en cuanto haya uno, saldrá aquí." />}
      {pasados.length > 0 && <><Tramo titulo="Ya pasaron" /><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingHorizontal: M }}>{pasados.slice(0, 10).map((e) => <Toque key={e.id} onPress={() => abrir(e)} estilo={{ width: w2, borderRadius: 20, overflow: 'hidden', backgroundColor: t.caja }}><View style={{ height: 96, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>{fondo(e, 96)}{hoja(e, true)}</View><View style={{ padding: 11, gap: 5 }}><Texto tipo="chico" numberOfLines={1} estilo={{ fontFamily: 'Inter_600SemiBold' }}>{e.nombre}</Texto><View style={{ flexDirection: 'row', alignItems: 'center', height: 24 }}>{e.van > 0 ? <><Caras gente={e.caras} tamano={22} max={3} total={0} /><Texto tipo="nota" color="medio" estilo={{ marginLeft: 6 }}>{e.van === 1 ? 'Fue 1' : `Fueron ${e.van}`}</Texto></> : <Texto tipo="nota" color="medio">{e.ciudad}</Texto>}</View></View></Toque>)}</View></>}
    </>}</ScrollView>
}
// ── Gente ──
export function CampoDeBuscar({ valor, alCambiar, pista, foco, alEnviar }) {
  const t = usarTema()
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, height: 48, marginHorizontal: M, paddingHorizontal: 16, borderRadius: 24, backgroundColor: t.caja }}><Icono nombre="search" tamano={20} color="medio" /><TextInput value={valor} onChangeText={alCambiar} placeholder={pista} placeholderTextColor={t.medio} autoFocus={foco} autoCorrect={false} autoCapitalize="none" returnKeyType="search" onSubmitEditing={alEnviar} style={{ flex: 1, height: 48, fontSize: 16, fontFamily: LETRA.normal, color: t.texto, padding: 0 }} />{valor ? <Toque accessibilityLabel="Borrar" onPress={() => alCambiar('')} estilo={{ padding: 8, marginRight: -8 }}><Icono nombre="x" tamano={18} color="medio" /></Toque> : null}</View>
}
const limpio = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[%_,()]/g, ' ').trim()
const COL_GENTE = 'id, username, display_name, avatar_url, banner_url, banner_color, total_xp, current_streak, last_active_date, is_creator'
function Gente() {
  const p = usarParte('gente'); const nav = useNavigation(); const t = usarTema(); const a = usarAcento(); const { width } = useWindowDimensions(); const w = anchoDe(width, 2, 12)
  const [b, setB] = useState(''); const [orden, setOrden] = useState('hoy')
  const hoy = new Date().toISOString().slice(0, 10)
  const c = useQuery({ queryKey: ['gente-cifras'], queryFn: async () => { const n = (f) => f.then((r) => r.count || 0, () => 0), base = () => supabase.from('user_profiles').select('id', { count: 'exact', head: true }); const [m, h, r, on, x] = await Promise.all([n(base()), n(base().eq('last_active_date', hoy)), n(base().gte('current_streak', 2).gte('last_active_date', new Date(Date.now() - 864e5).toISOString().slice(0, 10))), supabase.from('online_now').select('user_id').gte('last_seen', new Date(Date.now() - 15 * 6e4).toISOString()).then((r) => r.data || []), supabase.from('xp_mes').select('user_id, xp_inicio').eq('mes', `${hoy.slice(0, 7)}-01`).limit(2000).then((r) => r.data || [])]); const top = lanzar(await supabase.from('user_profiles').select(COL_GENTE).eq('is_banned', false).order('total_xp', { ascending: false }).limit(80)); const ini = new Map(x.map((y) => [y.user_id, y.xp_inicio || 0])); return { m, h, r, on: new Set(on.map((y) => y.user_id).filter(Boolean)), podio: top.map((y) => ({ ...y, ganado: (y.total_xp || 0) - (ini.get(y.id) ?? 0) })).filter((y) => ini.has(y.id) && y.ganado > 0).sort((y, z) => z.ganado - y.ganado).slice(0, 3) } } })
  const q = useQuery({ queryKey: ['gente', limpio(b), orden], placeholderData: (x) => x, queryFn: async () => { let c = supabase.from('user_profiles').select(COL_GENTE).is('borrado_at', null).eq('is_banned', false).eq('tipo', 'persona'); if (limpio(b)) c = c.ilike('search_norm', `%${limpio(b)}%`); c = orden === 'hoy' ? c.order('last_active_date', { ascending: false, nullsFirst: false }).order('total_xp', { ascending: false }) : orden === 'racha' ? c.gte('last_active_date', new Date(Date.now() - 864e5).toISOString().slice(0, 10)).order('current_streak', { ascending: false }) : orden === 'nuevo' ? c.order('created_at', { ascending: false }) : c.order('total_xp', { ascending: false }); return lanzar(await c.limit(60)) } })
  const mes = new Date().toLocaleDateString('es-ES', { month: 'long' })
  const cabeza = <View style={{ marginLeft: -M, marginRight: -(M - 12), gap: 14, paddingTop: 8, paddingBottom: 6 }}><CampoDeBuscar valor={b} alCambiar={setB} pista="Busca a alguien" />
    {!b && <>
      <Cifras datos={[[c.data?.m ?? 0, 'miembros', 'users'], [c.data?.on.size ?? 0, 'ahora', 'zap', '#34d399'], [c.data?.h ?? 0, 'hoy', 'sun', '#f0a940'], [c.data?.r ?? 0, 'rachas', 'flame', '#f0894a']]} />
      {c.data?.podio.length === 3 && <View style={{ marginHorizontal: M, borderRadius: 24, paddingTop: 14, paddingHorizontal: 14, overflow: 'hidden', backgroundColor: t.caja }}><Texto tipo="fuerte" centro>El podio de {mes}</Texto><View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10, marginTop: 12 }}>{[1, 0, 2].map((i) => { const x = c.data.podio[i]; return <Toque key={x.id} onPress={() => nav.navigate('Persona', { username: x.username, id: x.id, perfil: x })} estilo={{ flex: 1, alignItems: 'center', gap: 5 }}><Avatar perfil={x} tamano={i ? 52 : 66} aro={['#e4b44a', '#c3ced6', '#c98a55'][i]} /><Texto tipo="nota" numberOfLines={1} estilo={{ fontFamily: 'Inter_600SemiBold' }}>{nombreDe(x)}</Texto><Texto tipo="nota" color="medio">+{num(x.ganado)} XP</Texto><View style={{ alignSelf: 'stretch', height: [58, 40, 28][i], borderTopLeftRadius: 12, borderTopRightRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: ['#e4b44a', '#c3ced6', '#c98a55'][i] }}><Texto tipo="titulo" color="#1a1204">{i + 1}</Texto></View></Toque> })}</View></View>}
    </>}
    <FilaDeFiltros estilo={{ paddingVertical: 0 }}>{[['hoy', 'Por aquí hoy', 'sun'], ['nivel', 'Más nivel', 'trophy'], ['racha', 'Más racha', 'flame'], ['nuevo', 'Recién llegados', 'sprout']].map(([k, x, i]) => <Ficha key={k} texto={x} icono={i} puesta={orden === k} onPress={() => setOrden(k)} />)}</FilaDeFiltros><View style={{ height: 2 }} /></View>
  return <FlashList {...p} data={q.data || []} numColumns={2} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" keyExtractor={(x) => x.id} contentContainerStyle={{ paddingBottom: p.abajo, paddingLeft: M, paddingRight: M - 12 }} ListHeaderComponent={cabeza} ListEmptyComponent={q.isPending ? <Siluetas n={8} /> : q.isError ? <Fallo reintentar={q.refetch} /> : <Vacio icono="users" titulo="Nadie se llama así" />}
    renderItem={({ item: x }) => { const n = nivelDeXp(x.total_xp); return <Toque onPress={() => nav.navigate('Persona', { username: x.username, id: x.id, perfil: x })} estilo={{ width: w, marginRight: 12, marginBottom: 12, borderRadius: 22, overflow: 'hidden', backgroundColor: t.caja }}>
      <View style={{ height: 62, backgroundColor: /^#/.test(x.banner_color || '') ? x.banner_color : `${n.color}66` }}>{x.banner_url && <Image source={deLaWeb(x.banner_url)} style={{ flex: 1 }} contentFit="cover" cachePolicy="memory-disk" />}</View>
      {x.current_streak > 1 && <View style={{ position: 'absolute', top: 8, right: 8, flexDirection: 'row', alignItems: 'center', gap: 4, height: 26, paddingHorizontal: 9, borderRadius: 13, backgroundColor: 'rgba(8,16,24,.82)' }}><Icono nombre="flame" tamano={14} color="#f0a940" /><Texto tipo="nota" color="#fff" estilo={{ fontFamily: 'Inter_700Bold' }}>{x.current_streak}</Texto></View>}
      <View style={{ paddingHorizontal: 12, paddingBottom: 13, marginTop: -26, gap: 5 }}><View style={{ alignSelf: 'flex-start' }}><Avatar perfil={x} tamano={54} aro={t.caja} />{c.data?.on.has(x.id) && <View style={{ position: 'absolute', right: 1, bottom: 1, width: 15, height: 15, borderRadius: 8, borderWidth: 3, borderColor: t.caja, backgroundColor: t.bien }} />}</View><View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Texto tipo="fuerte" numberOfLines={1} estilo={{ flexShrink: 1 }}>{nombreDe(x)}</Texto>{x.is_creator && <Icono nombre="checkCircle" tamano={15} color="#3b9fe0" />}</View><View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Icono nombre={n.icono} tamano={15} color={n.color} /><Texto tipo="nota" color="medio">{n.level}</Texto></View></View></Toque> }} />
}
const RED = { instagram: ['instagram', '#d9488b'], youtube: ['youtube', '#e5383b'], tiktok: ['tiktok', '#e8eef2'], x: ['xLogo', '#e8eef2'] }
const redDe = (u) => (/instagram/.test(u) ? 'instagram' : /youtu/.test(u) ? 'youtube' : /tiktok/.test(u) ? 'tiktok' : 'x')
function Creadores() {
  const p = usarParte('creadores'); const yo = usarYo(); const qc = useQueryClient(); const nav = useNavigation(); const t = usarTema(); const { width } = useWindowDimensions(); const w = anchoDe(width - 24, 4, 7)
  const [tema, setTema] = useState('')
  const q = useQuery({ queryKey: ['creadores'], queryFn: async () => { const P = lanzar(await supabase.from('user_profiles').select('id, username, display_name, avatar_url, banner_url, banner_color, bio, creador_temas, red_instagram, red_youtube, red_tiktok, red_x').eq('is_creator', true).eq('is_banned', false)); const ids = P.map((x) => x.id); const [o, g, f] = await Promise.all([supabase.from('creador_posts').select('user_id, enlace, titulo, portada, publicado_el').in('user_id', ids).order('publicado_el', { ascending: false }).limit(300), supabase.from('guides').select('author_id, slug, title, cover_image, published_at').in('author_id', ids).eq('kind', 'guide').not('published_at', 'is', null).order('published_at', { ascending: false }).limit(200), supabase.from('user_follows').select('following_id').in('following_id', ids).limit(5000)]); return P.map((x) => ({ ...x, seguidores: (f.data || []).filter((y) => y.following_id === x.id).length, posts: [...(o.data || []).filter((y) => y.user_id === x.id).map((y) => ({ foto: y.portada, titulo: y.titulo, dia: y.publicado_el, red: redDe(y.enlace) })), ...(g.data || []).filter((y) => y.author_id === x.id).map((y) => ({ foto: y.cover_image, titulo: y.title, dia: y.published_at, slug: y.slug }))].sort((y, z) => String(z.dia).localeCompare(String(y.dia))) })).sort((x, y) => String(y.posts[0]?.dia || '').localeCompare(String(x.posts[0]?.dia || ''))) } })
  const ks = ['a-quien-sigo', yo]; const sigo = useQuery({ queryKey: ks, enabled: Boolean(yo), queryFn: async () => lanzar(await supabase.from('user_follows').select('following_id').eq('follower_id', yo).limit(2000)).map((x) => x.following_id) })
  const seguir = async (id) => { if (!yo) return nav.navigate('Entrar'); const antes = sigo.data || [], si = !antes.includes(id); vibrar(si ? 'bien' : 'toque'); qc.setQueryData(ks, si ? [...antes, id] : antes.filter((y) => y !== id)); const T = supabase.from('user_follows'); const { error } = await (si ? T.insert({ follower_id: yo, following_id: id }) : T.delete().eq('follower_id', yo).eq('following_id', id)); if (error) { qc.setQueryData(ks, antes); avisar('No se ha podido guardar', 'error') } qc.invalidateQueries({ queryKey: ['sigo-a', id] }) }
  const temas = TEMAS_CREADOR.filter((x) => (q.data || []).some((y) => (y.creador_temas || []).includes(x.id)))
  const L = (q.data || []).filter((x) => !tema || (x.creador_temas || []).includes(tema))
  return <FlashList {...p} data={L} keyExtractor={(x) => x.id} contentContainerStyle={{ paddingBottom: p.abajo }} ListHeaderComponent={<FilaDeFiltros><Ficha texto="Todos" icono="layoutGrid" puesta={!tema} onPress={() => setTema('')} />{temas.map((x) => <Ficha key={x.id} texto={x.nombre} icono={ICONO_TEMA[x.id]} puesta={tema === x.id} onPress={() => setTema(tema === x.id ? '' : x.id)} />)}</FilaDeFiltros>} ListEmptyComponent={q.isPending ? <Siluetas n={3} alto={190} /> : q.isError ? <Fallo reintentar={q.refetch} /> : <Vacio icono="sparkles" titulo="Muy pronto" />}
    renderItem={({ item: x }) => <Toque hunde={0.985} onPress={() => nav.navigate('Persona', { username: x.username, id: x.id, perfil: x })} estilo={{ marginHorizontal: M, marginBottom: 14, borderRadius: 24, overflow: 'hidden', backgroundColor: t.caja }}>
      <View style={{ height: 78, backgroundColor: /^#/.test(x.banner_color || '') ? x.banner_color : '#7a3a68' }}>{x.banner_url && <Image source={deLaWeb(x.banner_url)} style={{ flex: 1 }} contentFit="cover" cachePolicy="memory-disk" />}</View>
      <View style={{ padding: 12, paddingTop: 0, gap: 11 }}><View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-end', marginTop: -22 }}><Avatar perfil={x} tamano={68} aro={t.caja} /><View style={{ flex: 1 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Texto tipo="titulo" numberOfLines={1} estilo={{ flexShrink: 1 }}>{nombreDe(x)}</Texto><Icono nombre="checkCircle" tamano={17} color="#3b9fe0" /></View><Texto tipo="nota" color="medio" numberOfLines={1}>{(x.creador_temas || []).map((k) => TEMAS_CREADOR.find((y) => y.id === k)?.nombre).filter(Boolean).slice(0, 3).join(' · ') || 'Creador de contenido'}</Texto></View>{x.id !== yo && <Boton suave texto={sigo.data?.includes(x.id) ? 'Siguiendo' : 'Seguir'} onPress={() => seguir(x.id)} estilo={{ minHeight: 40, paddingHorizontal: 16, backgroundColor: t.cajaAlta }} />}</View>
        {x.posts.length > 0 && <View style={{ flexDirection: 'row', gap: 7 }}>{x.posts.slice(0, 4).map((y, i) => <View key={i} style={{ width: w, height: w * 1.18, borderRadius: 14, overflow: 'hidden', backgroundColor: t.cajaAlta }}>{y.foto ? <Image source={y.foto} style={{ flex: 1 }} contentFit="cover" cachePolicy="memory-disk" /> : <View style={{ flex: 1, padding: 7 }}><Texto tipo="nota" numberOfLines={4} estilo={{ fontSize: 11, lineHeight: 14 }}>{y.titulo}</Texto></View>}<View style={{ position: 'absolute', left: 5, bottom: 5, width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(8,16,24,.86)' }}><Icono nombre={y.red ? RED[y.red][0] : 'bookOpen'} tamano={13} color={y.red ? RED[y.red][1] : '#34b67f'} /></View></View>)}</View>}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>{['instagram', 'youtube', 'tiktok', 'x'].filter((k) => x[`red_${k}`]).map((k) => <Icono key={k} nombre={RED[k][0]} tamano={19} color="medio" />)}<View style={{ flex: 1 }} /><Texto tipo="nota" color="medio">{x.posts.length ? `${x.posts.length} con PokeDoc` : ''}{x.seguidores > 0 ? ` · ${x.seguidores} ${x.seguidores === 1 ? 'seguidor' : 'seguidores'}` : ''}</Texto></View></View></Toque>} />
}
const ICONO_TEMA = { precios: 'trendingUp', aperturas: 'package', japones: 'globe', competitivo: 'trophy', coleccion: 'cards', gradeo: 'shield', noticias: 'newspaper' }
