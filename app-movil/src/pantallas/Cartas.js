// Cartas: las expansiones como en la web (por eras, en su orden), la Pokédex, tus álbumes y los
// productos sellados. Arriba, el catálogo con su bandera.
import { memo, useMemo, useRef, useState } from 'react'
import { ScrollView, View, useWindowDimensions } from 'react-native'
import { FlashList } from '../piezas/Lista'
import { Image } from 'expo-image'
import { LinearGradient } from 'expo-linear-gradient'
import { useNavigation } from '@react-navigation/native'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { usarParte } from '../navegacion'
import { M, usarAcento, usarTema } from '../base/tema'
import { FotoProducto } from '../piezas/FotoProducto'
import { usarYo } from '../base/sesion'
import { supabase } from '../base/supabase'
import { lanzar } from '../base/datos'
import { Tirar } from '../piezas/Tirar'
import { Texto } from '../piezas/Texto'
import { Toque } from '../piezas/Toque'
import { Icono } from '../piezas/Icono'
import { Flotante } from '../piezas/Flotante'
import { Carta } from '../piezas/Carta'
import { Iniciales, Pokemon } from '../piezas/Pokemon'
import { PestanasArriba } from '../piezas/PestanasArriba'
import { Hoja } from '../piezas/Hoja'
import { Trio } from '../piezas/Trio'
import { Desplegable, FilaDeFiltros } from '../piezas/Desplegable'
import { Fallo, Ficha, Siluetas, Vacio } from '../piezas/base'
import { CampoDeBuscar } from '../piezas/CampoDeBuscar'
import { usarRetardo } from '../datos/buscar'
import { usarMiSellado, usarSellado } from '../datos/sellado'
import { buscarProductos } from '../../../js/productos-valor.js'
import { anchoDe, num } from '../piezas/bloques'
import { logosDe, nombreSet, usarCuantas, usarLineas, usarSets } from '../datos/coleccion'
import { usarRecordado } from '../base/recordado'
import { idsDeColeccion, nombreCortoDeSet } from '../../../js/catalogo-series.js'
import { GENERACIONES } from '../../../js/mi-coleccion/pokedex.js'
import { POKEMON_POR_DEX } from '../../../js/pokedex-especies.js'
import { cartasPorClaves, mecanicasResumen } from '../../../js/mi-coleccion/datos.js'
import { MECANICAS, cuentaDeMecanicas, mecanicasPorEra } from '../../../js/mecanicas.js'
import { euros } from '../../../js/cardmarket.js'
import { SinCuenta } from './Coleccion'
import { AjustesDeAlbum, AlbumNuevo, Tapa, usarAlbumes } from './Album'
import { MenuDeAlbum } from './MenuDeAlbum'

const VISTAS = [{ id: 'sets', texto: 'Expansiones', icono: 'layers' }, { id: 'dex', texto: 'Pokédex', icono: 'compass' }, { id: 'albumes', texto: 'Álbumes', icono: 'book' }, { id: 'productos', texto: 'Productos', icono: 'package' }]
export const CATALOGOS = [{ id: 'WEST', texto: 'Occidental', bandera: 'occ' }, { id: 'JP', texto: 'Japonés', bandera: 'ja' }]
export default function Cartas() {
  const [ver, setVer] = useState('sets'); const nav = useNavigation()
  const V = { sets: Expansiones, dex: Pokedex, albumes: Albumes, productos: Productos }[ver]
  return <View style={{ flex: 1 }}><PestanasArriba opciones={VISTAS} elegida={ver} alElegir={setVer} /><V />{(ver === 'sets' || ver === 'dex') && <Flotante icono="scan" nombre="Escanear cartas" onPress={() => nav.navigate('Escaner')} />}</View>
}
// ── Expansiones ──
const ORDENES = [{ id: 'era', texto: 'Por eras', icono: 'layers' }, { id: 'llevas', texto: 'Lo que más llevas', icono: 'barChart' }, { id: 'casi', texto: 'Casi completas', icono: 'target' }, { id: 'nuevo', texto: 'Lo más nuevo', icono: 'clock' }, { id: 'az', texto: 'De la A a la Z', icono: 'listOrdered' }]
const CUALES = [{ id: 'todas', texto: 'Todas', icono: 'layoutGrid' }, { id: 'mias', texto: 'Empezadas', icono: 'cards' }, { id: 'completas', texto: 'Completas', icono: 'checkCircle' }]
export function usarPorSet(mercado) {
  const mias = usarCuantas(); const { data: lineas } = usarLineas()
  const m = useMemo(() => { const m = new Map(); for (const k of mias.keys()) { const [id, merc] = k.split('|'); if (merc !== mercado) continue; const s = id.slice(0, id.lastIndexOf('-')).toLowerCase(); m.set(s, (m.get(s) || 0) + 1) } return m }, [lineas, mercado])
  return (s) => [...new Set([s.id.toLowerCase(), ...idsDeColeccion(s.id)])].reduce((a, id) => a + (m.get(id) || 0), 0)
}
export const totalDe = (s) => s.card_count_total || s.card_count_official || 0
function Expansiones() {
  const p = usarParte('cartas'); const nav = useNavigation(); const { width } = useWindowDimensions()
  const [mercado, setMercado] = useState('WEST'); const [orden, setOrden] = usarRecordado('orden-expansiones', 'era', ORDENES.map((x) => x.id)); const [cuales, setCuales] = useState('todas')
  const { eras, sets, isPending, isError, refetch } = usarSets(mercado)
  const llevo = usarPorSet(mercado)
  const w = anchoDe(width, 2, 12)
  const filas = useMemo(() => {
    const vale = (s) => cuales === 'todas' || (cuales === 'mias' ? llevo(s) > 0 : totalDe(s) > 0 && llevo(s) >= totalDe(s))
    const deDos = (L) => L.reduce((o, s, i) => { if (i % 2) o.at(-1).par.push(s); else o.push({ id: s.id, par: [s] }); return o }, [])
    if (orden === 'era') return eras.flatMap((e) => { const L = e.sets.filter(vale); return L.length ? [{ id: `era-${e.id}`, era: e, n: L.length }, ...deDos(L)] : [] })
    const pct = (s) => llevo(s) / Math.max(1, totalDe(s))
    const L = sets.filter(vale)
    return deDos(orden === 'llevas' ? L.sort((a, b) => llevo(b) - llevo(a)) : orden === 'casi' ? L.filter((s) => pct(s) < 1).sort((a, b) => pct(b) - pct(a)) : orden === 'nuevo' ? L.sort((a, b) => String(b.release_date || '').localeCompare(String(a.release_date || ''))) : L.sort((a, b) => nombreSet(a).localeCompare(nombreSet(b), 'es')))
  }, [eras, sets, orden, cuales, llevo])
  if (isError && !eras.length) return <Fallo reintentar={refetch} />
  return <FlashList {...p} data={filas} keyExtractor={(x) => x.id} getItemType={(x) => (x.era ? 'era' : 'par')} contentContainerStyle={{ paddingBottom: p.abajo }}
    ListHeaderComponent={<FilaDeFiltros><Desplegable titulo="Catálogo" neutra opciones={CATALOGOS} elegida={mercado} alElegir={setMercado} /><Desplegable titulo="Ordenar" opciones={ORDENES} elegida={orden} alElegir={setOrden} /><Desplegable titulo="Cuáles" opciones={CUALES} elegida={cuales} alElegir={setCuales} /></FilaDeFiltros>}
    ListEmptyComponent={isPending ? <Siluetas n={5} alto={130} /> : <Vacio icono="layers" titulo="Ninguna así" />}
    renderItem={({ item: x }) => x.era ? <CabezaDeEra e={x.era} n={x.n} /> : <View style={{ flexDirection: 'row', gap: 12, paddingHorizontal: M, paddingBottom: 12 }}>{x.par.map((s) => <CuadroDeSet key={s.id} s={s} n={llevo(s)} ancho={w} abrir={() => nav.navigate('Expansion', { id: s.id, market: s.market, set: s })} />)}</View>} />
}
function CabezaDeEra({ e, n }) {
  const [rota, setRota] = useState(false)
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: M, paddingTop: 18, paddingBottom: 12 }}>{e.logo && !rota && <Image source={e.logo} onError={() => setRota(true)} style={{ width: 104, height: 32 }} contentFit="contain" contentPosition="left" cachePolicy="memory-disk" />}<Texto tipo="titulo" numberOfLines={1} estilo={{ flex: 1 }}>{e.titulo}</Texto><Texto tipo="chico" color="medio">{n}</Texto></View>
}
export const CuadroDeSet = memo(function CuadroDeSet({ s, n, ancho, abrir, fecha }) {
  const t = usarTema(); const [i, setI] = useState(0)
  const logo = logosDe(s)[i], total = totalDe(s), pct = Math.min(100, (n / Math.max(1, total)) * 100)
  return <Toque onPress={abrir} accessibilityLabel={nombreSet(s)} estilo={{ width: ancho, height: 142, borderRadius: 22, overflow: 'hidden', backgroundColor: t.caja }}>
    {logo && <Image source={logo} blurRadius={24} style={{ position: 'absolute', left: -ancho * 0.25, top: -40, width: ancho * 1.5, height: 200, opacity: t.oscuro ? 0.5 : 0.34 }} contentFit="cover" cachePolicy="memory-disk" />}
    <LinearGradient colors={[`${t.caja}00`, t.caja]} locations={[0.15, 0.82]} style={{ position: 'absolute', inset: 0 }} />
    <View style={{ height: 78, alignItems: 'center', justifyContent: 'center', paddingTop: 8 }}>{logo ? <Image source={logo} style={{ width: ancho - 44, height: 58 }} contentFit="contain" cachePolicy="memory-disk" onError={() => setI(i + 1)} recyclingKey={s.id} /> : <Texto tipo="titulo" color="medio">{s.tcg_online_code || s.id.toUpperCase()}</Texto>}</View>
    <View style={{ paddingHorizontal: 14, gap: 1 }}><Texto tipo="chico" numberOfLines={1} estilo={{ fontFamily: 'Inter_600SemiBold' }}>{nombreCortoDeSet(s)}</Texto><Texto tipo="nota" color="medio">{n ? `${n} de ${total}` : `${total} cartas`} · {fecha || (s.release_date || '').slice(0, 4)}</Texto></View>
    {n > 0 && <View style={{ position: 'absolute', left: 14, right: 14, bottom: 12, height: 5, borderRadius: 3, backgroundColor: t.cajaAlta }}><View style={{ width: `${pct}%`, height: 5, borderRadius: 3, backgroundColor: pct >= 100 ? '#eab308' : t.bien }} /></View>}
  </Toque>
})
// ── Pokédex: por región o por mecánica (1759) ──
function Pokedex() {
  const [modo, setModo] = useState('region')
  const Modo = <Trio estilo={{ marginHorizontal: M, marginTop: 10 }} opciones={[['region', 'Por región'], ['mecanica', 'Por mecánica']]} elegida={modo} alElegir={setModo} />
  return modo === 'mecanica' ? <Mecanicas arriba={Modo} /> : <PorRegion arriba={Modo} />
}
function Mecanicas({ arriba }) {
  const p = usarParte('cartas'); const yo = usarYo(); const { data: lineas } = usarLineas(); const { width } = useWindowDimensions(); const w = anchoDe(width, 2, 12)
  const [mercado, setMercado] = useState('WEST')
  const total = useQuery({ queryKey: ['mecanicas-total', mercado], staleTime: 864e5, queryFn: () => mecanicasResumen(mercado) })
  const mias = useQuery({ queryKey: ['mecanicas-mias', yo, lineas?.length], enabled: Boolean(lineas?.length), queryFn: async () => [...new Map([...(await cartasPorClaves(lineas)).values()].map((c) => [`${c.id}|${c.market}`, c])).values()] })
  const llevo = useMemo(() => new Map(cuentaDeMecanicas((mias.data || []).filter((c) => (c.market || 'WEST') === mercado)).map((x) => [x.id, x.n])), [mias.data, mercado])
  const T = total.data, eras = mecanicasPorEra(T ? MECANICAS.filter((m) => T.get(m.id) || llevo.get(m.id)) : MECANICAS)
  return <ScrollView {...p} refreshControl={<Tirar onRefresh={total.refetch} />} contentContainerStyle={{ paddingBottom: p.abajo }}>{arriba}
    <View style={{ flexDirection: 'row', paddingHorizontal: M, paddingTop: 10 }}><Desplegable titulo="Catálogo" neutra opciones={CATALOGOS} elegida={mercado} alElegir={setMercado} /></View>
    {eras.map((e) => <View key={e.era}><Texto tipo="titulo" estilo={{ paddingHorizontal: M, paddingTop: 20, paddingBottom: 12 }}>{e.era}</Texto><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingHorizontal: M }}>{e.mecanicas.map((m) => <CuadroDeMecanica key={m.id} m={m} n={llevo.get(m.id) || 0} total={T?.get(m.id)} tuya={Boolean(yo)} ancho={w} mercado={mercado} />)}</View></View>)}
  </ScrollView>
}
function CuadroDeMecanica({ m, n, total, tuya, ancho, mercado }) {
  const t = usarTema(); const nav = useNavigation(); const pie = total == null ? '' : tuya ? `${num(n)} de ${num(total)}` : `${num(total)} cartas`
  return <Toque accessibilityLabel={`${m.nombre}${pie ? `, ${pie}` : ''}`} onPress={() => nav.navigate('Especie', { mec: m.id, market: mercado })} estilo={{ width: ancho, height: 132, borderRadius: 22, overflow: 'hidden', backgroundColor: t.caja }}>
    <LinearGradient colors={[`${m.color}88`, `${m.color}18`]} start={{ x: 1, y: 0 }} end={{ x: 0, y: 1 }} style={{ position: 'absolute', inset: 0 }} />
    <Image source={`${m.foto}/low.webp`} style={{ position: 'absolute', right: -8, top: 14, width: 92, height: 128, borderRadius: 6, transform: [{ rotate: '8deg' }] }} contentFit="cover" cachePolicy="memory-disk" />
    <Texto tipo="titulo" estilo={{ position: 'absolute', left: 14, top: 12, width: ancho - 92, fontSize: m.nombre.length > 6 ? 15 : 19 }}>{m.nombre}</Texto>
    <Texto tipo="nota" estilo={{ position: 'absolute', left: 14, bottom: tuya ? 26 : 14 }}>{pie}</Texto>
    {tuya && <View style={{ position: 'absolute', left: 14, bottom: 14, width: 72, height: 5, borderRadius: 3, backgroundColor: t.cajaAlta }}><View style={{ width: `${n && total ? Math.max(5, (n / total) * 100) : 0}%`, height: 5, borderRadius: 3, backgroundColor: t.bien }} /></View>}
  </Toque>
}
function PorRegion({ arriba }) {
  const p = usarParte('cartas'); const t = usarTema(); const a = usarAcento(); const nav = useNavigation(); const { width } = useWindowDimensions(); const yo = usarYo()
  const [region, setRegion] = useState(0); const [elegir, setElegir] = useState(false); const [ver, setVer] = useState('todos')
  const { data: lineas } = usarLineas()
  const total = useQuery({ queryKey: ['pokedex-total'], staleTime: 864e5, queryFn: async () => new Map(lanzar(await supabase.rpc('pokedex_resumen')).map((x) => [x.dex, x.cartas])) })
  const mias = useQuery({ queryKey: ['pokedex-mias', yo, lineas?.length], enabled: Boolean(lineas?.length), queryFn: async () => { const C = await cartasPorClaves(lineas); const m = new Map(); for (const c of new Set(C.values())) for (const d of c.dex_ids || c.dex || []) m.set(d, (m.get(d) || 0) + 1); return m } })
  const M2 = mias.data || new Map()
  const G = GENERACIONES[region], hasta = Math.min(G.hasta, 1025)
  const L = Array.from({ length: hasta - G.desde + 1 }, (_, i) => G.desde + i).filter((d) => ver === 'todos' || (ver === 'tengo') === M2.has(d))
  const w = anchoDe(width, 4, 8)
  const tengo = Array.from({ length: hasta - G.desde + 1 }, (_, i) => G.desde + i).filter((d) => M2.has(d)).length
  return <FlashList {...p} key={`${region}${ver}`} data={L} numColumns={4} keyExtractor={(d) => String(d)} contentContainerStyle={{ paddingBottom: p.abajo, paddingLeft: M, paddingRight: M - 8 }}
    ListHeaderComponent={<View style={{ marginLeft: -M, marginRight: -(M - 8), paddingBottom: 12 }}>{arriba}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: M, paddingVertical: 10 }}>
        <Toque vibra="toque" accessibilityLabel={`Región: ${G.region}`} onPress={() => setElegir(true)} estilo={{ height: 46, paddingLeft: 8, paddingRight: 12, borderRadius: 23, flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: t.caja }}><Iniciales region={G.region} ancho={54} /><Texto tipo="chico" estilo={{ fontFamily: 'Inter_600SemiBold' }}>{G.region}</Texto><Icono nombre="chevronDown" tamano={15} color="medio" /></Toque>
        <Trio estilo={{ flex: 1 }} opciones={[['todos', 'Todos'], ['tengo', 'Tengo'], ['faltan', 'Faltan']]} elegida={ver} alElegir={setVer} /></View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: M }}><Texto tipo="titulo">{tengo}</Texto><View style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: t.caja }}><View style={{ width: `${(tengo / (hasta - G.desde + 1)) * 100}%`, height: 8, borderRadius: 4, backgroundColor: a.color }} /></View><Texto tipo="chico" color="medio">{hasta - G.desde + 1}</Texto></View>
      <Hoja abierta={elegir} alCerrar={() => setElegir(false)} titulo="¿Qué región?"><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: M }}>{GENERACIONES.map((g, k) => { const si = k === region, h = Math.min(g.hasta, 1025), m = Array.from({ length: h - g.desde + 1 }, (_, y) => g.desde + y).filter((d) => M2.has(d)).length; return <Toque key={g.region} vibra="toque" onPress={() => { setRegion(k); setElegir(false) }} estilo={{ width: anchoDe(width, 3), alignItems: 'center', paddingVertical: 10, borderRadius: 22, backgroundColor: si ? `${a.color}2e` : t.caja, borderWidth: 2, borderColor: si ? a.color : 'transparent' }}><Iniciales region={g.region} ancho={Math.min(110, anchoDe(width, 3) - 12)} /><Texto tipo="fuerte">{g.region}</Texto><Texto tipo="nota" color="medio">{m} de {h - g.desde + 1}</Texto><View style={{ alignSelf: 'stretch', height: 5, borderRadius: 3, marginTop: 7, marginHorizontal: 12, backgroundColor: t.cajaAlta, overflow: 'hidden' }}><View style={{ width: `${(m / (h - g.desde + 1)) * 100}%`, height: 5, borderRadius: 3, backgroundColor: a.color }} /></View></Toque> })}</View></Hoja>
    </View>}
    renderItem={({ item: d }) => { const n = M2.get(d) || 0; return <Toque accessibilityLabel={POKEMON_POR_DEX[d - 1]} onPress={() => nav.navigate('Especie', { dex: d })} estilo={{ width: w, marginRight: 8, marginBottom: 8, height: w + 24, borderRadius: 18, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 8, backgroundColor: n ? t.caja : 'transparent', borderWidth: 1, borderColor: n ? 'transparent' : t.raya }}><Pokemon dex={d} tamano={w - 18} silueta={n ? undefined : t.oscuro ? '#31465a' : '#c6d3da'} /><Texto tipo="nota" color={n ? 'texto' : 'tenue'} numberOfLines={1} estilo={{ fontSize: 11 }}>{n ? `${n} de ${total.data?.get(d) || '…'}` : `n.º ${d}`}</Texto></Toque> }} />
}
// ── Álbumes ──
function Albumes() {
  const p = usarParte('cartas'); const yo = usarYo(); const t = usarTema(); const nav = useNavigation(); const { width } = useWindowDimensions(); const w = anchoDe(width, 2, 14)
  const q = usarAlbumes(); const [nuevo, setNuevo] = useState(false); const [menu, setMenu] = useState(null); const [edita, setEdita] = useState(null)
  if (!yo) return <SinCuenta icono="book" titulo="Tus álbumes" texto="Entra y monta tus archivadores página a página." />
  if (q.isPending) return <Siluetas n={3} alto={190} />
  if (q.isError && !q.data) return <Fallo reintentar={q.refetch} />
  const cuantas = (x) => (x.cartas || []).filter((b) => b?.id).length, editado = edita && q.data?.find((z) => z.id === edita)
  return <><FlashList {...p} data={[...(q.data || []), { id: 'nuevo', nuevo: true }]} numColumns={2} keyExtractor={(x) => x.id} refreshControl={<Tirar onRefresh={q.refetch} />} contentContainerStyle={{ paddingTop: 16, paddingBottom: p.abajo, paddingLeft: M, paddingRight: M - 14 }}
    renderItem={({ item: x }) => x.nuevo
      ? <Toque accessibilityLabel="Nuevo álbum" onPress={() => setNuevo(true)} estilo={{ width: w, height: Math.round(w * 1.24), marginRight: 14, marginBottom: 20, borderRadius: 18, borderWidth: 2, borderStyle: 'dashed', borderColor: t.raya, alignItems: 'center', justifyContent: 'center', gap: 8 }}><Icono nombre="plus" tamano={34} color="medio" /><Texto tipo="fuerte" color="medio">Nuevo álbum</Texto></Toque>
      : <UnAlbum x={x} w={w} cuantas={cuantas(x)} abrir={() => nav.navigate('Album', { id: x.id, album: x })} mas={(desde) => setMenu({ x, desde })} />} />
    <AlbumNuevo abierta={nuevo} cerrar={() => setNuevo(false)} abrir={(x) => nav.navigate('Album', { id: x.id, album: x })} />
    {menu && <MenuDeAlbum {...menu} cerrar={() => setMenu(null)} abrir={() => nav.navigate('Album', { id: menu.x.id, album: menu.x })} editar={() => setEdita(menu.x.id)} />}
    {editado && <AjustesDeAlbum key={edita} abierta x={editado} cerrar={() => setEdita(null)} />}</>
}
// Mantenerlo saca su menú; el ⋯ hace lo mismo, a la vista, para quien no sepa que se puede mantener.
function UnAlbum({ x, w, cuantas, abrir, mas }) {
  const ref = useRef(null); const menu = () => (ref.current?.measureInWindow ? ref.current.measureInWindow((a, b, c) => mas(c ? { x: a, y: b, w: c } : null)) : mas(null))
  return <Toque accessibilityLabel={x.nombre} accessibilityHint="Mantén pulsado para editarlo o borrarlo" onPress={abrir} onLongPress={menu} estilo={{ width: w, marginRight: 14, marginBottom: 20, gap: 8 }}>
    <View ref={ref} collapsable={false}><Tapa x={x} ancho={w} tres={x.tres} portada={x.cubierta} /></View>
    <View style={{ flexDirection: 'row', alignItems: 'center' }}><View style={{ flex: 1 }}><Texto tipo="fuerte" numberOfLines={1}>{x.nombre}</Texto><View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>{x.is_public && <Icono nombre="eye" tamano={14} color="medio" />}<Texto tipo="nota" color="medio">{cuantas} {cuantas === 1 ? 'carta' : 'cartas'}</Texto></View></View>
      <Toque accessibilityLabel={`Más opciones de ${x.nombre}`} vibra="toque" onPress={menu} hitSlop={6} estilo={{ width: 40, height: 40, marginRight: -8, alignItems: 'center', justifyContent: 'center' }}><Icono nombre="moreHorizontal" tamano={22} color="medio" /></Toque></View></Toque>
}
// ── Productos ──
const TIPOS = [['', 'Todo', 'layoutGrid'], ['etb', 'Élite', 'package'], ['caja', 'Cajas', 'caja'], ['bundle', 'Bundles', 'layers'], ['blister', 'Blísters', 'cards'], ['lata', 'Latas', 'coins'], ['mazo', 'Mazos', 'gamepad'], ['coleccion', 'Colecciones', 'gift'], ['sobre', 'Sobres', 'sparkles']]
function Productos() {
  const nav = useNavigation(); const p = usarParte('cartas'); const t = usarTema(); const { width } = useWindowDimensions(); const w = anchoDe(width, 2, 12)
  const [tipo, setTipo] = useState(''); const [mercado, setMercado] = useState('WEST'); const [b, setB] = useState(''); const tb = usarRetardo(b.trim(), 260); const mio = tipo === 'mios'
  const suyo = usarSellado().data || []; const cuantos = useMemo(() => { const m = new Map(); for (const x of suyo) m.set(x.product_id, (m.get(x.product_id) || 0) + x.cantidad); return m }, [suyo]); const mis = usarMiSellado()
  const q = useQuery({ queryKey: ['productos', tipo, mercado, tb], enabled: !mio, placeholderData: keepPreviousData, staleTime: 36e5, queryFn: async () => { if (tb.length > 1) { const r = await buscarProductos(tb, { mercado, limite: 80 }); return lanzar(r).filter((x) => !tipo || x.tipo === tipo) } let c = supabase.from('tcg_products').select('id,name,tipo,image,cm_lowest,cm_lowest_es,cm_avg30,release_date').eq('market', mercado).not('image', 'is', null).neq('tipo', 'otro').lte('release_date', new Date().toISOString().slice(0, 10)).gt('cm_lowest', 0); if (tipo) c = c.eq('tipo', tipo); return lanzar(await c.order('release_date', { ascending: false }).limit(80)) } })
  return <FlashList {...p} data={mio ? (mis.data || []).filter((x) => !tb || x.name.toLowerCase().includes(tb.toLowerCase())) : q.data || []} extraData={cuantos} numColumns={2} keyboardShouldPersistTaps="handled" keyExtractor={(x) => String(x.id)} contentContainerStyle={{ paddingBottom: p.abajo, paddingLeft: M, paddingRight: M - 12 }}
    ListHeaderComponent={<View style={{ marginLeft: -M, marginRight: -(M - 12) }}><CampoDeBuscar valor={b} alCambiar={setB} pista="Busca una caja, una lata…" /><FilaDeFiltros><Ficha texto="Tengo" n={cuantos.size || null} icono="check" puesta={mio} onPress={() => setTipo(mio ? '' : 'mios')} /><Desplegable titulo="Catálogo" neutra opciones={CATALOGOS} elegida={mercado} alElegir={setMercado} />{TIPOS.map(([k, x, i]) => <Ficha key={k} texto={x} icono={i} puesta={tipo === k} onPress={() => setTipo(k)} />)}</FilaDeFiltros></View>}
    ListEmptyComponent={(mio ? mis.isPending && suyo.length > 0 : q.isPending) ? <Siluetas n={4} alto={180} /> : q.isError ? <Fallo reintentar={q.refetch} /> : <Vacio icono="package" titulo={mio ? 'Aún no tienes sellado' : 'Nada por aquí'} texto={mio ? 'Abre una caja o un sobre y toca «Lo tengo».' : undefined} />}
    renderItem={({ item: x }) => <Toque onPress={() => nav.navigate('Producto', { producto: x })} accessibilityLabel={x.name} estilo={{ width: w, marginRight: 12, marginBottom: 12, borderRadius: 22, padding: 12, gap: 8, backgroundColor: t.caja }}><FotoProducto src={x.image} estilo={{ height: 124, borderRadius: 14, padding: 8 }} /><Texto tipo="chico" numberOfLines={2} estilo={{ height: 38 }}>{x.name}</Texto><Texto tipo="titulo">{x.cm_lowest_es || x.cm_lowest ? euros(x.cm_lowest_es || x.cm_lowest) : 'Sin precio'}</Texto>{cuantos.get(x.id) > 0 && <View style={{ position: 'absolute', right: 8, top: 8, minWidth: 28, height: 28, paddingHorizontal: 8, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#e4b44a' }}><Texto tipo="chico" color="#08131c" estilo={{ fontFamily: 'Inter_700Bold' }}>{cuantos.get(x.id)}</Texto></View>}</Toque>} />
}
