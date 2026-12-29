// Lo que se mantiene pulsado se levanta de donde está y debajo sale lo que se puede hacer con ello. Uno para las cartas
// (pantallas/MenuDeCarta.js) y los álbumes (pantallas/MenuDeAlbum.js): se cierra tocando fuera.
import { useEffect } from 'react'
import { Pressable, View, useWindowDimensions } from 'react-native'
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { abrir } from '../base/muelle'
import { M, usarTema } from '../base/tema'
import { Capa } from './Capa'
import { Icono } from './Icono'
import { Texto } from './Texto'
import { Toque } from './Toque'

export const ALTO = 54
// `fuera(luego)` lo cierra y, al acabar, hace lo que toque: abrir una pantalla encima del menú se veía a medias.
export function usarLevantada(cerrar) {
  const p = useSharedValue(0)
  useEffect(() => { p.value = abrir(1) }, [])
  return { p, fuera: (luego) => { p.value = withTiming(0, { duration: 170 }, () => { scheduleOnRN(cerrar); if (luego) scheduleOnRN(luego) }) } }
}
export const Opciones = ({ O }) => { const t = usarTema(); return O.map(([icono, texto, hacer, color], i) => <Toque key={texto} hunde={0.98} vibra="toque" onPress={hacer} estilo={{ height: ALTO, flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 18, borderTopWidth: i ? 1 : 0, borderColor: t.raya }}><Icono nombre={icono} tamano={22} color={color || 'texto'} /><Texto tipo="fuerte" color={color === 'mal' ? 'mal' : undefined} estilo={{ flex: 1 }}>{texto}</Texto></Toque>) }
// `proporcion` es ancho entre alto; `foto(ancho)` pinta lo levantado, y `mh` es lo que mide el menú.
// `ancho`, para lo que ya es ancho de por sí (una tarjeta de «Para ti»): se levanta a su tamaño.
export function Levantada({ L, desde, ancho, proporcion, radio = 0.045, mh, foto, nombre, alTocar, children }) {
  const t = usarTema(); const s = useSafeAreaInsets(); const { width, height } = useWindowDimensions(), { p, fuera } = L
  // Crece en su sitio, pero nunca se sale ni deja al menú sin hueco.
  const o = desde || { x: width / 2 - 60, y: height / 3, w: 120 }
  const W = ancho || Math.min(width * 0.44, 190), H = W / proporcion, mw = 250
  const X = Math.max(M, Math.min(width - M - W, o.x + o.w / 2 - W / 2)), Y = Math.max(s.top + 12, Math.min(height - s.bottom - 16 - mh - 14 - H, o.y + o.w / proporcion / 2 - H / 2))
  const mx = X + W / 2 > width / 2 ? Math.max(M, X + W - mw) : Math.min(width - M - mw, X)
  const sitio = useAnimatedStyle(() => ({ transform: [{ translateX: interpolate(p.value, [0, 1], [o.x + o.w / 2 - W / 2, X]) }, { translateY: interpolate(p.value, [0, 1], [o.y + o.w / proporcion / 2 - H / 2, Y]) }, { scale: interpolate(p.value, [0, 1], [o.w / W, 1]) }] }))
  const velo = useAnimatedStyle(() => ({ opacity: Math.min(1, p.value) }))
  const caja = useAnimatedStyle(() => ({ opacity: Math.min(1, p.value), transform: [{ translateY: (1 - p.value) * 10 }] }))
  return <Capa alCerrar={() => fuera()}><View style={{ flex: 1 }}>
    <Animated.View style={[{ position: 'absolute', inset: 0, backgroundColor: 'rgba(4,9,14,.78)' }, velo]}><Pressable accessibilityLabel="Cerrar" style={{ flex: 1 }} onPress={() => fuera()} /></Animated.View>
    <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: W, height: H, borderRadius: W * radio, boxShadow: '0 18px 40px rgba(0,0,0,.5)' }, sitio]}><Toque onPress={alTocar} accessibilityLabel={nombre}>{foto(W)}</Toque></Animated.View>
    <Animated.View style={[{ position: 'absolute', left: mx, top: Y + H + 14, width: mw, borderRadius: 22, paddingVertical: 6, overflow: 'hidden', transformOrigin: 'top', backgroundColor: t.oscuro ? t.cajaAlta : t.caja }, caja]}>{children}</Animated.View>
  </View></Capa>
}
