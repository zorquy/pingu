// Las tiendas: un escaparate con lo de todas y, al lado, cada tienda con lo suyo.
import { useMemo, useState } from 'react'
import { ScrollView, View, useWindowDimensions } from 'react-native'
import { FlashList } from '../piezas/Lista'
import { Image } from 'expo-image'
import { useNavigation } from '@react-navigation/native'
import { useQuery } from '@tanstack/react-query'
import { usarParte } from '../navegacion'
import { M, usarTema } from '../base/tema'
import { FotoProducto } from '../piezas/FotoProducto'
import { supabase } from '../base/supabase'
import { lanzar } from '../base/datos'
import { Texto } from '../piezas/Texto'
import { Toque } from '../piezas/Toque'
import { Icono } from '../piezas/Icono'
import { Carta } from '../piezas/Carta'
import { Bandera } from '../piezas/Bandera'
import { PestanasArriba } from '../piezas/PestanasArriba'
import { Desplegable, FilaDeFiltros } from '../piezas/Desplegable'
import { Avatar, Fallo, Ficha, Siluetas, Tramo, Vacio, deLaWeb, nombreDe } from '../piezas/base'
import { Cifras, anchoDe } from '../piezas/bloques'
import { cartasPorClaves } from '../../../js/mi-coleccion/datos.js'
import { euros } from '../../../js/cardmarket.js'
import { CampoDeBuscar } from '../piezas/CampoDeBuscar'
import { Pastilla, usarNotas } from '../piezas/Valoraciones'
import { usarRecordado } from '../base/recordado'

// Las cartas y los productos de una lista de fichas de stock.
const conDibujo = async (F) => { const cs = F.filter((x) => x.card_id), ps = [...new Set(F.map((x) => x.product_id).filter(Boolean))]; const [C, P] = await Promise.all([cs.length ? cartasPorClaves(cs) : new Map(), ps.length ? supabase.from('tcg_products').select('id,name,image').in('id', ps).then((r) => r.data || []) : []]); return F.map((x) => ({ ...x, carta: x.card_id ? C.get(`${x.card_id}|${x.market || 'WEST'}`) : null, producto: P.find((p) => p.id === x.product_id) })).filter((x) => x.carta || x.producto) }
const Dibujo = ({ x, ancho }) => x.carta ? <Carta carta={x.carta} ancho={ancho} /> : <FotoProducto src={x.producto?.image} estilo={{ width: ancho, height: ancho / 0.716, borderRadius: 10, padding: 5 }} />
const Precio = ({ x }) => { const p = Number(x.precio_antes) > 0; return <View style={{ position: 'absolute', left: 5, bottom: 5, paddingHorizontal: 8, height: 25, borderRadius: 13, justifyContent: 'center', backgroundColor: p ? '#e5484d' : 'rgba(8,16,24,.88)' }}><Texto tipo="nota" color="#fff" estilo={{ fontFamily: 'Inter_700Bold' }}>{euros(x.precio)}</Texto></View> }
const usarAgenda = () => useQuery({ queryKey: ['agenda-tiendas'], queryFn: async () => { const d = lanzar(await supabase.rpc('tiendas_agenda', { p_cuantas: 50 })); const F = await conDibujo(d.tiendas.flatMap((s) => (s.destacadas || []).map((x) => ({ ...x, de: s.user_id })))); return { ...d, tiendas: d.tiendas.map((s) => ({ ...s, id: s.user_id, vista: F.filter((x) => x.de === s.user_id) })) } } })
export default function Tiendas() {
  const [ver, setVer] = useState('escaparate')
  return <View style={{ flex: 1 }}><PestanasArriba opciones={[{ id: 'escaparate', texto: 'Escaparate', icono: 'layoutGrid' }, { id: 'tiendas', texto: 'Tiendas', icono: 'store' }]} elegida={ver} alElegir={setVer} />{ver === 'escaparate' ? <Escaparate /> : <Lista />}</View>
}
const ORDEN = [{ id: 'recientes', texto: 'Recién llegado', icono: 'clock' }, { id: 'precio_asc', texto: 'Más baratas', icono: 'coins' }, { id: 'precio_desc', texto: 'Más caras', icono: 'trendingUp' }]
function Escaparate() {
  const p = usarParte('tiendas'); const nav = useNavigation(); const t = usarTema(); const { width } = useWindowDimensions(); const w = anchoDe(width, 3)
  const A = usarAgenda(); const [b, setB] = useState(''); const [que, setQue] = useState('todo'); const [orden, setOrden] = usarRecordado('orden-tiendas', 'recientes', ORDEN.map((x) => x.id)); const [de, setDe] = useState('')
  const T = A.data?.tiendas || []
  const q = useQuery({ queryKey: ['escaparate', T.map((x) => x.id).join(), b.trim(), orden], enabled: T.length > 0, placeholderData: (x) => x, queryFn: async () => { const R = await Promise.all(T.map(async (s) => { const r = await supabase.rpc('tienda_escaparate', { p_tienda: s.id, p_filtros: b.trim() ? { q: b.trim() } : {}, p_orden: 'recientes', p_desde: 0, p_cuantas: 60 }); const L = r.data?.filas || r.data?.lineas || r.data?.stock || []; return L.map((x) => ({ ...x, tienda: s })) })); return conDibujo(R.flat()) } })
  const L = useMemo(() => { let L = (q.data || []).filter((x) => (que === 'todo' || (que === 'cartas') === Boolean(x.carta)) && (!de || x.tienda.id === de)); L = [...L].sort((x, y) => orden === 'recientes' ? String(y.entro_el || y.created_at || '').localeCompare(String(x.entro_el || x.created_at || '')) : orden === 'precio_asc' ? x.precio - y.precio : y.precio - x.precio); return L }, [q.data, que, de, orden])
  if (A.isError && !A.data) return <Fallo reintentar={A.refetch} />
  return <FlashList {...p} data={L} numColumns={3} keyExtractor={(x) => x.id} contentContainerStyle={{ paddingLeft: M, paddingRight: M - 10, paddingBottom: p.abajo }}
    ListHeaderComponent={<View style={{ marginLeft: -M, marginRight: -(M - 10), paddingTop: 12 }}><CampoDeBuscar valor={b} alCambiar={setB} pista="Busca en todas las tiendas" />
      <FilaDeFiltros estilo={{ gap: 14, paddingTop: 16 }}>{T.map((s) => { const si = de === s.id; return <Toque key={s.id} vibra="toque" accessibilityLabel={nombreDe(s)} onPress={() => setDe(si ? '' : s.id)} estilo={{ alignItems: 'center', gap: 6, width: 68, opacity: de && !si ? 0.45 : 1 }}><Avatar perfil={s} tamano={60} aro={si ? '#e4b44a' : t.raya} /><Texto tipo="nota" numberOfLines={1}>{nombreDe(s)}</Texto></Toque> })}</FilaDeFiltros>
      <FilaDeFiltros estilo={{ paddingTop: 4 }}><Desplegable titulo="Ordenar" opciones={ORDEN} elegida={orden} alElegir={setOrden} />{[['todo', 'Todo', 'layoutGrid'], ['cartas', 'Cartas', 'cards'], ['sellado', 'Sellado', 'package']].map(([k, x, i]) => <Ficha key={k} texto={x} icono={i} puesta={que === k} onPress={() => setQue(k)} />)}</FilaDeFiltros></View>}
    ListEmptyComponent={q.isPending ? <Siluetas n={4} alto={150} /> : <Vacio icono="store" titulo="Nadie lo tiene ahora" />}
    renderItem={({ item: x }) => <Toque onPress={() => nav.navigate('Tienda', { id: x.tienda.id, perfil: x.tienda, tienda: x.tienda })} estilo={{ width: w, marginRight: 10, marginBottom: 16, gap: 6 }}><View><Dibujo x={x} ancho={w} /><Precio x={x} /></View><View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Avatar perfil={x.tienda} tamano={20} /><Texto tipo="nota" color="medio" numberOfLines={1} estilo={{ flex: 1 }}>{nombreDe(x.tienda)}</Texto>{x.idioma && x.carta && <Bandera idioma={x.idioma} ancho={18} />}</View></Toque>} />
}
function Lista() {
  const p = usarParte('tiendas'); const nav = useNavigation(); const t = usarTema(); const { width } = useWindowDimensions(); const w = anchoDe(width - 24, 4, 8)
  const q = usarAgenda(); const [ciudad, setCiudad] = useState(''); const [como, setComo] = useState('')
  const T = (q.data?.tiendas || []).filter((s) => (!ciudad || s.ciudad === ciudad) && (!como || (como === 'local' ? s.con_local : como === 'online' ? s.online : s.de_tu_lista > 0)))
  const nota = usarNotas((q.data?.tiendas || []).map((s) => s.id))
  const ciudades = [...new Set((q.data?.tiendas || []).map((s) => s.ciudad).filter(Boolean))]
  if (q.isError && !q.data) return <Fallo reintentar={q.refetch} />
  return <ScrollView {...p} contentContainerStyle={{ paddingBottom: p.abajo, paddingTop: 14 }}>{q.isPending ? <Siluetas n={3} alto={220} /> : <>
    <Cifras datos={[[q.data.cifras.tiendas, 'tiendas', 'store'], [q.data.cifras.ciudades, 'ciudades', 'mapPin'], [q.data.cifras.cartas, 'cartas', 'cards']]} />
    <FilaDeFiltros><Desplegable titulo="Dónde" opciones={[{ id: '', texto: 'Toda España', icono: 'mapPin' }, ...ciudades.map((c) => ({ id: c, texto: c, icono: 'mapPin' }))]} elegida={ciudad} alElegir={setCiudad} />{[['lista', 'De tu lista', 'heart'], ['local', 'Con local', 'store'], ['online', 'Online', 'globe']].map(([k, x, i]) => <Ficha key={k} texto={x} icono={i} puesta={como === k} onPress={() => setComo(como === k ? '' : k)} />)}</FilaDeFiltros>
    {T.map((s) => <Toque key={s.id} hunde={0.985} onPress={() => nav.navigate('Tienda', { id: s.id, perfil: s, tienda: s })} estilo={{ marginHorizontal: M, marginBottom: 16, borderRadius: 24, overflow: 'hidden', backgroundColor: t.caja }}>
      {s.banner_url ? <Image source={deLaWeb(s.banner_url)} style={{ height: 92 }} contentFit="cover" cachePolicy="memory-disk" /> : <View style={{ height: 92, backgroundColor: '#2b6a93' }} />}
      <View style={{ flexDirection: 'row', gap: 12, paddingHorizontal: 12, marginTop: -18, alignItems: 'flex-end' }}><Avatar perfil={s} tamano={66} aro={t.caja} /><View style={{ flex: 1, paddingBottom: 2 }}><Texto tipo="titulo" numberOfLines={1}>{nombreDe(s)}</Texto><Texto tipo="chico" color="medio" numberOfLines={1}>{[s.ciudad || (s.online && 'Online'), `${s.cartas} cartas`, s.productos > 0 && `${s.productos} productos`].filter(Boolean).join(' · ')}</Texto></View><View style={{ paddingBottom: 4 }}><Pastilla n={nota?.(s.id)} /></View></View>
      <View style={{ flexDirection: 'row', gap: 8, padding: 12 }}>{s.vista.slice(0, 4).map((x) => <View key={x.id}><Dibujo x={x} ancho={w} /><Precio x={x} /></View>)}</View>
    </Toque>)}{!T.length && <Vacio icono="store" titulo="Ninguna así" />}</>}</ScrollView>
}
