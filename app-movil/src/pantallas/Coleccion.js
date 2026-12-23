// Colección: el Panel (lo que vale), las Cartas por expansiones, los Cambios y las Tiendas.
import { memo, useMemo, useState } from 'react'
import { RefreshControl, ScrollView, View, useWindowDimensions } from 'react-native'
import { FlashList } from '@shopify/flash-list'
import { Image } from 'expo-image'
import { LinearGradient } from 'expo-linear-gradient'
import { useNavigation } from '@react-navigation/native'
import { useQuery } from '@tanstack/react-query'
import { SeccionDePartes, usarParte } from '../navegacion'
import { M, usarAcento, usarTema } from '../base/tema'
import { usarYo } from '../base/sesion'
import { Texto } from '../piezas/Texto'
import { Toque } from '../piezas/Toque'
import { Icono } from '../piezas/Icono'
import { Grafica } from '../piezas/Grafica'
import { Carta } from '../piezas/Carta'
import { PestanasArriba } from '../piezas/PestanasArriba'
import { Avatar, Boton, Fallo, Ficha, Fila, Silueta, Siluetas, Tramo, Vacio, nombreDe } from '../piezas/base'
import { cambioDesde, logosDe, nombreSet, usarCuantas, usarDeseos, usarLineas, usarMejores, usarSets, usarValor } from '../datos/coleccion'
import { cartasPorClaves, claveDeLineaEnMercado } from '../../../js/mi-coleccion/datos.js'
import { mercado, quienBusca, quienTiene } from '../../../js/mi-coleccion/cambios.js'
import { cruzarPorPersona } from '../../../js/mi-coleccion/tablon.js'
import { euros } from '../../../js/cardmarket.js'
import { nombreDeCarta } from '../../../js/catalogo-series.js'
import { idsDeColeccion } from '../../../js/catalogo-series.js'
import { supabase } from '../base/supabase'
import { lanzar } from '../base/datos'
import { usarAbrir } from './Carta'

export const PARTES = [
  { id: 'panel', texto: 'Panel', icono: 'barChart', Pantalla: Panel },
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
  const nav = useNavigation()
  const yo = usarYo()
  const t = usarTema()
  const { width } = useWindowDimensions()
  const v = usarValor()
  const { data: mejores } = usarMejores(18)
  const [dias, setDias] = useState(30)
  const [leido, setLeido] = useState(null)
  const puntos = useMemo(() => { const c = new Date(Date.now() - dias * 864e5).toISOString().slice(0, 10); const L = v.puntos.filter((x) => x.dia >= c); return L.length > 1 ? L : v.puntos.slice(-2) }, [v.puntos, dias])
  const c = cambioDesde(v.puntos, dias)
  if (!yo) return <SinCuenta titulo="Tu colección, aquí" texto="Entra con tu cuenta de PokeDoc y verás lo que valen tus cartas." />
  if (v.vacia) return <Vacio icono="cards" titulo="Aún no tienes cartas" texto="Busca una carta y añádela: en cuanto tengas la primera, verás lo que vale." boton="Buscar cartas" onPress={() => nav.navigate('Buscar')} />
  return (
    <ScrollView {...p} contentContainerStyle={{ paddingBottom: p.abajo }} refreshControl={<RefreshControl refreshing={false} onRefresh={v.refetch} tintColor={t.medio} />}>
      <View style={{ paddingHorizontal: M, paddingTop: 6 }}>
        <Texto tipo="chico" color="medio">{leido ? fecha(leido.dia) : 'Lo que vale tu colección'}</Texto>
        {v.total == null ? <Silueta alto={46} ancho={210} radio={10} /> : <Texto tipo="cifra" adjustsFontSizeToFit numberOfLines={1}>{euros(leido?.valor ?? v.total)}</Texto>}
        {c && !leido && <Texto tipo="fuerte" color={c.euros >= 0 ? 'bien' : 'mal'}>{c.euros >= 0 ? '▲' : '▼'} {euros(Math.abs(c.euros))}{c.pct != null ? ` · ${Math.abs(c.pct).toLocaleString('es-ES', { maximumFractionDigits: 1 })} %` : ''}</Texto>}
      </View>
      <View style={{ marginTop: 10 }}><Grafica puntos={puntos} ancho={width} alto={190} color={!c || c.euros >= 0 ? t.bien : t.mal} alLeer={setLeido} /></View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: M, marginTop: 8 }}>
        {RANGOS.map(([n, d]) => <Toque key={n} vibra="toque" onPress={() => setDias(d)} accessibilityState={{ selected: d === dias }} estilo={{ height: 40, minWidth: 58, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: d === dias ? t.caja : 'transparent' }}><Texto tipo="chico" color={d === dias ? 'texto' : 'medio'} estilo={{ fontFamily: 'Inter_600SemiBold' }}>{n}</Texto></Toque>)}
      </View>
      {v.ultima && <View style={{ flexDirection: 'row', marginHorizontal: M, marginTop: 22, borderRadius: 20, backgroundColor: t.caja }}>{[[v.ultima.copias, 'cartas'], [v.ultima.distintas, 'distintas'], [v.ultima.sin_precio, 'sin precio']].map(([n, q]) => <View key={q} style={{ flex: 1, alignItems: 'center', paddingVertical: 14 }}><Texto tipo="titulo">{Number(n || 0).toLocaleString('es-ES')}</Texto><Texto tipo="nota" color="medio">{q}</Texto></View>)}</View>}
      <Tramo titulo="Las que más valen" onPress={() => nav.navigate('MisCartas')} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingHorizontal: M }}>
        {mejores ? mejores.map((x) => <CartaConPrecio key={x.l.id} carta={x.carta} precio={x.valor} ancho={128} />) : [0, 1, 2].map((i) => <Silueta key={i} alto={179} ancho={128} radio={8} />)}
      </ScrollView>
    </ScrollView>
  )
}
export const CartaConPrecio = memo(function CartaConPrecio({ carta, precio, ancho, n, debajo, apagada }) {
  const nav = useNavigation()
  const abrir = usarAbrir(nav, carta)
  return (
    <Toque ref={abrir.ref} onPress={abrir.tocar} accessibilityLabel={`${nombreDeCarta(carta)}${precio ? `, ${euros(precio)}` : ''}`} estilo={{ width: ancho, gap: 6 }}>
      <Carta carta={carta} ancho={ancho} apagada={apagada} />
      {n > 0 && <View style={{ position: 'absolute', top: 6, right: 6, minWidth: 26, height: 26, paddingHorizontal: 7, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: '#0b8a60' }}>{n > 1 ? <Texto tipo="nota" color="#fff" estilo={{ fontFamily: 'Inter_700Bold' }}>{n}</Texto> : <Icono nombre="check" tamano={15} color="#fff" />}</View>}
      {precio > 0 && <Texto tipo="fuerte">{euros(precio)}</Texto>}
      {debajo && <Texto tipo="nota" color="medio" numberOfLines={1}>{debajo}</Texto>}
    </Toque>
  )
})
// ── Cartas ──
function Cartas() {
  const p = usarParte('cartas')
  const nav = useNavigation()
  const t = usarTema()
  const [mercadoDe, setMercado] = useState('WEST')
  const { eras, isPending, isError, refetch } = usarSets(mercadoDe)
  const mias = usarCuantas()
  const { data: lineas } = usarLineas()
  // Cuántas distintas tienes de cada expansión: el id de la carta lleva el de su set delante.
  const porSet = useMemo(() => { const m = new Map(); for (const k of mias.keys()) { const [id, merc] = k.split('|'); if (merc !== mercadoDe) continue; const s = id.slice(0, id.lastIndexOf('-')).toLowerCase(); m.set(s, (m.get(s) || 0) + 1) } return m }, [lineas, mercadoDe])
  const filas = useMemo(() => eras.flatMap((e) => [{ era: e.nombre, id: `era-${e.nombre}` }, ...e.sets]), [eras])
  const cabeza = <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: M, paddingVertical: 8 }}><Ficha texto="Occidental" puesta={mercadoDe === 'WEST'} onPress={() => setMercado('WEST')} /><Ficha texto="Japonés" puesta={mercadoDe === 'JP'} onPress={() => setMercado('JP')} /></View>
  if (isError && !eras.length) return <Fallo reintentar={refetch} />
  return (
    <FlashList {...p} data={filas} ListHeaderComponent={cabeza} ListEmptyComponent={isPending ? <Siluetas n={7} alto={74} /> : null} keyExtractor={(s) => s.id} getItemType={(s) => (s.era ? 'era' : 'set')} contentContainerStyle={{ paddingBottom: p.abajo }}
      renderItem={({ item: s }) => s.era ? <Texto tipo="titulo" estilo={{ paddingHorizontal: M, marginTop: 22, marginBottom: 6 }}>{s.era}</Texto> : <FilaDeSet s={s} n={[...new Set([s.id.toLowerCase(), ...idsDeColeccion(s.id)])].reduce((a, id) => a + (porSet.get(id) || 0), 0)} abrir={() => nav.navigate('Expansion', { id: s.id, market: s.market, set: s })} t={t} />} />
  )
}
const FilaDeSet = memo(function FilaDeSet({ s, n, abrir, t }) {
  const [i, setI] = useState(0)
  const logo = logosDe(s)[i]
  const total = s.card_count_total || s.card_count_official || 0
  return (
    <Fila onPress={abrir} titulo={nombreSet(s)} debajo={`${s.tcg_online_code || s.id.toUpperCase()} · ${(s.release_date || '').slice(0, 4)} · ${n ? `${n}/` : ''}${total}`}
      izquierda={<View style={{ width: 88, height: 46, alignItems: 'center', justifyContent: 'center' }}>{logo ? <Image source={logo} style={{ width: 88, height: 46 }} contentFit="contain" cachePolicy="memory-disk" onError={() => setI(i + 1)} recyclingKey={s.id} /> : <Texto tipo="fuerte" color="medio">{s.tcg_online_code || s.id}</Texto>}</View>}
      derecha={n > 0 && <View style={{ width: 54, gap: 5, alignItems: 'flex-end' }}><Texto tipo="nota" color="medio">{Math.min(100, Math.round((n / Math.max(1, total)) * 100))} %</Texto><View style={{ width: 54, height: 5, borderRadius: 3, backgroundColor: t.cajaAlta }}><View style={{ width: `${Math.min(100, (n / Math.max(1, total)) * 100)}%`, height: 5, borderRadius: 3, backgroundColor: t.bien }} /></View></View>} />
  )
})
// ── Cambios ──
const VISTAS = [{ id: 'mercado', texto: 'Mercado', icono: 'store' }, { id: 'quiero', texto: 'Quiero', icono: 'heart' }, { id: 'doy', texto: 'Doy', icono: 'gift' }, { id: 'cruces', texto: 'Cruces', icono: 'arrowLeftRight' }]
function Cambios() {
  const [ver, setVer] = useState('mercado')
  const deseos = usarDeseos()
  const { data: lineas } = usarLineas()
  const doy = useMemo(() => (lineas || []).filter((l) => l.cambio > 0), [lineas])
  const V = { mercado: Mercado, quiero: Quiero, doy: Doy, cruces: Cruces }[ver]
  return <View style={{ flex: 1 }}><PestanasArriba opciones={VISTAS.map((o) => ({ ...o, n: o.id === 'quiero' ? deseos.data?.length : o.id === 'doy' ? doy.length : 0 }))} elegida={ver} alElegir={setVer} /><V deseos={deseos.data} doy={doy} /></View>
}
function RejillaDeCartas({ parte, filas, vacio, cargando, reintentar, columnas = 3 }) {
  const { width } = useWindowDimensions()
  const w = (width - M * 2 - 10 * (columnas - 1)) / columnas
  if (cargando) return <Siluetas n={5} alto={120} />
  return <FlashList {...parte} data={filas} numColumns={columnas} keyExtractor={(x) => x.clave} refreshControl={reintentar && <RefreshControl refreshing={false} onRefresh={reintentar} />} contentContainerStyle={{ padding: M, paddingBottom: parte.abajo, paddingRight: M - 10 }} ListEmptyComponent={vacio} renderItem={({ item: x }) => <View style={{ paddingRight: 10, paddingBottom: 16 }}><CartaConPrecio carta={x.carta} precio={x.precio} n={x.n} ancho={w} debajo={x.debajo} /></View>} />
}
function Mercado() {
  const p = usarParte('cambios')
  const q = useQuery({ queryKey: ['mercado'], queryFn: () => mercado({ limite: 60 }) })
  const ids = useMemo(() => (q.data || []).map((f) => ({ card_id: f.card_id, market: f.market || 'WEST' })), [q.data])
  const cartas = useQuery({ queryKey: ['mercado-cartas', ids.map((x) => x.card_id).join()], enabled: ids.length > 0, queryFn: () => cartasPorClaves(ids) })
  const filas = useMemo(() => (q.data || []).map((f) => ({ clave: `${f.card_id}|${f.market || 'WEST'}`, carta: cartas.data?.get(`${f.card_id}|${f.market || 'WEST'}`), debajo: `${f.personas || f.cuantos || f.ofertas || 1} ${(f.personas || f.cuantos || f.ofertas || 1) === 1 ? 'la da' : 'la dan'}` })).filter((x) => x.carta), [q.data, cartas.data])
  if (q.isError) return <Fallo reintentar={q.refetch} />
  return <RejillaDeCartas parte={p} filas={filas} cargando={q.isPending || (ids.length > 0 && cartas.isPending)} reintentar={q.refetch} vacio={<Vacio icono="store" titulo="Nadie da nada ahora" texto="Cuando alguien ponga una carta para cambiar, saldrá aquí." />} />
}
function DeMisCartas({ L, vacio }) {
  const p = usarParte('cambios')
  const cartas = useQuery({ queryKey: ['mias-cartas', L.map((x) => x.card_id).join()], enabled: L.length > 0, queryFn: () => cartasPorClaves(L) })
  const filas = L.map((l) => ({ clave: String(l.id), carta: cartas.data?.get(claveDeLineaEnMercado(l)), n: l.cambio || 0 })).filter((x) => x.carta)
  return <RejillaDeCartas parte={p} filas={filas} cargando={L.length > 0 && cartas.isPending} vacio={vacio} />
}
function Quiero({ deseos }) {
  const yo = usarYo()
  if (!yo) return <SinCuenta icono="heart" titulo="Lo que buscas" texto="Entra y apunta las cartas que quieres: te diremos quién las da." />
  return <DeMisCartas L={deseos || []} vacio={<Vacio icono="heart" titulo="Aún no buscas ninguna" texto="En una carta, toca «Quiero» y saldrá aquí." />} />
}
function Doy({ doy }) {
  const yo = usarYo()
  if (!yo) return <SinCuenta icono="gift" titulo="Lo que das" texto="Entra y marca las cartas que te sobran." />
  return <DeMisCartas L={doy} vacio={<Vacio icono="gift" titulo="Aún no das ninguna" texto="En una carta tuya, toca «Doy» y la verán los demás." />} />
}
function Cruces() {
  const p = usarParte('cambios')
  const nav = useNavigation()
  const t = usarTema()
  const yo = usarYo()
  const q = useQuery({ queryKey: ['cruces', yo], enabled: Boolean(yo), queryFn: async () => cruzarPorPersona(...(await Promise.all([quienTiene(), quienBusca()]))) })
  const todas = useMemo(() => (q.data || []).flatMap((x) => [...x.teDa, ...(x.leDas || x.busca || [])]).map((f) => ({ card_id: f.card_id, market: f.market || 'WEST' })), [q.data])
  const cartas = useQuery({ queryKey: ['cruces-cartas', todas.map((x) => x.card_id).join()], enabled: todas.length > 0, queryFn: () => cartasPorClaves(todas) })
  if (!yo) return <SinCuenta icono="arrowLeftRight" titulo="Con quién cambiar" texto="Entra y te diremos quién tiene lo que buscas y quiere lo que das." />
  const mini = (L) => <View style={{ flexDirection: 'row' }}>{L.slice(0, 3).map((f, i) => <Carta key={i} carta={cartas.data?.get(`${f.card_id}|${f.market || 'WEST'}`)} ancho={48} estilo={{ marginLeft: i ? -20 : 0 }} />)}</View>
  return <FlashList {...p} data={q.data || []} keyExtractor={(x) => String(x.user_id || x.id)} contentContainerStyle={{ paddingBottom: p.abajo }} refreshControl={<RefreshControl refreshing={false} onRefresh={q.refetch} />} ListEmptyComponent={q.isPending ? <Siluetas n={4} alto={110} /> : <Vacio icono="arrowLeftRight" titulo="Todavía nadie se cruza contigo" texto="Marca lo que buscas y lo que das, y aquí saldrá con quién cambiar." />}
    renderItem={({ item: x }) => { const das = x.leDas || []; return <Toque hunde={0.985} onPress={() => nav.navigate('Persona', { username: x.username, id: x.user_id })} estilo={{ marginHorizontal: M, paddingVertical: 16, gap: 12, borderBottomWidth: 1, borderColor: t.raya }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Avatar perfil={{ ...x, id: x.user_id }} tamano={40} /><View style={{ flex: 1 }}><Texto tipo="fuerte">{nombreDe(x)}</Texto><Texto tipo="chico" color="bien">{[x.teDa.length && `Te da ${x.teDa.length}`, das.length && `busca ${das.length} de las tuyas`].filter(Boolean).join(' · ')}</Texto></View><Icono nombre="chevronRight" tamano={20} color="tenue" /></View><View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>{mini(x.teDa)}<Icono nombre="arrowLeftRight" tamano={20} color="medio" />{mini(das)}</View></Toque> }} />
}
// ── Tiendas ──
function Tiendas() {
  const p = usarParte('tiendas')
  const nav = useNavigation()
  const q = useQuery({ queryKey: ['tiendas'], queryFn: async () => { const T = lanzar(await supabase.from('tiendas').select('user_id,ciudad,direccion').eq('de_pruebas', false)); if (!T.length) return []; const P = lanzar(await supabase.from('user_profiles').select('id,username,display_name,avatar_url').in('id', T.map((x) => x.user_id))); return T.map((x) => ({ ...x, perfil: P.find((y) => y.id === x.user_id) })).filter((x) => x.perfil) } })
  if (q.isError) return <Fallo reintentar={q.refetch} />
  return <FlashList {...p} data={q.data || []} keyExtractor={(x) => x.user_id} contentContainerStyle={{ paddingBottom: p.abajo }} ListEmptyComponent={q.isPending ? <Siluetas /> : <Vacio icono="store" titulo="Pronto, las primeras tiendas" texto="Aquí verás qué cartas tienen y a qué precio." />} renderItem={({ item: x }) => <Fila izquierda={<Avatar perfil={x.perfil} tamano={52} />} titulo={nombreDe(x.perfil)} debajo={[x.ciudad, x.direccion].filter(Boolean).join(' · ')} onPress={() => nav.navigate('Tienda', { id: x.user_id, perfil: x.perfil, tienda: x })} />} />
}
