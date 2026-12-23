// Las hojas de un álbum: giran sobre el lomo con el dedo, como las de verdad. La de debajo ya
// está pintada, y todo el giro va en el hilo de la pantalla.
import { useEffect, useRef } from 'react'
import { View } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'

export function Hojear({ n, i, alCambiar, hoja, ancho, alto, junto, estilo }) {
  const pos = useSharedValue(i), de = useSharedValue(i)
  const va = useRef(i)
  // Si la página la cambia otro (la hoja de «Las páginas»), una seguida gira y un salto no.
  useEffect(() => { if (va.current === i) return; const lejos = Math.abs(va.current - i) > 1; va.current = i; pos.value = lejos ? i : withTiming(i, { duration: 420 }) }, [i])
  const ir = (k) => { if (k === va.current) return; va.current = k; alCambiar(k) }
  const dedo = Gesture.Pan().activeOffsetX([-12, 12]).failOffsetY([-20, 20])
    .onStart(() => { de.value = Math.round(pos.value) })
    .onUpdate((e) => { const q = de.value - e.translationX / (ancho * 0.92); pos.value = q < 0 ? q * 0.15 : q > n - 1 ? n - 1 + (q - n + 1) * 0.15 : q })
    .onEnd((e) => { const k = Math.max(0, Math.min(n - 1, de.value + (e.translationX < -70 || e.velocityX < -500 ? 1 : e.translationX > 70 || e.velocityX > 500 ? -1 : 0))); pos.value = withTiming(k, { duration: 260 }); scheduleOnRN(ir, k) })
  return <GestureDetector gesture={junto ? Gesture.Race(junto, dedo) : dedo}><View style={estilo} collapsable={false}>
    {[i + 1, i, i - 1].map((k) => (k >= 0 && k < n ? <Una key={k} k={k} pos={pos} orden={n - k} ancho={ancho} alto={alto}>{hoja(k)}</Una> : null))}
  </View></GestureDetector>
}
function Una({ k, pos, orden, ancho, alto, children }) {
  // `d`: cuánto se ha pasado esta hoja, de 0 (plana) a 1 (al otro lado del lomo).
  const st = useAnimatedStyle(() => { const d = Math.max(-0.2, Math.min(1, pos.value - k)); return { opacity: d > 0.985 || pos.value - k < -1.02 ? 0 : 1, transform: [{ perspective: 1500 }, { rotateY: `${-Math.max(0, d) * 96}deg` }, { skewY: `${-Math.max(0, d) * (1 - Math.max(0, d)) * 14}deg` }] } })
  const luz = useAnimatedStyle(() => { const d = Math.max(0, Math.min(1, pos.value - k)); return { opacity: d * 0.9 } })
  const sombra = useAnimatedStyle(() => { const f = Math.max(0, Math.min(1, k - pos.value)); return { opacity: f > 0 ? 0.12 + f * 0.4 : 0 } })
  return <Animated.View style={[{ position: 'absolute', zIndex: orden, width: ancho, height: alto, transformOrigin: 'left' }, st]}>{children}
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', inset: 0, borderRadius: 20, overflow: 'hidden' }, luz]}><LinearGradient colors={['rgba(0,0,0,.65)', 'rgba(0,0,0,.05)', 'rgba(255,255,255,.22)', 'rgba(0,0,0,.35)']} locations={[0, 0.5, 0.82, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ flex: 1 }} /></Animated.View>
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', inset: 0, borderRadius: 20, backgroundColor: '#000' }, sombra]} />
  </Animated.View>
}
