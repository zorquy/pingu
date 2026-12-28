// EL PANEL DE LA TIENDA: cuánto llevas, qué te toca, las ventas, el cajón y las cifras.
import { useState } from 'react'
import { ScrollView, View, useWindowDimensions } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { LinearGradient } from 'expo-linear-gradient'
import { usarParte } from '../navegacion'
import { M, usarAcento, usarTema } from '../base/tema'
import { usarSesion, usarYo } from '../base/sesion'
import { guardarPreferencia, leerPreferencia } from '../base/preferencias'
import { supabase } from '../base/supabase'
import { usarOculto } from '../datos/oculto'
import { Ojo } from '../piezas/Ojo'
import { Boton, Fallo, Siluetas, Vacio } from '../piezas/base'
import { Cifras as FilaDeCifras, anchoDe, num as miles } from '../piezas/bloques'
import { Deslizable } from '../piezas/Deslizable'
import { Grafica } from '../piezas/Grafica'
import { Hoja } from '../piezas/Hoja'
import { Icono } from '../piezas/Icono'
import { Texto } from '../piezas/Texto'
import { Tirar } from '../piezas/Tirar'
import { Toque, vibrar } from '../piezas/Toque'
import { comparacion } from '../../../js/tiendas-puro.js'
import { conDibujo, pedirFiltro, quitarProblema, releer, usarBuscan, usarCaja, usarCifras, usarFicha, usarHacer, usarHoy, usarPendientes, usarPlan, usarProblemas, usarCompras, usarVentas } from './datos'
import { AZUL, CampoDePrecio, Dibujo, E, LineaDe, ORO, PAGO, ROJO, ROSA, Segmento, Titulo, VERDE, dia, hora, nombreDeLinea, setDeLinea } from './piezas'
import { Recibo } from './Recibo'

const PERIODOS = [['hoy', 'Hoy'], ['semana', 'Semana'], ['mes', 'Mes'], ['anio', 'Año']]
const irA = (nav, s, id, filtros) => { if (filtros) pedirFiltro(filtros); nav.navigate('Secciones', { screen: s, params: { parte: { id, en: Date.now() } } }, { pop: true }) }

function Barras({ serie, paso, ancho }) {
  const t = usarTema(); const a = usarAcento(); const [toca, setToca] = useState(null)
  // De hoy, solo las horas con vida: de 9 a 21, y las de fuera si hubo algo.
  const S = paso === 'hour' ? serie.filter((s) => { const h = Number(String(s.t).slice(11, 13)); return (h >= 9 && h <= 21) || Number(s.importe) > 0 }) : serie
  const mx = Math.max(1, ...S.map((s) => Number(s.importe) || 0)); const w = Math.max(6, (ancho - (S.length - 1) * 5) / S.length)
  const rotulo = (s) => (paso === 'hour' ? `${Number(String(s.t).slice(11, 13))}h` : paso === 'month' ? ['E', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'][Number(String(s.t).slice(5, 7)) - 1] : String(Number(String(s.t).slice(8, 10))))
  const cada = Math.ceil(S.length / 8)
  return <View><View style={{ height: 22, justifyContent: 'center' }}>{toca != null && S[toca] && <Texto tipo="chico" color="medio" centro>{rotulo(S[toca])} · {E(S[toca].importe)}</Texto>}</View>
    <View style={{ height: 106, flexDirection: 'row', alignItems: 'flex-end', gap: 5 }}>{S.map((s, i) => { const v = Number(s.importe) || 0, si = toca === i || (toca == null && v === mx && v > 0); return <Toque key={s.t} accessibilityLabel={`${rotulo(s)}: ${E(v)}`} onPress={() => { vibrar(); setToca(toca === i ? null : i) }} estilo={{ width: w, height: '100%', justifyContent: 'flex-end', alignItems: 'center', gap: 5 }}><LinearGradient colors={si ? [a.color, '#1e8f88'] : t.oscuro ? ['#24565c', '#1a3a42'] : ['#b9dcd9', '#d8ebe9']} style={{ width: '100%', height: Math.max(5, (v / mx) * 82), borderRadius: Math.min(7, w / 2) }} /><Texto tipo="nota" color="tenue" numberOfLines={1} maxFontSizeMultiplier={1} estilo={{ fontSize: 11, height: 16, width: 30, textAlign: 'center' }}>{i % cada === 0 ? rotulo(s) : ' '}</Texto></Toque> })}</View></View>
}
export function Hoy() {
  const p = usarParte('hoy'); const nav = useNavigation(); const t = usarTema(); const { width } = useWindowDimensions(); const [oculto] = usarOculto()
  const [per, setPer] = useState('hoy'); const q = usarHoy(per); const pend = usarPendientes(); const caja = usarCaja('hoy'); const plan = usarPlan().data; const prob = usarProblemas().data || []
  if (q.isError && !q.data) return <Fallo reintentar={q.refetch} />
  // Contra un día sin ventas no hay con qué comparar: «▲ Nada ayer» no decía nada.
  const d = q.data, c = d && d.anterior?.importe > 0 ? comparacion(d.actual.importe, d.anterior.importe, q.p.frente) : null; const X = oculto ? () => '••••' : E
  const T = pend.data || {}; const toca = [T.ofertas > 0 && ['tag', T.ofertas, T.ofertas === 1 ? 'oferta por responder' : 'ofertas por responder', ROSA, () => irA(nav, 'Pedidos', 'ofertas')], T.fotos > 0 && ['camera', T.fotos, T.fotos === 1 ? 'te pide fotos' : 'te piden fotos', ROSA, () => irA(nav, 'Pedidos', 'ofertas')], T.reservas > 0 && ['calendar', T.reservas, T.reservas === 1 ? 'reservada' : 'reservadas', AZUL, () => irA(nav, 'Pedidos', 'reservas')], T.porPoner > 0 && ['package', T.porPoner, T.porPoner === 1 ? 'carta sin precio' : 'cartas sin precio', ORO, () => irA(nav, 'Stock', 'porponer')], T.lotes > 0 && ['layers', T.lotes, T.lotes === 1 ? 'lote por desglosar' : 'lotes por desglosar', ORO, () => nav.navigate('LotesDeTienda')]].filter(Boolean)
  const avisos = d ? [['debajo', 'por debajo de mercado', ORO, { contra: ['debajo'] }], ['pierden', 'con pérdida', ROJO, { margen: ['pierdes'] }], ['viejas', 'llevan más de 90 días', AZUL, { dias: ['90+'] }], ['agotadas', 'agotadas', '#94adb8', { unidades: ['agotadas'] }]].filter(([k]) => d.avisos?.[k] > 0) : []
  const M_ = caja.data?.cuenta.metodos || {}, usados = Object.entries(M_).filter(([, m]) => m.entra > 0)
  return <ScrollView {...p} contentContainerStyle={{ paddingBottom: p.abajo }} refreshControl={<Tirar onRefresh={releer} />}>
    {!d ? <Siluetas n={5} alto={90} /> : <>
      {toca.length > 0 && <><Titulo x="Te toca" arriba={6} /><View style={{ marginHorizontal: M, marginBottom: 22, borderRadius: 24, backgroundColor: t.caja, overflow: 'hidden' }}>{toca.map(([i, n, x, k, f], z) => <Toque key={x} vibra="toque" hunde={0.985} onPress={f} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 62, paddingHorizontal: 14, borderTopWidth: z ? 1 : 0, borderColor: t.raya }}><View style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: `${k}2b` }}><Icono nombre={i} tamano={20} color={t.oscuro ? k : 'texto'} /></View><Texto estilo={{ flex: 1 }}><Texto tipo="fuerte">{n}</Texto> {x}</Texto><Icono nombre="chevronRight" tamano={18} color="tenue" /></Toque>)}</View></>}
      <View style={{ paddingHorizontal: M }}>
        <Texto tipo="chico" color="medio">{per === 'hoy' ? 'Vendido hoy' : per === 'semana' ? 'Vendido en 7 días' : per === 'mes' ? 'Vendido este mes' : 'Vendido este año'}</Texto>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Texto tipo="cifra" adjustsFontSizeToFit numberOfLines={1} estilo={{ flex: 1 }}>{oculto ? '••••' : E(d.actual.importe)}</Texto><Ojo /></View>
        <Texto tipo="chico" color={c?.sube === false ? 'mal' : c?.sube ? 'bien' : 'medio'} estilo={{ fontFamily: 'Inter_600SemiBold' }}>{[c ? `${c.sube ? '▲ ' : c.sube === false ? '▼ ' : ''}${c.texto.replace(/^[+−]/, '')}` : `${d.actual.ventas} ${d.actual.ventas === 1 ? 'venta' : 'ventas'}`, d.actual.beneficio != null && `${d.actual.beneficio < 0 ? 'pierdes' : 'ganas'} ${X(Math.abs(d.actual.beneficio))}`].filter(Boolean).join(' · ')}</Texto>
        {d.actual.ventas > 0 && <Barras serie={d.serie || []} paso={q.p.paso} ancho={width - 2 * M} />}
        <Segmento opciones={PERIODOS} elegida={per} alElegir={setPer} estilo={{ marginTop: 12 }} />
      </View>
      <View style={{ height: 16 }} /><PrimerosPasos lineas={d.stock.lineas} />
      {prob.map((x) => <View key={x.en} style={{ margin: M, marginBottom: 0, padding: 14, borderRadius: 22, gap: 10, backgroundColor: 'rgba(248,113,113,.18)' }}><View style={{ flexDirection: 'row', gap: 12 }}><Icono nombre="alertTriangle" color="mal" /><View style={{ flex: 1, gap: 3 }}><Texto tipo="fuerte">Una venta de {E(x.total)} no ha entrado</Texto><Texto tipo="chico" color="medio">{x.nombres.join(', ')}. {x.por}</Texto></View></View><Boton suave texto="Ya lo he mirado" onPress={() => quitarProblema(x.en)} /></View>)}
      <Titulo x="Caja de hoy" onPress={() => nav.navigate('CajaDeTienda')} />
      <Toque hunde={0.985} onPress={() => nav.navigate('CajaDeTienda')} estilo={{ marginHorizontal: M, padding: 16, borderRadius: 22, backgroundColor: t.caja, gap: 12 }}>{usados.length ? <><View style={{ flexDirection: 'row', height: 12, borderRadius: 6, overflow: 'hidden', gap: 3 }}>{usados.map(([k, m]) => <View key={k} style={{ flex: m.entra, backgroundColor: PAGO[k]?.[2] || PAGO.sin[2] }} />)}</View><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 18, rowGap: 10 }}>{usados.map(([k, m]) => <View key={k} style={{ gap: 1 }}><View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}><View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: PAGO[k]?.[2] }} /><Texto tipo="nota" color="medio">{PAGO[k]?.[1] || k}</Texto></View><Texto tipo="fuerte">{X(m.entra)}</Texto></View>)}</View></> : <Texto color="medio">Aún no has cobrado nada hoy.</Texto>}</Toque>
      {avisos.length > 0 && <><Titulo x="Para mirar" /><View style={{ marginHorizontal: M, borderRadius: 22, backgroundColor: t.caja, overflow: 'hidden' }}>{avisos.map(([k, x, col, f], i) => <Toque key={k} vibra="toque" hunde={0.985} onPress={() => irA(nav, 'Stock', 'stock', f)} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingHorizontal: 16, borderTopWidth: i ? 1 : 0, borderColor: t.raya }}><View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: col }} /><Texto estilo={{ flex: 1 }}><Texto tipo="fuerte">{d.avisos[k]}</Texto> {x}</Texto><Icono nombre="chevronRight" tamano={18} color="tenue" /></Toque>)}</View></>}
      {d.demanda?.length > 0 && <Demanda L={d.demanda} />}
      <Titulo x="Tu stock" onPress={() => irA(nav, 'Stock', 'stock')} />
      <FilaDeCifras datos={[[oculto ? '••••' : E(Math.round(d.stock.valor)), 'a tu precio'], [miles(d.stock.unidades), 'unidades'], [miles(d.visitas?.actual), 'visitas']]} />
      {plan && plan.plan && <Texto tipo="nota" color="tenue" centro estilo={{ marginTop: 22, paddingHorizontal: 40 }}>{plan.prueba_hasta && new Date(plan.prueba_hasta) > new Date() ? `Lo tienes todo abierto hasta el ${new Date(plan.prueba_hasta).toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })}` : ''}</Texto>}
    </>}
  </ScrollView>
}
// Los primeros días: tres pasos, y desaparece al darlos (o al decir que luego).
const HASTA = 10, CLAVE_PASOS = 'pd-tienda-pasos'
function PrimerosPasos({ lineas }) {
  const t = usarTema(); const a = usarAcento(); const nav = useNavigation(); const { perfil } = usarSesion(); const f = usarFicha(); const [fuera, setFuera] = useState(() => leerPreferencia(CLAVE_PASOS)); const visto = leerPreferencia('pd-tienda-qr') === '1'
  const P = [[Boolean(perfil?.avatar_url && f.data?.ciudad), 'camera', 'Tu logo y tu ciudad', 'Para que te reconozcan', () => nav.navigate('DatosDeTienda')], [lineas >= HASTA, 'cards', 'Mete tus primeras cartas', `Llevas ${lineas} de ${HASTA}`, () => nav.navigate('EntrarStock')], [visto, 'qrcode', 'Pon tu QR en la mesa', 'La gente ve tu stock en su móvil', () => { guardarPreferencia('pd-tienda-qr', '1'); nav.navigate('QRGrande') }]]
  if (fuera === '1' || !f.data || P.every(([si]) => si)) return null
  const siguiente = P.find(([si]) => !si), van = P.filter(([si]) => si).length
  return <View style={{ marginHorizontal: M, borderRadius: 24, backgroundColor: t.caja, flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14 }}><View style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: `${a.color}2b` }}><Icono nombre={siguiente[1]} tamano={21} color={a.color} /></View>
    <Toque hunde={0.985} vibra="toque" onPress={siguiente[4]} estilo={{ flex: 1, gap: 6 }}><Texto tipo="nota" color="medio">Primeros pasos · {van} de 3</Texto><Texto tipo="fuerte">{siguiente[2]}</Texto><View style={{ flexDirection: 'row', gap: 4 }}>{P.map((x, n) => <View key={n} style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: n < van ? a.color : t.cajaAlta }} />)}</View></Toque>
    <Toque accessibilityLabel="Luego" onPress={() => { guardarPreferencia(CLAVE_PASOS, '1'); setFuera('1') }} estilo={{ padding: 8 }}><Icono nombre="x" tamano={18} color="medio" /></Toque></View>
}
// Lo que tienes y alguien busca: cuántos, nunca quiénes.
function Demanda({ L }) {
  const t = usarTema(); const a = usarAcento(); const [C, setC] = useState(null); const [hechas, setHechas] = useState({})
  if (!C) { setC(L.map((x) => ({ ...x, carta: null }))); conDibujo(L).then(setC, () => {}) }
  const avisarles = usarHacer(async (x) => { const r = await supabase.rpc('tienda_avisar', { p_card: x.card_id, p_market: x.market }); if (r.error) throw r.error; return r.data }, () => 'Avisadas: les llega a la campanita')
  return <><Titulo x="Lo buscan y lo tienes" /><Deslizable contentContainerStyle={{ gap: 12, paddingHorizontal: M }}>{(C || []).map((x) => <View key={`${x.card_id}${x.market}`} style={{ width: 104, gap: 7 }}>{x.carta ? <Dibujo x={x} ancho={104} /> : <View style={{ width: 104, height: 145, borderRadius: 7, backgroundColor: t.caja }} />}<Texto tipo="chico" color="medio" numberOfLines={1}>{x.quieren} la {x.quieren === 1 ? 'busca' : 'buscan'}</Texto><Toque vibra="toque" disabled={hechas[x.card_id]} onPress={() => { setHechas({ ...hechas, [x.card_id]: true }); avisarles.mutate(x) }} estilo={{ height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: hechas[x.card_id] ? t.caja : `${a.color}2e` }}><Texto tipo="chico" color={hechas[x.card_id] ? 'medio' : a.color} estilo={{ fontFamily: 'Inter_600SemiBold' }}>{hechas[x.card_id] ? 'Avisadas' : 'Avisarles'}</Texto></Toque></View>)}</Deslizable></>
}

const PER_VENTAS = [['hoy', 'Hoy'], ['semana', '7 días'], ['mes', 'Mes'], ['anio', 'Año'], ['todo', 'Todo']]
export function Ventas() {
  const p = usarParte('ventas'); const t = usarTema(); const [per, setPer] = useState('mes'); const [que, setQue] = useState('ventas'); const deC = que === 'compras'; const qv = usarVentas(per), qc = usarCompras(per, deC); const q = deC ? qc : qv; const [abre, setAbre] = useState(null)
  if (q.isError && !q.data) return <Fallo reintentar={q.refetch} />
  const s = q.data?.sumas; let antes = ''
  return <ScrollView {...p} contentContainerStyle={{ paddingBottom: p.abajo, paddingTop: 6 }} refreshControl={<Tirar onRefresh={releer} />}>
    <Segmento opciones={[['ventas', 'Vendido'], ['compras', 'Comprado']]} elegida={que} alElegir={(x) => { setAbre(null); setQue(x) }} estilo={{ marginHorizontal: M, marginBottom: 10 }} />
    <Segmento opciones={PER_VENTAS} elegida={per} alElegir={setPer} estilo={{ marginHorizontal: M }} />
    {!q.data ? <Siluetas n={7} /> : <>
      <FilaDeCifras estilo={{ marginTop: 14 }} datos={deC ? [[E(s.importe), 'pagado'], [String(q.data.tickets.length), q.data.tickets.length === 1 ? 'compra' : 'compras'], [s.cm > 0 ? `${Math.round((100 * s.importe_con_cm) / s.cm)} %` : '—', 'de su valor']] : [[E(s.importe), 'vendido'], [String(q.data.tickets.length), q.data.tickets.length === 1 ? 'venta' : 'ventas'], [E(s.beneficio), 'ganado', null]]} />
      {q.data.tickets.length ? q.data.tickets.map((x) => { const d = dia(x.el), cab = d !== antes; antes = d; const n = x.filas.reduce((a, f) => a + f.unidades, 0), total = x.filas.reduce((a, f) => a + f.unidades * Number(f.precio), 0); return <View key={x.ticket}>{cab && <Titulo x={d.charAt(0).toUpperCase() + d.slice(1)} />}<Toque hunde={0.985} onPress={() => setAbre(x)} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 74, marginHorizontal: M, borderBottomWidth: 1, borderColor: t.raya }}><View style={{ width: 62, flexDirection: 'row' }}>{x.filas.slice(0, 3).map((f, i) => <View key={f.id} style={{ marginLeft: i ? -30 : 0 }}><Dibujo x={f} ancho={42} /></View>)}</View><View style={{ flex: 1, gap: 3 }}><Texto tipo="fuerte" numberOfLines={1}>{x.filas.length === 1 ? nombreDeLinea(x.filas[0]) : `${n} cartas`}</Texto><View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Icono nombre={(PAGO[x.pago] || PAGO.sin)[0]} tamano={15} color="medio" /><Texto tipo="chico" color="medio">{hora(x.el)}{x.donde && x.donde !== 'mostrador' ? ` · ${{ cardmarket: 'Cardmarket', evento: 'Evento', pokedoc: 'PokeDoc', otro: 'Otro' }[x.donde] || x.donde}` : ''}</Texto></View></View><Texto tipo="titulo">{E(total)}</Texto></Toque></View> }) : <Vacio icono="receipt" titulo={deC ? 'Aún no has comprado nada aquí' : 'Aún no hay ventas aquí'} texto={deC ? 'Lo que compres en el mostrador sale en esta lista.' : 'Las del mostrador y las de PokeDoc salen en esta lista.'} />}</>}
    <LaVenta x={abre} compra={deC} cerrar={() => setAbre(null)} />
  </ScrollView>
}
// Una venta, o una compra (`compra`): lo que llevaba y deshacerla.
export function LaVenta({ x, cerrar, compra }) {
  const [u, setU] = useState(null); if (x && x !== u) setU(x); const v = x || u; const [seguro, setSeguro] = useState(false); const [recibo, setRecibo] = useState(null)
  const deshacer = usarHacer(async () => { const r = await supabase.rpc(compra ? 'tienda_deshacer_compra' : 'tienda_deshacer_venta', { p_ticket: v.ticket }); if (r.error) throw r.error; return r.data }, () => (compra ? 'Deshecha: sale de tu stock' : 'Deshecha: vuelve a tu stock'))
  if (!v) return null
  const total = v.filas.reduce((a, f) => a + f.unidades * Number(f.precio), 0), ben = !compra && v.filas.every((f) => f.coste != null) ? v.filas.reduce((a, f) => a + f.unidades * (Number(f.precio) - Number(f.coste)), 0) : null
  return <><Hoja abierta={Boolean(x) && !recibo} alCerrar={() => { setSeguro(false); cerrar() }} titulo={`${E(total)} · ${dia(v.el)}, ${hora(v.el)}`} pie={<View style={{ flexDirection: 'row', gap: 10 }}><Boton suave icono="refreshCw" texto={seguro ? 'Sí, deshacer' : 'Deshacer'} color={seguro ? '#b42828' : undefined} tinta={seguro ? '#fff' : undefined} onPress={() => { if (!seguro) return setSeguro(true); setSeguro(false); cerrar(); deshacer.mutate() }} estilo={{ flex: 1 }} />{!compra && <Boton icono="receipt" texto="Recibo" onPress={() => setRecibo(v)} estilo={{ flex: 1 }} />}</View>}>
    <View>{v.filas.map((f) => <LineaDe key={f.id} x={{ ...f, unidades: 1 }} debajo={setDeLinea(f)} derecha={<View style={{ alignItems: 'flex-end' }}><Texto tipo="fuerte">{E(f.precio)}</Texto>{f.unidades > 1 && <Texto tipo="nota" color="medio">×{f.unidades}</Texto>}</View>} />)}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: M }}><Icono nombre={(PAGO[v.pago] || PAGO.sin)[0]} tamano={19} color="medio" /><Texto color="medio" estilo={{ flex: 1 }}>{(PAGO[v.pago] || PAGO.sin)[1]}</Texto>{ben != null && <Texto tipo="fuerte" color={ben < 0 ? 'mal' : 'bien'}>{ben < 0 ? 'Pierdes' : 'Ganas'} {E(Math.abs(ben))}</Texto>}</View></View>
  </Hoja><Recibo venta={recibo} cerrar={() => setRecibo(null)} /></>
}

export function Caja() {
  const p = usarParte('caja'); const t = usarTema(); const yo = usarYo(); const q = usarCaja('hoy'); const v = usarVentas('hoy'); const [abre, setAbre] = useState(null); const [contar, setContar] = useState(false); const [n, setN] = useState(null)
  const cerrar = usarHacer(async (contado) => { const h = new Date(); const d = `${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, '0')}-${String(h.getDate()).padStart(2, '0')}`; const r = await supabase.from('tienda_cajas').upsert({ tienda_id: yo, dia: d, esperado: q.data.cuenta.efectivo, contado }, { onConflict: 'tienda_id,dia' }); if (r.error) throw r.error; return contado }, (c) => { const x = Math.round((c - q.data.cuenta.efectivo) * 100) / 100; return x ? `Caja cerrada. ${x > 0 ? `Sobran ${E(x)}` : `Faltan ${E(-x)}`}` : 'Caja cerrada: cuadra' })
  if (q.isError && !q.data) return <Fallo reintentar={q.refetch} />
  if (!q.data) return <Siluetas n={5} alto={100} />
  const c = q.data.cuenta, ef = c.metodos.efectivo || { entra: 0, sale: 0 }; const T = v.data?.tickets || []
  return <ScrollView {...p} contentContainerStyle={{ paddingBottom: p.abajo, paddingTop: 6 }} refreshControl={<Tirar onRefresh={releer} />}>
    <LinearGradient colors={['#0f5b54', '#14323a']} style={{ marginHorizontal: M, borderRadius: 28, padding: 20, gap: 4 }}><Texto tipo="chico" color="rgba(255,255,255,.85)">En el cajón debería haber</Texto><Texto tipo="cifra" color="#fff" numberOfLines={1} adjustsFontSizeToFit>{E(c.efectivo)}</Texto><Texto tipo="chico" color="rgba(255,255,255,.85)">{E(ef.entra)} que entraron − {E(ef.sale)} que pagaste</Texto>
      <Toque vibra="toque" onPress={() => { setN(null); setContar(true) }} estilo={{ marginTop: 14, height: 50, borderRadius: 25, flexDirection: 'row', gap: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,.18)' }}><Icono nombre="check" tamano={19} color="#fff" /><Texto tipo="boton" color="#fff">Contar y cerrar la caja</Texto></Toque></LinearGradient>
    <FilaDeCifras estilo={{ marginTop: 14 }} datos={[[E(c.vendido), `${c.ventas} ${c.ventas === 1 ? 'venta' : 'ventas'}`], [E(c.comprado), `${c.compras} ${c.compras === 1 ? 'compra' : 'compras'}`], [E(c.ganado), 'ganado']]} />
    {Object.keys(c.metodos).length > 0 && <><Titulo x="Por dónde ha entrado" /><View style={{ marginHorizontal: M, borderRadius: 22, backgroundColor: t.caja }}>{Object.entries(c.metodos).map(([k, m], i) => <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 54, paddingHorizontal: 16, borderTopWidth: i ? 1 : 0, borderColor: t.raya }}><Icono nombre={(PAGO[k] || PAGO.sin)[0]} tamano={21} color={(PAGO[k] || PAGO.sin)[2]} /><Texto estilo={{ flex: 1 }}>{(PAGO[k] || PAGO.sin)[1]}</Texto>{m.sale > 0 && <Texto tipo="chico" color="mal">−{E(m.sale)}</Texto>}{m.entra > 0 && <Texto tipo="fuerte">{E(m.entra)}</Texto>}</View>)}</View></>}
    <Titulo x="Lo de hoy" />
    {T.length ? T.map((x) => <LineaDe key={x.ticket} x={{ ...x.filas[0], unidades: 1 }} debajo={x.filas.length > 1 ? `y ${x.filas.length - 1} más` : undefined} onPress={() => setAbre(x)} derecha={<View style={{ alignItems: 'flex-end', gap: 4 }}><Texto tipo="fuerte">{E(x.filas.reduce((a, f) => a + f.unidades * Number(f.precio), 0))}</Texto><View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}><Icono nombre={(PAGO[x.pago] || PAGO.sin)[0]} tamano={15} color="medio" /><Texto tipo="nota" color="medio">{hora(x.el)}</Texto></View></View>} />) : <Vacio icono="wallet" titulo="Hoy aún no has vendido" />}
    <LaVenta x={abre} cerrar={() => setAbre(null)} />
    <Hoja abierta={contar} alCerrar={() => setContar(false)} titulo="¿Cuánto hay en el cajón?" pie={<Boton ancho icono="check" texto={n == null ? `Cuadra: ${E(c.efectivo)}` : 'Cerrar la caja'} onPress={() => { setContar(false); cerrar.mutate(n ?? c.efectivo) }} />}><View style={{ alignItems: 'center', gap: 12, paddingVertical: 14 }}><CampoDePrecio grande foco valor={n} pista={String(c.efectivo).replace('.', ',')} alCambiar={setN} nombre="Lo que has contado" />{n != null && Math.abs(n - c.efectivo) > 0.004 ? <Texto tipo="fuerte" color={n > c.efectivo ? 'ambar' : 'mal'}>{n > c.efectivo ? 'Sobran' : 'Faltan'} {E(Math.abs(n - c.efectivo))}</Texto> : <Texto color="medio" estilo={{ textAlign: 'center', paddingHorizontal: 32 }}>Debería haber {E(c.efectivo)}, sin contar el cambio con el que empezaste</Texto>}</View></Hoja>
  </ScrollView>
}

export function Cifras() {
  const p = usarParte('cifras'); const t = usarTema(); const { width } = useWindowDimensions(); const [per, setPer] = useState('mes'); const q = usarCifras(per); const b = usarBuscan(); const h = usarHoy(per)
  if (q.isError && !q.data) return <Fallo reintentar={q.refetch} />
  const d = q.data, a = h.data?.actual; const V = (d?.valor || []).filter((x) => x.valor != null).map((x) => ({ dia: x.dia, valor: Number(x.valor) }))
  return <ScrollView {...p} contentContainerStyle={{ paddingBottom: p.abajo, paddingTop: 6 }} refreshControl={<Tirar onRefresh={releer} />}>
    <Segmento opciones={PERIODOS} elegida={per} alElegir={setPer} estilo={{ marginHorizontal: M }} />
    {!d ? <Siluetas n={5} alto={110} /> : <>
      {a && <FilaDeCifras estilo={{ marginTop: 14 }} datos={[[E(a.importe), 'vendido'], [E(a.beneficio ?? 0), 'ganado'], [a.coste > 0 && a.beneficio != null ? `${Math.round((a.beneficio / a.coste) * 100)} %` : '—', 'de margen']]} />}
      {V.length > 1 && <><Titulo x="Lo que vale tu stock" /><View style={{ paddingHorizontal: M }}><Texto tipo="grande">{E(V.at(-1).valor)}</Texto><Grafica puntos={V} ancho={width - 2 * M} alto={130} color={VERDE} suelo={0.1} /></View></>}
      {d.cartas.length > 0 && <><Titulo x="Lo que más vendes" />{d.cartas.map((x, i) => <LineaDe key={i} x={{ ...x, unidades: 1, idioma: null, estado: null }} debajo={setDeLinea(x)} derecha={<View style={{ alignItems: 'flex-end' }}><Texto tipo="fuerte">{E(x.importe)}</Texto><Texto tipo="nota" color="medio">×{x.unidades}</Texto></View>} />)}</>}
      {d.sets?.length > 0 && <><Titulo x="Por expansión" /><View style={{ marginHorizontal: M, gap: 12 }}>{d.sets.map((s) => <View key={`${s.set_id}${s.market}`} style={{ gap: 6 }}><View style={{ flexDirection: 'row' }}><Texto estilo={{ flex: 1 }} numberOfLines={1}>{s.nombre || 'Sellado'}</Texto><Texto tipo="fuerte">{E(s.importe)}</Texto></View><View style={{ height: 8, borderRadius: 4, backgroundColor: t.caja }}><View style={{ height: 8, borderRadius: 4, width: `${Math.max(3, (100 * s.importe) / d.sets[0].importe)}%`, backgroundColor: '#3cc8c0' }} /></View></View>)}</View></>}
      {d.quietas?.lineas > 0 && <><Titulo x="No se mueve" /><Texto tipo="chico" color="medio" estilo={{ marginHorizontal: M, marginBottom: 10 }}>{d.quietas.unidades} {d.quietas.unidades === 1 ? 'unidad' : 'unidades'}, {E(d.quietas.valor)} {d.quietas.unidades === 1 ? 'parada' : 'paradas'} más de 90 días</Texto><Deslizable contentContainerStyle={{ gap: 10, paddingHorizontal: M }}>{d.quietasL.map((x) => <View key={x.id} style={{ width: 88, gap: 6 }}><Dibujo x={x} ancho={88} /><Texto tipo="fuerte">{E(x.precio)}</Texto></View>)}</Deslizable></>}
      {b.data?.length > 0 && <><Titulo x="Lo buscan y no lo tienes" /><Deslizable contentContainerStyle={{ gap: 10, paddingHorizontal: M }}>{b.data.map((x) => <View key={`${x.card_id}${x.market}`} style={{ width: 96, gap: 5 }}><Dibujo x={x} ancho={96} /><Texto tipo="chico" color="medio">{x.quieren} la buscan</Texto>{x.cardmarket > 0 && <Texto tipo="nota" color="medio">{E(x.cardmarket)}</Texto>}</View>)}</Deslizable></>}
      {!d.cartas.length && <Vacio icono="trendingUp" titulo="Aún sin ventas en este tiempo" texto="Prueba con Año, o vende desde el Mostrador." />}
    </>}
  </ScrollView>
}
