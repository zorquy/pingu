// Las piezas que se repiten: fila, botón, ficha, avatar, título de tramo, silueta y vacío.
import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { Image } from 'expo-image'
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated'
import { avatarColorForKey, getInitial } from '../../../js/avatar.js'
import { M, usarAcento, usarTema } from '../base/tema'
import { WEB } from '../base/arranque'
import { usarHayRed } from '../base/conexion'
import { Icono } from './Icono'
import { Texto } from './Texto'
import { Toque } from './Toque'

export const nombreDe = (p) => p?.display_name || p?.username || 'Alguien'
export const deLaWeb = (u) => (u?.startsWith('/') ? WEB + u : u)
export function Avatar({ perfil, tamano = 44, aro }) {
  const [rota, setRota] = useState(null)
  const n = nombreDe(perfil)
  return (
    <View style={{ width: tamano, height: tamano, borderRadius: tamano / 2, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: avatarColorForKey(perfil?.id || n), borderWidth: aro ? 2 : 0, borderColor: aro }}>
      {perfil?.avatar_url && rota !== perfil.avatar_url ? <Image onError={() => setRota(perfil.avatar_url)} source={deLaWeb(perfil.avatar_url)} style={{ width: '100%', height: '100%' }} contentFit="cover" cachePolicy="memory-disk" /> : <Texto tipo="fuerte" color="#fff" estilo={{ fontSize: tamano * 0.42, lineHeight: tamano * 0.52 }}>{getInitial(n)}</Texto>}
    </View>
  )
}
export function Boton({ texto, icono, onPress, suave, ancho, desactivado, color, tinta, vibra = 'toque', estilo }) {
  const t = usarTema()
  const a = usarAcento()
  const fondo = color || (suave ? t.caja : a.color)
  const letra = tinta || (suave ? t.texto : a.tinta)
  return (
    <Toque onPress={onPress} vibra={vibra} disabled={desactivado} accessibilityLabel={texto} estilo={[{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 50, paddingHorizontal: 20, borderRadius: 25, backgroundColor: fondo, opacity: desactivado ? 0.45 : 1, alignSelf: ancho ? 'stretch' : 'auto' }, estilo]}>
      {icono && <Icono nombre={icono} tamano={20} color={letra} />}
      {!!texto && <Texto tipo="boton" color={letra} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} estilo={{ flexShrink: 1 }}>{texto}</Texto>}
    </Toque>
  )
}
export function Fila({ izquierda, titulo, debajo, derecha, onPress, onLongPress, lineas = 1, sinRaya }) {
  const t = usarTema()
  return (
    <Toque hunde={0.985} onPress={onPress} onLongPress={onLongPress} disabled={!onPress} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 68, marginHorizontal: M, paddingVertical: 11, borderBottomWidth: sinRaya ? 0 : 1, borderColor: t.raya }}>
      {izquierda}
      <View style={{ flex: 1, gap: 2 }}>
        {typeof titulo === 'string' ? <Texto tipo="fuerte" numberOfLines={lineas}>{titulo}</Texto> : titulo}
        {typeof debajo === 'string' ? !!debajo && <Texto tipo="chico" color="medio" numberOfLines={1}>{debajo}</Texto> : debajo}
      </View>
      {derecha}
    </Toque>
  )
}
export function Tramo({ titulo, onPress, estilo }) {
  return (
    <Toque onPress={onPress} disabled={!onPress} hunde={0.985} estilo={[{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 28, marginBottom: 12, paddingHorizontal: M }, estilo]}>
      <Texto tipo="titulo">{titulo}</Texto>
      {onPress && <Icono nombre="chevronRight" tamano={18} color="medio" />}
    </Toque>
  )
}
export function Ficha({ texto, puesta, onPress, icono, n }) {
  const t = usarTema()
  const a = usarAcento()
  const c = puesta ? a.tinta : t.texto
  return (
    <Toque onPress={onPress} vibra="toque" accessibilityState={{ selected: puesta }} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 7, height: 40, paddingHorizontal: 16, borderRadius: 20, backgroundColor: puesta ? a.color : t.caja }}>
      {icono && <Icono nombre={icono} tamano={17} color={c} />}
      <Texto tipo="chico" color={c} estilo={{ fontFamily: 'Inter_600SemiBold' }}>{texto}</Texto>
      {n != null && <Texto tipo="nota" color={c} estilo={{ opacity: 0.7 }}>{n}</Texto>}
    </Toque>
  )
}
// Lo que se ve mientras llega algo por primera vez: su silueta, latiendo.
export function Silueta({ alto = 68, ancho = '100%', radio = 14, estilo }) {
  const t = usarTema()
  const o = useSharedValue(1)
  useEffect(() => { o.value = withRepeat(withTiming(0.45, { duration: 750 }), -1, true) }, [o])
  const s = useAnimatedStyle(() => ({ opacity: o.value }))
  return <Animated.View style={[{ height: alto, width: ancho, borderRadius: radio, backgroundColor: t.caja }, s, estilo]} />
}
// Sin red y sin nada guardado (la primera vez que se abre), los huecos grises se quedaban para siempre sin decir por qué:
// la píldora se encoge a los cinco segundos. La consulta espera sola a que vuelva la señal, así que no hay botón.
export function Siluetas({ n = 6, alto = 56 }) {
  const red = usarHayRed(); const [tarda, setTarda] = useState(false)
  useEffect(() => { if (red) return setTarda(false); const r = setTimeout(() => setTarda(true), 1500); return () => clearTimeout(r) }, [red])
  if (tarda && n >= 3) return <Vacio icono="sinRed" titulo="Sin cobertura" texto="Esto aún no lo tienes guardado en el móvil. En cuanto vuelva la señal, se carga solo." />
  return <View style={{ gap: 14, padding: M }}>{Array.from({ length: n }, (_, i) => <Silueta key={i} alto={alto} />)}</View>
}
export function Vacio({ icono, titulo, texto, boton, onPress }) {
  return (
    <View style={{ alignItems: 'center', gap: 8, paddingHorizontal: 34, paddingVertical: 56 }}>
      {icono && <Icono nombre={icono} tamano={40} color="tenue" />}
      <Texto tipo="titulo" centro>{titulo}</Texto>
      {!!texto && <Texto color="medio" centro>{texto}</Texto>}
      {boton && <Boton texto={boton} onPress={onPress} estilo={{ marginTop: 12 }} />}
    </View>
  )
}
export const Fallo = ({ reintentar }) => <Vacio icono="refreshCw" titulo="No ha llegado" texto="Mira si tienes conexión y prueba otra vez." boton="Probar otra vez" onPress={reintentar} />
