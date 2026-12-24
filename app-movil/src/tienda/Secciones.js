// EL MODO TIENDA: la misma app con otro menú. Panel · Stock · Mostrador · Pedidos · Tienda. El
// Mostrador no es una sección: es el botón del centro y se abre encima de lo que haya.
import { useState } from 'react'
import { View } from 'react-native'
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs'
import { useNavigation } from '@react-navigation/native'
import { LinearGradient } from 'expo-linear-gradient'
import { ALTO_BARRA, BotonDeCabecera, SeccionDePartes } from '../navegacion'
import { M, usarAcento, usarTema } from '../base/tema'
import { usarSesion } from '../base/sesion'
import { Avatar } from '../piezas/base'
import { Icono } from '../piezas/Icono'
import { Texto } from '../piezas/Texto'
import { Toque, vibrar } from '../piezas/Toque'
import { usarNoLeidos } from '../datos/avisos'
import { CambiarDeCuenta } from './Cuentas'
import { usarPendientes } from './datos'
import { Caja, Cifras, Hoy, Ventas } from './Panel'
import { Catalogo, Lotes, PorPoner, Stock } from './Stock'
import { MensajesDeTienda, Ofertas, Reservas } from './Pedidos'
import { Datos, Escaparate, Novedades, TorneosDeTienda } from './TuTienda'

const Pestanas = createBottomTabNavigator()
const PARTES = {
  Panel: [{ id: 'hoy', texto: 'Hoy', titulo: ({ perfil }) => perfil?.display_name || 'Tu tienda', icono: 'barChart', Pantalla: Hoy }, { id: 'ventas', texto: 'Ventas', icono: 'receipt', Pantalla: Ventas }, { id: 'caja', texto: 'Caja', icono: 'wallet', Pantalla: Caja }, { id: 'cifras', texto: 'Cifras', icono: 'trendingUp', Pantalla: Cifras }],
  Stock: [{ id: 'stock', texto: 'Stock', icono: 'package', Pantalla: Stock }, { id: 'porponer', texto: 'Por poner', icono: 'tag', Pantalla: PorPoner, usarN: () => usarPendientes().data?.porPoner }, { id: 'lotes', texto: 'Lotes', icono: 'layers', Pantalla: Lotes, usarN: () => usarPendientes().data?.lotes }, { id: 'catalogo', texto: 'Catálogo', icono: 'cards', Pantalla: Catalogo }],
  Pedidos: [{ id: 'ofertas', texto: 'Ofertas', icono: 'tag', Pantalla: Ofertas, usarN: () => { const d = usarPendientes().data; return d ? d.ofertas + d.fotos : 0 } }, { id: 'reservas', texto: 'Reservas', icono: 'calendar', Pantalla: Reservas }, { id: 'mensajes', texto: 'Mensajes', icono: 'mail', Pantalla: MensajesDeTienda, usarN: () => usarNoLeidos().mensajes }],
  Tienda: [{ id: 'escaparate', texto: 'Escaparate', titulo: 'Tu tienda', icono: 'store', Pantalla: Escaparate }, { id: 'novedades', texto: 'Novedades', icono: 'bell', Pantalla: Novedades }, { id: 'torneos', texto: 'Torneos', icono: 'trophy', Pantalla: TorneosDeTienda }, { id: 'datos', texto: 'Datos', icono: 'settings', Pantalla: Datos }],
}
const seccion = (n) => function Parte({ route }) { return <SeccionDePartes nombre="Tienda" partes={PARTES[n]} irA={route.params?.parte} Arriba={Cabecera} sube={34} /> }
const SPanel = seccion('Panel'), SStock = seccion('Stock'), SPedidos = seccion('Pedidos'), STienda = seccion('Tienda')

export function SeccionesDeTienda() {
  return <Pestanas.Navigator tabBar={(p) => <BarraDeTienda {...p} />} screenOptions={{ headerShown: false, lazy: true, animation: 'fade' }}>
    <Pestanas.Screen name="Panel" component={SPanel} /><Pestanas.Screen name="Stock" component={SStock} /><Pestanas.Screen name="Pedidos" component={SPedidos} /><Pestanas.Screen name="Tienda" component={STienda} />
  </Pestanas.Navigator>
}
const ICONO = { Panel: 'barChart', Stock: 'package', Pedidos: 'tag', Tienda: 'store' }
function BarraDeTienda({ state, navigation, insets }) {
  const t = usarTema(); const a = usarAcento('Tienda'); const nav = useNavigation(); const d = usarPendientes().data; const { mensajes } = usarNoLeidos()
  const N = { Pedidos: (d?.ofertas || 0) + (d?.fotos || 0) + (mensajes || 0) }
  const boton = (r, i) => { const si = state.index === i, n = N[r.name]; return <Toque key={r.key} vibra="toque" hunde={0.92} accessibilityRole="tab" accessibilityLabel={r.name} accessibilityState={{ selected: si }} onPress={() => { const e = navigation.emit({ type: 'tabPress', target: r.key, canPreventDefault: true }); if (!si && !e.defaultPrevented) navigation.navigate(r.name) }} estilo={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 }}>
    <View style={{ width: 56, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: si ? `${a.color}38` : 'transparent' }}><Icono nombre={ICONO[r.name]} tamano={23} color={si ? a.color : 'medio'} />{n > 0 && <View style={{ position: 'absolute', top: -2, right: 5, minWidth: 18, height: 18, paddingHorizontal: 5, borderRadius: 9, backgroundColor: '#e5484d', alignItems: 'center', justifyContent: 'center' }}><Texto tipo="nota" color="#fff" estilo={{ fontSize: 11, lineHeight: 14 }}>{n > 9 ? '9+' : n}</Texto></View>}</View>
    <Texto tipo="nota" color={si ? a.color : 'medio'} maxFontSizeMultiplier={1.1} estilo={{ fontFamily: 'Inter_600SemiBold' }}>{r.name}</Texto></Toque> }
  const R = state.routes
  return <View style={{ flexDirection: 'row', height: ALTO_BARRA + insets.bottom, paddingBottom: insets.bottom, backgroundColor: t.barra, borderTopWidth: 1, borderColor: t.raya }}>
    {R.slice(0, 2).map((r, i) => boton(r, i))}
    <Toque accessibilityLabel="Mostrador" vibra="golpe" hunde={0.93} onPress={() => nav.navigate('Mostrador')} estilo={{ flex: 1.15, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 8 }}><LinearGradient colors={['#7cbae4', '#3cc8c0']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', top: -24, width: 62, height: 62, borderRadius: 31, alignItems: 'center', justifyContent: 'center', borderWidth: 4, borderColor: t.barra }}><Icono nombre="wallet" tamano={27} color="#04201e" /></LinearGradient><Texto tipo="nota" maxFontSizeMultiplier={1.1} estilo={{ fontFamily: 'Inter_600SemiBold' }}>Mostrador</Texto></Toque>
    {R.slice(2).map((r, i) => boton(r, i + 2))}
  </View>
}
function Cabecera({ titulo, botones: Botones }) {
  const nav = useNavigation(); const { perfil, sesion } = usarSesion(); const { avisos } = usarNoLeidos(); const [cual, setCual] = useState(false)
  return <View style={{ flexDirection: 'row', alignItems: 'center', height: 58, paddingLeft: M, paddingRight: 12 }}>
    <Texto tipo="grande" numberOfLines={1} accessibilityRole="header" estilo={{ flex: 1, fontSize: 26 }}>{typeof titulo === 'function' ? titulo({ perfil }) : titulo}</Texto>
    {Botones && <Botones />}
    <BotonDeCabecera icono="search" nombre="Buscar en tu stock" onPress={() => nav.navigate('Secciones', { screen: 'Stock', params: { parte: { id: 'stock', en: Date.now() } } }, { pop: true })} />
    <BotonDeCabecera icono="bell" nombre="Avisos" n={avisos} onPress={() => nav.navigate('Avisos')} />
    <Toque accessibilityLabel="Tus cuentas" hunde={0.9} onPress={() => { vibrar(); setCual(true) }} estilo={{ marginLeft: 6, padding: 2 }}><Avatar perfil={perfil || { id: sesion?.user?.id, display_name: sesion?.user?.email }} tamano={40} /></Toque>
    <CambiarDeCuenta abierta={cual} cerrar={() => setCual(false)} />
  </View>
}
