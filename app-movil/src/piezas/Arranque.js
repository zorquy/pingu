// Al abrir la app: el logo que ya estaba puesto se endereza, su azul llena la pantalla y se escribe
// PokeDoc. Dura poco más de un segundo, solo al abrirla de cero, y con un toque se salta. La app
// se monta debajo mientras tanto: no hace esperar.
import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, useWindowDimensions } from 'react-native'
import { StatusBar } from 'expo-status-bar'
import * as Inicial from 'expo-splash-screen'
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { LETRA } from '../base/tema'

const DURA = 1450, LADO = 118
let visto = false
const tramo = (t, a, d) => { 'worklet'; return Math.max(0, Math.min(1, (t - a) / d)) }
const suave = (x) => { 'worklet'; return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2 }
const muelle = (x, z, w) => { 'worklet'; return x <= 0 ? 0 : 1 - Math.exp(-z * w * x) * Math.cos(w * Math.sqrt(1 - z * z) * x) }
const LETRAS = [...'PokeDoc']

export function Arranque() {
  const [puesta, setPuesta] = useState(!visto)
  const { width, height } = useWindowDimensions()
  const t = useSharedValue(0) // en segundos
  useEffect(() => {
    Inicial.hideAsync().catch(() => {})
    if (visto) return
    visto = true
    // Un respiro para que lo de debajo se monte antes de empezar a mover nada.
    const r = setTimeout(() => { t.value = withTiming(DURA / 1000, { duration: DURA, easing: Easing.linear }, () => scheduleOnRN(setPuesta, false)) }, 90)
    const seguro = setTimeout(() => setPuesta(false), DURA + 1500)
    return () => { clearTimeout(r); clearTimeout(seguro) }
  }, [])
  const saltar = () => { cancelAnimation(t); setPuesta(false) }
  const R = Math.hypot(width, height) / 2 + 20
  const todo = useAnimatedStyle(() => { const f = suave(tramo(t.value, 1.08, 0.34)); return { opacity: 1 - f, transform: [{ scale: 1 + f * 0.08 }] } })
  const onda = useAnimatedStyle(() => ({ transform: [{ scale: Math.max(0.001, suave(tramo(t.value, 0.16, 0.46))) }] }))
  const logo = useAnimatedStyle(() => { const b = t.value < 0.08 ? 0 : muelle(t.value - 0.08, 0.38, 14); return { transform: [{ translateY: -28 * b }, { rotate: `${Math.sin(Math.min(1, t.value / 0.16) * Math.PI) * -10}deg` }, { scale: 1 + 0.14 * b }] } })
  if (!puesta) return null
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { zIndex: 99, backgroundColor: '#0b1219', overflow: 'hidden' }, todo]}>
      <StatusBar style="light" />
      <Pressable accessibilityLabel="PokeDoc" onPress={saltar} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View style={[{ position: 'absolute', width: R * 2, height: R * 2, borderRadius: R, backgroundColor: '#1e5175' }, onda]} />
        <Animated.Image source={require('../../recursos/arranque.png')} style={[{ width: LADO, height: LADO }, logo]} fadeDuration={0} />
        <Animated.View style={{ position: 'absolute', top: height / 2 + 52, flexDirection: 'row' }}>{LETRAS.map((x, i) => <Letra key={i} x={x} i={i} t={t} />)}</Animated.View>
      </Pressable>
    </Animated.View>
  )
}
function Letra({ x, i, t }) {
  const st = useAnimatedStyle(() => { const en = 0.36 + i * 0.032; return { opacity: tramo(t.value, en, 0.1), transform: [{ translateY: 28 * (1 - muelle(t.value - en, 0.5, 13)) }] } })
  return <Animated.Text allowFontScaling={false} style={[{ color: '#fff', fontFamily: LETRA.titulo, fontSize: 40, lineHeight: 52 }, st]}>{x}</Animated.Text>
}
