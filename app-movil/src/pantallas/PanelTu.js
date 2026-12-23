// Tú, sin salir de donde estás: baja desde arriba al tocar tu foto y cabe entero. Se cierra
// subiéndolo con el dedo o tocando fuera.
import { useEffect, useState } from 'react'
import { Modal, Pressable, View, useWindowDimensions } from 'react-native'
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler'
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useNavigation } from '@react-navigation/native'
import { M, usarTema } from '../base/tema'
import { usarSesion } from '../base/sesion'
import { usarPreferencias } from '../base/preferencias'
import { usarNoLeidos } from '../datos/avisos'
import { usarTratos } from '../datos/tratos'
import { Avatar, nombreDe } from '../piezas/base'
import { anchoDe } from '../piezas/bloques'
import { Icono } from '../piezas/Icono'
import { Texto } from '../piezas/Texto'
import { Toque, vibrar } from '../piezas/Toque'
import { ContarFallo } from '../piezas/Beta'
import { estaViva } from '../../../js/cambio-propuesta-puro.js'
import { NIVELES, milesXp, nivelDeXp } from '../../../js/niveles.js'

export function PanelTu({ abierto, cerrar }) {
  const t = usarTema(); const s = useSafeAreaInsets(); const { width, height } = useWindowDimensions(); const nav = useNavigation(); const { perfil: p } = usarSesion()
  const { modo, ponerModo } = usarPreferencias(); const vivos = (usarTratos().data || []).filter(estaViva).length
  const [contar, setContar] = useState(false); const [montado, setMontado] = useState(false); const y = useSharedValue(-height)
  useEffect(() => { if (abierto) { setMontado(true); y.value = -height * 0.8; y.value = withSpring(0, { damping: 23, stiffness: 230, mass: 0.9 }) } else if (montado) y.value = withTiming(-height, { duration: 230 }, (f) => { if (f) scheduleOnRN(setMontado, false) }) }, [abierto])
  const dedo = Gesture.Pan().activeOffsetY([-10, 10]).onChange((e) => { y.value = Math.min(e.translationY > 0 ? e.translationY * 0.12 : 0, y.value + e.changeY) }).onEnd((e) => { if (y.value < -90 || e.velocityY < -800) scheduleOnRN(cerrar); else y.value = withSpring(0, { damping: 23, stiffness: 260 }) })
  const caja = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] })), velo = useAnimatedStyle(() => ({ opacity: interpolate(y.value, [-height * 0.7, 0], [0, 1], 'clamp') }))
  const hoja = <ContarFallo abierta={contar} cerrar={() => setContar(false)} />
  if (!montado) return hoja
  const N = nivelDeXp(p?.total_xp), S = NIVELES.find((x) => x.min === N.next), pct = N.next ? Math.min(1, ((p?.total_xp || 0) - N.min) / (N.next - N.min)) : 1
  const ir = (...a) => () => { cerrar(); setTimeout(() => nav.navigate(...a), 120) }, parte = (x, id) => ir('Secciones', { screen: x, params: { parte: { id, en: Date.now() } } })
  const w = Math.floor((width - 48) / 4)
  const O = [['cards', 'Tus cartas', '#e4b44a', ir('MisCartas')], ['arrowLeftRight', 'Tus cambios', '#e4b44a', parte('Colección', 'cambios'), vivos], ['book', 'Álbumes', '#e4b44a', parte('Colección', 'cartas')], ['scan', 'Escanear', '#e4b44a', ir('Escaner')], ['layers', 'Mazos', '#9d7bf5', parte('Jugar', 'mazos')], ['cruce', 'Partidas', '#9d7bf5', parte('Jugar', 'partidas')], ['dado', 'Tablero', '#9d7bf5', ir('Tablero')], ['medal', 'Logros', '#34b67f', ir('Logros', { perfil: p })], ['bookmark', 'Guardados', '#34b67f', ir('Guardados')], ['qrcode', 'Mi QR', '#f16da4', ir('MiQR')], ['gift', 'Invitar', '#f16da4', ir('Invitar')], ['edit', 'Mi perfil', '#7cbae4', ir('EditarPerfil')]]
  return <>{hoja}<Modal transparent visible statusBarTranslucent navigationBarTranslucent onRequestClose={cerrar} animationType="none"><GestureHandlerRootView style={{ flex: 1 }}>
    <Animated.View style={[{ position: 'absolute', inset: 0, backgroundColor: t.velo }, velo]}><Pressable style={{ flex: 1 }} onPress={cerrar} accessibilityLabel="Cerrar" /></Animated.View>
    <GestureDetector gesture={dedo}><Animated.View style={[{ paddingTop: s.top + 12, paddingHorizontal: 12, paddingBottom: 10, gap: 14, borderBottomLeftRadius: 32, borderBottomRightRadius: 32, backgroundColor: t.fondo, borderBottomWidth: t.oscuro ? 1 : 0, borderColor: t.raya }, caja]}>
      <View style={{ position: 'absolute', left: 0, right: 0, top: -300, height: 300, backgroundColor: t.fondo }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 13, paddingHorizontal: 4 }}>
        <Toque hunde={0.98} onPress={ir('Persona', { username: p?.username, id: p?.id, perfil: p })} estilo={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 13 }}><Avatar perfil={p} tamano={60} aro={N.color} /><View style={{ flex: 1, gap: 3 }}><Texto tipo="titulo" numberOfLines={1}>{nombreDe(p)}</Texto><View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Icono nombre={N.icono} tamano={17} color={N.color} /><Texto tipo="chico" color="medio">{N.level}</Texto><Icono nombre="flame" tamano={17} color="ambar" /><Texto tipo="chico" color="medio">{p?.current_streak || 0}</Texto></View></View></Toque>
        <Toque accessibilityLabel="Ajustes" hunde={0.9} onPress={ir('Ajustes')} estilo={{ width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', backgroundColor: t.caja }}><Icono nombre="settings" tamano={24} /></Toque></View>
      <View style={{ gap: 7, paddingHorizontal: 4 }}><View style={{ height: 8, borderRadius: 4, backgroundColor: t.cajaAlta }}><View style={{ width: `${pct * 100}%`, height: 8, borderRadius: 4, backgroundColor: N.color }} /></View>{S && <Texto tipo="nota" color="medio">Te faltan {milesXp(S.min - (p?.total_xp || 0))} XP para {S.level}</Texto>}</View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{O.map(([i, x, c, f, n]) => <Toque key={x} vibra="toque" onPress={f} estilo={{ width: w, height: 82, borderRadius: 22, alignItems: 'center', justifyContent: 'center', gap: 7, backgroundColor: t.caja }}><View><Icono nombre={i} tamano={26} color={c} />{n > 0 && <View style={{ position: 'absolute', top: -7, right: -13, minWidth: 19, height: 19, paddingHorizontal: 5, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: '#e5484d' }}><Texto tipo="nota" color="#fff" estilo={{ fontSize: 11, lineHeight: 14 }}>{n}</Texto></View>}</View><Texto tipo="nota" numberOfLines={1}>{x}</Texto></Toque>)}</View>
      <View style={{ flexDirection: 'row', padding: 4, borderRadius: 24, backgroundColor: t.caja }}>{[['claro', 'sun', 'Claro'], ['oscuro', 'moon', 'Oscuro'], ['sistema', 'smartphone', 'Como el móvil']].map(([k, i, x]) => <Toque key={k} vibra="toque" accessibilityState={{ selected: modo === k }} onPress={() => ponerModo(k)} estilo={{ flex: k === 'sistema' ? 1.4 : 1, height: 40, borderRadius: 20, flexDirection: 'row', gap: 7, alignItems: 'center', justifyContent: 'center', backgroundColor: modo === k ? t.cajaAlta : 'transparent' }}><Icono nombre={i} tamano={17} color={modo === k ? 'texto' : 'medio'} /><Texto tipo="nota" color={modo === k ? 'texto' : 'medio'}>{x}</Texto></Toque>)}</View>
      <Toque vibra="toque" onPress={() => { cerrar(); setTimeout(() => setContar(true), 260) }} estilo={{ height: 50, borderRadius: 25, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, backgroundColor: '#f16da42b' }}><Icono nombre="messageSquare" tamano={20} color="#f16da4" /><Texto tipo="fuerte">¿Algo falla? Cuéntanoslo</Texto></Toque>
      <View style={{ alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: t.tenue, opacity: 0.6, marginTop: 2 }} />
    </Animated.View></GestureDetector></GestureHandlerRootView></Modal></>
}
