// Todo lo que se toca responde en el acto (lo mueve el hilo de la interfaz, aunque la app esté ocupada): se apaga un
// pelo y se hunde casi nada, sin rebote (1721). Vibra si hace algo.
import { Pressable, StyleSheet } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import * as Haptics from 'expo-haptics'

const Boton = Animated.createAnimatedComponent(Pressable)
export const vibrar = (que = 'toque') => {
  const h = { toque: () => Haptics.selectionAsync(), golpe: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium), bien: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success), mal: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error) }[que]
  h?.().catch(() => {})
}
export function Toque({ hunde = 0.985, vibra = null, estilo, onPress, onLongPress, children, ...r }) {
  // La opacidad que traiga el botón (uno apagado va al 45 %) se respeta: el estilo animado manda sobre el suyo.
  const e = useSharedValue(0), hasta = Math.max(0.97, hunde), suya = StyleSheet.flatten(estilo)?.opacity ?? 1
  const s = useAnimatedStyle(() => ({ opacity: suya * (1 - e.value * 0.14), transform: [{ scale: 1 - e.value * (1 - hasta) }] }), [suya, hasta])
  return (
    <Boton accessibilityRole="button" {...r}
      onPressIn={() => { e.value = withTiming(1, { duration: 80 }) }}
      onPressOut={() => { e.value = withTiming(0, { duration: 140 }) }}
      onPress={onPress && ((ev) => { if (vibra) vibrar(vibra); onPress(ev) })}
      onLongPress={onLongPress && ((ev) => { vibrar('golpe'); onLongPress(ev) })}
      style={[estilo, s]}>{children}</Boton>
  )
}
