// UNA CARTA. Crece desde su miniatura, brilla al mover el móvil y se cierra tirando de ella.
// Toda la animación va en el hilo de la interfaz: aunque lleguen datos, no pega tirones.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { useQuery } from '@tanstack/react-query'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, { FadeIn, SensorType, interpolate, useAnimatedScrollHandler, useAnimatedSensor, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Share } from 'react-native'
import { M, Seccion, usarAcento, usarTema } from '../base/tema'
import { usarYo } from '../base/sesion'
import { supabase } from '../base/supabase'
import { WEB } from '../base/arranque'
import { avisar } from '../base/avisar'
import { Image } from 'expo-image'
import { Deslizable } from '../piezas/Deslizable'
import { Texto } from '../piezas/Texto'
import { Toque, vibrar } from '../piezas/Toque'
import { Icono } from '../piezas/Icono'
import { Carta as Foto, PROPORCION } from '../piezas/Carta'
import { Grafica } from '../piezas/Grafica'
import { Hoja } from '../piezas/Hoja'
import { ES_RECIENTE, alSegundoToque, vecinasDe } from '../piezas/abrir'
import { Energia, Rareza } from '../piezas/Marcas'
import { tipoEs } from '../../../js/carta-traducciones.js'
import { num } from '../piezas/bloques'
import { Bandera, idiomasDe } from '../piezas/Bandera'
import { Avatar, Boton, Ficha, Fila, Silueta, Tramo, nombreDe } from '../piezas/base'
import { logosDe, nombreSet, usarSets, usarAnadir, usarAnadirVolando, usarCambiarLinea, usarDeseos, usarLineas, usarPrecioDeCarta, usarQuiero, valorDeCopia } from '../datos/coleccion'
import { ESTADOS, ESTADO_POR_DEFECTO, IDIOMAS, estadoDe, euros, idiomaDe } from '../../../js/cardmarket.js'
import { nombreDeCarta } from '../../../js/catalogo-series.js'
import { rarezaDeCarta } from '../../../js/rarezas-nombres.js'
import { candidatosDeRuta, elegirCartaDeRuta, rutaDeCarta, slugDeIlustrador } from '../../../js/carta-ruta.js'
import { cartasPorIds } from '../../../js/mi-coleccion/datos.js'
import { quienDaEsta } from '../../../js/mi-coleccion/cambios.js'
import { seriesDisponibles, serieDe, valorDeFila } from '../../../js/carta-historial.js'
import { nombreDeVariante, variantesDeCarta } from '../../../js/mi-coleccion/variantes.js'

const COLOR_TIPO = { Fire: '#c2410c', Water: '#1d6fb8', Grass: '#2f8f4a', Lightning: '#b98a06', Psychic: '#7c3aed', Fighting: '#9a4a1f', Darkness: '#2c3e50', Metal: '#64748b', Fairy: '#c0478a', Dragon: '#8a6d1d', Colorless: '#6b7785' }
// El catálogo trae unos tipos en inglés y otros en español.
Object.assign(COLOR_TIPO, { Fuego: COLOR_TIPO.Fire, Agua: COLOR_TIPO.Water, Planta: COLOR_TIPO.Grass, Rayo: COLOR_TIPO.Lightning, 'Psíquica': COLOR_TIPO.Psychic, 'Psíquico': COLOR_TIPO.Psychic, Lucha: COLOR_TIPO.Fighting, Oscura: COLOR_TIPO.Darkness, 'Metálica': COLOR_TIPO.Metal, Hada: COLOR_TIPO.Fairy, 'Dragón': COLOR_TIPO.Dragon, Incolora: COLOR_TIPO.Colorless })
export const colorDeCarta = (c) => COLOR_TIPO[c?.types?.[0]] || '#2b6a93'

export { usarAbrir } from '../piezas/abrir'

// LA CARTA EN GRANDE, una de las de la fila: `k` es su sitio y `pos`, dónde está el dedo. Todas
// llevan la misma cuenta, así que al pasar no se cambia ninguna foto: la de al lado ya estaba.
function Grande({ carta, k, i, i0, pos, p, tira, tx, baja, g, base, desde, W, H, X, Y, paso, enfocada }) {
  const st = useAnimatedStyle(() => {
    const mio = k === i, q = k - pos.value
    const o = (k === i0 && desde) || { x: X, y: Y + 60, w: W * 0.9 }
    const lejos = Math.min(1, Math.abs(q))
    const e = interpolate(p.value, [0, 1], [o.w / W, 1]) * (1 - (mio ? Math.min(tira.value, 300) / 1100 : 0)) * (1 - lejos * 0.12)
    const cx = interpolate(p.value, [0, 1], [o.x + o.w / 2, X + W / 2]) + q * paso, cy = interpolate(p.value, [0, 1], [o.y + o.w / PROPORCION / 2, Y + H / 2])
    const r = g.sensor.value, l = (mio ? Math.min(1, p.value) * (1 - lejos) : 0) * (tira.value > 2 ? 0 : 1)
    if (r.pitch && !base.value) base.value = { x: r.pitch, y: r.roll }
    const b = base.value || { x: r.pitch || 0, y: r.roll || 0 }
    const gx = Math.max(-0.22, Math.min(0.22, ((r.pitch || 0) - b.x) * 0.5)) * l, gy = Math.max(-0.26, Math.min(0.26, ((r.roll || 0) - b.y) * 0.5)) * l
    return { opacity: mio ? (k === i0 && desde ? 1 : p.value) : p.value > 0.98 && tira.value < 2 ? 1 : 0, transform: [{ translateX: cx - W / 2 + (mio ? tx.value * 0.7 : 0) }, { translateY: cy - H / 2 + (mio ? tira.value : 0) - baja.value * (p.value > 0.98 ? 1 : 0) }, { perspective: 900 }, { scale: e }, { rotateX: `${-gx}rad` }, { rotateY: `${gy - Math.max(-1, Math.min(1, q)) * 0.5}rad` }] }
  })
  const brillo = useAnimatedStyle(() => { const r = g.sensor.value, b = base.value || { x: 0, y: 0 }; const d = Math.max(-1, Math.min(1, ((r.roll || 0) - b.y) * 2.4)); return { opacity: 0.16 + Math.abs(d) * 0.3, transform: [{ translateX: d * W * 0.9 }, { rotate: '18deg' }] } })
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: W, height: H, borderRadius: W * 0.045, boxShadow: '0 18px 40px rgba(0,0,0,.45)' }, st]}>
    {carta && <Foto carta={carta} ancho={W} calidad="high" prioridad={enfocada ? 'high' : 'normal'} />}
    {enfocada && <View style={{ position: 'absolute', inset: 0, borderRadius: W * 0.045, overflow: 'hidden' }}><Animated.View style={[{ position: 'absolute', top: -H * 0.2, left: W * 0.2, width: W * 0.6, height: H * 1.4 }, brillo]}><LinearGradient colors={['#ffffff00', '#ffffffaa', '#ffffff00']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ flex: 1 }} /></Animated.View></View>}
  </Animated.View>
}
export default function Carta({ route, navigation }) {
  const { desde, ruta } = route.params
  const t = usarTema()
  const s = useSafeAreaInsets()
  const { width, height } = useWindowDimensions()
  const [{ L, i: i0 }] = useState(() => vecinasDe({ id: route.params.id, market: route.params.market, ...route.params.carta }))
  const [i, setI] = useState(i0)
  const id = L[i].id, market = L[i].market || 'WEST'
  const previa = L[i].name || L[i].name_es || L[i].name_en ? L[i] : undefined
  const carta = useQuery({ queryKey: ['carta', market, id || ruta], initialData: previa, initialDataUpdatedAt: 0, staleTime: 864e5, queryFn: async () => {
    if (id) return (await cartasPorIds([id], market)).get(id) || null
    const c = candidatosDeRuta(`/carta/${ruta}`)
    return elegirCartaDeRuta([...(await cartasPorIds(c)).values()]) || null
  } }).data
  const W = Math.min(width * 0.7, (height * 0.46) * PROPORCION), H = W / PROPORCION
  const X = (width - W) / 2, Y = s.top + 58, paso = width * 0.86
  const p = useSharedValue(0) // 0 en su miniatura, 1 aquí
  const tira = useSharedValue(0) // lo que se ha bajado con el dedo
  const baja = useSharedValue(0) // lo que se ha desplazado el contenido
  const tx = useSharedValue(0)
  const pos = useSharedValue(i0) // por qué carta vamos, con decimales mientras se arrastra
  const de = useSharedValue(i0)
  const act = useSharedValue(i0) // de cuál es el texto que hay debajo
  const rollo = useRef(null)
  useEffect(() => { p.value = withSpring(1, { damping: 21, stiffness: 210, mass: 0.9 }) }, [])
  useLayoutEffect(() => { act.value = i }, [i])
  const irse = () => navigation.goBack()
  const cerrar = () => { vibrar(); p.value = withTiming(0, { duration: desde ? 240 : 180 }, () => scheduleOnRN(irse)) }
  useEffect(() => navigation.addListener('beforeRemove', (e) => { if (p.value > 0.02 && e.data.action.type === 'GO_BACK') { e.preventDefault(); p.value = withTiming(0, { duration: 220 }, () => scheduleOnRN(navigation.dispatch, e.data.action)) } }), [navigation])
  const lista = useAnimatedScrollHandler((e) => { baja.value = e.contentOffset.y })
  const nativo = Gesture.Native()
  const dedo = Gesture.Pan().activeOffsetY(14).failOffsetX([-24, 24]).simultaneousWithExternalGesture(nativo)
    .onUpdate((e) => { if (baja.value <= 0) { tira.value = Math.max(0, e.translationY); tx.value = e.translationX } })
    .onEnd((e) => { if (tira.value > 120 || (tira.value > 30 && e.velocityY > 900)) scheduleOnRN(cerrar); else { tira.value = withSpring(0, { damping: 20, stiffness: 240 }); tx.value = withSpring(0) } })
  const pasar = (n) => { if (n === i) return; vibrar('toque'); rollo.current?.scrollTo({ y: 0, animated: false }); setI(n) }
  const ultima = L.length - 1
  const lado = Gesture.Pan().enabled(ultima > 0).activeOffsetX([-14, 14]).failOffsetY([-18, 18])
    .onStart(() => { de.value = Math.round(pos.value) })
    .onUpdate((e) => { const q = de.value - e.translationX / paso; pos.value = q < 0 ? q * 0.3 : q > ultima ? ultima + (q - ultima) * 0.3 : q })
    .onEnd((e) => { const n = Math.max(0, Math.min(ultima, de.value + (e.translationX < -64 || e.velocityX < -600 ? 1 : e.translationX > 64 || e.velocityX > 600 ? -1 : 0))); pos.value = withSpring(n, { damping: 24, stiffness: 230, overshootClamping: true }); scheduleOnRN(pasar, n) })
  // Dos toques: a Quiero, con su corazón. Vale también si el segundo cae cuando aún se abría.
  const yo = usarYo(); const { data: deseos } = usarDeseos(); const quiero = usarQuiero()
  const late = useSharedValue(0)
  const laQuiero = () => { if (!yo) return navigation.navigate('Entrar'); if (!carta) return; vibrar('bien'); late.value = 0; late.value = withSequence(withSpring(1, { damping: 9, stiffness: 260 }), withDelay(220, withTiming(0, { duration: 200 }))); if (!(deseos || []).some((d) => d.card_id === carta.id)) quiero.mutate({ carta }) }
  const [recien, setRecien] = useState(Boolean(desde)); const [mandar, setMandar] = useState(false)
  const alDos = useRef(null); alDos.current = () => { setRecien(false); laQuiero(); if (yo) setTimeout(cerrar, 640) }
  useEffect(() => { const r = setTimeout(() => setRecien(false), ES_RECIENTE); const q = alSegundoToque(() => alDos.current()); return () => { clearTimeout(r); q() } }, [])
  const dos = Gesture.Tap().numberOfTaps(2).onEnd((_, bien) => { if (bien) scheduleOnRN(laQuiero) })
  const amor = useAnimatedStyle(() => ({ opacity: Math.min(1, late.value * 1.4), transform: [{ scale: 0.4 + late.value * 0.6 }] }))
  const g = useAnimatedSensor(SensorType.ROTATION, { interval: 33 })
  const base = useSharedValue(null)
  const fondo = useAnimatedStyle(() => ({ opacity: Math.min(1, p.value) * (1 - Math.min(tira.value, 260) / 420) }))
  const texto = useAnimatedStyle(() => ({ opacity: interpolate(p.value, [0.55, 1], [0, 1], 'clamp') * (1 - Math.min(tira.value, 160) / 200) * Math.max(0, 1 - Math.abs(pos.value - act.value) * 2.4), transform: [{ translateY: interpolate(p.value, [0.4, 1], [46, 0], 'clamp') + tira.value * 0.6 }] }))
  const c = colorDeCarta(carta)
  return (
    <Seccion value="Colección">
      <Animated.View style={[{ position: 'absolute', inset: 0, backgroundColor: t.fondo }, fondo]}><Animated.View key={c} entering={FadeIn.duration(260)}><LinearGradient colors={[`${c}${t.oscuro ? 'cc' : '77'}`, `${c}00`]} style={{ height: height * 0.62 }} /></Animated.View></Animated.View>
      <GestureDetector gesture={dedo}>
        <View style={{ flex: 1 }}>
          <GestureDetector gesture={nativo}>
            <Animated.ScrollView ref={rollo} onScroll={lista} scrollEventThrottle={16} bounces={false} overScrollMode="never" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: s.bottom + 110 }}>
              <GestureDetector gesture={Gesture.Race(lado, dos)}><View accessible accessibilityLabel={`${carta ? nombreDeCarta(carta) : 'Carta'}${ultima ? `, ${i + 1} de ${L.length}` : ''}`} accessibilityActions={ultima ? [{ name: 'increment' }, { name: 'decrement' }] : undefined} accessibilityRole={ultima ? 'adjustable' : 'image'}
                onAccessibilityAction={(e) => { const n = Math.max(0, Math.min(ultima, i + (e.nativeEvent.actionName === 'increment' ? 1 : -1))); pos.value = n; pasar(n) }} style={{ height: Y + H + 18 }} /></GestureDetector>
              <Animated.View style={texto}>{carta ? <Contenido key={`${carta.id}|${market}`} carta={carta} market={market} /> : <View style={{ padding: M, gap: 12 }}><Silueta alto={30} ancho={200} /><Silueta alto={46} ancho={150} /></View>}</Animated.View>
            </Animated.ScrollView>
          </GestureDetector>
          {[i - 1, i, i + 1].map((k) => (L[k] ? <Grande key={k} {...{ k, i, i0, pos, p, tira, tx, baja, g, base, desde, W, H, X, Y, paso }} enfocada={k === i} carta={k === i ? carta || previa : L[k]} /> : null))}
          <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, right: 0, top: Y, height: H, alignItems: 'center', justifyContent: 'center' }, amor]}><Icono nombre="heartLleno" tamano={120} color="#f472b6" /></Animated.View>
        </View>
      </GestureDetector>
      <Animated.View style={[{ position: 'absolute', top: s.top + 4, left: 8, right: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, fondo]}>
        <Redondo icono="chevronDown" nombre="Cerrar" onPress={cerrar} />
        {ultima > 0 && <Texto tipo="chico" color="#fff" estilo={{ paddingHorizontal: 13, paddingVertical: 6, borderRadius: 15, overflow: 'hidden', backgroundColor: 'rgba(0,0,0,.34)', fontFamily: 'Inter_600SemiBold' }}>{i + 1} de {L.length}</Texto>}
        {carta ? <Redondo icono="share" nombre="Compartir" onPress={() => setMandar(true)} /> : <View style={{ width: 46 }} />}
      </Animated.View>
      {carta && <Pie carta={carta} market={market} estilo={fondo} donde={{ x: X, y: Y, w: W }} />}
      {carta && <Hoja abierta={mandar} alCerrar={() => setMandar(false)} titulo="Compartir"><View style={{ flexDirection: 'row', gap: 12, paddingHorizontal: M }}>{[['instagram', 'A tu historia', '#d9488b', () => navigation.navigate('Historia', { que: 'carta', carta, set: carta.tcg_sets ? nombreSet(carta.tcg_sets) : '' })], ['share', 'Mandar el enlace', '#1d6fb8', () => Share.share({ message: `${nombreDeCarta(carta)} en PokeDoc: ${WEB}${rutaDeCarta(carta)}` }).catch(() => {})]].map(([icono, texto, color, ir]) => <Toque key={texto} vibra="toque" onPress={() => { setMandar(false); setTimeout(ir, 230) }} estilo={{ flex: 1, height: 120, borderRadius: 24, padding: 16, justifyContent: 'space-between', backgroundColor: color }}><Icono nombre={icono} tamano={32} color="#fff" /><Texto tipo="fuerte" color="#fff">{texto}</Texto></Toque>)}</View></Hoja>}
      {recien && <Pressable accessible={false} onPressIn={() => alDos.current()} style={{ position: 'absolute', inset: 0 }} />}
    </Seccion>
  )
}
export const Redondo = ({ icono, nombre, onPress }) => <Toque accessibilityLabel={nombre} hunde={0.88} onPress={onPress} estilo={{ width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,.34)' }}><Icono nombre={icono} tamano={24} color="#fff" /></Toque>

const IDIOMA_CLAVE = 'pd-app-idioma'
export const idiomaGuardado = (market) => (market === 'JP' ? 'ja' : globalThis.localStorage?.getItem(IDIOMA_CLAVE) || 'es')
function Contenido({ carta, market }) {
  const t = usarTema()
  const { width } = useWindowDimensions()
  const [idioma, setIdioma] = useState(() => idiomaGuardado(market))
  const [leido, setLeido] = useState(null)
  const precios = usarPrecioDeCarta(carta.id)
  const valor = precios.data ? valorDeCopia({ card_id: carta.id, idioma, variante: 'normal', cantidad: 1 }, precios.data) : null
  const historia = useQuery({ queryKey: ['historia', carta.id], staleTime: 36e5, queryFn: async () => { const { data, error } = await supabase.from('tcg_card_history').select('*').eq('card_id', carta.id).order('dia').limit(1000); if (error) throw error; return data } })
  const puntos = useMemo(() => { const F = historia.data || []; const s = seriesDisponibles(F, idioma)[0]; return s && s !== 'tp' && s !== 'm30' ? serieDe(F, (f) => valorDeFila(f, s)).slice(-180) : [] }, [historia.data, idioma])
  const c = puntos.length > 1 ? puntos.at(-1).valor - puntos[0].valor : 0
  const { data: lineas } = usarLineas()
  const mias = (lineas || []).filter((l) => l.card_id === carta.id && (l.market || 'WEST') === market)
  const cambiar = usarCambiarLinea()
  const nav = useNavegar(); const { sets } = usarSets(market); const setSuyo = sets.find((x) => x.id === carta.set_id)
  const de = (l) => (precios.data ? valorDeCopia({ card_id: carta.id, idioma: l, variante: 'normal', cantidad: 1 }, precios.data) : null)
  const lenguas = market === 'JP' ? ['ja', 'ko', 'zh'] : ['es', 'en', 'de', 'fr', 'it']
  const dan = useQuery({ queryKey: ['dan', carta.id], queryFn: () => quienDaEsta(carta.id), staleTime: 60_000, retry: false })
  const [editar, setEditar] = useState(null)
  return (
    <View>
      <View style={{ paddingHorizontal: M, alignItems: 'center', gap: 4 }}>
        <Texto tipo="grande" centro>{nombreDeCarta(carta)}</Texto>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Rareza valor={rarezaDeCarta(carta)} tamano={18} /><Texto tipo="chico" color="medio" centro>{[rarezaDeCarta(carta), carta.local_id && `${carta.local_id}${carta.tcg_sets?.card_count_official ? `/${carta.tcg_sets.card_count_official}` : ''}`].filter(Boolean).join(' · ')}</Texto></View>
      </View>
      {/* El precio de cada idioma, a la vista: se toca uno y la gráfica es la suya. */}
      <View style={{ marginHorizontal: M, marginTop: 16, borderRadius: 26, overflow: 'hidden', backgroundColor: t.caja }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 18, paddingTop: 16 }}><View style={{ flex: 1 }}><Texto tipo="chico" color="medio">{leido ? new Date(`${leido.dia}T12:00`).toLocaleDateString('es-ES', { day: 'numeric', month: 'long' }) : `La más barata en ${idiomaDe(idioma).nombre.toLowerCase()}`}</Texto>{precios.isPending ? <Silueta alto={42} ancho={140} radio={10} /> : <Texto tipo="cifra">{valor || leido ? euros(leido?.valor ?? valor) : 'Sin precio'}</Texto>}</View>
          {!leido && puntos.length > 1 && Math.abs(c) >= 0.01 && <View style={{ alignItems: 'flex-end', paddingBottom: 6 }}><Texto tipo="fuerte" color={c >= 0 ? 'bien' : 'mal'}>{c >= 0 ? '▲' : '▼'} {euros(Math.abs(c))}</Texto><Texto tipo="nota" color="medio">en {puntos.length} días</Texto></View>}</View>
        {puntos.length > 2 && <View style={{ marginTop: 6 }}><Grafica puntos={puntos} suelo={0.16} ancho={width - 2 * M} alto={104} color={c >= 0 ? t.bien : t.mal} alLeer={setLeido} /></View>}
        <View style={{ flexDirection: 'row', gap: 6, padding: 10, paddingTop: 12 }}>{lenguas.map((l) => { const si = l === idioma, v = de(l); return <Toque key={l} vibra="toque" accessibilityLabel={`${idiomaDe(l).nombre}: ${v ? euros(v) : 'sin precio'}`} accessibilityState={{ selected: si }} onPress={() => { setIdioma(l); if (market !== 'JP') globalThis.localStorage?.setItem(IDIOMA_CLAVE, l) }} estilo={{ flex: 1, paddingVertical: 9, borderRadius: 16, alignItems: 'center', gap: 5, backgroundColor: si ? t.cajaAlta : 'transparent', borderWidth: 2, borderColor: si ? '#e4b44a' : 'transparent' }}><Bandera idioma={l} ancho={26} /><Texto tipo="nota" color={v ? 'texto' : 'tenue'} numberOfLines={1} adjustsFontSizeToFit estilo={{ fontFamily: 'Inter_600SemiBold', fontSize: 11.5 }}>{v ? (v >= 1000 ? `${num(Math.round(v))} €` : euros(v)) : '—'}</Texto></Toque> })}</View>
      </View>
      {mias.length > 0 && <><Tramo titulo="Las tuyas" />{mias.map((l) => <Fila key={l.id} onPress={() => setEditar(l)} izquierda={<Bandera idioma={l.idioma} ancho={34} />} titulo={l.gradeo || `${estadoDe(l.estado)?.nombre || 'Sin estado'}`} debajo={[l.variante && l.variante !== 'normal' && nombreDeVariante(l.variante), l.cambio > 0 && `Das ${l.cambio}`].filter(Boolean).join(' · ')}
        derecha={<View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 24, backgroundColor: t.caja }}><Paso icono={l.cantidad > 1 ? 'minus' : 'trash'} nombre="Quitar una" onPress={() => cambiar.mutate({ id: l.id, cantidad: l.cantidad - 1 })} /><Texto tipo="fuerte" estilo={{ minWidth: 20, textAlign: 'center' }}>{l.cantidad}</Texto><Paso icono="plus" nombre="Añadir otra" onPress={() => cambiar.mutate({ id: l.id, cantidad: l.cantidad + 1 })} /></View>} />)}</>}
      {dan.data?.length > 0 && <><Tramo titulo="Quién la da" />{dan.data.slice(0, 8).map((f, i) => <QuienDa key={i} f={f} />)}</>}
      <Tramo titulo="La carta" />
      <View style={{ marginHorizontal: M, borderRadius: 24, overflow: 'hidden', backgroundColor: t.caja }}>
        <Toque hunde={0.985} onPress={() => nav.navigate('Expansion', { id: carta.set_id, market, set: setSuyo })} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, height: 76 }}>{setSuyo && <Image source={logosDe(setSuyo)[0]} style={{ width: 92, height: 46 }} contentFit="contain" cachePolicy="memory-disk" />}<View style={{ flex: 1 }}><Texto tipo="fuerte" numberOfLines={1}>{carta.tcg_sets ? nombreSet(carta.tcg_sets) : carta.set_id}</Texto><Texto tipo="nota" color="medio">{[carta.tcg_sets?.tcg_online_code, (carta.tcg_sets?.release_date || '').slice(0, 4)].filter(Boolean).join(' · ')}</Texto></View><Icono nombre="chevronRight" tamano={18} color="tenue" /></Toque>
        <View style={{ flexDirection: 'row', borderTopWidth: 1, borderColor: t.raya }}>{[carta.types?.length && [<View key="e" style={{ flexDirection: 'row', gap: 4 }}>{carta.types.map((x) => <Energia key={x} tipo={x} tamano={26} />)}</View>, carta.types.map(tipoEs).join(', ')], [<Rareza key="r" valor={rarezaDeCarta(carta)} tamano={24} />, rarezaDeCarta(carta) || 'Sin rareza'], [<Icono key="n" nombre="hash" tamano={24} color="medio" />, `Número ${carta.local_id}`]].filter(Boolean).map(([d, x], k) => <View key={k} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 7, paddingVertical: 14, paddingHorizontal: 6, borderLeftWidth: k ? 1 : 0, borderColor: t.raya }}><View style={{ height: 26, justifyContent: 'center' }}>{d}</View><Texto tipo="nota" color="medio" centro numberOfLines={2}>{x}</Texto></View>)}</View>
        {carta.illustrator && <Toque hunde={0.985} onPress={() => nav.navigate('Ilustrador', { nombre: carta.illustrator, slug: slugDeIlustrador(carta.illustrator) })} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, height: 60, borderTopWidth: 1, borderColor: t.raya }}><Icono nombre="palette" tamano={22} color="medio" /><View style={{ flex: 1 }}><Texto tipo="fuerte" numberOfLines={1}>{carta.illustrator}</Texto></View><Texto tipo="nota" color="medio">Sus cartas</Texto><Icono nombre="chevronRight" tamano={18} color="tenue" /></Toque>}
      </View>
      <EditarCopia linea={editar} alCerrar={() => setEditar(null)} />
    </View>
  )
}
function QuienDa({ f }) {
  const nav = useNavegar()
  return <Fila izquierda={<Avatar perfil={{ ...f, id: f.user_id }} tamano={44} />} titulo={nombreDe(f)} debajo={[idiomaDe(f.idioma)?.nombre, estadoDe(f.estado)?.nombre].filter(Boolean).join(' · ')} onPress={() => nav.navigate('Persona', { username: f.username, id: f.user_id })} />
}
import { useNavigation as useNavegar } from '@react-navigation/native'
const Paso = ({ icono, nombre, onPress }) => <Toque accessibilityLabel={nombre} vibra="toque" hunde={0.85} onPress={onPress} estilo={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Icono nombre={icono} tamano={19} color="medio" /></Toque>
function Pie({ carta, market, estilo, donde }) {
  const t = usarTema()
  const s = useSafeAreaInsets()
  const nav = useNavegar()
  const yo = usarYo()
  const { data: deseos } = usarDeseos()
  const deseo = (deseos || []).find((d) => d.card_id === carta.id)
  const quiero = usarQuiero(); const cambiar = usarCambiarLinea(); const anadirYa = usarAnadir()
  const { data: lineas } = usarLineas(); const suyas = (lineas || []).filter((l) => l.card_id === carta.id && (l.market || 'WEST') === market); const mia = suyas.find((l) => l.cambio > 0) || suyas[0]; const doy = suyas.some((l) => l.cambio > 0)
  const gira = useSharedValue(1); const vuelta = useAnimatedStyle(() => ({ transform: [{ rotate: `${gira.value * 180}deg` }] }))
  const [anadir, setAnadir] = useState(false)
  const con = (fn) => () => (yo ? fn() : nav.navigate('Entrar'))
  const late = useSharedValue(1)
  const corazon = useAnimatedStyle(() => ({ transform: [{ scale: late.value }] }))
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, right: 0, bottom: 0 }, estilo]}>
      <LinearGradient colors={[`${t.fondo}00`, t.fondo]} style={{ height: 26 }} />
      <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: M, paddingBottom: s.bottom + 12, backgroundColor: t.fondo }}>
        <Toque accessibilityLabel={deseo ? 'Quitar de Quiero' : 'La quiero'} accessibilityState={{ selected: Boolean(deseo) }} vibra="golpe" onPress={con(() => { late.value = 0.6; late.value = withSpring(1, { damping: 7, stiffness: 320 }); quiero.mutate({ carta, deseo }) })} estilo={{ width: 56, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', backgroundColor: deseo ? '#f472b62e' : t.caja }}><Animated.View style={corazon}><Icono nombre="heart" tamano={24} color={deseo ? '#f472b6' : 'texto'} /></Animated.View></Toque>
        <Toque accessibilityLabel={doy ? 'Ya no la doy' : 'La doy para cambiar'} accessibilityState={{ selected: doy }} vibra="golpe" onPress={con(() => { gira.value = 0; gira.value = withSpring(1, { damping: 12, stiffness: 160 }); if (mia) cambiar.mutate({ id: mia.id, cambio: doy ? 0 : 1 }); else anadirYa.mutate({ carta, card_id: carta.id, idioma: idiomaGuardado(market), estado: ESTADO_POR_DEFECTO, variante: 'normal', cantidad: 1, cambio: 1 }); avisar(doy ? 'Ya no la das' : 'En lo que das') })} estilo={{ width: 56, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', backgroundColor: doy ? '#e4b44a2e' : t.caja }}><Animated.View style={vuelta}><Icono nombre="arrowLeftRight" tamano={24} color={doy ? '#e4b44a' : 'texto'} /></Animated.View></Toque>
        <Boton texto={mia ? 'Añadir otra' : 'La tengo'} icono="plus" vibra="golpe" onPress={con(() => setAnadir(true))} estilo={{ flex: 1, minHeight: 54, borderRadius: 27 }} />
      </View>
      <Anadir abierta={anadir} alCerrar={() => setAnadir(false)} carta={carta} market={market} donde={donde} />
    </Animated.View>
  )
}
const Grupo = ({ titulo, children }) => <View style={{ gap: 10, marginBottom: 20 }}><Texto tipo="chico" color="medio" estilo={{ paddingHorizontal: M }}>{titulo}</Texto><Deslizable contentContainerStyle={{ gap: 8, paddingHorizontal: M }}>{children}</Deslizable></View>
export function Copia({ v, poner, carta, sinCantidad }) {
  const t = usarTema()
  const versiones = useMemo(() => variantesDeCarta(carta || {}), [carta])
  return (
    <View>
      <Grupo titulo="Idioma">{IDIOMAS.filter((i) => idiomasDe(carta?.market || v.market).includes(i.id)).map((i) => <Toque key={i.id} accessibilityLabel={i.nombre} accessibilityState={{ selected: v.idioma === i.id }} vibra="toque" onPress={() => poner({ idioma: i.id })} estilo={{ width: 58, height: 52, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: t.caja, borderWidth: 2, borderColor: v.idioma === i.id ? '#e4b44a' : 'transparent' }}><Bandera idioma={i.id} ancho={32} /></Toque>)}</Grupo>
      <Grupo titulo={`Estado · ${estadoDe(v.estado)?.que || ''}`}>{ESTADOS.map((e) => <Ficha key={e.id} texto={e.id} puesta={v.estado === e.id} onPress={() => poner({ estado: e.id })} />)}</Grupo>
      {versiones.length > 1 && <Grupo titulo="Versión">{versiones.map((x) => { const id = typeof x === 'string' ? x : x.id || x.nuestro; return <Ficha key={id} texto={nombreDeVariante(id)} puesta={(v.variante || 'normal') === id} onPress={() => poner({ variante: id })} /> })}</Grupo>}
      {!sinCantidad && <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: M, marginBottom: 6 }}><Texto tipo="fuerte">Cuántas</Texto><View style={{ flexDirection: 'row', alignItems: 'center', borderRadius: 26, backgroundColor: t.caja }}><Paso icono="minus" nombre="Una menos" onPress={() => poner({ cantidad: Math.max(1, v.cantidad - 1) })} /><Texto tipo="titulo" estilo={{ minWidth: 34, textAlign: 'center' }}>{v.cantidad}</Texto><Paso icono="plus" nombre="Una más" onPress={() => poner({ cantidad: Math.min(999, v.cantidad + 1) })} /></View></View>}
    </View>
  )
}
function Anadir({ abierta, alCerrar, carta, market, donde }) {
  const anadir = usarAnadirVolando()
  const [v, setV] = useState({ idioma: idiomaGuardado(market), estado: ESTADO_POR_DEFECTO, variante: 'normal', cantidad: 1 })
  useEffect(() => { if (abierta) setV((x) => ({ ...x, cantidad: 1, variante: (() => { const L = variantesDeCarta(carta); const a = L[0]; return (typeof a === 'string' ? a : a?.id || a?.nuestro) || 'normal' })() })) }, [abierta])
  return <Hoja abierta={abierta} alCerrar={alCerrar} titulo={`Añadir ${nombreDeCarta(carta)}`} pie={<Boton ancho texto="Añadir" vibra={null} onPress={() => { alCerrar(); setTimeout(() => anadir({ carta, card_id: carta.id, ...v }, donde), 230) }} />}><Copia v={v} carta={carta} poner={(c) => setV((x) => ({ ...x, ...c }))} /></Hoja>
}
function EditarCopia({ linea, alCerrar }) {
  const cambiar = usarCambiarLinea()
  const [v, setV] = useState(linea || {})
  useEffect(() => { if (linea) setV(linea) }, [linea])
  const guardar = () => { cambiar.mutate({ id: linea.id, idioma: v.idioma, estado: v.estado, cantidad: v.cantidad, cambio: Math.min(v.cambio || 0, v.cantidad) }); alCerrar() }
  return <Hoja abierta={Boolean(linea)} alCerrar={alCerrar} titulo="Esta copia" pie={<Boton ancho texto="Guardar" onPress={guardar} />}><Copia v={{ ...v, cantidad: v.cantidad || 1 }} poner={(c) => setV((x) => ({ ...x, ...c }))} /><View style={{ paddingHorizontal: M, marginTop: 14 }}><Boton ancho suave icono="gift" texto={v.cambio > 0 ? 'Ya no la doy' : 'La doy para cambiar'} onPress={() => setV((x) => ({ ...x, cambio: x.cambio > 0 ? 0 : 1 }))} /></View></Hoja>
}
