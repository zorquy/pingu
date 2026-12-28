// Mantener pulsada una carta: se levanta de la lista y sale lo que se suele hacer con ella, sin
// abrirla. Uno para toda la app (App.js); lo pide piezas/abrir.js.
import { useEffect, useState } from 'react'
import { Pressable, ScrollView, Share, View, useWindowDimensions } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import Animated, { FadeIn, interpolate, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { abrir } from '../base/muelle'
import { scheduleOnRN } from 'react-native-worklets'
import { useQueryClient } from '@tanstack/react-query'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { M, usarTema } from '../base/tema'
import { usarYo } from '../base/sesion'
import { avisar } from '../base/avisar'
import { WEB } from '../base/arranque'
import { Texto } from '../piezas/Texto'
import { Capa } from '../piezas/Capa'
import { Toque } from '../piezas/Toque'
import { Icono } from '../piezas/Icono'
import { Carta, PROPORCION } from '../piezas/Carta'
import { alPedirMenu } from '../piezas/abrir'
import { usarAnadirVolando, usarCambiarLinea, usarDeseos, usarLineas, usarQuiero } from '../datos/coleccion'
import { ESTADO_POR_DEFECTO } from '../../../js/cardmarket.js'
import { nombreDeCarta } from '../../../js/catalogo-series.js'
import { rutaDeCarta } from '../../../js/carta-ruta.js'
import { versionPosible } from '../../../js/mi-coleccion/variantes.js'
import { DibujoDeVersion } from '../piezas/CualVersion'
import { usarVersiones } from '../datos/versiones'
import { meterEnAlbum } from '../datos/meterEnAlbum'
import { TAPA, usarAlbumes } from './Album'
import { idiomaGuardado } from './Carta'

const ALTO = 54
export function MenuDeCarta({ nav }) {
  const [x, setX] = useState(null)
  useEffect(() => alPedirMenu(setX), [])
  return x && <Menu key={`${x.carta.id}|${x.carta.__variante || ''}`} {...x} nav={nav} cerrar={() => setX(null)} />
}
function Menu({ carta, desde, elegir, nav, cerrar }) {
  const t = usarTema(); const s = useSafeAreaInsets(); const { width, height } = useWindowDimensions(); const yo = usarYo()
  const market = carta.market || 'WEST'
  const { data: deseos } = usarDeseos(); const { data: lineas } = usarLineas(); const quiero = usarQuiero(); const anadir = usarAnadirVolando(); const cambiar = usarCambiarLinea()
  const [albumes, setAlbumes] = useState(false); const [cual, setCual] = useState(false); const versiones = usarVersiones(carta, Boolean(yo) && !carta.__variante), V = versiones.de(idiomaGuardado(market))
  const deseo = (deseos || []).find((d) => d.card_id === carta.id)
  const mia = (lineas || []).find((l) => l.card_id === carta.id && (l.market || 'WEST') === market && (!carta.__variante || versionPosible(l.variante, carta) === carta.__variante))
  const p = useSharedValue(0)
  useEffect(() => { p.value = abrir(1) }, [])
  const fuera = (luego) => { p.value = withTiming(0, { duration: 170 }, () => { scheduleOnRN(cerrar); if (luego) scheduleOnRN(luego) }) }
  const con = (fn) => () => { if (!yo) return fuera(() => nav.navigate('Entrar')); fn(); fuera() }
  const abre = () => fuera(() => nav.navigate('Carta', { id: carta.id, market, carta, desde }))
  const meter = (variante) => fuera(() => anadir({ carta, card_id: carta.id, idioma: idiomaGuardado(market), estado: ESTADO_POR_DEFECTO, variante, cantidad: 1 }, o))
  // Si tiene varias, se pregunta aquí mismo (1714); la que ya se ha tocado separada, esa.
  const pedir = () => (carta.__variante ? meter(carta.__variante) : versiones.mirando || V.length > 1 ? setCual(true) : meter(V[0]?.id || 'normal'))
  const O = [
    ['plus', mia ? 'Añadir otra' : 'A mi colección', () => (yo ? pedir() : fuera(() => nav.navigate('Entrar')))],
    [deseo ? 'heartLleno' : 'heart', deseo ? 'Ya no la quiero' : 'La quiero', con(() => quiero.mutate({ carta, deseo })), deseo && '#f472b6'],
    mia && ['gift', mia.cambio > 0 ? 'Ya no la doy' : 'La doy para cambiar', con(() => { cambiar.mutate({ id: mia.id, cambio: mia.cambio > 0 ? 0 : 1 }); avisar(mia.cambio > 0 ? 'Ya no la das' : 'En lo que das') })],
    ['book', 'A un álbum', () => (yo ? setAlbumes(true) : fuera(() => nav.navigate('Entrar')))],
    elegir && yo && ['checkSquare', 'Seleccionar varias', () => fuera(elegir)],
    ['share', 'Compartir', () => fuera(() => Share.share({ message: `${nombreDeCarta(carta)} en PokeDoc: ${WEB}${rutaDeCarta(carta)}` }).catch(() => {}))],
  ].filter(Boolean)
  // La carta crece en su sitio, pero nunca se sale ni deja al menú sin hueco.
  const o = desde || { x: width / 2 - 60, y: height / 3, w: 120 }
  const W = Math.min(width * 0.44, 190), H = W / PROPORCION, mw = 250, mh = O.length * ALTO + 12
  const X = Math.max(M, Math.min(width - M - W, o.x + o.w / 2 - W / 2)), Y = Math.max(s.top + 12, Math.min(height - s.bottom - 16 - mh - 14 - H, o.y + o.w / PROPORCION / 2 - H / 2))
  const mx = X + W / 2 > width / 2 ? Math.max(M, X + W - mw) : Math.min(width - M - mw, X)
  const foto = useAnimatedStyle(() => ({ transform: [{ translateX: interpolate(p.value, [0, 1], [o.x + o.w / 2 - W / 2, X]) }, { translateY: interpolate(p.value, [0, 1], [o.y + o.w / PROPORCION / 2 - H / 2, Y]) }, { scale: interpolate(p.value, [0, 1], [o.w / W, 1]) }] }))
  const velo = useAnimatedStyle(() => ({ opacity: Math.min(1, p.value) }))
  const caja = useAnimatedStyle(() => ({ opacity: Math.min(1, p.value), transform: [{ translateY: (1 - p.value) * 10 }] }))
  return <Capa alCerrar={() => fuera()}><View style={{ flex: 1 }}>
    <Animated.View style={[{ position: 'absolute', inset: 0, backgroundColor: 'rgba(4,9,14,.78)' }, velo]}><Pressable accessibilityLabel="Cerrar" style={{ flex: 1 }} onPress={() => fuera()} /></Animated.View>
    <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: W, height: H, borderRadius: W * 0.045, boxShadow: '0 18px 40px rgba(0,0,0,.5)' }, foto]}><Toque onPress={abre} accessibilityLabel={`Abrir ${nombreDeCarta(carta)}`}><Carta carta={carta} ancho={W} calidad="high" prioridad="high" /></Toque></Animated.View>
    <Animated.View style={[{ position: 'absolute', left: mx, top: Y + H + 14, width: mw, borderRadius: 22, paddingVertical: 6, overflow: 'hidden', transformOrigin: 'top', backgroundColor: t.oscuro ? t.cajaAlta : t.caja }, caja]}>
      {albumes ? <ElegirAlbum carta={carta} alto={mh - 12} listo={() => fuera()} volver={() => setAlbumes(false)} />
        : cual ? <ElegirVersion V={V} mirando={versiones.mirando} alto={mh - 12} volver={() => setCual(false)} elegir={meter} />
        : O.map(([icono, texto, hacer, color], i) => <Toque key={texto} hunde={0.98} vibra="toque" onPress={hacer} estilo={{ height: ALTO, flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 18, borderTopWidth: i ? 1 : 0, borderColor: t.raya }}><Icono nombre={icono} tamano={22} color={color || 'texto'} /><Texto tipo="fuerte" estilo={{ flex: 1 }}>{texto}</Texto></Toque>)}
    </Animated.View>
  </View></Capa>
}
// La lista espera a saberlas todas: si salieran dos y luego tres, se tocaría la que no era.
function ElegirVersion({ V, mirando, alto, volver, elegir }) {
  return <Animated.View entering={FadeIn.duration(140)} style={{ height: alto }}><ScrollView>
    <Toque onPress={volver} estilo={{ height: ALTO, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16 }}><Icono nombre="arrowLeft" tamano={20} color="medio" /><Texto tipo="fuerte" color="medio">¿Cuál tienes?</Texto></Toque>
    {mirando ? <Texto color="medio" centro estilo={{ padding: 20 }}>Un momento…</Texto> : V.map((v) => <Toque key={v.id} hunde={0.98} vibra="golpe" accessibilityLabel={v.nombre} onPress={() => elegir(v.id)} estilo={{ minHeight: ALTO, flexDirection: 'row', alignItems: 'center', gap: 13, paddingHorizontal: 16 }}><DibujoDeVersion id={v.id} /><Texto tipo="fuerte" numberOfLines={2} estilo={{ flex: 1 }}>{v.nombre}</Texto></Toque>)}
  </ScrollView></Animated.View>
}
// Va al primer hueco libre del álbum que se elija.
function ElegirAlbum({ carta, alto, listo, volver }) {
  const t = usarTema(); const qc = useQueryClient(); const { data } = usarAlbumes(); const L = data || []
  const meter = (x) => { listo(); meterEnAlbum(x, carta, qc) }
  return <Animated.View entering={FadeIn.duration(140)} style={{ height: alto }}><ScrollView>
    <Toque onPress={volver} estilo={{ height: ALTO, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16 }}><Icono nombre="arrowLeft" tamano={20} color="medio" /><Texto tipo="fuerte" color="medio">¿A cuál?</Texto></Toque>
    {L.map((x) => <Toque key={x.id} hunde={0.98} vibra="golpe" onPress={() => meter(x)} estilo={{ minHeight: ALTO, flexDirection: 'row', alignItems: 'center', gap: 13, paddingHorizontal: 16 }}><View style={{ width: 28, height: 36, borderRadius: 6, overflow: 'hidden' }}><LinearGradient colors={TAPA[x.tapa] || TAPA.azul} style={{ flex: 1 }} /></View><Texto tipo="fuerte" numberOfLines={1} estilo={{ flex: 1 }}>{x.nombre}</Texto></Toque>)}
    {data && !L.length && <Texto color="medio" centro estilo={{ padding: 20 }}>Aún no tienes ninguno. Créalo en Cartas, Álbumes.</Texto>}
  </ScrollView></Animated.View>
}
