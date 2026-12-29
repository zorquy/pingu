// Una guía o una noticia, para leer: el título encima de la foto, una raya que dice cuánto queda,
// el índice en una hoja y, al final, lo que se puede hacer con ella.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { guardarPreferencia, leerPreferencia } from '../base/preferencias'
import { Share, View, useWindowDimensions } from 'react-native'
import Animated, { useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from 'react-native-reanimated'
import { Image } from 'expo-image'
import { LinearGradient } from 'expo-linear-gradient'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { M, Seccion, usarAcento, usarTema } from '../base/tema'
import { usarYo } from '../base/sesion'
import { supabase } from '../base/supabase'
import { lanzar } from '../base/datos'
import { WEB } from '../base/arranque'
import { bloquesDe, leerHtml, textoDe } from '../base/html'
import { avisar } from '../base/avisar'
import { Texto } from '../piezas/Texto'
import { Toque, vibrar } from '../piezas/Toque'
import { Icono } from '../piezas/Icono'
import { Html } from '../piezas/Html'
import { Hoja } from '../piezas/Hoja'
import { FinalDeGuia } from '../piezas/FinalDeGuia'
import { Pokemon } from '../piezas/Pokemon'
import { Avatar, Boton, Fallo, Fila, Siluetas, nombreDe } from '../piezas/base'
import { useNavigation } from '@react-navigation/native'
import { cambiarGuardada, leerPrivado } from '../../../js/perfil-privado.js'
import { COLOR_TEMA, esCurso, usarGuias, usarProgreso } from './Aprender'
import { markGuideRead } from '../../../js/gamification.js'

export default function Guia({ route, navigation }) {
  const { slug, previa } = route.params
  const t = usarTema()
  const s = useSafeAreaInsets()
  const yo = usarYo()
  const qc = useQueryClient()
  const { width, height } = useWindowDimensions()
  const q = useQuery({ queryKey: ['guia', slug], staleTime: 10 * 60_000, queryFn: async () => { const g = lanzar(await supabase.from('guides').select('*').eq('slug', slug).maybeSingle()); if (!g) return null; const a = g.author_id && g.kind !== 'news' ? (await supabase.from('user_profiles').select('id, username, display_name, avatar_url').eq('id', g.author_id).maybeSingle()).data : null; return { g, autor: a } } })
  const g = q.data?.g || previa
  const cuerpo = q.data?.g
  const temas = usarGuias().data?.temas || []
  const tema = temas.find((c) => c.id === g?.category_id)
  const seccion = g?.kind === 'news' || previa?.kind === 'news' ? 'Inicio' : 'Aprender'
  const leida = usarProgreso().data?.p[g?.id]?.read_at
  const bloques = useMemo(() => bloquesDe(leerHtml((cuerpo?.reference_blocks || []).map((b) => b.html || '').join(''))), [cuerpo])
  const indice = useMemo(() => bloques.map((n, i) => ({ n, i })).filter((x) => x.n.t === 'h2'), [bloques])
  const [hoja, setHoja] = useState(false)
  // Inicio enseña primero las noticias que no has abierto (1742).
  useEffect(() => { if (g?.kind !== 'news' || !g.id) return; const V = (leerPreferencia('noticias-vistas') || '').split(' ').filter((x) => x && x !== g.id); guardarPreferencia('noticias-vistas', [g.id, ...V].slice(0, 40).join(' ')) }, [g?.id, g?.kind])
  const lista = useRef(null)
  const sitios = useRef(new Map())
  const base = useRef(0)
  const y = useSharedValue(0), total = useSharedValue(1)
  const alto = g?.cover_image || tema ? Math.round(width * 0.78) : 150
  const mover = useAnimatedScrollHandler((e) => { y.value = e.contentOffset.y; total.value = Math.max(1, e.contentSize.height - e.layoutMeasurement.height) })
  const foto = useAnimatedStyle(() => ({ transform: [{ translateY: y.value < 0 ? y.value : y.value * 0.4 }, { scale: y.value < 0 ? 1 - y.value / alto : 1 }] }))
  const barra = useAnimatedStyle(() => ({ transform: [{ scaleX: Math.min(1, Math.max(0, y.value / total.value)) }] }))
  const fondo = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, (y.value - alto + 120) / 60)) }))
  useEffect(() => { if (cuerpo?.id) supabase.rpc('sumar_lectura_de_guia', { p_guia: cuerpo.id }).then(() => {}, () => {}) }, [cuerpo?.id])
  useLayoutEffect(() => navigation.setOptions({ headerShown: false }), [])
  const marcar = async () => { vibrar('bien'); try { await markGuideRead(yo, g.id); avisar('Leída. +10 XP', 'bien'); qc.invalidateQueries({ queryKey: ['progreso'] }); qc.invalidateQueries({ queryKey: ['hoy'] }) } catch { avisar('No se ha podido guardar', 'error') } }
  if (q.isError && !g) return <View style={{ flex: 1, paddingTop: s.top }}><Fallo reintentar={q.refetch} /></View>
  if (q.data === null) return <View style={{ flex: 1, paddingTop: s.top + 60 }}><Texto tipo="titulo" centro>Esta guía ya no está</Texto><Boton texto="Volver" onPress={navigation.goBack} estilo={{ margin: 30 }} /></View>
  return (
    <Seccion value={seccion}><View style={{ flex: 1, backgroundColor: t.fondo }}>
      <Animated.ScrollView ref={lista} onScroll={mover} scrollEventThrottle={16} contentContainerStyle={{ paddingBottom: s.bottom + 60 }}>
        <View style={{ height: alto, overflow: 'hidden', justifyContent: 'flex-end', backgroundColor: COLOR_TEMA[tema?.slug] || '#1d4561' }}>
          <Animated.View style={[{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }, foto]}>{g?.cover_image ? <Image source={g.cover_image} style={{ width: '100%', height: '100%' }} contentFit="cover" cachePolicy="memory-disk" /> : <Pokemon dex={tema?.pokemon} tamano={alto * 0.7} />}</Animated.View>
          <LinearGradient colors={['transparent', 'rgba(5,12,19,.92)']} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '80%' }} />
          <Texto tipo="grande" color="#fff" accessibilityRole="header" estilo={{ padding: M, paddingBottom: 20, fontSize: 27, lineHeight: 32 }}>{g?.title}</Texto>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: M, paddingVertical: 14 }}>
          {q.data?.autor ? <Toque onPress={() => navigation.navigate('Persona', { username: q.data.autor.username, id: q.data.autor.id, perfil: q.data.autor })} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}><Avatar perfil={q.data.autor} tamano={38} /><Texto tipo="fuerte" numberOfLines={1}>{nombreDe(q.data.autor)}</Texto></Toque> : <Texto tipo="fuerte" estilo={{ flex: 1 }}>{seccion === 'Inicio' ? 'PokeDoc' : ' '}</Texto>}
          <Texto tipo="chico" color="medio">{seccion === 'Inicio' && g?.published_at ? new Date(g.published_at).toLocaleDateString('es-ES', { day: 'numeric', month: 'long' }) : g?.estimated_mins ? `${g.estimated_mins} min` : ''}</Texto>
        </View>
        <View style={{ paddingHorizontal: M }} onLayout={(e) => { base.current = e.nativeEvent.layout.y }}>{cuerpo ? <Html bloques={bloques} alCabecera={(n, yy) => sitios.current.set(n, yy)} /> : <Siluetas n={6} alto={60} />}</View>
        {cuerpo && <View style={{ padding: M, paddingTop: 34, gap: 12 }}>
          {esCurso(cuerpo) && <Toque onPress={() => navigation.navigate('Curso', { slug })} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 18, borderRadius: 24, backgroundColor: COLOR_TEMA[tema?.slug] || '#0f9488' }}><Icono nombre="graduationCap" tamano={34} color="#fff" /><View style={{ flex: 1 }}><Texto tipo="titulo" color="#fff">¿Te lo sabes?</Texto><Texto tipo="chico" color="#ffffffd9">Juega su curso y gana la medalla</Texto></View><Icono nombre="play" tamano={26} color="#fff" /></Toque>}
          {seccion === 'Aprender' && yo && <Boton suave={Boolean(leida)} desactivado={Boolean(leida)} icono="check" texto={leida ? 'Ya la has leído' : 'La he leído'} onPress={marcar} />}
          <FinalDeGuia g={cuerpo} noticia={seccion === 'Inicio'} />
        </View>}
      </Animated.ScrollView>
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0 }}><Animated.View style={[{ position: 'absolute', inset: 0, backgroundColor: t.fondo, borderBottomWidth: 1, borderColor: t.raya }, fondo]} /><View style={{ flexDirection: 'row', paddingTop: s.top + 6, paddingBottom: 6, paddingHorizontal: 10, gap: 8 }}><Redondo icono="arrowLeft" nombre="Volver" onPress={navigation.goBack} /><View style={{ flex: 1 }} />{indice.length > 1 && <Redondo icono="listOrdered" nombre="Índice" onPress={() => setHoja(true)} />}{g && <><Guardar id={g.id} /><Redondo icono="share" nombre="Compartir" onPress={() => Share.share({ message: `${g.title}\n${WEB}/${seccion === 'Inicio' ? 'noticias' : 'guia'}/${slug}` })} /></>}</View><Barrita estilo={barra} /></View>
      <Hoja abierta={hoja} alCerrar={() => setHoja(false)} titulo="En esta guía">{indice.map(({ n }) => <Fila key={textoDe(n)} titulo={textoDe(n)} lineas={2} onPress={() => { setHoja(false); setTimeout(() => lista.current?.scrollTo({ y: base.current + (sitios.current.get(n) || 0) - s.top - 64, animated: true }), 160) }} />)}</Hoja>
    </View></Seccion>
  )
}
function Barrita({ estilo }) { const a = usarAcento(); return <Animated.View style={[{ height: 3, transformOrigin: 'left', backgroundColor: a.color }, estilo]} /> }
export function Redondo({ icono, nombre, onPress, color = '#fff', fondo = 'rgba(10,20,30,.62)' }) { return <Toque accessibilityLabel={nombre} hunde={0.88} onPress={onPress} estilo={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: fondo }}><Icono nombre={icono} tamano={22} color={color} /></Toque> }

// Guardar para luego: se marca al tocar y se deshace si no llega.
function Guardar({ id }) {
  const yo = usarYo(); const qc = useQueryClient(); const nav = useNavigation(); const k = ['guardadas', yo]
  const si = useQuery({ queryKey: k, enabled: Boolean(yo), queryFn: async () => (await leerPrivado(supabase, yo)).saved_guides }).data?.includes(id)
  const poner = async () => { if (!yo) return nav.navigate('Entrar'); const antes = qc.getQueryData(k); vibrar(si ? 'toque' : 'bien'); qc.setQueryData(k, (L = []) => (si ? L.filter((x) => x !== id) : [...L, id])); const { error } = await cambiarGuardada(supabase, yo, id, !si); if (error) { qc.setQueryData(k, antes); avisar('No se ha podido guardar', 'error') } else qc.invalidateQueries({ queryKey: ['guardadas-lista'] }) }
  return <Redondo icono="bookmark" nombre={si ? 'Quitar de guardados' : 'Guardar'} color={si ? '#f5c542' : '#fff'} onPress={poner} />
}
