// Cartas: las expansiones como en la web (por eras, en su orden), la Pokédex, tus álbumes y los
// productos sellados. Arriba, el catálogo con su bandera.
import { memo, useMemo, useState } from 'react'
import { RefreshControl, View, useWindowDimensions } from 'react-native'
import { FlashList } from '@shopify/flash-list'
import { Image } from 'expo-image'
import { LinearGradient } from 'expo-linear-gradient'
import { useNavigation } from '@react-navigation/native'
import { useQuery } from '@tanstack/react-query'
import { usarParte } from '../navegacion'
import { M, usarAcento, usarTema } from '../base/tema'
import { usarYo } from '../base/sesion'
import { supabase } from '../base/supabase'
import { lanzar } from '../base/datos'
import { Texto } from '../piezas/Texto'
import { Toque } from '../piezas/Toque'
import { Icono } from '../piezas/Icono'
import { Flotante } from '../piezas/Flotante'
import { Carta } from '../piezas/Carta'
import { Pokemon } from '../piezas/Pokemon'
import { PestanasArriba } from '../piezas/PestanasArriba'
import { Desplegable, FilaDeFiltros } from '../piezas/Desplegable'
import { Fallo, Ficha, Siluetas, Vacio } from '../piezas/base'
import { anchoDe, num } from '../piezas/bloques'
import { logosDe, nombreSet, usarCuantas, usarLineas, usarSets } from '../datos/coleccion'
import { idsDeColeccion } from '../../../js/catalogo-series.js'
import { GENERACIONES } from '../../../js/mi-coleccion/pokedex.js'
import { POKEMON_POR_DEX } from '../../../js/pokedex-especies.js'
import { cartasPorClaves } from '../../../js/mi-coleccion/datos.js'
import { euros } from '../../../js/cardmarket.js'
import { SinCuenta } from './Coleccion'
import { AlbumNuevo, TAPA, usarAlbumes } from './Album'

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
  const [mercado, setMercado] = useState('WEST'); const [orden, setOrden] = useState('era'); const [cuales, setCuales] = useState('todas')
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
    <View style={{ paddingHorizontal: 14, gap: 1 }}><Texto tipo="chico" numberOfLines={1} estilo={{ fontFamily: 'Inter_600SemiBold' }}>{nombreSet(s)}</Texto><Texto tipo="nota" color="medio">{n ? `${n} de ${total}` : `${total} cartas`} · {fecha || (s.release_date || '').slice(0, 4)}</Texto></View>
    {n > 0 && <View style={{ position: 'absolute', left: 14, right: 14, bottom: 12, height: 5, borderRadius: 3, backgroundColor: t.cajaAlta }}><View style={{ width: `${pct}%`, height: 5, borderRadius: 3, backgroundColor: pct >= 100 ? '#eab308' : t.bien }} /></View>}
  </Toque>
})
// ── Pokédex ──
function Pokedex() {
  const p = usarParte('cartas'); const t = usarTema(); const a = usarAcento(); const nav = useNavigation(); const { width } = useWindowDimensions(); const yo = usarYo()
  const [region, setRegion] = useState(0); const [ver, setVer] = useState('todos')
  const { data: lineas } = usarLineas()
  const total = useQuery({ queryKey: ['pokedex-total'], staleTime: 864e5, queryFn: async () => new Map(lanzar(await supabase.rpc('pokedex_resumen')).map((x) => [x.dex, x.cartas])) })
  const mias = useQuery({ queryKey: ['pokedex-mias', yo, lineas?.length], enabled: Boolean(lineas?.length), queryFn: async () => { const C = await cartasPorClaves(lineas); const m = new Map(); for (const c of new Set(C.values())) for (const d of c.dex_ids || c.dex || []) m.set(d, (m.get(d) || 0) + 1); return m } })
  const M2 = mias.data || new Map()
  const G = GENERACIONES[region], hasta = Math.min(G.hasta, 1025)
  const L = Array.from({ length: hasta - G.desde + 1 }, (_, i) => G.desde + i).filter((d) => ver === 'todos' || (ver === 'tengo') === M2.has(d))
  const w = anchoDe(width, 4, 8)
  const tengo = Array.from({ length: hasta - G.desde + 1 }, (_, i) => G.desde + i).filter((d) => M2.has(d)).length
  return <FlashList {...p} key={`${region}${ver}`} data={L} numColumns={4} keyExtractor={(d) => String(d)} contentContainerStyle={{ paddingBottom: p.abajo, paddingLeft: M, paddingRight: M - 8 }}
    ListHeaderComponent={<View style={{ marginLeft: -M, marginRight: -(M - 8), paddingBottom: 12 }}>
      <FilaDeFiltros>{[['todos', 'Todos', 'layoutGrid'], ['tengo', 'Los tengo', 'check'], ['faltan', 'Me faltan', 'search']].map(([k, x, i]) => <Ficha key={k} texto={x} icono={i} puesta={ver === k} onPress={() => setVer(k)} />)}</FilaDeFiltros>
      <FilaDeFiltros estilo={{ paddingTop: 0 }}>{GENERACIONES.map((g, i) => { const si = i === region; return <Toque key={g.region} vibra="toque" onPress={() => setRegion(i)} estilo={{ width: 92, alignItems: 'center', paddingBottom: 10, borderRadius: 20, backgroundColor: si ? `${a.color}2e` : t.caja, borderWidth: 2, borderColor: si ? a.color : 'transparent' }}><Pokemon dex={g.desde} tamano={62} /><Texto tipo="nota" color={si ? a.color : 'texto'} estilo={{ fontFamily: 'Inter_600SemiBold' }}>{g.region}</Texto></Toque> })}</FilaDeFiltros>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: M }}><Texto tipo="titulo">{tengo}</Texto><View style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: t.caja }}><View style={{ width: `${(tengo / (hasta - G.desde + 1)) * 100}%`, height: 8, borderRadius: 4, backgroundColor: a.color }} /></View><Texto tipo="chico" color="medio">{hasta - G.desde + 1}</Texto></View>
    </View>}
    renderItem={({ item: d }) => { const n = M2.get(d) || 0; return <Toque accessibilityLabel={POKEMON_POR_DEX[d - 1]} onPress={() => nav.navigate('Especie', { dex: d })} estilo={{ width: w, marginRight: 8, marginBottom: 8, height: w + 24, borderRadius: 18, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 8, backgroundColor: n ? t.caja : 'transparent', borderWidth: 1, borderColor: n ? 'transparent' : t.raya }}><Pokemon dex={d} tamano={w - 18} silueta={n ? undefined : t.oscuro ? '#31465a' : '#c6d3da'} /><Texto tipo="nota" color={n ? 'texto' : 'tenue'} numberOfLines={1} estilo={{ fontSize: 11 }}>{n ? `${n} de ${total.data?.get(d) || '…'}` : `n.º ${d}`}</Texto></Toque> }} />
}
// ── Álbumes ──
function Albumes() {
  const p = usarParte('cartas'); const yo = usarYo(); const t = usarTema(); const nav = useNavigation(); const { width } = useWindowDimensions(); const w = anchoDe(width, 2, 14)
  const q = usarAlbumes(); const [nuevo, setNuevo] = useState(false)
  if (!yo) return <SinCuenta icono="book" titulo="Tus álbumes" texto="Entra y monta tus archivadores página a página." />
  if (q.isPending) return <Siluetas n={3} alto={190} />
  if (q.isError && !q.data) return <Fallo reintentar={q.refetch} />
  const cuantas = (x) => (x.cartas || []).filter((b) => b?.id).length
  return <><FlashList {...p} data={[...(q.data || []), { id: 'nuevo', nuevo: true }]} numColumns={2} keyExtractor={(x) => x.id} refreshControl={<RefreshControl refreshing={false} onRefresh={q.refetch} tintColor={t.medio} />} contentContainerStyle={{ paddingTop: 16, paddingBottom: p.abajo, paddingLeft: M, paddingRight: M - 14 }}
    renderItem={({ item: x }) => x.nuevo
      ? <Toque accessibilityLabel="Nuevo álbum" onPress={() => setNuevo(true)} estilo={{ width: w, height: Math.round(w * 1.24), marginRight: 14, marginBottom: 20, borderRadius: 18, borderWidth: 2, borderStyle: 'dashed', borderColor: t.raya, alignItems: 'center', justifyContent: 'center', gap: 8 }}><Icono nombre="plus" tamano={34} color="medio" /><Texto tipo="fuerte" color="medio">Nuevo álbum</Texto></Toque>
      : <Toque accessibilityLabel={x.nombre} onPress={() => nav.navigate('Album', { id: x.id, album: x })} estilo={{ width: w, marginRight: 14, marginBottom: 20, gap: 8 }}>
        <View style={{ height: Math.round(w * 1.24), borderRadius: 10, borderTopRightRadius: 18, borderBottomRightRadius: 18, overflow: 'hidden', boxShadow: '0 10px 22px rgba(0,0,0,.35)' }}><LinearGradient colors={TAPA[x.tapa] || TAPA.azul} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', inset: 0 }} />
          <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 18, backgroundColor: 'rgba(0,0,0,.24)' }} />
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingLeft: 18 }}>{x.tres.map((c, i) => <Carta key={i} carta={c} ancho={Math.round(w * 0.42)} estilo={{ position: 'absolute', transform: [{ translateX: (i - (x.tres.length - 1) / 2) * w * 0.2 }, { rotate: `${(i - (x.tres.length - 1) / 2) * 10}deg` }], boxShadow: '0 6px 14px rgba(0,0,0,.4)' }} />)}</View></View>
        <View><Texto tipo="fuerte" numberOfLines={1}>{x.nombre}</Texto><Texto tipo="nota" color="medio">{cuantas(x)} {cuantas(x) === 1 ? 'carta' : 'cartas'}</Texto></View></Toque>} />
    <AlbumNuevo abierta={nuevo} cerrar={() => setNuevo(false)} abrir={(x) => nav.navigate('Album', { id: x.id, album: x })} /></>
}
// ── Productos ──
const TIPOS = [['', 'Todo', 'layoutGrid'], ['etb', 'Élite', 'package'], ['caja', 'Cajas', 'caja'], ['bundle', 'Bundles', 'layers'], ['blister', 'Blísters', 'cards'], ['lata', 'Latas', 'coins'], ['mazo', 'Mazos', 'gamepad'], ['coleccion', 'Colecciones', 'gift'], ['sobre', 'Sobres', 'sparkles']]
function Productos() {
  const nav = useNavigation(); const p = usarParte('cartas'); const t = usarTema(); const { width } = useWindowDimensions(); const w = anchoDe(width, 2, 12)
  const [tipo, setTipo] = useState(''); const [mercado, setMercado] = useState('WEST')
  const q = useQuery({ queryKey: ['productos', tipo, mercado], staleTime: 36e5, queryFn: async () => { let c = supabase.from('tcg_products').select('id,name,tipo,image,cm_lowest,cm_lowest_es,cm_avg30,release_date').eq('market', mercado).not('image', 'is', null).neq('tipo', 'otro').lte('release_date', new Date().toISOString().slice(0, 10)).gt('cm_lowest', 0); if (tipo) c = c.eq('tipo', tipo); return lanzar(await c.order('release_date', { ascending: false }).limit(80)) } })
  return <FlashList {...p} data={q.data || []} numColumns={2} keyExtractor={(x) => String(x.id)} contentContainerStyle={{ paddingBottom: p.abajo, paddingLeft: M, paddingRight: M - 12 }}
    ListHeaderComponent={<View style={{ marginLeft: -M, marginRight: -(M - 12) }}><FilaDeFiltros><Desplegable titulo="Catálogo" neutra opciones={CATALOGOS} elegida={mercado} alElegir={setMercado} />{TIPOS.map(([k, x, i]) => <Ficha key={k} texto={x} icono={i} puesta={tipo === k} onPress={() => setTipo(k)} />)}</FilaDeFiltros></View>}
    ListEmptyComponent={q.isPending ? <Siluetas n={4} alto={180} /> : q.isError ? <Fallo reintentar={q.refetch} /> : <Vacio icono="package" titulo="Nada de este tipo" />}
    renderItem={({ item: x }) => <Toque onPress={() => nav.navigate('Producto', { producto: x })} accessibilityLabel={x.name} estilo={{ width: w, marginRight: 12, marginBottom: 12, borderRadius: 22, padding: 12, gap: 8, backgroundColor: t.caja }}><View style={{ height: 124, borderRadius: 14, backgroundColor: '#fff', padding: 8 }}><Image source={x.image} style={{ flex: 1 }} contentFit="contain" cachePolicy="memory-disk" /></View><Texto tipo="chico" numberOfLines={2} estilo={{ height: 38 }}>{x.name}</Texto><Texto tipo="titulo">{euros(x.cm_lowest_es || x.cm_lowest)}</Texto></Toque>} />
}
