// Inicio: lo que vale lo tuyo, lo de hoy, las noticias y el foro. Y sus partes: Noticias,
// Próximos (los sets que vienen) y Novedades.
import { useMemo } from 'react'
import { RefreshControl, ScrollView, View, useWindowDimensions } from 'react-native'
import { FlashList } from '@shopify/flash-list'
import { Image } from 'expo-image'
import { LinearGradient } from 'expo-linear-gradient'
import { useNavigation } from '@react-navigation/native'
import { useQuery } from '@tanstack/react-query'
import { BotonDeCabecera, SeccionDePartes, usarParte } from '../navegacion'
import { M, usarAcento, usarTema } from '../base/tema'
import { usarSesion, usarYo } from '../base/sesion'
import { supabase } from '../base/supabase'
import { lanzar } from '../base/datos'
import { Texto } from '../piezas/Texto'
import { Toque } from '../piezas/Toque'
import { Icono } from '../piezas/Icono'
import { Grafica } from '../piezas/Grafica'
import { Boton, Fallo, Fila, Silueta, Siluetas, Tramo, Vacio, nombreDe } from '../piezas/base'
import { cambioDesde, usarValor } from '../datos/coleccion'
import { usarNoLeidos } from '../datos/avisos'
import { abrirEnlace } from '../enlaces'
import { euros } from '../../../js/cardmarket.js'
import { haceCuanto } from '../../../js/foro-comun.js'
import { FilaDeTema } from './Foro'
import { usarRetosDeHoy } from './Retos'
import { RETOS } from '../../../js/retos-xp.js'
import Svg, { Circle } from 'react-native-svg'

export const PARTES = [
  { id: 'inicio', texto: 'Inicio', icono: 'home', titulo: ({ perfil, sesion }) => (sesion ? `Hola, ${nombreDe(perfil) === 'Alguien' ? '' : nombreDe(perfil)}` : 'PokeDoc'), Pantalla: Hoy, botones: Campana },
  { id: 'noticias', texto: 'Noticias', icono: 'newspaper', Pantalla: Noticias },
  { id: 'proximos', texto: 'Próximos', icono: 'calendar', Pantalla: Proximos },
  { id: 'novedades', texto: 'Novedades', icono: 'sparkles', Pantalla: Novedades },
]
export default function Inicio({ route }) { return <SeccionDePartes nombre="Inicio" partes={PARTES} irA={route.params?.parte} /> }
function Campana() { const nav = useNavigation(); const yo = usarYo(); const { avisos } = usarNoLeidos(); return yo ? <BotonDeCabecera icono="bell" nombre="Avisos" punto={avisos > 0} onPress={() => nav.navigate('Avisos')} /> : null }

const COLUMNAS = 'id, slug, title, description, published_at, cover_image, kind'
export const pedirNoticias = async (n = 30) => lanzar(await supabase.from('guides').select(COLUMNAS).eq('kind', 'news').not('published_at', 'is', null).order('published_at', { ascending: false }).limit(n))
const usarNoticias = () => useQuery({ queryKey: ['noticias'], queryFn: () => pedirNoticias() })
export const usarProximos = () => useQuery({ queryKey: ['proximos'], staleTime: 36e5, queryFn: async () => lanzar(await supabase.from('tcg_sets').select('id,name,name_en,release_date,logo_tcggo,logo_scrydex,oculto,tcggo_id,card_count_total').eq('market', 'WEST').neq('serie_id', 'tcgp').gte('release_date', new Date().toISOString().slice(0, 10)).order('release_date').limit(12)).filter((s) => (!s.oculto || s.tcggo_id) && s.release_date) })
export const pedirForo = async (n = 6) => {
  const salas = lanzar(await supabase.from('forum_boards').select('id, name, slug, is_hidden')).filter((f) => !f.is_hidden)
  const temas = lanzar(await supabase.from('forum_threads').select('id, title, prefix, post_count, last_post_at, author_id, last_post_author_id, board_id, de_pokedoc').in('board_id', salas.map((f) => f.id)).order('last_post_at', { ascending: false }).limit(n))
  const ids = [...new Set(temas.map((t) => t.last_post_author_id || t.author_id).filter(Boolean))]
  const gente = ids.length ? lanzar(await supabase.from('user_profiles').select('id, username, display_name, avatar_url').in('id', ids)) : []
  return temas.map((t) => ({ ...t, sala: salas.find((f) => f.id === t.board_id)?.name, quien: gente.find((p) => p.id === (t.last_post_author_id || t.author_id)) }))
}
const cortaFecha = (iso) => new Date(iso.length > 10 ? iso : `${iso}T12:00`).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })
const faltan = (iso) => Math.max(0, Math.ceil((new Date(`${iso}T00:00:00`) - Date.now()) / 864e5))

function Hoy() {
  const p = usarParte('inicio')
  const nav = useNavigation()
  const t = usarTema()
  const { sesion, lista } = usarSesion()
  const { width } = useWindowDimensions()
  const yo = usarYo()
  const v = usarValor()
  const hoy = useQuery({ queryKey: ['hoy', yo], enabled: Boolean(yo), queryFn: async () => lanzar(await supabase.rpc('portada_hoy')) })
  const noticias = usarNoticias()
  const foro = useQuery({ queryKey: ['foro-inicio'], queryFn: () => pedirForo() })
  const sets = usarProximos()
  const c = cambioDesde(v.puntos, 30)
  const sigue = hoy.data?.sigue?.progreso?.[0]
  const torneo = (hoy.data?.torneos || []).filter((x) => new Date(x.start_at) > Date.now() - 864e5 && !['finished', 'cancelled'].includes(x.status)).sort((a, b) => new Date(a.start_at) - new Date(b.start_at))[0]
  const todo = () => Promise.all([v.refetch(), hoy.refetch(), noticias.refetch(), foro.refetch(), sets.refetch()])
  return (
    <ScrollView {...p} contentContainerStyle={{ paddingBottom: p.abajo }} refreshControl={<RefreshControl refreshing={false} onRefresh={todo} tintColor={t.medio} />}>
      {lista && !sesion && <Bienvenida />}
      {sesion && !v.vacia && <Toque hunde={0.99} onPress={() => nav.navigate('Colección', { parte: { id: 'panel', en: Date.now() } })} accessibilityLabel={`Tu colección vale ${euros(v.total)}`}>
        <View style={{ paddingHorizontal: M, paddingTop: 4 }}><Texto tipo="chico" color="medio">Tu colección</Texto>{v.total == null ? <Silueta alto={46} ancho={200} radio={10} /> : <Texto tipo="cifra" adjustsFontSizeToFit numberOfLines={1}>{euros(v.total)}</Texto>}{c && <Texto tipo="fuerte" color={c.euros >= 0 ? 'bien' : 'mal'}>{c.euros >= 0 ? '▲' : '▼'} {euros(Math.abs(c.euros))} <Texto tipo="chico" color="medio">este mes</Texto></Texto>}</View>
        <Grafica puntos={v.puntos.slice(-31)} ancho={width} alto={96} color={!c || c.euros >= 0 ? t.bien : t.mal} />
      </Toque>}
      <Tramo titulo="Para hoy" estilo={{ marginTop: 20 }} />
      <RetosDeHoy />
      <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: M }}>
        <Loseta color="#8b5cf6" icono="trophy" titulo={torneo ? torneo.name : 'Torneos'} texto={torneo ? cortaFecha(torneo.start_at) : 'Los próximos'} onPress={() => (torneo ? nav.navigate('Torneo', { slug: torneo.slug }) : nav.navigate('Jugar', { parte: { id: 'torneos', en: Date.now() } }))} />
        {sets.data?.[0] && <Loseta color="#e4a11b" logo={sets.data[0].logo_scrydex || sets.data[0].logo_tcggo} titulo={sets.data[0].name} texto={`Sale el ${cortaFecha(sets.data[0].release_date)}`} onPress={() => nav.navigate('Inicio', { parte: { id: 'proximos', en: Date.now() } })} />}
        <Loseta color="#ec4899" icono="messageSquare" titulo={hoy.data?.hilos?.cuenta ? `${hoy.data.hilos.cuenta} sin leer` : 'El foro'} texto={hoy.data?.hilos?.cuenta ? 'en lo que sigues' : 'Al día'} onPress={() => (hoy.data?.hilos?.uno ? nav.navigate('Tema', { id: hoy.data.hilos.uno, titulo: hoy.data.hilos.titulo }) : nav.navigate('Comunidad'))} />
      </View>
      {sigue?.guia && <Toque hunde={0.985} onPress={() => nav.navigate('Guia', { slug: sigue.guia.slug, titulo: sigue.guia.title })} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginHorizontal: M, marginTop: 10, padding: 16, borderRadius: 20, backgroundColor: t.caja }}><Icono nombre="bookOpen" tamano={26} color={t.bien} /><View style={{ flex: 1 }}><Texto tipo="chico" color="medio">Sigue leyendo</Texto><Texto tipo="fuerte" numberOfLines={1}>{sigue.guia.title}</Texto></View><Icono nombre="chevronRight" tamano={20} color="tenue" /></Toque>}
      <Tramo titulo="Noticias" onPress={() => nav.navigate('Inicio', { parte: { id: 'noticias', en: Date.now() } })} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={width * 0.66 + 12} decelerationRate="fast" contentContainerStyle={{ gap: 12, paddingHorizontal: M }}>
        {noticias.data ? noticias.data.slice(0, 6).map((n) => <TarjetaDeNoticia key={n.id} n={n} ancho={width * 0.66} />) : [0, 1].map((i) => <Silueta key={i} ancho={width * 0.66} alto={200} radio={18} />)}
      </ScrollView>
      <Tramo titulo="En el foro" onPress={() => nav.navigate('Comunidad', { parte: { id: 'foro', en: Date.now() } })} estilo={{ marginBottom: 2 }} />
      {foro.data ? foro.data.map((x) => <FilaDeTema key={x.id} x={x} />) : <Siluetas n={4} />}
    </ScrollView>
  )
}
function Bienvenida() {
  const nav = useNavigation()
  return (
    <LinearGradient colors={['#2b6a93', '#163d59']} style={{ marginHorizontal: M, marginTop: 4, padding: 22, borderRadius: 26, gap: 10 }}>
      <Texto tipo="grande" color="#fff">Tus cartas, en el bolsillo</Texto>
      <Texto color="#cfe3ef">Lo que valen, con quién cambiarlas y las guías para jugar mejor.</Texto>
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}><Boton texto="Entrar" color="#fff" tinta="#163d59" onPress={() => nav.navigate('Entrar')} /><Boton texto="Ver cartas" color="#ffffff22" tinta="#fff" onPress={() => nav.navigate('Colección', { parte: { id: 'cartas', en: Date.now() } })} /></View>
    </LinearGradient>
  )
}
function Loseta({ color, icono, logo, titulo, texto, onPress }) {
  const t = usarTema()
  return (
    <Toque onPress={onPress} estilo={{ flex: 1, minHeight: 124, padding: 12, borderRadius: 20, justifyContent: 'space-between', backgroundColor: `${color}${t.oscuro ? '2e' : '22'}` }}>
      {logo ? <Image source={logo} style={{ height: 48, width: '100%' }} contentFit="contain" /> : <Icono nombre={icono} tamano={28} color={color} />}
      <View style={{ gap: 1 }}><Texto tipo="chico" numberOfLines={2} estilo={{ fontFamily: 'Inter_600SemiBold', lineHeight: 17 }}>{titulo}</Texto><Texto tipo="nota" color="medio" numberOfLines={1}>{texto}</Texto></View>
    </Toque>
  )
}
function TarjetaDeNoticia({ n, ancho }) {
  const nav = useNavigation()
  const t = usarTema()
  return <Toque onPress={() => nav.navigate('Guia', { slug: n.slug, titulo: n.title, portada: n.cover_image })} estilo={{ width: ancho, gap: 6 }}><Image source={n.cover_image} style={{ width: ancho, height: ancho * 0.58, borderRadius: 18, backgroundColor: t.caja }} contentFit="cover" cachePolicy="memory-disk" transition={150} /><Texto tipo="fuerte" numberOfLines={2} estilo={{ marginTop: 3 }}>{n.title}</Texto><Texto tipo="chico" color="medio">{haceCuanto(n.published_at)}</Texto></Toque>
}
function Noticias() {
  const p = usarParte('noticias')
  const nav = useNavigation()
  const t = usarTema()
  const { width } = useWindowDimensions()
  const q = usarNoticias()
  if (q.isError && !q.data) return <Fallo reintentar={q.refetch} />
  const [una, ...L] = q.data || []
  return <FlashList {...p} data={L} keyExtractor={(n) => n.id} contentContainerStyle={{ paddingBottom: p.abajo }} refreshControl={<RefreshControl refreshing={false} onRefresh={q.refetch} tintColor={t.medio} />}
    ListHeaderComponent={una ? <Toque hunde={0.985} onPress={() => nav.navigate('Guia', { slug: una.slug, titulo: una.title, portada: una.cover_image })} estilo={{ margin: M, marginTop: 6, borderRadius: 26, overflow: 'hidden', height: (width - 32) * 0.86, backgroundColor: t.caja }}><Image source={una.cover_image} style={{ position: 'absolute', inset: 0 }} contentFit="cover" transition={150} /><LinearGradient colors={['#0b121900', '#0b1219ee']} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, top: '35%' }} /><View style={{ flex: 1, justifyContent: 'flex-end', padding: 18, gap: 4 }}><Texto tipo="chico" color="#cfe3ef">{haceCuanto(una.published_at)}</Texto><Texto tipo="grande" color="#fff" estilo={{ fontSize: 24, lineHeight: 29 }} numberOfLines={3}>{una.title}</Texto></View></Toque> : null}
    ListEmptyComponent={q.isPending ? <Siluetas /> : null}
    renderItem={({ item: n }) => <Fila lineas={2} titulo={n.title} debajo={haceCuanto(n.published_at)} onPress={() => nav.navigate('Guia', { slug: n.slug, titulo: n.title, portada: n.cover_image })} izquierda={<Image source={n.cover_image} style={{ width: 96, height: 64, borderRadius: 13, backgroundColor: t.caja }} contentFit="cover" cachePolicy="memory-disk" recyclingKey={n.id} />} />} />
}
function Proximos() {
  const p = usarParte('proximos')
  const t = usarTema()
  const a = usarAcento()
  const nav = useNavigation()
  const q = usarProximos()
  const [s, ...L] = q.data || []
  return (
    <ScrollView {...p} contentContainerStyle={{ paddingBottom: p.abajo }}>
      {!s && (q.isPending ? <Siluetas /> : q.isError ? <Fallo reintentar={q.refetch} /> : <Vacio icono="calendar" titulo="Nada con fecha" texto="En cuanto Pokémon anuncie el próximo, saldrá aquí." />)}
      {s && <View style={{ alignItems: 'center', paddingHorizontal: M, paddingTop: 20, gap: 14 }}>
        {(s.logo_scrydex || s.logo_tcggo) ? <Image source={s.logo_scrydex || s.logo_tcggo} style={{ width: '82%', height: 130 }} contentFit="contain" /> : <Texto tipo="grande">{s.name}</Texto>}
        <Texto color="medio">Sale el {new Date(`${s.release_date}T12:00`).toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })}</Texto>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}><Texto tipo="cifra" color={a.color} estilo={{ fontSize: 64, lineHeight: 70 }}>{faltan(s.release_date)}</Texto><Texto tipo="titulo">{faltan(s.release_date) === 1 ? 'día' : 'días'}</Texto></View>
      </View>}
      {L.length > 0 && <Tramo titulo="Después" />}
      {L.map((x) => <Fila key={x.id} titulo={x.name} debajo={cortaFecha(x.release_date)} izquierda={<View style={{ width: 88, height: 46, alignItems: 'center', justifyContent: 'center' }}>{(x.logo_scrydex || x.logo_tcggo) ? <Image source={x.logo_scrydex || x.logo_tcggo} style={{ width: 88, height: 46 }} contentFit="contain" /> : <Icono nombre="cards" color="tenue" />}</View>} derecha={<Texto tipo="chico" color="medio">{faltan(x.release_date)} días</Texto>} />)}
    </ScrollView>
  )
}
const DE_TIPO = { nuevo: ['sparkles', '#7cbae4', 'Nuevo'], mejora: ['trendingUp', '#34d399', 'Mejora'], arreglo: ['check', '#f0a940', 'Arreglo'] }
function Novedades() {
  const p = usarParte('novedades')
  const nav = useNavigation()
  const q = useQuery({ queryKey: ['novedades'], staleTime: 36e5, queryFn: () => fetch('/novedades.json').then((r) => r.json()) })
  const L = useMemo(() => { const m = new Map(); for (const e of (q.data?.entradas || []).slice(0, 80)) { const k = e.fecha || e.dia || ''; if (!m.has(k)) m.set(k, []); m.get(k).push(e) } return [...m].flatMap(([d, E]) => [{ dia: d }, ...E]) }, [q.data])
  if (q.isError && !q.data) return <Fallo reintentar={q.refetch} />
  return <FlashList {...p} data={L} keyExtractor={(x, i) => String(i)} getItemType={(x) => (x.titulo || x.texto ? 'e' : 'd')} contentContainerStyle={{ paddingBottom: p.abajo }} ListEmptyComponent={q.isPending ? <Siluetas /> : null}
    renderItem={({ item: x }) => (x.titulo || x.texto) ? <Fila titulo={x.titulo || x.texto} lineas={2} debajo={(DE_TIPO[x.tipo] || DE_TIPO.nuevo)[2]} izquierda={<View style={{ width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: `${(DE_TIPO[x.tipo] || DE_TIPO.nuevo)[1]}2a` }}><Icono nombre={(DE_TIPO[x.tipo] || DE_TIPO.nuevo)[0]} tamano={21} color={(DE_TIPO[x.tipo] || DE_TIPO.nuevo)[1]} /></View>} onPress={x.enlace ? () => abrirEnlace(nav, x.enlace) : undefined} /> : <Texto tipo="titulo" estilo={{ paddingHorizontal: M, marginTop: 22, marginBottom: 2 }}>{x.dia ? new Date(`${x.dia}T12:00`).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, (l) => l.toUpperCase()) : ''}</Texto>} />
}

// Los retos, lo primero mientras quede alguno: un anillo con los seis.
function RetosDeHoy() {
  const nav = useNavigation()
  const t = usarTema()
  const { hechos } = usarRetosDeHoy()
  const quedan = RETOS.filter((r) => !hechos[r.juego])
  if (!quedan.length) return null
  const n = 6 - quedan.length, R = 25, V = 2 * Math.PI * R
  return (
    <Toque hunde={0.985} onPress={() => nav.navigate('Reto', { juego: quedan[0].juego })} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 16, marginHorizontal: M, marginBottom: 10, padding: 16, borderRadius: 22, backgroundColor: t.caja }}>
      <View style={{ width: 60, height: 60, alignItems: 'center', justifyContent: 'center' }}><Svg width={60} height={60} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}><Circle cx={30} cy={30} r={R} stroke={t.cajaAlta} strokeWidth={7} fill="none" /><Circle cx={30} cy={30} r={R} stroke="#34b67f" strokeWidth={7} fill="none" strokeLinecap="round" strokeDasharray={`${(V * n) / 6} ${V}`} /></Svg><Texto tipo="fuerte">{n}/6</Texto></View>
      <View style={{ flex: 1, gap: 2 }}><Texto tipo="titulo">{n ? `Te quedan ${quedan.length} ${quedan.length === 1 ? 'reto' : 'retos'}` : 'Los retos de hoy'}</Texto><Texto tipo="chico" color="medio" numberOfLines={1}>{quedan[0].titulo}</Texto></View>
      <View style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: '#34b67f' }}><Icono nombre="play" tamano={20} color="#04150d" /></View>
    </Toque>
  )
}
