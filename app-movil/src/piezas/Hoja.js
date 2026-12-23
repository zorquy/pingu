// Una hoja que sube desde abajo. La mueve el dedo de verdad: se arrastra, se suelta y sigue con
// la velocidad que llevaba. Se monta donde se use: <Hoja abierta alCerrar>…</Hoja>
import { useEffect, useState } from 'react'
import { Modal, Pressable, ScrollView, View, useWindowDimensions } from 'react-native'
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler'
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { M, usarTema } from '../base/tema'
import { Texto } from './Texto'

const MUELLE = { damping: 24, stiffness: 260, mass: 0.9 }
export function Hoja({ abierta, alCerrar, titulo, children, pie }) {
  const t = usarTema()
  const { height } = useWindowDimensions()
  const s = useSafeAreaInsets()
  const [montada, setMontada] = useState(false)
  const y = useSharedValue(height)
  useEffect(() => {
    if (abierta) { setMontada(true); y.value = height; y.value = withSpring(0, MUELLE) } else if (montada) y.value = withTiming(height, { duration: 210 }, (fin) => { if (fin) scheduleOnRN(setMontada, false) })
  }, [abierta])
  const dedo = Gesture.Pan().activeOffsetY(8).onChange((e) => { y.value = Math.max(e.translationY < 0 ? e.translationY * 0.15 : 0, y.value + e.changeY) })
    .onEnd((e) => { if (y.value > 130 || e.velocityY > 900) scheduleOnRN(alCerrar); else y.value = withSpring(0, { ...MUELLE, velocity: e.velocityY }) })
  const caja = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }))
  const velo = useAnimatedStyle(() => ({ opacity: interpolate(y.value, [0, height * 0.7], [1, 0], 'clamp') }))
  if (!montada) return null
  return (
    <Modal transparent visible statusBarTranslucent navigationBarTranslucent onRequestClose={alCerrar} animationType="none">
      <GestureHandlerRootView style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Animated.View style={[{ position: 'absolute', inset: 0, backgroundColor: t.velo }, velo]}><Pressable style={{ flex: 1 }} onPress={alCerrar} accessibilityLabel="Cerrar" /></Animated.View>
        <Animated.View style={[{ maxHeight: height * 0.9, borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: t.fondo, borderTopWidth: t.oscuro ? 1 : 0, borderColor: t.raya, paddingBottom: s.bottom + 12 }, caja]}>
          <GestureDetector gesture={dedo}>
            <View style={{ paddingTop: 10, paddingBottom: titulo ? 14 : 8, paddingHorizontal: M }}>
              <View style={{ alignSelf: 'center', width: 38, height: 5, borderRadius: 3, backgroundColor: t.tenue, opacity: 0.55, marginBottom: titulo ? 14 : 0 }} />
              {!!titulo && <Texto tipo="titulo">{titulo}</Texto>}
            </View>
          </GestureDetector>
          <ScrollView bounces={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 8 }}>{children}</ScrollView>
          {pie && <View style={{ paddingHorizontal: M, paddingTop: 10 }}>{pie}</View>}
          {/* Si el muelle la pasa un poco de largo, que no se vea el hueco de debajo. */}
          <View style={{ position: 'absolute', left: 0, right: 0, top: '100%', height: 300, backgroundColor: t.fondo }} />
        </Animated.View>
      </GestureHandlerRootView>
    </Modal>
  )
}
