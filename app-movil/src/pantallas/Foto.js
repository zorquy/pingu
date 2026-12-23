// Una foto a pantalla completa: se amplía con dos dedos o dos toques y se tira hacia abajo.
import { Share, View, useWindowDimensions } from 'react-native'
import { Image } from 'expo-image'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { deLaWeb } from '../piezas/base'
import { Redondo } from './Guia'

export default function Foto({ route, navigation }) {
  const { width, height } = useWindowDimensions(); const s = useSafeAreaInsets()
  const z = useSharedValue(1), z0 = useSharedValue(1), x = useSharedValue(0), y = useSharedValue(0), x0 = useSharedValue(0), y0 = useSharedValue(0)
  const cerrar = () => navigation.goBack()
  const pellizco = Gesture.Pinch().onChange((e) => { z.value = Math.max(0.8, Math.min(5, z0.value * e.scale)) }).onEnd(() => { if (z.value < 1.05) { z.value = withSpring(1); x.value = withSpring(0); y.value = withSpring(0); x0.value = 0; y0.value = 0; z0.value = 1 } else z0.value = z.value })
  const mover = Gesture.Pan().onChange((e) => { x.value = x0.value + e.translationX; y.value = y0.value + e.translationY }).onEnd((e) => { if (z.value <= 1.05) { if (Math.abs(y.value) > 120 || Math.abs(e.velocityY) > 1000) return scheduleOnRN(cerrar); x.value = withSpring(0); y.value = withSpring(0); x0.value = 0; y0.value = 0 } else { const mx = (width * (z.value - 1)) / 2, my = (height * (z.value - 1)) / 2; x0.value = Math.max(-mx, Math.min(mx, x.value)); y0.value = Math.max(-my, Math.min(my, y.value)); x.value = withSpring(x0.value); y.value = withSpring(y0.value) } })
  const doble = Gesture.Tap().numberOfTaps(2).onEnd(() => { const a = z.value > 1.1; z.value = withSpring(a ? 1 : 2.5); z0.value = a ? 1 : 2.5; if (a) { x.value = withSpring(0); y.value = withSpring(0); x0.value = 0; y0.value = 0 } })
  const st = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { translateY: y.value }, { scale: z.value }] }))
  const fondo = useAnimatedStyle(() => ({ opacity: z.value > 1.05 ? 1 : Math.max(0.25, 1 - Math.abs(y.value) / 420) }))
  return <View style={{ flex: 1 }}><Animated.View style={[{ position: 'absolute', inset: 0, backgroundColor: '#000' }, fondo]} /><GestureDetector gesture={Gesture.Race(doble, Gesture.Simultaneous(pellizco, mover))}><Animated.View style={[{ flex: 1 }, st]}><Image source={deLaWeb(route.params.src)} style={{ width, height }} contentFit="contain" cachePolicy="memory-disk" /></Animated.View></GestureDetector><View style={{ position: 'absolute', top: s.top + 6, left: 12, right: 12, flexDirection: 'row', justifyContent: 'space-between' }}><Redondo icono="x" nombre="Cerrar" onPress={cerrar} /><Redondo icono="share" nombre="Compartir" onPress={() => Share.share({ message: deLaWeb(route.params.src) })} /></View></View>
}
