// Lo que se pinta por encima de todo cuando lo pide base/escena.js. Mientras no pasa nada, nada.
import { useEffect, useRef, useState } from 'react'
import { Modal, Platform, Pressable, View, useWindowDimensions } from 'react-native'
import { FullWindowOverlay } from 'react-native-screens'
import { Image } from 'expo-image'
import { LinearGradient } from 'expo-linear-gradient'
import Animated, { Easing, FadeIn, FadeInDown, ZoomIn, interpolate, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { alPedirEscena } from '../base/escena'
import { usarTema } from '../base/tema'
import { icons } from '../../../js/icons.js'
import { Carta, PROPORCION } from './Carta'
import { Boton } from './base'
import { Icono } from './Icono'
import { num } from './bloques'
import { Texto } from './Texto'
import { vibrar } from './Toque'

// En el iPhone, la carta abierta es una ventana aparte: lo de encima también tiene que serlo.
const Encima = Platform.OS === 'ios' ? FullWindowOverlay : ({ children }) => <View pointerEvents="box-none" style={{ position: 'absolute', inset: 0, zIndex: 50 }}>{children}</View>

export function Escena() {
  const [vuelo, setVuelo] = useState(null), [asoma, setAsoma] = useState(false), [cola, setCola] = useState([])
  const n = useRef(0)
  useEffect(() => alPedirEscena((x) => {
    if (x.que === 'vuelo') setVuelo({ ...x, k: ++n.current })
    else if (x.que === 'asoma') setAsoma(x.si)
    else setCola((L) => [...L, { ...x, k: ++n.current }])
  }), [])
  return <>
    {(vuelo || asoma) && <Encima>{asoma && <Asoma />}{vuelo && <Vuelo key={vuelo.k} {...vuelo} fin={() => setVuelo((v) => (v?.k === vuelo.k ? null : v))} />}</Encima>}
    {cola[0] && !vuelo && <Fiesta key={cola[0].k} {...cola[0]} cerrar={() => setCola((L) => L.slice(1))} />}
  </>
}
// La mascota sale de detrás de la cabecera.
function Asoma() {
  const s = useSafeAreaInsets()
  const y = useSharedValue(-120)
  useEffect(() => { y.value = withSequence(withSpring(-8, { damping: 13, stiffness: 190 }), withDelay(620, withTiming(-125, { duration: 260 }))) }, [])
  const st = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }))
  return <View pointerEvents="none" style={{ position: 'absolute', top: s.top + 58, left: 0, right: 0, height: 118, overflow: 'hidden', alignItems: 'center' }}><Animated.View style={st}><Image source={require('../../recursos/mascota-saluda.webp')} style={{ width: 70, height: 111 }} contentFit="contain" /></Animated.View></View>
}
// La carta da una vuelta, vuela a tu colección y el número sube.
function Vuelo({ carta, desde, antes, cuantas, fin }) {
  const { width, height } = useWindowDimensions(); const s = useSafeAreaInsets(); const t = usarTema()
  const W = desde?.w || width * 0.5, H = W / PROPORCION, X = desde?.x ?? (width - W) / 2, Y = desde?.y ?? height * 0.24
  const px = width / 2, py = height - s.bottom - 124
  const p = useSharedValue(0), caja = useSharedValue(0), bota = useSharedValue(1)
  const [llego, setLlego] = useState(false)
  const alLlegar = () => { setLlego(true); vibrar('bien') }
  useEffect(() => {
    caja.value = withDelay(180, withSpring(1, { damping: 16, stiffness: 210 }))
    p.value = withTiming(1, { duration: 820, easing: Easing.inOut(Easing.cubic) }, () => { scheduleOnRN(alLlegar); bota.value = withSequence(withTiming(1.22, { duration: 110 }), withSpring(1, { damping: 8, stiffness: 260 })); caja.value = withDelay(1050, withTiming(0, { duration: 220 }, () => scheduleOnRN(fin))) })
  }, [])
  const donde = useAnimatedStyle(() => { const q = p.value; return { opacity: q > 0.97 ? 0 : 1, transform: [{ translateX: interpolate(q, [0, 1], [X, px - W / 2]) }, { translateY: interpolate(q, [0, 0.28, 1], [Y, Y - 26, py - H / 2]) }, { scale: interpolate(q, [0, 0.28, 1], [1, 1.04, 0.1]) }] } })
  const cara = useAnimatedStyle(() => ({ position: 'absolute', backfaceVisibility: 'hidden', transform: [{ perspective: 1100 }, { rotateY: `${p.value * 360}deg` }] }))
  const dorso = useAnimatedStyle(() => ({ position: 'absolute', backfaceVisibility: 'hidden', transform: [{ perspective: 1100 }, { rotateY: `${180 + p.value * 360}deg` }] }))
  const pild = useAnimatedStyle(() => ({ opacity: Math.min(1, caja.value), transform: [{ translateY: (1 - caja.value) * 90 }, { scale: bota.value }] }))
  return <View pointerEvents="none" style={{ position: 'absolute', inset: 0 }}>
    <Animated.View style={[{ position: 'absolute', left: 0, right: 0, bottom: s.bottom + 96, alignItems: 'center' }, pild]}><View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'center', gap: 11, height: 56, paddingHorizontal: 22, borderRadius: 28, backgroundColor: '#e4b44a', boxShadow: '0 12px 30px rgba(0,0,0,.4)' }}><Icono nombre="cards" tamano={24} color="#1a1204" /><Texto tipo="titulo" color="#1a1204">{num(antes + (llego ? cuantas : 0))}</Texto></View></Animated.View>
    <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: W, height: H }, donde]}>
      <Animated.View style={dorso}><Image source={require('../../recursos/dorso.webp')} style={{ width: W, height: H, borderRadius: W * 0.05 }} contentFit="cover" /></Animated.View>
      <Animated.View style={cara}><Carta carta={carta} ancho={W} calidad="high" prioridad="high" /></Animated.View>
    </Animated.View>
  </View>
}
// Un logro, un nivel o una expansión entera: la mascota baila y se cierra tocando.
const PAPEL = Array.from({ length: 26 }, (_, i) => ({ x: ((i * 37) % 100) / 100, d: (i * 83) % 700, g: i % 2 ? 1 : -1, c: ['#e4b44a', '#34b67f', '#f16da4', '#7cbae4', '#9d7bf5'][i % 5] }))
function Papelito({ x, d, g, c, alto, ancho }) {
  const v = useSharedValue(0)
  useEffect(() => { v.value = withDelay(d, withRepeat(withTiming(1, { duration: 2300 + d, easing: Easing.linear }), 2, false)) }, [])
  const st = useAnimatedStyle(() => ({ opacity: v.value > 0.86 || v.value === 0 ? 0 : 1, transform: [{ translateY: -20 + v.value * alto }, { translateX: Math.sin(v.value * 9) * 18 * g }, { rotate: `${v.value * 720 * g}deg` }] }))
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, left: x * ancho, width: 9, height: 14, borderRadius: 2, backgroundColor: c }, st]} />
}
function Fiesta({ titulo, texto, icono, color = '#e4b44a', xp, arriba, logo, cerrar }) {
  const t = usarTema(); const s = useSafeAreaInsets(); const { width, height } = useWindowDimensions()
  useEffect(() => { vibrar('bien'); const r = setTimeout(() => vibrar('golpe'), 320); return () => clearTimeout(r) }, [])
  return <Modal transparent visible statusBarTranslucent navigationBarTranslucent onRequestClose={cerrar} animationType="fade"><Pressable accessibilityLabel="Cerrar" onPress={cerrar} style={{ flex: 1, backgroundColor: 'rgba(5,10,16,.9)' }}>
    <LinearGradient pointerEvents="none" colors={[`${color}66`, `${color}00`]} style={{ position: 'absolute', left: 0, right: 0, top: 0, height: height * 0.62 }} />
    {PAPEL.map((x, i) => <Papelito key={i} {...x} alto={height} ancho={width} />)}
    <View pointerEvents="box-none" style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 30, paddingTop: s.top, paddingBottom: s.bottom }}>
      <Animated.View entering={ZoomIn.springify().damping(11)}><Image source={require('../../recursos/mascota-baila.webp')} style={{ width: 150, height: 272 }} contentFit="contain" /></Animated.View>
      {logo ? <Animated.View entering={FadeInDown.delay(160).springify()}><Image source={logo} style={{ width: width * 0.62, height: 84 }} contentFit="contain" /></Animated.View> : icons[icono] && <Animated.View entering={ZoomIn.delay(180).springify().damping(10)} style={{ width: 74, height: 74, borderRadius: 37, alignItems: 'center', justifyContent: 'center', backgroundColor: color, marginTop: -34 }}><Icono nombre={icono} tamano={38} color="#10151b" /></Animated.View>}
      {!!arriba && <Texto tipo="fuerte" color={color}>{arriba}</Texto>}
      <Animated.View entering={FadeIn.delay(240)} style={{ alignItems: 'center', gap: 6 }}><Texto tipo="cifra" color="#fff" centro estilo={{ fontSize: 34, lineHeight: 40 }}>{titulo}</Texto>{!!texto && <Texto color="#ffffffcc" centro>{texto}</Texto>}{xp > 0 && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 8, height: 42, paddingHorizontal: 18, borderRadius: 21, backgroundColor: '#ffffff24' }}><Icono nombre="zap" tamano={19} color="#fde047" /><Texto tipo="titulo" color="#fff">+{xp} XP</Texto></View>}</Animated.View>
      <Boton texto="¡Genial!" color="#fff" tinta="#10202c" onPress={cerrar} estilo={{ marginTop: 22, minWidth: 190 }} />
    </View>
  </Pressable></Modal>
}
