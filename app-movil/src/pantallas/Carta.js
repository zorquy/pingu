// UNA CARTA. Crece desde su miniatura, brilla al mover el móvil y se cierra tirando de ella.
// Toda la animación va en el hilo de la interfaz: aunque lleguen datos, no pega tirones.
import { useEffect, useMemo, useRef, useState } from 'react'
import { ScrollView, View, useWindowDimensions } from 'react-native'
import { Image } from 'expo-image'
import { LinearGradient } from 'expo-linear-gradient'
import { useQuery } from '@tanstack/react-query'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, { SensorType, interpolate, useAnimatedScrollHandler, useAnimatedSensor, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Share } from 'react-native'
import { M, Seccion, usarAcento, usarTema } from '../base/tema'
import { usarYo } from '../base/sesion'
import { supabase } from '../base/supabase'
import { WEB } from '../base/arranque'
import { Texto } from '../piezas/Texto'
import { Toque, vibrar } from '../piezas/Toque'
import { Icono } from '../piezas/Icono'
import { Carta as Foto, PROPORCION } from '../piezas/Carta'
import { Grafica } from '../piezas/Grafica'
import { Hoja } from '../piezas/Hoja'
import { Bandera, HAY_BANDERA } from '../piezas/Bandera'
import { Avatar, Boton, Ficha, Fila, Silueta, Tramo, nombreDe } from '../piezas/base'
import { nombreSet, usarAnadir, usarCambiarLinea, usarDeseos, usarLineas, usarPrecioDeCarta, usarQuiero, valorDeCopia } from '../datos/coleccion'
import { ESTADOS, ESTADO_POR_DEFECTO, IDIOMAS, estadoDe, euros, idiomaDe } from '../../../js/cardmarket.js'
import { nombreDeCarta } from '../../../js/catalogo-series.js'
import { rarezaDeCarta } from '../../../js/rarezas-nombres.js'
import { cadenaDeEscaneo } from '../../../js/escaneo-carta.js'
import { candidatosDeRuta, elegirCartaDeRuta, rutaDeCarta } from '../../../js/carta-ruta.js'
import { cartasPorIds } from '../../../js/mi-coleccion/datos.js'
import { quienDaEsta } from '../../../js/mi-coleccion/cambios.js'
import { seriesDisponibles, serieDe, valorDeFila } from '../../../js/carta-historial.js'
import { nombreDeVariante, variantesDeCarta } from '../../../js/mi-coleccion/variantes.js'

const COLOR_TIPO = { Fire: '#c2410c', Water: '#1d6fb8', Grass: '#2f8f4a', Lightning: '#b98a06', Psychic: '#7c3aed', Fighting: '#9a4a1f', Darkness: '#2c3e50', Metal: '#64748b', Fairy: '#c0478a', Dragon: '#8a6d1d', Colorless: '#6b7785' }
export const colorDeCarta = (c) => COLOR_TIPO[c?.types?.[0]] || '#2b6a93'

// El toque en una miniatura: mide dónde está para que la carta salga de ahí.
export function usarAbrir(nav, carta) {
  const ref = useRef(null)
  return { ref, tocar: () => {
    const ir = (desde) => nav.navigate('Carta', { id: carta.id, market: carta.market || 'WEST', carta, desde })
    if (ref.current?.measureInWindow) ref.current.measureInWindow((x, y, w) => ir(w ? { x, y, w } : null)); else ir(null)
  } }
}
export default function Carta({ route, navigation }) {
  const { id, market = 'WEST', desde, ruta } = route.params
  const t = usarTema()
  const s = useSafeAreaInsets()
  const { width, height } = useWindowDimensions()
  const carta = useQuery({ queryKey: ['carta', market, id || ruta], initialData: route.params.carta, initialDataUpdatedAt: 0, staleTime: 864e5, queryFn: async () => {
    if (id) return (await cartasPorIds([id], market)).get(id) || null
    const c = candidatosDeRuta(`/carta/${ruta}`)
    return elegirCartaDeRuta([...(await cartasPorIds(c)).values()]) || null
  } }).data
  const W = Math.min(width * 0.7, (height * 0.46) * PROPORCION), H = W / PROPORCION
  const X = (width - W) / 2, Y = s.top + 58
  const p = useSharedValue(0) // 0 en su miniatura, 1 aquí
  const tira = useSharedValue(0) // lo que se ha bajado con el dedo
  const baja = useSharedValue(0) // lo que se ha desplazado el contenido
  const tx = useSharedValue(0)
  useEffect(() => { p.value = withSpring(1, { damping: 21, stiffness: 210, mass: 0.9 }) }, [])
  const irse = () => navigation.goBack()
  const cerrar = () => { vibrar(); p.value = withTiming(0, { duration: desde ? 240 : 180 }, () => scheduleOnRN(irse)) }
  useEffect(() => navigation.addListener('beforeRemove', (e) => { if (p.value > 0.02 && e.data.action.type === 'GO_BACK') { e.preventDefault(); p.value = withTiming(0, { duration: 220 }, () => scheduleOnRN(navigation.dispatch, e.data.action)) } }), [navigation])
  const lista = useAnimatedScrollHandler((e) => { baja.value = e.contentOffset.y })
  const nativo = Gesture.Native()
  const dedo = Gesture.Pan().activeOffsetY(14).failOffsetX([-24, 24]).simultaneousWithExternalGesture(nativo)
    .onUpdate((e) => { if (baja.value <= 0) { tira.value = Math.max(0, e.translationY); tx.value = e.translationX } })
    .onEnd((e) => { if (tira.value > 120 || (tira.value > 30 && e.velocityY > 900)) scheduleOnRN(cerrar); else { tira.value = withSpring(0, { damping: 20, stiffness: 240 }); tx.value = withSpring(0) } })
  const g = useAnimatedSensor(SensorType.ROTATION, { interval: 33 })
  const base = useSharedValue(null)
  const grande = useAnimatedStyle(() => {
    const o = desde || { x: X, y: Y + 60, w: W * 0.9 }
    const e = interpolate(p.value, [0, 1], [o.w / W, 1]) * (1 - Math.min(tira.value, 300) / 1100)
    const cx = interpolate(p.value, [0, 1], [o.x + o.w / 2, X + W / 2]), cy = interpolate(p.value, [0, 1], [o.y + o.w / PROPORCION / 2, Y + H / 2])
    const r = g.sensor.value, l = Math.min(1, p.value) * (tira.value > 2 ? 0 : 1)
    if (r.pitch && !base.value) base.value = { x: r.pitch, y: r.roll }
    const b = base.value || { x: r.pitch || 0, y: r.roll || 0 }
    const gx = Math.max(-0.22, Math.min(0.22, ((r.pitch || 0) - b.x) * 0.5)) * l, gy = Math.max(-0.26, Math.min(0.26, ((r.roll || 0) - b.y) * 0.5)) * l
    return { opacity: desde ? 1 : p.value, transform: [{ translateX: cx - W / 2 + tx.value * 0.7 }, { translateY: cy - H / 2 + tira.value - baja.value * (p.value > 0.98 ? 1 : 0) }, { perspective: 900 }, { scale: e }, { rotateX: `${-gx}rad` }, { rotateY: `${gy}rad` }] }
  })
  const brillo = useAnimatedStyle(() => { const r = g.sensor.value, b = base.value || { x: 0, y: 0 }; const d = Math.max(-1, Math.min(1, ((r.roll || 0) - b.y) * 2.4)); return { opacity: 0.16 + Math.abs(d) * 0.3, transform: [{ translateX: d * W * 0.9 }, { rotate: '18deg' }] } })
  const fondo = useAnimatedStyle(() => ({ opacity: Math.min(1, p.value) * (1 - Math.min(tira.value, 260) / 420) }))
  const texto = useAnimatedStyle(() => ({ opacity: interpolate(p.value, [0.55, 1], [0, 1], 'clamp') * (1 - Math.min(tira.value, 160) / 200), transform: [{ translateY: interpolate(p.value, [0.4, 1], [46, 0], 'clamp') + tira.value * 0.6 }] }))
  const c = colorDeCarta(carta)
  return (
    <Seccion value="Colección">
      <Animated.View style={[{ position: 'absolute', inset: 0, backgroundColor: t.fondo }, fondo]}><LinearGradient colors={[`${c}${t.oscuro ? 'cc' : '77'}`, `${c}00`]} style={{ height: height * 0.62 }} /></Animated.View>
      <GestureDetector gesture={dedo}>
        <View style={{ flex: 1 }}>
          <GestureDetector gesture={nativo}>
            <Animated.ScrollView onScroll={lista} scrollEventThrottle={16} bounces={false} overScrollMode="never" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: Y + H + 18, paddingBottom: s.bottom + 110 }}>
              <Animated.View style={texto}>{carta ? <Contenido carta={carta} market={market} /> : <View style={{ padding: M, gap: 12 }}><Silueta alto={30} ancho={200} /><Silueta alto={46} ancho={150} /></View>}</Animated.View>
            </Animated.ScrollView>
          </GestureDetector>
          <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: W, height: H, borderRadius: W * 0.045, boxShadow: '0 18px 40px rgba(0,0,0,.45)' }, grande]}>
            {carta && <Foto carta={carta} ancho={W} calidad="high" prioridad="high" />}
            <View style={{ position: 'absolute', inset: 0, borderRadius: W * 0.045, overflow: 'hidden' }}><Animated.View style={[{ position: 'absolute', top: -H * 0.2, left: W * 0.2, width: W * 0.6, height: H * 1.4 }, brillo]}><LinearGradient colors={['#ffffff00', '#ffffffaa', '#ffffff00']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ flex: 1 }} /></Animated.View></View>
          </Animated.View>
        </View>
      </GestureDetector>
      <Animated.View style={[{ position: 'absolute', top: s.top + 4, left: 8, right: 8, flexDirection: 'row', justifyContent: 'space-between' }, fondo]}>
        <Redondo icono="chevronDown" nombre="Cerrar" onPress={cerrar} />
        {carta && <Redondo icono="share" nombre="Compartir" onPress={() => Share.share({ message: `${nombreDeCarta(carta)} en PokeDoc: ${WEB}${rutaDeCarta(carta)}` })} />}
      </Animated.View>
      {carta && <Pie carta={carta} market={market} estilo={fondo} />}
    </Seccion>
  )
}
export const Redondo = ({ icono, nombre, onPress }) => <Toque accessibilityLabel={nombre} hunde={0.88} onPress={onPress} estilo={{ width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,.34)' }}><Icono nombre={icono} tamano={24} color="#fff" /></Toque>

const IDIOMA_CLAVE = 'pd-app-idioma'
const idiomaGuardado = (market) => (market === 'JP' ? 'ja' : globalThis.localStorage?.getItem(IDIOMA_CLAVE) || 'es')
function Contenido({ carta, market }) {
  const t = usarTema()
  const { width } = useWindowDimensions()
  const [idioma, setIdioma] = useState(() => idiomaGuardado(market))
  const [elegir, setElegir] = useState(false)
  const [leido, setLeido] = useState(null)
  const precios = usarPrecioDeCarta(carta.id)
  const valor = precios.data ? valorDeCopia({ card_id: carta.id, idioma, variante: 'normal', cantidad: 1 }, precios.data) : null
  const historia = useQuery({ queryKey: ['historia', carta.id], staleTime: 36e5, queryFn: async () => { const { data, error } = await supabase.from('tcg_card_history').select('*').eq('card_id', carta.id).order('dia').limit(1000); if (error) throw error; return data } })
  const puntos = useMemo(() => { const F = historia.data || []; const s = seriesDisponibles(F, idioma)[0]; return s && s !== 'tp' && s !== 'm30' ? serieDe(F, (f) => valorDeFila(f, s)).slice(-180) : [] }, [historia.data, idioma])
  const c = puntos.length > 1 ? puntos.at(-1).valor - puntos[0].valor : 0
  const { data: lineas } = usarLineas()
  const mias = (lineas || []).filter((l) => l.card_id === carta.id && (l.market || 'WEST') === market)
  const cambiar = usarCambiarLinea()
  const dan = useQuery({ queryKey: ['dan', carta.id], queryFn: () => quienDaEsta(carta.id), staleTime: 60_000, retry: false })
  const [editar, setEditar] = useState(null)
  return (
    <View>
      <View style={{ paddingHorizontal: M, alignItems: 'center', gap: 4 }}>
        <Texto tipo="grande" centro>{nombreDeCarta(carta)}</Texto>
        <Texto tipo="chico" color="medio" centro>{[carta.tcg_sets?.tcg_online_code || carta.set_id?.toUpperCase(), carta.local_id, rarezaDeCarta(carta)].filter(Boolean).join(' · ')}</Texto>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 8 }}>
          {precios.isPending ? <Silueta alto={42} ancho={140} radio={10} /> : <Texto tipo="cifra">{valor || leido ? euros(leido?.valor ?? valor) : 'Sin precio'}</Texto>}
          <Toque accessibilityLabel={`Idioma del precio: ${idiomaDe(idioma).nombre}`} onPress={() => setElegir(true)} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 5, height: 44, paddingHorizontal: 13, borderRadius: 22, backgroundColor: t.caja }}><Bandera idioma={idioma} ancho={26} /><Icono nombre="chevronDown" tamano={16} color="medio" /></Toque>
        </View>
        {leido ? <Texto tipo="chico" color="medio">{new Date(`${leido.dia}T12:00`).toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })}</Texto> : puntos.length > 1 && Math.abs(c) >= 0.01 ? <Texto tipo="fuerte" color={c >= 0 ? 'bien' : 'mal'}>{c >= 0 ? '▲' : '▼'} {euros(Math.abs(c))} en {puntos.length} días</Texto> : null}
      </View>
      {puntos.length > 2 && <View style={{ marginTop: 10 }}><Grafica puntos={puntos} ancho={width} alto={130} color={c >= 0 ? t.bien : t.mal} alLeer={setLeido} /></View>}
      {mias.length > 0 && <><Tramo titulo="Las tuyas" />{mias.map((l) => <Fila key={l.id} onPress={() => setEditar(l)} izquierda={<Bandera idioma={l.idioma} ancho={34} />} titulo={l.gradeo || `${estadoDe(l.estado)?.nombre || 'Sin estado'}`} debajo={[l.variante && l.variante !== 'normal' && nombreDeVariante(l.variante), l.cambio > 0 && `Das ${l.cambio}`].filter(Boolean).join(' · ')}
        derecha={<View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 24, backgroundColor: t.caja }}><Paso icono={l.cantidad > 1 ? 'minus' : 'trash'} nombre="Quitar una" onPress={() => cambiar.mutate({ id: l.id, cantidad: l.cantidad - 1 })} /><Texto tipo="fuerte" estilo={{ minWidth: 20, textAlign: 'center' }}>{l.cantidad}</Texto><Paso icono="plus" nombre="Añadir otra" onPress={() => cambiar.mutate({ id: l.id, cantidad: l.cantidad + 1 })} /></View>} />)}</>}
      {dan.data?.length > 0 && <><Tramo titulo="Quién la da" />{dan.data.slice(0, 8).map((f, i) => <QuienDa key={i} f={f} />)}</>}
      <Hoja abierta={elegir} alCerrar={() => setElegir(false)} titulo="Precio en…"><View style={{ paddingBottom: 8 }}>{IDIOMAS.filter((i) => HAY_BANDERA.includes(i.id)).map((i) => <Fila key={i.id} titulo={i.nombre} izquierda={<Bandera idioma={i.id} ancho={34} />} derecha={i.id === idioma && <Icono nombre="check" color="bien" />} onPress={() => { setIdioma(i.id); if (market !== 'JP') globalThis.localStorage?.setItem(IDIOMA_CLAVE, i.id); setElegir(false); vibrar() }} />)}</View></Hoja>
      <EditarCopia linea={editar} alCerrar={() => setEditar(null)} />
    </View>
  )
}
function QuienDa({ f }) {
  const nav = useNavegar()
  return <Fila izquierda={<Avatar perfil={{ ...f, id: f.user_id }} tamano={44} />} titulo={nombreDe(f)} debajo={[idiomaDe(f.idioma)?.nombre, estadoDe(f.estado)?.nombre].filter(Boolean).join(' · ')} onPress={() => nav.navigate('Persona', { username: f.username, id: f.user_id })} />
}
import { useNavigation as useNavegar } from '@react-navigation/native'
const Paso = ({ icono, nombre, onPress }) => <Toque accessibilityLabel={nombre} vibra="toque" hunde={0.85} onPress={onPress} estilo={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Icono nombre={icono} tamano={19} color="medio" /></Toque>
function Pie({ carta, market, estilo }) {
  const t = usarTema()
  const s = useSafeAreaInsets()
  const nav = useNavegar()
  const yo = usarYo()
  const { data: deseos } = usarDeseos()
  const deseo = (deseos || []).find((d) => d.card_id === carta.id)
  const quiero = usarQuiero()
  const [anadir, setAnadir] = useState(false)
  const con = (fn) => () => (yo ? fn() : nav.navigate('Entrar'))
  const late = useSharedValue(1)
  const corazon = useAnimatedStyle(() => ({ transform: [{ scale: late.value }] }))
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, right: 0, bottom: 0 }, estilo]}>
      <LinearGradient colors={[`${t.fondo}00`, t.fondo]} style={{ height: 26 }} />
      <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: M, paddingBottom: s.bottom + 12, backgroundColor: t.fondo }}>
        <Toque accessibilityLabel={deseo ? 'Quitar de Quiero' : 'La quiero'} accessibilityState={{ selected: Boolean(deseo) }} vibra="golpe" onPress={con(() => { late.value = 0.6; late.value = withSpring(1, { damping: 7, stiffness: 320 }); quiero.mutate({ carta, deseo }) })} estilo={{ width: 56, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', backgroundColor: deseo ? '#f472b62e' : t.caja }}><Animated.View style={corazon}><Icono nombre="heart" tamano={24} color={deseo ? '#f472b6' : 'texto'} /></Animated.View></Toque>
        <Boton texto="Añadir a mi colección" icono="plus" vibra="golpe" onPress={con(() => setAnadir(true))} estilo={{ flex: 1, minHeight: 54, borderRadius: 27 }} />
      </View>
      <Anadir abierta={anadir} alCerrar={() => setAnadir(false)} carta={carta} market={market} />
    </Animated.View>
  )
}
const Grupo = ({ titulo, children }) => <View style={{ gap: 10, marginBottom: 20 }}><Texto tipo="chico" color="medio" estilo={{ paddingHorizontal: M }}>{titulo}</Texto><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: M }}>{children}</ScrollView></View>
export function Copia({ v, poner, carta, sinCantidad }) {
  const t = usarTema()
  const versiones = useMemo(() => variantesDeCarta(carta || {}), [carta])
  return (
    <View>
      <Grupo titulo="Idioma">{IDIOMAS.filter((i) => HAY_BANDERA.includes(i.id)).map((i) => <Toque key={i.id} accessibilityLabel={i.nombre} accessibilityState={{ selected: v.idioma === i.id }} vibra="toque" onPress={() => poner({ idioma: i.id })} estilo={{ width: 58, height: 52, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: t.caja, borderWidth: 2, borderColor: v.idioma === i.id ? '#e4b44a' : 'transparent' }}><Bandera idioma={i.id} ancho={32} /></Toque>)}</Grupo>
      <Grupo titulo={`Estado · ${estadoDe(v.estado)?.que || ''}`}>{ESTADOS.map((e) => <Ficha key={e.id} texto={e.id} puesta={v.estado === e.id} onPress={() => poner({ estado: e.id })} />)}</Grupo>
      {versiones.length > 1 && <Grupo titulo="Versión">{versiones.map((x) => { const id = typeof x === 'string' ? x : x.id || x.nuestro; return <Ficha key={id} texto={nombreDeVariante(id)} puesta={(v.variante || 'normal') === id} onPress={() => poner({ variante: id })} /> })}</Grupo>}
      {!sinCantidad && <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: M, marginBottom: 6 }}><Texto tipo="fuerte">Cuántas</Texto><View style={{ flexDirection: 'row', alignItems: 'center', borderRadius: 26, backgroundColor: t.caja }}><Paso icono="minus" nombre="Una menos" onPress={() => poner({ cantidad: Math.max(1, v.cantidad - 1) })} /><Texto tipo="titulo" estilo={{ minWidth: 34, textAlign: 'center' }}>{v.cantidad}</Texto><Paso icono="plus" nombre="Una más" onPress={() => poner({ cantidad: Math.min(999, v.cantidad + 1) })} /></View></View>}
    </View>
  )
}
function Anadir({ abierta, alCerrar, carta, market }) {
  const anadir = usarAnadir()
  const [v, setV] = useState({ idioma: idiomaGuardado(market), estado: ESTADO_POR_DEFECTO, variante: 'normal', cantidad: 1 })
  useEffect(() => { if (abierta) setV((x) => ({ ...x, cantidad: 1, variante: (() => { const L = variantesDeCarta(carta); const a = L[0]; return (typeof a === 'string' ? a : a?.id || a?.nuestro) || 'normal' })() })) }, [abierta])
  return <Hoja abierta={abierta} alCerrar={alCerrar} titulo={`Añadir ${nombreDeCarta(carta)}`} pie={<Boton ancho texto="Añadir" vibra={null} onPress={() => { anadir.mutate({ carta, card_id: carta.id, ...v }); alCerrar() }} />}><Copia v={v} carta={carta} poner={(c) => setV((x) => ({ ...x, ...c }))} /></Hoja>
}
function EditarCopia({ linea, alCerrar }) {
  const cambiar = usarCambiarLinea()
  const [v, setV] = useState(linea || {})
  useEffect(() => { if (linea) setV(linea) }, [linea])
  const guardar = () => { cambiar.mutate({ id: linea.id, idioma: v.idioma, estado: v.estado, cantidad: v.cantidad, cambio: Math.min(v.cambio || 0, v.cantidad) }); alCerrar() }
  return <Hoja abierta={Boolean(linea)} alCerrar={alCerrar} titulo="Esta copia" pie={<Boton ancho texto="Guardar" onPress={guardar} />}><Copia v={{ ...v, cantidad: v.cantidad || 1 }} poner={(c) => setV((x) => ({ ...x, ...c }))} /><View style={{ paddingHorizontal: M, marginTop: 14 }}><Boton ancho suave icono="gift" texto={v.cambio > 0 ? 'Ya no la doy' : 'La doy para cambiar'} onPress={() => setV((x) => ({ ...x, cambio: x.cambio > 0 ? 0 : 1 }))} /></View></Hoja>
}
