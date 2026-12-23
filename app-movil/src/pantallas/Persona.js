// La ficha de otra persona (y la tuya): quién es y tres partes, sin más.
import { useLayoutEffect, useMemo, useState } from 'react'
import { Linking, RefreshControl, ScrollView, Share, View, useWindowDimensions } from 'react-native'
import { Image } from 'expo-image'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigation } from '@react-navigation/native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { M, Seccion, usarAcento, usarTema } from '../base/tema'
import { usarYo } from '../base/sesion'
import { supabase } from '../base/supabase'
import { lanzar } from '../base/datos'
import { avisar } from '../base/avisar'
import { WEB } from '../base/arranque'
import { Texto } from '../piezas/Texto'
import { Toque, vibrar } from '../piezas/Toque'
import { Icono } from '../piezas/Icono'
import { Bandera } from '../piezas/Bandera'
import { PestanasArriba } from '../piezas/PestanasArriba'
import { Avatar, Boton, Fallo, Ficha, Fila, Siluetas, Tramo, Vacio, deLaWeb, nombreDe } from '../piezas/base'
import { CartaConPrecio } from './Coleccion'
import { FilaDeGuia } from './Aprender'
import { Redondo } from './Guia'
import { cartasPorClaves, claveDeCarta, preciosGuardados } from '../../../js/mi-coleccion/datos.js'
import { precioRealDe } from '../datos/precio'
import { nivelDeXp } from '../../../js/niveles.js'
import { haceCuanto } from '../../../js/foro-comun.js'
import { findOrCreateConversation } from '../../../js/messages.js'

const REDES = [['red_instagram', 'instagram', (u) => `https://instagram.com/${u}`], ['red_youtube', 'youtube', (u) => `https://youtube.com/@${u}`], ['red_tiktok', 'tiktok', (u) => `https://tiktok.com/@${u}`], ['red_x', 'xLogo', (u) => `https://x.com/${u}`]]
export default function Persona({ route, navigation }) {
  const { username, perfil: previo } = route.params
  const t = usarTema(); const s = useSafeAreaInsets(); const yo = usarYo(); const qc = useQueryClient(); const a = usarAcento('Comunidad')
  const [ver, setVer] = useState('cambios')
  const q = useQuery({ queryKey: ['persona', username], queryFn: async () => lanzar(await supabase.rpc('ficha_de_persona', { p_usuario: username })) })
  const p = q.data?.perfil || previo
  const id = p?.id
  const sigo = useQuery({ queryKey: ['sigo-a', id, yo], enabled: Boolean(yo && id && id !== yo), queryFn: async () => Boolean((await supabase.from('user_follows').select('following_id').eq('follower_id', yo).eq('following_id', id).maybeSingle()).data) })
  useLayoutEffect(() => navigation.setOptions({ headerShown: false }), [])
  const seguir = async () => { const si = !sigo.data; vibrar('golpe'); qc.setQueryData(['sigo-a', id, yo], si); const { error } = si ? await supabase.from('user_follows').insert({ follower_id: yo, following_id: id }) : await supabase.from('user_follows').delete().eq('follower_id', yo).eq('following_id', id); if (error) { qc.setQueryData(['sigo-a', id, yo], !si); avisar('No se ha podido guardar', 'error') } }
  const escribir = async () => { if (!yo) return navigation.navigate('Entrar'); try { const c = await findOrCreateConversation(yo, id); navigation.navigate('Conversacion', { id: c, persona: p }) } catch { avisar('No se ha podido abrir', 'error') } }
  if (q.isError && !p) return <View style={{ flex: 1, paddingTop: s.top }}><Fallo reintentar={q.refetch} /></View>
  if (q.data === null) return <View style={{ flex: 1, paddingTop: s.top + 40 }}><Vacio icono="user" titulo="Esta cuenta ya no está" boton="Volver" onPress={navigation.goBack} /></View>
  const n = nivelDeXp(p?.total_xp), rep = q.data?.rep
  const redes = REDES.filter(([k]) => p?.[k])
  return <Seccion value="Comunidad"><View style={{ flex: 1, backgroundColor: t.fondo }}><ScrollView stickyHeaderIndices={[1]} contentContainerStyle={{ paddingBottom: s.bottom + 50 }} refreshControl={<RefreshControl refreshing={false} onRefresh={q.refetch} tintColor={t.medio} progressViewOffset={s.top} />}>
    <View>
      <View style={{ height: 150 + s.top, backgroundColor: /^#/.test(p?.banner_color || '') ? p.banner_color : '#1f5a7c' }}>{p?.banner_url && <Image source={deLaWeb(p.banner_url)} style={{ flex: 1 }} contentFit="cover" cachePolicy="memory-disk" />}</View>
      <View style={{ alignItems: 'center', marginTop: -56, paddingHorizontal: M, gap: 6 }}>
        <View><Avatar perfil={p} tamano={112} aro={n.color} /><View style={{ position: 'absolute', right: 2, bottom: 2, width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: n.color, borderWidth: 3, borderColor: t.fondo }}><Icono nombre={n.icono} tamano={17} color="#fff" /></View></View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Texto tipo="grande">{nombreDe(p)}</Texto>{p?.is_creator && <Icono nombre="checkCircle" tamano={20} color="#3b9fe0" />}</View>
        <Texto tipo="chico" color="medio">@{p?.username} · {n.level}</Texto>
        {!!p?.bio && <Texto centro estilo={{ paddingHorizontal: 12, paddingTop: 4 }}>{p.bio}</Texto>}
        {redes.length > 0 && <View style={{ flexDirection: 'row' }}>{redes.map(([k, i, u]) => <Toque key={k} accessibilityLabel={i} onPress={() => Linking.openURL(/^https/.test(p[k]) ? p[k] : u(p[k].replace(/^@/, '')))} estilo={{ width: 48, height: 46, alignItems: 'center', justifyContent: 'center' }}><Icono nombre={i} tamano={23} color="medio" /></Toque>)}</View>}
        {id !== yo && <View style={{ flexDirection: 'row', gap: 10, alignSelf: 'stretch', paddingTop: 8, paddingBottom: 12 }}><Boton texto="Escribir" icono="messageSquare" onPress={escribir} estilo={{ flex: 1 }} /><Boton suave texto={sigo.data ? 'Siguiendo' : 'Seguir'} icono={sigo.data ? 'check' : 'plus'} onPress={() => (yo ? seguir() : navigation.navigate('Entrar'))} estilo={{ flex: 1 }} /></View>}
      </View>
    </View>
    <View style={{ backgroundColor: t.fondo }}><PestanasArriba elegida={ver} alElegir={setVer} opciones={[{ id: 'cambios', texto: 'Cambios', icono: 'arrowLeftRight', n: q.data?.da }, { id: 'escribe', texto: 'Escribe', icono: 'edit' }, { id: 'juega', texto: 'Logros', icono: 'trophy' }]} /></View>
    {!q.data ? <Siluetas n={3} alto={140} /> : ver === 'cambios' ? <DeCambios id={id} rep={rep} yo={yo} /> : ver === 'escribe' ? <Escribe id={id} /> : <Logros p={p} />}
  </ScrollView>
    <View style={{ position: 'absolute', top: s.top + 6, left: 12, right: 12, flexDirection: 'row', justifyContent: 'space-between' }}><Redondo icono="arrowLeft" nombre="Volver" onPress={navigation.goBack} /><Redondo icono="share" nombre="Compartir" onPress={() => Share.share({ message: `${WEB}/usuario/${username}` })} /></View>
  </View></Seccion>
}
function DeCambios({ id, rep }) {
  const { width } = useWindowDimensions(); const t = usarTema(); const w = (width - 2 * M - 20) / 3
  const [que, setQue] = useState('da')
  const q = useQuery({ queryKey: ['cambios-de', id], queryFn: async () => { const [d, b] = await Promise.all([supabase.rpc('intercambios_de_persona', { p_user: id, p_limite: 500 }), supabase.from('user_wants').select('card_id, idioma').eq('user_id', id).order('created_at', { ascending: false }).limit(300)]); const da = [...new Map((d.data || []).map((x) => [`${x.card_id}|${x.market || 'WEST'}|${x.idioma}`, { ...x, market: x.market || 'WEST' }])).values()], busca = (b.data || []).map((x) => ({ ...x, market: 'WEST' })); const F = [...da, ...busca]; const [C, P] = await Promise.all([F.length ? cartasPorClaves(F) : new Map(), F.length ? preciosGuardados(F.map((x) => x.card_id)) : new Map()]); return { da, busca, C, P } } })
  const L = q.data?.[que] || []
  const de = (x) => q.data.C.get(claveDeCarta(x.card_id, x.market)) || q.data.C.get(claveDeCarta(x.card_id, 'JP'))
  const pct = rep?.hechos ? Math.round((Number(rep.bien) / Math.max(1, Number(rep.bien) + Number(rep.problemas))) * 100) : null
  return <View style={{ paddingTop: 14, gap: 16 }}>{rep?.hechos > 0 && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginHorizontal: M, padding: 16, borderRadius: 22, backgroundColor: t.caja }}><Icono nombre="smile" tamano={36} color={pct >= 90 ? 'bien' : pct >= 60 ? 'ambar' : 'mal'} /><View style={{ flex: 1 }}><Texto tipo="titulo">{rep.hechos} {Number(rep.hechos) === 1 ? 'trato hecho' : 'tratos hechos'}</Texto><Texto tipo="chico" color="medio">{pct} % bien</Texto></View></View>}
    <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: M }}><Ficha texto="Da" n={q.data?.da.length} puesta={que === 'da'} onPress={() => setQue('da')} /><Ficha texto="Busca" n={q.data?.busca.length} puesta={que === 'busca'} onPress={() => setQue('busca')} /></View>
    {q.isPending ? <Siluetas n={3} alto={140} /> : !L.length ? <Vacio icono="cards" titulo={que === 'da' ? 'No da ninguna ahora' : 'No busca ninguna ahora'} /> : <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, rowGap: 16, paddingHorizontal: M }}>{L.slice(0, 90).map((x, i) => { const c = de(x); return c && <View key={i}><CartaConPrecio carta={c} ancho={w} precio={precioRealDe(q.data.P, c, x.idioma)} />{x.idioma && <View style={{ position: 'absolute', left: 6, top: 6 }}><Bandera idioma={x.idioma} alto={14} /></View>}</View> })}</View>}</View>
}
function Escribe({ id }) {
  const nav = useNavigation()
  const q = useQuery({ queryKey: ['escribe', id], queryFn: async () => { const [g, f] = await Promise.all([supabase.from('guides').select('id, slug, title, kind, level, estimated_mins, cover_image, view_count, published_at').eq('author_id', id).not('published_at', 'is', null).eq('kind', 'guide').order('published_at', { ascending: false }).limit(30), supabase.from('forum_threads').select('id, title, post_count, last_post_at').eq('author_id', id).order('created_at', { ascending: false }).limit(20)]); return { g: g.data || [], f: f.data || [] } } })
  if (q.isPending) return <Siluetas n={4} />
  const { g, f } = q.data || { g: [], f: [] }
  if (!g.length && !f.length) return <Vacio icono="edit" titulo="Aún no ha escrito nada" />
  return <>{g.length > 0 && <><Tramo titulo="Guías" estilo={{ marginTop: 16, marginBottom: 0 }} />{g.map((x) => <FilaDeGuia key={x.id} g={x} />)}</>}{f.length > 0 && <><Tramo titulo="En el foro" estilo={{ marginBottom: 0 }} />{f.map((x) => <Fila key={x.id} titulo={x.title} lineas={2} debajo={haceCuanto(x.last_post_at)} derecha={<Texto tipo="nota" color="medio">{Math.max(0, x.post_count - 1)}</Texto>} onPress={() => nav.navigate('Tema', { id: x.id, titulo: x.title })} />)}</>}</>
}
export function Logros({ p }) {
  const t = usarTema()
  const q = useQuery({ queryKey: ['logros'], staleTime: 36e5, queryFn: async () => lanzar(await supabase.from('achievement_definitions').select('*').neq('is_active', false)) })
  const tiene = new Set(p?.achievements || [])
  const L = [...(q.data || [])].sort((a, b) => tiene.has(b.id) - tiene.has(a.id))
  const n = L.filter((x) => tiene.has(x.id)).length
  if (q.isPending) return <Siluetas n={6} />
  return <View style={{ paddingTop: 16 }}><View style={{ marginHorizontal: M, padding: 16, borderRadius: 22, gap: 10, backgroundColor: t.caja }}><Texto tipo="titulo">{n} de {L.length}</Texto><View style={{ height: 9, borderRadius: 5, backgroundColor: t.cajaAlta }}><View style={{ height: 9, borderRadius: 5, width: `${(n / Math.max(1, L.length)) * 100}%`, backgroundColor: '#eab308' }} /></View></View>{L.map((x) => { const si = tiene.has(x.id); return <Fila key={x.id} izquierda={<View style={{ width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: si ? '#eab30833' : t.caja }}><Icono nombre={si ? 'medal' : 'lock'} tamano={24} color={si ? 'ambar' : 'tenue'} /></View>} titulo={x.title || x.name} debajo={x.description} /> })}</View>
}
