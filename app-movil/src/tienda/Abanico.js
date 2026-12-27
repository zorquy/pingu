// EL ABANICO DEL MOSTRADOR: el botón del centro se abre en Vender, Comprar y Cambio, encima de lo
// que haya. Cada una guarda lo suyo: si dejaste algo a medias, lo dice aquí.
import { useEffect } from 'react'
import { Pressable, View } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { LinearGradient } from 'expo-linear-gradient'
import { HAY_LECTOR } from '../../modules/lector'
import { Seccion, usarTema } from '../base/tema'
import { ALTO_BARRA } from '../navegacion'
import { TAPADO, usarOculto } from '../datos/oculto'
import { Capa } from '../piezas/Capa'
import { Icono } from '../piezas/Icono'
import { Texto } from '../piezas/Texto'
import { Toque } from '../piezas/Toque'
import { usarCaja } from './datos'
import { cuantasAMedias } from './medias'
import { E } from './piezas'
import { guardar } from './lineas'

const COLOR = { vender: ['#3cc8c0', '#2aa9a2'], comprar: ['#7cbae4', '#5b9fd0'], cambio: ['#f3a5c6', '#f16da4'] }
const TINTA = '#08131c'

function Entra({ i, children, estilo }) {
  const p = useSharedValue(0)
  useEffect(() => { p.value = withDelay(i * 35, withSpring(1, { damping: 16, stiffness: 240 })) }, [])
  const st = useAnimatedStyle(() => ({ opacity: Math.min(1, p.value * 1.4), transform: [{ translateY: (1 - p.value) * 90 }, { scale: 0.7 + p.value * 0.3 }] }))
  return <Animated.View style={[estilo, st]}>{children}</Animated.View>
}
function Grande({ id, icono, alReves, titulo, texto, ancho, onPress }) {
  const n = cuantasAMedias(id)
  return <Toque vibra="golpe" hunde={0.96} accessibilityLabel={`${titulo}. ${texto}`} onPress={onPress}><LinearGradient colors={COLOR[id]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 28, padding: 18, height: ancho ? 92 : 148, flexDirection: ancho ? 'row' : 'column', alignItems: ancho ? 'center' : 'flex-start', justifyContent: 'space-between', gap: 14 }}>
    <View style={{ width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(8,19,28,.14)' }}><View style={alReves && { transform: [{ rotate: '180deg' }] }}><Icono nombre={icono} tamano={26} color={TINTA} /></View></View>
    <View style={{ flex: ancho ? 1 : undefined, gap: 1 }}><Texto tipo="grande" color={TINTA} estilo={{ fontSize: 25, lineHeight: 30 }}>{titulo}</Texto><Texto tipo="chico" color="rgba(8,19,28,.78)" numberOfLines={1}>{n ? `${n} a medias` : texto}</Texto></View>
  </LinearGradient></Toque>
}
// En una capa y no en una pantalla: primero se cierra y luego se va, que en el iPhone una pantalla abierta desde otra
// transparente se queda dentro de ella.
export function Abanico({ cerrar }) {
  const t = usarTema(); const s = useSafeAreaInsets(); const nav = useNavigation(); const c = usarCaja('hoy').data?.cuenta; const [oculto] = usarOculto()
  const luego = (f) => { cerrar(); setTimeout(f, 60) }
  const ir = (modo, camara) => { if (camara) guardar('pd-mostrador-entrada', 'camara'); luego(() => nav.navigate('Mostrador', { modo })) }
  const Fina = ({ icono, x, f }) => <Toque vibra="toque" onPress={f} estilo={{ flex: 1, height: 54, borderRadius: 27, flexDirection: 'row', gap: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: t.oscuro ? '#1c2a37' : '#ffffff' }}><Icono nombre={icono} tamano={20} /><Texto tipo="boton">{x}</Texto></Toque>
  return <Capa alCerrar={cerrar}><Seccion value="Tienda"><View style={{ flex: 1, justifyContent: 'flex-end' }} accessibilityViewIsModal>
    <Animated.View entering={FadeIn.duration(130)} style={{ position: 'absolute', inset: 0 }}><Pressable accessibilityLabel="Cerrar" onPress={cerrar} style={{ flex: 1, backgroundColor: t.oscuro ? 'rgba(4,10,16,.94)' : 'rgba(13,27,42,.9)' }} /></Animated.View>
    <View pointerEvents="box-none" style={{ paddingHorizontal: 14, gap: 10 }}>
      {c && <Entra i={3} estilo={{ alignItems: 'center', paddingBottom: 4 }}><Texto color="#fff" tipo="chico">Hoy has vendido</Texto><Texto color="#fff" tipo="cifra">{oculto ? TAPADO : E(c.vendido || 0)}</Texto></Entra>}
      <View style={{ flexDirection: 'row', gap: 10 }}><Entra i={1} estilo={{ flex: 1 }}><Grande id="comprar" icono="upload" alReves titulo="Comprar" texto="Te traen cartas" onPress={() => ir('comprar')} /></Entra><Entra i={1} estilo={{ flex: 1 }}><Grande id="vender" icono="upload" titulo="Vender" texto="De tu stock" onPress={() => ir('vender')} /></Entra></View>
      <Entra i={0}><Grande ancho id="cambio" icono="arrowLeftRight" titulo="Cambio" texto="Cartas por cartas y dinero" onPress={() => ir('cambio')} /></Entra>
      <Entra i={0} estilo={{ flexDirection: 'row', gap: 10 }}>{HAY_LECTOR && <Fina icono="camera" x="Escanear" f={() => ir('vender', true)} />}<Fina icono="wallet" x="Caja de hoy" f={() => luego(() => nav.navigate('CajaDeTienda'))} /></Entra>
    </View>
    <View pointerEvents="box-none" style={{ height: ALTO_BARRA + s.bottom + 26, alignItems: 'center', paddingTop: 7 }}><Toque accessibilityLabel="Cerrar" vibra="toque" hunde={0.9} onPress={cerrar} estilo={{ width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' }}><Icono nombre="x" tamano={27} color={TINTA} /></Toque></View>
  </View></Seccion></Capa>
}
