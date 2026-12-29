// Inicio: lo que vale lo tuyo, lo de hoy, las noticias y el foro. Y sus partes: Noticias,
// Próximos (los sets que vienen) y Novedades.
import { Tirar } from '../piezas/Tirar'
import { Desplegable, FilaDeFiltros } from '../piezas/Desplegable'
import { anchoDe } from '../piezas/bloques'
import { CATALOGOS, CuadroDeSet } from './Cartas'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { ScrollView, View, useWindowDimensions } from 'react-native'
import { FlashList } from '../piezas/Lista'
import { Image } from 'expo-image'
import { LinearGradient } from 'expo-linear-gradient'
import { useFocusEffect, useNavigation } from '@react-navigation/native'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { avisar } from '../base/avisar'
import { BotonDeCabecera, SeccionDePartes, usarParte } from '../navegacion'
import { M, usarAcento, usarTema } from '../base/tema'
import { usarSesion, usarYo } from '../base/sesion'
import { supabase } from '../base/supabase'
import { lanzar } from '../base/datos'
import { Deslizable } from '../piezas/Deslizable'
import { Texto } from '../piezas/Texto'
import { Toque, vibrar } from '../piezas/Toque'
import { Icono } from '../piezas/Icono'
import { Grafica } from '../piezas/Grafica'
import { Avatar, Boton, Fallo, Ficha, Fila, Silueta, Siluetas, Tramo, Vacio, nombreDe , deLaWeb } from '../piezas/base'
import { Pokemon } from '../piezas/Pokemon'
import { pokemonDe } from '../../../js/arte-pokemon.js'
import { cambioDesde, usarValor } from '../datos/coleccion'
import { TAPADO, usarOculto } from '../datos/oculto'
import { Ojo } from '../piezas/Ojo'
import { usarNoLeidos } from '../datos/avisos'
import { abrirEnlace } from '../enlaces'
import { euros } from '../../../js/cardmarket.js'
import { haceCuanto } from '../../../js/foro-comun.js'
import { TemaEnBocadillo, usarForoVivo } from '../piezas/TemaVivo'
import { usarRetosDeHoy } from './Retos'
import { RETOS } from '../../../js/retos-xp.js'
import { usarTuAnio } from './TuAnio'
import { Abanico, Empieza, ParaTi } from '../piezas/ParaTi'
import { leerPreferencia } from '../base/preferencias'
import { ANIO, fase, seVe } from '../../../js/tu-anio-fecha.js'
import Svg, { Circle } from 'react-native-svg'

export const PARTES = [
  { id: 'inicio', texto: 'Inicio', icono: 'home', titulo: ({ perfil, sesion }) => (!sesion ? 'PokeDoc' : nombreDe(perfil) === 'Alguien' ? 'Hola' : `Hola, ${nombreDe(perfil)}`), Pantalla: Hoy },
  { id: 'noticias', texto: 'Noticias', icono: 'newspaper', Pantalla: Noticias },
  { id: 'proximos', texto: 'Próximos', icono: 'calendar', Pantalla: Proximos },
  { id: 'novedades', texto: 'Novedades', icono: 'sparkles', Pantalla: Novedades },
]
export default function Inicio({ route }) { return <SeccionDePartes nombre="Inicio" partes={PARTES} irA={route.params?.parte} /> }
function Campana() { const nav = useNavigation(); const yo = usarYo(); const { avisos } = usarNoLeidos(); return yo ? <BotonDeCabecera icono="bell" nombre="Avisos" punto={avisos > 0} onPress={() => nav.navigate('Avisos')} /> : null }

const COLUMNAS = 'id, slug, title, description, published_at, cover_image, kind'
export const pedirNoticias = async (n = 30) => lanzar(await supabase.from('guides').select(COLUMNAS).eq('kind', 'news').not('published_at', 'is', null).order('published_at', { ascending: false }).limit(n))
const usarNoticias = () => useQuery({ queryKey: ['noticias'], queryFn: () => pedirNoticias() })
export const usarProximos = (mercado = 'WEST') => useQuery({ queryKey: ['proximos', mercado], staleTime: 36e5, queryFn: async () => lanzar(await supabase.from('tcg_sets').select('id,name,name_en,release_date,logo_tcggo,logo_scrydex,oculto,tcggo_id,card_count_total').eq('market', mercado).neq('serie_id', 'tcgp').gte('release_date', new Date().toISOString().slice(0, 10)).order('release_date').limit(12)).filter((s) => (!s.oculto || s.tcggo_id) && s.release_date) })
const cortaFecha = (iso) => new Date(iso.length > 10 ? iso : `${iso}T12:00`).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })
const faltan = (iso) => Math.max(0, Math.ceil((new Date(`${iso}T00:00:00`) - Date.now()) / 864e5))

function Hoy() {
  const p = usarParte('inicio')
  const nav = useNavigation()
  const t = usarTema()
  const { sesion, lista } = usarSesion()
  const { width } = useWindowDimensions()
  const yo = usarYo()
  const v = usarValor(), [oculto] = usarOculto()
  const hoy = useQuery({ queryKey: ['hoy', yo], enabled: Boolean(yo), queryFn: async () => lanzar(await supabase.rpc('portada_hoy')) })
  const noticias = usarNoticias()
  const foro = usarForoVivo()
  const sets = usarProximos()
  const c = cambioDesde(v.puntos, 30, true)
  const sigue = hoy.data?.sigue?.progreso?.find((x) => !x.read_at)
  // Al volver a Inicio, lo de hoy otra vez: si acabas de leer la guía o de contestar el cambio, su tarjeta ya no pinta nada.
  useFocusEffect(useCallback(() => { if (yo && hoy.dataUpdatedAt && Date.now() - hoy.dataUpdatedAt > 15_000) hoy.refetch() }, [yo, hoy.dataUpdatedAt]))
  // Las que no has abierto, delante; las demás, como estaban. Al volver a Inicio se mira otra vez.
  const [vistas, setVistas] = useState([]); useFocusEffect(useCallback(() => { setVistas((leerPreferencia('noticias-vistas') || '').split(' ')) }, []))
  const recientes = (noticias.data || []).slice(0, 6), ordenadas = [...recientes.filter((n) => !vistas.includes(n.id)), ...recientes.filter((n) => vistas.includes(n.id))]
  const torneo = (hoy.data?.torneos || []).filter((x) => new Date(x.start_at) > Date.now() - 864e5 && !['finished', 'cancelled'].includes(x.status)).sort((a, b) => new Date(a.start_at) - new Date(b.start_at))[0]
  const cruces = !torneo && hoy.data?.cruces && !hoy.data.cruces.juega && hoy.data.cruces.personas > 0 ? hoy.data.cruces : null
  // Si no juegas ninguno, el próximo en el que te puedes apuntar. Con cuenta lo trae `portada_hoy`; sin ella se pregunta.
  const abierto = useQuery({ queryKey: ['torneo-abierto'], enabled: !yo, staleTime: 5 * 60_000, queryFn: async () => lanzar(await supabase.from('tournaments').select('id, slug, name, start_at').eq('status', 'registration_open').gte('start_at', new Date().toISOString()).order('start_at').limit(1))[0] || null })
  const juego = torneo || (yo ? hoy.data?.abierto : abierto.data) || null
  const hablan = [...new Map((foro.data || []).filter((x) => x.quien).map((x) => [x.quien.id || x.quien.username, x.quien])).values()]
  const todo = () => Promise.all([v.refetch(), hoy.refetch(), noticias.refetch(), foro.refetch(), sets.refetch(), ...(yo ? [] : [abierto.refetch()])])
  return (
    <ScrollView {...p} contentContainerStyle={{ paddingBottom: p.abajo }} refreshControl={<Tirar onRefresh={todo} />}>
      {lista && !sesion && <Bienvenida />}
      {sesion && !v.vacia && <View><Toque hunde={0.99} onPress={() => nav.navigate('Colección', { parte: { id: 'panel', en: Date.now() } })} accessibilityLabel={oculto ? 'Tu colección. Lo que vale está oculto' : `Tu colección vale ${euros(v.total)}`}>
        <View style={{ paddingHorizontal: M, paddingTop: 4 }}><Texto tipo="chico" color="medio">Tu colección</Texto>{v.fallo ? <Texto tipo="titulo" color="medio">No ha llegado. Tira para probar.</Texto> : v.total == null ? <Silueta alto={46} ancho={200} radio={10} /> : <Texto tipo="cifra" adjustsFontSizeToFit numberOfLines={1} estilo={{ marginRight: 44 }}>{oculto ? TAPADO : euros(v.total)}</Texto>}{c && <Texto tipo="fuerte" color={c.euros >= 0 ? 'bien' : 'mal'}>{c.euros >= 0 ? '▲' : '▼'} {!oculto ? euros(Math.abs(c.euros)) : c.pct != null ? `${Math.abs(c.pct).toLocaleString('es-ES', { maximumFractionDigits: 1 })} %` : ''} <Texto tipo="chico" color="medio">este mes</Texto></Texto>}</View>
        {!v.fallo && <Grafica puntos={v.puntos.slice(-31)} ancho={width} alto={96} color={!c || c.euros >= 0 ? t.bien : t.mal} />}
      </Toque>
        {/* Fuera del botón de la tarjeta: dentro, VoiceOver no llega a él. */}
        {!v.fallo && <View style={{ position: 'absolute', right: M, top: 24 }}><Ojo /></View>}
      </View>}
      {sesion && v.vacia && <Empieza pasos={hoy.data?.pasos} />}
      {!(sesion && v.vacia) && <MiAnio />}
      {yo && <ParaTi key={yo} lista={hoy.data?.para_ti} />}
      <Tramo titulo="Para hoy" estilo={{ marginTop: 20 }} />
      <RetosDeHoy />
      <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: M }}>
        {cruces ? <Loseta color="#8b5cf6" tinta={['#6d3fd0', '#b79bff']} dibujo={cruces.cartas?.filter(Boolean).length ? <Abanico L={cruces.cartas.filter(Boolean)} w={34} /> : <Icono nombre="arrowLeftRight" tamano={24} color={t.oscuro ? '#b79bff' : '#6d3fd0'} />} titulo="Tus cruces" texto={cruces.personas === 1 ? '1 persona' : `${cruces.personas} personas`} onPress={() => abrirEnlace(nav, '/mi-coleccion?ver=cambios')} /> : <Loseta color="#8b5cf6" tinta={['#6d3fd0', '#b79bff']} dibujo={<><Icono nombre="trophy" tamano={24} color={t.oscuro ? '#b79bff' : '#6d3fd0'} /><Pokemon dex={pokemonDe(juego?.slug || 'torneos')} tamano={62} estilo={{ position: 'absolute', right: -8, top: -4 }} /></>} titulo={juego ? juego.name : 'Torneos'} texto={juego ? cuandoEs(juego.start_at) : 'Los próximos'} onPress={() => (juego ? nav.navigate('Torneo', { slug: juego.slug }) : nav.navigate('Jugar', { parte: { id: 'torneos', en: Date.now() } }))} />}
        {sets.data?.[0] && <Loseta color="#e4a11b" tinta={['#8a5c00', '#f0c65a']} dibujo={<Image source={sets.data[0].logo_scrydex || sets.data[0].logo_tcggo} style={{ height: 48, width: '100%' }} contentFit="contain" />} titulo={sets.data[0].name} texto={quedan(sets.data[0].release_date)} onPress={() => nav.navigate('Inicio', { parte: { id: 'proximos', en: Date.now() } })} />}
        <Loseta color="#ec4899" tinta={['#b01e63', '#f79ac2']} dibujo={hablan.length ? <View style={{ flexDirection: 'row' }}>{hablan.slice(0, 3).map((x, i) => <View key={x.id || i} style={{ marginLeft: i ? -9 : 0, zIndex: 3 - i }}><Avatar perfil={x} tamano={32} aro={t.fondo} /></View>)}</View> : <Icono nombre="messageSquare" tamano={24} color={t.oscuro ? '#f79ac2' : '#b01e63'} />} titulo="El foro" texto={hoy.data?.hilos?.cuenta ? `${hoy.data.hilos.cuenta} sin leer` : yo ? 'Al día' : 'Qué se dice'} onPress={() => (hoy.data?.hilos?.uno ? nav.navigate('Tema', { id: hoy.data.hilos.uno, titulo: hoy.data.hilos.titulo }) : nav.navigate('Comunidad', { parte: { id: 'foro', en: Date.now() } }))} />
      </View>
      {/* Sin la 1742 en la base, como antes; pero nunca una que ya has leído. */}
      {!Array.isArray(hoy.data?.para_ti) && sigue?.guia && <Toque hunde={0.985} onPress={() => nav.navigate('Guia', { slug: sigue.guia.slug, titulo: sigue.guia.title })} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginHorizontal: M, marginTop: 10, padding: 16, borderRadius: 20, backgroundColor: t.caja }}><Icono nombre="bookOpen" tamano={26} color={t.bien} /><View style={{ flex: 1 }}><Texto tipo="chico" color="medio">Sigue leyendo</Texto><Texto tipo="fuerte" numberOfLines={1}>{sigue.guia.title}</Texto></View><Icono nombre="chevronRight" tamano={20} color="tenue" /></Toque>}
      <Tramo titulo="Noticias" onPress={() => nav.navigate('Inicio', { parte: { id: 'noticias', en: Date.now() } })} />
      <Deslizable snapToInterval={width * 0.66 + 12} decelerationRate="fast" contentContainerStyle={{ gap: 12, paddingHorizontal: M }}>
        {noticias.data ? ordenadas.map((n) => <TarjetaDeNoticia key={n.id} n={n} ancho={width * 0.66} />) : [0, 1].map((i) => <Silueta key={i} ancho={width * 0.66} alto={200} radio={18} />)}
      </Deslizable>
      <Tramo titulo="En el foro" onPress={() => nav.navigate('Comunidad', { parte: { id: 'foro', en: Date.now() } })} estilo={{ marginBottom: 10 }} />
      {foro.data ? <View style={{ gap: 12, paddingHorizontal: M }}>{foro.data.map((x) => <TemaEnBocadillo key={x.id} x={x} />)}</View> : foro.isError ? null : <View style={{ gap: 12, paddingHorizontal: M }}>{[0, 1, 2].map((i) => <Silueta key={i} ancho={width - 2 * M} alto={158} radio={24} />)}</View>}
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
// Los tres cuadros de «Para hoy» (1738): cada uno dice lo suyo de verdad (cuándo, cuánto falta, quién habla).
function Loseta({ color, tinta, dibujo, titulo, texto, onPress }) {
  const t = usarTema()
  return (
    <Toque onPress={onPress} accessibilityLabel={`${titulo}. ${texto}`} estilo={{ flex: 1, minHeight: 124, padding: 12, borderRadius: 20, overflow: 'hidden', justifyContent: 'space-between', gap: 8, backgroundColor: `${color}${t.oscuro ? '2e' : '22'}` }}>
      <View style={{ height: 48, justifyContent: 'center' }}>{dibujo}</View>
      <View style={{ gap: 1 }}><Texto tipo="chico" numberOfLines={2} estilo={{ fontFamily: 'Inter_600SemiBold', lineHeight: 17 }}>{titulo}</Texto><Texto tipo="nota" numberOfLines={1} color={tinta[t.oscuro ? 1 : 0]}>{texto}</Texto></View>
    </Toque>
  )
}
// «Hoy, 22:00», «Mañana, 18:30», «sáb, 17:00» o «12 ene».
export function cuandoEs(iso, ahora = new Date()) {
  const d = new Date(iso), dias = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date(ahora).setHours(0, 0, 0, 0)) / 864e5), hora = d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
  if (dias < 0) return 'En juego'
  return dias === 0 ? (d <= ahora ? 'En juego' : `Hoy, ${hora}`) : dias === 1 ? `Mañana, ${hora}` : dias < 7 ? `${d.toLocaleDateString('es-ES', { weekday: 'short' }).replace('.', '')}, ${hora}` : cortaFecha(iso)
}
const quedan = (iso) => { const n = faltan(iso); return n === 0 ? 'Sale hoy' : n === 1 ? 'Sale mañana' : `Faltan ${n} días` }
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
  return <FlashList {...p} data={L} keyExtractor={(n) => n.id} contentContainerStyle={{ paddingBottom: p.abajo }} refreshControl={<Tirar onRefresh={q.refetch} />}
    ListHeaderComponent={una ? <Toque hunde={0.985} onPress={() => nav.navigate('Guia', { slug: una.slug, titulo: una.title, portada: una.cover_image })} estilo={{ margin: M, marginTop: 6, borderRadius: 26, overflow: 'hidden', height: (width - 32) * 0.86, backgroundColor: t.caja }}><Image source={una.cover_image} style={{ position: 'absolute', inset: 0 }} contentFit="cover" transition={150} /><LinearGradient colors={['#0b121900', '#0b1219ee']} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, top: '35%' }} /><View style={{ flex: 1, justifyContent: 'flex-end', padding: 18, gap: 4 }}><Texto tipo="chico" color="#cfe3ef">{haceCuanto(una.published_at)}</Texto><Texto tipo="grande" color="#fff" estilo={{ fontSize: 24, lineHeight: 29 }} numberOfLines={3}>{una.title}</Texto></View></Toque> : null}
    ListEmptyComponent={q.isPending ? <Siluetas /> : null}
    renderItem={({ item: n }) => <Fila lineas={2} titulo={n.title} debajo={haceCuanto(n.published_at)} onPress={() => nav.navigate('Guia', { slug: n.slug, titulo: n.title, portada: n.cover_image })} izquierda={<Image source={n.cover_image} style={{ width: 96, height: 64, borderRadius: 13, backgroundColor: t.caja }} contentFit="cover" cachePolicy="memory-disk" recyclingKey={n.id} />} />} />
}
const usarSalidos = (mercado) => useQuery({ queryKey: ['salidos', mercado], staleTime: 36e5, queryFn: async () => lanzar(await supabase.from('tcg_sets').select('id,name,name_en,market,release_date,logo_path,logo_tcggo,logo_scrydex,oculto,tcggo_id,card_count_total,card_count_official,serie_id,tcg_online_code').eq('market', mercado).neq('serie_id', 'tcgp').lt('release_date', new Date().toISOString().slice(0, 10)).order('release_date', { ascending: false }).limit(260)).filter((s) => !s.oculto && s.release_date) })
function Proximos() {
  const p = usarParte('proximos')
  const t = usarTema(); const a = usarAcento(); const nav = useNavigation(); const { width } = useWindowDimensions()
  const [mercado, setMercado] = useState('WEST'); const yo = usarYo(); const qc = useQueryClient()
  const q = usarProximos(mercado); const ya = usarSalidos(mercado)
  const [s, ...L] = q.data || []
  const w = anchoDe(width, 2, 12)
  const fallo = q.isError && !q.data && !ya.data
  const avisos = useQuery({ queryKey: ['avisos-de-sets', yo], enabled: Boolean(yo), queryFn: async () => lanzar(await supabase.from('user_release_alerts').select('clave, market').eq('user_id', yo)).map((x) => `${x.clave}|${x.market}`) })
  const aviso = Boolean(s && avisos.data?.includes(`${s.id}|${mercado}`))
  const setAviso = async (v) => { if (!yo) return nav.navigate('Entrar'); const k = ['avisos-de-sets', yo], una = `${s.id}|${mercado}`, antes = qc.getQueryData(k); vibrar(v ? 'bien' : 'toque'); qc.setQueryData(k, (L = []) => (v ? [...L, una] : L.filter((x) => x !== una))); const T = supabase.from('user_release_alerts'); const { error } = await (v ? T.upsert({ user_id: yo, clave: String(s.id), market: mercado, nombre: s.name, semana: true, dia: true, preventa: false }, { onConflict: 'user_id,clave,market' }) : T.delete().eq('user_id', yo).eq('clave', String(s.id)).eq('market', mercado)); if (error) { qc.setQueryData(k, antes); avisar('No se ha podido guardar', 'error') } }
  const abrir = (x) => nav.navigate('Expansion', { id: x.id, market: mercado, set: { ...x, market: mercado } })
  const filas = useMemo(() => { const m = new Map(); for (const x of ya.data || []) { const k = x.release_date.slice(0, 4); if (!m.has(k)) m.set(k, []); m.get(k).push(x) } return [...m].flatMap(([k, E]) => [{ id: k, anio: k, n: E.length }, ...E.reduce((o, x, i) => { if (i % 2) o.at(-1).par.push(x); else o.push({ id: x.id, par: [x] }); return o }, [])]) }, [ya.data])
  const d = s && new Date(`${s.release_date}T00:00`) - Date.now()
  const cuenta = s && [[Math.max(0, Math.floor(d / 864e5)), 'días'], [Math.max(0, Math.floor((d % 864e5) / 36e5)), 'horas'], [Math.max(0, Math.floor((d % 36e5) / 6e4)), 'min']]
  const logo = s && (s.logo_scrydex || s.logo_tcggo)
  return <FlashList {...p} data={filas} keyExtractor={(x) => x.id} getItemType={(x) => (x.anio ? 'a' : 'p')} contentContainerStyle={{ paddingBottom: p.abajo }}
    ListHeaderComponent={<View><FilaDeFiltros><Desplegable titulo="Catálogo" neutra opciones={CATALOGOS} elegida={mercado} alElegir={setMercado} /></FilaDeFiltros>
      {s ? <View style={{ marginHorizontal: M, borderRadius: 28, overflow: 'hidden', backgroundColor: t.caja, alignItems: 'center', padding: 20, gap: 14 }}>
        {logo && <Image source={logo} blurRadius={30} style={{ position: 'absolute', left: -80, right: -80, top: -60, height: 330, opacity: 0.42 }} contentFit="cover" />}
        <Texto tipo="chico" color="medio" estilo={{ fontFamily: 'Inter_600SemiBold' }}>Sale el {new Date(`${s.release_date}T12:00`).toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })}</Texto>
        {logo ? <Image source={logo} style={{ width: '86%', height: 118 }} contentFit="contain" /> : <Texto tipo="grande" centro>{s.name}</Texto>}
        <View style={{ flexDirection: 'row', gap: 8 }}>{cuenta.map(([n, x]) => <View key={x} style={{ width: 80, height: 74, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: t.oscuro ? 'rgba(8,16,24,.62)' : 'rgba(255,255,255,.8)' }}><Texto tipo="grande" estilo={{ fontVariant: ['tabular-nums'] }}>{n}</Texto><Texto tipo="nota" color="medio">{x}</Texto></View>)}</View>
        <Boton texto={aviso ? 'Te avisaremos' : 'Avísame cuando salga'} icono={aviso ? 'check' : 'bell'} suave={aviso} ancho onPress={() => setAviso(!aviso)} />
      </View> : q.isPending ? <Siluetas n={1} alto={300} /> : fallo ? <Fallo reintentar={() => { q.refetch(); ya.refetch() }} /> : null}
      {L.map((x) => <Fila key={x.id} titulo={x.name} debajo={cortaFecha(x.release_date)} izquierda={<View style={{ width: 88, height: 46, alignItems: 'center', justifyContent: 'center' }}>{(x.logo_scrydex || x.logo_tcggo) ? <Image source={x.logo_scrydex || x.logo_tcggo} style={{ width: 88, height: 46 }} contentFit="contain" /> : <Icono nombre="calendar" tamano={26} color="medio" />}</View>} derecha={<Texto tipo="chico" color="medio">{faltan(x.release_date)} días</Texto>} />)}
      <View style={{ display: fallo ? 'none' : 'flex', flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: M, marginTop: 28 }}><Icono nombre="store" tamano={22} color={a.color} /><Texto tipo="titulo" estilo={{ flex: 1 }}>Ya en tiendas</Texto><Texto tipo="chico" color="medio">{ya.data?.length || ''}</Texto></View></View>}
    ListEmptyComponent={ya.isPending ? <Siluetas n={4} alto={130} /> : null}
    renderItem={({ item: x }) => x.anio ? <Texto tipo="fuerte" color="medio" estilo={{ paddingHorizontal: M, paddingTop: 16, paddingBottom: 10 }}>{x.anio}</Texto> : <View style={{ flexDirection: 'row', gap: 12, paddingHorizontal: M, paddingBottom: 12 }}>{x.par.map((y) => <CuadroDeSet key={y.id} s={{ ...y, market: mercado }} n={0} ancho={w} fecha={cortaFecha(y.release_date)} abrir={() => abrir(y)} />)}</View>} />
}
const DE_TIPO = { nuevo: ['sparkles', '#7cbae4', 'Nuevo'], mejora: ['trendingUp', '#34d399', 'Mejora'], arreglo: ['check', '#f0a940', 'Arreglo'] }
// De qué parte es cada cambio: su dibujo y su color, los de esa sección.
const DE_AREA = [[/coleccion|carta|panel|album|deseo|cambio|escaner/, ['cards', '#e4b44a']], [/foro|usuario|mensaj|event|creador|perfil/, ['messageSquare', '#f16da4']], [/torneo|mazo|partida|meta|jugar/, ['trophy', '#9d7bf5']], [/guia|curso|aprend|reto|parejas|glosario|silueta/, ['bookOpen', '#34b67f']], [/tienda/, ['store', '#58b7c9']]]
const areaDe = (x) => DE_AREA.find(([r]) => r.test(`${x.enlace || ''} ${x.titulo || ''}`.toLowerCase()))?.[1] || ['home', '#7cbae4']
function Novedades() {
  const p = usarParte('novedades'); const nav = useNavigation(); const t = usarTema()
  const [tipo, setTipo] = useState(''); const [cual, setCual] = useState(0); const { width } = useWindowDimensions(); const W = width - 72
  const q = useQuery({ queryKey: ['novedades'], staleTime: 36e5, queryFn: () => fetch('/novedades.json').then((r) => r.json()) })
  const E = useMemo(() => (q.data?.entradas || []).filter((e) => !tipo || e.tipo === tipo), [q.data, tipo])
  const grandes = useMemo(() => { const E = q.data?.entradas || []; return [...E.filter((e) => e.captura), ...E.filter((e) => e.tipo === 'nuevo' && !e.captura)].slice(0, 6) }, [q.data])
  const L = useMemo(() => { const m = new Map(); for (const e of E.slice(0, 120)) { const k = e.fecha || ''; if (!m.has(k)) m.set(k, []); m.get(k).push(e) } return [...m].map(([dia, x]) => ({ dia, x })) }, [E])
  if (q.isError && !q.data) return <Fallo reintentar={q.refetch} />
  return <FlashList {...p} data={L} keyExtractor={(x) => x.dia} contentContainerStyle={{ paddingBottom: p.abajo }} ListEmptyComponent={q.isPending ? <Siluetas /> : null}
    ListHeaderComponent={<><Deslizable snapToInterval={W + 12} decelerationRate="fast" scrollEventThrottle={32} onScroll={(e) => setCual(Math.round(e.nativeEvent.contentOffset.x / (W + 12)))} contentContainerStyle={{ gap: 12, paddingHorizontal: M, paddingTop: 8 }}>{grandes.map((x, i) => { const [ic, c] = areaDe(x); return <Toque key={i} hunde={0.98} onPress={() => x.enlace && abrirEnlace(nav, x.enlace)} estilo={{ width: W, height: 226, borderRadius: 28, overflow: 'hidden', backgroundColor: '#0b1219' }}><LinearGradient colors={[c, `${c}55`]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', inset: 0 }} />{x.captura ? <Image source={deLaWeb(x.captura)} style={{ position: 'absolute', left: 24, right: 24, top: 20, height: 150, borderRadius: 14 }} contentFit="cover" contentPosition="top" cachePolicy="memory-disk" /> : <View style={{ position: 'absolute', right: -14, top: -10, opacity: 0.3 }}><Icono nombre={ic} tamano={190} color="#fff" /></View>}<LinearGradient colors={['rgba(8,14,22,0)', 'rgba(8,14,22,.94)']} locations={[0.35, 0.78]} style={{ position: 'absolute', inset: 0 }} /><View style={{ flex: 1, justifyContent: 'flex-end', padding: 18, gap: 4 }}><Texto tipo="titulo" color="#fff" numberOfLines={2}>{x.titulo}</Texto><Texto tipo="nota" color="#ffffffb0">{new Date(`${x.fecha}T12:00`).toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })}</Texto></View></Toque> })}</Deslizable>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6, paddingTop: 12 }}>{grandes.map((_, i) => <View key={i} style={{ width: i === cual ? 20 : 7, height: 7, borderRadius: 4, backgroundColor: i === cual ? t.texto : t.cajaAlta }} />)}</View>
      <FilaDeFiltros>{[['', 'Todo', 'layoutGrid'], ['nuevo', 'Nuevo', 'sparkles'], ['mejora', 'Mejoras', 'trendingUp'], ['arreglo', 'Arreglos', 'check']].map(([k, x, i]) => <Ficha key={k} texto={x} icono={i} puesta={tipo === k} onPress={() => setTipo(k)} />)}</FilaDeFiltros></>}
    renderItem={({ item: { dia, x } }) => <View style={{ marginBottom: 16 }}><Texto tipo="fuerte" color="medio" estilo={{ paddingHorizontal: M, paddingBottom: 8 }}>{new Date(`${dia}T12:00`).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })}</Texto><View style={{ marginHorizontal: M, borderRadius: 22, overflow: 'hidden', backgroundColor: t.caja }}>{x.map((y, i) => { const [ic, c] = areaDe(y); return <Toque key={i} hunde={0.985} onPress={() => y.enlace && abrirEnlace(nav, y.enlace)} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 13, padding: 13, borderTopWidth: i ? 1 : 0, borderColor: t.raya }}><View style={{ width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: `${c}2b` }}><Icono nombre={ic} tamano={21} color={c} /></View><Texto tipo="fuerte" numberOfLines={2} estilo={{ flex: 1 }}>{y.titulo || y.texto}</Texto><Icono nombre={(DE_TIPO[y.tipo] || DE_TIPO.nuevo)[0]} tamano={18} color={(DE_TIPO[y.tipo] || DE_TIPO.nuevo)[1]} /></Toque> })}</View></View>} />
}

// Los retos, lo primero mientras quede alguno: un anillo con los seis.
// Del 15 de diciembre al 15 de enero, tu año en historias. Lo dice la web (js/tu-anio-fecha.js).
function MiAnio() {
  const nav = useNavigation(); const yo = usarYo(); const hay = seVe(fase()) && Boolean(yo)
  // Se prepara mientras miras Inicio: al tocarlo, sale ya.
  const [ya, setYa] = useState(false); useEffect(() => { if (!hay) return; const r = setTimeout(() => setYa(true), 3500); return () => clearTimeout(r) }, [hay]); usarTuAnio(ya)
  if (!hay) return null
  return <Toque hunde={0.985} onPress={() => nav.navigate('TuAnio')} estilo={{ marginHorizontal: M, marginTop: 14, height: 96, borderRadius: 26, overflow: 'hidden', justifyContent: 'center', paddingHorizontal: 20 }}><LinearGradient colors={['#c8860f', '#8f2f8a', '#2b1f6b']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', inset: 0 }} /><Texto tipo="grande" color="#fff">Tu {ANIO}</Texto><Texto color="#ffffffd9">Tu año en cartas, en un minuto</Texto><View style={{ position: 'absolute', right: 18, width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,.22)' }}><Icono nombre="play" tamano={24} color="#fff" /></View></Toque>
}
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
