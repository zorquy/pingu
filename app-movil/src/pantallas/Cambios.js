// Cambios: el mercado, lo que quieres, lo que das y los cruces, con sus filtros y lo que está en curso.
import { memo, useEffect, useMemo, useState } from 'react'
import { View, useWindowDimensions } from 'react-native'
import { FlashList } from '../piezas/Lista'
import { useNavigation, useRoute } from '@react-navigation/native'
import { useQuery } from '@tanstack/react-query'
import { usarParte } from '../navegacion'
import { M, usarAcento, usarTema } from '../base/tema'
import { usarYo } from '../base/sesion'
import { supabase } from '../base/supabase'
import { lanzar } from '../base/datos'
import { Tirar } from '../piezas/Tirar'
import { Texto } from '../piezas/Texto'
import { Toque } from '../piezas/Toque'
import { Icono } from '../piezas/Icono'
import { Carta } from '../piezas/Carta'
import { Bandera } from '../piezas/Bandera'
import { Chapa } from '../piezas/dinero'
import { PestanasArriba } from '../piezas/PestanasArriba'
import { Desplegable, FilaDeFiltros } from '../piezas/Desplegable'
import { Avatar, Boton, Fallo, Siluetas, Vacio, nombreDe } from '../piezas/base'
import { Caras, anchoDe, num, Entrada } from '../piezas/bloques'
import { usarDeseos, usarLineas, valorDeCopia } from '../datos/coleccion'
import { cartasPorClaves, claveDeLineaEnMercado, preciosGuardados } from '../../../js/mi-coleccion/datos.js'
import { mercado, quienBusca, quienTiene } from '../../../js/mi-coleccion/cambios.js'
import { cruzarPorPersona, tipoDeCruce } from '../../../js/mi-coleccion/tablon.js'
import { estaViva, estadoDe, pasosDe } from '../../../js/cambio-propuesta-puro.js'
import { euros, idiomaDe } from '../../../js/cardmarket.js'
import { nombreDeCarta } from '../../../js/catalogo-series.js'
import { usarTratos } from '../datos/tratos'
import { Vecinas, usarAbrir } from '../piezas/abrir'
import { BarraDeElegir, BotonDeElegir, Elegir, Marca, TiraDeElegir, usarActiva } from '../piezas/Elegir'
import { usarEleccion, usarMarca } from '../piezas/eleccion'
import { CampoDeBuscar } from '../piezas/CampoDeBuscar'
import { SinCuenta } from './Coleccion'
import { EnTiendas } from '../piezas/Encontrar'
import { usarListas } from '../piezas/ComoLaQuiero'
import { usarRecordado } from '../base/recordado'

const VISTAS = [{ id: 'mercado', texto: 'Mercado', icono: 'store' }, { id: 'quiero', texto: 'Quiero', icono: 'heart' }, { id: 'doy', texto: 'Doy', icono: 'gift' }, { id: 'cruces', texto: 'Cruces', icono: 'arrowLeftRight' }]
const IDIOMAS = [{ id: '', texto: 'Cualquier idioma', corto: 'Idioma', icono: 'globe' }, ...['es', 'en', 'fr', 'de', 'it', 'pt', 'ja'].map((i) => ({ id: i, texto: idiomaDe(i).nombre, bandera: i }))]
export default function Cambios() {
  // Un enlace puede pedir su pestaña, y el cruce con alguien (`enlaces.js`).
  const pide = useRoute().params?.parte, dentro = pide?.id === 'cambios' ? pide.dentro : null
  const [ver, setVer] = useState(dentro || 'mercado')
  useEffect(() => { if (dentro) setVer(dentro) }, [pide])
  const deseos = usarDeseos(); const { data: lineas } = usarLineas(); const tratos = usarTratos()
  const doy = useMemo(() => (lineas || []).filter((l) => l.cambio > 0), [lineas])
  const vivos = (tratos.data || []).filter(estaViva)
  // Elegir varias (1722), en Quiero y en Doy: mientras dura, su cabecera ocupa el sitio de las pestañas.
  const E = usarEleccion(), activa = usarActiva(E); useEffect(() => E.salir(), [ver])
  const V = { mercado: Mercado, quiero: Quiero, doy: Doy, cruces: Cruces }[ver]
  return <View style={{ flex: 1 }}>{activa ? <TiraDeElegir E={E} /> : <PestanasArriba opciones={VISTAS.map((o) => ({ ...o, n: o.id === 'quiero' ? deseos.data?.length : o.id === 'doy' ? doy.length : o.id === 'cruces' ? vivos.length : 0 }))} elegida={ver} alElegir={setVer} />}<V E={E} deseos={deseos.data} doy={doy} vivos={vivos} pide={dentro === 'cruces' ? pide : null} /><BarraDeElegir E={E} abajo={12} /></View>
}
const Casilla = memo(function Casilla({ x, ancho }) {
  const nav = useNavigation(); const abrir = usarAbrir(nav, x.carta, x.clave), m = usarMarca(x.clave), eligiendo = typeof m === 'boolean'
  return <Toque ref={abrir.ref} onPress={abrir.tocar} onLongPress={abrir.mantener} delayLongPress={300} {...(eligiendo && { accessibilityRole: 'checkbox', accessibilityState: { checked: m } })} accessibilityLabel={nombreDeCarta(x.carta)} estilo={{ width: ancho, gap: 5, marginRight: 10, marginBottom: 18 }}>
    <Carta carta={x.carta} ancho={ancho} /><Marca k={x.clave} ancho={ancho} />
    {x.gente?.length > 0 && <View style={{ position: 'absolute', left: 5, top: 5, flexDirection: 'row', alignItems: 'center', paddingLeft: 3, paddingRight: 8, height: 28, borderRadius: 14, backgroundColor: 'rgba(8,16,24,.86)' }}><Caras gente={x.gente} tamano={22} max={2} total={0} /><Texto tipo="nota" color="#fff" estilo={{ marginLeft: 5, fontFamily: 'Inter_700Bold' }}>{x.personas}</Texto></View>}
    {x.busco && !eligiendo && <View style={{ position: 'absolute', right: 5, top: 5, width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#e5484d' }}><Icono nombre="heart" tamano={15} color="#fff" /></View>}
    {x.n > 1 && !eligiendo && <View style={{ position: 'absolute', right: 5, top: 5, minWidth: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#0b8a60' }}><Texto tipo="nota" color="#fff" estilo={{ fontFamily: 'Inter_700Bold' }}>×{x.n}</Texto></View>}
    <Texto tipo="chico" numberOfLines={1} estilo={{ fontFamily: 'Inter_600SemiBold' }}>{nombreDeCarta(x.carta)}</Texto>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Texto tipo="chico" color="medio" estilo={{ flex: 1 }} numberOfLines={1}>{x.precio > 0 ? euros(x.precio) : ''}</Texto>{(x.idiomas || []).slice(0, 2).map((i) => <Bandera key={i} idioma={i} ancho={20} />)}</View>
  </Toque>
})
const pedirCartas = async (F) => { const [C, P] = await Promise.all([cartasPorClaves(F), preciosGuardados([...new Set(F.map((x) => x.card_id))])]); return { C, P } }
const vale = (P, c, idioma) => valorDeCopia({ card_id: c.id, market: c.market, idioma: idioma || (c.market === 'JP' ? 'ja' : 'es'), variante: 'normal', cantidad: 1 }, P) || 0
const NADA = []
function Rejilla({ filas, arriba, vacio, cargando, refrescar, E, elegir = NADA }) {
  const p = usarParte('cambios'); const { width } = useWindowDimensions(); const w = anchoDe(width, 3)
  const lista = <FlashList {...p} data={filas} numColumns={3} keyExtractor={(x) => x.clave} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingLeft: M, paddingRight: M - 10, paddingBottom: p.abajo }} refreshControl={refrescar && <Tirar onRefresh={refrescar} />} ListHeaderComponent={<View style={{ marginLeft: -M, marginRight: -(M - 10) }}>{arriba}</View>} ListEmptyComponent={cargando ? <Siluetas n={4} alto={130} /> : vacio} renderItem={({ item: x }) => <Casilla x={x} ancho={w} />} />
  return <Vecinas L={filas.map((x) => x.carta)}>{E ? <Elegir E={E} items={elegir} lista={p.ref}>{lista}</Elegir> : lista}</Vecinas>
}
const CATALOGO = [{ id: 'WEST', texto: 'Occidental', bandera: 'occ' }, { id: 'JP', texto: 'Japonés', bandera: 'ja' }]
const ORDEN = [{ id: 'nuevo', texto: 'Más recientes', icono: 'clock' }, { id: 'gente', texto: 'Más gente la da', icono: 'users' }, { id: 'caro', texto: 'Más caras', icono: 'trendingUp' }]
const QUIEN = [{ id: 'todos', texto: 'De todos', icono: 'users' }, { id: 'gente', texto: 'De la gente', icono: 'user' }, { id: 'tiendas', texto: 'De las tiendas', icono: 'store' }, { id: 'quiero', texto: 'Las que quiero', icono: 'heart' }]
function Mercado({ deseos }) {
  const [cat, setCat] = useState('WEST'); const [idioma, setIdioma] = useState(''); const [orden, setOrden] = usarRecordado('orden-mercado', 'nuevo', ORDEN.map((x) => x.id)); const [quien, setQuien] = useState('todos'); const [b, setB] = useState('')
  const q = useQuery({ queryKey: ['mercado', cat, idioma, orden, quien, b.trim()], placeholderData: (x) => x, queryFn: async () => { const F = await mercado({ market: cat, idioma: idioma || null, orden, texto: b.trim(), quien: quien === 'quiero' ? 'todos' : quien, soloMias: quien === 'quiero', limite: 60 }); return { F, ...(await pedirCartas(F)) } } })
  const quiero = useMemo(() => new Set((deseos || []).map((d) => d.card_id)), [deseos])
  const filas = (q.data?.F || []).map((f) => { const carta = q.data.C.get(`${f.card_id}|${f.market || 'WEST'}`); return carta && { clave: `${f.card_id}|${f.market}`, carta, gente: f.gente, personas: f.personas + (f.tiendas || 0), idiomas: f.idiomas, busco: quiero.has(f.card_id), precio: vale(q.data.P, carta, f.idiomas?.[0]) } }).filter(Boolean)
  if (q.isError && !q.data) return <Fallo reintentar={q.refetch} />
  return <Rejilla filas={filas} cargando={q.isPending} refrescar={q.refetch} vacio={<Vacio icono="store" titulo="Nadie la da ahora" texto="Prueba con menos filtros." />}
    arriba={<View style={{ paddingTop: 10 }}><CampoDeBuscar valor={b} alCambiar={setB} pista="Busca en el mercado" /><FilaDeFiltros><Desplegable titulo="Catálogo" neutra opciones={CATALOGO} elegida={cat} alElegir={setCat} /><Desplegable titulo="Ordenar" opciones={ORDEN} elegida={orden} alElegir={setOrden} /><Desplegable titulo="Idioma" opciones={IDIOMAS} elegida={idioma} alElegir={setIdioma} /><Desplegable titulo="De quién" opciones={QUIEN} elegida={quien} alElegir={setQuien} /></FilaDeFiltros></View>} />
}
const ORDEN_MIO = [{ id: 'nuevo', texto: 'Últimas', icono: 'clock' }, { id: 'caras', texto: 'Más caras', icono: 'trendingUp' }, { id: 'baratas', texto: 'Más baratas', icono: 'coins' }, { id: 'az', texto: 'De la A a la Z', icono: 'listOrdered' }]
function Mias({ L, vacio, extra, filtro, antes, E, que }) {
  const [orden, setOrden] = usarRecordado('orden-deseos', 'nuevo', ORDEN_MIO.map((x) => x.id)); const [cat, setCat] = useState(''); const [cual, setCual] = useState('')
  const q = useQuery({ queryKey: ['mias', L.map((x) => `${x.card_id}${x.idioma}`).join()], enabled: L.length > 0, queryFn: () => pedirCartas(L) })
  let filas = L.map((l) => { const carta = q.data?.C.get(claveDeLineaEnMercado(l)); return carta && { clave: String(l.id), l, carta, n: l.cambio || 0, idiomas: l.idioma ? [l.idioma] : [], precio: vale(q.data.P, carta, l.idioma), ...extra?.(l) } }).filter(Boolean)
  const suma = filas.reduce((a, x) => a + x.precio * (x.n || 1), 0)
  if (cat) filas = filas.filter((x) => (x.carta.market || 'WEST') === cat)
  if (cual) filas = filas.filter((x) => filtro.vale(x, cual))
  if (orden !== 'nuevo') filas = [...filas].sort((a, b) => orden === 'caras' ? b.precio - a.precio : orden === 'baratas' ? a.precio - b.precio : nombreDeCarta(a.carta).localeCompare(nombreDeCarta(b.carta), 'es'))
  const firma = filas.map((x) => x.clave).join(), elegir = useMemo(() => filas.map((x) => ({ k: x.clave, carta: x.carta, [que]: x.l })), [firma, L])
  return <Rejilla filas={filas} E={E} elegir={elegir} cargando={L.length > 0 && q.isPending} vacio={vacio}
    arriba={<>{antes}<View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, paddingHorizontal: M, paddingTop: 14 }}><Texto tipo="titulo">{num(L.length)} {L.length === 1 ? 'carta' : 'cartas'}</Texto><Texto color="medio">{suma > 0 ? euros(suma) : ''}</Texto></View><FilaDeFiltros>{filas.length > 0 && <BotonDeElegir E={E} tamano={40} />}<Desplegable titulo={filtro.titulo} opciones={filtro.opciones} elegida={cual} alElegir={setCual} /><Desplegable titulo="Ordenar" opciones={ORDEN_MIO} elegida={orden} alElegir={setOrden} /><Desplegable titulo="Catálogo" opciones={[{ id: '', texto: 'Los dos', icono: 'globe' }, ...CATALOGO]} elegida={cat} alElegir={setCat} /></FilaDeFiltros></>} />
}
function Quiero({ deseos, E }) {
  const yo = usarYo(); const q = useQuery({ queryKey: ['quien-tiene', yo], enabled: Boolean(yo), queryFn: () => quienTiene() })
  const da = useMemo(() => { const m = new Map(); for (const f of q.data || []) { if (!m.has(f.card_id)) m.set(f.card_id, []); m.get(f.card_id).push(f) } return m }, [q.data])
  const listas = usarListas().data || []
  if (!yo) return <SinCuenta icono="heart" titulo="Lo que buscas" texto="Entra y apunta las cartas que quieres: te diremos quién las da." />
  return <Mias E={E} que="deseo" L={deseos || []} antes={<EnTiendas />} extra={(l) => { const g = da.get(l.card_id); return g ? { gente: g, personas: g.length } : null }} filtro={{ titulo: 'Cuáles', opciones: [{ id: '', texto: 'Todas', icono: 'layoutGrid' }, { id: 'da', texto: 'Alguien la da', icono: 'users' }, ...listas.map((l) => ({ id: l.id, texto: l.nombre, icono: 'folder' }))], vale: (x, cual) => (cual === 'da' ? Boolean(x.gente) : listas.find((l) => l.id === cual)?.dentro.includes(`${x.carta.id}|${x.carta.market || 'WEST'}`)) }} vacio={<Vacio icono="heart" titulo="Aún no buscas ninguna" texto="En una carta, toca «Quiero» y saldrá aquí." />} />
}
function Doy({ doy, E }) {
  const yo = usarYo(); const q = useQuery({ queryKey: ['quien-busca', yo], enabled: Boolean(yo), queryFn: () => quienBusca() })
  const busca = useMemo(() => { const m = new Map(); for (const f of q.data || []) { if (!m.has(f.card_id)) m.set(f.card_id, []); m.get(f.card_id).push(f) } return m }, [q.data])
  if (!yo) return <SinCuenta icono="gift" titulo="Lo que das" texto="Entra y marca las cartas que te sobran." />
  return <Mias E={E} que="linea" L={doy} extra={(l) => { const g = busca.get(l.card_id); return g ? { gente: g, personas: g.length } : null }} filtro={{ titulo: 'Cuáles', opciones: [{ id: '', texto: 'Todas', icono: 'layoutGrid' }, { id: 'busca', texto: 'Alguien la busca', icono: 'heart' }], vale: (x) => Boolean(x.gente) }} vacio={<Vacio icono="gift" titulo="Aún no das ninguna" texto="En una carta tuya, toca «Doy» y la verán los demás." />} />
}
// ── Cruces: con quién, y lo que ya está en marcha ──
const DE_TIPO = { cambio: ['Cambio', '#9d7bf5', 'arrowLeftRight'], compra: ['Te vende', '#34b67f', 'arrowDown'], venta: ['Te compra', '#e4b44a', 'coins'] }
function Bandeja({ titulo, L, color, ancho }) {
  const t = usarTema(); const c = Math.floor((ancho - 24) / 2.5)
  return <View style={{ width: ancho, padding: 10, borderRadius: 18, gap: 8, backgroundColor: t.cajaAlta }}><Texto tipo="nota" color={color} estilo={{ fontFamily: 'Inter_700Bold' }}>{titulo}</Texto><View style={{ height: c / 0.716, flexDirection: 'row' }}>{L.length ? L.slice(0, 3).map((x, i) => <View key={i} style={{ position: 'absolute', left: i * ((ancho - 20 - c) / Math.max(1, Math.min(3, L.length) - 1 || 1)) }}><Carta carta={x.carta} ancho={c} estilo={{ boxShadow: '0 4px 10px rgba(0,0,0,.35)' }} />{!(x.pedida && !x.linea) && <View style={{ position: 'absolute', left: 3, bottom: 3 }}><Chapa estado={x.estado} gradeo={x.gradeo} /></View>}</View>) : <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><Icono nombre="banknote" tamano={34} color="tenue" /></View>}</View><Texto tipo="chico" color="medio">{L.length ? `${L.length} ${L.length === 1 ? 'carta' : 'cartas'} · ${euros(L.reduce((a, x) => a + x.precio, 0))}` : 'Dinero'}</Texto></View>
}
function Cruces({ vivos, pide }) {
  const de = pide?.de
  const p = usarParte('cambios'); const nav = useNavigation(); const t = usarTema(); const a = usarAcento(); const yo = usarYo(); const { width } = useWindowDimensions()
  const [ver, setVer] = useState(vivos.length && !de ? 'curso' : 'todos')
  useEffect(() => { if (de) setVer('todos') }, [pide])
  const q = useQuery({ queryKey: ['cruces', yo], enabled: Boolean(yo), queryFn: async () => { const P = cruzarPorPersona(...(await Promise.all([quienTiene(), quienBusca()]))); const F = P.flatMap((x) => [...x.teDa, ...x.leDas]).map((f) => ({ card_id: f.card_id, market: f.market || 'WEST' })); if (!F.length) return []; const { C, P: precios } = await pedirCartas(F); const con = (L) => L.map((f) => { const carta = C.get(`${f.card_id}|${f.market || 'WEST'}`); return carta && { ...f, carta, precio: vale(precios, carta, f.idioma) } }).filter(Boolean); return P.map((x) => ({ ...x, tipo: tipoDeCruce(x), teDa: con(x.teDa), leDas: con(x.leDas) })) } })
  if (!yo) return <SinCuenta icono="arrowLeftRight" titulo="Con quién cambiar" texto="Entra y te diremos quién tiene lo que buscas y quiere lo que das." />
  // El del aviso, el primero y con su borde.
  const L = de ? [...(q.data || [])].sort((x, y) => (y.user_id === de) - (x.user_id === de)) : q.data || [], n = (k) => L.filter((x) => x.tipo === k).length
  const O = [['curso', 'En curso', 'clock', vivos.length], ['todos', 'Todos', 'layoutGrid', L.length], ['cambio', 'Cambio', 'arrowLeftRight', n('cambio')], ['compra', 'Te venden', 'arrowDown', n('compra')], ['venta', 'Te compran', 'coins', n('venta')]]
  const filas = ver === 'curso' ? vivos : L.filter((x) => ver === 'todos' || x.tipo === ver)
  const w = anchoDe(width - 28, 2, 10)
  return <FlashList {...p} key={`${ver}${de || ''}`} data={filas} keyExtractor={(x) => String(x.user_id || x.id)} contentContainerStyle={{ paddingBottom: p.abajo }} refreshControl={<Tirar onRefresh={q.refetch} />}
    ListHeaderComponent={<><FilaDeFiltros>{O.map(([k, x, i, m]) => { const si = ver === k; return <Toque key={k} vibra="toque" onPress={() => setVer(k)} accessibilityState={{ selected: si }} estilo={{ width: anchoDe(width, 5, 8), height: 72, borderRadius: 18, alignItems: 'center', justifyContent: 'center', gap: 5, backgroundColor: si ? a.color : t.caja }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Icono nombre={i} tamano={18} color={si ? a.tinta : 'medio'} /><Texto tipo="fuerte" color={si ? a.tinta : 'texto'}>{m}</Texto></View><Texto tipo="nota" color={si ? a.tinta : 'medio'} estilo={{ fontFamily: 'Inter_600SemiBold', fontSize: 11 }}>{x}</Texto></Toque> })}</FilaDeFiltros><Entrada icono="scan" titulo="Cambiar aquí mismo" debajo="Con quien tienes delante" onPress={() => nav.navigate('EnPersona')} estilo={{ marginBottom: 14 }} />{de && ver === 'todos' && q.data && !q.isFetching && !q.data.some((x) => x.user_id === de) && <Texto color="medio" estilo={{ marginHorizontal: M, marginBottom: 14 }}>El cruce de ese aviso ya no está: esa carta ya no se busca o ya no se da.</Texto>}</>}
    ListEmptyComponent={q.isPending ? <Siluetas n={3} alto={210} /> : ver === 'curso' ? <Vacio icono="clock" titulo="Nada en curso" texto="Propón un cambio y lo seguirás desde aquí." /> : <Vacio icono="arrowLeftRight" titulo="Todavía nadie se cruza contigo" texto="Marca lo que buscas y lo que das, y aquí saldrá con quién cambiar." />}
    renderItem={({ item: x }) => {
      if (ver === 'curso') return <EnCurso o={x} yo={yo} w={w} />
      const [quees, color, icono] = DE_TIPO[x.tipo]; const mas = x.teDa.reduce((s, y) => s + y.precio, 0) - x.leDas.reduce((s, y) => s + y.precio, 0)
      const mesa = () => nav.navigate('Proponer', { otro: { id: x.user_id, username: x.username, display_name: x.display_name, avatar_url: x.avatar_url }, prefill: { suyas: x.teDa.map((y) => y.carta.id), mias: x.leDas.map((y) => y.carta.id) } })
      // La tarjeta abre el trato; a la persona se va por su foto y su nombre.
      return <Toque hunde={0.985} onPress={mesa} accessibilityLabel={`${quees} con ${nombreDe(x)}`} estilo={{ marginHorizontal: M, marginBottom: 14, padding: 14, borderRadius: 24, gap: 12, backgroundColor: t.caja, ...(x.user_id === de && { borderWidth: 2, borderColor: a.color }) }}>
        <Toque hunde={0.985} accessibilityLabel={`Ver a ${nombreDe(x)}`} onPress={() => nav.navigate('Persona', { username: x.username, id: x.user_id, perfil: { ...x, id: x.user_id } })} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Avatar perfil={{ ...x, id: x.user_id }} tamano={44} /><Texto tipo="titulo" numberOfLines={1} estilo={{ flex: 1 }}>{nombreDe(x)}</Texto><View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 32, paddingHorizontal: 12, borderRadius: 16, backgroundColor: `${color}2b` }}><Icono nombre={icono} tamano={16} color={color} /><Texto tipo="nota" color={color} estilo={{ fontFamily: 'Inter_700Bold' }}>{quees}</Texto></View></Toque>
        <View style={{ flexDirection: 'row', gap: 10 }}><Bandeja titulo="Te da" L={x.teDa} color={t.bien} ancho={w} /><Bandeja titulo="Le das" L={x.leDas} color={t.ambar} ancho={w} /></View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Texto tipo="chico" color="medio" estilo={{ flex: 1 }}>{x.tipo !== 'cambio' ? `En dinero, ${euros(Math.abs(mas))}` : Math.abs(mas) < 1 ? 'Os cuadra justo' : mas > 0 ? `Te llevas ${euros(mas)} más` : `Pones ${euros(-mas)} más`}</Texto><Boton texto={x.tipo === 'compra' ? 'Comprar' : x.tipo === 'venta' ? 'Vender' : 'Proponer'} estilo={{ minHeight: 44 }} onPress={mesa} /></View>
      </Toque>
    }} />
}
function EnCurso({ o, yo, w }) {
  const t = usarTema(); const a = usarAcento(); const n = nombreDe(o.otro)
  const { nombres, paso } = pasosDe(o); const e = estadoDe(o, yo, n)
  const con = (L) => L.map((x) => ({ ...x, precio: Number(x.precio) || 0 }))
  const tuyo = e?.tono === 'toca'; const nav = useNavigation()
  return <Toque hunde={0.985} onPress={() => nav.navigate('Trato', { id: o.id })} estilo={{ marginHorizontal: M, marginBottom: 14, padding: 14, borderRadius: 24, gap: 14, backgroundColor: t.caja }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Avatar perfil={o.otro} tamano={44} /><View style={{ flex: 1 }}><Texto tipo="titulo" numberOfLines={1}>{n}</Texto><Texto tipo="chico" color={tuyo ? a.color : 'medio'}>{e?.corto || e?.texto || nombres[paso - 1]}</Texto></View></View>
    <View style={{ flexDirection: 'row' }}>{nombres.map((x, i) => { const ya = i < paso - 1, si = i === paso - 1; return <View key={x} style={{ flex: 1, alignItems: 'center', gap: 6 }}>{i > 0 && <View style={{ position: 'absolute', top: 12, right: '50%', width: '100%', transform: [{ scaleX: 0.56 }], height: 3, backgroundColor: ya || si ? t.bien : t.cajaAlta }} />}<View style={{ width: 27, height: 27, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: ya ? t.bien : si ? a.color : t.cajaAlta }}>{ya ? <Icono nombre="check" tamano={15} color="#fff" /> : <Texto tipo="nota" color={si ? a.tinta : 'medio'} estilo={{ fontFamily: 'Inter_700Bold' }}>{i + 1}</Texto>}</View><Texto tipo="nota" color={si ? 'texto' : 'medio'} numberOfLines={1} estilo={{ fontSize: 10.5 }}>{x}</Texto></View> })}</View>
    <View style={{ flexDirection: 'row', gap: 10 }}><Bandeja titulo="Recibes" L={con(o.items.filter((x) => x.quien !== yo))} color={t.bien} ancho={w} /><Bandeja titulo="Das" L={con(o.items.filter((x) => x.quien === yo))} color={t.ambar} ancho={w} /></View>
    {Number(o.dinero) > 0 && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Icono nombre="wallet" tamano={20} color="medio" /><Texto tipo="fuerte">{(o.dinero_paga === 'de') === (o.de === yo) ? 'Pones' : 'Te pone'} {euros(o.dinero)}</Texto></View>}
  </Toque>
}
