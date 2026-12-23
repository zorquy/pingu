// Aprender: las guías por temas, los cursos, los retos del día y el glosario.
import { memo, useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { RefreshControl, ScrollView, View, useWindowDimensions } from 'react-native'
import { FlashList } from '@shopify/flash-list'
import { Image } from 'expo-image'
import { LinearGradient } from 'expo-linear-gradient'
import { useNavigation } from '@react-navigation/native'
import { useQuery } from '@tanstack/react-query'
import { SeccionDePartes, usarParte } from '../navegacion'
import { Desplegable, FilaDeFiltros } from '../piezas/Desplegable'
import { M, Seccion, usarAcento, usarTema } from '../base/tema'
import { usarYo } from '../base/sesion'
import { supabase } from '../base/supabase'
import { lanzar } from '../base/datos'
import { Texto } from '../piezas/Texto'
import { Toque } from '../piezas/Toque'
import { Icono } from '../piezas/Icono'
import { Pokemon } from '../piezas/Pokemon'
import { Hoja } from '../piezas/Hoja'
import { Boton, Fallo, Ficha, Fila, Siluetas, Tramo, Vacio } from '../piezas/base'
import { CampoDeBuscar } from '../piezas/CampoDeBuscar'
import { prepararRetos, usarRetosDeHoy } from './Retos'
import { otraLibre } from '../../../js/retos-libre.js'
import { RETOS } from '../../../js/retos-xp.js'
import { GLOSARIO } from '../../../js/glosario-datos.js'

export const PARTES = [
  { id: 'guias', texto: 'Guías', icono: 'bookOpen', Pantalla: Guias },
  { id: 'cursos', texto: 'Cursos', icono: 'graduationCap', Pantalla: Cursos },
  { id: 'retos', texto: 'Retos', icono: 'target', Pantalla: Retos },
  { id: 'glosario', texto: 'Glosario', icono: 'book', Pantalla: Glosario },
]
export default function Aprender({ route }) { return <SeccionDePartes nombre="Aprender" partes={PARTES} irA={route.params?.parte} /> }
export const COLOR_TEMA = { conceptos: '#0f9488', market_and_trading: '#c2700c', fake_detection: '#c2334d', card_identification: '#7c4fd0', history: '#2f6fb5', play_pokemon: '#2c8a3d' }
const COLUMNAS = 'id, slug, title, description, category_id, level, estimated_mins, cover_image, published_at, view_count, author_id, xp_reward, blocks'
export const usarGuias = () => useQuery({ queryKey: ['guias'], staleTime: 5 * 60_000, queryFn: async () => { const [g, c] = await Promise.all([supabase.from('guides').select(COLUMNAS).eq('kind', 'guide').not('published_at', 'is', null).order('published_at', { ascending: false }).limit(500), supabase.from('categories').select('*').order('order_pos')]); return { guias: lanzar(g), temas: lanzar(c) } } })
export const usarProgreso = () => { const yo = usarYo(); return useQuery({ queryKey: ['progreso', yo], enabled: Boolean(yo), queryFn: async () => { const [p, m] = await Promise.all([supabase.from('user_progress').select('guide_id, status, read_at').eq('user_id', yo), supabase.from('course_attempts').select('guide_id, medal, score').eq('user_id', yo)]); return { p: Object.fromEntries((lanzar(p)).map((x) => [x.guide_id, x])), m: (m.data || []).reduce((o, x) => { const v = { bronce: 1, plata: 2, oro: 3 }; if ((v[x.medal] || 0) > (v[o[x.guide_id]] || 0)) o[x.guide_id] = x.medal; return o }, {}) } } }) }
export const MEDALLA = { oro: '#eab308', plata: '#a9b8c4', bronce: '#b87a4a' }
const NIVEL = { principiante: 'Fácil', basico: 'Fácil', beginner: 'Fácil', intermedio: 'Medio', intermediate: 'Medio', avanzado: 'Difícil', advanced: 'Difícil' }

function Temas({ temas, cuantas, alElegir }) {
  const { width } = useWindowDimensions()
  const w = (width - 2 * M - 12) / 2
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingHorizontal: M }}>{temas.map((c) => <Toque key={c.id} onPress={() => alElegir(c)} accessibilityLabel={c.name} estilo={{ width: w, height: 118, borderRadius: 22, overflow: 'hidden', padding: 14, backgroundColor: COLOR_TEMA[c.slug] || '#2b6a93' }}><Pokemon dex={c.pokemon} tamano={92} estilo={{ position: 'absolute', right: -8, bottom: -8 }} /><Texto tipo="fuerte" color="#fff" numberOfLines={3} estilo={{ width: '72%' }}>{c.name}</Texto><View style={{ flex: 1 }} /><Texto tipo="nota" color="#ffffffd0">{cuantas(c)}</Texto></Toque>)}</View>
}
export const FilaDeGuia = memo(function FilaDeGuia({ g, tema, leida }) {
  const nav = useNavigation()
  const t = usarTema()
  return <Toque hunde={0.985} onPress={() => nav.navigate('Guia', { slug: g.slug, previa: g })} estilo={{ flexDirection: 'row', gap: 14, alignItems: 'center', marginHorizontal: M, paddingVertical: 11, borderBottomWidth: 1, borderColor: t.raya }}><View style={{ width: 104, height: 70, borderRadius: 14, overflow: 'hidden', backgroundColor: COLOR_TEMA[tema?.slug] || t.caja, alignItems: 'center', justifyContent: 'center' }}>{g.cover_image ? <Image source={g.cover_image} style={{ width: '100%', height: '100%' }} contentFit="cover" cachePolicy="memory-disk" recyclingKey={g.id} transition={120} /> : <Pokemon dex={tema?.pokemon} tamano={64} />}{leida && <View style={{ position: 'absolute', right: 5, bottom: 5, width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: '#22a06b' }}><Icono nombre="check" tamano={14} color="#fff" /></View>}</View><View style={{ flex: 1, gap: 4 }}><Texto tipo="fuerte" numberOfLines={2}>{g.title}</Texto><Texto tipo="nota" color="medio" numberOfLines={1}>{[NIVEL[String(g.level || '').toLowerCase()], g.estimated_mins && `${g.estimated_mins} min`, g.view_count > 0 && `${g.view_count.toLocaleString('es-ES')} lecturas`].filter(Boolean).join(' · ')}</Texto></View></Toque>
})
function Guias() {
  const p = usarParte('guias')
  const nav = useNavigation()
  const t = usarTema()
  const { width } = useWindowDimensions()
  const q = usarGuias()
  const prog = usarProgreso().data?.p || {}
  const { guias = [], temas = [] } = q.data || {}
  const de = useMemo(() => new Map(temas.map((x) => [x.id, x])), [temas])
  const [orden, setOrden] = useState('nuevas')
  const notas = useQuery({ queryKey: ['notas-guias'], staleTime: 36e5, queryFn: async () => { const m = new Map(); for (const r of (await supabase.from('guide_reviews').select('guide_id, rating').limit(5000)).data || []) { const x = m.get(r.guide_id) || [0, 0]; m.set(r.guide_id, [x[0] + (Number(r.rating) || 0), x[1] + 1]) } return m } }).data
  const nota = (g) => { const x = notas?.get(g.id); return x ? x[0] / x[1] + Math.min(x[1], 20) / 100 : 0 }
  const g0 = guias[0]
  const resto = useMemo(() => { const L = guias.slice(1); return orden === 'nuevas' ? L : [...L].sort((a, b) => orden === 'nota' ? nota(b) - nota(a) : orden === 'leidas' ? (b.view_count || 0) - (a.view_count || 0) : (a.estimated_mins || 99) - (b.estimated_mins || 99)) }, [guias, orden, notas])
  return <FlashList {...p} data={resto.slice(0, 60)} keyExtractor={(x) => x.id} contentContainerStyle={{ paddingBottom: p.abajo }} refreshControl={<RefreshControl refreshing={false} onRefresh={q.refetch} tintColor={t.medio} />}
    ListHeaderComponent={g0 ? <><Temas temas={temas} cuantas={(c) => { const n = guias.filter((g) => g.category_id === c.id).length; return `${n} ${n === 1 ? 'guía' : 'guías'}` }} alElegir={(c) => nav.navigate('TemaDeGuias', { tema: c })} /><Tramo titulo="Recién publicada" /><Toque hunde={0.985} onPress={() => nav.navigate('Guia', { slug: g0.slug, previa: g0 })} estilo={{ marginHorizontal: M, height: (width - 2 * M) * 0.6, borderRadius: 24, overflow: 'hidden', backgroundColor: COLOR_TEMA[de.get(g0.category_id)?.slug] || t.caja, justifyContent: 'flex-end' }}>{g0.cover_image && <Image source={g0.cover_image} style={{ position: 'absolute', inset: 0 }} contentFit="cover" cachePolicy="memory-disk" />}<LinearGradient colors={['transparent', 'rgba(6,14,22,.9)']} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '75%' }} /><View style={{ padding: 16 }}><Texto tipo="titulo" color="#fff" numberOfLines={3}>{g0.title}</Texto></View></Toque><Tramo titulo="Últimas guías" estilo={{ marginBottom: 2 }} /><FilaDeFiltros estilo={{ paddingTop: 22 }}><Desplegable titulo="Ordenar las guías" neutra opciones={[{ id: 'nuevas', texto: 'Más recientes', icono: 'clock' }, { id: 'nota', texto: 'Mejor valoradas', icono: 'star' }, { id: 'leidas', texto: 'Más leídas', icono: 'eye' }, { id: 'cortas', texto: 'Más cortas', icono: 'zap' }]} elegida={orden} alElegir={setOrden} /></FilaDeFiltros></> : null}
    ListEmptyComponent={q.isError ? <Fallo reintentar={q.refetch} /> : q.isPending ? <Siluetas n={5} alto={110} /> : null}
    renderItem={({ item: g }) => <FilaDeGuia g={g} tema={de.get(g.category_id)} leida={Boolean(prog[g.id]?.read_at)} />} />
}
export function TemaDeGuias({ route, navigation }) {
  const { tema, cursos } = route.params
  const q = usarGuias()
  const pr = usarProgreso().data
  const prog = pr?.p || {}
  const L = (q.data?.guias || []).filter((g) => g.category_id === tema.id && (!cursos || esCurso(g)))
  useLayoutEffect(() => navigation.setOptions({ title: tema.name }), [])
  return <Seccion value="Aprender"><FlashList data={L} keyExtractor={(x) => x.id} contentContainerStyle={{ paddingBottom: 40 }} ListHeaderComponent={<View style={{ marginHorizontal: M, marginBottom: 12, minHeight: 120, borderRadius: 24, padding: 18, overflow: 'hidden', backgroundColor: COLOR_TEMA[tema.slug] }}><Pokemon dex={tema.pokemon} tamano={130} estilo={{ position: 'absolute', right: -6, bottom: -14 }} /><Texto color="#fff" estilo={{ width: '66%' }}>{tema.description}</Texto></View>} ListEmptyComponent={<Vacio icono="bookOpen" titulo="Muy pronto" />} renderItem={({ item: g }) => cursos ? <FilaDeCurso g={g} tema={tema} medalla={pr?.m[g.id]} /> : <FilaDeGuia g={g} tema={tema} leida={Boolean(prog[g.id]?.read_at)} />} /></Seccion>
}
export const esCurso = (g) => Array.isArray(g.blocks) && g.blocks.length > 2
function FilaDeCurso({ g, tema, medalla }) {
  const nav = useNavigation()
  const t = usarTema()
  return <Fila izquierda={<View style={{ width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', backgroundColor: medalla ? MEDALLA[medalla] : COLOR_TEMA[tema?.slug] || t.caja }}>{medalla ? <Icono nombre="trophy" tamano={24} color="#1b1503" /> : <Pokemon dex={tema?.pokemon} tamano={46} />}</View>} titulo={g.title} lineas={2} debajo={medalla ? `Medalla de ${medalla}` : `${g.blocks.length} pasos · +${g.xp_reward || 20} XP`} derecha={<Icono nombre={medalla ? 'refreshCw' : 'play'} tamano={22} color={COLOR_TEMA[tema?.slug]} />} onPress={() => nav.navigate('Curso', { slug: g.slug })} />
}
function Cursos() {
  const p = usarParte('cursos')
  const nav = useNavigation()
  const t = usarTema()
  const q = usarGuias()
  const pr = usarProgreso().data
  const { guias = [], temas = [] } = q.data || {}
  const C = guias.filter(esCurso)
  const hechos = C.filter((g) => pr?.m[g.id]).length
  const sigue = C.find((g) => pr?.p[g.id]?.status === 'started') || C.find((g) => !pr?.m[g.id])
  return <ScrollView {...p} contentContainerStyle={{ paddingBottom: p.abajo }} refreshControl={<RefreshControl refreshing={false} onRefresh={q.refetch} tintColor={t.medio} />}>{q.isPending ? <Siluetas n={5} alto={110} /> : q.isError ? <Fallo reintentar={q.refetch} /> : <>
    {sigue && <Toque onPress={() => nav.navigate('Curso', { slug: sigue.slug })} estilo={{ marginHorizontal: M, marginBottom: 14, padding: 18, borderRadius: 24, gap: 12, backgroundColor: t.caja }}><Texto tipo="chico" color="medio">{hechos ? `${hechos} de ${C.length} hechos` : 'Aprende jugando, en cinco minutos'}</Texto><Texto tipo="titulo">{sigue.title}</Texto><Boton texto={pr?.p[sigue.id]?.status === 'started' ? 'Seguir' : 'Empezar'} icono="play" onPress={() => nav.navigate('Curso', { slug: sigue.slug })} /></Toque>}
    <Temas temas={temas.filter((c) => C.some((g) => g.category_id === c.id))} cuantas={(c) => { const L = C.filter((g) => g.category_id === c.id), h = L.filter((g) => pr?.m[g.id]).length; return h ? `${h} de ${L.length}` : `${L.length} ${L.length === 1 ? 'curso' : 'cursos'}` }} alElegir={(c) => nav.navigate('TemaDeGuias', { tema: c, cursos: true })} /></>}</ScrollView>
}
export const COLOR_RETO = { carta: '#7c4fd0', caro: '#c2700c', silueta: '#0e8fa8', ordena: '#22875a', expansion: '#be3b72', parejas: '#2f6fb5' }
function Retos() {
  const p = usarParte('retos')
  const nav = useNavigation()
  const t = usarTema()
  const { width } = useWindowDimensions()
  const { hechos, racha, releer } = usarRetosDeHoy()
  const w = (width - 2 * M - 12) / 2
  const n = RETOS.filter((r) => hechos[r.juego]).length
  // Los que te quedan bajan mientras miras la lista: al tocar uno, ya está.
  useEffect(() => { const x = setTimeout(() => prepararRetos(RETOS.map((r) => r.juego).filter((j) => !hechos[j])), 500); return () => clearTimeout(x) }, [n])
  return <ScrollView {...p} contentContainerStyle={{ paddingBottom: p.abajo }} refreshControl={<RefreshControl refreshing={false} onRefresh={releer} tintColor={t.medio} />}>
    <View style={{ marginHorizontal: M, marginBottom: 14, padding: 18, borderRadius: 24, backgroundColor: t.caja, gap: 12 }}><View style={{ flexDirection: 'row', alignItems: 'center' }}><Texto tipo="titulo" estilo={{ flex: 1 }}>{n === 6 ? '¡Los seis de hoy!' : n ? `Te quedan ${6 - n}` : 'Seis retos para hoy'}</Texto>{racha > 0 && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Icono nombre="flame" tamano={20} color="ambar" /><Texto tipo="fuerte" color="ambar">{racha}</Texto></View>}</View><View style={{ flexDirection: 'row', gap: 6 }}>{RETOS.map((r) => <View key={r.juego} style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: hechos[r.juego] ? COLOR_RETO[r.juego] : t.cajaAlta }} />)}</View></View>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingHorizontal: M }}>{RETOS.map((r) => { const h = hechos[r.juego]; return <Toque key={r.juego} onPress={() => nav.navigate('Reto', { juego: r.juego, libre: h ? otraLibre() : undefined })} estilo={{ width: w, height: 148, borderRadius: 24, padding: 16, backgroundColor: COLOR_RETO[r.juego], opacity: 1 }}><View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Icono nombre={r.icono} tamano={34} color="#fff" />{h && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 34, paddingHorizontal: 11, borderRadius: 17, backgroundColor: 'rgba(8,16,24,.5)' }}><Icono nombre="refreshCw" tamano={16} color="#fff" /><Texto tipo="nota" color="#fff" estilo={{ fontFamily: 'Inter_600SemiBold' }}>Otra</Texto></View>}</View><View style={{ flex: 1 }} /><Texto tipo="fuerte" color="#fff" numberOfLines={2}>{r.titulo}</Texto><View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 3 }}>{h && <Icono nombre="checkCircle" tamano={15} color="#fff" />}<Texto tipo="nota" color="#ffffffd9">{h ? (h.xp ? `+${h.xp} XP` : 'Hecho') : r.chips[0]}</Texto></View></Toque> })}</View>
  </ScrollView>
}
const plano = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
function Glosario() {
  const p = usarParte('glosario')
  const t = usarTema()
  const [b, setB] = useState('')
  const [x, setX] = useState(null)
  const L = useMemo(() => { const n = plano(b.trim()); return [...GLOSARIO].filter((g) => !n || plano([g.termino, g.en, ...(g.alias || [])].join(' ')).includes(n)).sort((a, c) => a.termino.localeCompare(c.termino, 'es')) }, [b])
  return <View style={{ flex: 1 }}><View style={{ paddingVertical: 8 }}><CampoDeBuscar valor={b} alCambiar={setB} pista="Reverse, slab, staple…" /></View><FlashList {...p} data={L} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" keyExtractor={(g) => g.id} contentContainerStyle={{ paddingBottom: p.abajo }} ListEmptyComponent={<Vacio icono="book" titulo="No lo tenemos" />} renderItem={({ item: g, index: i }) => <>{(!i || plano(L[i - 1].termino)[0] !== plano(g.termino)[0]) && <Texto tipo="titulo" color="medio" estilo={{ paddingHorizontal: M, paddingTop: 18 }}>{plano(g.termino)[0].toUpperCase()}</Texto>}<Fila titulo={g.termino} debajo={g.def} onPress={() => setX(g)} /></>} />
    <Hoja abierta={Boolean(x)} alCerrar={() => setX(null)} titulo={x?.termino || ' '}><View style={{ paddingHorizontal: M, gap: 14, paddingBottom: 12 }}>{!!x?.en && x.en !== x.termino && <Texto color="medio">En inglés: {x.en}</Texto>}<Texto estilo={{ fontSize: 17, lineHeight: 26 }}>{x?.def}</Texto>{!!x?.ejemplo && <View style={{ padding: 14, borderRadius: 16, backgroundColor: t.caja }}><Texto color="medio">{x.ejemplo}</Texto></View>}</View></Hoja></View>
}
