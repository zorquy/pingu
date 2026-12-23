// Todo lo que se toca responde: se hunde un poco en el acto (lo mueve el hilo de la interfaz,
// aunque la app esté ocupada) y vibra si hace algo.
import { Pressable } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated'
import * as Haptics from 'expo-haptics'

const Boton = Animated.createAnimatedComponent(Pressable)
export const vibrar = (que = 'toque') => {
  const h = { toque: () => Haptics.selectionAsync(), golpe: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium), bien: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success), mal: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error) }[que]
  h?.().catch(() => {})
}
export function Toque({ hunde = 0.97, vibra = null, estilo, onPress, onLongPress, children, ...r }) {
  const e = useSharedValue(1)
  const s = useAnimatedStyle(() => ({ transform: [{ scale: e.value }] }))
  return (
    <Boton accessibilityRole="button" {...r}
      onPressIn={() => { e.value = withTiming(hunde, { duration: 90 }) }}
      onPressOut={() => { e.value = withSpring(1, { damping: 15, stiffness: 320 }) }}
      onPress={onPress && ((ev) => { if (vibra) vibrar(vibra); onPress(ev) })}
      onLongPress={onLongPress && ((ev) => { vibrar('golpe'); onLongPress(ev) })}
      style={[estilo, s]}>{children}</Boton>
  )
}
