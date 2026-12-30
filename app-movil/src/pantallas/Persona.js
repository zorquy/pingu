// La ficha de otra persona (y la tuya): quién es y tres partes, sin más.
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Alert, Linking, ScrollView, Share, View, useWindowDimensions } from 'react-native'
import { Image } from 'expo-image'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigation } from '@react-navigation/native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { BotonDeCabecera } from '../navegacion'
import { M, Seccion, usarAcento, usarTema } from '../base/tema'
import { usarSesion, usarYo } from '../base/sesion'
import { supabase } from '../base/supabase'
import { lanzar } from '../base/datos'
import { avisar } from '../base/avisar'
import { WEB } from '../base/arranque'
import { Tirar } from '../piezas/Tirar'
import { Deslizable } from '../piezas/Deslizable'
import { Texto } from '../piezas/Texto'
import { Toque, vibrar } from '../piezas/Toque'
import { Icono } from '../piezas/Icono'
import { Bandera } from '../piezas/Bandera'
import { Senas } from '../piezas/Senas'
import { Hoja } from '../piezas/Hoja'
import { ColgarPost } from '../piezas/ColgarPost'
import { CARA, Carita } from '../piezas/Carita'
import { HojaDeValorar, Opiniones, usarEstados } from '../piezas/Valoraciones'
import { yaValorado } from '../../../js/valoraciones-puro.js'
import { mirarLogrosDeColeccion } from '../datos/logros-de-coleccion'
import { AvisoDeBloqueo, MasDePersona } from '../piezas/MasDePersona'
import { usarBloqueados } from '../datos/bloqueos'
import { PestanasArriba } from '../piezas/PestanasArriba'
import { Avatar, Boton, Fallo, Ficha, Fila, Siluetas, Tramo, Vacio, deLaWeb, nombreDe } from '../piezas/base'
import { CartaConPrecio } from './Coleccion'
import { Vecinas } from '../piezas/abrir'
import { FilaDeGuia } from './Aprender'
import { Redondo } from './Guia'
import { FondoDeTorneo } from './Jugar'
import { LinearGradient } from 'expo-linear-gradient'
import Svg, { Circle } from 'react-native-svg'
import { Cifras, anchoDe, num } from '../piezas/bloques'
import { caritaDe, elOtroDe, ultimosHechos } from '../../../js/cambios-hechos.js'
import { cartasPorClaves, claveDeCarta, preciosGuardados } from '../../../js/mi-coleccion/datos.js'
import { precioRealDe } from '../datos/precio'
import { nivelDeXp } from '../../../js/niveles.js'
import { haceCuanto } from '../../../js/foro-comun.js'
import { findOrCreateConversation } from '../../../js/messages.js'

const REDES = [['red_instagram', 'instagram', (u) => `https://instagram.com/${u}`], ['red_youtube', 'youtube', (u) => `https://youtube.com/@${u}`], ['red_tiktok', 'tiktok', (u) => `https://tiktok.com/@${u}`], ['red_x', 'xLogo', (u) => `https://x.com/${u}`]]
export default function Persona({ route, navigation }) {
  const { width } = useWindowDimensions()
  const { username, perfil: previo } = route.params
  const t = usarTema(); const s = useSafeAreaInsets(); const yo = usarYo(); const qc = useQueryClient(); const a = usarAcento('Comunidad')
  const [ver, setVer] = useState('cambios'); const [pegada, setPegada] = useState(false); const tope = useRef(1e6)
  const [mas, setMas] = useState(false); const bloqueados = usarBloqueados()
  const q = useQuery({ queryKey: ['persona', username], queryFn: async () => lanzar(await supabase.rpc('ficha_de_persona', { p_usuario: username })) })
  const p = q.data?.perfil || previo
  const id = p?.id
  const sigo = useQuery({ queryKey: ['sigo-a', id, yo], enabled: Boolean(yo && id && id !== yo), queryFn: async () => Boolean((await supabase.from('user_follows').select('following_id').eq('follower_id', yo).eq('following_id', id).maybeSingle()).data) })
  useLayoutEffect(() => navigation.setOptions({ headerShown: false }), [])
  const seguir = async () => { const si = !sigo.data; vibrar('golpe'); qc.setQueryData(['sigo-a', id, yo], si); const { error } = si ? await supabase.from('user_follows').insert({ follower_id: yo, following_id: id }) : await supabase.from('user_follows').delete().eq('follower_id', yo).eq('following_id', id); if (error) { qc.setQueryData(['sigo-a', id, yo], !si); avisar('No se ha podido guardar', 'error') } }
  const escribir = async () => { if (!yo) return navigation.navigate('Entrar'); try { const c = await findOrCreateConversation(yo, id); navigation.navigate('Conversacion', { id: c, persona: p }) } catch { avisar('No se ha podido abrir', 'error') } }
  if (q.isError && !p) return <View style={{ flex: 1, paddingTop: s.top }}><Fallo reintentar={q.refetch} /></View>
  if (q.data === null) return <View style={{ flex: 1, paddingTop: s.top + 40 }}><Vacio icono="user" titulo="Esta cuenta ya no está" boton="Volver" onPress={navigation.goBack} /></View>
  const abrirMas = () => (id === yo ? Share.share({ message: `${WEB}/usuario/${username}` }) : p && setMas(true))
  const redes = REDES.filter(([k]) => p?.[k])
  const pestanias = <PestanasArriba elegida={ver} alElegir={setVer} opciones={[{ id: 'cambios', texto: 'Colección', icono: 'cards' }, { id: 'aprende', texto: 'Aprender', icono: 'bookOpen' }, { id: 'juega', texto: 'Jugar', icono: 'trophy' }, { id: 'comunidad', texto: 'Comunidad', icono: 'messageSquare' }]} />
  return <Seccion value="Comunidad"><View style={{ flex: 1, backgroundColor: t.fondo }}><ScrollView scrollEventThrottle={16} onScroll={(e) => { const si = e.nativeEvent.contentOffset.y > tope.current - s.top - 56; if (si !== pegada) setPegada(si) }} contentContainerStyle={{ paddingBottom: s.bottom + 50 }} refreshControl={<Tirar onRefresh={q.refetch} progressViewOffset={s.top} />}>
    <View onLayout={(e) => { tope.current = e.nativeEvent.layout.height }} style={{ paddingBottom: 10 }}>
      <CabezaDePersona p={p} arriba={s.top} />
      {redes.length > 0 && <View style={{ flexDirection: 'row', paddingHorizontal: M - 10 }}>{redes.map(([k, i, u]) => <Toque key={k} accessibilityLabel={i} onPress={() => Linking.openURL(/^https/.test(p[k]) ? p[k] : u(p[k].replace(/^@/, '')))} estilo={{ width: 46, height: 44, alignItems: 'center', justifyContent: 'center' }}><Icono nombre={i} tamano={23} color="medio" /></Toque>)}</View>}
      {id !== yo && bloqueados?.includes(id) ? <AvisoDeBloqueo persona={p} estilo={{ marginTop: 8, marginHorizontal: M }} /> : id !== yo && <View style={{ flexDirection: 'row', gap: 10, paddingTop: 8, paddingHorizontal: M }}><Boton texto={width < 350 ? 'Proponer' : 'Proponer cambio'} icono="arrowLeftRight" onPress={() => navigation.navigate(...(yo ? ['Proponer', { otro: p }] : ['Entrar']))} estilo={{ flex: 1, paddingHorizontal: 12 }} /><Boton suave icono="messageSquare" onPress={escribir} estilo={{ width: 54, paddingHorizontal: 0 }} /><Boton suave texto={sigo.data ? 'Siguiendo' : 'Seguir'} onPress={() => (yo ? seguir() : navigation.navigate('Entrar'))} estilo={{ paddingHorizontal: 18 }} /></View>}
    </View>
    <View>{pestanias}</View>
    {!q.data ? <Siluetas n={3} alto={140} /> : ver === 'cambios' ? <DeColeccion id={id} d={q.data} nombre={nombreDe(p)} abierta={Boolean(route.params.opiniones)} /> : ver === 'juega' ? <DeJugar id={id} p={p} /> : <Escribe id={id} que={ver} p={p} />}
  </ScrollView>
    {pegada ? <View style={{ position: 'absolute', left: 0, right: 0, top: 0, paddingTop: s.top, backgroundColor: t.fondo }}><View style={{ height: 56, flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 6, paddingRight: 6 }}><BotonDeCabecera icono="arrowLeft" nombre="Volver" onPress={navigation.goBack} /><Avatar perfil={p} tamano={34} /><Texto tipo="titulo" numberOfLines={1} estilo={{ flex: 1 }}>{nombreDe(p)}</Texto><BotonDeCabecera icono={id === yo ? 'share' : 'moreHorizontal'} nombre={id === yo ? 'Compartir' : 'Más opciones'} onPress={abrirMas} /></View>{pestanias}</View> :
    <View style={{ position: 'absolute', top: s.top + 6, left: 12, right: 12, flexDirection: 'row', justifyContent: 'space-between' }}><Redondo icono="arrowLeft" nombre="Volver" onPress={navigation.goBack} /><Redondo icono={id === yo ? 'share' : 'moreHorizontal'} nombre={id === yo ? 'Compartir' : 'Más opciones'} onPress={abrirMas} /></View>}
    {p && <MasDePersona abierta={mas} cerrar={() => setMas(false)} persona={p} />}
  </View></Seccion>
}
// Quién es: su banner, su foto con el anillo de lo que le falta para el siguiente nivel, y su racha.
export function CabezaDePersona({ p, arriba = 0, alto = 150, tocar }) {
  const t = usarTema(); const n = nivelDeXp(p?.total_xp); const pct = n.next ? Math.min(1, ((p?.total_xp || 0) - n.min) / (n.next - n.min)) : 1; const R = 57, V = 2 * Math.PI * R
  const Lapiz = ({ estilo, que }) => tocar ? <Toque hunde={0.88} accessibilityLabel={que === 'cara' ? 'Cambiar tu foto' : 'Cambiar el fondo'} onPress={tocar[que]} estilo={[{ position: 'absolute', width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(8,16,24,.8)' }, estilo]}><Icono nombre="camera" tamano={19} color="#fff" /></Toque> : null
  return <View>
    <View style={{ height: alto + arriba, backgroundColor: /^#/.test(p?.banner_color || '') ? p.banner_color : '#1f5a7c' }}>{p?.banner_url && <Image source={deLaWeb(p.banner_url)} style={{ flex: 1 }} contentFit="cover" cachePolicy="memory-disk" />}<Lapiz que="fondo" estilo={{ right: 14, bottom: 14 }} /></View>
    <View style={{ flexDirection: 'row', gap: 14, paddingHorizontal: M, marginTop: -44 }}>
      <View style={{ width: 122, height: 122, alignItems: 'center', justifyContent: 'center', borderRadius: 61, backgroundColor: t.fondo }}><Svg width={122} height={122} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}><Circle cx={61} cy={61} r={R} stroke={t.cajaAlta} strokeWidth={6} fill="none" /><Circle cx={61} cy={61} r={R} stroke={n.color} strokeWidth={6} fill="none" strokeDasharray={`${V * pct} ${V}`} strokeLinecap="round" /></Svg><Avatar perfil={p} tamano={102} />{tocar ? <Lapiz que="cara" estilo={{ right: 2, bottom: 2 }} /> : <View style={{ position: 'absolute', right: 0, bottom: 0, width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: n.color, borderWidth: 3, borderColor: t.fondo }}><Icono nombre={n.icono} tamano={18} color="#fff" /></View>}</View>
      <View style={{ flex: 1, paddingTop: 52, gap: 4 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Texto tipo="grande" numberOfLines={1} adjustsFontSizeToFit estilo={{ flexShrink: 1, fontSize: 25, lineHeight: 30 }}>{nombreDe(p)}</Texto>{p?.is_creator && <Icono nombre="checkCircle" tamano={20} color="#3b9fe0" />}</View><View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Texto tipo="fuerte" color={t.oscuro ? n.color : 'texto'}>{n.level}</Texto>{p?.current_streak > 1 && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><Icono nombre="flame" tamano={17} color="ambar" /><Texto tipo="fuerte" color="ambar">{p.current_streak}</Texto></View>}</View></View>
    </View>
    {!!p?.bio && <Texto estilo={{ paddingHorizontal: M, paddingTop: 10 }}>{p.bio}</Texto>}
  </View>
}
// ── Colección: si es de fiar, qué da y qué busca, su vitrina y lo último que ha metido ──
function DeColeccion({ id, d, nombre, abierta }) {
  const { width } = useWindowDimensions(); const t = usarTema(); const nav = useNavigation()
  const yo = usarYo(); const [todo, setTodo] = useState(false); const [tratos, setTratos] = useState(Boolean(abierta))
  const v = useQuery({ queryKey: ['de-coleccion', id], queryFn: async () => { const [s, c, n] = await Promise.all([supabase.from('user_showcase').select('*').eq('user_id', id).order('posicion'), supabase.from('user_collection').select('card_id, market, idioma, created_at').eq('user_id', id).order('created_at', { ascending: false }).limit(18), supabase.from('user_collection').select('card_id', { count: 'exact', head: true }).eq('user_id', id)]); const F = [...(s.data || []), ...(c.data || [])]; const C = F.length ? await cartasPorClaves(F) : new Map(); const de = (L) => L.map((x) => C.get(claveDeCarta(x.card_id, x.market || 'WEST'))).filter(Boolean); return { vitrina: de(s.data || []), ultimas: de(c.data || []), n: n.count || 0 } } })
  const c = caritaDe(d.rep), color = CARA[c.clave][0], h = Number(d.rep?.hechos) || 0
  const wv = Math.floor((width - 2 * M - 28 - 20) / 3)
  return <View style={{ paddingTop: 14, gap: 14 }}>
    <Toque hunde={0.985} onPress={() => setTratos(true)} accessibilityLabel={`${c.texto}, ver los tratos`} estilo={{ marginHorizontal: M, padding: 16, borderRadius: 24, flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: `${color}22` }}><Carita clave={c.clave} tamano={52} /><View style={{ flex: 1 }}><Texto tipo="titulo" color={t.oscuro ? color : 'texto'}>{c.texto}</Texto><Texto tipo="chico" color="medio">{h ? `${h} ${h === 1 ? 'trato' : 'tratos'} · ${c.pct} % bien` : 'Aún sin tratos'}</Texto></View><Icono nombre="chevronRight" tamano={20} color="medio" /></Toque>
    <Tratos abierta={tratos} cerrar={() => setTratos(false)} r={d.rep} id={id} nombre={nombre} />
    <Cifras datos={[[v.data?.n ?? 0, 'cartas', 'cards'], [d.da || 0, 'da', 'gift', '#34b67f'], [d.busca || 0, 'busca', 'heart', '#f16da4']]} />
    {v.data?.vitrina.length > 0 && <View style={{ marginHorizontal: M, borderRadius: 24, padding: 14, gap: 12, overflow: 'hidden' }}><LinearGradient colors={['#2a3f52', '#14202c']} style={{ position: 'absolute', inset: 0 }} /><View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Icono nombre="sparkles" tamano={18} color="#e4b44a" /><Texto tipo="fuerte" color="#fff">La vitrina</Texto></View><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}><Vecinas L={v.data.vitrina}>{v.data.vitrina.slice(0, 6).map((x, i) => <View key={i} style={{ borderRadius: 10, boxShadow: '0 8px 16px rgba(0,0,0,.45)' }}><CartaConPrecio carta={x} ancho={wv} /></View>)}</Vecinas></View></View>}
    {yo && yo !== id && v.data?.n > 0 && <Boton suave icono="layers" texto="Su colección y la tuya" onPress={() => nav.navigate('SuColeccion', { id, nombre })} estilo={{ marginHorizontal: M }} />}
    <DeCambios id={id} todo={todo} abrir={() => setTodo(true)} />
    {v.data?.ultimas.length > 0 && <View><Tramo titulo="Lo último que ha metido" onPress={() => nav.navigate('SuColeccion', { id, nombre })} estilo={{ marginTop: 4 }} /><Vecinas L={v.data.ultimas}><Deslizable contentContainerStyle={{ gap: 10, paddingHorizontal: M }}>{v.data.ultimas.map((x, i) => <CartaConPrecio key={i} carta={x} ancho={92} />)}</Deslizable></Vecinas></View>}
  </View>
}
// Sus tratos: la carita, cuántos y de qué clase. Con quién, solo en tu propio perfil.
function Tratos({ abierta, cerrar, r, id, nombre }) {
  const yo = usarYo(); const { releer } = usarSesion(); const t = usarTema(); const nav = useNavigation(); const mio = id === yo; const c = caritaDe(r), h = Number(r?.hechos) || 0
  const q = useQuery({ queryKey: ['mis-hechos', id], enabled: Boolean(abierta && mio), queryFn: async () => { const F = (await ultimosHechos(id, 50)) || []; const ids = [...new Set(F.map((f) => elOtroDe(f, id)))]; const G = ids.length ? lanzar(await supabase.from('user_profiles').select('id, username, display_name, avatar_url').in('id', ids)) : []; return F.map((f) => ({ f, p: G.find((x) => x.id === elOtroDe(f, id)) })) } })
  const E = usarEstados(abierta && mio ? (q.data || []).map(({ f }) => f.id) : []); const [abre, setAbre] = useState(null)
  return <Hoja abierta={abierta} alCerrar={cerrar}><View style={{ paddingHorizontal: M, gap: 18, paddingBottom: 16 }}><View style={{ alignItems: 'center', gap: 8 }}><Carita clave={c.clave} tamano={86} /><Texto tipo="grande">{c.texto}</Texto><Texto color="medio">{h ? `El ${c.pct} % de sus tratos fue bien` : 'Aún sin tratos'}</Texto></View>
    {h > 0 && <View style={{ marginHorizontal: -M }}><Cifras datos={[[r.cambios || 0, 'cambios', 'arrowLeftRight', '#9d7bf5'], [r.ventas || 0, 'ventas', 'coins', '#e4b44a'], [r.compras || 0, 'compras', 'arrowDown', '#34b67f']]} /></View>}
    {r?.primero && <Texto tipo="chico" color="medio" centro>Cambia en PokeDoc desde {new Date(r.primero).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })}</Texto>}
    {mio && q.data?.length > 0 && <Texto tipo="titulo">Tus tratos</Texto>}
    {mio && (q.data || []).map(({ f, p }) => { const e = E.data?.[f.id], v = e ? e.mia?.valor : f.user_a === id ? f.valoracion_a : f.valoracion_b; return <View key={f.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Toque onPress={() => { cerrar(); if (p?.username) nav.push('Persona', { username: p.username, id: p.id, perfil: p }) }}><Avatar perfil={p} tamano={42} /></Toque><View style={{ flex: 1 }}><Texto tipo="fuerte" numberOfLines={1}>{nombreDe(p)}</Texto><Texto tipo="nota" color="medio">{e?.mia && !e.mia.visible ? yaValorado(e, nombreDe(p))[1] : haceCuanto(f.hecho_b_at > f.hecho_a_at ? f.hecho_b_at : f.hecho_a_at)}</Texto></View>{e?.puede ? <Boton suave texto={v ? 'Cambiar' : 'Valorar'} onPress={() => setAbre({ id: f.id, nombre: nombreDe(p), e })} /> : null}{!!v && <Carita clave={v === 'bien' ? 'excelente' : 'mal'} tamano={34} />}</View> })}
    <HojaDeValorar abierta={Boolean(abre)} cerrar={() => setAbre(null)} id={abre?.id} nombre={abre?.nombre || ''} e={abre?.e} alAcabar={() => { q.refetch(); mirarLogrosDeColeccion(yo, releer, 1500) }} />
    {(h > 0 || mio) && abierta && <Opiniones id={id} nombre={nombre} propia={mio} alCerrar={cerrar} cabecera={(d) => (d?.total ? <Texto tipo="titulo">{mio ? 'Lo que dicen de ti' : 'Lo que dicen'}</Texto> : null)} />}
    {!mio && h > 0 && <Texto tipo="nota" color="tenue" centro>Con quién cambia {nombre} no se enseña</Texto>}</View></Hoja>
}
// ── Jugar: sus torneos y sus logros ──
function DeJugar({ id, p }) {
  const t = usarTema(); const nav = useNavigation(); const { width } = useWindowDimensions(); const w = anchoDe(width, 4, 10)
  const q = useQuery({ queryKey: ['de-jugar', id], queryFn: async () => { const R = (await supabase.from('tournament_registrations').select('tournament_id').eq('user_id', id)).data || []; const T = R.length ? (await supabase.from('tournaments').select('id, slug, name, start_at, status, banner_url, format, podium, champion_id').in('id', R.map((x) => x.tournament_id)).eq('status', 'finished').order('start_at', { ascending: false })).data || [] : []; const D = lanzar(await supabase.from('achievement_definitions').select('id, title, description, rarity, emoji').neq('is_active', false)); return { T: T.map((x) => ({ ...x, puesto: x.champion_id === id ? 1 : (x.podium || []).indexOf(id) + 1 })), D } } })
  if (!q.data) return <Siluetas n={3} alto={120} />
  const { T, D } = q.data; const tiene = new Set(p.achievements || []); const L = D.filter((x) => tiene.has(x.id)); const copas = T.filter((x) => x.puesto === 1).length, podios = T.filter((x) => x.puesto > 0 && x.puesto < 4).length
  const RAR = { gold: ['#eab308', '#7a5a06'], silver: ['#c3ced6', '#5b6b78'], bronze: ['#d79a66', '#6b4122'], platinum: ['#8fd3f4', '#2c6d92'], diamond: ['#b79bff', '#5637a8'] }
  return <View style={{ paddingTop: 14, gap: 14 }}><Cifras datos={[[T.length, 'torneos', 'trophy'], [copas, 'ganados', 'crown', '#e4b44a'], [podios, 'podios', 'medal', '#c98a55'], [L.length, 'logros', 'star', '#9d7bf5']]} />
    {T.slice(0, 3).map((x) => <Toque key={x.id} hunde={0.985} onPress={() => nav.navigate('Torneo', { slug: x.slug, previa: x })} estilo={{ marginHorizontal: M, height: 84, borderRadius: 22, overflow: 'hidden', justifyContent: 'center' }}><FondoDeTorneo x={x} alto={84} /><LinearGradient colors={['rgba(8,16,24,.94)', 'rgba(8,16,24,.25)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ position: 'absolute', inset: 0 }} /><View style={{ flexDirection: 'row', alignItems: 'center', gap: 13, paddingHorizontal: 14 }}><View style={{ width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: ['#e4b44a', '#c3ced6', '#c98a55'][x.puesto - 1] || '#22303c' }}>{x.puesto ? <Texto tipo="titulo" color="#1a1204">{x.puesto}</Texto> : <Icono nombre="gamepad" tamano={22} color="#fff" />}</View><View style={{ flex: 1 }}><Texto tipo="fuerte" color="#fff" numberOfLines={1}>{x.name.replace(/\p{Extended_Pictographic}|️/gu, '').trim()}</Texto><Texto tipo="chico" color="#c6d3da">{new Date(x.start_at).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })}</Texto></View></View></Toque>)}
    <Tramo titulo={`Logros · ${L.length} de ${D.length}`} onPress={() => nav.navigate('Logros', { perfil: p })} estilo={{ marginTop: 6, marginBottom: 0 }} />
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: M }}>{L.slice(0, 12).map((x) => { const [c1, c2] = RAR[x.rarity] || RAR.bronze; return <View key={x.id} style={{ width: w, alignItems: 'center', gap: 6 }}><LinearGradient colors={[c1, c2]} style={{ width: 62, height: 62, borderRadius: 22, alignItems: 'center', justifyContent: 'center' }}><Icono nombre={/^[a-zA-Z]+$/.test(x.emoji || '') ? x.emoji : 'medal'} tamano={29} color="#fff" /></LinearGradient><Texto tipo="nota" centro numberOfLines={2} estilo={{ height: 32 }}>{x.title}</Texto></View> })}</View></View>
}
function DeCambios({ id, todo, abrir }) {
  const { width } = useWindowDimensions(); const w = anchoDe(width, 3)
  const [que, setQue] = useState('da')
  const q = useQuery({ queryKey: ['cambios-de', id], queryFn: async () => { const [d, b] = await Promise.all([supabase.rpc('intercambios_de_persona', { p_user: id, p_limite: 500 }), supabase.from('user_wants').select('card_id, idioma').eq('user_id', id).order('created_at', { ascending: false }).limit(300)]); const da = [...new Map((d.data || []).map((x) => [`${x.card_id}|${x.market || 'WEST'}|${x.idioma}|${x.estado}|${x.gradeo}|${x.variante}`, { ...x, market: x.market || 'WEST' }])).values()], busca = (b.data || []).map((x) => ({ ...x, market: 'WEST' })); const F = [...da, ...busca]; const [C, P] = await Promise.all([F.length ? cartasPorClaves(F) : new Map(), F.length ? preciosGuardados(F.map((x) => x.card_id)) : new Map()]); return { da, busca, C, P } } })
  const L = q.data?.[que] || []
  const de = (x) => q.data.C.get(claveDeCarta(x.card_id, x.market)) || q.data.C.get(claveDeCarta(x.card_id, 'JP'))
  return <View style={{ gap: 12 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: M }}><Texto tipo="titulo" estilo={{ flex: 1 }}>Cambia</Texto><Ficha texto="Da" icono="gift" n={q.data?.da.length} puesta={que === 'da'} onPress={() => setQue('da')} /><Ficha texto="Busca" icono="heart" n={q.data?.busca.length} puesta={que === 'busca'} onPress={() => setQue('busca')} /></View>
    {q.isPending ? <Siluetas n={2} alto={140} /> : !L.length ? <Vacio icono="cards" titulo={que === 'da' ? 'No da ninguna ahora' : 'No busca ninguna ahora'} /> : <Vecinas L={L.map(de).filter(Boolean)}><View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 10, rowGap: 14, paddingHorizontal: M }}>{L.slice(0, todo ? 90 : 6).map((x, i) => { const c = de(x); return c && <View key={i}><CartaConPrecio carta={c} ancho={w} precio={precioRealDe(q.data.P, c, x.idioma)} debajo={que === 'da' ? <Senas x={x} /> : null} />{que !== 'da' && x.idioma && <View style={{ position: 'absolute', left: 6, top: 6 }}><Bandera idioma={x.idioma} ancho={24} /></View>}</View> })}</View></Vecinas>}
    {!todo && L.length > 6 && <Boton suave texto={`Ver las ${L.length}`} onPress={abrir} estilo={{ marginHorizontal: M }} />}</View>
}
function Escribe({ id, que, p }) {
  const yo = usarYo(); const [cuelga, setCuelga] = useState(false); const mio = yo === id && Boolean(p.is_creator)
  const quitar = (x) => mio && Alert.alert('¿Quitar este post?', x.titulo, [{ text: 'No', style: 'cancel' }, { text: 'Quitar', style: 'destructive', onPress: async () => { const { error } = await supabase.from('creador_posts').delete().eq('id', x.id); if (error) avisar('No se ha podido quitar', 'error'); q.refetch() } }])
  const nav = useNavigation(); const t = usarTema(); const { width } = useWindowDimensions(); const w = anchoDe(width, 2, 12)
  const q = useQuery({ queryKey: ['escribe', id, 2], queryFn: async () => { const [g, f, o] = await Promise.all([supabase.from('guides').select('id, slug, title, kind, cover_image, view_count, published_at').eq('author_id', id).not('published_at', 'is', null).eq('kind', 'guide').order('published_at', { ascending: false }).limit(30), supabase.from('forum_threads').select('id, title, post_count, last_post_at').eq('author_id', id).order('created_at', { ascending: false }).limit(20), supabase.from('creador_posts').select('id, titulo, portada, enlace').eq('user_id', id).order('publicado_el', { ascending: false }).limit(12)]); return { g: g.data || [], f: f.data || [], o: o.data || [] } } })
  if (q.isPending) return <Siluetas n={4} />
  const { g, f, o } = q.data
  if (que === 'aprende') return <View style={{ paddingTop: 14, gap: 14 }}><Cifras datos={[[g.length, 'guías', 'bookOpen', '#34b67f'], [g.reduce((a, x) => a + (x.view_count || 0), 0), 'lecturas', 'eye'], [p.quiz_correct_count || 0, 'aciertos', 'checkCircle']]} />{g.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingHorizontal: M }}>{g.map((x) => <Toque key={x.id} onPress={() => nav.navigate('Guia', { slug: x.slug, titulo: x.title, portada: x.cover_image })} estilo={{ width: w, borderRadius: 20, overflow: 'hidden', backgroundColor: t.caja }}><Image source={x.cover_image} style={{ height: w * 0.6, backgroundColor: t.cajaAlta }} contentFit="cover" cachePolicy="memory-disk" /><View style={{ padding: 11, gap: 5 }}><Texto tipo="chico" numberOfLines={2} estilo={{ height: 38, fontFamily: 'Inter_600SemiBold' }}>{x.title}</Texto><View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Icono nombre="eye" tamano={14} color="medio" /><Texto tipo="nota" color="medio">{num(x.view_count)}</Texto></View></View></Toque>)}</View> : <Vacio icono="bookOpen" titulo="Aún no ha escrito guías" />}</View>
  return <View style={{ paddingTop: 14, gap: 14 }}><Cifras datos={[[p.forum_post_count || 0, 'mensajes', 'messageSquare', '#f16da4'], [f.length, 'temas', 'edit'], [o.length, 'con PokeDoc', 'sparkles']]} />{(o.length > 0 || mio) && <View><Tramo titulo="Con PokeDoc" estilo={{ marginTop: 4 }} /><Deslizable contentContainerStyle={{ gap: 10, paddingHorizontal: M }}>{mio && <Toque vibra="toque" onPress={() => setCuelga(true)} estilo={{ width: 128, height: 160, borderRadius: 18, borderWidth: 2, borderStyle: 'dashed', borderColor: t.raya, alignItems: 'center', justifyContent: 'center', gap: 8 }}><Icono nombre="plus" tamano={28} color="medio" /><Texto tipo="chico" color="medio">Colgar post</Texto></Toque>}{o.map((x) => <Toque key={x.id} onLongPress={() => quitar(x)} onPress={() => Linking.openURL(x.enlace)} estilo={{ width: 128, height: 160, borderRadius: 18, overflow: 'hidden', backgroundColor: t.caja }}>{x.portada && <Image source={x.portada} style={{ flex: 1 }} contentFit="cover" cachePolicy="memory-disk" />}</Toque>)}</Deslizable>{mio && <ColgarPost abierta={cuelga} cerrar={() => setCuelga(false)} yo={yo} hecho={q.refetch} />}</View>}{f.length > 0 && <View><Tramo titulo="En el foro" estilo={{ marginTop: 4, marginBottom: 0 }} />{f.slice(0, 8).map((x) => <Fila key={x.id} titulo={x.title} lineas={2} debajo={haceCuanto(x.last_post_at)} derecha={<View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Icono nombre="messageSquare" tamano={14} color="tenue" /><Texto tipo="nota" color="medio">{Math.max(0, x.post_count - 1)}</Texto></View>} onPress={() => nav.navigate('Tema', { id: x.id, titulo: x.title })} />)}</View>}</View>
}
