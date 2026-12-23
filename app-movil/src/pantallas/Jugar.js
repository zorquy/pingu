// Jugar: los torneos, el meta, tus mazos y tus partidas.
import { memo, useMemo, useState } from 'react'
import { RefreshControl, ScrollView, View } from 'react-native'
import { FlashList } from '@shopify/flash-list'
import { Image } from 'expo-image'
import { useNavigation } from '@react-navigation/native'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { SeccionDePartes, usarParte } from '../navegacion'
import { M, usarAcento, usarTema } from '../base/tema'
import { usarYo } from '../base/sesion'
import { supabase } from '../base/supabase'
import { lanzar } from '../base/datos'
import { avisar } from '../base/avisar'
import { Texto } from '../piezas/Texto'
import { Toque, vibrar } from '../piezas/Toque'
import { Icono } from '../piezas/Icono'
import { Hoja } from '../piezas/Hoja'
import { Carta } from '../piezas/Carta'
import { PestanasArriba } from '../piezas/PestanasArriba'
import { Pokemon, Sprites } from '../piezas/Pokemon'
import { Boton, Fallo, Ficha, Fila, Siluetas, Tramo, Vacio } from '../piezas/base'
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
const COLT = 'id, slug, name, start_at, status, max_players, format, image_url, banner_url, is_official, is_private, champion_id, modalidad, admin_id'
export const usarTorneos = () => useQuery({ queryKey: ['torneos'], queryFn: async () => { const T = lanzar(await supabase.from('tournaments').select(COLT).neq('status', 'draft').eq('is_private', false).order('start_at', { ascending: false }).limit(80)); const ids = [...new Set(T.map((x) => x.champion_id).filter(Boolean))]; const P = ids.length ? (await supabase.from('user_profiles').select('id, username, display_name').in('id', ids)).data || [] : []; return T.map((x) => ({ ...x, name: x.name.replace(/\p{Extended_Pictographic}|️/gu, '').trim(), campeon: P.find((p) => p.id === x.champion_id) })) } })
const FilaDeTorneo = memo(function FilaDeTorneo({ x }) {
  const nav = useNavigation(); const t = usarTema(); const a = usarAcento()
  const d = new Date(x.start_at), vivo = x.status === 'in_progress'
  return <Fila onPress={() => nav.navigate('Torneo', { slug: x.slug, previa: x })} titulo={x.name} lineas={2} debajo={x.campeon ? `Ganó ${x.campeon.display_name || x.campeon.username}` : x.status === 'cancelled' ? 'Cancelado' : vivo ? 'Se está jugando' : [FORMATO[x.format], x.modalidad === 'presencial' ? 'Presencial' : 'Online', d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })].filter(Boolean).join(' · ')} izquierda={<View style={{ width: 54, height: 58, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: vivo ? a.color : t.caja }}><Texto tipo="titulo" color={vivo ? a.tinta : 'texto'}>{d.getDate()}</Texto><Texto tipo="nota" color={vivo ? a.tinta : 'medio'}>{d.toLocaleDateString('es-ES', { month: 'short' })}</Texto></View>} derecha={x.image_url ? <Image source={x.image_url} style={{ width: 52, height: 52, borderRadius: 14 }} contentFit="contain" cachePolicy="memory-disk" /> : <Icono nombre="chevronRight" tamano={20} color="medio" />} />
})
function Torneos() {
  const p = usarParte('torneos'); const t = usarTema()
  const q = usarTorneos()
  const L = q.data || []
  const vienen = L.filter((x) => !['finished', 'cancelled'].includes(x.status) && new Date(x.start_at) > Date.now() - 36 * 36e5).reverse()
  const pasados = L.filter((x) => x.status === 'finished')
  const filas = [{ id: 'a', titulo: 'Próximos' }, ...(vienen.length ? vienen : [{ id: 'nada', nada: true }]), ...(pasados.length ? [{ id: 'b', titulo: 'Terminados' }, ...pasados] : [])]
  if (q.isPending) return <Siluetas n={7} />
  if (q.isError && !L.length) return <Fallo reintentar={q.refetch} />
  return <FlashList {...p} data={filas} keyExtractor={(x) => x.id} getItemType={(x) => (x.titulo ? 't' : x.nada ? 'n' : 'f')} contentContainerStyle={{ paddingBottom: p.abajo }} refreshControl={<RefreshControl refreshing={false} onRefresh={q.refetch} tintColor={t.medio} />} renderItem={({ item: x }) => x.titulo ? <Tramo titulo={x.titulo} estilo={{ marginTop: 14, marginBottom: 2 }} /> : x.nada ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginHorizontal: M, marginVertical: 10, padding: 18, borderRadius: 22, backgroundColor: t.caja }}><Icono nombre="trophy" tamano={32} color="ambar" /><Texto color="medio" estilo={{ flex: 1 }}>Ninguno a la vista. En cuanto haya uno, saldrá aquí.</Texto></View> : <FilaDeTorneo x={x} />} />
}
function Meta() {
  const p = usarParte('meta'); const t = usarTema(); const a = usarAcento()
  const [dias, setDias] = useState(14)
  const [x, setX] = useState(null)
  const q = useQuery({ queryKey: ['meta', dias], staleTime: 36e5, queryFn: async () => { const [r, n] = await Promise.all([supabase.rpc('meta_resumen', { p_dias: dias }), supabase.rpc('meta_totales', { p_dias: dias })]); return { L: lanzar(r).filter((m) => m.arquetipo !== 'other'), n: n.data?.[0] } } })
  const L = q.data?.L || []
  const max = Number(L[0]?.cuota) || 1
  return <><FlashList {...p} data={L.slice(0, 40)} keyExtractor={(m) => m.arquetipo} contentContainerStyle={{ paddingBottom: p.abajo }} refreshControl={<RefreshControl refreshing={false} onRefresh={q.refetch} tintColor={t.medio} />}
    ListHeaderComponent={<View style={{ gap: 12, paddingHorizontal: M, paddingVertical: 8 }}><View style={{ flexDirection: 'row', gap: 8 }}>{[[7, '7 días'], [14, '14 días'], [30, '30 días']].map(([d, n]) => <Ficha key={d} texto={n} puesta={dias === d} onPress={() => setDias(d)} />)}</View>{q.data?.n && <Texto tipo="chico" color="medio">{q.data.n.torneos} torneos · {q.data.n.jugadores.toLocaleString('es-ES')} jugadores</Texto>}</View>}
    ListEmptyComponent={q.isError ? <Fallo reintentar={q.refetch} /> : <Siluetas n={7} />}
    renderItem={({ item: m, index: i }) => { const sube = Number(m.cuota) - Number(m.cuota_anterior || m.cuota); return <Toque hunde={0.985} onPress={() => setX(m)} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: M, paddingVertical: 10, borderBottomWidth: 1, borderColor: t.raya }}><Texto tipo="fuerte" color="medio" estilo={{ width: 24 }}>{i + 1}</Texto><View style={{ width: 74, flexDirection: 'row', justifyContent: 'center' }}><Sprites iconos={m.iconos} tamano={46} /></View><View style={{ flex: 1, gap: 7 }}><Texto tipo="fuerte" numberOfLines={1}>{m.nombre}</Texto><View style={{ height: 7, borderRadius: 4, backgroundColor: t.cajaAlta }}><View style={{ width: `${Math.max(3, (Number(m.cuota) / max) * 100)}%`, height: 7, borderRadius: 4, backgroundColor: a.color }} /></View></View><View style={{ alignItems: 'flex-end', minWidth: 62 }}><Texto tipo="fuerte">{Number(m.cuota).toLocaleString('es-ES', { maximumFractionDigits: 1 })} %</Texto>{Math.abs(sube) >= 0.1 && <Texto tipo="nota" color={sube > 0 ? 'bien' : 'mal'}>{sube > 0 ? '▲' : '▼'} {Math.abs(sube).toLocaleString('es-ES', { maximumFractionDigits: 1 })}</Texto>}</View></Toque> }} />
    <Hoja abierta={Boolean(x)} alCerrar={() => setX(null)} titulo={x?.nombre || ' '}>{x && <Mazo m={x} dias={dias} />}</Hoja></>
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
  const p = usarParte('mazos'); const t = usarTema(); const yo = usarYo(); const q = usarMazos()
  const [ver, setVer] = useState(null)
  if (!yo) return <SinCuenta icono="layers" titulo="Tus mazos" texto="Entra y los tendrás aquí, con lo que ganas con cada uno." />
  if (q.isPending) return <Siluetas n={5} alto={96} />
  if (q.isError) return <Fallo reintentar={q.refetch} />
  return <><FlashList {...p} data={q.data} keyExtractor={(m) => m.id} contentContainerStyle={{ paddingBottom: p.abajo, paddingTop: 6 }} refreshControl={<RefreshControl refreshing={false} onRefresh={q.refetch} tintColor={t.medio} />} ListEmptyComponent={<Vacio icono="layers" titulo="Aún no tienes mazos" />} renderItem={({ item: m }) => { const n = cuantas(m); return <Toque hunde={0.985} onPress={() => setVer(m)} estilo={{ flexDirection: 'row', gap: 14, alignItems: 'center', marginHorizontal: M, marginBottom: 12, padding: 12, borderRadius: 22, backgroundColor: t.caja }}><Carta carta={m.portada || { name: m.name }} ancho={62} /><View style={{ flex: 1, gap: 4 }}><Texto tipo="titulo" numberOfLines={2}>{m.name}</Texto><Texto tipo="chico" color={n === 60 ? 'medio' : 'ambar'}>{FORMATO[m.format] || m.format} · {n === 60 ? '60 cartas' : `${n} de 60`}</Texto></View>{m.n > 0 && <View style={{ alignItems: 'center' }}><Texto tipo="titulo" color={m.g / m.n >= 0.5 ? 'bien' : 'medio'}>{Math.round((m.g / m.n) * 100)} %</Texto><Texto tipo="nota" color="medio">{m.n} {m.n === 1 ? 'partida' : 'partidas'}</Texto></View>}</Toque> }} />
    <Hoja abierta={Boolean(ver)} alCerrar={() => setVer(null)} titulo={ver?.name || ' '}>{ver && <CartasDeMazo m={ver} cerrar={() => setVer(null)} />}</Hoja></>
}
function CartasDeMazo({ m, cerrar }) {
  const nav = useNavigation()
  const L = (m.cards || []).map((c) => ({ id: c.id || c.card_id, n: Number(c.n ?? c.count ?? c.cantidad ?? c.qty) || 1 }))
  const q = useQuery({ queryKey: ['mazo-cartas', m.id, m.updated_at], queryFn: async () => { const C = await cartasPorIds([...new Set(L.map((x) => x.id))]); return L.map((x) => ({ ...x, carta: C.get?.(x.id) })).filter((x) => x.carta) } })
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: M }}>{(q.data || []).map((x) => <Toque key={x.id} onPress={() => { cerrar(); nav.navigate('Carta', { id: x.carta.id, market: x.carta.market, carta: x.carta }) }}><Carta carta={x.carta} ancho={78} /><View style={{ position: 'absolute', right: -4, bottom: -4, width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#10202c', borderWidth: 2, borderColor: '#fff' }}><Texto tipo="nota" color="#fff" estilo={{ fontFamily: 'Inter_700Bold' }}>{x.n}</Texto></View></Toque>)}</View>
}
// ── Partidas ──
const RES = { win: ['V', '#22a06b', 'Victoria'], loss: ['D', '#d64550', 'Derrota'], draw: ['E', '#8394a0', 'Empate'] }
const Dibujo = ({ nombre, tamano = 44 }) => { const d = useMemo(() => dexesDeNombre(nombre) || [], [nombre]); return <View style={{ flexDirection: 'row', width: tamano * 1.35, justifyContent: 'center' }}><Sprites dexes={d} tamano={tamano} /></View> }
function Partidas() {
  const p = usarParte('partidas'); const t = usarTema(); const a = usarAcento(); const yo = usarYo()
  const [ver, setVer] = useState('todas'); const [nueva, setNueva] = useState(false)
  const q = useQuery({ queryKey: ['partidas', yo], enabled: Boolean(yo), queryFn: async () => lanzar(await supabase.from('match_log').select('*').eq('user_id', yo).order('jugada_el', { ascending: false }).order('created_at', { ascending: false }).limit(1000)) })
  const L = q.data || []
  const c = useMemo(() => ({ g: L.filter((x) => x.resultado === 'win').length, p: L.filter((x) => x.resultado === 'loss').length, e: L.filter((x) => x.resultado === 'draw').length }), [L])
  const grupos = useMemo(() => ver === 'todas' ? [] : Object.values(L.reduce((o, x) => { const k = ver === 'mazos' ? x.mi_mazo_nombre : x.rival_mazo_nombre; const y = (o[k] ||= { id: k, nombre: k, g: 0, n: 0 }); y.n++; if (x.resultado === 'win') y.g++; return o }, {})).sort((x, y) => y.n - x.n), [L, ver])
  const n = L.length
  if (!yo) return <SinCuenta icono="cruce" titulo="Tus partidas" texto="Apúntalas y verás contra qué ganas y contra qué no." />
  return <View style={{ flex: 1 }}><PestanasArriba opciones={[{ id: 'todas', texto: 'Todas', icono: 'clock' }, { id: 'mazos', texto: 'Con qué', icono: 'layers' }, { id: 'rivales', texto: 'Contra qué', icono: 'cruce' }]} elegida={ver} alElegir={setVer} />
    <FlashList key={ver} {...p} data={ver === 'todas' ? L : grupos} keyExtractor={(x) => x.id} contentContainerStyle={{ paddingBottom: p.abajo + 30 }} refreshControl={<RefreshControl refreshing={false} onRefresh={q.refetch} tintColor={t.medio} />}
      ListHeaderComponent={n && ver === 'todas' ? <View style={{ margin: M, padding: 18, borderRadius: 24, backgroundColor: t.caja, gap: 12 }}><View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}><Texto tipo="cifra">{Math.round((c.g / n) * 100)} %</Texto><Texto color="medio">de {n} {n === 1 ? 'partida' : 'partidas'}</Texto></View><View style={{ flexDirection: 'row', gap: 4, height: 12 }}>{[[c.g, '#22a06b'], [c.e, '#8394a0'], [c.p, '#d64550']].filter(([x]) => x).map(([x, k]) => <View key={k} style={{ flex: x, borderRadius: 6, backgroundColor: k }} />)}</View><View style={{ flexDirection: 'row', gap: 16 }}>{[[c.g, 'ganadas', '#22a06b'], [c.e, 'empates', '#8394a0'], [c.p, 'perdidas', '#d64550']].filter(([x]) => x).map(([x, q, k]) => <View key={q} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: k }} /><Texto tipo="chico" color="medio">{x} {q}</Texto></View>)}</View></View> : null}
      ListEmptyComponent={q.isPending ? <Siluetas n={7} /> : q.isError ? <Fallo reintentar={q.refetch} /> : <Vacio icono="cruce" titulo="Aún no hay partidas" texto="Toca el botón y apunta la primera: son tres toques." />}
      renderItem={({ item: x }) => ver === 'todas' ? <Fila izquierda={<View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: RES[x.resultado][1] }}><Texto tipo="fuerte" color="#fff">{RES[x.resultado][0]}</Texto></View><Dibujo nombre={x.rival_mazo_nombre} tamano={40} /></View>} titulo={x.rival_mazo_nombre} debajo={`con ${x.mi_mazo_nombre}`} derecha={<Texto tipo="nota" color="medio">{fechaCorta(x.jugada_el)}</Texto>} /> : <Fila izquierda={<Dibujo nombre={x.nombre} />} titulo={x.nombre} debajo={<View style={{ height: 7, borderRadius: 4, marginTop: 5, backgroundColor: '#d64550' }}><View style={{ width: `${(x.g / x.n) * 100}%`, height: 7, borderRadius: 4, backgroundColor: '#22a06b' }} /></View>} derecha={<View style={{ alignItems: 'flex-end' }}><Texto tipo="fuerte">{Math.round((x.g / x.n) * 100)} %</Texto><Texto tipo="nota" color="medio">{x.g} de {x.n}</Texto></View>} />} />
    <Toque accessibilityLabel="Apuntar una partida" vibra="golpe" onPress={() => setNueva(true)} estilo={{ position: 'absolute', right: M, bottom: 92, width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center', backgroundColor: a.color, boxShadow: '0 8px 22px rgba(0,0,0,.3)' }}><Icono nombre="plus" tamano={28} color={a.tinta} /></Toque>
    <Apuntar abierta={nueva} cerrar={() => setNueva(false)} previas={L} /></View>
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
    <Texto tipo="fuerte" estilo={{ paddingHorizontal: M, paddingBottom: 10 }}>Con qué has jugado</Texto><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: M }}>{M0.map((x) => <Ficha key={x.clave} texto={x.nombre} puesta={(mia || M0[0])?.clave === x.clave} onPress={() => setMio(x)} />)}</ScrollView>
    <Texto tipo="fuerte" estilo={{ paddingHorizontal: M, paddingTop: 22, paddingBottom: 10 }}>Contra qué</Texto><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: M }}>{R.map((m) => <Rival key={m.arquetipo} m={m} puesto={rival?.arquetipo === m.arquetipo} onPress={() => setRival(m)} />)}</View></Hoja>
}
function Rival({ m, puesto, onPress }) { const t = usarTema(); const a = usarAcento('Jugar'); return <Toque vibra="toque" accessibilityLabel={m.nombre} accessibilityState={{ selected: puesto }} onPress={onPress} estilo={{ width: '31.5%', height: 92, borderRadius: 18, alignItems: 'center', justifyContent: 'center', gap: 4, padding: 6, borderWidth: 2.5, borderColor: puesto ? a.color : 'transparent', backgroundColor: t.caja }}><View style={{ flexDirection: 'row' }}><Sprites iconos={m.iconos} tamano={44} /></View><Texto tipo="nota" numberOfLines={1}>{m.nombre}</Texto></Toque> }
