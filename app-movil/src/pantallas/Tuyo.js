// Lo que cuelga de «Tú»: los logros, lo guardado, tu código QR e invitar a un amigo.
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ScrollView, Share, View, useWindowDimensions } from 'react-native'
import { FlashList } from '@shopify/flash-list'
import { LinearGradient } from 'expo-linear-gradient'
import Svg, { Path } from 'react-native-svg'
import { useQuery } from '@tanstack/react-query'
import { M, Seccion, usarTema } from '../base/tema'
import { usarSesion, usarYo } from '../base/sesion'
import { supabase } from '../base/supabase'
import { lanzar } from '../base/datos'
import { avisar } from '../base/avisar'
import { Texto } from '../piezas/Texto'
import { Icono } from '../piezas/Icono'
import { Toque } from '../piezas/Toque'
import { Avatar, Boton, Fallo, Ficha, Siluetas, Vacio, nombreDe } from '../piezas/base'
import { compartirVista } from '../piezas/compartir'
import { FilaDeGuia } from './Aprender'
import { SinCuenta } from './Coleccion'
import { leerPrivado, misInvitados } from '../../../js/perfil-privado.js'
import { textoDeReparto } from '../../../js/logro-objetivo.js'
import { matrizQR } from '../../../js/qr.js'
import { enlaceDeInvitacion, progresoEmbajador, textoDeFalta } from '../../../js/invitar-puro.js'

const titulo = (navigation, title) => useLayoutEffect(() => navigation.setOptions({ title }), [])
export const METAL = { gold: ['#eab308', '#7a5a06'], silver: ['#c3ced6', '#5b6b78'], bronze: ['#d79a66', '#6b4122'], platinum: ['#8fd3f4', '#2c6d92'], diamond: ['#b79bff', '#5637a8'] }
export function Medalla({ x, tiene = true, tamano = 58 }) {
  const t = usarTema(); const c = tiene ? METAL[x.rarity] || METAL.bronze : [t.cajaAlta, t.cajaAlta]
  return <LinearGradient colors={c} style={{ width: tamano, height: tamano, borderRadius: tamano * 0.34, alignItems: 'center', justifyContent: 'center' }}><Icono nombre={/^[a-zA-Z]+$/.test(x.emoji || '') ? x.emoji : 'medal'} tamano={tamano * 0.48} color={tiene ? '#fff' : 'tenue'} /></LinearGradient>
}
export function Logros({ route, navigation }) {
  const { perfil: yo } = usarSesion(); const p = route.params?.perfil || yo; const t = usarTema(); const [ver, setVer] = useState('')
  titulo(navigation, 'Logros')
  const q = useQuery({ queryKey: ['logros'], staleTime: 36e5, queryFn: async () => lanzar(await supabase.from('achievement_definitions').select('*').neq('is_active', false)) })
  const tiene = useMemo(() => new Set(p?.achievements || []), [p]); const T = q.data || [], n = T.filter((x) => tiene.has(x.id)).length
  const parte = useQuery({ queryKey: ['logros-reparto'], staleTime: 36e5, queryFn: async () => Object.fromEntries((lanzar(await supabase.rpc('logros_reparto')) || []).map((x) => [x.id, textoDeReparto(Number(x.personas), Number(x.total)).replace(/\bla\b/, 'lo').replace(/^La\b/, 'Lo')])) }).data || {}
  const L = useMemo(() => T.filter((x) => !ver || (ver === 'si') === tiene.has(x.id)).sort((a, b) => tiene.has(b.id) - tiene.has(a.id)), [q.data, ver, tiene])
  return <Seccion value="Inicio"><FlashList data={L} keyExtractor={(x) => String(x.id)} contentContainerStyle={{ paddingBottom: 40 }}
    ListHeaderComponent={T.length ? <View style={{ paddingHorizontal: M, gap: 14, paddingBottom: 14 }}><View style={{ padding: 18, borderRadius: 26, gap: 12, backgroundColor: t.caja }}><View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}><Texto tipo="cifra">{n}</Texto><Texto tipo="titulo" color="medio">de {T.length}</Texto></View><View style={{ height: 11, borderRadius: 6, backgroundColor: t.cajaAlta }}><View style={{ height: 11, borderRadius: 6, width: `${(n / T.length) * 100}%`, backgroundColor: '#eab308' }} /></View></View><View style={{ flexDirection: 'row', gap: 8 }}>{[['', 'Todos', 'layoutGrid'], ['si', 'Conseguidos', 'check'], ['no', 'Por conseguir', 'lock']].map(([k, x, i]) => <Ficha key={k} texto={x} icono={i} puesta={ver === k} onPress={() => setVer(k)} />)}</View></View> : null}
    ListEmptyComponent={q.isError ? <Fallo reintentar={q.refetch} /> : q.isPending ? <Siluetas n={7} alto={76} /> : <Vacio icono="medal" titulo="Ninguno aquí" />}
    renderItem={({ item: x }) => { const si = tiene.has(x.id); return <Toque disabled={!si || p.id !== yo?.id} hunde={0.985} onPress={() => navigation.navigate('Historia', { que: 'logro', logro: { title: x.title, description: x.description, rarity: x.rarity, emoji: x.emoji } })} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginHorizontal: M, marginBottom: 10, padding: 12, borderRadius: 22, backgroundColor: t.caja }}><Medalla x={x} tiene={si} /><View style={{ flex: 1, gap: 2 }}><Texto tipo="fuerte" color={si ? 'texto' : 'medio'}>{x.title}</Texto><Texto tipo="chico" color="medio">{x.description}</Texto>{!!parte[x.id] && <Texto tipo="nota" color="ambar">{parte[x.id]}</Texto>}</View>{si && <Icono nombre="check" tamano={22} color="bien" />}</Toque> }} /></Seccion>
}
export function Guardados({ navigation }) {
  const yo = usarYo(); titulo(navigation, 'Guardados')
  const q = useQuery({ queryKey: ['guardadas-lista', yo], enabled: Boolean(yo), queryFn: async () => { const ids = [...((await leerPrivado(supabase, yo)).saved_guides || [])].reverse(); if (!ids.length) return []; const G = lanzar(await supabase.from('guides').select('id, slug, title, kind, cover_image, category_id, view_count, reading_time, published_at').in('id', ids)); return ids.map((i) => G.find((g) => g.id === i)).filter(Boolean) } })
  if (!yo) return <SinCuenta icono="bookmark" titulo="Lo que guardas" texto="Entra y guarda guías para luego." />
  return <Seccion value="Aprender"><FlashList data={q.data || []} keyExtractor={(g) => g.id} contentContainerStyle={{ paddingBottom: 40 }} ListEmptyComponent={q.isError ? <Fallo reintentar={q.refetch} /> : q.isPending ? <Siluetas n={5} alto={90} /> : <Vacio icono="bookmark" titulo="Nada guardado" texto="En una guía, toca el marcador de arriba." />} renderItem={({ item: g }) => <FilaDeGuia g={g} />} /></Seccion>
}
// Un QR pintado de un solo trazo: cientos de cuadraditos sueltos se notan al abrir.
export function QR({ texto, tamano }) {
  const m = useMemo(() => matrizQR(texto), [texto]); const d = useMemo(() => m.map((f, y) => f.map((v, x) => (v ? `M${x} ${y}h1v1h-1z` : '')).join('')).join(''), [m])
  return <View accessibilityLabel="Código QR" style={{ backgroundColor: '#fff', padding: tamano * 0.07, borderRadius: 26 }}><Svg width={tamano} height={tamano} viewBox={`0 0 ${m.length} ${m.length}`}><Path d={d} fill="#0d1b2a" /></Svg></View>
}
export function MiQR({ navigation }) {
  const { perfil: p } = usarSesion(); const { width } = useWindowDimensions(); const ref = useRef(null); titulo(navigation, 'Tu código')
  if (!p?.username) return <SinCuenta icono="scan" titulo="Tu código" texto="Entra y enséñalo para que te encuentren." />
  return <Seccion value="Inicio"><View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 26, padding: M }}><View ref={ref} collapsable={false} style={{ alignItems: 'center', gap: 16, padding: 26, borderRadius: 32, overflow: 'hidden' }}><LinearGradient colors={['#7d5bd0', '#1b1140']} style={{ position: 'absolute', inset: 0 }} /><Avatar perfil={p} tamano={76} aro="#fff" /><View style={{ alignItems: 'center' }}><Texto tipo="grande" color="#fff">{nombreDe(p)}</Texto><Texto color="#ffffffb0">@{p.username}</Texto></View><QR texto={`https://pokedoc.es/usuario/${p.username}`} tamano={Math.min(250, width - 150)} /></View><Boton texto="Cambiar aquí mismo" icono="arrowLeftRight" onPress={() => navigation.navigate('EnPersona')} estilo={{ minWidth: 200 }} /><Boton suave texto="Compartir" icono="share" onPress={() => compartirVista(ref, 'mi-codigo').catch(() => avisar('No se ha podido compartir', 'error'))} estilo={{ minWidth: 200 }} /></View></Seccion>
}
export function Invitar({ navigation }) {
  const { perfil: p } = usarSesion(); const t = usarTema(); titulo(navigation, 'Invita a un amigo')
  const q = useQuery({ queryKey: ['invitados', p?.id], enabled: Boolean(p), queryFn: () => misInvitados(supabase, p.id) })
  if (!p?.username) return <SinCuenta icono="gift" titulo="Invita a un amigo" texto="Entra y pásale tu enlace." />
  const L = q.data?.lista || [], total = q.data?.total ?? L.length, g = progresoEmbajador(total), enlace = enlaceDeInvitacion(p.username, 'https://pokedoc.es')
  return <Seccion value="Inicio"><ScrollView contentContainerStyle={{ padding: M, gap: 18 }}><View style={{ borderRadius: 28, overflow: 'hidden', padding: 22, gap: 12 }}><LinearGradient colors={['#1f8f60', '#0b2a1e']} style={{ position: 'absolute', inset: 0 }} /><Icono nombre="gift" tamano={36} color="#fff" /><Texto tipo="grande" color="#fff">Tráete a tus amigos</Texto><Texto color="#d5f3e4">Con tu enlace se apuntan y suman para tu insignia.</Texto><Boton texto="Mandar mi enlace" icono="share" color="#fff" tinta="#0b2a1e" onPress={() => Share.share({ message: `Vente a PokeDoc, la comunidad de cartas Pokémon en español: ${enlace}` })} /></View>
    <View style={{ padding: 18, borderRadius: 24, gap: 6, backgroundColor: t.caja }}><Texto tipo="cifra">{q.isPending ? '…' : total}</Texto><Texto color="medio">{total === 1 ? 'amigo se ha apuntado' : 'amigos se han apuntado'}</Texto><View style={{ height: 10, borderRadius: 5, marginTop: 6, backgroundColor: t.cajaAlta }}><View style={{ width: `${g.pct}%`, height: 10, borderRadius: 5, backgroundColor: '#34b67f' }} /></View><Texto tipo="chico" color="medio">{textoDeFalta(g)}</Texto></View>
    {L.slice(0, 20).map((x) => <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Avatar perfil={x} tamano={42} /><Texto tipo="fuerte">{nombreDe(x)}</Texto></View>)}</ScrollView></Seccion>
}
