// Jugar: los torneos, el meta, tus mazos y tus partidas.
import { memo, useEffect, useMemo, useState } from 'react'
import { TextInput, View, useWindowDimensions } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import Svg, { Circle } from 'react-native-svg'
import { Tirar } from '../piezas/Tirar'
import { Desplegable, FilaDeFiltros } from '../piezas/Desplegable'
import { Cifras, anchoDe, num, Entrada } from '../piezas/bloques'
import { FlashList } from '@shopify/flash-list'
import { Image } from 'expo-image'
import { useNavigation } from '@react-navigation/native'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { SeccionDePartes, usarParte } from '../navegacion'
import { LETRA, M, usarAcento, usarTema } from '../base/tema'
import { usarYo } from '../base/sesion'
import { supabase } from '../base/supabase'
import { lanzar } from '../base/datos'
import { avisar } from '../base/avisar'
import { Deslizable } from '../piezas/Deslizable'
import { Texto } from '../piezas/Texto'
import { Toque, vibrar } from '../piezas/Toque'
import { Flotante } from '../piezas/Flotante'
import { Icono } from '../piezas/Icono'
import { Hoja } from '../piezas/Hoja'
import { Carta } from '../piezas/Carta'
import { PestanasArriba } from '../piezas/PestanasArriba'
import { CartasDeMazo } from '../piezas/ListaVisual'
import { Pokemon, Sprites } from '../piezas/Pokemon'
import { Avatar, Boton, Fallo, Ficha, Fila, Siluetas, Tramo, Vacio, nombreDe } from '../piezas/base'
import { SinCuenta } from './Coleccion'
import { cartasPorIds } from '../../../js/mi-coleccion/datos.js'
import { cuenta, fechaCorta, porGrupo, rachas } from '../../../js/estadisticas-partidas.js'
import { dexesDeNombre } from '../../../js/torneos/arquetipos.js'

export const PARTES = [
  { id: 'torneos', texto: 'Torneos', icono: 'trophy', Pantalla: Torneos },
  { id: 'meta', texto: 'Meta', icono: 'barChart', Pantalla: Meta },
  { id: 'mazos', texto: 'Mazos', icono: 'layers', Pantalla: Mazos },
  { id: 'partidas', texto: 'Partidas', icono: 'cruce', Pantalla: Partidas },
]
export default function Jugar({ route }) { return <SeccionDePartes nombre="Jugar" partes={PARTES} irA={route.params?.parte} /> }
const FORMATO = { standard: 'Estándar', expanded: 'Expandido', glc: 'GLC', league: 'Liga', casual: 'Casual', limited: 'Sellado' }
const COLT = 'id, slug, name, start_at, status, max_players, format, image_url, banner_url, is_official, is_private, champion_id, modalidad, admin_id, podium, is_official'
export const usarTorneos = () => useQuery({ queryKey: ['torneos', 2], queryFn: async () => { const T = lanzar(await supabase.from('tournaments').select(COLT).neq('status', 'draft').eq('is_private', false).order('start_at', { ascending: false }).limit(80)); const ids = [...new Set(T.flatMap((x) => [x.champion_id, ...(x.podium || [])]).filter(Boolean))]; const [P, I] = await Promise.all([ids.length ? supabase.from('user_profiles').select('id, username, display_name, avatar_url').in('id', ids).then((r) => r.data || []) : [], supabase.from('tournament_registrations').select('tournament_id').in('tournament_id', T.map((x) => x.id)).limit(5000).then((r) => r.data || [])]); return T.map((x) => ({ ...x, name: x.name.replace(/\p{Extended_Pictographic}|️/gu, '').trim(), podio: (x.podium || [x.champion_id]).map((u) => P.find((p) => p.id === u)).filter(Boolean), jugadores: I.filter((y) => y.tournament_id === x.id).length })) } })
const NOMBRE_ESTADO = { registration_open: 'Inscripción abierta', in_progress: 'Se está jugando', finished: 'Terminado', cancelled: 'Cancelado' }
const Dato = ({ icono, texto, color = '#fff' }) => <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Icono nombre={icono} tamano={16} color={color} /><Texto tipo="chico" color={color}>{texto}</Texto></View>
// El fondo de un torneo: su cartel si tiene; si no, un Pokémon grande sobre su color.
const DEL_FORMATO = { standard: [6, '#7a3b1d'], expanded: [150, '#5a3f8a'], glc: [133, '#8a6a2c'], league: [25, '#8a7016'], casual: [143, '#2c6a62'], limited: [132, '#6a3c74'] }
export function FondoDeTorneo({ x, alto }) {
  const [dex, color] = DEL_FORMATO[x.format] || DEL_FORMATO.standard
  return x.banner_url ? <><Image source={x.banner_url} blurRadius={26} style={{ position: 'absolute', left: -40, right: -40, top: -40, bottom: -40, opacity: 0.8 }} contentFit="cover" /><Image source={x.banner_url} style={{ position: 'absolute', left: 10, right: 10, top: 8, bottom: 8 }} contentFit="contain" cachePolicy="memory-disk" /></> : <><LinearGradient colors={[color, '#101a24']} start={{ x: 1, y: 0 }} end={{ x: 0, y: 1 }} style={{ position: 'absolute', inset: 0 }} /><Pokemon dex={dex} tamano={alto * 1.05} estilo={{ position: 'absolute', right: -14, top: 0, opacity: 0.9 }} /></>
}
const TarjetaDeTorneo = memo(function TarjetaDeTorneo({ x }) {
  const nav = useNavigation(); const t = usarTema(); const a = usarAcento(); const { width } = useWindowDimensions()
  const d = new Date(x.start_at), vivo = x.status === 'in_progress', fin = x.status === 'finished'
  const alto = x.banner_url ? Math.round((width - 2 * M) / 2.6) : 128
  return <Toque hunde={0.985} onPress={() => nav.navigate('Torneo', { slug: x.slug, previa: x })} estilo={{ marginHorizontal: M, marginBottom: 14, borderRadius: 26, overflow: 'hidden', backgroundColor: t.caja, borderWidth: vivo ? 2 : 0, borderColor: a.color }}>
    <View style={{ height: alto, overflow: 'hidden' }}><FondoDeTorneo x={x} alto={alto} />{vivo && <View style={{ position: 'absolute', left: 12, top: 12, flexDirection: 'row', alignItems: 'center', gap: 7, height: 30, paddingHorizontal: 12, borderRadius: 15, backgroundColor: '#e5484d' }}><View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#fff' }} /><Texto tipo="nota" color="#fff" estilo={{ fontFamily: 'Inter_700Bold' }}>En juego</Texto></View>}</View>
    <View style={{ flexDirection: 'row', gap: 14, padding: 14, alignItems: 'center' }}>
      <View style={{ width: 54, height: 60, borderRadius: 16, marginTop: -34, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff', boxShadow: '0 5px 14px rgba(0,0,0,.35)' }}><Texto tipo="nota" color="#6d3fe0" estilo={{ fontFamily: 'Inter_700Bold' }}>{d.toLocaleDateString('es-ES', { month: 'short' }).toUpperCase()}</Texto><Texto tipo="titulo" color="#0d1b2a">{d.getDate()}</Texto></View>
      <View style={{ flex: 1, gap: 5 }}><Texto tipo="titulo" numberOfLines={2}>{x.name}</Texto><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, rowGap: 4 }}><Dato icono={x.modalidad === 'presencial' ? 'mapPin' : 'globe'} texto={x.modalidad === 'presencial' ? 'En persona' : 'Online'} color={t.medio} /><Dato icono="layers" texto={FORMATO[x.format] || 'Libre'} color={t.medio} />{(x.jugadores || x.max_players) > 0 && <Dato icono="users" texto={x.jugadores ? `${x.jugadores}` : `${x.max_players}`} color={t.medio} />}</View></View>
    </View>
    {fin && x.podio?.length > 0 && <View style={{ flexDirection: 'row', borderTopWidth: 1, borderColor: t.raya }}>{x.podio.slice(0, 3).map((p, i) => <View key={p.id} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingVertical: 11, paddingHorizontal: 6 }}><View><Avatar perfil={p} tamano={32} aro={['#e4b44a', '#c3ced6', '#c98a55'][i]} />{i === 0 && <View style={{ position: 'absolute', top: -11, left: 8 }}><Icono nombre="crown" tamano={16} color="#e4b44a" /></View>}</View><Texto tipo="nota" numberOfLines={1} estilo={{ flexShrink: 1 }}>{nombreDe(p)}</Texto></View>)}</View>}
  </Toque>
})
function Torneos() {
  const p = usarParte('torneos'); const nav = useNavigation(); const t = usarTema(); const a = usarAcento(); const { width } = useWindowDimensions()
  const q = usarTorneos()
  const [ver, setVer] = useState(null); const [donde, setDonde] = useState(''); const [formato, setFormato] = useState('')
  const T = (q.data || []).filter((x) => (!donde || x.modalidad === donde) && (!formato || x.format === formato))
  const G = { vienen: T.filter((x) => !['finished', 'cancelled', 'in_progress'].includes(x.status) && new Date(x.start_at) > Date.now() - 36 * 36e5).reverse(), juego: T.filter((x) => x.status === 'in_progress'), fin: T.filter((x) => x.status === 'finished') }
  const puesta = ver || (G.juego.length ? 'juego' : G.vienen.length ? 'vienen' : 'fin')
  if (q.isPending) return <Siluetas n={4} alto={190} />
  if (q.isError && !q.data) return <Fallo reintentar={q.refetch} />
  return <View style={{ flex: 1 }}><FlashList {...p} key={puesta} data={G[puesta]} keyExtractor={(x) => x.id} contentContainerStyle={{ paddingBottom: p.abajo }} refreshControl={<Tirar onRefresh={q.refetch} />}
    ListHeaderComponent={<View style={{ paddingTop: 6 }}><View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: M }}>{[['vienen', 'Próximos', 'calendar'], ['juego', 'En juego', 'zap'], ['fin', 'Terminados', 'trophy']].map(([k, x, i]) => { const si = puesta === k; return <Toque key={k} vibra="toque" onPress={() => setVer(k)} accessibilityState={{ selected: si }} estilo={{ width: anchoDe(width, 3), height: 84, borderRadius: 22, padding: 12, justifyContent: 'space-between', backgroundColor: si ? a.color : t.caja }}><View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><Icono nombre={i} tamano={21} color={si ? a.tinta : 'medio'} /><Texto tipo="titulo" color={si ? a.tinta : 'texto'}>{G[k].length}</Texto></View><Texto tipo="chico" color={si ? a.tinta : 'medio'} estilo={{ fontFamily: 'Inter_600SemiBold' }}>{x}</Texto></Toque> })}</View>
      <FilaDeFiltros>{[['online', 'Online', 'globe'], ['presencial', 'En persona', 'mapPin']].map(([k, x, i]) => <Ficha key={k} texto={x} icono={i} puesta={donde === k} onPress={() => setDonde(donde === k ? '' : k)} />)}<Desplegable titulo="Formato" opciones={[{ id: '', texto: 'Cualquier formato', corto: 'Formato', icono: 'layers' }, ...Object.entries(FORMATO).map(([id, texto]) => ({ id, texto, icono: 'layers' }))]} elegida={formato} alElegir={setFormato} /></FilaDeFiltros></View>}
    ListEmptyComponent={<View style={{ marginHorizontal: M, borderRadius: 26, padding: 20, paddingRight: 130, minHeight: 150, justifyContent: 'center', gap: 6, overflow: 'hidden', backgroundColor: t.caja }}><Pokemon dex={puesta === 'juego' ? 25 : 143} tamano={150} estilo={{ position: 'absolute', right: -14, bottom: -14 }} /><Texto tipo="titulo">{puesta === 'juego' ? 'Nadie juega ahora' : puesta === 'vienen' ? 'Ninguno a la vista' : 'Ninguno así'}</Texto><Texto color="medio">{puesta === 'vienen' ? 'Monta el tuyo en tres pasos.' : 'Cuando haya uno, saldrá aquí.'}</Texto></View>}
    renderItem={({ item: x }) => <TarjetaDeTorneo x={x} />} />
    <Flotante nombre="Montar un torneo" onPress={() => nav.navigate('CrearTorneo')} /></View>
}
const FUENTES = [{ id: '', texto: 'Todos los torneos', corto: 'Todos', icono: 'layoutGrid' }, { id: 'oficial', texto: 'Oficiales', icono: 'shield' }, { id: 'online', texto: 'Online', icono: 'globe' }, { id: 'pokedoc', texto: 'PokeDoc', icono: 'trophy' }]
const DIAS = [7, 14, 30, 90].map((d) => ({ id: d, texto: `${d} días`, icono: 'calendar' }))
function Meta() {
  const p = usarParte('meta'); const nav = useNavigation(); const t = usarTema(); const a = usarAcento(); const { width } = useWindowDimensions(); const w3 = anchoDe(width, 3)
  const [dias, setDias] = useState(14); const [fuente, setFuente] = useState(''); const [ver, setVer] = useState('mazos')
  const [x, setX] = useState(null)
  const q = useQuery({ queryKey: ['meta', dias, fuente], staleTime: 36e5, queryFn: async () => { const f = { p_dias: dias, ...(fuente ? { p_fuente: fuente } : {}) }; const [r, n] = await Promise.all([supabase.rpc('meta_resumen', f), supabase.rpc('meta_totales', f)]); return { L: lanzar(r).filter((m) => m.arquetipo !== 'other'), n: n.data?.[0] } } })
  const L = (q.data?.L || []).slice(0, 40)
  const max = Number(L[0]?.cuota) || 1
  const pct = (n) => `${Number(n).toLocaleString('es-ES', { maximumFractionDigits: 1 })} %`
  const cabeza = <View><FilaDeFiltros><Desplegable titulo="Qué torneos" opciones={FUENTES} elegida={fuente} alElegir={setFuente} /><Desplegable titulo="Cuántos días" neutra opciones={DIAS} elegida={dias} alElegir={setDias} /></FilaDeFiltros>
    {ver === 'mazos' && L.length > 2 && <><View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: M, paddingTop: 4 }}>{L.slice(0, 3).map((m, i) => <Toque key={m.arquetipo} onPress={() => nav.navigate('MazoMeta', { m, dias, fuente })} estilo={{ width: w3, height: 164, borderRadius: 24, alignItems: 'center', overflow: 'hidden', paddingBottom: 12, justifyContent: 'flex-end', backgroundColor: t.caja }}><LinearGradient colors={[`${['#e4b44a', '#a9b8c4', '#b87a4a'][i]}66`, `${t.caja}00`]} style={{ position: 'absolute', inset: 0 }} /><View style={{ position: 'absolute', left: 10, top: 8 }}><Texto tipo="titulo" color={['#e4b44a', '#c3ced6', '#d79a66'][i]}>{i + 1}</Texto></View><View style={{ flexDirection: 'row', height: 72, alignItems: 'center' }}><Sprites iconos={m.iconos} tamano={68} /></View><Texto tipo="chico" numberOfLines={1} estilo={{ fontFamily: 'Inter_600SemiBold', paddingHorizontal: 8 }}>{m.nombre}</Texto><Texto tipo="titulo" color={a.color}>{pct(m.cuota)}</Texto></Toque>)}</View>
      {q.data?.n && <Cifras estilo={{ marginTop: 12, marginBottom: 6 }} datos={[[q.data.n.torneos, 'torneos', 'trophy'], [q.data.n.jugadores, 'jugadores', 'users'], [q.data.n.oficiales, 'oficiales', 'shield']]} />}</>}</View>
  return <View style={{ flex: 1 }}><PestanasArriba opciones={[{ id: 'mazos', texto: 'Por mazo', icono: 'layers' }, { id: 'torneos', texto: 'Por torneo', icono: 'trophy' }]} elegida={ver} alElegir={setVer} />
    {ver === 'torneos' ? <MetaPorTorneo p={p} dias={dias} fuente={fuente} cabeza={cabeza} /> : <FlashList {...p} data={L.slice(3)} keyExtractor={(m) => m.arquetipo} contentContainerStyle={{ paddingBottom: p.abajo }} refreshControl={<Tirar onRefresh={q.refetch} />} ListHeaderComponent={cabeza}
      ListEmptyComponent={q.isError ? <Fallo reintentar={q.refetch} /> : q.isPending ? <Siluetas n={7} /> : L.length ? null : <Vacio icono="barChart" titulo="Sin torneos en estos días" texto="Prueba con más días." />}
      renderItem={({ item: m, index: i }) => { const sube = Number(m.cuota) - Number(m.cuota_anterior || m.cuota); return <Toque hunde={0.985} onPress={() => nav.navigate('MazoMeta', { m, dias, fuente })} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: M, paddingVertical: 10, borderBottomWidth: 1, borderColor: t.raya }}><Texto tipo="fuerte" color="medio" estilo={{ width: 24 }}>{i + 4}</Texto><View style={{ width: 74, flexDirection: 'row', justifyContent: 'center' }}><Sprites iconos={m.iconos} tamano={46} /></View><View style={{ flex: 1, gap: 7 }}><Texto tipo="fuerte" numberOfLines={1}>{m.nombre}</Texto><View style={{ height: 7, borderRadius: 4, backgroundColor: t.cajaAlta }}><View style={{ width: `${Math.max(3, (Number(m.cuota) / max) * 100)}%`, height: 7, borderRadius: 4, backgroundColor: a.color }} /></View></View><View style={{ alignItems: 'flex-end', width: 62 }}><Texto tipo="fuerte">{pct(m.cuota)}</Texto>{Math.abs(sube) >= 0.1 && <Texto tipo="nota" color={sube > 0 ? 'bien' : 'mal'}>{sube > 0 ? '▲' : '▼'} {Math.abs(sube).toLocaleString('es-ES', { maximumFractionDigits: 1 })}</Texto>}</View></Toque> }} />}
    <Hoja abierta={Boolean(x)} alCerrar={() => setX(null)} titulo={x?.nombre || ' '}>{x && <Mazo m={x} dias={dias} />}</Hoja></View>
}
function MetaPorTorneo({ p, dias, fuente, cabeza }) {
  const t = usarTema()
  const q = useQuery({ queryKey: ['meta-torneos', dias, fuente], staleTime: 36e5, queryFn: async () => { let c = supabase.from('meta_torneos').select('id,nombre,fecha,jugadores,fuente,tipo').gte('fecha', new Date(Date.now() - dias * 864e5).toISOString()); if (fuente) c = c.eq('fuente', fuente); const T = lanzar(await c.order('jugadores', { ascending: false }).limit(40)); const [R, A] = await Promise.all([supabase.from('meta_resultados').select('torneo_id,puesto,arquetipo,jugador,nombre_jugador').in('torneo_id', T.map((x) => x.id)).lte('puesto', 3).order('puesto'), supabase.from('meta_arquetipos').select('*')]); const N = new Map((A.data || []).map((x) => [x.id || x.arquetipo || x.clave, x])); return T.map((x) => ({ ...x, tres: (R.data || []).filter((y) => y.torneo_id === x.id).slice(0, 3).map((y) => ({ ...y, mazo: N.get(y.arquetipo) })) })) } })
  return <FlashList {...p} data={q.data || []} keyExtractor={(x) => x.id} contentContainerStyle={{ paddingBottom: p.abajo }} ListHeaderComponent={cabeza} ListEmptyComponent={q.isPending ? <Siluetas n={5} alto={130} /> : q.isError ? <Fallo reintentar={q.refetch} /> : <Vacio icono="trophy" titulo="Sin torneos en estos días" />} renderItem={({ item: x }) => <Toque hunde={0.985} estilo={{ marginHorizontal: M, marginBottom: 12, padding: 14, borderRadius: 24, gap: 12, backgroundColor: t.caja }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><View style={{ width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: x.fuente === 'oficial' ? '#e4b44a33' : t.cajaAlta }}><Icono nombre={{ oficial: 'shield', online: 'globe', pokedoc: 'trophy' }[x.fuente]} tamano={22} color={x.fuente === 'oficial' ? '#e4b44a' : 'medio'} /></View><View style={{ flex: 1 }}><Texto tipo="fuerte" numberOfLines={1}>{x.nombre.replace(/\p{Extended_Pictographic}|️/gu, '').trim()}</Texto><Texto tipo="chico" color="medio">{new Date(x.fecha).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })} · {num(x.jugadores)} jugadores</Texto></View></View>
    {x.tres.length > 0 && <View style={{ flexDirection: 'row', gap: 8 }}>{x.tres.map((y, i) => <View key={i} style={{ flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 16, backgroundColor: t.cajaAlta }}><View style={{ position: 'absolute', left: 8, top: 5 }}><Texto tipo="nota" color={['#e4b44a', '#c3ced6', '#d79a66'][i]} estilo={{ fontFamily: 'Inter_700Bold' }}>{y.puesto}.º</Texto></View><View style={{ flexDirection: 'row', height: 46, alignItems: 'center' }}><Sprites iconos={y.mazo?.iconos || [y.arquetipo]} tamano={44} /></View><Texto tipo="nota" numberOfLines={1} estilo={{ paddingHorizontal: 5 }}>{y.nombre_jugador || y.jugador}</Texto></View>)}</View>}
  </Toque>} />
}
function Mazo({ m, dias }) {
  const t = usarTema()
  const q = useQuery({ queryKey: ['meta-lista', m.arquetipo, dias], staleTime: 36e5, queryFn: async () => lanzar(await supabase.rpc('meta_lista_media', { p_arquetipo: m.arquetipo, p_dias: dias })) || [] })
  const S = { pokemon: 'Pokémon', trainer: 'Entrenadores', energy: 'Energías' }
  return <View style={{ paddingHorizontal: M, gap: 14 }}><View style={{ alignItems: 'center', flexDirection: 'row', justifyContent: 'center' }}><Sprites iconos={m.iconos} tamano={92} /></View><View style={{ flexDirection: 'row', borderRadius: 20, backgroundColor: t.caja }}>{[[`${Number(m.porcentaje_victorias).toLocaleString('es-ES')} %`, 'victorias'], [m.mazos, 'mazos'], [m.top8, 'en top 8']].map(([n, x]) => <View key={x} style={{ flex: 1, alignItems: 'center', paddingVertical: 14 }}><Texto tipo="titulo">{n}</Texto><Texto tipo="nota" color="medio">{x}</Texto></View>)}</View>
    {q.isPending ? <Siluetas n={4} alto={30} /> : Object.entries((q.data || []).reduce((o, c) => { (o[c.seccion] ||= []).push(c); return o }, {})).map(([s, L]) => <View key={s} style={{ gap: 9 }}><Texto tipo="titulo">{S[String(s).toLowerCase()] || s}</Texto>{L.slice(0, 18).map((c, i) => <View key={i} style={{ flexDirection: 'row', gap: 12 }}><Texto tipo="fuerte" color="medio" estilo={{ width: 34 }}>{Number(c.copias ?? c.media ?? c.cantidad ?? 0).toLocaleString('es-ES', { maximumFractionDigits: 1 })}</Texto><Texto estilo={{ flex: 1 }} numberOfLines={1}>{c.nombre}</Texto></View>)}</View>)}</View>
}
export const usarMazos = () => { const yo = usarYo(); return useQuery({ queryKey: ['mazos', yo], enabled: Boolean(yo), queryFn: async () => { const [m, r] = await Promise.all([supabase.from('user_decks').select('id, name, format, cards, cover_card, is_public, updated_at').eq('user_id', yo).order('updated_at', { ascending: false }), supabase.from('match_log').select('user_deck_id, resultado').eq('user_id', yo).not('user_deck_id', 'is', null)]); const R = r.data || []; const L = lanzar(m).map((x) => ({ ...x, g: R.filter((y) => y.user_deck_id === x.id && y.resultado === 'win').length, n: R.filter((y) => y.user_deck_id === x.id).length })); const ids = [...new Set(L.flatMap((x) => [x.cover_card, ...(x.cards || []).slice(0, 4).map((c) => c.id || c.card_id)]).filter(Boolean))]; const C = ids.length ? await cartasPorIds(ids) : new Map(); return L.map((x) => ({ ...x, portada: C.get?.(x.cover_card) || (x.cards || []).map((c) => C.get?.(c.id || c.card_id)).find(Boolean) })) } }) }
const cuantas = (m) => (m.cards || []).reduce((a, c) => a + (Number(c.n ?? c.count ?? c.cantidad ?? c.qty) || 1), 0)
function Mazos() {
  const p = usarParte('mazos'); const nav = useNavigation(); const { width } = useWindowDimensions(); const w = anchoDe(width, 2, 12); const t = usarTema(); const yo = usarYo(); const q = usarMazos()
  if (!yo) return <SinCuenta icono="layers" titulo="Tus mazos" texto="Entra y los tendrás aquí, con lo que ganas con cada uno." />
  if (q.isPending) return <Siluetas n={5} alto={96} />
  if (q.isError) return <Fallo reintentar={q.refetch} />
  return <><FlashList {...p} data={[...(q.data || []), { id: 'nuevo', nuevo: true }]} numColumns={2} keyExtractor={(m) => m.id} contentContainerStyle={{ paddingBottom: p.abajo, paddingTop: 8, paddingLeft: M, paddingRight: M - 12 }} refreshControl={<Tirar onRefresh={q.refetch} />}
    renderItem={({ item: m }) => m.nuevo ? <Toque onPress={() => nav.navigate('Mazo', {})} accessibilityLabel="Nuevo mazo" estilo={{ width: w, height: 236, marginRight: 12, marginBottom: 14, borderRadius: 24, borderWidth: 2, borderStyle: 'dashed', borderColor: t.raya, alignItems: 'center', justifyContent: 'center', gap: 8 }}><Icono nombre="plus" tamano={34} color="medio" /><Texto tipo="fuerte" color="medio">Nuevo mazo</Texto></Toque> : <CajaDeMazo m={m} w={w} abrir={() => nav.navigate('Mazo', { id: m.id })} />} /></>
}
// Un mazo es una caja: el dibujo de su carta de portada, sus Pokémon y lo que gana.
function CajaDeMazo({ m, w, abrir }) {
  const t = usarTema(); const n = cuantas(m); const pct = m.n ? Math.round((m.g / m.n) * 100) : null; const d = useMemo(() => dexesDeNombre(m.name) || [], [m.name]); const R = 20, V = 2 * Math.PI * R
  return <Toque onPress={abrir} accessibilityLabel={m.name} estilo={{ width: w, height: 236, marginRight: 12, marginBottom: 14, borderRadius: 24, overflow: 'hidden', backgroundColor: t.caja }}>
    <View style={{ height: 146, overflow: 'hidden' }}><Carta carta={m.portada || { name: m.name }} calidad="high" ancho={w * 1.16} radio={0} estilo={{ position: 'absolute', left: -w * 0.08, top: -w * 0.17 }} /><LinearGradient colors={['rgba(0,0,0,0)', t.caja]} locations={[0.5, 1]} style={{ position: 'absolute', inset: 0 }} /></View>
    {pct != null && <View style={{ position: 'absolute', right: 10, top: 10, width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(8,16,24,.86)' }}><Svg width={48} height={48} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}><Circle cx={24} cy={24} r={R} stroke="#33475a" strokeWidth={4} fill="none" /><Circle cx={24} cy={24} r={R} stroke={pct >= 50 ? '#34d399' : '#f87171'} strokeWidth={4} fill="none" strokeDasharray={`${(V * pct) / 100} ${V}`} strokeLinecap="round" /></Svg><Texto tipo="nota" color="#fff" estilo={{ fontFamily: 'Inter_700Bold' }}>{pct}</Texto></View>}
    <View style={{ flexDirection: 'row', marginTop: -34, marginLeft: 6, height: 50 }}><Sprites dexes={d} tamano={52} /></View>
    <View style={{ paddingHorizontal: 13, gap: 3, marginTop: 4 }}><Texto tipo="titulo" numberOfLines={1}>{m.name}</Texto><View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Texto tipo="nota" color="medio">{FORMATO[m.format] || 'Libre'}</Texto><Texto tipo="nota" color={n === 60 ? 'bien' : 'ambar'} estilo={{ fontFamily: 'Inter_700Bold' }}>{n}/60</Texto></View></View>
  </Toque>
}
// ── Partidas ──
const RES = { win: ['V', '#22a06b', 'Victoria'], loss: ['D', '#d64550', 'Derrota'], draw: ['E', '#8394a0', 'Empate'] }
const Dibujo = ({ nombre, tamano = 44 }) => { const d = useMemo(() => dexesDeNombre(nombre) || [], [nombre]); return <View style={{ flexDirection: 'row', width: tamano * 1.35, justifyContent: 'center' }}><Sprites dexes={d} tamano={tamano} /></View> }
const PERIODOS = [{ id: 0, texto: 'Todo el tiempo', corto: 'Siempre', icono: 'calendar' }, ...[7, 30, 90, 365].map((d) => ({ id: d, texto: d === 365 ? 'Este año' : `${d} días`, icono: 'calendar' }))]
function Partidas() {
  const p = usarParte('partidas'); const nav = useNavigation(); const t = usarTema(); const a = usarAcento(); const yo = usarYo()
  const [ver, setVer] = useState('resumen'); const [nueva, setNueva] = useState(false); const [una, setUna] = useState(null); const [dias, setDias] = useState(0); const [mazo, setMazo] = useState(''); const [de, setDe] = useState('')
  const q = useQuery({ queryKey: ['partidas', yo], enabled: Boolean(yo), queryFn: async () => lanzar(await supabase.from('match_log').select('*').eq('user_id', yo).order('jugada_el', { ascending: false }).order('created_at', { ascending: false }).limit(1000)) })
  const T = q.data || []
  const L = useMemo(() => { const corte = dias ? new Date(Date.now() - dias * 864e5).toISOString().slice(0, 10) : ''; return T.filter((x) => (!corte || String(x.jugada_el) >= corte) && (!mazo || x.mi_mazo_nombre === mazo) && (!de || (de === 'torneo') === Boolean(x.torneo_id || x.torneo || x.tournament_id))) }, [q.data, dias, mazo, de])
  const agrupa = (k) => Object.values(L.reduce((o, x) => { const y = (o[x[k]] ||= { id: x[k], nombre: x[k], g: 0, n: 0 }); y.n++; if (x.resultado === 'win') y.g++; return o }, {})).sort((x, y) => y.n - x.n)
  const mios = useMemo(() => [...new Set(T.map((x) => x.mi_mazo_nombre))], [q.data])
  if (!yo) return <SinCuenta icono="cruce" titulo="Tus partidas" texto="Apúntalas y verás contra qué ganas y contra qué no." />
  const grupos = ver === 'mazos' ? agrupa('mi_mazo_nombre') : ver === 'rivales' ? agrupa('rival_mazo_nombre') : []
  return <View style={{ flex: 1 }}><PestanasArriba opciones={[{ id: 'resumen', texto: 'Resumen', icono: 'barChart' }, { id: 'todas', texto: 'Partidas', icono: 'clock' }, { id: 'mazos', texto: 'Con qué', icono: 'layers' }, { id: 'rivales', texto: 'Contra qué', icono: 'cruce' }]} elegida={ver} alElegir={setVer} />
    <FlashList key={ver} {...p} data={ver === 'todas' ? L : grupos} keyExtractor={(x) => x.id} contentContainerStyle={{ paddingBottom: p.abajo + 30 }} refreshControl={<Tirar onRefresh={q.refetch} />}
      ListHeaderComponent={<><FilaDeFiltros><Desplegable titulo="Cuándo" opciones={PERIODOS} elegida={dias} alElegir={setDias} /><Desplegable titulo="Con qué mazo" opciones={[{ id: '', texto: 'Todos tus mazos', corto: 'Mazo', icono: 'layers' }, ...mios.map((x) => ({ id: x, texto: x, icono: 'layers' }))]} elegida={mazo} alElegir={setMazo} /><Desplegable titulo="Dónde" opciones={[{ id: '', texto: 'Todas', icono: 'gamepad' }, { id: 'torneo', texto: 'De torneo', icono: 'trophy' }, { id: 'suelta', texto: 'Sueltas', icono: 'cruce' }]} elegida={de} alElegir={setDe} /></FilaDeFiltros>{ver === 'resumen' && <Entrada icono="dado" titulo="El tablero" debajo="Daño, premios, moneda y reloj" onPress={() => nav.navigate('Tablero')} estilo={{ marginBottom: 14 }} />}{ver === 'resumen' && L.length > 0 && <Resumen L={L} agrupa={agrupa} />}</>}
      ListEmptyComponent={q.isPending ? <Siluetas n={7} /> : q.isError ? <Fallo reintentar={q.refetch} /> : L.length ? null : <Vacio icono="cruce" titulo="Aún no hay partidas" texto="Toca el botón y apunta la primera: son tres toques." />}
      renderItem={({ item: x }) => ver === 'todas' ? <Toque hunde={0.985} onPress={() => setUna(x)} accessibilityLabel={`${RES[x.resultado][2]} contra ${x.rival_mazo_nombre}`} estilo={{ flexDirection: 'row', alignItems: 'center', marginHorizontal: M, marginBottom: 10, borderRadius: 20, overflow: 'hidden', backgroundColor: t.caja }}><View style={{ width: 7, alignSelf: 'stretch', backgroundColor: RES[x.resultado][1] }} /><View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', padding: 10, gap: 4 }}><Dibujo nombre={x.mi_mazo_nombre} tamano={44} /><View style={{ flex: 1, alignItems: 'center', gap: 1 }}><Texto tipo="fuerte" color={RES[x.resultado][1]}>{RES[x.resultado][2]}</Texto><Texto tipo="nota" color="medio" numberOfLines={1}>{fechaCorta(x.jugada_el)}</Texto></View><Dibujo nombre={x.rival_mazo_nombre} tamano={44} /></View></Toque>
        : <View style={{ marginHorizontal: M, marginBottom: 10, padding: 12, borderRadius: 20, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: t.caja }}><Dibujo nombre={x.nombre} tamano={48} /><View style={{ flex: 1, gap: 7 }}><Texto tipo="fuerte" numberOfLines={1}>{x.nombre}</Texto><View style={{ height: 8, borderRadius: 4, backgroundColor: '#d64550' }}><View style={{ width: `${(x.g / x.n) * 100}%`, height: 8, borderRadius: 4, backgroundColor: '#22a06b' }} /></View><Texto tipo="nota" color="medio">{x.n} {x.n === 1 ? 'partida' : 'partidas'}</Texto></View><Texto tipo="titulo" color={x.g / x.n >= 0.5 ? 'bien' : 'mal'}>{Math.round((x.g / x.n) * 100)} %</Texto></View>} />
    <Flotante nombre="Apuntar una partida" onPress={() => setNueva(true)} />
    <UnaPartida x={una} cerrar={() => setUna(null)} releer={q.refetch} />
    <Apuntar abierta={nueva} cerrar={() => setNueva(false)} previas={T} /></View>
}
// Una partida apuntada: cambiar cómo quedó, ponerle una nota o borrarla.
function UnaPartida({ x, cerrar, releer }) {
  const t = usarTema(); const qc = useQueryClient(); const [u, setU] = useState(x); const [nota, setNota] = useState('')
  useEffect(() => { if (x) { setU(x); setNota(x.notas || '') } }, [x])
  if (!u) return null
  const fin = async (cambios) => { cerrar(); const { error } = await (cambios ? supabase.from('match_log').update(cambios).eq('id', u.id) : supabase.from('match_log').delete().eq('id', u.id)); if (error) avisar('No se ha podido guardar', 'error'); else vibrar('bien'); releer(); qc.invalidateQueries({ queryKey: ['mazos'] }) }
  return <Hoja abierta={Boolean(x)} alCerrar={() => { if (nota !== (u.notas || '')) fin({ notas: nota.trim() || null }); else cerrar() }} titulo={`Contra ${u.rival_mazo_nombre}`} pie={<Boton suave texto="Borrar la partida" icono="trash" onPress={() => fin(null)} />}><View style={{ paddingHorizontal: M, gap: 16 }}><View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 20 }}><Dibujo nombre={u.mi_mazo_nombre} tamano={70} /><Texto tipo="titulo" color="medio">vs</Texto><Dibujo nombre={u.rival_mazo_nombre} tamano={70} /></View><Texto color="medio" centro>{new Date(`${u.jugada_el}T12:00`).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })}{u.donde ? ` · ${u.donde}` : ''}</Texto>{u.user_deck_id && <CartasDeMazo id={u.user_deck_id} />}<View style={{ flexDirection: 'row', gap: 10 }}>{['win', 'draw', 'loss'].map((r) => <Boton key={r} texto={RES[r][2]} color={u.resultado === r ? RES[r][1] : t.caja} tinta={u.resultado === r ? '#fff' : t.texto} onPress={() => u.resultado !== r && fin({ resultado: r, juegos: null })} estilo={{ flex: 1, paddingHorizontal: 6 }} />)}</View><TextInput value={nota} onChangeText={setNota} multiline maxLength={500} placeholder="Una nota para la próxima" placeholderTextColor={t.medio} style={{ minHeight: 84, borderRadius: 18, padding: 15, fontSize: 16, textAlignVertical: 'top', fontFamily: LETRA.normal, color: t.texto, backgroundColor: t.caja }} /></View></Hoja>
}
function Resumen({ L, agrupa }) {
  const t = usarTema(); const { width } = useWindowDimensions(); const w = anchoDe(width, 2, 12)
  const n = L.length, g = L.filter((x) => x.resultado === 'win').length, e = L.filter((x) => x.resultado === 'draw').length, d = n - g - e
  const R = 52, V = 2 * Math.PI * R, r = rachas(L.map((x) => ({ resultado: x.resultado, fecha: x.jugada_el, creada: x.created_at })))
  const C = agrupa('rival_mazo_nombre').filter((x) => x.n > 1).sort((x, y) => y.g / y.n - x.g / x.n), mejor = C[0], peor = C.at(-1), mio = agrupa('mi_mazo_nombre')[0]
  const sem = Array.from({ length: 8 }, (_, i) => { const h = Date.now() - (7 - i) * 7 * 864e5, a = new Date(h - 7 * 864e5).toISOString().slice(0, 10), b = new Date(h).toISOString().slice(0, 10); const S = L.filter((x) => String(x.jugada_el) > a && String(x.jugada_el) <= b); return [S.filter((x) => x.resultado === 'win').length, S.length] }), mx = Math.max(1, ...sem.map((x) => x[1]))
  const caja = { borderRadius: 24, padding: 16, backgroundColor: t.caja }
  const contra = (x, titulo, color) => x && <View style={[caja, { width: w, alignItems: 'center', gap: 4 }]}><Texto tipo="chico" color="medio">{titulo}</Texto><Dibujo nombre={x.nombre} tamano={62} /><Texto tipo="chico" numberOfLines={1} estilo={{ fontFamily: 'Inter_600SemiBold' }}>{x.nombre}</Texto><Texto tipo="titulo" color={color}>{Math.round((x.g / x.n) * 100)} %</Texto></View>
  return <View style={{ paddingHorizontal: M, gap: 12 }}>
    <View style={[caja, { flexDirection: 'row', alignItems: 'center', gap: 18 }]}><View style={{ width: 124, height: 124, alignItems: 'center', justifyContent: 'center' }}><Svg width={124} height={124} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}><Circle cx={62} cy={62} r={R} stroke="#d64550" strokeWidth={13} fill="none" /><Circle cx={62} cy={62} r={R} stroke="#8394a0" strokeWidth={13} fill="none" strokeDasharray={`${(V * (g + e)) / n} ${V}`} /><Circle cx={62} cy={62} r={R} stroke="#22a06b" strokeWidth={13} fill="none" strokeDasharray={`${(V * g) / n} ${V}`} /></Svg><Texto tipo="grande">{Math.round((g / n) * 100)}%</Texto><Texto tipo="nota" color="medio">ganas</Texto></View>
      <View style={{ flex: 1, gap: 9 }}>{[[g, 'ganadas', '#22a06b'], [d, 'perdidas', '#d64550'], [e, 'empates', '#8394a0']].map(([x, k, c]) => <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}><View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: c }} /><Texto tipo="titulo" estilo={{ width: 34 }}>{x}</Texto><Texto tipo="chico" color="medio">{k}</Texto></View>)}</View></View>
    <View style={[caja, { gap: 12 }]}><View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Texto tipo="fuerte">Las últimas</Texto>{r.actual?.resultado === 'win' && r.actual.n > 1 && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Icono nombre="flame" tamano={17} color="ambar" /><Texto tipo="chico" color="ambar">{r.actual.n} seguidas</Texto></View>}</View><View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>{L.slice(0, 10).reverse().map((x) => <View key={x.id} style={{ width: 27, height: 27, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: RES[x.resultado][1] }}><Texto tipo="nota" color="#fff" estilo={{ fontFamily: 'Inter_700Bold' }}>{RES[x.resultado][0]}</Texto></View>)}</View></View>
    <View style={{ flexDirection: 'row', gap: 12 }}>{contra(mejor, 'Ganas a', 'bien')}{contra(peor, 'Te cuesta', 'mal')}</View>
    <View style={[caja, { gap: 14 }]}><Texto tipo="fuerte">Semana a semana</Texto><View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, height: 92 }}>{sem.map(([x, y], i) => <View key={i} style={{ flex: 1, height: Math.max(5, (y / mx) * 92), borderRadius: 8, overflow: 'hidden', justifyContent: 'flex-end', backgroundColor: y ? '#d64550' : t.cajaAlta }}><View style={{ height: y ? `${(x / y) * 100}%` : 0, backgroundColor: '#22a06b' }} /></View>)}</View></View>
    {mio && <View style={[caja, { flexDirection: 'row', alignItems: 'center', gap: 14 }]}><Dibujo nombre={mio.nombre} tamano={56} /><View style={{ flex: 1 }}><Texto tipo="chico" color="medio">El que más usas</Texto><Texto tipo="titulo" numberOfLines={1}>{mio.nombre}</Texto></View><Texto tipo="titulo" color="bien">{Math.round((mio.g / mio.n) * 100)} %</Texto></View>}
  </View>
}
function Apuntar({ abierta, cerrar, previas }) {
  const yo = usarYo(); const qc = useQueryClient(); const mazos = usarMazos().data || []; const meta = useQuery({ queryKey: ['meta', 14], enabled: abierta, staleTime: 36e5, queryFn: async () => ({ L: lanzar(await supabase.rpc('meta_resumen', { p_dias: 14 })) }) })
  const ult = previas[0]
  const [mio, setMio] = useState(null); const [rival, setRival] = useState(null)
  const mios = useMemo(() => { const m = new Map(); for (const x of previas) if (!m.has(x.mi_mazo)) m.set(x.mi_mazo, { clave: x.mi_mazo, nombre: x.mi_mazo_nombre, deck: x.user_deck_id }); return [...m.values()].slice(0, 6) }, [previas])
  const R = (meta.data?.L || []).filter((m) => m.arquetipo !== 'other').slice(0, 18)
  const mia = mio || mios[0]
  const M0 = mios.length ? mios : R.slice(0, 6).map((m) => ({ clave: m.arquetipo, nombre: m.nombre }))
  const guardar = async (resultado) => { const con = mia || M0[0]; if (!con || !rival) return avisar('Elige contra qué has jugado', 'error'); cerrar(); vibrar('bien'); const { error } = await supabase.from('match_log').insert({ user_id: yo, mi_mazo: con.clave, mi_mazo_nombre: con.nombre, user_deck_id: con.deck || null, rival_mazo: rival.arquetipo, rival_mazo_nombre: rival.nombre, resultado, tipo: 'normal' }); if (error) avisar('No se ha podido apuntar', 'error'); else { avisar(`${RES[resultado][2]} contra ${rival.nombre}`, 'bien'); setRival(null); qc.invalidateQueries({ queryKey: ['partidas'] }); qc.invalidateQueries({ queryKey: ['mazos'] }) } }
  return <Hoja abierta={abierta} alCerrar={cerrar} titulo="Apuntar una partida" pie={<View style={{ flexDirection: 'row', gap: 10 }}>{['win', 'draw', 'loss'].map((r) => <Boton key={r} texto={{ win: 'Gané', draw: 'Empate', loss: 'Perdí' }[r]} color={RES[r][1]} tinta="#fff" desactivado={!rival} onPress={() => guardar(r)} estilo={{ flex: 1, paddingHorizontal: 6 }} />)}</View>}>
    <Texto tipo="fuerte" estilo={{ paddingHorizontal: M, paddingBottom: 10 }}>Con qué has jugado</Texto><Deslizable contentContainerStyle={{ gap: 8, paddingHorizontal: M }}>{M0.map((x) => <Ficha key={x.clave} texto={x.nombre} puesta={(mia || M0[0])?.clave === x.clave} onPress={() => setMio(x)} />)}</Deslizable>
    <Texto tipo="fuerte" estilo={{ paddingHorizontal: M, paddingTop: 22, paddingBottom: 10 }}>Contra qué</Texto><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: M }}>{R.map((m) => <Rival key={m.arquetipo} m={m} puesto={rival?.arquetipo === m.arquetipo} onPress={() => setRival(m)} />)}</View></Hoja>
}
function Rival({ m, puesto, onPress }) { const t = usarTema(); const a = usarAcento('Jugar'); return <Toque vibra="toque" accessibilityLabel={m.nombre} accessibilityState={{ selected: puesto }} onPress={onPress} estilo={{ width: '31.5%', height: 92, borderRadius: 18, alignItems: 'center', justifyContent: 'center', gap: 4, padding: 6, borderWidth: 2.5, borderColor: puesto ? a.color : 'transparent', backgroundColor: t.caja }}><View style={{ flexDirection: 'row' }}><Sprites iconos={m.iconos} tamano={44} /></View><Texto tipo="nota" numberOfLines={1}>{m.nombre}</Texto></Toque> }
