// EL STOCK: la lista, una carta por dentro, lo que falta por poner a la venta, los lotes y el
// catálogo para meter más. El PC sigue siendo para importar un CSV o cambiar cien precios.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ScrollView, TextInput, View, useWindowDimensions } from 'react-native'
import { FlashList } from '@shopify/flash-list'
import { Image } from 'expo-image'
import { LinearGradient } from 'expo-linear-gradient'
import { useNavigation } from '@react-navigation/native'
import { usarParte } from '../navegacion'
import { LETRA, M, Seccion, usarAcento, usarTema } from '../base/tema'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { usarYo } from '../base/sesion'
import { supabase } from '../base/supabase'
import { avisar } from '../base/avisar'
import { usarRetardo } from '../datos/buscar'
import { logosDe, usarCartasDeSet, usarSets } from '../datos/coleccion'
import { CampoDeBuscar } from '../piezas/CampoDeBuscar'
import { Desplegable, FilaDeFiltros } from '../piezas/Desplegable'
import { Deslizable } from '../piezas/Deslizable'
import { anchoDe } from '../piezas/bloques'
import { Hoja } from '../piezas/Hoja'
import { Icono } from '../piezas/Icono'
import { Texto } from '../piezas/Texto'
import { Tirar } from '../piezas/Tirar'
import { Toque, vibrar } from '../piezas/Toque'
import { Boton, Fallo, Ficha, Fila, Siluetas, Vacio } from '../piezas/base'
import { elegirFoto } from '../piezas/foto'
import { compartirTexto } from '../piezas/compartir'
import { ESTADOS } from '../../../js/cardmarket.js'
import { nombreDeSet } from '../../../js/catalogo-series.js'
import { cadenaDeEscaneo } from '../../../js/escaneo-carta.js'
import { nombreDeVariante } from '../../../js/mi-coleccion/variantes.js'
import { ofertaDe, precioRebajado, skuDe } from '../../../js/tiendas-puro.js'
import { mensajeDe, releer, usarCambiarStock, usarFiltroPedido, usarFotosDeLinea, usarHacer, usarLotes, usarPendientes, usarPorPoner, usarStock } from './datos'
import { Bola, CampoDePrecio, Dibujo, E, Grande, LineaDe, Marcas, ORO, ROJO, dia, nombreDeLinea, setDeLinea } from './piezas'
import { abrirVenta } from './Mostrador'
import { subirFotoDeTienda, urlDeFotoDeTienda } from './fotos'

const ORDEN = [{ id: 'recientes', texto: 'Lo último', icono: 'clock' }, { id: 'nombre', texto: 'Por nombre', icono: 'alignLeft' }, { id: 'precio_desc', texto: 'Más caras', icono: 'trendingUp' }, { id: 'precio_asc', texto: 'Más baratas', icono: 'coins' }, { id: 'margen_desc', texto: 'Más margen', icono: 'target' }, { id: 'margen_asc', texto: 'Menos margen', icono: 'arrowDown' }, { id: 'antiguas', texto: 'Llevan más tiempo', icono: 'calendar' }, { id: 'unidades', texto: 'Más unidades', icono: 'layers' }]
const RAPIDOS = [['Bajo mercado', { contra: ['debajo'] }, 'arrowDown'], ['+90 días', { dias: ['90+'] }, 'clock'], ['Gradeadas', { gradeadas: ['si'] }, 'medal'], ['Sellado', { catalogo: ['sellado'] }, 'package'], ['Ocultas', { visible: ['no'] }, 'eyeOff'], ['Agotadas', { unidades: ['agotadas'] }, 'ban']]
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const dias = (x) => Math.floor((Date.now() - new Date(x.entro_el).getTime()) / 864e5)

export function Stock() {
  const p = usarParte('stock'); const t = usarTema(); const nav = useNavigation(); const [b, setB] = useState(''); const tb = usarRetardo(b, 260); const [f, setF] = useState({}); const [orden, setOrden] = useState('recientes'); const [linea, setLinea] = useState(null); const a = usarAcento()
  const campo = useRef(null); const [mete, setMete] = useState(false); const lotes = usarPendientes().data?.lotes || 0
  // `buscar`: la lupa de arriba, que deja el cursor puesto también si ya estabas aquí.
  usarFiltroPedido((x) => { if (x.buscar) return campo.current?.focus(); setF(x); setB('') })
  const q = usarStock({ ...f, ...(tb.trim() ? { q: tb.trim() } : {}) }, orden); const d = q.data?.pages[0]; const L = (q.data?.pages || []).flatMap((x) => x.filas)
  const lugares = Object.entries(d?.facetas?.ubicacion || {}).sort((x, y) => y[1] - x[1]).slice(0, 8)
  if (q.isError && !q.data) return <Fallo reintentar={q.refetch} />
  const s = d?.sumas; const margen = s?.coste > 0 ? Math.round(((s.precio - s.coste) / s.coste) * 100) : null
  const irYCerrar = (...x) => { setMete(false); setTimeout(() => nav.navigate(...x), 160) }
  const cab = <View style={{ paddingBottom: 4 }}>
    <FilaDeFiltros><Desplegable titulo="Ordenar" opciones={ORDEN} elegida={orden} alElegir={setOrden} />{lugares.length > 0 && <Desplegable titulo="Dónde está" opciones={[{ id: '', texto: 'Dónde', icono: 'mapPin' }, ...lugares.map(([x, n]) => ({ id: x, texto: `${x} · ${n}`, corto: x, icono: 'mapPin' }))]} elegida={f.ubicacion?.[0] || ''} alElegir={(x) => setF(({ ubicacion, ...r }) => (x ? { ...r, ubicacion: [x] } : r))} />}{RAPIDOS.map(([x, y, i]) => <Ficha key={x} texto={x} icono={i} puesta={igual(f, y)} onPress={() => setF(igual(f, y) ? {} : y)} />)}</FilaDeFiltros>
    {s && d.total > 0 && <View style={{ flexDirection: 'row', paddingHorizontal: M, paddingTop: 4 }}><Texto tipo="chico" color="medio" estilo={{ flex: 1 }} numberOfLines={1}>{d.total} {d.total === 1 ? 'línea' : 'líneas'} · {E(Math.round(s.precio))} a tu precio</Texto>{margen != null && <Texto tipo="chico" color={margen < 0 ? 'mal' : 'bien'} estilo={{ fontFamily: 'Inter_600SemiBold' }}>{margen > 0 ? '+' : ''}{margen} %</Texto>}</View>}</View>
  return <View style={{ flex: 1 }}><View style={{ flexDirection: 'row', alignItems: 'center', paddingRight: M }}><View style={{ flex: 1 }}><CampoDeBuscar campo={campo} valor={b} alCambiar={setB} pista="Nombre o número" /></View><Bola icono="plus" nombre="Meter cartas" tamano={48} fondo={a.color} color={a.tinta} onPress={() => setMete(true)} estilo={{ marginLeft: -6 }} /></View>
    <FlashList {...p} data={L} keyExtractor={(x) => x.id} ListHeaderComponent={cab} contentContainerStyle={{ paddingBottom: p.abajo + 40, paddingTop: 4 }} onEndReached={() => q.hasNextPage && !q.isFetchingNextPage && q.fetchNextPage()} refreshControl={<Tirar onRefresh={releer} />}
    ListEmptyComponent={q.isPending ? <Siluetas n={7} /> : d?.en_stock === 0 ? <Vacio icono="package" titulo="Tu stock está vacío" texto="Pasa tus cartas por la cámara o búscalas en el catálogo." boton="Pasar cartas" onPress={() => nav.navigate('EntrarStock')} /> : <Vacio icono="search" titulo="Nada que case" texto="Prueba con menos letras o quita los filtros." boton="Quitar filtros" onPress={() => { setF({}); setB('') }} />}
    renderItem={({ item: x }) => <LineaDe x={x} onPress={() => setLinea(x)} onLongPress={() => x.unidades > 0 && abrirVenta(nav, [x])} derecha={<View style={{ alignItems: 'flex-end', gap: 3 }}><View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>{x.en_oferta && <Texto tipo="chico" color="medio" estilo={{ textDecorationLine: 'line-through' }}>{E(x.precio)}</Texto>}<Texto tipo="titulo" color={x.en_oferta ? 'mal' : 'texto'}>{x.precio == null ? 'Sin precio' : E(x.en_oferta ? x.oferta_precio : x.precio)}</Texto></View><Nota x={x} /></View>} />} />
    <Hoja abierta={mete} alCerrar={() => setMete(false)} titulo="Meter cartas"><View>{[['search', 'Buscarlas o escanearlas', 'De una en una o varias seguidas', ['EntrarStock']], ['layoutGrid', 'Por expansión', 'Tocas las que tienes', ['CatalogoDeTienda']], ['package', 'Producto sellado', 'Sobres, cajas y latas', ['EntrarStock', { sellado: true }]], ['layers', 'Lotes', lotes ? `${lotes} por desglosar` : 'Muchas cartas de golpe', ['LotesDeTienda']]].map(([i, x, y, r]) => <Fila key={x} titulo={x} debajo={y} izquierda={<Icono nombre={i} color="medio" />} derecha={<Icono nombre="chevronRight" tamano={18} color="tenue" />} onPress={() => irYCerrar(...r)} />)}</View></Hoja><LaLinea linea={linea} cerrar={() => setLinea(null)} /></View>
}
// Una sola cosa por línea, la que más importa.
function Nota({ x }) {
  const n = dias(x), g = x.coste != null && x.precio != null ? x.precio - x.coste : null
  const [c, i, y] = x.unidades === 0 ? ['medio', null, 'agotada'] : !x.visible ? ['medio', 'eyeOff', 'oculta'] : g != null && g < 0 ? [ROJO, null, `pierdes ${E(-g)}`] : x.cm > 0 && x.precio != null && x.precio < x.cm * 0.95 ? [ORO, null, `mercado ${E(x.cm)}`] : n >= 90 ? [ROJO, 'clock', `${n} días`] : g != null ? ['bien', null, `ganas ${E(g)}`] : x.cm > 0 ? ['medio', null, `mercado ${E(x.cm)}`] : ['medio', null, x.ubicacion || '']
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>{i && <Icono nombre={i} tamano={13} color={c} />}{!!y && <Texto tipo="nota" color={c}>{y}</Texto>}{x.unidades > 1 && <Texto tipo="nota" color="medio">×{x.unidades}</Texto>}</View>
}

// ── Una carta de tu stock ──
export function LaLinea({ linea, cerrar }) {
  const t = usarTema(); const a = usarAcento(); const nav = useNavigation(); const { width } = useWindowDimensions(); const cambiar = usarCambiarStock()
  const [u, setU] = useState(null); const [c, setC] = useState({}); const [mas, setMas] = useState(null); const [seguro, setSeguro] = useState(false); const [ancho, setAncho] = useState(0)
  if (linea && linea !== u) { setU(linea); setC({}); setMas(null); setSeguro(false) }
  const x = u ? { ...u, ...c } : null; const fotos = usarFotosDeLinea(u?.id && !u.product_id ? u.id : null); const yo = usarYo()
  const { sets } = usarSets(u?.market === 'JP' ? 'JP' : 'WEST')
  const quitar = usarHacer(async () => { const r = await supabase.from('tienda_stock').delete().eq('id', x.id); if (r.error) throw r.error }, 'Quitada del stock')
  const poner = (y) => { setC((z) => ({ ...z, ...y })); cambiar.mutate({ id: x.id, ...y }) }
  if (!x) return null
  const cm = Number(x.cm) || 0, oferta = ofertaDe(x), g = x.precio != null && x.coste != null ? Math.round(((oferta?.precio ?? x.precio) - x.coste) * 100) / 100 : null
  const paso = x.precio >= 200 ? 10 : x.precio >= 50 ? 5 : x.precio >= 10 ? 1 : 0.5
  const donde = cm > 0 && x.precio != null ? Math.max(0, Math.min(1, (x.precio / cm - 0.5) / 1)) : null
  const subir = async (lado) => { const f = await elegirFoto([5, 7]); if (!f) return; try { const ruta = await subirFotoDeTienda(yo, x.id, lado, f); const y = { frente: fotos.data?.frente || null, dorso: fotos.data?.dorso || null, [lado]: ruta }; const r = await supabase.from('tienda_stock_fotos').upsert({ stock_id: x.id, tienda_id: yo, ...y, updated_at: new Date().toISOString() }, { onConflict: 'stock_id' }); if (r.error) throw r.error; releer(); avisar('Foto puesta') } catch (e) { avisar(mensajeDe(e, 'No se ha podido subir'), 'error') } }
  const Cuadro = ({ i, y, si, f }) => <Toque vibra="toque" accessibilityState={{ selected: Boolean(si) }} onPress={f} estilo={{ flex: 1, height: 74, borderRadius: 20, alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: si ? `${a.color}30` : t.caja }}><Icono nombre={i} tamano={22} color={si ? a.color : 'texto'} /><Texto tipo="nota" color={si ? a.color : 'texto'}>{y}</Texto></Toque>
  return <Hoja abierta={Boolean(linea)} alCerrar={cerrar} pie={<View style={{ flexDirection: 'row', gap: 10 }}><Bola icono="moreHorizontal" nombre="Más" tamano={56} onPress={() => setMas(mas === 'mas' ? null : 'mas')} /><Grande texto="Vender esta" icono="wallet" desactivado={!(x.unidades > 0)} onPress={() => { cerrar(); setTimeout(() => abrirVenta(nav, [x]), 160) }} estilo={{ flex: 1 }} /></View>}><View style={{ gap: 14 }}>
    <View style={{ flexDirection: 'row', gap: 16, paddingHorizontal: M }}><Toque disabled={!x.carta} onPress={() => nav.navigate('Foto', { src: cadenaDeEscaneo(x.carta, null, 'high')[0] })}><Dibujo x={x} ancho={118} calidad="high" /></Toque><View style={{ flex: 1, gap: 8, justifyContent: 'center' }}><Texto tipo="titulo" numberOfLines={2}>{nombreDeLinea(x)}</Texto><Texto tipo="chico" color="medio" numberOfLines={2}>{setDeLinea(x)}</Texto><Marcas x={x} />
      {!x.product_id && <View style={{ flexDirection: 'row', gap: 8 }}>{['frente', 'dorso'].map((l) => { const r = fotos.data?.[l]; return <Toque key={l} vibra="toque" accessibilityLabel={r ? `Cambiar la foto: ${l}` : `Foto de tu carta: ${l}`} onPress={() => subir(l)} estilo={{ width: 44, height: 60, borderRadius: 8, overflow: 'hidden', borderWidth: r ? 0 : 1.5, borderStyle: 'dashed', borderColor: t.tenue, alignItems: 'center', justifyContent: 'center' }}>{r ? <Image source={urlDeFotoDeTienda(r)} style={{ width: 44, height: 60 }} contentFit="cover" /> : <Icono nombre="camera" tamano={18} color="medio" />}</Toque> })}</View>}</View></View>
    <View style={{ marginHorizontal: M, borderRadius: 26, padding: 16, backgroundColor: t.caja, gap: 6 }}><Texto tipo="nota" color="medio">Tu precio{oferta ? ` · en oferta a ${E(oferta.precio)}` : ''}</Texto>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Bola icono="minus" nombre={`Bajar ${E(paso)}`} fondo={t.cajaAlta} onPress={() => poner({ precio: Math.max(0, Math.round(((x.precio || 0) - paso) * 100) / 100) })} /><CampoDePrecio grande valor={x.precio} alAcabar={(v) => v !== x.precio && poner({ precio: v })} nombre="Tu precio" /><Bola icono="plus" nombre={`Subir ${E(paso)}`} fondo={t.cajaAlta} onPress={() => poner({ precio: Math.round(((x.precio || 0) + paso) * 100) / 100 })} /></View>
      {donde != null && <><View onLayout={(e) => setAncho(e.nativeEvent.layout.width)} style={{ height: 34, justifyContent: 'center' }}><LinearGradient colors={['#34d399', '#e4b44a', '#f87171']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ height: 8, borderRadius: 4, opacity: 0.85 }} /><View style={{ position: 'absolute', left: ancho / 2 - 1, width: 2, height: 18, backgroundColor: t.medio }} /><View style={{ position: 'absolute', left: donde * Math.max(0, ancho - 26), width: 26, height: 26, borderRadius: 13, backgroundColor: '#fff', borderWidth: 5, borderColor: a.color }} /></View><Texto tipo="nota" color="medio" centro>En Cardmarket, {E(cm)}</Texto></>}
      {cm > 0 && <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>{[[0.95, '−5 %'], [1, 'Como el mercado'], [1.1, '+10 %']].map(([k, y]) => <Toque key={k} vibra="toque" onPress={() => poner({ precio: Math.round(cm * k * 100) / 100 })} estilo={{ flex: k === 1 ? 1.7 : 1, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: t.cajaAlta }}><Texto tipo="chico" estilo={{ fontFamily: 'Inter_600SemiBold' }} numberOfLines={1}>{y}</Texto></Toque>)}</View>}</View>
    <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: M }}>
      <View style={{ flex: 1, borderRadius: 22, padding: 12, backgroundColor: t.caja, gap: 6 }}><Texto tipo="nota" color="medio">Unidades</Texto><View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Bola icono="minus" nombre="Una menos" tamano={38} fondo={t.cajaAlta} onPress={() => x.unidades > 0 && poner({ unidades: x.unidades - 1 })} /><Texto tipo="titulo">{x.unidades}</Texto><Bola icono="plus" nombre="Una más" tamano={38} fondo={t.cajaAlta} onPress={() => poner({ unidades: x.unidades + 1 })} /></View></View>
      <View style={{ flex: 1, borderRadius: 22, padding: 12, backgroundColor: g == null ? t.caja : g < 0 ? 'rgba(248,113,113,.16)' : 'rgba(52,211,153,.14)', gap: 6 }}><Texto tipo="nota" color="medio">{g == null ? 'Te costó' : g < 0 ? 'Si la vendes pierdes' : 'Si la vendes ganas'}</Texto>{g == null ? <CampoDePrecio valor={x.coste} pista="¿?" alAcabar={(v) => v != null && poner({ coste: v })} nombre="Lo que te costó" estilo={{ justifyContent: 'flex-start' }} /> : <Toque onPress={() => setMas(mas === 'coste' ? null : 'coste')}><Texto tipo="grande" color={g < 0 ? 'mal' : 'bien'}>{E(Math.abs(g))}</Texto></Toque>}</View></View>
    {mas === 'coste' && <View style={{ marginHorizontal: M, borderRadius: 22, padding: 14, backgroundColor: t.caja, flexDirection: 'row', alignItems: 'center' }}><Texto color="medio" estilo={{ flex: 1 }}>Te costó</Texto><CampoDePrecio valor={x.coste} alAcabar={(v) => poner({ coste: v })} nombre="Lo que te costó" /></View>}
    <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: M }}><Cuadro i={x.visible ? 'eye' : 'eyeOff'} y={x.visible ? 'A la vista' : 'Oculta'} si={x.visible} f={() => poner({ visible: !x.visible })} /><Cuadro i="star" y="Destacada" si={x.destacada} f={() => poner({ destacada: !x.destacada })} /><Cuadro i="tag" y="En oferta" si={oferta} f={() => (oferta ? poner({ oferta_precio: null, oferta_hasta: null }) : setMas(mas === 'oferta' ? null : 'oferta'))} /><Cuadro i="calendar" y="Reservar" f={() => { cerrar(); setTimeout(() => nav.navigate('Reservar', { linea: x }), 160) }} /></View>
    {mas === 'oferta' && x.precio > 0 && <View style={{ marginHorizontal: M, borderRadius: 22, padding: 14, backgroundColor: t.caja, gap: 10 }}><Texto tipo="chico" color="medio">Una semana, con el precio de antes tachado</Texto><View style={{ flexDirection: 'row', gap: 8 }}>{[10, 15, 20, 30].map((k) => <Toque key={k} vibra="toque" onPress={() => { poner({ oferta_precio: precioRebajado(x.precio, k), oferta_hasta: new Date(Date.now() + 7 * 864e5).toISOString() }); setMas(null) }} estilo={{ flex: 1, height: 54, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: t.cajaAlta }}><Texto tipo="fuerte">−{k} %</Texto><Texto tipo="nota" color="medio">{E(precioRebajado(x.precio, k))}</Texto></Toque>)}</View></View>}
    {mas === 'mas' && <View style={{ marginHorizontal: M, borderRadius: 22, backgroundColor: t.caja, padding: 14, gap: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Icono nombre="mapPin" tamano={20} color="medio" /><View style={{ flex: 1 }}><CampoDeSitio valor={x.ubicacion} alAcabar={(v) => v !== (x.ubicacion || '') && poner({ ubicacion: v || null })} /></View></View>
      {!x.product_id && !x.gradeo && <View style={{ gap: 8 }}><Texto tipo="chico" color="medio">Estado</Texto><Deslizable contentContainerStyle={{ gap: 7 }}>{ESTADOS.map((e) => <Ficha key={e.id} texto={e.id} puesta={x.estado === e.id} onPress={() => poner({ estado: e.id })} />)}</Deslizable></View>}
      <Texto tipo="chico" color="medio">Entró {dia(x.entro_el).toLowerCase()}{x.variante && x.variante !== 'normal' ? ` · ${nombreDeVariante(x.variante)}` : ''} · {skuDe(x, sets.find((s) => s.id === x.set_id)?.tcg_online_code || '')}</Texto>
      <View style={{ flexDirection: 'row', gap: 10 }}><Boton suave icono="share" texto="Compartir" onPress={() => compartirTexto(`${nombreDeLinea(x)} · ${setDeLinea(x)}\n${E(oferta?.precio ?? x.precio)}`)} estilo={{ flex: 1, backgroundColor: t.cajaAlta }} /><Boton suave icono="trash" texto={seguro ? 'Sí, quitarla' : 'Quitar'} color={seguro ? '#b42828' : t.cajaAlta} tinta={seguro ? '#fff' : t.texto} onPress={() => { if (!seguro) { vibrar('mal'); return setSeguro(true) } cerrar(); quitar.mutate() }} estilo={{ flex: 1 }} /></View></View>}
  </View></Hoja>
}
function CampoDeSitio({ valor, alAcabar }) { const t = usarTema(); const [v, setV] = useState(valor || ''); return <TextInput value={v} onChangeText={setV} onBlur={() => alAcabar(v.trim())} maxLength={60} placeholder="Vitrina 1, Carpeta A…" placeholderTextColor={t.medio} accessibilityLabel="Dónde está" style={{ height: 44, borderRadius: 14, paddingHorizontal: 14, backgroundColor: t.cajaAlta, color: t.texto, fontFamily: LETRA.normal, fontSize: 16 }} /> }

// ── Por poner a la venta: de una en una, como un mazo ──
export function PorPoner() {
  const p = usarParte('porponer'); const t = usarTema(); const nav = useNavigation(); const { width, height } = useWindowDimensions(); const q = usarPorPoner(); const [luego, setLuego] = useState([]); const [precios, setPrecios] = useState({})
  const poner = usarHacer(async ({ ids, precio }) => { const r = await supabase.rpc('tienda_poner_a_la_venta', { p_ids: ids, p_precio: precio }); if (r.error) throw r.error; return r.data }, (r) => (r?.puestas > 1 ? `${r.puestas} a la venta` : 'A la venta'))
  if (q.isError && !q.data) return <Fallo reintentar={q.refetch} />
  if (!q.data) return <Siluetas n={3} alto={200} />
  const T = [...q.data.filter((x) => !luego.includes(x.id)), ...q.data.filter((x) => luego.includes(x.id))]; const x = T[0]
  if (!x) return <Vacio icono="tag" titulo="Todo está a la venta" texto="Lo que compres en el Mostrador espera aquí hasta que le pongas precio." boton="Comprar cartas" onPress={() => nav.navigate('Mostrador', { modo: 'comprar' })} />
  const precio = precios[x.id] ?? x.precio ?? x.valorado, paso = precio >= 200 ? 10 : precio >= 50 ? 5 : precio >= 10 ? 1 : 0.5, g = precio != null && x.coste != null ? precio - x.coste : null; const w = Math.min(210, (height - 520) * 0.7, width * 0.55)
  const mover = (k) => setPrecios({ ...precios, [x.id]: Math.max(0, Math.round(((precio || 0) + k) * 100) / 100) })
  return <ScrollView {...p} contentContainerStyle={{ paddingBottom: p.abajo, alignItems: 'center' }} refreshControl={<Tirar onRefresh={releer} />}>
    <Texto tipo="chico" color="medio">{T.length === 1 ? 'Queda una' : `Quedan ${T.length}`}</Texto>
    <View style={{ height: w / 0.716 + 26, width: w + 40, marginTop: 14, alignItems: 'center' }}>{T.slice(1, 3).reverse().map((y, i, L) => <View key={y.id} style={{ position: 'absolute', top: 12, opacity: 0.5, transform: [{ rotate: `${(L.length - i) * 4}deg` }] }}><Dibujo x={y} ancho={w * 0.95} /></View>)}<View key={x.id} style={{ boxShadow: '0 16px 32px rgba(0,0,0,.45)', borderRadius: 10 }}><Dibujo x={x} ancho={w} calidad="high" /></View></View>
    <Texto tipo="titulo" centro numberOfLines={1} estilo={{ marginTop: 6, paddingHorizontal: M }}>{nombreDeLinea(x)}</Texto><View style={{ marginTop: 6 }}><Marcas x={x} /></View>
    <Texto tipo="chico" color="medio" centro estilo={{ marginTop: 6 }}>{[x.coste != null && `Pagaste ${E(x.coste)}`, x.valorado > 0 && `vale ${E(x.valorado)}`].filter(Boolean).join(' · ')}</Texto>
    <View style={{ alignSelf: 'stretch', marginHorizontal: M, marginTop: 14, borderRadius: 26, padding: 12, backgroundColor: t.caja, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Bola icono="minus" nombre="Bajar" fondo={t.cajaAlta} onPress={() => mover(-paso)} /><View style={{ alignItems: 'center' }}><CampoDePrecio key={x.id} grande valor={precio} alCambiar={(v) => setPrecios({ ...precios, [x.id]: v })} nombre="Precio de venta" />{g != null && <Texto tipo="chico" color={g < 0 ? 'mal' : 'bien'}>{g < 0 ? 'pierdes' : 'ganas'} {E(Math.abs(g))}</Texto>}</View><Bola icono="plus" nombre="Subir" fondo={t.cajaAlta} onPress={() => mover(paso)} /></View>
    <View style={{ alignSelf: 'stretch', flexDirection: 'row', gap: 10, paddingHorizontal: M, marginTop: 12 }}><Grande suave texto="Luego" vibra="toque" onPress={() => setLuego([...luego.filter((y) => y !== x.id), x.id])} estilo={{ flex: 1 }} /><Grande texto="A la venta" icono="check" desactivado={precio == null || poner.isPending} onPress={() => poner.mutate({ ids: [x.id], precio })} estilo={{ flex: 1.6 }} /></View>
    {T.filter((y) => y.precio != null || y.valorado != null).length > 1 && <Toque vibra="toque" onPress={() => poner.mutate({ ids: T.map((y) => y.id), precio: null })} estilo={{ height: 48, justifyContent: 'center', marginTop: 8 }}><Texto tipo="fuerte" color="medio">Poner todas por lo que valen</Texto></Toque>}
  </ScrollView>
}

export function Lotes() {
  const p = usarParte('lotes'); const t = usarTema(); const nav = useNavigation(); const q = usarLotes()
  if (q.isError && !q.data) return <Fallo reintentar={q.refetch} />
  const L = q.data || [], A = L.filter((x) => x.estado === 'por_desglosar'), B = L.filter((x) => x.estado !== 'por_desglosar')
  const Uno = ({ x }) => { const hecho = x.estado !== 'por_desglosar'; return <Toque hunde={0.985} vibra="toque" disabled={hecho} onPress={() => nav.navigate('EntrarStock', { lote: x })} estilo={{ flexDirection: 'row', gap: 14, alignItems: 'center', marginHorizontal: M, marginBottom: 12, padding: 12, borderRadius: 24, backgroundColor: t.caja, opacity: hecho ? 0.7 : 1 }}>{x.foto ? <Image source={urlDeFotoDeTienda(x.foto)} style={{ width: 84, height: 84, borderRadius: 16 }} contentFit="cover" cachePolicy="memory-disk" /> : <View style={{ width: 84, height: 84, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: t.cajaAlta }}><Icono nombre="layers" tamano={32} color="medio" /></View>}<View style={{ flex: 1, gap: 4 }}><Texto tipo="titulo">{E(x.coste)}</Texto><Texto tipo="chico" color="medio" numberOfLines={1}>{[x.cartas && `${x.cartas} cartas`, x.cliente && `de ${x.cliente}`, dia(x.creado_el).toLowerCase()].filter(Boolean).join(' · ')}</Texto><Texto tipo="chico" color={hecho ? 'bien' : ORO} estilo={{ fontFamily: 'Inter_600SemiBold' }}>{hecho ? `Desglosado: ${x.desglosadas || ''} cartas` : 'Toca para desglosarlo'}</Texto></View>{!hecho && <Icono nombre="chevronRight" tamano={18} color="tenue" />}</Toque> }
  return <ScrollView {...p} contentContainerStyle={{ paddingBottom: p.abajo, paddingTop: 6 }} refreshControl={<Tirar onRefresh={releer} />}>{q.isPending ? <Siluetas n={3} alto={108} /> : !L.length ? <Vacio icono="layers" titulo="Sin lotes" texto="Si te traen muchas cartas de golpe, apúntalas como un lote y las sacas luego con calma." boton="Comprar un lote" onPress={() => nav.navigate('Mostrador', { modo: 'comprar', lote: true })} /> : <>{A.map((x) => <Uno key={x.id} x={x} />)}{B.length > 0 && <Texto tipo="titulo" estilo={{ margin: M }}>Ya desglosados</Texto>}{B.map((x) => <Uno key={x.id} x={x} />)}</>}</ScrollView>
}

// ── El catálogo: qué tienes de cada expansión, y meter desde ella ──
export function Catalogo() {
  const p = usarParte('catalogo'); const t = usarTema(); const nav = useNavigation(); const { width } = useWindowDimensions(); const [m, setM] = useState('WEST'); const { sets, isPending } = usarSets(m); const q = usarStock({}, 'recientes'); const F = q.data?.pages[0]?.facetas?.sets || {}
  const L = sets.filter((s) => s.release_date).sort((a, b) => (F[b.id] ? 1 : 0) - (F[a.id] ? 1 : 0) || String(b.release_date).localeCompare(String(a.release_date)))
  return <FlashList {...p} data={L} keyExtractor={(x) => x.id} contentContainerStyle={{ paddingBottom: p.abajo }} ListHeaderComponent={<View style={{ paddingBottom: 6 }}><FilaDeFiltros>{[['WEST', 'Occidental'], ['JP', 'Japonés']].map(([k, x]) => <Ficha key={k} texto={x} puesta={m === k} onPress={() => setM(k)} />)}<Ficha texto="Sellado" icono="package" onPress={() => { nav.navigate('EntrarStock', { sellado: true }) }} /></FilaDeFiltros></View>} ListEmptyComponent={isPending ? <Siluetas n={8} /> : null}
    renderItem={({ item: s }) => <Toque hunde={0.985} onPress={() => nav.navigate('ExpansionDeTienda', { set: s })} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 72, marginHorizontal: M, borderBottomWidth: 1, borderColor: t.raya }}><View style={{ width: 92, height: 42, justifyContent: 'center' }}><Image source={logosDe(s)[0]} style={{ width: 92, height: 40 }} contentFit="contain" cachePolicy="memory-disk" /></View><View style={{ flex: 1 }}><Texto tipo="fuerte" numberOfLines={1}>{nombreDeSet(s)}</Texto><Texto tipo="chico" color="medio">{String(s.release_date).slice(0, 4)}</Texto></View>{F[s.id] > 0 && <Texto tipo="fuerte" color="bien">{F[s.id]}</Texto>}<Icono nombre="chevronRight" tamano={18} color="tenue" /></Toque>} />
}
// Una expansión entera: las que tienes, a color; tocar una la mete (o abre la tuya).
export function ExpansionDeTienda({ route, navigation }) {
  const { set } = route.params; const t = usarTema(); const { width } = useWindowDimensions(); const w = anchoDe(width, 4, 8, 12); const c = usarCartasDeSet(set.id, set.market || 'WEST'); const q = usarStock({ sets: [set.id] }, 'nombre'); const [linea, setLinea] = useState(null); const [P, setP] = useState([]); const s = useSafeAreaInsets()
  useLayoutEffect(() => navigation.setOptions({ title: nombreDeSet(set) }), [])
  // Todas las tuyas de esta expansión, no solo la primera página: con más de 60 líneas, algunas salían como si no las tuvieras.
  useEffect(() => { if (q.hasNextPage && !q.isFetchingNextPage) q.fetchNextPage() }, [q.data])
  const mias = (q.data?.pages || []).flatMap((x) => x.filas); const de = (id) => mias.filter((x) => x.card_id === id)
  return <Seccion value="Tienda"><View style={{ flex: 1 }}><FlashList data={c.data || []} extraData={[mias, P]} numColumns={4} keyExtractor={(x) => x.id} contentContainerStyle={{ paddingLeft: 12, paddingRight: 4, paddingBottom: s.bottom + 100, paddingTop: 8 }} ListEmptyComponent={<Siluetas n={5} alto={90} />} renderItem={({ item: x }) => { const M1 = de(x.id), n = M1.reduce((a, y) => a + y.unidades, 0), si = P.includes(x.id); return <Toque vibra="toque" accessibilityLabel={`${x.name}${n ? `, ${n} en stock` : ''}`} onPress={() => (n && !P.length ? setLinea(M1[0]) : setP(si ? P.filter((y) => y !== x.id) : [...P, x.id]))} onLongPress={() => setP(si ? P.filter((y) => y !== x.id) : [...P, x.id])} estilo={{ width: w, marginRight: 8, marginBottom: 12, gap: 4 }}><View><Dibujo x={{ carta: x }} ancho={w} />{!n && !si && <View style={{ position: 'absolute', inset: 0, borderRadius: 4, backgroundColor: t.fondo, opacity: 0.55 }} />}{si && <View style={{ position: 'absolute', inset: 0, borderRadius: 5, borderWidth: 3, borderColor: '#3cc8c0', alignItems: 'center', justifyContent: 'center' }}><View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: '#3cc8c0', alignItems: 'center', justifyContent: 'center' }}><Icono nombre="check" tamano={18} color="#04201e" /></View></View>}{n > 0 && <View style={{ position: 'absolute', right: 3, bottom: 3, minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 5, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(8,16,24,.88)' }}><Texto tipo="nota" color="#fff">{n}</Texto></View>}</View><Texto tipo="nota" color="medio" centro>{x.local_id}</Texto></Toque> }} />
    {P.length > 0 && <View style={{ position: 'absolute', left: M, right: M, bottom: s.bottom + 14 }}><Grande icono="plus" texto={P.length === 1 ? 'Meter esta' : `Meter las ${P.length}`} onPress={() => { const L = (c.data || []).filter((x) => P.includes(x.id)); setP([]); navigation.navigate('EntrarStock', { cartas: L }) }} /></View>}<LaLinea linea={linea} cerrar={() => setLinea(null)} /></View></Seccion>
}
