// La gráfica de lo que vale algo. Con el dedo encima se lee cada día: la raya, el punto y la
// cifra van en el hilo de la interfaz y vibran al cambiar de día.
import { useMemo } from 'react'
import { View } from 'react-native'
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, { useAnimatedReaction, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { usarTema } from '../base/tema'
import { vibrar } from './Toque'

// Una curva suave que nunca se pasa de los puntos (monótona).
export function trazo(P) {
  if (P.length < 2) return ''
  const n = P.length, dx = [], m = [], k = []
  for (let i = 0; i < n - 1; i++) { dx[i] = P[i + 1].x - P[i].x || 1e-6; m[i] = (P[i + 1].y - P[i].y) / dx[i] }
  k[0] = m[0]; k[n - 1] = m[n - 2]
  for (let i = 1; i < n - 1; i++) k[i] = m[i - 1] * m[i] <= 0 ? 0 : (2 * m[i - 1] * m[i]) / (m[i - 1] + m[i])
  let d = `M${P[0].x.toFixed(1)} ${P[0].y.toFixed(1)}`
  for (let i = 0; i < n - 1; i++) d += `C${(P[i].x + dx[i] / 3).toFixed(1)} ${(P[i].y + (k[i] * dx[i]) / 3).toFixed(1)} ${(P[i + 1].x - dx[i] / 3).toFixed(1)} ${(P[i + 1].y - (k[i + 1] * dx[i]) / 3).toFixed(1)} ${P[i + 1].x.toFixed(1)} ${P[i + 1].y.toFixed(1)}`
  return d
}
// `suelo`: lo mínimo que abarca la altura, en tanto por uno del valor. Sin él, 3 € en una carta de 88 € parecen un desplome.
export function Grafica({ puntos, ancho, alto = 150, color, alLeer, suelo = 0 }) {
  const t = usarTema()
  const c = color || t.bien
  const P = useMemo(() => {
    const v = puntos.map((p) => p.valor), abajo = Math.min(...v), max = Math.max(...v), r = Math.max(max - abajo, max * suelo) || max * 0.1 || 1, min = Math.max(0, abajo - (r - (max - abajo)) / 2)
    return puntos.map((p, i) => ({ x: (i / Math.max(1, puntos.length - 1)) * ancho, y: 14 + (1 - (p.valor - min) / r) * (alto - 34) }))
  }, [puntos, ancho, alto, suelo])
  const d = useMemo(() => trazo(P), [P])
  const xs = useMemo(() => P.map((p) => p.x), [P])
  const ys = useMemo(() => P.map((p) => p.y), [P])
  const i = useSharedValue(-1)
  const leer = (n) => { alLeer?.(n < 0 ? null : puntos[n]); if (n >= 0) vibrar() }
  useAnimatedReaction(() => i.value, (n, a) => { if (n !== a && a !== null) scheduleOnRN(leer, n) })
  const a = (x) => { 'worklet'; return Math.max(0, Math.min(xs.length - 1, Math.round((x / ancho) * (xs.length - 1)))) }
  const dedo = Gesture.Pan().activateAfterLongPress(120).onStart((e) => { i.value = a(e.x) }).onUpdate((e) => { i.value = a(e.x) }).onFinalize(() => { i.value = -1 })
  const raya = useAnimatedStyle(() => ({ opacity: withTiming(i.value < 0 ? 0 : 1, { duration: 120 }), transform: [{ translateX: i.value < 0 ? 0 : xs[i.value] }] }))
  const punto = useAnimatedStyle(() => ({ opacity: i.value < 0 ? 0 : 1, transform: [{ translateX: (i.value < 0 ? 0 : xs[i.value]) - 7 }, { translateY: (i.value < 0 ? 0 : ys[i.value]) - 7 }] }))
  if (P.length < 2) return <View style={{ height: alto }} />
  return (
    <GestureDetector gesture={dedo}>
      <View style={{ width: ancho, height: alto }} accessibilityRole="image" accessibilityLabel="Gráfica del valor: mantén pulsado para leer cada día">
        <Svg width={ancho} height={alto}>
          <Defs><LinearGradient id="g" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={c} stopOpacity="0.36" /><Stop offset="1" stopColor={c} stopOpacity="0" /></LinearGradient></Defs>
          <Path d={`${d}L${ancho} ${alto}L0 ${alto}Z`} fill="url(#g)" />
          <Path d={d} stroke={c} strokeWidth={2.5} fill="none" strokeLinecap="round" />
        </Svg>
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, bottom: 0, width: 1, backgroundColor: t.tenue }, raya]} />
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', width: 14, height: 14, borderRadius: 7, backgroundColor: c, borderWidth: 3, borderColor: t.fondo }, punto]} />
      </View>
    </GestureDetector>
  )
}
