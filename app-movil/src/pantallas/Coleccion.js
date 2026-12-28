// Colección: el Panel (lo que vale), las Cartas por expansiones, los Cambios y las Tiendas.
import { memo, useMemo, useState } from 'react'
import { ScrollView, View, useWindowDimensions } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { useQuery } from '@tanstack/react-query'
import { SeccionDePartes, usarParte } from '../navegacion'
import { M, usarAcento, usarTema } from '../base/tema'
import { usarSesion, usarYo } from '../base/sesion'
import { avisar } from '../base/avisar'
import { Tirar } from '../piezas/Tirar'
import { Deslizable } from '../piezas/Deslizable'
import { Texto } from '../piezas/Texto'
import { Toque } from '../piezas/Toque'
import { Icono } from '../piezas/Icono'
import { Flotante } from '../piezas/Flotante'
import { conCerrojo } from '../piezas/Cerrojo'
import { Grafica } from '../piezas/Grafica'
import { Carta, PROPORCION } from '../piezas/Carta'
import { Avatar, Boton, Fallo, Ficha, Fila, Silueta, Siluetas, Tramo, Vacio, nombreDe } from '../piezas/base'
import { cambioDesde, logosDe, nombreSet, usarCuantas, usarDeseos, usarLineas, usarMejores, usarSets, usarValor } from '../datos/coleccion'
import { cartasPorClaves, claveDeLineaEnMercado, historicoDeExtremos } from '../../../js/mi-coleccion/datos.js'
import { euros } from '../../../js/cardmarket.js'
import { nombreDeCarta } from '../../../js/catalogo-series.js'
import { movidasDe } from '../../../js/mi-coleccion/movidas.js'
import { haceCuanto } from '../../../js/foro-comun.js'
import { Cifras, Cuadro, anchoDe, num, Entrada } from '../piezas/bloques'
import { TAPADO, usarOculto } from '../datos/oculto'
import { Ojo } from '../piezas/Ojo'
import { Marca } from '../piezas/Elegir'
import { claveDeCasilla, usarMarca } from '../piezas/eleccion'
import { Vecinas, usarAbrir } from '../piezas/abrir'
import Cartas, { CuadroDeSet, totalDe, usarPorSet } from './Cartas'
import Cambios from './Cambios'
import Tiendas from './Tiendas'
import { exportarColeccion, informeDeColeccion } from './Vistas'

export const PanelCerrado = conCerrojo(Panel)
const PARTES = [
  { id: 'panel', texto: 'Panel', icono: 'barChart', Pantalla: PanelCerrado },
  { id: 'cartas', texto: 'Cartas', icono: 'cards', Pantalla: Cartas },
  { id: 'cambios', texto: 'Cambios', icono: 'arrowLeftRight', Pantalla: Cambios },
  { id: 'tiendas', texto: 'Tiendas', icono: 'store', Pantalla: Tiendas },
]
export default function Coleccion({ route }) { return <SeccionDePartes nombre="Colección" partes={PARTES} irA={route.params?.parte} /> }

const RANGOS = [['7D', 7], ['1M', 30], ['6M', 182], ['1A', 365], ['Todo', 9999]]
const fecha = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })
export function SinCuenta({ icono = 'cards', titulo, texto }) {
  const nav = useNavigation()
  return <Vacio icono={icono} titulo={titulo} texto={texto} boton="Entrar" onPress={() => nav.navigate('Entrar')} />
}
function Panel() {
  const p = usarParte('panel')
  const nav = useNavigation(); const yo = usarYo(); const t = usarTema(); const a = usarAcento()
  const { width } = useWindowDimensions()
  const v = usarValor()
  const [oculto] = usarOculto()
  const { data: mejores } = usarMejores(18)
  const [dias, setDias] = useState(30)
  const [leido, setLeido] = useState(null)
  const puntos = useMemo(() => { const c = new Date(Date.now() - dias * 864e5).toISOString().slice(0, 10); const L = v.puntos.filter((x) => x.dia >= c); return L.length > 1 ? L : v.puntos.slice(-2) }, [v.puntos, dias])
  const c = cambioDesde(v.puntos, dias)
  const w2 = anchoDe(width, 2, 12)
  const { perfil } = usarSesion()
  const sacar = async (f) => { avisar('Preparándolo…'); try { await f(yo, nombreDe(perfil)) } catch (e) { avisar(e.message || 'No se ha podido', 'error') } }
  if (!yo) return <SinCuenta titulo="Tu colección, aquí" texto="Entra con tu cuenta de PokeDoc y verás lo que valen tus cartas." />
  if (v.fallo) return <Fallo reintentar={v.refetch} />
  if (v.vacia) return <Vacio icono="cards" titulo="Aún no tienes cartas" texto="Pásalas por la cámara y verás lo que valen." boton="Escanear cartas" onPress={() => nav.navigate('Escaner')} />
  return (
    <View style={{ flex: 1 }}><ScrollView {...p} contentContainerStyle={{ paddingBottom: p.abajo }} refreshControl={<Tirar onRefresh={v.refetch} />}>
      <View style={{ paddingHorizontal: M, paddingTop: 6 }}>
        <Texto tipo="chico" color="medio">{leido ? `${fecha(leido.dia)}${v.sellado ? ' · solo las cartas' : ''}` : 'Lo que vale tu colección'}</Texto>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>{v.total == null ? <Silueta alto={46} ancho={210} radio={10} /> : <Texto tipo="cifra" adjustsFontSizeToFit numberOfLines={1} estilo={{ flex: 1 }}>{oculto ? TAPADO : euros(leido?.valor ?? v.total)}</Texto>}<Ojo /></View>
        {c && !leido && <Texto tipo="fuerte" color={c.euros >= 0 ? 'bien' : 'mal'}>{c.euros >= 0 ? '▲' : '▼'} {oculto ? '' : `${euros(Math.abs(c.euros))} · `}{c.pct != null ? `${Math.abs(c.pct).toLocaleString('es-ES', { maximumFractionDigits: 1 })} %` : ''}</Texto>}
        {v.sellado > 0 && v.cartas > 0 && !leido && <View style={{ flexDirection: 'row', gap: 18, marginTop: 8 }}>{[['cards', 'Cartas', v.cartas], ['package', 'Sellado', v.sellado]].map(([i, n, x]) => <View key={n} accessible accessibilityLabel={`${n}: ${oculto ? 'oculto' : euros(x)}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Icono nombre={i} tamano={18} color="medio" /><Texto tipo="chico" color="medio">{oculto ? '•••' : euros(x)}</Texto></View>)}</View>}
      </View>
      <View style={{ marginTop: 10 }}><Grafica puntos={puntos} ancho={width} alto={170} color={!c || c.euros >= 0 ? t.bien : t.mal} alLeer={setLeido} /></View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: M, marginTop: 8 }}>
        {RANGOS.map(([n, d]) => <Toque key={n} vibra="toque" onPress={() => setDias(d)} accessibilityState={{ selected: d === dias }} estilo={{ height: 40, minWidth: 58, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: d === dias ? t.caja : 'transparent' }}><Texto tipo="chico" color={d === dias ? 'texto' : 'medio'} estilo={{ fontFamily: 'Inter_600SemiBold' }}>{n}</Texto></Toque>)}
      </View>
      {v.ultima && <Cifras estilo={{ marginTop: 20 }} datos={[[v.ultima.copias, 'cartas'], [v.ultima.distintas, 'distintas'], [v.ultima.sin_precio, 'sin precio']]} />}
      <Movimientos />
      <Tramo titulo="Las que más valen" onPress={() => nav.navigate('MisCartas')} />
      <Deslizable contentContainerStyle={{ gap: 12, paddingHorizontal: M }}>
        {mejores ? <Vecinas L={mejores.map((x) => x.carta)}>{mejores.map((x, i) => <View key={x.l.id}><CartaConPrecio carta={x.carta} precio={oculto ? 0 : x.valor} ancho={118} /><View style={{ position: 'absolute', left: 6, top: 6, minWidth: 26, height: 26, borderRadius: 13, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: ['#e4b44a', '#c3ced6', '#c98a55'][i] || 'rgba(8,16,24,.82)' }}><Texto tipo="nota" color={i < 3 ? '#1a1204' : '#fff'} estilo={{ fontFamily: 'Inter_700Bold' }}>{i + 1}</Texto></View></View>)}</Vecinas> : [0, 1, 2].map((i) => <Silueta key={i} alto={165} ancho={118} radio={8} />)}
      </Deslizable>
      <TusSets />
      <Ultimas />
      <Tramo titulo="Todo lo tuyo" />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingHorizontal: M }}>
        <Cuadro ancho={w2} alto={138} titulo="Todas tus cartas" debajo={v.ultima ? `${num(v.ultima.copias)} cartas` : ''} onPress={() => nav.navigate('MisCartas')}><View style={{ flexDirection: 'row', height: 74 }}>{(mejores || []).slice(0, 4).map((x, i) => <Carta key={i} carta={x.carta} ancho={50} estilo={{ marginLeft: i ? -18 : 0, transform: [{ rotate: `${(i - 1.5) * 5}deg` }] }} />)}</View></Cuadro>
        <Cuadro ancho={w2} alto={138} titulo="Estadísticas" debajo="Rarezas, eras y sets" onPress={() => nav.navigate('Estadisticas')}><View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: 66 }}>{[26, 44, 34, 60, 50, 66].map((h, i) => <View key={i} style={{ flex: 1, height: h, borderRadius: 6, backgroundColor: ['#7cbae4', '#34b67f', '#e4b44a', '#f16da4', '#9d7bf5', '#f0894a'][i] }} />)}</View></Cuadro>
        <Cuadro ancho={w2} alto={138} titulo="Tus colores" debajo="Tus cartas por su color" onPress={() => nav.navigate('Colores')}><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, height: 66, overflow: 'hidden' }}>{['#d8423f', '#ee8a34', '#f2c94c', '#58b368', '#3aa6a0', '#4a90d9', '#7659c9', '#d961a0', '#8a5a3c', '#e9edf0'].map((k) => <View key={k} style={{ width: 27, height: 27, borderRadius: 14, backgroundColor: k }} />)}</View></Cuadro>
        <Cuadro ancho={w2} alto={138} titulo="Tus ilustradores" debajo="Quién dibuja lo que tienes" onPress={() => nav.navigate('Ilustradores')}><View style={{ flexDirection: 'row', height: 74 }}>{(mejores || []).slice(5, 8).map((x, i) => <Carta key={i} carta={x.carta} ancho={52} calidad="high" estilo={{ height: 42, marginLeft: i ? 5 : 0, marginTop: 10, borderRadius: 10 }} />)}</View></Cuadro>
      </View>
      <Entrada icono="mapPin" titulo="Modo evento" debajo="Lo que buscas, a mano" onPress={() => nav.navigate('ModoEvento')} estilo={{ marginTop: 12 }} />
      <Entrada icono="arrowLeftRight" titulo="Cambiar aquí mismo" debajo="Lee su código y a la mesa" onPress={() => nav.navigate('EnPersona')} estilo={{ marginTop: 10 }} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: M, marginTop: 24 }}>{[['image', 'Imagen', () => nav.navigate('ImagenDeColeccion')], ['receipt', 'Informe', () => sacar(informeDeColeccion)], ['abrir', 'Exportar', () => sacar(exportarColeccion)], ['arrowDown', 'Importar', () => nav.navigate('Importar')], ['settings', 'Ajustes', () => nav.navigate('AjustesColeccion')]].map(([i, x, f]) => <Toque key={x} vibra="toque" onPress={f} accessibilityLabel={x} estilo={{ alignItems: 'center', gap: 7, width: (width - 2 * M) / 5 }}><View style={{ width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', backgroundColor: t.caja }}><Icono nombre={i} tamano={23} /></View><Texto tipo="nota" color="medio">{x}</Texto></Toque>)}</View>
    </ScrollView><Flotante icono="scan" nombre="Escanear cartas" onPress={() => nav.navigate('Escaner')} /></View>
  )
}
// Lo que más se ha movido de lo tuyo esta semana.
function Movimientos() {
  const nav = useNavigation()
  const { data: lineas } = usarLineas(); const yo = usarYo(); const t = usarTema()
  const q = useQuery({ queryKey: ['movidas', yo, lineas?.length], enabled: Boolean(lineas?.length), staleTime: 36e5, queryFn: async () => { const desde = new Date(Date.now() - 8 * 864e5).toISOString().slice(0, 10); const [F, C] = await Promise.all([historicoDeExtremos([...new Set(lineas.map((l) => l.card_id))], desde), cartasPorClaves(lineas)]); return movidasDe(lineas, F, (l) => C.get(claveDeLineaEnMercado(l))).sort((x, y) => Math.abs(y.pct) - Math.abs(x.pct)).slice(0, 12) } })
  if (!q.data?.length) return null
  return <><Tramo titulo="Se mueven esta semana" onPress={() => nav.navigate('Movimientos')} /><Deslizable contentContainerStyle={{ gap: 12, paddingHorizontal: M }}>{q.data.map((m, i) => { const si = m.cambio >= 0, k = si ? t.bien : t.mal; return <View key={i} style={{ width: 96, gap: 7 }}><Carta carta={m.carta} ancho={96} /><View style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, height: 26, borderRadius: 13, backgroundColor: `${k}26` }}><Texto tipo="nota" color={k} estilo={{ fontFamily: 'Inter_700Bold' }}>{si ? '▲' : '▼'} {Math.abs(m.pct || 0).toLocaleString('es-ES', { maximumFractionDigits: 0 })} %</Texto></View><Texto tipo="nota" color="medio">{euros(m.ahora)}</Texto></View> })}</Deslizable></>
}
function TusSets() {
  const nav = useNavigation(); const { sets } = usarSets('WEST'); const llevo = usarPorSet('WEST')
  const L = sets.map((s) => [s, llevo(s)]).filter(([, n]) => n).sort((a, b) => b[1] / Math.max(1, totalDe(b[0])) - a[1] / Math.max(1, totalDe(a[0]))).slice(0, 10)
  if (!L.length) return null
  return <><Tramo titulo="Tus expansiones" onPress={() => nav.navigate('Secciones', { screen: 'Colección', params: { parte: { id: 'cartas' } } }, { pop: true })} /><Deslizable contentContainerStyle={{ gap: 12, paddingHorizontal: M }}>{L.map(([s, n]) => <CuadroDeSet key={s.id} s={s} n={n} ancho={168} abrir={() => nav.navigate('Expansion', { id: s.id, market: s.market, set: s })} />)}</Deslizable></>
}
function Ultimas() {
  const nav = useNavigation(); const { data: lineas } = usarLineas()
  const L = useMemo(() => [...(lineas || [])].sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || ''))).slice(0, 12), [lineas])
  const q = useQuery({ queryKey: ['ultimas', L.map((l) => l.id).join()], enabled: L.length > 0, queryFn: () => cartasPorClaves(L) })
  if (!q.data) return null
  return <><Tramo titulo="Últimas añadidas" onPress={() => nav.navigate('MisCartas')} /><Vecinas L={L.map((l) => q.data.get(claveDeLineaEnMercado(l))).filter(Boolean)}><Deslizable contentContainerStyle={{ gap: 10, paddingHorizontal: M }}>{L.map((l) => { const c = q.data.get(claveDeLineaEnMercado(l)); return c && <CartaConPrecio key={l.id} carta={c} ancho={84} debajo={haceCuanto(l.created_at).replace(/^hace /, '')} /> })}</Deslizable></Vecinas></>
}
export const CartaConPrecio = memo(function CartaConPrecio({ carta, precio, ancho, n, debajo, apagada, clave, versiones }) {
  const nav = useNavigation()
  const abrir = usarAbrir(nav, carta, clave), k = clave || claveDeCasilla(carta), m = usarMarca(k), eligiendo = typeof m === 'boolean'
  return (
    <Toque ref={abrir.ref} onPress={abrir.tocar} onLongPress={abrir.mantener} delayLongPress={300} {...(eligiendo && { accessibilityRole: 'checkbox', accessibilityState: { checked: m } })} accessibilityLabel={`${nombreDeCarta(carta)}${precio ? `, ${euros(precio)}` : ''}`} estilo={{ width: ancho, gap: 6 }}>
      <Carta carta={carta} ancho={ancho} apagada={apagada && !eligiendo} /><Marca k={k} ancho={ancho} />
      {n > 0 && !eligiendo && <View style={{ position: 'absolute', top: 6, right: 6, minWidth: 26, height: 26, paddingHorizontal: 7, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: '#0b8a60' }}>{n > 1 ? <Texto tipo="nota" color="#fff" estilo={{ fontFamily: 'Inter_700Bold' }}>{n}</Texto> : <Icono nombre="check" tamano={15} color="#fff" />}</View>}
      {versiones > 1 && <View style={{ position: 'absolute', right: 5, top: ancho / PROPORCION - 29, height: 24, paddingHorizontal: 8, borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(8,14,20,.86)' }}><Icono nombre="separar" tamano={13} color="#fff" /><Texto tipo="nota" color="#fff" estilo={{ fontFamily: 'Inter_700Bold' }}>{versiones}</Texto></View>}
      {precio > 0 && <Texto tipo="fuerte">{euros(precio)}</Texto>}
      {typeof debajo === 'string' ? <Texto tipo="nota" color="medio" numberOfLines={1}>{debajo}</Texto> : debajo}
    </Toque>
  )
})
