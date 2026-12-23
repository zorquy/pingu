// EL ESCÁNER EN DIRECTO: apuntas a una carta y cae en la bandeja; pasas la siguiente y se suma.
// La lee el propio móvil (modules/lector), sin mandar ninguna foto, y qué carta es se decide con
// la misma cuenta que en la web (js/mi-coleccion/escaner-leer.js y escaner-buscar.js).
import { useEffect, useMemo, useRef, useState } from 'react'
import { ScrollView, Switch, View, useWindowDimensions } from 'react-native'
import { useCameraPermissions } from 'expo-camera'
import { useKeepAwake } from 'expo-keep-awake'
import { launchImageLibraryAsync } from 'expo-image-picker'
import { useIsFocused } from '@react-navigation/native'
import Animated, { FadeInDown, FadeOut, LinearTransition, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { HAY_LECTOR, Lector, leerFoto } from '../../modules/lector'
import { M, Seccion, usarTema } from '../base/tema'
import { usarYo } from '../base/sesion'
import { avisar } from '../base/avisar'
import { Texto } from '../piezas/Texto'
import { Toque, vibrar } from '../piezas/Toque'
import { Icono } from '../piezas/Icono'
import { Bandera } from '../piezas/Bandera'
import { Carta, PROPORCION } from '../piezas/Carta'
import { Hoja } from '../piezas/Hoja'
import { Boton, Fila, Vacio } from '../piezas/base'
import { Copia, Redondo } from './Carta'
import { usarAnadir, usarSets, valorDeCopia } from '../datos/coleccion'
import { ESTADO_POR_DEFECTO, IDIOMAS, estadoDe, euros, idiomaDe } from '../../../js/cardmarket.js'
import { nombreDeCarta } from '../../../js/catalogo-series.js'
import { COLUMNAS_CARTA, preciosGuardados } from '../../../js/mi-coleccion/datos.js'
import { variantesDeCarta } from '../../../js/mi-coleccion/variantes.js'
import { buscarLeida } from '../../../js/mi-coleccion/escaner-buscar.js'
import { elegir, entenderLineas, lectorDeSeguidas, lineasDeFoto } from '../../../js/mi-coleccion/escaner-leer.js'

const CLAVE_SOLAS = 'pd-escaner-solas', CLAVE_IDIOMA = 'pd-escaner-idioma'
const BANDEJA = 268
const guardado = (k) => globalThis.localStorage?.getItem(k) || ''
const guardar = (k, v) => globalThis.localStorage?.setItem(k, v)
const versionDe = (c) => { const a = variantesDeCarta(c)[0]; return (typeof a === 'string' ? a : a?.id || a?.nuestro) || 'normal' }
let cuenta = 0

export default function Escaner({ navigation }) {
  const s = useSafeAreaInsets(); const { width, height } = useWindowDimensions(); const yo = usarYo(); const enfocada = useIsFocused()
  const [permiso, pedir] = useCameraPermissions()
  const [idioma, setIdioma] = useState(() => guardado(CLAVE_IDIOMA)); const [solas, setSolas] = useState(() => guardado(CLAVE_SOLAS) === '1')
  const [L, setL] = useState([]); const [dice, setDice] = useState({ t: 'Pon la carta dentro del marco' }); const [luz, setLuz] = useState(null); const [toca, setToca] = useState(null); const [cual, setCual] = useState(false); const [vuela, setVuela] = useState(null)
  const occ = usarSets('WEST').sets, jp = usarSets('JP').sets
  const pistas = useMemo(() => { const T = [...occ, ...jp]; return { codigos: T.map((x) => x.tcg_online_code), promos: T.filter((x) => /promo/i.test(`${x.name_en || ''} ${x.name || ''}`)).map((x) => x.tcg_online_code) } }, [occ, jp])
  const anadir = usarAnadir()
  // El marco, tan grande como quepa entre lo de arriba y la bandeja.
  const hueco = height - s.top - 74 - BANDEJA - s.bottom - 14
  const mw = Math.min(width * 0.8, hueco * PROPORCION), mh = mw / PROPORCION, mx = (width - mw) / 2, my = s.top + 66 + (hueco - mh) / 2
  const seguidas = useRef(lectorDeSeguidas()); const desde = useRef(Date.now()); const buscando = useRef(false)
  const verde = useSharedValue(0), vio = useSharedValue(0), vuelo = useSharedValue(0)

  const meter = (f) => { anadir.mutate({ carta: f.carta, card_id: f.carta.id, idioma: f.idioma, estado: f.estado, variante: f.variante, cantidad: f.cantidad }); setL((x) => x.map((y) => (y.id === f.id ? { ...y, hecha: true } : y))) }
  const encontrada = async (leido) => {
    buscando.current = true
    try {
      const r = elegir(await buscarLeida(leido, { columnas: COLUMNAS_CARTA, mercado: idioma === 'ja' ? 'JP' : 'WEST' }), leido)
      if (!r.carta) return setDice({ t: `He leído ${leido.numero}${leido.total ? `/${leido.total}` : ''}, pero no la encuentro`, mal: true })
      vibrar('bien')
      verde.value = withSequence(withTiming(1, { duration: 90 }), withDelay(420, withTiming(0, { duration: 260 })))
      const suIdioma = idioma || leido.idioma || ((r.carta.market || 'WEST') === 'JP' ? 'ja' : 'es')
      const f = { id: `e${++cuenta}`, carta: r.carta, otras: r.otras, segura: r.segura, idioma: suIdioma, estado: ESTADO_POR_DEFECTO, variante: versionDe(r.carta), cantidad: 1, precio: null }
      setVuela(r.carta); vuelo.value = 0; vuelo.value = withTiming(1, { duration: 430 }); setTimeout(() => setVuela((x) => (x === r.carta ? null : x)), 440)
      setL((x) => [f, ...x]); setDice({ t: r.segura ? nombreDeCarta(r.carta) : `¿Es ${nombreDeCarta(r.carta)}? Tócala si no`, bien: true })
      preciosGuardados([r.carta.id]).then((P) => setL((x) => x.map((y) => (y.id === f.id ? { ...y, P } : y))), () => {})
      if (r.segura && solas && yo) meter(f)
    } catch { setDice({ t: 'Sin conexión: no puedo buscarla', mal: true }) } finally { buscando.current = false; desde.current = Date.now() }
  }
  const alLeer = (e) => {
    const lineas = e.nativeEvent.lineas || []
    const leido = entenderLineas(lineas, pistas); if (idioma) leido.idioma = idioma
    const ve = leido.numero ? 1 : 0; if (vio.value !== ve) vio.value = withTiming(ve, { duration: 160 })
    if (buscando.current) return
    if (seguidas.current(leido)) return encontrada(leido)
    if (Date.now() - desde.current > 8000) { desde.current = Date.now(); setDice({ t: lineas.length ? 'Acércala un poco: abajo tiene que verse el número' : 'No veo ninguna carta. Con luz va mejor' }) }
  }
  const deFoto = async () => {
    const r = await launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 }); const u = r.assets?.[0]?.uri; if (!u) return
    setDice({ t: 'Leyendo la foto…' })
    try {
      const F = await leerFoto(u, idioma || 'es'); let leido = entenderLineas(F, pistas)
      // Si la carta no llena la foto, se estira lo leído de arriba abajo.
      if (!leido.numero && F.length) leido = entenderLineas(lineasDeFoto(F), pistas)
      if (idioma) leido.idioma = idioma
      if (leido.numero) await encontrada(leido); else { vibrar('mal'); setDice({ t: 'No leo su número en esa foto', mal: true }) }
    } catch { setDice({ t: 'No he podido abrir esa foto', mal: true }) }
  }
  const valor = (f) => (f.P ? valorDeCopia({ card_id: f.carta.id, market: f.carta.market, idioma: f.idioma, variante: f.variante, cantidad: 1 }, f.P) : null)
  const n = L.reduce((x, f) => x + f.cantidad, 0), total = L.reduce((x, f) => x + (valor(f) || 0) * f.cantidad, 0), quedan = L.filter((f) => !f.hecha)
  const todas = () => { if (!yo) return navigation.navigate('Entrar'); vibrar('bien'); quedan.forEach(meter); avisar(quedan.length === 1 ? 'Añadida' : `${quedan.length} añadidas`) }
  const marco = useAnimatedStyle(() => ({ borderColor: verde.value > 0.05 ? '#34d399' : vio.value > 0.5 ? '#e4b44a' : 'rgba(255,255,255,.85)', transform: [{ scale: 1 + verde.value * 0.03 }] }))
  const volando = useAnimatedStyle(() => { const v = vuelo.value, e = 1 - v * (1 - 78 / mw); return { opacity: v > 0.96 ? 0 : 1, transform: [{ translateX: mx + (M + 39 - (mx + mw / 2)) * v }, { translateY: my + (height - s.bottom - 14 - 160 - (my + mh / 2)) * v - Math.sin(v * Math.PI) * 60 }, { scale: e }, { rotate: `${Math.sin(v * Math.PI) * -7}deg` }] } })
  const tocada = L.find((f) => f.id === toca)
  if (!HAY_LECTOR) return <Vacio icono="camera" titulo="Aquí no hay escáner" texto="Funciona en la app del móvil. Mientras, puedes buscarla." boton="Buscar una carta" onPress={() => navigation.replace('Buscar')} />
  return <Seccion value="Colección"><View style={{ flex: 1, backgroundColor: '#05090d' }}>
    {permiso?.granted && enfocada && <><Despierta /><Lector style={{ position: 'absolute', inset: 0 }} marco={[mx / width, my / height, mw / width, mh / height]} idioma={idioma || 'es'} leyendo={!toca && !cual} luz={Boolean(luz?.puesta)} onLeido={alLeer} onEstado={(e) => { const x = e.nativeEvent; setLuz(x.luz ? { puesta: false } : null); if (!x.lista) setDice({ t: 'No se ha podido abrir la cámara', mal: true }) }} /></>}
    {/* Lo de fuera del marco, a oscuras: cuatro bandas, que es lo más barato de pintar. */}
    {[{ left: 0, right: 0, top: 0, height: my }, { left: 0, right: 0, top: my + mh, bottom: 0 }, { left: 0, width: mx, top: my, height: mh }, { right: 0, width: mx, top: my, height: mh }].map((b, i) => <View key={i} pointerEvents="none" style={[{ position: 'absolute', backgroundColor: 'rgba(3,7,11,.62)' }, b]} />)}
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: mx - 3, top: my - 3, width: mw + 6, height: mh + 6, borderRadius: 18, borderWidth: 3 }, marco]}>{permiso?.granted && <Raya alto={mh} />}</Animated.View>
    <View style={{ position: 'absolute', left: 8, right: 8, top: s.top + 6, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Redondo icono="x" nombre="Cerrar" onPress={navigation.goBack} />
      <View accessibilityLiveRegion="polite" style={{ flex: 1, minHeight: 46, borderRadius: 23, paddingHorizontal: 16, paddingVertical: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: dice.bien ? 'rgba(11,138,96,.92)' : dice.mal ? 'rgba(180,40,40,.92)' : 'rgba(0,0,0,.45)' }}><Texto tipo="fuerte" color="#fff" centro numberOfLines={2}>{dice.t}</Texto></View>
      {luz ? <Redondo icono="zap" nombre={luz.puesta ? 'Apagar la luz' : 'Encender la luz'} onPress={() => setLuz({ puesta: !luz.puesta })} /> : <View style={{ width: 46 }} />}
    </View>
    {!permiso?.granted && <View style={{ position: 'absolute', left: mx, top: my, width: mw, height: mh, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 20 }}><Icono nombre="camera" tamano={46} color="#fff" /><Texto color="#fff" centro>La cámara solo mira la carta. No se guarda ni sale del móvil.</Texto><Boton texto="Abrir la cámara" color="#e4b44a" tinta="#1a1204" onPress={async () => { const r = await pedir(); if (!r.granted && !r.canAskAgain) avisar('Dale permiso a la cámara en los ajustes del móvil', 'error') }} /></View>}
    <Bandeja {...{ s, L, n, total, valor, quedan, todas, solas, idioma, meter, setToca, deFoto }} alSolas={(v) => { setSolas(v); guardar(CLAVE_SOLAS, v ? '1' : '0') }} alIdioma={() => setCual(true)} yo={yo} />
    {vuela && <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: mw, height: mh }, volando]}><Carta carta={vuela} ancho={mw} calidad="low" /></Animated.View>}
    <Hoja abierta={cual} alCerrar={() => setCual(false)} titulo="¿En qué idioma están?"><View>{[{ id: '', nombre: 'El que ponga la carta' }, ...IDIOMAS.filter((i) => ['es', 'en', 'ja', 'fr', 'de', 'it', 'pt'].includes(i.id))].map((i) => <Fila key={i.id} titulo={i.nombre} izquierda={i.id ? <Bandera idioma={i.id} ancho={34} /> : <Icono nombre="sparkles" tamano={26} color="medio" />} derecha={i.id === idioma && <Icono nombre="check" color="bien" />} onPress={() => { setIdioma(i.id); guardar(CLAVE_IDIOMA, i.id); setCual(false); vibrar() }} />)}</View></Hoja>
    <Ajustar f={tocada} cerrar={() => setToca(null)} cambiar={(c) => setL((x) => x.map((y) => (y.id === toca ? { ...y, ...c } : y)))} quitar={() => { setL((x) => x.filter((y) => y.id !== toca)); setToca(null) }} ver={(c) => { setToca(null); navigation.navigate('Carta', { id: c.id, market: c.market, carta: c }) }} />
  </View></Seccion>
}
function Despierta() { useKeepAwake(); return null }
// La raya que baja por el marco: se ve que está mirando.
function Raya({ alto }) {
  const y = useSharedValue(0)
  useEffect(() => { y.value = withRepeat(withTiming(1, { duration: 1900 }), -1, true) }, [])
  const st = useAnimatedStyle(() => ({ transform: [{ translateY: 14 + y.value * (alto - 34) }] }))
  return <Animated.View style={[{ position: 'absolute', left: 14, right: 14, height: 3, borderRadius: 2, backgroundColor: 'rgba(228,180,74,.75)' }, st]} />
}
function Bandeja({ s, L, n, total, valor, quedan, todas, solas, alSolas, idioma, alIdioma, meter, setToca, deFoto, yo }) {
  const t = usarTema()
  return <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, minHeight: BANDEJA + s.bottom, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: 12, paddingBottom: s.bottom + 12, gap: 12, backgroundColor: t.fondo }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: M }}>
      <View style={{ flex: 1 }}>{n > 0 ? <><Texto tipo="titulo">{n} {n === 1 ? 'carta' : 'cartas'}</Texto><Texto tipo="chico" color="medio">{total > 0 ? euros(total) : 'Mirando precios…'}</Texto></> : <Texto tipo="titulo">Tus cartas caen aquí</Texto>}</View>
      <Toque accessibilityLabel={`Idioma: ${idioma ? idiomaDe(idioma).nombre : 'el de la carta'}`} vibra="toque" onPress={alIdioma} estilo={{ height: 44, paddingHorizontal: 13, borderRadius: 22, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: t.caja }}>{idioma ? <Bandera idioma={idioma} ancho={24} /> : <Icono nombre="globe" tamano={20} color="medio" />}<Icono nombre="chevronDown" tamano={15} color="medio" /></Toque>
      <Toque accessibilityLabel="Leer una foto" vibra="toque" onPress={deFoto} estilo={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: t.caja }}><Icono nombre="image" tamano={20} color="medio" /></Toque>
    </View>
    {L.length ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingHorizontal: M }}>{L.map((f) => <Animated.View key={f.id} entering={FadeInDown.delay(300).duration(160)} exiting={FadeOut} layout={LinearTransition.springify().damping(19)}><Toque onPress={() => setToca(f.id)} accessibilityLabel={`${nombreDeCarta(f.carta)}${f.hecha ? ', añadida' : ''}`} estilo={{ width: 78, gap: 5 }}><Carta carta={f.carta} ancho={78} />
      <View style={{ position: 'absolute', right: 4, top: 4 }}>{f.hecha ? <Chapita color="#0b8a60" icono="check" /> : !f.segura ? <Chapita color="#c87a08" icono="helpCircle" /> : null}</View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Bandera idioma={f.idioma} ancho={18} /><Texto tipo="nota" color="medio" numberOfLines={1}>{f.cantidad > 1 ? `×${f.cantidad}` : valor(f) ? euros(valor(f)) : estadoDe(f.estado)?.id}</Texto></View></Toque></Animated.View>)}</ScrollView>
      : <View style={{ height: 100, marginHorizontal: M, borderRadius: 18, borderWidth: 2, borderStyle: 'dashed', borderColor: t.tenue, alignItems: 'center', justifyContent: 'center' }}><Texto color="medio">Pasa una carta y luego otra</Texto></View>}
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: M }}>
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 9 }}><Switch accessibilityLabel="Añadir solas" value={solas} onValueChange={alSolas} trackColor={{ true: '#0b8a60', false: t.cajaAlta }} thumbColor="#fff" /><Texto tipo="chico" color="medio">Añadir solas</Texto></View>
      {quedan.length > 0 ? <Boton icono="plus" texto={!yo ? 'Entrar y añadir' : quedan.length === 1 ? 'Añadirla' : `Añadir las ${quedan.length}`} vibra={null} onPress={todas} /> : L.length > 0 ? <Texto tipo="fuerte" color="bien">En tu colección</Texto> : null}
    </View>
  </View>
}
const Chapita = ({ color, icono }) => <View style={{ width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: color }}><Icono nombre={icono} tamano={14} color="#fff" /></View>
// Tocar una de la bandeja: si no era esa, las parecidas; y su idioma, estado y cuántas.
function Ajustar({ f, cerrar, cambiar, quitar, ver }) {
  const [u, setU] = useState(f); useEffect(() => { if (f) setU(f) }, [f]); const v = f || u
  return <Hoja abierta={Boolean(f)} alCerrar={cerrar} titulo={v ? nombreDeCarta(v.carta) : ' '} pie={<View style={{ flexDirection: 'row', gap: 10 }}><Boton suave texto="Quitar" icono="trash" onPress={quitar} estilo={{ flex: 1 }} /><Boton texto="Listo" onPress={cerrar} estilo={{ flex: 1 }} /></View>}>{v && <View style={{ gap: 16 }}>
    {v.hecha ? <View style={{ paddingHorizontal: M, gap: 12, alignItems: 'center' }}><Carta carta={v.carta} ancho={150} /><Texto color="medio">Ya está en tu colección</Texto><Boton suave texto="Ver la carta" onPress={() => ver(v.carta)} /></View> : <>
      {v.otras?.length > 0 && <View style={{ gap: 9 }}><Texto tipo="chico" color="medio" estilo={{ paddingHorizontal: M }}>{v.segura ? 'O una de estas' : '¿Cuál es?'}</Texto><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingHorizontal: M }}>{[v.carta, ...v.otras].map((c, i) => <Toque key={`${c.id}${i}`} vibra="toque" accessibilityLabel={nombreDeCarta(c)} onPress={() => { if (!i) return cambiar({ segura: true }); cambiar({ carta: c, otras: [v.carta, ...v.otras.filter((o) => o !== c)], segura: true, variante: versionDe(c), P: null }); preciosGuardados([c.id]).then((P) => cambiar({ P }), () => {}) }} estilo={{ borderRadius: 9, borderWidth: 3, borderColor: i ? 'transparent' : '#e4b44a' }}><Carta carta={c} ancho={88} /></Toque>)}</ScrollView></View>}
      <Copia v={v} carta={v.carta} poner={cambiar} /></>}
  </View>}</Hoja>
}
