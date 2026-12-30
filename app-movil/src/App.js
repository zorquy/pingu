// PokeDoc, la app: cinco secciones y todo lo que se abre desde ellas. Aquí no hay ninguna página
// web: cada pantalla está hecha con piezas del móvil.
import './base/arranque'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { ActivityIndicator, AppState, Linking, Platform, View } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { KeyboardProvider } from 'react-native-keyboard-controller'
import { DarkTheme, DefaultTheme, NavigationContainer, createNavigationContainerRef } from '@react-navigation/native'
import { createNativeStackNavigator } from '@react-navigation/native-stack'
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs'
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'
import { focusManager } from '@tanstack/react-query'
import { StatusBar } from 'expo-status-bar'
import * as Inicial from 'expo-splash-screen'
import { useFonts } from 'expo-font'
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from '@expo-google-fonts/inter'
import { Outfit_600SemiBold, Outfit_700Bold } from '@expo-google-fonts/outfit'
import { cliente, persistir } from './base/datos'
import { estoyEn, vigilarFallos } from './base/fallos'
import { LETRA, Seccion, Tema, usarTema } from './base/tema'
import { Preferencias } from './base/preferencias'
import { Sesion, usarSesion } from './base/sesion'
import { abrirEnlace, destino, fuera, pantallaDe, modoTienda } from './enlaces'
import { Barra } from './navegacion'
import { Avisador } from './piezas/Avisador'
import { Escena } from './piezas/Escena'
import { Bienvenida } from './piezas/Bienvenida'
import { VersionNueva } from './piezas/VersionNueva'
import { Arranque } from './piezas/Arranque'
import { Guarda } from './piezas/Guarda'
import { SinCobertura } from './piezas/SinCobertura'
import { conCerrojo } from './piezas/Cerrojo'
import { DejarWidgets } from './datos/widgets'
import { AlEntrar } from './datos/alEntrar'
import { AvisosDelMovil } from './datos/avisos-movil'
import { EnQueMovil } from './datos/en-que-movil'
import { abrirAviso } from './datos/abrir-aviso'
import { OfrecerAvisos } from './piezas/OfrecerAvisos'
import Inicio from './pantallas/Inicio'
import Aprender, { TemaDeGuias } from './pantallas/Aprender'
import Coleccion from './pantallas/Coleccion'
import Comunidad, { Sala } from './pantallas/Foro'
import Jugar from './pantallas/Jugar'
import Expansion from './pantallas/Expansion'
import Carta from './pantallas/Carta'
import Guia from './pantallas/Guia'
import Curso from './pantallas/Curso'
import Reto from './pantallas/Retos'
import TemaDelForo, { TemaNuevo } from './pantallas/Tema'
import Persona from './pantallas/Persona'
import Tienda from './pantallas/Tienda'
import Evento from './pantallas/Evento'
import Torneo from './pantallas/Torneo'
import { EntradaQR, TuMesa } from './pantallas/TorneoJugar'
import { Consola, MesasDeJuez, Puerta, ResolverMesa, Tele } from './pantallas/TorneoJuez'
import Buscar from './pantallas/Buscar'
import Mensajes, { Conversacion } from './pantallas/Mensajes'
import { Ajustes, Entrar, MisCartas } from './pantallas/Cuenta'
import { Avisos } from './pantallas/Avisos'
import { Logros } from './pantallas/Logros'
import Foto from './pantallas/Foto'
import Trato, { Proponer } from './pantallas/Trato'
import Album from './pantallas/Album'
import Escaner from './pantallas/Escaner'
import HojaDeAlbum from './pantallas/HojaDeAlbum'
import FotoCompartida from './pantallas/FotoCompartida'
import { BuscadorDelIphone } from './datos/buscador-iphone'
import { LoCompartido } from './piezas/LoCompartido'
import { PideCodigo, QueAvisos, Seguridad } from './pantallas/Seguridad'
import { Estrenar, UnirAlEntrar } from './piezas/Estrenar'
import Tablero from './pantallas/Tablero'
import EnPersona from './pantallas/EnPersona'
import Historia from './pantallas/Historia'
import Clasificacion from './pantallas/Clasificacion'
import ProductosDeSet from './pantallas/ProductosDeSet'
import { MenuDeCarta } from './pantallas/MenuDeCarta'
import Mazo from './pantallas/Mazo'
import MazoMeta from './pantallas/MazoMeta'
import TuAnio from './pantallas/TuAnio'
import Repeticion, { Repeticiones } from './pantallas/Repeticion'
import CrearTorneo from './pantallas/CrearTorneo'
import EditarPerfil from './pantallas/EditarPerfil'
import * as Vistas from './pantallas/Vistas'
import Producto from './pantallas/Producto'
import * as Tuyo from './pantallas/Tuyo'
import { SeccionesDeTienda } from './tienda/Secciones'
import Mostrador from './tienda/Mostrador'
import { Caja as CajaT } from './tienda/Panel'
import { Catalogo as CatalogoT, Lotes as LotesT } from './tienda/Stock'
import { Datos as DatosT, Novedades as NovedadesT, TorneosDeTienda as TorneosT } from './tienda/TuTienda'
import EntrarStock from './tienda/EntrarStock'
import { ExpansionDeTienda } from './tienda/Stock'
import { Reservar } from './tienda/Pedidos'
import { AlbumDeStock } from './tienda/Albumes'
import AlbumDeTienda from './pantallas/AlbumDeTienda'
import { QRGrande } from './tienda/TuTienda'

// Lo de una tienda que no es una parte de ninguna sección: se abre encima, con su cabecera (1713).
const deTienda = (C) => function SueltaDeTienda(p) { return <Seccion value="Tienda"><View style={{ flex: 1 }}><C {...p} /></View></Seccion> }
const SUELTAS_DE_TIENDA = [['CajaDeTienda', 'Caja de hoy', CajaT], ['CatalogoDeTienda', 'Por expansión', CatalogoT], ['LotesDeTienda', 'Lotes', LotesT], ['DatosDeTienda', 'Tus datos', DatosT], ['NovedadesDeTienda', 'Novedades', NovedadesT], ['TorneosDeTienda', 'Torneos', TorneosT]].map(([n, x, C]) => [n, x, deTienda(C)])

vigilarFallos()
Inicial.preventAutoHideAsync().catch(() => {})
const nombreReal = (n) => (n === 'LaCarta' ? 'Carta' : n)
const conGuarda = ({ children, route }) => <Guarda nombre={nombreReal(route.name)}>{children}</Guarda>
const Pila = createNativeStackNavigator()
const Pestanas = createBottomTabNavigator()
const nav = createNavigationContainerRef()
if (__DEV__) { globalThis.__nav = nav; globalThis.__ir = (u) => nav.navigate(...destino(pantallaDe(u))) } // para las capturas de prueba

// Lo que enseña lo que vale tu colección, detrás de la huella si la has puesto.
const MisCartasCerrada = conCerrojo(MisCartas)
const CON_CERROJO = Object.fromEntries(['Movimientos', 'Estadisticas', 'ImagenDeColeccion'].map((n) => [n, conCerrojo(Vistas[n])]))
// Sin número en Comunidad (1735): contaba los mensajes privados, que ya van en el sobre de arriba, y los del foro van en la campana.
function Secciones() {
  return (
    <Pestanas.Navigator tabBar={(p) => <Barra {...p} />} screenOptions={{ headerShown: false, lazy: true, animation: 'fade' }}>
      <Pestanas.Screen name="Inicio" component={Inicio} />
      <Pestanas.Screen name="Aprender" component={Aprender} />
      <Pestanas.Screen name="Colección" component={Coleccion} />
      <Pestanas.Screen name="Comunidad" component={Comunidad} />
      <Pestanas.Screen name="Jugar" component={Jugar} />
    </Pestanas.Navigator>
  )
}
const opcionesDePila = (t) => ({ title: '', headerShadowVisible: false, headerBackButtonDisplayMode: 'minimal', headerTintColor: t.texto, headerStyle: { backgroundColor: t.fondo }, headerTitleStyle: { fontFamily: LETRA.tituloMedio, fontSize: 19 }, contentStyle: { backgroundColor: t.fondo }, animation: 'slide_from_right', animationDuration: 260, fullScreenGestureEnabled: true })
// Todo lo que se abre desde las secciones. La `Carta` va la última y es transparente: crece encima de lo que haya.
const lasPantallas = (
  <>
    <Pila.Screen name="Expansion" component={Expansion} />
    <Pila.Screen name="Guia" component={Guia} options={{ headerShown: false }} />
    <Pila.Screen name="TemaDeGuias" component={TemaDeGuias} />
    <Pila.Screen name="Curso" component={Curso} options={{ headerShown: false, animation: 'slide_from_bottom' }} />
    <Pila.Screen name="Reto" component={Reto} options={{ headerShown: false, animation: 'slide_from_bottom', gestureEnabled: false }} />
    <Pila.Screen name="Sala" component={Sala} />
    <Pila.Screen name="Tema" component={TemaDelForo} />
    <Pila.Screen name="TemaNuevo" component={TemaNuevo} options={{ animation: 'slide_from_bottom' }} />
    <Pila.Screen name="Persona" component={Persona} options={{ headerShown: false }} />
    <Pila.Screen name="Tienda" component={Tienda} />
    <Pila.Screen name="AlbumDeTienda" component={AlbumDeTienda} />
    <Pila.Screen name="Evento" component={Evento} />
    <Pila.Screen name="Torneo" component={Torneo} />
    <Pila.Screen name="TuMesa" component={TuMesa} options={{ headerShown: false, animation: 'slide_from_bottom' }} />
    <Pila.Screen name="EntradaQR" component={EntradaQR} options={{ animation: 'slide_from_bottom' }} />
    <Pila.Screen name="Consola" component={Consola} />
    <Pila.Screen name="MesasDeJuez" component={MesasDeJuez} />
    <Pila.Screen name="ResolverMesa" component={ResolverMesa} />
    <Pila.Screen name="Puerta" component={Puerta} />
    <Pila.Screen name="Tele" component={Tele} options={{ headerShown: false, animation: 'fade' }} />
    <Pila.Screen name="Buscar" component={Buscar} options={{ headerShown: false, animation: 'fade', animationDuration: 140 }} />
    <Pila.Screen name="Mensajes" component={Mensajes} />
    <Pila.Screen name="Conversacion" component={Conversacion} />
    <Pila.Screen name="Avisos" component={Avisos} />
    <Pila.Screen name="MisCartas" component={MisCartasCerrada} />
    <Pila.Screen name="EditarPerfil" component={EditarPerfil} />
    <Pila.Screen name="Ajustes" component={Ajustes} />
    <Pila.Screen name="QueAvisos" component={QueAvisos} />
    <Pila.Screen name="Seguridad" component={Seguridad} />
    <Pila.Screen name="Trato" component={Trato} />
    <Pila.Screen name="Proponer" component={Proponer} options={{ animation: 'slide_from_bottom' }} />
    <Pila.Screen name="Album" component={Album} />
    <Pila.Screen name="Escaner" component={Escaner} options={{ headerShown: false, animation: 'slide_from_bottom' }} />
    <Pila.Screen name="FotoCompartida" component={FotoCompartida} getId={({ params }) => params?.foto} />
    <Pila.Screen name="HojaDeAlbum" component={HojaDeAlbum} options={{ headerShown: false, animation: 'slide_from_bottom' }} />
    <Pila.Screen name="Tablero" component={Tablero} options={{ headerShown: false, animation: 'fade', gestureEnabled: false }} />
    <Pila.Screen name="EnPersona" component={EnPersona} />
    <Pila.Screen name="Clasificacion" component={Clasificacion} />
    <Pila.Screen name="ProductosDeSet" component={ProductosDeSet} />
    <Pila.Screen name="Historia" component={Historia} options={{ headerShown: false, animation: 'slide_from_bottom' }} />
    <Pila.Screen name="Mazo" component={Mazo} />
    <Pila.Screen name="MazoMeta" component={MazoMeta} />
    <Pila.Screen name="CrearTorneo" component={CrearTorneo} options={{ animation: 'slide_from_bottom' }} />
    <Pila.Screen name="Producto" component={Producto} getId={({ params }) => String(params?.id || params?.producto?.id)} />
    <Pila.Screen name="SuColeccion" component={Vistas.SuColeccion} />
    {['Movimientos', 'Estadisticas', 'Colores', 'Ilustradores', 'Ilustrador', 'Especie', 'ModoEvento', 'Importar', 'ImagenDeColeccion', 'AjustesColeccion'].map((n) => <Pila.Screen key={n} name={n} component={CON_CERROJO[n] || Vistas[n]} />)}
    <Pila.Screen name="Logros" component={Logros} />
    {['Guardados', 'MiQR', 'Invitar'].map((n) => <Pila.Screen key={n} name={n} component={Tuyo[n]} />)}
    <Pila.Screen name="TuAnio" component={TuAnio} options={{ headerShown: false, animation: 'slide_from_bottom' }} />
    <Pila.Screen name="Repeticiones" component={Repeticiones} />
    <Pila.Screen name="Repeticion" component={Repeticion} />
    {/* Las del modo tienda, encima de sus secciones. */}
    {SUELTAS_DE_TIENDA.map(([n, x, C]) => <Pila.Screen key={n} name={n} component={C} options={{ title: x }} />)}
    <Pila.Screen name="Mostrador" component={Mostrador} options={{ headerShown: false, animation: 'slide_from_bottom' }} />
    <Pila.Screen name="EntrarStock" component={EntrarStock} options={{ headerShown: false, animation: 'slide_from_bottom' }} />
    <Pila.Screen name="AlbumDeStock" component={AlbumDeStock} />
    <Pila.Screen name="ExpansionDeTienda" component={ExpansionDeTienda} />
    <Pila.Screen name="Reservar" component={Reservar} options={{ animation: 'slide_from_bottom' }} />
    <Pila.Screen name="QRGrande" component={QRGrande} options={{ headerShown: false, animation: 'fade' }} />
    <Pila.Screen name="Entrar" component={Entrar} options={{ animation: 'slide_from_bottom' }} />
    <Pila.Screen name="Carta" component={Platform.OS === 'ios' ? CartaEnSuPila : Carta} options={{ headerShown: false, presentation: 'transparentModal', animation: 'none', contentStyle: { backgroundColor: 'transparent' } }} />
    <Pila.Screen name="Foto" component={Foto} options={{ headerShown: false, presentation: 'transparentModal', animation: 'fade', contentStyle: { backgroundColor: 'transparent' } }} />
  </>
)
// En el iPhone, lo que se abre encima de una pantalla transparente se queda DENTRO de ella, como una hoja: con un hueco
// arriba y sin botón de volver. Por eso allí cada carta lleva su propia pila, y lo que abras desde ella entra normal.
function CartaEnSuPila({ route }) {
  const t = usarTema()
  return (
    <Pila.Navigator screenLayout={conGuarda} screenOptions={opcionesDePila(t)}>
      <Pila.Screen name="LaCarta" component={Carta} initialParams={route.params} options={{ headerShown: false, contentStyle: { backgroundColor: 'transparent' } }} />
      {lasPantallas}
    </Pila.Navigator>
  )
}
// La primera vez que se entra en un móvil no se sabe si la cuenta es una tienda hasta que llega su perfil: mientras, esto
// (cuatro segundos como mucho), y no la app de una persona que cambia de golpe a la de una tienda (1713).
function Entrando() {
  const t = usarTema(); const { sesion, tipo, sinPerfil } = usarSesion(); const duda = Boolean(sesion) && !tipo && !sinPerfil; const [harto, setHarto] = useState(false)
  useEffect(() => { setHarto(false); if (!duda) return; const r = setTimeout(() => setHarto(true), 4000); return () => clearTimeout(r) }, [duda])
  if (!duda || harto) return null
  return <View accessibilityLabel="Entrando" style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: t.fondo }}><ActivityIndicator size="large" color={t.texto} /></View>
}
function Todo() {
  const t = usarTema()
  const { lista, sesion, tipo, perfil } = usarSesion(); const tienda = Boolean(sesion) && tipo === 'tienda'
  modoTienda(tienda, perfil?.username)
  const [letras, fallo] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Outfit_600SemiBold, Outfit_700Bold })
  const listo = (letras || fallo) && lista
  const tema = useMemo(() => { const b = t.oscuro ? DarkTheme : DefaultTheme; return { ...b, colors: { ...b.colors, background: t.fondo, card: t.fondo, text: t.texto, border: t.raya, primary: t.texto } } }, [t])
  // Un enlace de pokedoc.es abre su pantalla, esté la app abierta o cerrada.
  useEffect(() => {
    if (!listo) return
    const ir = (u) => { const p = u && !/:\/\/auth/.test(u) && pantallaDe(u.replace(/^es\.pokedoc\.app:\/\//, '/'), tienda); if (p && nav.isReady()) nav.navigate(...destino(p)); else if (!p && /^https:/.test(u || '')) fuera(u) }
    const r = setTimeout(() => Linking.getInitialURL().then(ir, () => {}), 60)
    const s = Linking.addEventListener('url', (e) => ir(e.url))
    return () => { clearTimeout(r); s.remove() }
  }, [listo, tienda])
  // Lo que se abre al tocar un aviso: si la app no tiene esa pantalla, la web.
  const irAvisado = useCallback((u) => { if (nav.isReady()) abrirEnlace(nav, u) }, [])
  // Con la app cerrada, el toque llega antes que las pantallas: se espera a que estén, que si no se perdía (1690).
  const irAlAviso = useCallback((x, veces = 0) => { if (nav.isReady()) abrirAviso(nav, x); else if (veces < 40) setTimeout(() => irAlAviso(x, veces + 1), 100) }, [])
  if (!listo) return null
  return (
    <NavigationContainer ref={nav} theme={tema} onStateChange={() => estoyEn(nombreReal(nav.getCurrentRoute()?.name))}>
      <StatusBar style={t.oscuro ? 'light' : 'dark'} />
      {/* Una app, dos menús: el de una persona o el de una tienda. Al cambiar de cuenta se empieza de cero. */}
      <Pila.Navigator key={tienda ? 'tienda' : 'persona'} screenLayout={conGuarda} screenOptions={opcionesDePila(t)}>
        <Pila.Screen name="Secciones" component={tienda ? SeccionesDeTienda : Secciones} options={{ headerShown: false }} />
        {lasPantallas}
      </Pila.Navigator>
      <Entrando />
      <MenuDeCarta nav={nav} />
      <SinCobertura />
      {!tienda && <DejarWidgets />}
      {!tienda && <BuscadorDelIphone />}
      <AlEntrar />
      <AvisosDelMovil ir={irAlAviso} />
      <EnQueMovil />
      <OfrecerAvisos />
      <LoCompartido nav={nav} ir={irAvisado} />
      <PideCodigo />
      <Estrenar nav={nav} />
      <UnirAlEntrar />
      {!tienda && <Bienvenida />}
      <VersionNueva />
      <Escena />
      <Avisador />
      <Arranque />
    </NavigationContainer>
  )
}
export default function App() {
  useEffect(() => { const s = AppState.addEventListener('change', (e) => focusManager.setFocused(e === 'active')); return () => s.remove() }, [])
  return (
    <GestureHandlerRootView style={{ flex: 1 }}><SafeAreaProvider><KeyboardProvider>
      <PersistQueryClientProvider client={cliente} persistOptions={persistir}>
        <Preferencias>{(modo, tema) => <Tema modo={modo} tema={tema}><Sesion><Guarda nombre="todo"><Todo /></Guarda></Sesion></Tema>}</Preferencias>
      </PersistQueryClientProvider>
    </KeyboardProvider></SafeAreaProvider></GestureHandlerRootView>
  )
}
