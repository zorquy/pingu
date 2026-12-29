// Una hoja que sube desde abajo. La mueve el dedo de verdad: se arrastra, se suelta y sigue con
// la velocidad que llevaba. Se monta donde se use: <Hoja abierta alCerrar>…</Hoja>
import { useEffect, useState } from 'react'
import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { muelle } from '../base/muelle'
import { scheduleOnRN } from 'react-native-worklets'
import { useReanimatedKeyboardAnimation } from 'react-native-keyboard-controller'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { M, usarTema } from '../base/tema'
import { Capa } from './Capa'
import { Texto } from './Texto'

const MUELLE = { damping: 24, stiffness: 260, mass: 0.9 }
// `lista`: lo de dentro es una FlashList (cientos de cartas) y se desplaza sola. Dentro del ScrollView las crearía todas de golpe.
export function Hoja({ abierta, alCerrar, titulo, children, pie, lista }) {
  const t = usarTema()
  const { height } = useWindowDimensions()
  const s = useSafeAreaInsets()
  const [montada, setMontada] = useState(false)
  const y = useSharedValue(height)
  useEffect(() => {
    if (abierta) { setMontada(true); y.value = height; y.value = muelle(0) } else if (montada) y.value = withTiming(height, { duration: 210 }, (fin) => { if (fin) scheduleOnRN(setMontada, false) })
  }, [abierta])
  const dedo = Gesture.Pan().activeOffsetY(8).onChange((e) => { y.value = Math.max(e.translationY < 0 ? e.translationY * 0.15 : 0, y.value + e.changeY) })
    .onEnd((e) => { if (y.value > 130 || e.velocityY > 900) scheduleOnRN(alCerrar); else y.value = muelle(0, { velocidad: e.velocityY }) })
  // El teclado se pone ENCIMA de una hoja y tapaba el campo donde escribes (tanda 1675): la hoja sube con él. En Android
  // también: `react-native-keyboard-controller` le quita a su ventana el encogerse sola.
  const { height: teclado } = useReanimatedKeyboardAnimation()
  const alto = height * 0.9, techo = height - s.top - 8, bajo = s.bottom + 12
  const caja = useAnimatedStyle(() => {
    const k = Math.max(0, -teclado.value)
    return { transform: [{ translateY: y.value }], marginBottom: k, maxHeight: Math.min(alto, techo - k), paddingBottom: k > 0 ? 12 : bajo }
  })
  const velo = useAnimatedStyle(() => ({ opacity: interpolate(y.value, [0, height * 0.7], [1, 0], 'clamp') }))
  if (!montada) return null
  return (
    <Capa alCerrar={alCerrar}>
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Animated.View style={[{ position: 'absolute', inset: 0, backgroundColor: t.velo }, velo]}><Pressable style={{ flex: 1 }} onPress={alCerrar} accessibilityLabel="Cerrar" /></Animated.View>
        <Animated.View style={[{ borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: t.fondo, borderTopWidth: t.oscuro ? 1 : 0, borderColor: t.raya }, caja]}>
          <GestureDetector gesture={dedo}>
            <View style={{ paddingTop: 10, paddingBottom: titulo ? 14 : 8, paddingHorizontal: M }}>
              <View style={{ alignSelf: 'center', width: 38, height: 5, borderRadius: 3, backgroundColor: t.tenue, opacity: 0.55, marginBottom: titulo ? 14 : 0 }} />
              {!!titulo && <Texto tipo="titulo">{titulo}</Texto>}
            </View>
          </GestureDetector>
          {lista ? <View style={{ height: alto, flexShrink: 1 }}>{children}</View> : <ScrollView bounces={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 8 }}>{children}</ScrollView>}
          {pie && <View style={{ paddingHorizontal: M, paddingTop: 10 }}>{pie}</View>}
          {/* Si el muelle la pasa un poco de largo, que no se vea el hueco de debajo. */}
          <View style={{ position: 'absolute', left: 0, right: 0, top: '100%', height: 300, backgroundColor: t.fondo }} />
        </Animated.View>
      </View>
    </Capa>
  )
}
