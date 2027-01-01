// UNA HOJA DE ÁLBUM ENTERA (tanda 1683). Una foto, y salen las nueve. Las que no están claras preguntan; las demás entran
// de una vez en tu colección y, si quieres, en una página de un álbum, cada una en su bolsillo.
import { useEffect, useRef, useState } from 'react'
import { ScrollView, View, useWindowDimensions } from 'react-native'
import { CameraView, useCameraPermissions } from 'expo-camera'
import { launchImageLibraryAsync } from 'expo-image-picker'
import { Image } from 'expo-image'
import { useIsFocused } from '@react-navigation/native'
import { useQueryClient } from '@tanstack/react-query'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Animated, { FadeIn, FadeInDown, FlipInYLeft, ZoomIn, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated'
import { aparecer } from '../base/muelle'
import { HAY_HOJAS, soltarFoto } from '../../modules/lector'
import { tapado } from '../../../js/mi-coleccion/encaje.js'
import { FIRME, FORMAS, encajar, enPartes, idiomaDeLaHoja, ponerHoja, rejilla, repetidas } from '../base/hoja-de-album'
import { M, Seccion, usarTema } from '../base/tema'
import { usarYo } from '../base/sesion'
import { avisar } from '../base/avisar'
import { guardarPreferencia, leerPreferencia } from '../base/preferencias'
import { supabase } from '../base/supabase'
import { Bandera } from '../piezas/Bandera'
import { Carta, PROPORCION } from '../piezas/Carta'
import { cartaDeHueco, usarPistas } from '../piezas/Camara'
import { Hoja } from '../piezas/Hoja'
import { Icono } from '../piezas/Icono'
import { Texto } from '../piezas/Texto'
import { Toque, vibrar } from '../piezas/Toque'
import { Boton, Siluetas, Vacio } from '../piezas/base'
import { usarAnadir, valorDeCopia } from '../datos/coleccion'
import { AlbumNuevo, ElegirCarta, Tapa, usarAlbumes } from './Album'
import { Redondo } from './Carta'
import { Ajustar, alMirar, faltaVersion, suIdioma, versionDe } from './Escaner'
import { PreguntarVersiones } from '../piezas/CualVersion'
import { NoEraEsta } from './NoEraEsta'
import { ponerPagina } from '../tienda/albumes-datos'
import { mensajeDe } from '../tienda/datos'
import { ESTADO_POR_DEFECTO, euros } from '../../../js/cardmarket.js'
import { nombreDeCarta, nombreDeSet } from '../../../js/catalogo-series.js'
import { preciosGuardados } from '../../../js/mi-coleccion/datos.js'
import { MAX_CARTAS, bolsilloDe, esDeSet } from '../../../js/mi-coleccion/album-sitio.js'
import { rejillaDe } from '../../../js/mi-coleccion/album-forma.js'

const AMBAR = '#f0a940', VERDE = '#0b8a60'
// `tienda`: la página es de un álbum de TU TIENDA (1746). Las leídas se buscan en tu stock y va cada una a su hueco.
export default function HojaDeAlbum({ route, navigation }) {
  const { tienda = null, album = tienda, pagina = null, foto: deFuera = null } = route.params || {}
  const s = useSafeAreaInsets(), { width, height } = useWindowDimensions(), t = usarTema(), yo = usarYo(), pistas = usarPistas(), enfocada = useIsFocused(), qc = useQueryClient()
  const [permiso, pedir] = useCameraPermissions(), cam = useRef(null)
  const [forma, setForma] = useState(() => FORMAS.find((f) => f.id === (album?.rejilla || leerPreferencia('hoja-forma'))) || FORMAS[0])
  const [foto, setFoto] = useState(null), [H, setH] = useState([]), [va, setVa] = useState(false), [luz, setLuz] = useState(false)
  const [duda, setDuda] = useState(null), [toca, setToca] = useState(null), [mal, setMal] = useState(null), [busca, setBusca] = useState(null), [hecha, setHecha] = useState(false), [aAlbum, setAAlbum] = useState(false)
  const anadir = usarAnadir(), vuelta = useRef(0)
  const [guarda, setGuarda] = useState(false), [faltan, setFaltan] = useState(null), [ocupados, setOcupados] = useState('')
  // La cámara y la foto son de 3 a 4: lo que cae en un hueco de la pantalla cae en el mismo de la foto.
  const w = Math.floor(Math.min(width, (height - s.top - s.bottom - 66 - 190) * 0.75)), h = Math.round(w / 0.75), R = rejilla(forma, w, h), lado = (width - w) / 2
  useEffect(() => () => { vuelta.current = -1; soltarFoto() }, [])
  const cambiar = (i, c) => setH((x) => x.map((y, k) => (k === i ? { ...y, ...(typeof c === 'function' ? c(y) : c) } : y)))
  const [pregunta, setPregunta] = useState(null)
  // `cajas`: los huecos recolocados, si la foto salió torcida.
  const [cajas, setCajas] = useState(null), [repasa, setRepasa] = useState(false)
  const precio = (i, c) => { alMirar(c, (x) => cambiar(i, x)); preciosGuardados([c.id]).then((P) => cambiar(i, { P }), () => {}) }
  const ficha = (x, i) => ({ ...x, id: `h${i}`, mercado: x.carta.market || 'WEST', estado: ESTADO_POR_DEFECTO, variante: versionDe(x.carta), cantidad: 1 })

  const leer = async (uri) => {
    const v = ++vuelta.current; setFoto(uri); setHecha(false); setCajas(null); setRepasa(true); setH(R.map(() => ({ espera: true })))
    // Tres vueltas como mucho: en las siguientes, con la rejilla recolocada, solo lo que falta o lo que no convence.
    // Lo que tú ya has tocado, se respeta.
    const pon = (i, c) => cambiar(i, (f) => (f.dicha ? {} : c))
    let D = R; const L = R.map(() => null), puestas = new Map()
    for (let k = 0; k < 3; k++) {
      for (let i = 0; i < R.length; i++) {
        if (L[i]?.p >= (k ? FIRME : 0.75)) continue
        let x; try { x = await cartaDeHueco(uri, enPartes(D[i], w, h), pistas, '') } catch { x = { carta: null } }
        if (vuelta.current !== v) return
        if (x.carta && x.fuerza > (L[i]?.p || 0)) { L[i] = { p: x.fuerza, q: x.esquinas?.map((n, j) => n * (j % 2 ? h : w)) }; if (puestas.get(i) !== x.carta.id) { puestas.set(i, x.carta.id); vibrar('toque'); pon(i, { ...ficha(x, i), espera: false, vacio: false, nada: false }); precio(i, x.carta) } }
        else if (!L[i]) pon(i, x.vacio ? { espera: false, vacio: true, nada: false } : { espera: false, nada: true, vacio: false })
      }
      for (const i of repetidas(L, D)) { L[i] = null; puestas.delete(i); pon(i, { carta: null, nada: true, vacio: false }) }
      if (k === 2 || L.every((x) => x?.p >= FIRME)) break
      const N = encajar(L, R, forma); if (!N) break
      D = N; setCajas(N)
    }
    const vistas = puestas.size; setRepasa(false)
    soltarFoto(); vibrar(vistas ? 'bien' : 'mal')
    // Las que no traen idioma, el de las demás de la hoja.
    setH((L) => { const id = idiomaDeLaHoja(L); return L.map((f) => (f.carta && !f.idiomaSeguro ? { ...f, idioma: f.mercado === 'JP' ? 'ja' : id, ...suIdioma({ ...f, idioma: f.mercado === 'JP' ? 'ja' : id }) } : f)) })
  }
  const disparar = async () => { if (va) return; setVa(true); vibrar('golpe'); try { const f = await cam.current.takePictureAsync({ quality: 0.92, shutterSound: false }); await leer(f.uri) } catch { avisar('No ha salido la foto. Prueba otra vez', 'error') } setVa(false) }
  const deFotos = async () => { const r = await launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1, allowsEditing: true, aspect: [3, 4] }); const u = r.assets?.[0]?.uri; if (u) leer(u) }
  // Una foto que llega ya hecha: compartida con PokeDoc desde otra app.
  useEffect(() => { if (deFuera && pistas.codigos.length) leer(deFuera) }, [deFuera, pistas.codigos.length > 0])
  const otra = () => { vuelta.current++; setFoto(null); setCajas(null); setRepasa(false); setH([]); setHecha(false) }

  const leyendo = repasa || H.some((f) => f.espera), C = H.filter((f) => f.carta), dudas = H.filter((f) => f.carta && !f.segura && !f.dicha).length
  const valor = (f) => (f.P ? valorDeCopia({ card_id: f.carta.id, market: f.carta.market, idioma: f.idioma, variante: f.variante, cantidad: 1 }, f.P) : null)
  const total = C.reduce((n, f) => n + (valor(f) || 0) * f.cantidad, 0)
  const anadirTodas = () => {
    if (!yo) return navigation.navigate('Entrar')
    if (dudas) return setDuda(H.findIndex((f) => f.carta && !f.segura && !f.dicha))
    if (tienda) return enLaTienda()
    const sin = faltaVersion(C); if (sin.length) return setPregunta(sin); entrar({})
  }
  const enLaTienda = async () => {
    setGuarda(true)
    try {
      const base = pagina * R.length, r = await ponerPagina(yo, tienda, base, H.map((f, i) => f.carta && { i, card_id: f.carta.id, market: f.carta.market || 'WEST', idioma: f.idioma, variante: f.variante, carta: f.carta }).filter(Boolean))
      vibrar('bien'); const dicho = r.puestas ? (r.puestas === 1 ? 'Una en su hueco' : `${r.puestas} en su hueco`) : null; if (dicho) avisar(dicho)
      const otra = r.ocupados ? (r.ocupados === 1 ? 'Un hueco tenía ya otra carta: sigue igual.' : `${r.ocupados} huecos tenían ya otra carta: siguen igual.`) : ''
      if (!r.faltan.length) { if (otra) avisar(otra); return navigation.goBack() }
      setOcupados(otra); setFaltan(r.faltan)
    } catch (e) { vibrar('mal'); avisar(mensajeDe(e, 'No se han podido meter'), 'error') }
    setGuarda(false)
  }
  const entrar = (d) => {
    setPregunta(null)
    vibrar('bien'); for (const f of C) anadir.mutate({ carta: f.carta, card_id: f.carta.id, idioma: f.idioma, estado: f.estado, variante: d[f.id] || f.variante, gradeo: f.gradeo, precio_compra: f.precio_compra, cantidad: f.cantidad }); setHecha(true)
    if (album) meter(album); else avisar(C.length === 1 ? 'Añadida a tu colección' : `${C.length} añadidas a tu colección`)
  }
  const meter = async (x) => {
    setAAlbum(false)
    const { data: f, error } = await supabase.from('user_albums').select('*').eq('id', x.id).maybeSingle(); if (error || !f) return avisar('No se ha podido guardar', 'error')
    const suya = rejillaDe(f.rejilla), { porPagina } = suya, r = ponerHoja(f.cartas, H.map((y) => (y.carta ? bolsilloDe(y.carta) : null)), { misma: (f.rejilla || '3x3') === forma.id, porPagina, pagina: x.id === album?.id ? pagina : null, tope: MAX_CARTAS, tapa: (n) => tapado(f.fondos, n, suya) })
    const paginas = f.paginas ? Math.max(f.paginas, Math.ceil(r.cartas.length / porPagina)) : f.paginas
    const g = await supabase.from('user_albums').update({ cartas: r.cartas, paginas, updated_at: new Date().toISOString() }).eq('id', x.id); if (g.error) return avisar('No se ha podido guardar', 'error')
    qc.setQueryData(['album', x.id], (z) => z && { ...z, cartas: r.cartas, paginas }); qc.invalidateQueries({ queryKey: ['albumes'] }); vibrar('bien'); avisar(r.fuera ? `En ${x.nombre}, menos ${r.fuera}: está lleno` : `En ${x.nombre}, página ${r.pagina + 1}`)
    if (album) navigation.goBack()
  }
  const elegir = (i, c) => { cambiar(i, { carta: c, otras: [H[i].carta, ...(H[i].otras || [])].filter((o) => o && o !== c), variante: versionDe(c), versionDicha: false, V: null, dicha: true, P: null, vacio: false, nada: false }); precio(i, c); const n = H.findIndex((f, k) => k !== i && f.carta && !f.segura && !f.dicha); setDuda(n < 0 ? null : n); vibrar('bien') }
  const poner = (i, c) => { cambiar(i, { ...ficha({ carta: c, otras: [], idioma: (c.market || 'WEST') === 'JP' ? 'ja' : idiomaDeLaHoja(H) }, i), dicha: true, vacio: false, nada: false }); precio(i, c); setBusca(null) }

  if (!HAY_HOJAS) return <Vacio icono="camera" titulo="Aquí no hay escáner" texto="Funciona en la app del móvil." boton="Volver" onPress={navigation.goBack} />
  const f0 = duda != null ? H[duda] : null
  return <Seccion value={tienda ? 'Tienda' : 'Colección'}><View style={{ flex: 1, backgroundColor: '#05090d' }}>
    <View style={{ height: 58, marginTop: s.top + 4, marginBottom: 4, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 8 }}>
      <Redondo icono={foto ? 'arrowLeft' : 'x'} nombre={foto ? 'Otra foto' : 'Cerrar'} onPress={foto ? otra : navigation.goBack} />
      <Texto tipo="titulo" color="#fff" centro numberOfLines={1} estilo={{ flex: 1 }}>{!foto ? 'La hoja, dentro de la rejilla' : leyendo ? 'Mirando…' : dudas ? `${dudas === 1 ? 'Una sin aclarar' : `${dudas} sin aclarar`}` : `${C.length} ${C.length === 1 ? 'carta' : 'cartas'}`}</Texto>
      {!foto && permiso?.granted ? <Redondo icono="zap" nombre={luz ? 'Apagar la luz' : 'Encender la luz'} onPress={() => setLuz(!luz)} /> : <View style={{ width: 46 }} />}
    </View>
    <View style={{ width: w, height: h, marginLeft: lado, overflow: 'hidden', borderRadius: 22, backgroundColor: '#0d1822' }}>
      {foto ? <Image source={foto} style={{ position: 'absolute', inset: 0, opacity: leyendo ? 0.75 : 0.28 }} contentFit="cover" />
        : permiso?.granted ? enfocada && <CameraView ref={cam} style={{ position: 'absolute', inset: 0 }} facing="back" ratio="4:3" enableTorch={luz} animateShutter={false} />
        : <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 30 }}><Icono nombre="camera" tamano={46} color="#fff" /><Texto color="#fff" centro>Hace falta la cámara. La foto no sale de tu móvil.</Texto><Boton texto="Dejar usar la cámara" onPress={pedir} /></View>}
      {(foto || permiso?.granted) && (cajas || R).map((c, i) => <Hueco key={`${forma.id}${i}`} c={c} f={H[i]} i={i} foto={Boolean(foto)} valor={H[i]?.carta ? valor(H[i]) : null} hecha={hecha} onPress={() => { const f = H[i]; if (!f || f.espera || hecha) return; if (!f.carta) return setBusca(i); if (!f.segura && !f.dicha) return setDuda(i); setToca(i) }} />)}
    </View>
    <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: M, paddingBottom: s.bottom + 8, gap: 14 }}>
      {!foto ? <>
        {!album && <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8 }}>{FORMAS.map((x) => <Toque key={x.id} vibra="toque" accessibilityLabel={`${x.columnas * x.filas} bolsillos`} accessibilityState={{ selected: x.id === forma.id }} onPress={() => { setForma(x); guardarPreferencia('hoja-forma', x.id) }} estilo={{ width: 62, height: 58, borderRadius: 18, alignItems: 'center', justifyContent: 'center', gap: 5, backgroundColor: x.id === forma.id ? '#fff' : 'rgba(255,255,255,.12)' }}><Dibujo {...x} color={x.id === forma.id ? '#0d1b2a' : '#fff'} /><Texto tipo="nota" color={x.id === forma.id ? '#0d1b2a' : '#fff'}>{x.columnas * x.filas}</Texto></Toque>)}</View>}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 34 }}><Redondo icono="image" nombre="Elegir una foto" onPress={deFotos} />
          <Toque accessibilityLabel="Hacer la foto" disabled={va || !permiso?.granted} hunde={0.9} onPress={disparar} estilo={{ width: 82, height: 82, borderRadius: 41, borderWidth: 5, borderColor: '#fff', alignItems: 'center', justifyContent: 'center', opacity: permiso?.granted ? 1 : 0.4 }}><View style={{ width: 62, height: 62, borderRadius: 31, backgroundColor: '#e4b44a' }} /></Toque><View style={{ width: 46 }} /></View>
      </> : hecha ? <Animated.View entering={FadeInDown} style={{ gap: 10 }}>{!album && <Boton icono="book" texto="Ponerlas en un álbum" onPress={() => setAAlbum(true)} />}<Boton suave icono="camera" texto="Otra hoja" onPress={otra} /></Animated.View>
        : <Animated.View entering={FadeIn} style={{ gap: 12 }}><View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><View style={{ flexDirection: 'row', gap: 6 }}>{[...new Set(C.map((f) => f.idioma).filter(Boolean))].map((x) => <Bandera key={x} idioma={x} ancho={28} />)}</View><Texto tipo="cifra" color="#fff">{total > 0 ? euros(total) : ' '}</Texto></View>
          <Boton icono={dudas ? 'eye' : 'plus'} vibra={null} desactivado={leyendo || guarda || !C.length} texto={guarda ? 'Buscando en tu stock…' : leyendo ? `${H.filter((f) => !f.espera).length} de ${H.length}` : !C.length ? 'No veo ninguna' : dudas ? 'Aclarar las que faltan' : tienda ? `A la página ${pagina + 1}` : !yo ? 'Entrar y añadir' : C.length === 1 ? 'La tengo' : `Tengo las ${C.length}`} onPress={anadirTodas} /></Animated.View>}
    </View>
    <Hoja abierta={duda != null} alCerrar={() => setDuda(null)} titulo="¿Cuál es?">{f0?.carta && <View style={{ paddingHorizontal: M, gap: 16 }}>
      {f0.foto && <Image source={f0.foto} style={{ width: 118, height: 118 / PROPORCION, borderRadius: 9, alignSelf: 'center' }} contentFit="cover" />}
      <View style={{ flexDirection: 'row', gap: 10 }}>{[f0.carta, ...(f0.otras || [])].slice(0, 3).map((c) => <Toque key={`${c.market}${c.id}`} onPress={() => elegir(duda, c)} accessibilityLabel={`${nombreDeCarta(c)}, ${nombreDeSet(c.tcg_sets || {})}`} estilo={{ flex: 1, alignItems: 'center', gap: 5, padding: 9, borderRadius: 18, backgroundColor: t.caja }}><Carta carta={c} ancho={(width - 2 * M - 20) / 3 - 18} /><Texto tipo="nota" numberOfLines={1}>{nombreDeSet(c.tcg_sets || {})}</Texto><Texto tipo="nota" color="medio">{c.local_id}</Texto></Toque>)}</View>
      <View style={{ flexDirection: 'row', gap: 10 }}><Boton suave icono="search" texto="Buscarla" onPress={() => { setBusca(duda); setDuda(null) }} estilo={{ flex: 1 }} /><Boton suave texto="No la metas" onPress={() => { const i = duda; cambiar(i, { carta: null, vacio: true }); const n = H.findIndex((f, k) => k !== i && f.carta && !f.segura && !f.dicha); setDuda(n < 0 ? null : n) }} estilo={{ flex: 1 }} /></View>
    </View>}</Hoja>
    <Ajustar f={toca != null ? H[toca] : null} cerrar={() => setToca(null)} cambiar={(c) => cambiar(toca, c)} pedirPrecio={(c) => precio(toca, c)} noEra={() => { setMal(H[toca]); setToca(null) }} quitar={() => { cambiar(toca, { carta: null, vacio: true }); setToca(null) }} ver={() => {}} />
    <NoEraEsta f={mal} alCerrar={() => setMal(null)} buscar={() => { const i = H.findIndex((f) => f.id === mal?.id); setMal(null); if (i >= 0) setBusca(i) }} />
    <ElegirCarta abierta={busca != null} cerrar={() => setBusca(null)} titulo="¿Qué carta es?" desde="todas" elegir={(c) => poner(busca, c)} />
    <PreguntarVersiones fichas={pregunta} alCerrar={() => setPregunta(null)} alAcabar={entrar} />
    <Hoja abierta={Boolean(faltan)} alCerrar={navigation.goBack} titulo={faltan?.length === 1 ? 'Una no está en tu stock' : `${faltan?.length || 0} no están en tu stock`} pie={<View style={{ gap: 8 }}><Boton ancho icono="plus" texto={faltan?.length === 1 ? 'Añadirla a mi stock' : 'Añadirlas a mi stock'} onPress={() => navigation.replace('EntrarStock', { cartas: faltan.map((f) => f.carta), idiomas: faltan.map((f) => f.idioma), enAlbum: { id: tienda.id, nombre: tienda.nombre, sitios: faltan.map((f) => ({ card_id: f.card_id, market: f.market, posicion: pagina * R.length + f.i })) } })} /><Boton ancho suave texto="Ahora no" onPress={navigation.goBack} /></View>}><View style={{ gap: 14 }}><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: M }}>{(faltan || []).map((f) => <Carta key={f.i} carta={f.carta} ancho={(width - 2 * M - 30) / 4} />)}</View><Texto color="medio" estilo={{ paddingHorizontal: M }}>{faltan?.length === 1 ? 'Le pones precio y va a su hueco.' : 'Les pones precio y van a su hueco.'}{ocupados ? ` ${ocupados}` : ''}</Texto></View></Hoja>
    <EnQueAlbum abierta={aAlbum} cerrar={() => setAAlbum(false)} elegir={meter} />
  </View></Seccion>
}
const Dibujo = ({ columnas, filas, color }) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 2, width: columnas * 7 + (columnas - 1) * 2 }}>{Array.from({ length: columnas * filas }, (_, i) => <View key={i} style={{ width: 7, height: filas > 3 ? 5 : 7, borderRadius: 1.5, backgroundColor: color }} />)}</View>

function Hueco({ c, f, i, foto, valor, hecha, onPress }) {
  const late = useSharedValue(0.35); const espera = Boolean(f?.espera)
  useEffect(() => { late.value = espera ? withRepeat(withSequence(withTiming(1, { duration: 520 }), withTiming(0.35, { duration: 520 })), -1) : 1 }, [espera])
  const st = useAnimatedStyle(() => ({ opacity: late.value })), m = Math.max(4, c.w * 0.045), an = Math.min(c.w - 2 * m, (c.h - 2 * m) * PROPORCION), duda = f?.carta && !f.segura && !f.dicha
  const caja = { position: 'absolute', left: c.x, top: c.y, width: c.w, height: c.h, alignItems: 'center', justifyContent: 'center' }
  if (!foto || espera) return <Animated.View pointerEvents="none" style={[caja, espera && st]}><View style={{ width: an + 4, height: an / PROPORCION + 4, borderRadius: 9, borderWidth: 2.5, borderColor: espera ? '#e4b44a' : 'rgba(255,255,255,.85)' }} /></Animated.View>
  if (!f) return null
  if (!f.carta) return <Toque onPress={onPress} disabled={hecha} accessibilityLabel={`Bolsillo ${i + 1}, vacío. Poner una carta`} estilo={caja}><View style={{ width: an, height: an / PROPORCION, borderRadius: 9, borderWidth: 2, borderStyle: 'dashed', borderColor: f.nada ? AMBAR : 'rgba(255,255,255,.35)', alignItems: 'center', justifyContent: 'center' }}>{!hecha && <Icono nombre={f.nada ? 'search' : 'plus'} tamano={22} color={f.nada ? AMBAR : 'rgba(255,255,255,.5)'} />}</View></Toque>
  return <Animated.View entering={FlipInYLeft.duration(300)} style={caja}><Toque hunde={0.95} onPress={onPress} accessibilityLabel={`${nombreDeCarta(f.carta)}${duda ? '. Sin aclarar' : ''}`} estilo={{ alignItems: 'center' }}><View style={{ borderRadius: 8, borderWidth: 3, borderColor: duda ? AMBAR : 'transparent' }}><Carta carta={f.carta} ancho={an - 6} /></View>
    {duda && <Animated.View entering={aparecer()} style={{ position: 'absolute', top: -7, right: -7, width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: AMBAR }}><Texto tipo="fuerte" color="#2a1a04">?</Texto></Animated.View>}
    {hecha && <Animated.View entering={ZoomIn.delay(i * 40)} style={{ position: 'absolute', top: -7, right: -7, width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: VERDE }}><Icono nombre="check" tamano={17} color="#fff" /></Animated.View>}
    {!duda && valor > 0 && <View style={{ position: 'absolute', bottom: 5, height: 24, paddingHorizontal: 9, borderRadius: 12, justifyContent: 'center', backgroundColor: 'rgba(5,9,13,.86)' }}><Texto tipo="nota" color="#fff" estilo={{ fontFamily: 'Inter_700Bold' }}>{euros(valor)}</Texto></View>}
  </Toque></Animated.View>
}
function EnQueAlbum({ abierta, cerrar, elegir }) {
  const q = usarAlbumes(), { width } = useWindowDimensions(), w = (width - 2 * M - 14) / 2, [nuevo, setNuevo] = useState(false)
  const L = (q.data || []).filter((x) => !esDeSet(x))
  return <><Hoja abierta={abierta && !nuevo} alCerrar={cerrar} titulo="¿En cuál?" pie={<Boton icono="plus" texto="Un álbum nuevo" onPress={() => setNuevo(true)} />}><ScrollView style={{ maxHeight: 420 }} contentContainerStyle={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14, paddingHorizontal: M }}>{q.isPending && abierta ? <Siluetas n={2} alto={120} /> : L.map((x) => <Toque key={x.id} onPress={() => elegir(x)} accessibilityLabel={x.nombre}><Tapa x={x} ancho={w} /><Texto tipo="fuerte" numberOfLines={1} estilo={{ width: w, marginTop: 8 }}>{x.nombre}</Texto></Toque>)}</ScrollView></Hoja>
    <AlbumNuevo abierta={nuevo} cerrar={() => setNuevo(false)} abrir={(x) => { setNuevo(false); elegir(x) }} /></>
}
