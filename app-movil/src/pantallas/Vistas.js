// Lo que se abre desde el Panel y la Pokédex: movimientos, estadísticas, colores, ilustradores,
// un Pokémon, el modo evento, sacar y meter la colección. Las cuentas son las de la web.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ScrollView, Switch, TextInput, View, useWindowDimensions } from 'react-native'
import { FlashList } from '../piezas/Lista'
import { LinearGradient } from 'expo-linear-gradient'
import { Image } from 'expo-image'
import Svg, { Circle } from 'react-native-svg'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { LETRA, M, Seccion, usarAcento, usarTema } from '../base/tema'
import { usarSesion, usarYo } from '../base/sesion'
import { supabase } from '../base/supabase'
import { lanzar } from '../base/datos'
import { avisar } from '../base/avisar'
import { Tirar } from '../piezas/Tirar'
import { cortar, hacerPdf } from '../piezas/pdf'
import { Texto } from '../piezas/Texto'
import { Toque, vibrar } from '../piezas/Toque'
import { Icono } from '../piezas/Icono'
import { Carta } from '../piezas/Carta'
import { Bandera } from '../piezas/Bandera'
import { Pokemon } from '../piezas/Pokemon'
import { PestanasArriba } from '../piezas/PestanasArriba'
import { FiltrosDeCartas, cuantosPuestos, filtrar } from '../piezas/FiltrosDeCartas'
import { Trio } from '../piezas/Trio'
import { Deslizable } from '../piezas/Deslizable'
import { Desplegable, FilaDeFiltros } from '../piezas/Desplegable'
import { Boton, Fallo, Ficha, Siluetas, Vacio, nombreDe } from '../piezas/base'
import { anchoDe, num } from '../piezas/bloques'
import { compartirFichero, compartirVista, elegirFichero } from '../piezas/compartir'
import { CATALOGOS } from './Cartas'
import { CartaConPrecio, SinCuenta } from './Coleccion'
import { TAPADO, usarOculto } from '../datos/oculto'
import { Vecinas } from '../piezas/abrir'
import { PreguntarVersiones } from '../piezas/CualVersion'
import { mirarVersiones, versionesEn } from '../datos/versiones'
import { nombreSet, usarAnadir, usarCuantas, usarDeseos, usarLineas, usarMejores, usarSets, usarValor, valorDeCopia } from '../datos/coleccion'
import { precioRealDe } from '../datos/precio'
import { usarFiltros, usarRecordado } from '../base/recordado'
import * as D from '../../../js/mi-coleccion/datos.js'
import { cuentaDeMecanicas, mecanicaPorId, mecanicasDe } from '../../../js/mecanicas.js'
import { frenteAFrente } from '../../../js/mi-coleccion/frente-a-frente.js'
import { movidasDe } from '../../../js/mi-coleccion/movidas.js'
import { balanceDeCompra } from '../../../js/mi-coleccion/balance.js'
import { entraEnColores } from '../../../js/mi-coleccion/color-de-carta.js'
import { NOMBRE, casarHoja, fichaDe, gruposDe, hojasDe } from '../../../js/mi-coleccion/tus-colores.js'
import { coloresDelEquipo, huellasDelServidor } from '../../../js/mi-coleccion/colores-servidor.js'
import { porIlustrador } from '../../../js/mi-coleccion/tus-ilustradores.js'
import { esDelIlustrador, ordenarPorFecha, patronDeSlug } from '../../../js/ilustrador.js'
import { deseosDeImportar, destinoDe, exportarCsv, juntarLineas } from '../../../js/mi-coleccion/importar-csv.js'
import { APPS } from '../../../js/mi-coleccion/importar-apps.js'
import { analizarCsv } from '../../../js/mi-coleccion/importar-analizar.js'
import { anadirDeseos, borrarDeseo } from '../../../js/mi-coleccion/cambios.js'
import { rarezaDeCarta } from '../../../js/rarezas-nombres.js'
import { eraDeSet, nombreDeCarta } from '../../../js/catalogo-series.js'
import { cifrasDe, filasDelInforme, porExpansion } from '../../../js/mi-coleccion/informe.js'
import { euros } from '../../../js/cardmarket.js'
import { POKEMON_POR_DEX } from '../../../js/torneos/sprites-pokemon.js'

const titulo = (navigation, title, headerRight, deps = []) => useLayoutEffect(() => navigation.setOptions({ title, headerRight }), deps)
// Tus líneas con su carta y su precio, una sola vez para todas estas vistas.
export function usarTodo() {
  const { data: lineas } = usarLineas(); const yo = usarYo()
  const q = useQuery({ queryKey: ['todo-lo-mio', yo, lineas?.length, lineas?.[0]?.updated_at], enabled: Boolean(lineas?.length), queryFn: async () => { const [C, P] = await Promise.all([D.cartasPorClaves(lineas), D.preciosGuardados([...new Set(lineas.map((l) => l.card_id))])]); return { C, P } } })
  const L = useMemo(() => (q.data ? (lineas || []).map((l) => ({ l, carta: q.data.C.get(D.claveDeLineaEnMercado(l)), v: valorDeCopia({ ...l, cantidad: 1 }, q.data.P) || 0 })).filter((x) => x.carta) : []), [q.data, lineas])
  const cartas = useMemo(() => [...new Map(L.map((x) => [D.claveDeLineaEnMercado(x.l), x.carta])).values()], [L])
  return { L, cartas, cargando: q.isPending && Boolean(lineas?.length), vacia: lineas && !lineas.length, error: q.isError, refetch: q.refetch }
}
const Marco = ({ d, children, icono, vacio }) => (d.error && !d.L.length ? <Fallo reintentar={d.refetch} /> : d.vacia ? <Vacio icono={icono} titulo="Aún no tienes cartas" texto={vacio} /> : d.cargando || !d.L.length ? <Siluetas n={5} alto={110} /> : children)

// ── Movimientos ──
const RANGOS = [{ id: 8, texto: 'Esta semana', icono: 'calendar' }, { id: 31, texto: 'Este mes', icono: 'calendar' }, { id: 92, texto: 'Tres meses', icono: 'calendar' }]
export function Movimientos({ navigation }) {
  const t = usarTema(); const d = usarTodo(); const yo = usarYo(); const [oculto] = usarOculto(); const [dias, setDias] = useState(8); const [ver, setVer] = useState(''); const [orden, setOrden] = useState('pct')
  titulo(navigation, 'Movimientos')
  const q = useQuery({ queryKey: ['movimientos', yo, dias, d.L.length], enabled: d.L.length > 0, staleTime: 36e5, queryFn: async () => { const F = await D.historicoDeExtremos([...new Set(d.L.map((x) => x.l.card_id))], new Date(Date.now() - dias * 864e5).toISOString().slice(0, 10)); const C = new Map(d.L.map((x) => [D.claveDeLineaEnMercado(x.l), x.carta])); return movidasDe(d.L.map((x) => x.l), F, (l) => C.get(D.claveDeLineaEnMercado(l))) } })
  const T = q.data || []
  const L = T.filter((m) => !ver || (ver === 'suben') === (m.cambio > 0)).sort((a, b) => (orden === 'pct' ? Math.abs(b.pct) - Math.abs(a.pct) : Math.abs(b.cambio) - Math.abs(a.cambio)))
  const suma = T.reduce((n, m) => n + m.cambio, 0)
  return <Seccion value="Colección"><Marco d={d} icono="trendingUp"><FlashList data={L} keyExtractor={(m, i) => `${m.carta.id}${m.idioma}${i}`} contentContainerStyle={{ paddingBottom: 60 }} refreshControl={<Tirar onRefresh={q.refetch} />}
    ListHeaderComponent={<><View style={{ flexDirection: 'row', gap: 12, paddingHorizontal: M }}>{[['suben', '▲', T.filter((m) => m.cambio > 0).length, t.bien, 'suben'], ['bajan', '▼', T.filter((m) => m.cambio < 0).length, t.mal, 'bajan']].map(([k, s, n, c, x]) => <Toque key={k} vibra="toque" onPress={() => setVer(ver === k ? '' : k)} estilo={{ flex: 1, padding: 16, borderRadius: 24, backgroundColor: `${c}22`, borderWidth: 2, borderColor: ver === k ? c : 'transparent' }}><Texto tipo="grande" color={c}>{s} {n}</Texto><Texto tipo="chico" color="medio">{x}</Texto></Toque>)}</View><Texto color="medio" estilo={{ paddingHorizontal: M, paddingTop: 12 }}>{oculto ? 'El total, oculto' : `En total, ${suma >= 0 ? '+' : '−'}${euros(Math.abs(suma))}`}</Texto><FilaDeFiltros><Desplegable titulo="Cuándo" neutra opciones={RANGOS} elegida={dias} alElegir={setDias} /><Desplegable titulo="Ordenar" opciones={[{ id: 'pct', texto: 'Por porcentaje', icono: 'trendingUp' }, { id: 'eur', texto: 'Por euros', icono: 'coins' }]} elegida={orden} alElegir={setOrden} /></FilaDeFiltros></>}
    ListEmptyComponent={q.isPending ? <Siluetas n={5} alto={90} /> : <Vacio icono="trendingUp" titulo="Todo quieto" texto="Ninguna de tus cartas se ha movido." />}
    renderItem={({ item: m }) => { const c = m.cambio > 0 ? t.bien : t.mal; return <Toque hunde={0.985} onPress={() => navigation.navigate('Carta', { id: m.carta.id, market: m.carta.market, carta: m.carta })} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginHorizontal: M, paddingVertical: 10, borderBottomWidth: 1, borderColor: t.raya }}><Carta carta={m.carta} ancho={54} /><View style={{ flex: 1, gap: 4 }}><Texto tipo="fuerte" numberOfLines={1}>{nombreDeCarta(m.carta)}</Texto><View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}><Bandera idioma={m.idioma} ancho={20} /><Texto tipo="chico" color="medio">{euros(m.antes)} → {euros(m.ahora)}</Texto></View></View><View style={{ alignItems: 'flex-end' }}><Texto tipo="titulo" color={c}>{m.cambio > 0 ? '▲' : '▼'} {Math.round(Math.abs(m.pct || 0))} %</Texto><Texto tipo="nota" color="medio">{m.cambio > 0 ? '+' : '−'}{euros(Math.abs(m.cambio))}</Texto></View></Toque> }} /></Marco></Seccion>
}
// ── Estadísticas ──
const COLOR = ['#7cbae4', '#e4b44a', '#34b67f', '#f16da4', '#9d7bf5', '#f0894a', '#58b7c9', '#c98a55', '#d64550', '#8394a0']
const reparto = (L, de) => { const m = new Map(); for (const x of L) { const k = de(x); if (k) m.set(k, (m.get(k) || 0) + 1) } return [...m].sort((a, b) => b[1] - a[1]) }
export function Estadisticas({ navigation }) {
  const t = usarTema(); const [oculto] = usarOculto(); const d = usarTodo(); const { sets } = usarSets('WEST'); const jp = usarSets('JP').sets
  titulo(navigation, 'Estadísticas')
  const u = useMemo(() => [...new Map(d.L.map((x) => [D.claveDeLineaEnMercado(x.l), x])).values()], [d.L])
  const S = useMemo(() => new Map([...sets, ...jp].map((s) => [`${s.id}|${s.market}`, s])), [sets, jp])
  const vale = useMemo(() => new Map(d.L.map((x) => [x.l, x.v])), [d.L])
  const b = balanceDeCompra(d.L.map((x) => x.l), (l) => (vale.get(l) || 0) * (l.cantidad || 1))
  const caja = { marginHorizontal: M, padding: 18, borderRadius: 26, gap: 14, backgroundColor: t.caja }
  const barras = (F, n = 6) => { const mx = F[0]?.[1] || 1; return F.slice(0, n).map(([k, v], i) => <View key={k} style={{ gap: 6 }}><View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Texto tipo="chico" numberOfLines={1} estilo={{ flex: 1 }}>{k}</Texto><Texto tipo="chico" color="medio">{num(v)}</Texto></View><View style={{ height: 10, borderRadius: 5, backgroundColor: t.cajaAlta }}><View style={{ width: `${Math.max(3, (v / mx) * 100)}%`, height: 10, borderRadius: 5, backgroundColor: COLOR[i % 10] }} /></View></View>) }
  const rarezas = reparto(u, (x) => rarezaDeCarta(x.carta)), total = rarezas.reduce((n, x) => n + x[1], 0) || 1, R = 58, V = 2 * Math.PI * R; let ac = 0
  const idiomas = reparto([...new Map(d.L.map((x) => [`${x.l.idioma}|${D.claveDeLineaEnMercado(x.l)}`, x])).values()], (x) => x.l.idioma || 'es')
  return <Seccion value="Colección"><Marco d={d} icono="barChart"><ScrollView contentContainerStyle={{ gap: 14, paddingBottom: 50 }}>
    <View style={[caja, { flexDirection: 'row', alignItems: 'center' }]}><View style={{ width: 136, height: 136, alignItems: 'center', justifyContent: 'center' }}><Svg width={136} height={136} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>{[...rarezas.slice(0, 6), ['Otras', rarezas.slice(6).reduce((n, x) => n + x[1], 0)]].filter((x) => x[1]).map(([k, v], i) => { const de = ac; ac += v; return <Circle key={k} cx={68} cy={68} r={R} stroke={i === 6 ? t.tenue : COLOR[i]} strokeWidth={17} fill="none" strokeDasharray={`${Math.max(1, (V * v) / total - 2)} ${V}`} strokeDashoffset={-(V * de) / total} /> })}</Svg><Texto tipo="grande">{num(u.length)}</Texto><Texto tipo="nota" color="medio">distintas</Texto></View><View style={{ flex: 1, gap: 8 }}>{rarezas.slice(0, 6).map(([k, v], i) => <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: COLOR[i] }} /><Texto tipo="nota" numberOfLines={1} estilo={{ flex: 1 }}>{k}</Texto><Texto tipo="nota" color="medio">{v}</Texto></View>)}</View></View>
    {b.hayBalance && <View style={[caja, { backgroundColor: `${b.diferencia >= 0 ? t.bien : t.mal}22` }]}><Texto tipo="chico" color="medio">Con lo que has comprado</Texto><Texto tipo="cifra" color={b.diferencia >= 0 ? t.bien : t.mal}>{oculto ? TAPADO : `${b.diferencia >= 0 ? '+' : '−'}${euros(Math.abs(b.diferencia))}`}</Texto><Texto color="medio">{oculto ? 'Lo que pagaste y lo que vale, oculto' : `Pagaste ${euros(b.pagado)} y vale ${euros(b.valor)}`}</Texto></View>}
    <View style={caja}><Texto tipo="titulo">Por expansión</Texto>{barras(reparto(u, (x) => { const s = S.get(`${x.carta.set_id}|${x.carta.market || 'WEST'}`); return s ? nombreSet(s) : x.carta.tcg_sets?.name }), 8)}</View>
    <View style={caja}><Texto tipo="titulo">Por era</Texto>{barras(reparto(u, (x) => eraDeSet(S.get(`${x.carta.set_id}|${x.carta.market || 'WEST'}`) || x.carta.tcg_sets)), 6)}</View>
    <View style={caja}><Texto tipo="titulo">Por idioma</Texto><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{idiomas.map(([k, v]) => <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, height: 48, paddingHorizontal: 15, borderRadius: 24, backgroundColor: t.cajaAlta }}><Bandera idioma={k} ancho={28} /><Texto tipo="fuerte">{num(v)}</Texto></View>)}</View></View>
  </ScrollView></Marco></Seccion>
}
// ── Tus colores ──
export function Colores({ navigation }) {
  const t = usarTema(); const d = usarTodo(); const { width } = useWindowDimensions(); const w = anchoDe(width, 3, 8); const [color, setColor] = useState(''); const yo = usarYo(); const qc = useQueryClient(); const [va, setVa] = useState(false)
  titulo(navigation, 'Tus colores')
  const ilus = useMemo(() => d.cartas.filter(entraEnColores), [d.cartas])
  const q = useQuery({ queryKey: ['colores', yo, ilus.length], enabled: ilus.length > 0, staleTime: 36e5, queryFn: async () => { const [H, E] = await Promise.all([huellasDelServidor(ilus), coloresDelEquipo(ilus)]); return { H, F: ilus.map((c) => fichaDe(c, H.get(c.id), E.get(c.id))).filter(Boolean).map(({ carta, color: k, hex }) => ({ carta, color: k, hex })) } } })
  const F = q.data?.F || [], G = useMemo(() => gruposDe(F), [q.data])
  // Casar las cartas de cada hoja es cuenta larga (1709): una hoja cada vez, dejando respirar a la app entre una y otra, y si te vas o
  // cambias de color se deja. De golpe la congelaba, y seguía congelada al volver atrás. La primera pantalla sale con las dos primeras.
  const [pared, setPared] = useState([])
  useEffect(() => {
    if (!q.data) return
    let vive = true; const { H } = q.data
    const H9 = hojasDe(F.filter((f) => !color || f.color === color).map((f) => ({ ...f, colores: H.get(f.carta.id)?.colores }))), de = (id) => H.get(id)
    setPared(H9.flat())
    ;(async () => { const L = [...H9]; for (let i = 0; i < L.length; i++) { await new Promise((x) => setTimeout(x, 0)); if (!vive) return; L[i] = casarHoja(L[i], de); if (i === 1 || i === L.length - 1) setPared(L.flat()) } })()
    return () => { vive = false }
  }, [q.data, color])
  const album = async () => { setVa(true); try { const r = lanzar(await supabase.from('user_albums').insert({ nombre: color ? `Colores: ${NOMBRE[color]}` : 'Por colores', cartas: pared.map((f) => ({ id: f.carta.id, ...(f.carta.market === 'JP' ? { m: 'JP' } : {}) })), tipo: 'binder', rejilla: '3x3', paginas: Math.ceil(pared.length / 9), tapa: 'morado' }).select('*').single()); qc.invalidateQueries({ queryKey: ['albumes'] }); vibrar('bien'); navigation.navigate('Album', { id: r.id, album: r }) } catch (e) { avisar(e.message, 'error') } setVa(false) }
  if (d.L.length && !ilus.length) return <Vacio icono="palette" titulo="Aún no hay ilustraciones" texto="Aquí salen tus cartas de arte completo, ordenadas por su color." />
  return <Seccion value="Colección"><Marco d={d} icono="palette">{q.isPending ? <Siluetas n={5} alto={120} /> : q.isError && !q.data ? <Fallo reintentar={q.refetch} /> : <View style={{ flex: 1 }}><FlashList data={pared} numColumns={3} keyExtractor={(f) => D.claveDeCarta(f.carta.id, f.carta.market)} contentContainerStyle={{ paddingLeft: M, paddingRight: M - 8, paddingBottom: 110 }}
    ListHeaderComponent={<View style={{ marginLeft: -M, marginRight: -(M - 8), gap: 14, paddingBottom: 14 }}><View style={{ flexDirection: 'row', height: 74, marginHorizontal: M, borderRadius: 24, overflow: 'hidden' }}>{G.map((g) => <Toque key={g.color} hunde={0.96} accessibilityLabel={NOMBRE[g.color]} onPress={() => setColor(color === g.color ? '' : g.color)} estilo={{ flex: g.n, backgroundColor: g.hex, opacity: color && color !== g.color ? 0.3 : 1 }} />)}</View><FilaDeFiltros estilo={{ paddingVertical: 0 }}><Ficha texto="Todas" n={F.length} puesta={!color} onPress={() => setColor('')} />{G.map((g) => <Toque key={g.color} vibra="toque" onPress={() => setColor(color === g.color ? '' : g.color)} accessibilityState={{ selected: color === g.color }} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 8, height: 40, paddingLeft: 8, paddingRight: 15, borderRadius: 20, backgroundColor: t.caja, borderWidth: 2, borderColor: color === g.color ? g.hex : 'transparent' }}><View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: g.hex }} /><Texto tipo="chico">{NOMBRE[g.color]}</Texto><Texto tipo="nota" color="medio">{g.n}</Texto></Toque>)}</FilaDeFiltros></View>}
    renderItem={({ item: f }) => <View style={{ paddingRight: 8, paddingBottom: 8 }}><CartaConPrecio carta={f.carta} ancho={w} /></View>} />
    {pared.length > 0 && <View style={{ position: 'absolute', left: M, right: M, bottom: 24 }}><Boton texto={va ? 'Creando…' : `Hazme un álbum con ${pared.length === 1 ? 'esta' : `estas ${pared.length}`}`} icono="book" desactivado={va} onPress={album} /></View>}</View>}</Marco></Seccion>
}
// ── Tus ilustradores y uno por dentro ──
export function Ilustradores({ navigation }) {
  const t = usarTema(); const d = usarTodo(); titulo(navigation, 'Tus ilustradores')
  const G = useMemo(() => porIlustrador(d.cartas), [d.cartas])
  return <Seccion value="Colección"><Marco d={d} icono="palette"><FlashList data={G} keyExtractor={(g) => g.slug} contentContainerStyle={{ paddingBottom: 50 }} renderItem={({ item: g, index: i }) => <Toque hunde={0.985} onPress={() => navigation.navigate('Ilustrador', { slug: g.slug, nombre: g.nombre })} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: M, marginBottom: 10, padding: 12, borderRadius: 24, backgroundColor: t.caja }}><View style={{ width: 30, alignItems: 'center' }}><Texto tipo="titulo" color={['#e4b44a', '#a9b8c4', '#c98a55'][i] || 'medio'}>{i + 1}</Texto></View><View style={{ flex: 1 }}><Texto tipo="titulo" numberOfLines={1}>{g.nombre}</Texto><Texto tipo="chico" color="medio">{g.cartas.length} {g.cartas.length === 1 ? 'carta' : 'cartas'}</Texto></View><View style={{ flexDirection: 'row' }}>{g.cartas.slice(0, 3).map((c, k) => <Carta key={k} carta={c} ancho={44} estilo={{ marginLeft: k ? -16 : 0 }} />)}</View></Toque>} /></Marco></Seccion>
}
export function Ilustrador({ route, navigation }) {
  const { slug, nombre } = route.params; const { width } = useWindowDimensions(); const w = anchoDe(width, 3); const mias = usarCuantas(); titulo(navigation, nombre)
  const q = useQuery({ queryKey: ['ilustrador', slug], staleTime: 864e5, queryFn: async () => { const ids = lanzar(await supabase.from('tcg_cards').select('id, market, illustrator').ilike('illustrator', patronDeSlug(slug)).limit(1000)).filter((c) => esDelIlustrador(c, slug)).map((c) => ({ card_id: c.id, market: c.market })); const C = await D.cartasPorClaves(ids); return ordenarPorFecha([...C.values()]) } })
  const L = q.data || [], n = L.filter((c) => mias.get(D.claveDeCarta(c.id, c.market))).length
  return <Seccion value="Colección"><Vecinas L={L}><FlashList data={L} numColumns={3} keyExtractor={(c) => D.claveDeCarta(c.id, c.market)} contentContainerStyle={{ paddingLeft: M, paddingRight: M - 10, paddingBottom: 50 }} ListHeaderComponent={L.length ? <Progreso n={n} total={L.length} /> : null} ListEmptyComponent={q.isError ? <Fallo reintentar={q.refetch} /> : q.isPending ? <Siluetas n={5} alto={140} /> : <Vacio icono="palette" titulo="Sin cartas" />} renderItem={({ item: c }) => <View style={{ paddingRight: 10, paddingBottom: 12 }}><CartaConPrecio carta={c} ancho={w} n={mias.get(D.claveDeCarta(c.id, c.market))} apagada={!mias.get(D.claveDeCarta(c.id, c.market))} /></View>} /></Vecinas></Seccion>
}
const Progreso = ({ n, total }) => { const t = usarTema(); const a = usarAcento('Colección'); return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingBottom: 16, paddingRight: 10 }}><Texto tipo="titulo">{n}</Texto><View style={{ flex: 1, height: 9, borderRadius: 5, backgroundColor: t.caja }}><View style={{ width: `${(n / Math.max(1, total)) * 100}%`, height: 9, borderRadius: 5, backgroundColor: a.color }} /></View><Texto tipo="chico" color="medio">{total}</Texto></View> }
// ── Un Pokémon (`dex`) o una mecánica (`mec`, 1759): todas sus cartas ──
const ORDEN_ESPECIE = [{ id: 'nuevas', texto: 'Las más nuevas', icono: 'clock' }, { id: 'viejas', texto: 'Las primeras', icono: 'sprout' }, { id: 'caras', texto: 'Las más caras', icono: 'trendingUp' }]
// La que se filtra dentro de un Pokémon pasa al siguiente que la tenga, mientras la app siga abierta.
let mecPuesta = ''
const NINGUNA = []
export function Especie({ route, navigation }) {
  const { dex, mec: idMec, market } = route.params; const M0 = mecanicaPorId(idMec); const [quiere, setQuiere] = useState(mecPuesta); const t = usarTema(); const { width } = useWindowDimensions(); const w = anchoDe(width, 3); const mias = usarCuantas(); const nombre = M0 ? M0.nombre : POKEMON_POR_DEX[dex - 1]
  const [mercado, setMercado] = useState(market || 'WEST'); const [hoja, setHoja] = useState(false); titulo(navigation, '')
  const q = useQuery({ queryKey: ['especie', dex || idMec, mercado], staleTime: 864e5, queryFn: () => (M0 ? D.cartasDeMecanica(idMec, mercado) : D.cartasDeEspecie(dex, 500, mercado)) })
  // Las cartas de otros en las que sale (1760): no cuentan para completarlo.
  const otras = useQuery({ queryKey: ['cameos-especie', dex, mercado], enabled: !M0, staleTime: 864e5, queryFn: () => D.cameosDeEspecie(dex, mercado) }).data || NINGUNA
  const [quiereCameos, setCameos] = useState(Boolean(route.params.cameos)); const cam = quiereCameos && otras.length > 0; const delLado = cam ? otras : q.data
  const P = useQuery({ queryKey: ['precios-especie', dex || idMec, mercado, q.data?.length, otras.length], enabled: Boolean(q.data?.length || otras.length), queryFn: () => D.preciosGuardados([...(q.data || []), ...otras].map((c) => c.id)) }).data
  const { sets } = usarSets(mercado); const dia = useMemo(() => new Map(sets.map((s) => [s.id, s.release_date || ''])), [sets])
  const tengo = (c) => mias.get(D.claveDeCarta(c.id, c.market)) || 0
  const T = delLado || [], suyas = useMemo(() => (M0 || cam ? [] : cuentaDeMecanicas(q.data)), [q.data, cam]), mec = suyas.some((x) => x.id === quiere) ? quiere : ''
  const setMec = (x) => { mecPuesta = x; setQuiere(x) }
  const precios = useMemo(() => new Map(P ? T.map((c) => [c.id, precioRealDe(P, c) || 0]) : []), [P, delLado])
  const [f, setF] = usarFiltros('especie', 'nuevas', T, precios), ver = f.ver || 'todas', setVer = (v) => setF((x) => ({ ...x, ver: v }))
  const TM = useMemo(() => (mec ? T.filter((c) => mecanicasDe(c).includes(mec)) : T), [delLado, mec]), n = TM.filter(tengo).length
  const L = useMemo(() => { const x = filtrar(TM, { ...f, ver }, tengo, precios); return f.orden === 'nuevas' ? x.sort((a, b) => String(dia.get(b.set_id) || '').localeCompare(String(dia.get(a.set_id) || ''))) : x }, [TM, ver, f, precios, dia, mias])
  return <Seccion value="Colección"><Vecinas L={L}><FlashList data={L} numColumns={3} keyExtractor={(c) => c.id} contentContainerStyle={{ paddingLeft: M, paddingRight: M - 10, paddingBottom: 50 }}
    ListHeaderComponent={<View style={{ marginLeft: -M, marginRight: -(M - 10) }}><View style={{ alignItems: 'center' }}>{M0 ? <Image source={`${M0.foto}/high.webp`} style={{ width: 118, height: 165, borderRadius: 7, marginBottom: 12, transform: [{ rotate: '-4deg' }] }} contentFit="cover" cachePolicy="memory-disk" /> : <Pokemon dex={dex} tamano={190} />}<Texto tipo="grande">{nombre}</Texto><Texto color="medio">{M0 ? M0.era : `N.º ${dex}`}</Texto></View><View style={{ paddingHorizontal: M, paddingTop: 14, marginRight: -10 }}><Progreso n={n} total={TM.length} /></View>{otras.length > 0 && <View style={{ paddingHorizontal: M, paddingBottom: 12 }}><Trio opciones={[['suyas', 'Sus cartas', q.data?.length], ['cameos', 'Cameos', otras.length]]} elegida={cam ? 'cameos' : 'suyas'} alElegir={(k) => setCameos(k === 'cameos')} />{cam && <Texto tipo="nota" color="medio" estilo={{ marginTop: 10, textAlign: 'center' }}>Cartas de otros en las que sale. No cuentan para completarlo.</Texto>}</View>}{suyas.length > 0 && <Deslizable contentContainerStyle={{ gap: 8, paddingHorizontal: M, paddingBottom: 12 }}><Ficha texto="Todas" puesta={!mec} onPress={() => setMec('')} />{suyas.map((x) => <Ficha key={x.id} texto={x.nombre} n={x.n} puesta={mec === x.id} onPress={() => setMec(x.id)} />)}</Deslizable>}<View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: M, paddingBottom: 14, marginTop: 4 }}><Desplegable titulo="Catálogo" neutra soloIcono opciones={CATALOGOS} elegida={mercado} alElegir={setMercado} /><Trio estilo={{ flex: 1 }} opciones={[['todas', 'Todas'], ['tengo', 'Tengo'], ['faltan', 'Faltan']]} elegida={ver} alElegir={setVer} /><Toque accessibilityLabel="Filtros" vibra="toque" onPress={() => setHoja(true)} estilo={{ width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: cuantosPuestos(f) ? '#e4b44a' : t.caja }}><Icono nombre="sliders" tamano={20} color={cuantosPuestos(f) ? '#1a1204' : 'texto'} /></Toque></View><FiltrosDeCartas abierta={hoja} cerrar={() => setHoja(false)} cartas={T} f={f} poner={setF} precios={precios} cuantas={L.length} /></View>}
    ListEmptyComponent={q.isError ? <Fallo reintentar={q.refetch} /> : q.isPending ? <Siluetas n={4} alto={140} /> : <Vacio icono="cards" titulo="Ninguna así" />} renderItem={({ item: c }) => <View style={{ paddingRight: 10, paddingBottom: 14 }}><CartaConPrecio carta={c} ancho={w} n={tengo(c)} apagada={!tengo(c)} /></View>} /></Vecinas></Seccion>
}
// ── Modo evento: lo que buscas y lo que das, a mano, con lo que vas gastando ──
export function ModoEvento({ navigation }) {
  const yo = usarYo(); const t = usarTema(); const a = usarAcento('Colección'); const { width } = useWindowDimensions(); const w = anchoDe(width, 3); const deseos = usarDeseos(); const { data: lineas } = usarLineas(); const anadir = usarAnadir(); const qc = useQueryClient()
  const [ver, setVer] = useState('quiero'); const [toca, setToca] = useState(null); const [pago, setPago] = useState(''); const [compras, setCompras] = useState([])
  const [pregunta, setPregunta] = useState(null)
  titulo(navigation, 'Modo evento')
  const F = ver === 'quiero' ? deseos.data || [] : (lineas || []).filter((l) => l.cambio > 0)
  const q = useQuery({ queryKey: ['evento-lista', ver, F.map((x) => x.id).join()], enabled: F.length > 0, queryFn: async () => { const [C, P] = await Promise.all([D.cartasPorClaves(F), D.preciosGuardados(F.map((x) => x.card_id))]); return { C, P } } })
  if (!yo) return <SinCuenta icono="mapPin" titulo="Para el card show" texto="Entra y tendrás a mano lo que buscas y lo que das." />
  const L = q.data ? F.map((f) => { const carta = q.data.C.get(D.claveDeLineaEnMercado(f)); return carta && { f, carta, v: precioRealDe(q.data.P, carta, f.idioma) } }).filter(Boolean) : []
  const eur = Number(pago.replace(',', '.')) || 0
  // Si buscabas una versión en concreto, esa; si no, y hay varias, se pregunta cuál te llevas (1714).
  const comprar = async () => { const { f, carta } = toca; if (f.variante) return llevarse(f.variante); const V = versionesEn(await mirarVersiones(carta), f.idioma || 'es', carta); return V.length > 1 ? setPregunta([{ id: carta.id, carta, versiones: V }]) : llevarse(V[0]?.id || 'normal') }
  const llevarse = async (variante) => { const { f, carta } = toca; setPregunta(null); vibrar('bien'); setCompras((c) => [...c, { n: nombreDeCarta(carta), eur }]); setToca(null); setPago(''); anadir.mutate({ carta, card_id: carta.id, idioma: f.idioma || 'es', estado: 'NM', variante, cantidad: 1, precio_compra: eur || null }); await borrarDeseo(f.id).catch(() => {}); qc.invalidateQueries({ queryKey: ['deseos'] }) }
  return <Seccion value="Colección"><View style={{ flex: 1 }}><PestanasArriba elegida={ver} alElegir={(v) => { setVer(v); setToca(null) }} opciones={[{ id: 'quiero', texto: 'Busco', icono: 'heart' }, { id: 'doy', texto: 'Doy', icono: 'gift' }]} />
    {compras.length > 0 && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, margin: M, marginBottom: 0, padding: 14, borderRadius: 22, backgroundColor: `${t.bien}22` }}><Icono nombre="wallet" tamano={26} color="bien" /><Texto tipo="titulo" estilo={{ flex: 1 }}>{euros(compras.reduce((n, c) => n + c.eur, 0))}</Texto><Texto color="medio">{compras.length} {compras.length === 1 ? 'carta' : 'cartas'}</Texto></View>}
    <FlashList data={L} numColumns={3} keyExtractor={(x) => String(x.f.id)} contentContainerStyle={{ padding: M, paddingRight: M - 10, paddingBottom: 140 }} ListEmptyComponent={F.length && q.isPending ? <Siluetas n={4} alto={140} /> : <Vacio icono={ver === 'quiero' ? 'heart' : 'gift'} titulo={ver === 'quiero' ? 'No buscas ninguna' : 'No das ninguna'} />} renderItem={({ item: x }) => <Toque onPress={() => (ver === 'quiero' ? (setToca(x), setPago('')) : navigation.navigate('Carta', { id: x.carta.id, market: x.carta.market, carta: x.carta }))} accessibilityLabel={nombreDeCarta(x.carta)} estilo={{ paddingRight: 10, paddingBottom: 14, gap: 5 }}><Carta carta={x.carta} ancho={w} /><View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>{x.f.idioma && <Bandera idioma={x.f.idioma} ancho={20} />}<Texto tipo="fuerte">{x.v ? euros(x.v) : ''}</Texto></View></Toque>} />
    <PreguntarVersiones fichas={pregunta} alCerrar={() => setPregunta(null)} alAcabar={(d) => llevarse(Object.values(d)[0])} />
    {toca && <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: M, paddingBottom: 30, gap: 12, borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: t.caja }}><View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}><Carta carta={toca.carta} ancho={64} /><View style={{ flex: 1 }}><Texto tipo="titulo" numberOfLines={1}>{nombreDeCarta(toca.carta)}</Texto><Texto color="medio">{toca.v ? `Vale ${euros(toca.v)}` : 'Sin precio'}</Texto></View><Toque accessibilityLabel="Cerrar" onPress={() => setToca(null)} estilo={{ padding: 10 }}><Icono nombre="x" tamano={22} color="medio" /></Toque></View><View style={{ flexDirection: 'row', gap: 10 }}><TextInput value={pago} onChangeText={setPago} keyboardType="decimal-pad" placeholder="Pagas" placeholderTextColor={t.medio} style={{ width: 120, height: 52, borderRadius: 26, paddingHorizontal: 18, fontSize: 20, fontFamily: LETRA.titulo, color: t.texto, backgroundColor: t.cajaAlta }} /><Boton texto="¡La tengo!" icono="check" color="#0b8a60" tinta="#fff" onPress={comprar} estilo={{ flex: 1 }} /></View></View>}
  </View></Seccion>
}
// ── Sacar y meter la colección ──
export async function exportarColeccion(yo) { const lineas = await D.lineasDeTodo(yo); if (!lineas.length) throw new Error('Tu colección está vacía'); const C = await D.cartasPorClaves(lineas); await compartirFichero('mi-coleccion-pokedoc.csv', `\ufeff${exportarCsv(lineas, (l) => C.get(D.claveDeLineaEnMercado(l)))}`, 'text/csv') }
export function Importar({ navigation }) {
  const yo = usarYo(); const t = usarTema(); const qc = useQueryClient(); const [app, setApp] = useState(null); const [r, setR] = useState(null); const [estado, setEstado] = useState(''); const [destino, setDestino] = useState('coleccion')
  titulo(navigation, 'Traer tu colección')
  const elegir = async () => { try { const f = await elegirFichero(['text/csv', 'text/comma-separated-values', 'text/plain', 'application/vnd.ms-excel', '*/*']); if (!f) return; setEstado('Leyendo…'); setR(await analizarCsv(f.texto, { alBuscar: (n) => setEstado(`Buscando ${num(n)} cartas…`) })); vibrar('bien') } catch (e) { vibrar('mal'); avisar(e.message || 'No se ha podido leer', 'error') } setEstado('') }
  const guardar = async () => {
    const col = r.listas.filter((l) => destinoDe(l, destino) !== 'deseo'), qui = r.listas.filter((l) => destinoDe(l, destino) === 'deseo')
    const L = juntarLineas(col.map((l) => l.linea)).map((l) => (destino === 'cambio' ? { ...l, cambio: l.cantidad } : l)); let n = 0
    try {
      for (const m of [...new Set(L.map((l) => l.market || 'WEST'))]) { const S = L.filter((l) => (l.market || 'WEST') === m); for (let i = 0; i < S.length; i += 200) { await D.anadirVarias(yo, S.slice(i, i + 200), m); n += Math.min(200, S.length - i); setEstado(`Guardando ${num(n)} de ${num(L.length)}…`) } }
      if (qui.length) await anadirDeseos(yo, deseosDeImportar(qui))
      for (const k of ['lineas', 'deseos', 'valor-ahora']) qc.invalidateQueries({ queryKey: [k] })
      vibrar('bien'); avisar(`${num(L.length + qui.length)} cartas dentro`, 'bien'); navigation.goBack()
    } catch (e) { setEstado(''); vibrar('mal'); avisar(e.message, 'error') }
  }
  if (!yo) return <SinCuenta titulo="Traer tu colección" texto="Entra para guardar tus cartas." />
  return <Seccion value="Colección"><ScrollView contentContainerStyle={{ padding: M, gap: 16, paddingBottom: 50 }}>{!r ? <>
    <Texto tipo="titulo">¿De dónde la traes?</Texto><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{APPS.map((a) => <Ficha key={a.id} texto={a.nombre} puesta={app === a.id} onPress={() => setApp(a.id)} />)}</View>{app && app !== 'otra' && <Texto color="medio">En {APPS.find((a) => a.id === app).nombre}, toca «Exportar» y guarda el fichero. Luego elígelo aquí.</Texto>}<Boton texto={estado || 'Elegir el fichero'} icono={estado ? null : 'upload'} desactivado={Boolean(estado)} onPress={elegir} /></>
    : <><View style={{ alignItems: 'center', gap: 4, paddingVertical: 12 }}><Texto tipo="cifra">{num(r.listas.length)}</Texto><Texto color="medio">cartas encontradas{r.perdidas.length ? ` · ${num(r.perdidas.length)} no` : ''}</Texto></View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{[['coleccion', 'A tu colección', 'cards'], ['cambio', 'Para cambiar', 'gift'], ['deseo', 'A Quiero', 'heart']].map(([k, x, i]) => <Ficha key={k} texto={x} icono={i} puesta={destino === k} onPress={() => setDestino(k)} />)}</View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{r.listas.slice(0, 24).map((l, i) => <Carta key={i} carta={l.carta} ancho={62} />)}</View>
      {r.perdidas.length > 0 && <View style={{ padding: 14, borderRadius: 20, gap: 6, backgroundColor: t.caja }}><Texto tipo="fuerte">No encontradas</Texto>{r.perdidas.slice(0, 12).map((p, i) => <Texto key={i} tipo="chico" color="medio" numberOfLines={1}>{p.entrada?.nombre || p.entrada?.numero || '—'} · {p.motivo}</Texto>)}</View>}
      <Boton texto={estado || 'Guardarlas'} icono={estado ? null : 'check'} desactivado={Boolean(estado) || !r.listas.length} onPress={guardar} /><Boton suave texto="Elegir otro fichero" onPress={() => setR(null)} desactivado={Boolean(estado)} /></>}</ScrollView></Seccion>
}
// ── La imagen de tu colección: se ve como va a salir y se comparte ──
const FONDOS = [['#5a2c8a', '#1b1140'], ['#1f5a7c', '#0b1d2a'], ['#1f8f60', '#0b2a1e'], ['#a5472a', '#2e120a'], ['#22303c', '#0b1219']]
export function ImagenDeColeccion({ navigation }) {
  const { width } = useWindowDimensions(); const ref = useRef(null); const v = usarValor(); const { data: mejores } = usarMejores(9); const { perfil } = usarSesion(); const [oculto] = usarOculto(); const [euro, setEuro] = useState(!oculto); const [f, setF] = useState(0); const [va, setVa] = useState(false)
  titulo(navigation, 'Tu colección, en una imagen'); const W = Math.min(width - 64, 340), H = Math.round(W * 1.6), c = Math.floor((W - 48 - 16) / 3)
  const mandar = async () => { setVa(true); try { await compartirVista(ref, 'mi-coleccion') } catch (e) { avisar('No se ha podido compartir', 'error') } setVa(false) }
  return <Seccion value="Colección"><ScrollView contentContainerStyle={{ alignItems: 'center', gap: 18, paddingBottom: 50 }}>
    <View ref={ref} collapsable={false} style={{ width: W, height: H, borderRadius: 26, overflow: 'hidden', padding: 24, justifyContent: 'space-between', backgroundColor: FONDOS[f][1] }}><LinearGradient colors={FONDOS[f]} style={{ position: 'absolute', inset: 0 }} /><View><Texto tipo="titulo" color="#fff">La colección de {nombreDe(perfil)}</Texto><Texto tipo="cifra" color="#fff">{euro && v.total != null ? euros(v.total) : `${num(v.ultima?.copias)} cartas`}</Texto></View><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{(mejores || []).slice(0, 9).map((x) => <Carta key={x.l.id} carta={x.carta} ancho={c} />)}</View><Texto tipo="fuerte" color="rgba(255,255,255,.75)" centro>pokedoc.es</Texto></View>
    <View style={{ flexDirection: 'row', gap: 12 }}>{FONDOS.map(([k], i) => <Toque key={k} accessibilityLabel="Fondo" vibra="toque" onPress={() => setF(i)} estilo={{ width: 44, height: 44, borderRadius: 22, backgroundColor: k, borderWidth: f === i ? 3 : 0, borderColor: '#fff' }} />)}</View>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Texto tipo="fuerte">Con lo que vale</Texto><Switch value={euro} onValueChange={setEuro} trackColor={{ true: '#0b8a60' }} thumbColor="#fff" /></View>
    <Boton texto={va ? 'Un momento…' : 'Compartir'} icono="share" desactivado={va || !mejores} onPress={mandar} estilo={{ minWidth: 220 }} />
  </ScrollView></Seccion>
}

// ── El informe en PDF: lo que tienes y lo que vale, para el seguro o para ti ──
export async function informeDeColeccion(yo, nombre) {
  const lineas = await D.lineasDeTodo(yo); if (!lineas.length) throw new Error('Tu colección está vacía')
  const [C, P] = await Promise.all([D.cartasPorClaves(lineas), D.preciosGuardados([...new Set(lineas.map((l) => l.card_id))])])
  const F = filasDelInforme(lineas, { cartaDe: (l) => C.get(D.claveDeLineaEnMercado(l)), valorDe: (l) => valorDeCopia(l, P), nombreDe: nombreDeCarta }); const c = cifrasDe(F)
  const G = '#52717f', hoy = new Date().toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })
  const una = [{ caja: 1, x: 0, y: 0, ancho: 595, alto: 118, color: '#0d1b2a' }, { texto: `La colección de ${nombre}`, x: 40, y: 58, t: 24, gordo: 1, color: '#ffffff' }, { texto: `PokeDoc · ${hoy}`, x: 40, y: 84, t: 11, color: '#a9c3cf' },
    ...[[euros(c.valor), 'valor de mercado'], [num(c.copias), 'cartas'], [num(c.distintas), 'distintas'], [num(c.expansiones), 'expansiones']].flatMap(([a, b], i) => [{ texto: a, x: 40 + i * 135, y: 170, t: 19, gordo: 1 }, { texto: b, x: 40 + i * 135, y: 188, t: 10, color: G }]), { texto: 'Por expansión', x: 40, y: 240, t: 14, gordo: 1 }]
  const E = porExpansion(F, 22), mx = Math.max(1, E[0]?.valor || 1)
  E.forEach((e, i) => { const y = 266 + i * 23; una.push({ texto: cortar(e.set, 10, 200), x: 40, y, t: 10 }, { caja: 1, x: 250, y: y - 9, ancho: Math.max(2, Math.round((e.valor / mx) * 210)), alto: 11, color: '#e4b44a' }, { texto: euros(e.valor), x: 555, y, t: 10, gordo: 1, fin: 1 }) })
  const H = [una], N = 44
  for (let k = 0; k < F.length; k += N) { const h = [{ caja: 1, x: 32, y: 36, ancho: 531, alto: 20, color: '#eef3f5' }, ...[['Carta', 40], ['Expansión', 220], ['N.º', 382], ['Idioma', 420], ['Estado', 460]].map(([x, a]) => ({ texto: x, x: a, y: 50, t: 9, gordo: 1 })), { texto: 'Vale', x: 555, y: 50, t: 9, gordo: 1, fin: 1 }]; F.slice(k, k + N).forEach((f, i) => { const y = 72 + i * 16.5; h.push({ texto: cortar(`${f.copias > 1 ? `${f.copias}× ` : ''}${f.nombre}`, 9, 172), x: 40, y, t: 9 }, { texto: cortar(f.set, 9, 155), x: 220, y, t: 9, color: G }, { texto: f.numero, x: 382, y, t: 9 }, { texto: f.idioma, x: 420, y, t: 9 }, { texto: cortar(f.estado, 9, 40), x: 460, y, t: 9 }, { texto: f.valor ? euros(f.valor) : '-', x: 555, y, t: 9, fin: 1 }) }); h.push({ texto: `${H.length + 1}`, x: 555, y: 820, t: 9, color: G, fin: 1 }); H.push(h) }
  await compartirFichero('mi-coleccion-pokedoc.pdf', hacerPdf(H), 'application/pdf')
}
// ── Lo que se ajusta de tu colección ──
export function AjustesColeccion({ navigation }) {
  const yo = usarYo(); const t = usarTema(); const { perfil } = usarSesion(); const [oculto, ocultar] = usarOculto(); titulo(navigation, 'Tu colección')
  const q = useQuery({ queryKey: ['coleccion-publica', yo], enabled: Boolean(yo), queryFn: async () => lanzar(await supabase.from('user_profiles').select('coleccion_publica').eq('id', yo).single()).coleccion_publica ?? false }); const qc = useQueryClient()
  const poner = async (v) => { qc.setQueryData(['coleccion-publica', yo], v); try { await D.ponerPublica(yo, v); vibrar() } catch (e) { qc.setQueryData(['coleccion-publica', yo], !v); avisar(e.message, 'error') } }
  const fila = (icono, x, debajo, v, f) => <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginHorizontal: M, padding: 16, borderRadius: 22, backgroundColor: t.caja }}><Icono nombre={icono} tamano={24} color="medio" /><View style={{ flex: 1 }}><Texto tipo="fuerte">{x}</Texto><Texto tipo="chico" color="medio">{debajo}</Texto></View><Switch value={v} onValueChange={f} trackColor={{ true: '#0b8a60' }} thumbColor="#fff" /></View>
  return <Seccion value="Colección"><ScrollView contentContainerStyle={{ gap: 12, paddingVertical: 8 }}>{fila('globe', 'Colección pública', q.data ? `La ve cualquiera en tu perfil${perfil?.username ? `, @${perfil.username}` : ''}` : 'Solo la ves tú', Boolean(q.data), poner)}{fila('eyeOff', 'Ocultar lo que vale', 'Solo en este móvil', oculto, ocultar)}</ScrollView></Seccion>
}
// ── Un producto sellado ──

// ── La colección de otra persona, si la deja ver ──
// La colección de otra persona, y frente a la tuya (1684): lo que tiene y te falta, lo que tenéis los dos y lo que solo tú.
export function SuColeccion({ route, navigation }) {
  const { id, nombre } = route.params; const { width } = useWindowDimensions(); const w = anchoDe(width, 3); titulo(navigation, nombre); const [orden, setOrden] = usarRecordado('orden-suya', 'nuevas', ['nuevas', 'caras']); const [ver, setVer] = useState(route.params.ver || 'todas')
  const yo = usarYo(); const mias = usarLineas(), comparo = Boolean(yo && yo !== id && mias.data?.length)
  const s = useQuery({ queryKey: ['su-coleccion', id], queryFn: () => D.lineasDeTodo(id) })
  const F = useMemo(() => (comparo && s.data ? frenteAFrente(s.data, mias.data) : null), [comparo, s.data, mias.data])
  const lineas = !F || ver === 'todas' ? s.data : F[ver]
  const q = useQuery({ queryKey: ['su-coleccion-cartas', id, ver, lineas?.length], enabled: Boolean(lineas?.length), placeholderData: (z) => z, queryFn: async () => { const [C, P] = await Promise.all([D.cartasPorClaves(lineas), D.preciosGuardados([...new Set(lineas.map((l) => l.card_id))])]); return lineas.map((l) => ({ l, carta: C.get(D.claveDeLineaEnMercado(l)), v: valorDeCopia({ ...l, cantidad: 1 }, P) || 0 })).filter((x) => x.carta) } })
  const L = useMemo(() => (!lineas?.length ? [] : orden === 'caras' ? [...(q.data || [])].sort((a, b) => b.v - a.v) : q.data || []), [q.data, orden, lineas?.length])
  const Q = [['todas', 'Todas', s.data?.length], ['faltan', 'Te faltan', F?.faltan.length, 'heart', '#f16da4'], ['dos', 'Las dos', F?.dos.length, 'checkCircle', '#34b67f'], ['solo', 'Solo tú', F?.solo.length, 'star', '#e4b44a']]
  const t = usarTema()
  return <Seccion value="Colección"><Vecinas L={L.map((x) => x.carta)}><FlashList data={L} numColumns={3} keyExtractor={(x, i) => String(x.l.id || i)} contentContainerStyle={{ paddingLeft: M, paddingRight: M - 10, paddingBottom: 50 }} ListHeaderComponent={s.data?.length ? <View style={{ gap: 12, paddingBottom: 14 }}>
    {F && <View style={{ flexDirection: 'row', gap: 8, paddingRight: 10 }}>{Q.slice(1).map(([k, x, n, i, c]) => <Toque key={k} vibra="toque" accessibilityState={{ selected: ver === k }} accessibilityLabel={`${x}: ${n}`} onPress={() => setVer(ver === k ? 'todas' : k)} estilo={{ flex: 1, height: 104, borderRadius: 22, alignItems: 'center', justifyContent: 'center', gap: 5, backgroundColor: ver === k ? `${c}38` : t.caja, borderWidth: 2, borderColor: ver === k ? c : 'transparent' }}><Icono nombre={i} tamano={22} color={c} /><Texto tipo="grande">{num(n)}</Texto><Texto tipo="nota" color="medio">{x}</Texto></Toque>)}</View>}
    <View style={{ flexDirection: 'row', gap: 8 }}><Ficha texto="Lo último" icono="clock" puesta={orden === 'nuevas'} onPress={() => setOrden('nuevas')} /><Ficha texto="Lo que más vale" icono="trendingUp" puesta={orden === 'caras'} onPress={() => setOrden('caras')} /></View></View> : null}
    ListEmptyComponent={s.isError || q.isError ? <Fallo reintentar={() => { s.refetch(); q.refetch() }} /> : s.isPending || (lineas?.length && q.isPending) ? <Siluetas n={5} alto={140} /> : ver === 'todas' ? <Vacio icono="lock" titulo="No la enseña" texto="Su colección es privada o está vacía." /> : <Vacio icono="cards" titulo={{ faltan: 'No te falta ninguna de las suyas', dos: 'Aún no coincidís en ninguna', solo: 'Tiene todas las tuyas' }[ver]} />} renderItem={({ item: x }) => <View style={{ paddingRight: 10, paddingBottom: 14 }}><CartaConPrecio carta={x.carta} ancho={w} precio={x.v} n={x.l.cantidad > 1 ? x.l.cantidad : 0} /></View>} /></Vecinas></Seccion>
}
