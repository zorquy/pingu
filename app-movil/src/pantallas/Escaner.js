// EL ESCÁNER: apuntas a una carta, sale con su idioma y su precio, y pasas la siguiente. Cuál es lo
// dice piezas/Camara.js dentro del móvil. Si le quedan dos o tres, las enseña y eliges.
import { useEffect, useRef, useState } from 'react'
import { Switch, View, useWindowDimensions } from 'react-native'
import Animated, { FadeIn, FadeInDown, FadeOut, LinearTransition, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { HAY_HOJAS, HAY_LECTOR } from '../../modules/lector'
import { M, Seccion, usarTema } from '../base/tema'
import { usarYo } from '../base/sesion'
import { avisar } from '../base/avisar'
import { Deslizable } from '../piezas/Deslizable'
import { Texto } from '../piezas/Texto'
import { Toque, vibrar } from '../piezas/Toque'
import { Icono } from '../piezas/Icono'
import { Bandera } from '../piezas/Bandera'
import { idiomaPara, idiomasDeCarta, usarIdiomas } from '../datos/idiomas'
import { Carta, PROPORCION } from '../piezas/Carta'
import { ASIATICOS } from '../base/escaner-decidir'
import { Camara, cartaDeFoto, usarPistas, fichasDe, sinFicha } from '../piezas/Camara'
import { Hoja } from '../piezas/Hoja'
import { Boton, Fila, Vacio } from '../piezas/base'
import { Copia } from '../piezas/Copia'
import { LaTengo } from '../piezas/Encontrar'
import { Redondo } from './Carta'
import { NoEraEsta } from './NoEraEsta'
import { usarAnadir, valorDeCopia } from '../datos/coleccion'
import { usarElOrdenador } from '../datos/al-ordenador'
import { IDIOMAS, ESTADO_POR_DEFECTO, euros, idiomaDe } from '../../../js/cardmarket.js'
import { nombreDeCarta, nombreDeSet } from '../../../js/catalogo-series.js'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '../base/supabase'
import { COLUMNAS_CARTA, preciosGuardados } from '../../../js/mi-coleccion/datos.js'
import { PreguntarVersiones } from '../piezas/CualVersion'
import { mirarVersiones, versionCorriente, versionesEn } from '../datos/versiones'

const CLAVE_SOLAS = 'pd-escaner-solas', CLAVE_IDIOMA = 'pd-escaner-idioma', CLAVE_UNA = 'pd-escaner-una'
const PANEL = 252
const guardado = (k) => globalThis.localStorage?.getItem(k) || ''
const guardar = (k, v) => globalThis.localStorage?.setItem(k, v)
export const versionDe = (c) => versionCorriente(versionesEn(null, null, c))
// Las versiones de una carta leída (1714): llegan al momento; mientras, lo que ya se sabe. `faltaVersion` son las que
// tienen varias y nadie ha dicho cuál: se preguntan al añadir, no al leerlas, para no cortar la pasada.
// Y si se ha leído o supuesto un idioma en el que esa carta no salió, el suyo; con varios posibles, se pregunta (1764).
// El asiático no se toca: dice que la carta es la hermana de Asia.
export const suIdioma = (f) => { const c = f.carta; if (!c || f.hecha || f.tocado || (c.market || 'WEST') === 'JP' || ASIATICOS.includes(f.idioma)) return {}; const L = idiomasDeCarta(c); return L.includes(f.idioma) ? {} : { idioma: idiomaPara(c), idiomaSeguro: L.length < 2 } }
export const alMirar = (carta, cambiar) => mirarVersiones(carta).then((V) => cambiar((f) => {
  if (f.carta?.id !== carta.id) return {}
  const x = suIdioma(f)
  return { ...x, ...(V && { V, ...(!f.versionDicha && !f.hecha && { variante: versionCorriente(versionesEn(V, x.idioma || f.idioma, carta)) }) }) }
}))
export const faltaVersion = (L) => L.filter((f) => !f.versionDicha).map((f) => ({ id: f.id, carta: f.carta, versiones: versionesEn(f.V, f.idioma, f.carta) })).filter((f) => f.versiones.length > 1)
const numeroDe = (c) => `${c.local_id}${c.tcg_sets?.card_count_official ? `/${c.tcg_sets.card_count_official}` : ''}`

export default function Escaner({ navigation, route }) {
  const s = useSafeAreaInsets(); const { width, height } = useWindowDimensions(); const yo = usarYo(); const pistas = usarPistas()
  const [idioma, setIdioma] = useState(() => guardado(CLAVE_IDIOMA)); const [solas, setSolas] = useState(() => guardado(CLAVE_SOLAS) === '1')
  const [L, setL] = useState([]); const [dice, setDice] = useState({ t: 'Pon la carta delante' }); const [luz, setLuz] = useState(null); const [toca, setToca] = useState(null)
  const [duda, setDuda] = useState(null); const [ajustes, setAjustes] = useState(false); const [todasAbierta, setTodasAbierta] = useState(false); const [vuela, setVuela] = useState(null); const [mal, setMal] = useState(null)
  // El idioma de la última, por si en esta no se lee: se suelen pasar las de un idioma seguidas.
  const ultimo = useRef('es'); const anadir = usarAnadir(); const vuelo = useSharedValue(0)
  const hueco = height - s.top - 74 - PANEL - s.bottom - 14
  const mw = Math.min(width * 0.8, hueco * PROPORCION), mh = mw / PROPORCION, mx = (width - mw) / 2, my = s.top + 66 + (hueco - mh) / 2

  const [pregunta, setPregunta] = useState(null)
  // De una en una: al reconocer una carta se para, y no mira otra hasta que se lo dices.
  const [una, setUna] = useState(() => guardado(CLAVE_UNA) === '1'); const [parada, setParada] = useState(false)
  const seguir = () => { vibrar('toque'); setParada(false); setDice({ t: 'Pon la siguiente delante' }) }
  const cambiarModo = () => { const v = !una; setUna(v); guardar(CLAVE_UNA, v ? '1' : '0'); setParada(false); setDice({ t: v ? 'De una en una' : 'Una detrás de otra' }) }
  const cambiar = (id, c) => setL((x) => x.map((y) => (y.id === id ? { ...y, ...(typeof c === 'function' ? c(y) : c) } : y)))
  const meter = (f) => { anadir.mutate({ carta: f.carta, card_id: f.carta.id, idioma: f.idioma, estado: f.estado, variante: f.variante, cantidad: f.cantidad }); cambiar(f.id, { hecha: true }) }
  const pedirPrecio = (id, carta) => { alMirar(carta, (c) => cambiar(id, c)); preciosGuardados([carta.id]).then((P) => cambiar(id, { P }), () => {}) }
  const alCarta = (x) => {
    const f = { ...x, idioma: x.idioma || ((x.carta.market || 'WEST') === 'JP' ? 'ja' : ASIATICOS.includes(ultimo.current) ? 'es' : ultimo.current), estado: ESTADO_POR_DEFECTO, variante: versionDe(x.carta), cantidad: 1 }
    if (x.idiomaSeguro) ultimo.current = f.idioma
    setDuda(null); setVuela(x.carta); vuelo.value = 0; vuelo.value = withTiming(1, { duration: 380 }); setTimeout(() => setVuela((v) => (v === x.carta ? null : v)), 390)
    setL((l) => [f, ...l]); pedirPrecio(f.id, x.carta); if (una) setParada(true)
  }
  const alIdioma = (id, i) => { ultimo.current = i; setL((x) => x.map((y) => (y.id === id && !y.hecha && !y.tocado ? { ...y, idioma: i, idiomaSeguro: true, ...suIdioma({ ...y, idioma: i }) } : y))) }
  // La base tardó en contestar y salió sin foto: en cuanto conteste, se rellena (y las parecidas de «O una de estas»).
  const flacas = L.filter((f) => [f.carta, ...(f.otras || [])].some(sinFicha)), fila = flacas.map((f) => f.id).join()
  useEffect(() => {
    if (!fila) return undefined
    const ir = () => flacas.forEach((f) => fichasDe([f.carta, ...(f.otras || [])]).then(([carta, ...otras]) => !sinFicha(carta) && cambiar(f.id, (y) => (y.carta.id === carta.id ? { carta, otras: otras.filter((o) => !sinFicha(o)) } : {}))).catch(() => {}))
    let k = 0; ir(); const r = setInterval(() => (++k > 6 ? clearInterval(r) : ir()), 8000); return () => clearInterval(r)
  }, [fila])
  // Si viene del QR del ordenador, no se guarda nada aquí: las cartas salen allí y se añaden allí.
  const pc = usarElOrdenador(route?.params?.para, L, { quitar: (id) => setL((x) => x.filter((y) => String(y.id) !== id)), hecha: (id) => setL((x) => x.map((y) => (String(y.id) === id ? { ...y, hecha: true } : y))) })
  // «Añadir solas»: con un momento para que se lea el idioma, que a veces llega después.
  const solasRef = useRef(false); solasRef.current = solas && Boolean(yo) && !pc
  const primera = L[0]
  useEffect(() => { if (!primera || primera.hecha || !solasRef.current) return; const r = setTimeout(() => solasRef.current && meter(primera), primera.idiomaSeguro ? 350 : 1800); return () => clearTimeout(r) }, [primera?.id, primera?.idiomaSeguro, primera?.idioma])

  const deFoto = async () => {
    setDice({ t: 'Mirando la foto…' })
    try {
      const j = await cartaDeFoto(pistas, idioma); if (!j) return setDice({ t: 'Pon la carta delante' })
      if (!j.carta) { vibrar('mal'); return setDice({ t: 'No reconozco ninguna carta en esa foto', mal: true }) }
      if (j.segura) { vibrar('bien'); setDice({ t: nombreDeCarta(j.carta), bien: true }); return alCarta(j) }
      vibrar('toque'); setDice({ t: '¿Cuál de estas es?', duda: true }); const T = [j.carta, ...j.otras].slice(0, 3)
      setDuda({ T, elegir: (c) => { setDice({ t: nombreDeCarta(c), bien: true }); alCarta({ ...j, carta: c, otras: T.filter((y) => y !== c) }) } })
    } catch { setDice({ t: 'No he podido abrir esa foto', mal: true }) }
  }
  const valor = (f) => (f.P ? valorDeCopia({ card_id: f.carta.id, market: f.carta.market, idioma: f.idioma, variante: f.variante, cantidad: 1 }, f.P) : null)
  const n = L.reduce((x, f) => x + f.cantidad, 0), total = L.reduce((x, f) => x + (valor(f) || 0) * f.cantidad, 0), quedan = L.filter((f) => !f.hecha)
  const todas = () => { if (pc) return; if (!yo) return navigation.navigate('Entrar'); const sin = faltaVersion(quedan); if (sin.length) { setTodasAbierta(false); return setPregunta(sin) } entrar({}) }
  const entrar = (d) => { setPregunta(null); vibrar('bien'); quedan.forEach((f) => meter(d[f.id] ? { ...f, variante: d[f.id] } : f)); setTodasAbierta(false); avisar(quedan.length === 1 ? 'Añadida' : `${quedan.length} añadidas`) }
  const buscar = () => navigation.navigate('Buscar')
  const volando = useAnimatedStyle(() => { const v = vuelo.value, e = 1 - v * (1 - 66 / mw); return { opacity: v > 0.96 ? 0 : 1, transform: [{ translateX: mx + (M + 33 - (mx + mw / 2)) * v }, { translateY: my + (height - s.bottom - PANEL + 62 - (my + mh / 2)) * v - Math.sin(v * Math.PI) * 50 }, { scale: e }] } })
  const tocada = L.find((f) => f.id === toca)
  if (!HAY_LECTOR) return <Vacio icono="camera" titulo="Aquí no hay escáner" texto="Funciona en la app del móvil. Mientras, puedes buscarla." boton="Buscar una carta" onPress={() => navigation.replace('Buscar')} />
  return <Seccion value="Colección"><View style={{ flex: 1, backgroundColor: '#05090d' }}>
    <Camara marco={[mx, my, mw, mh]} idioma={idioma} callada={parada} leyendo={!toca && !ajustes && !pregunta && !todasAbierta && !mal} luz={luz?.puesta} alLuz={(hay) => setLuz(hay ? { puesta: false } : null)} decir={setDice} alCarta={alCarta} alIdioma={alIdioma} alDuda={(T, elegir) => setDuda(T && { T, elegir })} />
    <View style={{ position: 'absolute', left: 8, right: 8, top: s.top + 6, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Redondo icono="x" nombre="Cerrar" onPress={navigation.goBack} />
      <View accessibilityLiveRegion="polite" style={{ flex: 1, minHeight: 46, borderRadius: 23, paddingHorizontal: 16, paddingVertical: 8, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: dice.bien ? 'rgba(11,138,96,.94)' : dice.mal ? 'rgba(180,40,40,.94)' : dice.duda ? 'rgba(154,98,6,.96)' : 'rgba(0,0,0,.5)' }}>{(dice.bien || dice.duda) && <Icono nombre={dice.bien ? 'check' : 'helpCircle'} tamano={18} color="#fff" />}<Texto tipo="fuerte" color="#fff" centro numberOfLines={2} estilo={{ flexShrink: 1 }}>{dice.t}</Texto></View>
      <Redondo icono="search" nombre="Buscarla" onPress={buscar} />
    </View>
    <View style={{ position: 'absolute', right: 8, bottom: s.bottom + PANEL + 16, gap: 10 }}>
      <Redondo icono={una ? 'smartphone' : 'cards'} nombre={una ? 'De una en una. Pasar a seguidas' : 'Seguidas. Pasar a de una en una'} onPress={cambiarModo} />
      {luz && <Redondo icono="zap" nombre={luz.puesta ? 'Apagar la luz' : 'Encender la luz'} onPress={() => setLuz({ puesta: !luz.puesta })} />}
      {HAY_HOJAS && <Redondo icono="layoutGrid" nombre="Una hoja de álbum entera" onPress={() => navigation.replace('HojaDeAlbum')} />}<Redondo icono="image" nombre="Leer una foto" onPress={deFoto} /><Redondo icono="sliders" nombre="Ajustes del escáner" onPress={() => setAjustes(true)} />
    </View>
    {parada && <Toque hunde={0.98} accessibilityLabel="Escanear la siguiente" onPress={seguir} estilo={{ position: 'absolute', left: mx, top: my, width: mw, height: mh, borderRadius: 16, alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: 'rgba(5,9,13,.72)' }}><View style={{ width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' }}><Icono nombre="camera" tamano={34} color="#0b1218" /></View><Texto tipo="fuerte" color="#fff">Escanear la siguiente</Texto></Toque>}
    <Panel {...{ s, L, n, total, valor, quedan, todas, duda, buscar, idiomaFijo: idioma, yo, pc }} poner={(id, c) => { if (c.idioma) { ultimo.current = c.idioma; c.tocado = true; c.idiomaSeguro = true } cambiar(id, c) }} alTocar={setToca} abrirTodas={() => setTodasAbierta(true)} elegir={(c) => { const d = duda; setDuda(null); d.elegir(c) }} />
    {vuela && <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: mw, height: mh }, volando]}><Carta carta={vuela} ancho={mw} calidad="low" /></Animated.View>}
    <Hoja abierta={ajustes} alCerrar={() => setAjustes(false)} titulo="Escáner"><View>
      <Fila titulo="Añadir solas" debajo="Cada carta entra al reconocerla, en su versión corriente" izquierda={<Icono nombre="zap" tamano={26} color="medio" />} derecha={<Switch accessibilityLabel="Añadir solas" value={solas} onValueChange={(v) => { setSolas(v); guardar(CLAVE_SOLAS, v ? '1' : '0') }} trackColor={{ true: '#0b8a60', false: '#33424f' }} thumbColor="#fff" />} />
      <Texto tipo="chico" color="medio" estilo={{ paddingHorizontal: M, marginTop: 16, marginBottom: 4 }}>Todas en este idioma</Texto>
      {[{ id: '', nombre: 'El que ponga la carta' }, ...IDIOMAS.filter((i) => ['es', 'en', 'ja', 'zh', 'ko', 'fr', 'de', 'it', 'pt'].includes(i.id))].map((i) => <Fila key={i.id} titulo={i.nombre} izquierda={i.id ? <Bandera idioma={i.id} ancho={34} /> : <Icono nombre="sparkles" tamano={26} color="medio" />} derecha={i.id === idioma && <Icono nombre="check" color="bien" />} onPress={() => { setIdioma(i.id); guardar(CLAVE_IDIOMA, i.id); setAjustes(false); vibrar() }} />)}
    </View></Hoja>
    <Hoja abierta={todasAbierta && !toca} alCerrar={() => setTodasAbierta(false)} titulo={`${n} ${n === 1 ? 'carta' : 'cartas'}${total > 0 ? ` · ${euros(total)}` : ''}`} pie={!pc && quedan.length > 0 && <Boton ancho icono="plus" vibra={null} texto={quedan.length === 1 ? 'Añadirla' : `Añadir las ${quedan.length}`} onPress={todas} />}>
      <View>{L.map((f) => <Fila key={f.id} izquierda={<Carta carta={f.carta} ancho={44} />} titulo={nombreDeCarta(f.carta)} debajo={`${nombreDeSet(f.carta.tcg_sets || {})} · ${numeroDe(f.carta)}`} derecha={<View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}><Bandera idioma={f.idioma} ancho={24} /><Texto tipo="fuerte">{valor(f) ? euros(valor(f)) : ''}</Texto>{f.hecha && <Icono nombre="check" color="bien" />}</View>} onPress={() => setToca(f.id)} />)}</View>
    </Hoja>
    <Ajustar f={tocada} cerrar={() => setToca(null)} cambiar={(c) => cambiar(toca, c)} pedirPrecio={(c) => pedirPrecio(toca, c)} noEra={() => { setMal(tocada); setToca(null) }} quitar={() => { setL((x) => x.filter((y) => y.id !== toca)); setToca(null) }} ver={(c) => { setToca(null); navigation.navigate('Carta', { id: c.id, market: c.market, carta: c }) }} />
    <NoEraEsta f={mal} alCerrar={() => setMal(null)} buscar={buscar} />
    <PreguntarVersiones fichas={pregunta} alCerrar={() => setPregunta(null)} alAcabar={entrar} />
  </View></Seccion>
}

// Lo de abajo, siempre del mismo alto: vacío, la que acaba de salir, o las que hay que elegir.
function Panel({ s, L, n, total, valor, quedan, todas, duda, elegir, buscar, poner, alTocar, abrirTodas, yo, idiomaFijo, pc }) {
  const t = usarTema(); const f = L[0]
  return <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: PANEL + s.bottom, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: 14, paddingBottom: s.bottom + 12, backgroundColor: t.fondo }}>
    {duda ? <Animated.View key="duda" entering={FadeIn.duration(140)} style={{ flex: 1, gap: 10 }}>
      <View style={{ flex: 1, flexDirection: 'row', gap: 10, paddingHorizontal: M }}>{duda.T.map((c) => <Toque key={c.id} vibra="toque" accessibilityLabel={`${nombreDeCarta(c)}, ${nombreDeSet(c.tcg_sets || {})}`} onPress={() => elegir(c)} estilo={{ flex: 1, alignItems: 'center', gap: 3, paddingTop: 8, borderRadius: 18, backgroundColor: t.caja }}><Carta carta={c} ancho={84} /><Texto tipo="nota" numberOfLines={1} estilo={{ marginTop: 3, paddingHorizontal: 4, fontFamily: 'Inter_600SemiBold' }}>{nombreDeSet(c.tcg_sets || {})}</Texto><Texto tipo="nota" color="medio">{numeroDe(c)}</Texto></Toque>)}</View>
      <Boton suave icono="search" texto="Ninguna: buscarla" onPress={buscar} estilo={{ marginHorizontal: M, minHeight: 46 }} /></Animated.View>
    : f ? <View style={{ flex: 1, justifyContent: 'space-between' }}>
      <Animated.View key={f.id} entering={FadeInDown.delay(220).duration(170)} style={{ gap: 12 }}>
        <Toque hunde={0.985} onPress={() => alTocar(f.id)} accessibilityLabel={`${nombreDeCarta(f.carta)}. Cambiar`} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: M }}><Carta carta={f.carta} ancho={62} /><View style={{ flex: 1, gap: 3 }}><Texto tipo="titulo" numberOfLines={1}>{nombreDeCarta(f.carta)}</Texto><Texto tipo="chico" color="medio" numberOfLines={1}>{nombreDeSet(f.carta.tcg_sets || {})} · {numeroDe(f.carta)}</Texto><View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Texto tipo="chico" color="medio">{f.estado}{f.cantidad > 1 ? ` · ×${f.cantidad}` : ''}</Texto><Icono nombre="chevronDown" tamano={14} color="medio" /></View></View><View style={{ alignItems: 'flex-end', gap: 4 }}><Texto tipo="grande">{valor(f) ? euros(valor(f)) : ''}</Texto>{f.hecha ? <Icono nombre="check" color="bien" /> : !pc && <LaTengo carta={f.carta} />}</View></Toque>
        <Lenguas f={f} poner={poner} fijo={Boolean(idiomaFijo)} /></Animated.View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: M }}>
        <Toque vibra="toque" onPress={abrirTodas} accessibilityLabel={`Ver las ${n} cartas`} estilo={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 50 }}><View style={{ flexDirection: 'row' }}>{L.slice(0, 3).reverse().map((x, i) => <Animated.View key={x.id} layout={LinearTransition.duration(180)} exiting={FadeOut} style={{ marginLeft: i ? -16 : 0 }}><Carta carta={x.carta} ancho={30} /></Animated.View>)}</View><View><Texto tipo="fuerte">{n} {n === 1 ? 'carta' : 'cartas'}</Texto>{total > 0 && <Texto tipo="nota" color="medio">{euros(total)}</Texto>}</View></Toque>
        {pc ? <ConElOrdenador pc={pc} /> : quedan.length > 0 ? <Boton icono="plus" texto={!yo ? 'Entrar y añadir' : quedan.length === 1 ? 'La tengo' : `Añadir las ${quedan.length}`} vibra={null} onPress={todas} /> : <Texto tipo="fuerte" color="bien">En tu colección</Texto>}
      </View></View>
    : <View style={{ flex: 1, marginHorizontal: M, marginBottom: 6, borderRadius: 22, borderWidth: 2, borderStyle: 'dashed', borderColor: t.tenue, alignItems: 'center', justifyContent: 'center', gap: 6 }}><Icono nombre={pc ? 'monitor' : 'cards'} tamano={34} color={pc === 'va' ? 'bien' : 'medio'} /><Texto tipo="titulo">{pc ? VACIO_PC[pc][0] : 'Tus cartas caen aquí'}</Texto><Texto color="medio">{pc ? VACIO_PC[pc][1] : 'Pasa una y luego otra'}</Texto></View>}
  </View>
}
const ConElOrdenador = ({ pc }) => <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Icono nombre="monitor" tamano={20} color={pc === 'va' ? 'bien' : 'medio'} /><Texto tipo="fuerte" color={pc === 'va' ? 'bien' : 'medio'}>{DICE_PC[pc]}</Texto></View>
const VACIO_PC = { espera: ['Buscando tu ordenador…', 'Deja abierta allí la ventana del código'], va: ['Conectado con tu ordenador', 'Pasa una carta y sale allí'], fin: ['El ordenador ha cerrado', 'Vuelve a abrir la ventana y lee el código'] }
const DICE_PC = { espera: 'Buscándolo…', va: 'En el ordenador', fin: 'Se ha cerrado' }
// El idioma, a la vista siempre. Si no se ha podido leer, se pregunta.
function Lenguas({ f, poner, fijo }) {
  const t = usarTema(); const O = usarIdiomas(f.carta, f.idioma).L; const duda = !f.idiomaSeguro && !fijo && !f.hecha && O.length > 1
  if (O.length < 2 || f.hecha) return <View style={{ height: 44, paddingHorizontal: M, flexDirection: 'row', alignItems: 'center', gap: 9 }}><Bandera idioma={f.idioma} ancho={28} /><Texto color="medio">{idiomaDe(f.idioma)?.nombre}</Texto></View>
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginHorizontal: M, paddingLeft: 12, paddingRight: 4, height: 48, borderRadius: 24, backgroundColor: duda ? 'rgba(200,122,8,.26)' : t.caja }}>
    <Texto tipo="chico" color={duda ? 'texto' : 'medio'}>{duda ? '¿Idioma?' : 'Idioma'}</Texto>
    <Deslizable contentContainerStyle={{ gap: 3, alignItems: 'center' }}>{O.map((i) => <Toque key={i} vibra="toque" accessibilityLabel={idiomaDe(i)?.nombre} accessibilityState={{ selected: f.idioma === i }} onPress={() => poner(f.id, { idioma: i })} estilo={{ width: 46, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: f.idioma === i ? '#e4b44a' : 'transparent' }}><Bandera idioma={i} ancho={27} /></Toque>)}</Deslizable>
  </View>
}
// Tocar una: si no era esa, las parecidas; y su idioma, estado y cuántas.
export function Ajustar({ f, cerrar, cambiar, quitar, ver, pedirPrecio, noEra }) {
  const [u, setU] = useState(f); useEffect(() => { if (f) setU(f) }, [f]); const v = f || u
  return <Hoja abierta={Boolean(f)} alCerrar={cerrar} titulo={v ? nombreDeCarta(v.carta) : ' '} pie={<View style={{ flexDirection: 'row', gap: 10 }}><Boton suave texto="Quitar" icono="trash" onPress={quitar} estilo={{ flex: 1 }} /><Boton texto="Listo" onPress={cerrar} estilo={{ flex: 1 }} /></View>}>{v && <View style={{ gap: 16 }}>
    {v.hecha ? <View style={{ paddingHorizontal: M, gap: 12, alignItems: 'center' }}><Carta carta={v.carta} ancho={150} /><Texto color="medio">Ya está en tu colección</Texto><Boton suave texto="Ver la carta" onPress={() => ver(v.carta)} /></View> : <>
      {v.otras?.length > 0 && <View style={{ gap: 9 }}><Texto tipo="chico" color="medio" estilo={{ paddingHorizontal: M }}>O una de estas</Texto><Deslizable contentContainerStyle={{ gap: 10, paddingHorizontal: M }}>{[v.carta, ...v.otras].map((c, i) => <Toque key={`${c.id}${i}`} vibra="toque" accessibilityLabel={nombreDeCarta(c)} onPress={() => { if (!i) return; cambiar({ carta: c, otras: [v.carta, ...v.otras.filter((o) => o !== c)], variante: versionDe(c), versionDicha: false, V: null, P: null }); pedirPrecio(c) }} estilo={{ borderRadius: 9, borderWidth: 3, borderColor: i ? 'transparent' : '#e4b44a' }}><Carta carta={c} ancho={88} /></Toque>)}</Deslizable></View>}
      <EnAsia carta={v.carta} poner={(c) => { cambiar({ carta: c, idioma: ASIATICOS.includes(v.idioma) ? v.idioma : 'ja', idiomaSeguro: true, tocado: true, variante: versionDe(c), versionDicha: false, V: null, P: null, otras: [v.carta, ...(v.otras || []).filter((x) => x.id !== c.id)] }); pedirPrecio?.(c) }} />
      <Copia v={v} carta={v.carta} poner={(c) => cambiar(c.idioma ? { ...c, tocado: true, idiomaSeguro: true } : c.variante ? { ...c, versionDicha: true } : c)} />
      <Toque vibra="toque" onPress={noEra} estilo={{ flexDirection: 'row', gap: 9, minHeight: 46, alignItems: 'center', justifyContent: 'center' }}><Icono nombre="flag" tamano={18} color="medio" /><Texto tipo="fuerte" color="medio">No era esta</Texto></Toque></>}
  </View>}</Hoja>
}

// La misma carta en su edición asiática: el catálogo no trae las chinas, pero sí la japonesa de cada dibujo.
function EnAsia({ carta, poner }) {
  const { data } = useQuery({ queryKey: ['en-asia', carta.id], enabled: (carta.market || 'WEST') === 'WEST' && Boolean(carta.name_en || carta.name), queryFn: async () => { const { data } = await supabase.from('tcg_cards').select(COLUMNAS_CARTA).eq('market', 'JP').ilike('name_en', String(carta.name_en || carta.name).replace(/['’]/g, '%')).limit(12); return (data || []).sort((a, b) => (b.illustrator === carta.illustrator) - (a.illustrator === carta.illustrator)).slice(0, 4) } })
  if (!data?.length) return null
  return <View style={{ gap: 9 }}><View style={{ flexDirection: 'row', gap: 7, alignItems: 'center', paddingHorizontal: M }}><Texto tipo="chico" color="medio" estilo={{ marginRight: 2 }}>La misma, en asiático</Texto>{['ja', 'zh', 'ko'].map((l) => <Bandera key={l} idioma={l} ancho={20} />)}</View><Deslizable contentContainerStyle={{ gap: 10, paddingHorizontal: M }}>{data.map((c) => <Toque key={c.id} vibra="toque" accessibilityLabel={`${nombreDeCarta(c)}, ${nombreDeSet(c.tcg_sets || {})}`} onPress={() => poner(c)} estilo={{ gap: 4 }}><Carta carta={c} ancho={78} /><Texto tipo="nota" color="medio" centro>{c.tcg_sets?.tcg_online_code} {c.local_id}</Texto></Toque>)}</Deslizable></View>
}
