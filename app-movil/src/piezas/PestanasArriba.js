// Tres o cuatro opciones, icono encima del nombre, y una raya que resbala hasta la elegida.
import { useEffect, useState } from 'react'
import { View } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated'
import { usarAcento, usarTema } from '../base/tema'
import { Icono } from './Icono'
import { Texto } from './Texto'
import { Toque } from './Toque'

export function PestanasArriba({ opciones, elegida, alElegir }) {
  const t = usarTema()
  const a = usarAcento()
  const [ancho, setAncho] = useState(0)
  const cada = ancho / opciones.length
  const x = useSharedValue(0)
  const i = Math.max(0, opciones.findIndex((o) => o.id === elegida))
  useEffect(() => { x.value = withSpring(i * cada, { damping: 22, stiffness: 280 }) }, [i, cada])
  const raya = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }))
  return (
    <View onLayout={(e) => setAncho(e.nativeEvent.layout.width)} accessibilityRole="tablist" style={{ flexDirection: 'row', borderBottomWidth: 1, borderColor: t.raya }}>
      {opciones.map((o) => { const si = o.id === elegida; return (
        <Toque key={o.id} accessibilityRole="tab" accessibilityState={{ selected: si }} vibra="toque" onPress={() => alElegir(o.id)} estilo={{ flex: 1, height: 58, alignItems: 'center', justifyContent: 'center', gap: 4 }}>
          <View><Icono nombre={o.icono} tamano={22} color={si ? a.color : 'medio'} />{o.n > 0 && <View style={{ position: 'absolute', top: -5, left: 14, minWidth: 18, height: 18, paddingHorizontal: 5, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: a.color }}><Texto tipo="nota" color={a.tinta} estilo={{ fontSize: 11, lineHeight: 14 }}>{o.n}</Texto></View>}</View>
          <Texto tipo="nota" color={si ? 'texto' : 'medio'} estilo={{ fontFamily: 'Inter_600SemiBold' }} numberOfLines={1}>{o.texto}</Texto>
        </Toque>) })}
      {ancho > 0 && <Animated.View style={[{ position: 'absolute', bottom: -1, left: 0, width: cada, height: 3, paddingHorizontal: 10 }, raya]}><View style={{ flex: 1, borderRadius: 2, backgroundColor: a.color }} /></Animated.View>}
    </View>
  )
}
