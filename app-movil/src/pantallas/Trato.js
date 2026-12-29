// Un cambio de principio a fin: la mesa donde se propone y el trato, con lo que toca ahora arriba.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Alert, ScrollView, TextInput, View, useWindowDimensions } from 'react-native'
import { FlashList } from '../piezas/Lista'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import { scheduleOnRN } from 'react-native-worklets'
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller'
import Animated, { FadeIn, FadeOut, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { aparecer, muelle, recolocar } from '../base/muelle'
import { useQuery } from '@tanstack/react-query'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { BotonDeCabecera } from '../navegacion'
import { LETRA, M, Seccion, usarAcento, usarTema } from '../base/tema'
import { usarSesion, usarYo } from '../base/sesion'
import { mirarLogrosDeColeccion } from '../datos/logros-de-coleccion'
import { supabase } from '../base/supabase'
import { avisar } from '../base/avisar'
import { Tirar } from '../piezas/Tirar'
import { Deslizable } from '../piezas/Deslizable'
import { Texto } from '../piezas/Texto'
import { Toque, vibrar } from '../piezas/Toque'
import { Icono } from '../piezas/Icono'
import { Carta } from '../piezas/Carta'
import { Bandera } from '../piezas/Bandera'
import { Chapa } from '../piezas/dinero'
import { Senas } from '../piezas/Senas'
import { Hoja } from '../piezas/Hoja'
import { Avatar, Boton, Fallo, Ficha, Siluetas, Vacio, nombreDe } from '../piezas/base'
import { anchoDe, num } from '../piezas/bloques'
import { Pokemon } from '../piezas/Pokemon'
import { darPaso, proponer, releerTratos, usarParaCambiar, usarTratos } from '../datos/tratos'
import { usarBusqueda } from '../datos/buscar'
import { usarLineas, valorDeCopia } from '../datos/coleccion'
import { cartasPorClaves, claveDeCarta, claveDeLineaEnMercado, preciosGuardados } from '../../../js/mi-coleccion/datos.js'
import { CAMPOS_DIRECCION, COMOS, COMOS_CON_DATO, MOTIVOS_DE_PROBLEMA, balanceDe, cambiosDesde, cuandoCorto, datoBonito, dineroDeOferta, dineroQueCuadra, envioAutomatico, estadoDe, estaViva, euros, faltaCobro, faltaComoCobrar, faltaDireccion, faltaMandar, faltaPagar, lineasDeDireccion, necesitaDireccion, nombreDeComo, pasosDelTrato, puedeAvisarProblema, puedeRecordar, quienCobra, tipoDe, validarCobro, validarDireccion } from '../../../js/cambio-propuesta-puro.js'
import { guardarMiCobro, guardarMiDireccion, miCobro, miDireccion, ponerCobroEnTrato, ponerEnTrato } from '../../../js/cambio-direccion.js'
import { confirmacionesPorId, miValoracion } from '../../../js/cambios-hechos.js'
import { nombreDeCarta } from '../../../js/catalogo-series.js'
import { Desglose, Envios, TIPO } from '../piezas/DatosDelTrato'
import { enviosDelTrato, fraseDeMercado, loQuePaga, pagadoDe, pagaElEnvio, vaPorCorreo } from '../../../js/cambio-propuesta-puro.js'
import { CampoDeBuscar } from '../piezas/CampoDeBuscar'
import { casaConLoEscrito } from '../../../js/busqueda-pistas.js'

const ICONO_COMO = { bizum: 'smartphone', mano: 'banknote', paypal: 'wallet', otro: 'moreHorizontal' }
const eur = (s) => { const n = Number(String(s).replace(',', '.').replace(/[^0-9.]/g, '')); return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0 }
let n = 0
const clave = () => `it${++n}`
const usarCampo = () => { const t = usarTema(); return { height: 52, borderRadius: 18, paddingHorizontal: 16, fontSize: 16, fontFamily: LETRA.normal, color: t.texto, backgroundColor: t.caja } }

// ══ LA MESA ══
export function Proponer({ route, navigation }) {
  const { otro, prefill, anterior, envio } = route.params
  const yo = usarYo(); const t = usarTema(); const a = usarAcento('Colección'); const s = useSafeAreaInsets(); const { width } = useWindowDimensions()
  const q = usarParaCambiar(otro.id)
  const [items, setItems] = useState(null); const [dinero, setDinero] = useState({ cantidad: 0, pagaYo: true, como: 'bizum' }); const [cifra, setCifra] = useState('')
  const [elige, setElige] = useState(null); const [toca, setToca] = useState(null); const [como, setComo] = useState(false)
  const P = q.data?.P
  const precio = (x) => { const v = valorDeCopia({ card_id: x.card_id, market: x.market, idioma: x.idioma, variante: x.variante || 'normal', cantidad: 1 }, P || new Map()); return v ? Math.round(v * 100) / 100 : null }
  const deLinea = (l, mia) => ({ key: clave(), mia, linea: l.id, card_id: l.card_id, market: l.market || 'WEST', idioma: l.idioma, estado: l.estado, variante: l.variante, gradeo: l.gradeo || null, cantidad: 1, max: Math.max(1, Number(l.libres ?? l.cantidad) || 1), carta: l.carta, precio: precio(l) })
  useLayoutEffect(() => navigation.setOptions({ title: `Cambio con ${nombreDe(otro)}` }), [])
  // Lo que ya se sabe: una contraoferta entra con lo suyo; un cruce, con las cartas en que os cruzáis.
  useEffect(() => {
    if (items || !q.data) return
    if (anterior) { setItems(anterior.items.map((x) => ({ ...x, key: clave(), mia: x.quien === yo, linea: x.linea, max: x.cantidad, precio: x.precio == null ? precio(x) : Number(x.precio) }))); const d = dineroDeOferta(anterior, yo); setDinero({ cantidad: d.cantidad || 0, pagaYo: d.pagaYo, como: anterior.dinero_como || 'bizum' }); setCifra(d.cantidad ? String(d.cantidad).replace('.', ',') : ''); return }
    const quiero = new Set(prefill?.suyas || []), doy = new Set(prefill?.mias || [])
    // De cada carta, una: si la tienes en dos idiomas, entra la primera y la otra se elige a mano.
    const una = (L, cuales) => L.filter((l) => cuales.delete(l.card_id))
    setItems([...una(q.data.suyas, quiero).map((l) => deLinea(l, false)), ...una(q.data.mias, doy).map((l) => deLinea(l, true))])
  }, [q.data])
  const I = items || [], doy = I.filter((x) => x.mia), recibo = I.filter((x) => !x.mia)
  // LAS CARTAS SE ARRASTRAN: de la mano (las de abajo de cada bandeja) a la mesa, y de la mesa
  // fuera para quitarlas. Mientras la llevas encima, la balanza ya cuenta con ella.
  const mesa = useRef(null), zona = { das: useRef(null), recibes: useRef(null) }, sitio = useRef(null)
  const [lleva, setLleva] = useState(null); const [dentro, setDentro] = useState(false)
  const fx = useSharedValue(0), fy = useSharedValue(0), alza = useSharedValue(0), caja = useSharedValue(null), sobre = useSharedValue(false), ox = useSharedValue(0), oy = useSharedValue(0)
  const coger = (x) => { vibrar('golpe'); setDentro(!x.nueva); sobre.value = !x.nueva; setLleva(x); alza.value = muelle(1); mesa.current?.measureInWindow((x1, y1) => { ox.value = x1; oy.value = y1 }); zona[x.mia ? 'das' : 'recibes'].current?.measureInWindow((x1, y1, w, h) => { caja.value = { x: x1, y: y1, w, h } }) }
  const cruza = (si) => { vibrar('toque'); setDentro(si) }
  const soltar = (si) => { alza.value = withTiming(0, { duration: 120 }); setLleva(null); const x = sitio.current; if (!x) return; if (x.nueva && si) poner(x); else if (!x.nueva && !si) { vibrar('golpe'); setItems((L) => L.filter((y) => y.key !== x.key)) } }
  sitio.current = lleva
  const arrastre = { fx, fy, caja, sobre, coger, cruza, soltar }
  const llevada = useAnimatedStyle(() => ({ opacity: Math.min(1, alza.value * 2), transform: [{ translateX: fx.value - ox.value - 43 }, { translateY: fy.value - oy.value - 92 }, { scale: 0.9 + alza.value * 0.2 }, { rotate: `${alza.value * -4}deg` }] }))
  const IV = !lleva ? I : lleva.nueva ? (dentro ? [...I, lleva] : I) : dentro ? I : I.filter((x) => x.key !== lleva.key)
  const b = balanceDe(IV, dinero), tipo = tipoDe(I)
  const manoDe = (mia) => (q.data?.[mia ? 'mias' : 'suyas'] || []).filter((l) => l.carta && !I.some((x) => x.linea === l.id)).slice(0, 20).map((l) => ({ ...deLinea(l, mia), key: `mano-${l.id}`, nueva: true }))
  const bar = useSharedValue(0.5)
  useEffect(() => { const m = b.das + b.recibes; bar.value = muelle(m ? b.recibes / m : 0.5, { rigidez: 150 }) }, [b.das, b.recibes])
  const aguja = useAnimatedStyle(() => ({ transform: [{ translateX: (bar.value - 0.5) * (width - 2 * M - 44) }] }))
  function poner(x) { vibrar('toque'); setItems((L) => [...L, x.nueva ? { ...x, key: clave(), nueva: undefined } : x]) }
  const cantidad = (v, pagaYo = dinero.pagaYo) => { setCifra(v); setDinero((d) => ({ ...d, pagaYo, cantidad: eur(v) })) }
  const cuadrar = () => { const x = dineroQueCuadra(I); vibrar('bien'); setCifra(x.cantidad ? (Number.isInteger(x.cantidad) ? String(x.cantidad) : x.cantidad.toFixed(2).replace('.', ',')) : ''); setDinero((d) => ({ ...d, ...x })) }
  if (q.isError && !q.data) return <Fallo reintentar={q.refetch} />
  if (!items) return <Siluetas n={3} alto={190} />
  const falta = !I.length ? 'Pon al menos una carta' : tipo !== 'cambio' && !(dinero.cantidad > 0) ? (tipo === 'compro' ? 'Pon lo que pagas' : 'Pon lo que pides') : null
  return <Seccion value="Colección"><View ref={mesa} collapsable={false} style={{ flex: 1 }}><KeyboardAwareScrollView bottomOffset={120} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: M, paddingTop: 4, gap: 14, paddingBottom: 130 }}>
    <Bandeja titulo="Recibes" L={recibo} suma={b.recibo} color={t.bien} alPoner={() => setElige('suyas')} alTocar={setToca} quien={otro} zona={zona.recibes} mano={manoDe(false)} arrastre={arrastre} poner={poner} lleva={lleva} dentro={dentro} />
    <View style={{ alignItems: 'center', gap: 8 }}><View style={{ alignSelf: 'stretch', height: 12, borderRadius: 6, backgroundColor: t.caja, justifyContent: 'center', alignItems: 'center' }}><View style={{ position: 'absolute', width: 3, height: 20, borderRadius: 2, backgroundColor: t.tenue }} /><Animated.View style={[{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: b.cuadra && I.length ? t.bien : a.color }, aguja]}><Icono nombre={b.cuadra && I.length ? 'check' : 'arrowLeftRight'} tamano={18} color={b.cuadra && I.length ? '#fff' : a.tinta} /></Animated.View></View><Texto tipo="chico" color="medio" estilo={{ marginTop: 8 }}>{!I.length ? 'Poned las cartas en la mesa' : b.cuadra ? 'Os cuadra' : b.diferencia > 0 ? `Te llevas ${euros(b.diferencia)} más` : `Das ${euros(-b.diferencia)} más`}{b.sinPrecio ? ` · ${b.sinPrecio} sin precio` : ''}</Texto></View>
    <Bandeja titulo="Das" L={doy} suma={b.doy} color={t.ambar} alPoner={() => setElige('mias')} alTocar={setToca} zona={zona.das} mano={manoDe(true)} arrastre={arrastre} poner={poner} lleva={lleva} dentro={dentro} />
    <View style={{ borderRadius: 24, padding: 14, gap: 12, backgroundColor: t.caja }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Icono nombre="wallet" tamano={22} color="medio" /><Texto tipo="fuerte" estilo={{ flex: 1 }}>Dinero</Texto>{I.length > 0 && !b.cuadra && <Toque vibra="toque" onPress={cuadrar} estilo={{ height: 38, paddingHorizontal: 15, borderRadius: 19, justifyContent: 'center', backgroundColor: `${a.color}30` }}><Texto tipo="chico" color={a.color} estilo={{ fontFamily: LETRA.fuerte }}>Cuadrar</Texto></Toque>}</View>
      <View style={{ flexDirection: 'row', gap: 8 }}><View style={{ flex: 1, flexDirection: 'row', borderRadius: 24, padding: 4, backgroundColor: t.cajaAlta }}>{[[true, 'Pones tú'], [false, 'Te lo pone']].map(([k, x]) => <Toque key={x} vibra="toque" onPress={() => setDinero((d) => ({ ...d, pagaYo: k }))} accessibilityState={{ selected: dinero.pagaYo === k }} estilo={{ flex: 1, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: dinero.pagaYo === k ? t.fondo : 'transparent' }}><Texto tipo="chico" color={dinero.pagaYo === k ? 'texto' : 'medio'} estilo={{ fontFamily: LETRA.fuerte }}>{x}</Texto></Toque>)}</View><View style={{ width: 116, flexDirection: 'row', alignItems: 'center', height: 50, borderRadius: 25, paddingHorizontal: 16, backgroundColor: t.cajaAlta }}><TextInput value={cifra} onChangeText={(v) => cantidad(v)} keyboardType="decimal-pad" placeholder="0" placeholderTextColor={t.tenue} accessibilityLabel="Cuánto dinero" style={{ flex: 1, minWidth: 0, fontSize: 20, fontFamily: LETRA.titulo, color: t.texto, padding: 0, textAlign: 'right' }} /><Texto tipo="titulo" color="medio"> €</Texto></View></View></View>
  </KeyboardAwareScrollView>
    <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: M, paddingBottom: s.bottom + 14, backgroundColor: t.fondo, borderTopWidth: 1, borderColor: t.raya }}><Boton texto={falta || 'Seguir'} icono={falta ? null : 'arrowRight'} desactivado={Boolean(falta)} onPress={() => setComo(true)} /></View>
    {lleva && <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, borderRadius: 6, boxShadow: '0 16px 30px rgba(0,0,0,.5)' }, llevada]}><Carta carta={lleva.carta} ancho={86} /></Animated.View>}
    <Elegir abierta={elige} cerrar={() => setElige(null)} datos={q.data} otro={otro} ya={I} precio={precio} P={P} poner={(l, mia) => poner(deLinea(l, mia))} pedir={(x) => poner({ key: clave(), mia: false, linea: null, pedida: true, card_id: x.carta.id, market: x.carta.market || 'WEST', idioma: 'es', estado: 'NM', variante: 'normal', gradeo: null, cantidad: 1, max: 9, carta: x.carta, precio: x.precio })} quitar={(id) => setItems((L) => L.filter((x) => (x.linea || x.card_id) !== id))} />
    <Tocada x={I.find((x) => x.key === toca)} cerrar={() => setToca(null)} cambiar={(c) => setItems((L) => L.map((x) => (x.key === toca ? { ...x, ...c } : x)))} quitar={() => { setItems((L) => L.filter((x) => x.key !== toca)); setToca(null) }} />
    <Como abierta={como} cerrar={() => setComo(false)} otro={otro} items={I} dinero={dinero} setDinero={setDinero} anterior={anterior} envioDe={envio} hecho={(id) => { setComo(false); navigation.replace('Trato', { id, nuevo: true }) }} />
  </View></Seccion>
}
export function Bandeja({ titulo, L, suma, color, alPoner, alTocar, quien, zona, mano, arrastre, poner, lleva, dentro }) {
  const t = usarTema()
  const mia = titulo === 'Das', aqui = lleva && lleva.mia === mia
  return <View style={{ borderRadius: 24, gap: 12, paddingBottom: 14, backgroundColor: t.caja }}>
    <View ref={zona} collapsable={false} style={{ borderRadius: 24, paddingTop: 14, paddingBottom: mano?.length ? 10 : 0, gap: 12, borderWidth: 2, borderColor: aqui && dentro ? color : 'transparent', backgroundColor: aqui && dentro ? `${color}1f` : 'transparent' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 14 }}>{quien && <Avatar perfil={quien} tamano={26} />}<Texto tipo="titulo" color={t.oscuro ? color : 'texto'} estilo={{ flex: 1 }}>{titulo}</Texto><Texto tipo="titulo">{L.length || (aqui && dentro) ? euros(suma) : ''}</Texto></View>
      <Deslizable contentContainerStyle={{ gap: 10, paddingHorizontal: 14, minHeight: 146 }}>
        {L.map((x) => <Animated.View key={x.key || x.id} entering={aparecer()} exiting={FadeOut} layout={recolocar()} style={{ opacity: lleva?.key === x.key && x.key ? 0.25 : 1 }}><Arrastrable x={x} arrastre={arrastre}><Toque disabled={!alTocar} onPress={() => alTocar(x.key)} accessibilityLabel={nombreDeCarta(x.carta || {})} estilo={{ gap: 6 }}><Carta carta={x.carta} ancho={86} />{x.cantidad > 1 && <Cuantas n={x.cantidad} />}{x.pedida && !x.linea ? <Bandera idioma={x.idioma} ancho={18} /> : <Senas x={x} estilo={{ width: 86 }} />}<Texto tipo="nota" color="medio">{x.precio != null ? euros(x.precio) : 'Sin precio'}</Texto></Toque></Arrastrable></Animated.View>)}
        {alPoner && <Toque vibra="toque" onPress={alPoner} accessibilityLabel={`Poner en ${titulo}`} estilo={{ width: 86, height: 120, borderRadius: 10, borderWidth: 2, borderStyle: 'dashed', borderColor: aqui ? color : t.tenue, alignItems: 'center', justifyContent: 'center' }}><Icono nombre={aqui && !dentro ? 'abrir' : 'plus'} tamano={30} color={aqui ? color : 'medio'} /></Toque>}
      </Deslizable>
    </View>
    {mano?.length > 0 && <Deslizable contentContainerStyle={{ gap: 8, paddingHorizontal: 14 }}>
      {mano.map((x) => <Animated.View key={x.key} entering={FadeIn.duration(180)} exiting={FadeOut.duration(120)} layout={recolocar()} style={{ opacity: lleva?.key === x.key ? 0.25 : 1 }}><Arrastrable x={x} arrastre={arrastre}><Toque hunde={0.92} onPress={() => poner(x)} accessibilityLabel={`Poner ${nombreDeCarta(x.carta)}`} accessibilityHint="Mantén para arrastrarla"><Carta carta={x.carta} ancho={54} />{(x.estado || x.gradeo) && <View style={{ position: 'absolute', left: 3, bottom: 3 }}><Chapa estado={x.estado} gradeo={x.gradeo} /></View>}</Toque></Arrastrable></Animated.View>)}
    </Deslizable>}
  </View>
}
function Arrastrable({ x, arrastre: r, children }) {
  if (!r) return children
  const g = Gesture.Pan().activateAfterLongPress(190)
    .onStart((e) => { r.fx.value = e.absoluteX; r.fy.value = e.absoluteY; scheduleOnRN(r.coger, x) })
    .onUpdate((e) => { r.fx.value = e.absoluteX; r.fy.value = e.absoluteY; const c = r.caja.value; if (!c) return; const y = e.absoluteY - 40, si = y > c.y && y < c.y + c.h; if (si !== r.sobre.value) { r.sobre.value = si; scheduleOnRN(r.cruza, si) } })
    .onEnd((_, bien) => { scheduleOnRN(r.soltar, bien ? r.sobre.value : !x.nueva) })
  return <GestureDetector gesture={g}><View collapsable={false}>{children}</View></GestureDetector>
}
const Cuantas = ({ n }) => <View style={{ position: 'absolute', right: 5, top: 5, minWidth: 28, height: 28, borderRadius: 14, paddingHorizontal: 7, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(8,16,24,.88)' }}><Texto tipo="nota" color="#fff" estilo={{ fontFamily: LETRA.negrita }}>×{n}</Texto></View>
// Elegir qué se pone: lo que da la otra persona (o pedirle otra) y lo que das (o toda tu colección).
function Elegir({ abierta, cerrar, datos, otro, ya, precio, P, poner, pedir, quitar }) {
  const t = usarTema(); const { width } = useWindowDimensions(); const w = anchoDe(width, 3)
  const [de, setDe] = useState(null); const mia = de === 'mias'
  const [mas, setMas] = useState(false); const [b, setB] = useState('')
  useEffect(() => { if (abierta) { setDe(abierta); setMas(false); setB('') } }, [abierta])
  const lineas = usarLineas().data || []
  const todas = useQuery({ queryKey: ['todas-para-cambiar', lineas.length], enabled: Boolean(abierta && mia && mas && lineas.length), queryFn: async () => { const [C, PP] = await Promise.all([cartasPorClaves(lineas), preciosGuardados([...new Set(lineas.map((l) => l.card_id))])]); return lineas.map((l) => ({ ...l, carta: C.get(claveDeLineaEnMercado(l)), v: valorDeCopia({ ...l, cantidad: 1 }, PP) })).filter((l) => l.carta) } })
  const busca = usarBusqueda(!mia && mas ? b : '', 'WEST', 30)
  const PB = useQuery({ queryKey: ['precios-pedir', (busca.data || []).map((c) => c.id).join()], enabled: Boolean(!mia && mas && busca.data?.length), queryFn: () => preciosGuardados(busca.data.map((c) => c.id)) }).data
  const filtra = (L) => { return b.trim() ? L.filter((l) => casaConLoEscrito(l.carta, b)) : L }
  const L = !mia && mas ? (b.trim().length > 1 ? busca.data || [] : []).map((c) => ({ id: c.id, carta: c, pedida: true, card_id: c.id, v: valorDeCopia({ card_id: c.id, market: c.market, idioma: 'es', variante: 'normal', cantidad: 1 }, PB) })) : filtra(mia ? (mas ? todas.data || [] : datos.mias) : datos.suyas)
  const puestas = new Set(ya.map((x) => x.linea || x.card_id))
  return <Hoja abierta={Boolean(abierta)} alCerrar={cerrar} titulo={mia ? 'Qué das' : `Qué te da ${nombreDe(otro)}`} pie={<Boton texto="Listo" onPress={cerrar} />}>
    <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: M, paddingBottom: 12 }}><Ficha texto={mia ? 'Lo que das' : 'Lo que da'} n={(mia ? datos.mias : datos.suyas).length} puesta={!mas} onPress={() => { setMas(false); setB('') }} /><Ficha texto={mia ? 'Toda tu colección' : 'Pedirle otra'} puesta={mas} onPress={() => { setMas(true); setB('') }} /></View>
    <CampoDeBuscar valor={b} alCambiar={setB} pista={!mia && mas ? 'Busca la carta que quieres' : 'Busca por su nombre'} />
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 10, rowGap: 14, padding: M, minHeight: 260 }}>{L.slice(0, 90).map((l) => { const si = puestas.has(l.id); const p = l.pedida || mas ? l.v : precio(l); return <Toque key={l.id} vibra="toque" accessibilityLabel={nombreDeCarta(l.carta)} accessibilityState={{ selected: si }} onPress={() => (si ? quitar(l.id) : l.pedida ? pedir({ carta: l.carta, precio: p ? Math.round(p * 100) / 100 : null }) : poner(l, mia))} estilo={{ gap: 5 }}><View style={{ borderRadius: 9, borderWidth: 3, borderColor: si ? t.bien : 'transparent', margin: -3 }}><Carta carta={l.carta} ancho={w} /></View>{si && <View style={{ position: 'absolute', right: 6, top: 6, width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: '#0b8a60' }}><Icono nombre="check" tamano={18} color="#fff" /></View>}{l.pega && !si && <View style={{ position: 'absolute', left: 6, top: 6, width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#e5484d' }}><Icono nombre="heart" tamano={15} color="#fff" /></View>}{!l.pedida && <Senas x={l} estilo={{ width: w }} />}<View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Texto tipo="nota" color="medio">{p ? euros(p) : ''}</Texto></View></Toque> })}
      {!L.length && <View style={{ flex: 1 }}>{(todas.isFetching && mia) || (busca.isFetching && b.trim().length > 1) ? <Siluetas n={2} alto={120} /> : <Vacio icono={mia ? 'gift' : 'search'} titulo={!mia && mas ? (b.trim().length > 1 ? 'Ninguna así' : '¿Cuál le pides?') : mia ? 'No has marcado ninguna para dar' : 'Ahora no da ninguna'} texto={mia && !mas ? 'Elige de toda tu colección.' : !mia && !mas ? 'Pídele la que quieras.' : ''} />}</View>}</View>
  </Hoja>
}
function Tocada({ x, cerrar, cambiar, quitar }) {
  const [u, setU] = useState(x); const campo = usarCampo(); const t = usarTema(); const [p, setP] = useState('')
  useEffect(() => { if (x) { setU(x); setP(x.precio == null ? '' : String(x.precio).replace('.', ',')) } }, [x?.key])
  const v = x || u
  return <Hoja abierta={Boolean(x)} alCerrar={cerrar} titulo={v ? nombreDeCarta(v.carta || {}) : ' '} pie={<View style={{ flexDirection: 'row', gap: 10 }}><Boton suave texto="Quitar" icono="trash" onPress={quitar} estilo={{ flex: 1 }} /><Boton texto="Listo" onPress={cerrar} estilo={{ flex: 1 }} /></View>}>{v && <View style={{ flexDirection: 'row', gap: 16, paddingHorizontal: M }}><Carta carta={v.carta} ancho={126} /><View style={{ flex: 1, gap: 12 }}>{!v.pedida && <Senas x={v} />}<View style={{ gap: 6 }}><Texto tipo="chico" color="medio">Vale</Texto><TextInput value={p} onChangeText={(z) => { setP(z); cambiar({ precio: z.trim() ? eur(z) : null }) }} keyboardType="decimal-pad" placeholder="Sin precio" placeholderTextColor={t.tenue} accessibilityLabel="Lo que vale" style={[campo, { fontFamily: LETRA.titulo, fontSize: 20 }]} /></View>{v.max > 1 && <View style={{ gap: 6 }}><Texto tipo="chico" color="medio">Cuántas</Texto><View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Redondito icono="minus" onPress={() => cambiar({ cantidad: Math.max(1, v.cantidad - 1) })} /><Texto tipo="grande" estilo={{ minWidth: 40, textAlign: 'center' }}>{x?.cantidad || 1}</Texto><Redondito icono="plus" onPress={() => cambiar({ cantidad: Math.min(v.max, v.cantidad + 1) })} /></View></View>}</View></View>}</Hoja>
}
const Redondito = ({ icono, onPress }) => { const t = usarTema(); return <Toque vibra="toque" accessibilityLabel={icono === 'plus' ? 'Una más' : 'Una menos'} onPress={onPress} estilo={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: t.caja }}><Icono nombre={icono} tamano={20} /></Toque> }
const Opcion = ({ icono, titulo, debajo, puesta, onPress, ancho }) => { const t = usarTema(); const a = usarAcento('Colección'); return <Toque vibra="toque" onPress={onPress} accessibilityState={{ selected: puesta }} estilo={{ width: ancho, minHeight: 96, borderRadius: 22, padding: 14, justifyContent: 'space-between', gap: 10, borderWidth: 2, borderColor: puesta ? a.color : 'transparent', backgroundColor: puesta ? `${a.color}26` : t.caja }}><Icono nombre={icono} tamano={27} color={puesta ? a.color : 'medio'} /><View><Texto tipo="fuerte">{titulo}</Texto>{!!debajo && <Texto tipo="nota" color="medio">{debajo}</Texto>}</View></Toque> }
// Cómo os lo dais y cómo se paga. Tus datos salen solos si ya los guardaste.
function Como({ abierta, cerrar, otro, items, dinero, setDinero, anterior, envioDe, hecho }) {
  const yo = usarYo(); const { width } = useWindowDimensions(); const w = anchoDe(width, 2, 10); const campo = usarCampo(); const t = usarTema()
  const [envio, setEnvio] = useState(anterior?.envio || envioDe || 'correo'); const [nota, setNota] = useState(''); const [dir, setDir] = useState({}); const [cobro, setCobro] = useState({}); const [va, setVa] = useState(false)
  useEffect(() => { if (abierta && yo) { miDireccion(yo).then((d) => d && setDir((x) => (x.calle ? x : d))); miCobro(yo).then((c) => c && setCobro((x) => ({ ...c, ...x }))) } }, [abierta])
  const recibo = items.some((x) => !x.mia), dato = COMOS_CON_DATO[dinero.como]
  const cobroYo = dinero.cantidad > 0 && !dinero.pagaYo && dato
  const mando = items.filter((x) => x.mia), e = mando.length ? envioAutomatico(mando.reduce((s, x) => s + (Number(x.precio) || 0) * x.cantidad, 0) || (recibo ? 0 : dinero.cantidad), mando.reduce((s, x) => s + x.cantidad, 0)) : null
  const mandar = async () => {
    const d = envio === 'correo' && recibo ? validarDireccion(dir) : { dir: null }; if (d.error) { vibrar('mal'); return avisar(d.error, 'error') }
    const c = cobroYo && cobro[dinero.como] ? validarCobro(dinero.como, cobro[dinero.como]) : { dato: null }; if (c.error) { vibrar('mal'); return avisar(c.error, 'error') }
    setVa(true)
    try {
      if (d.dir) guardarMiDireccion(yo, d.dir)
      if (c.dato) guardarMiCobro(yo, { [dinero.como]: c.dato })
      const id = await proponer({ para: otro.id, items, dinero, envio, nota, anterior: anterior?.id, dir: d.dir, cobro: c.dato })
      vibrar('bien'); hecho(id)
    } catch (x) { vibrar('mal'); avisar(x.message || 'No se ha podido enviar', 'error') } finally { setVa(false) }
  }
  return <Hoja abierta={abierta} alCerrar={cerrar} titulo="¿Cómo os lo dais?" pie={<Boton texto={va ? 'Enviando…' : anterior ? 'Mandar la contraoferta' : 'Proponer'} icono={va ? null : 'send'} desactivado={va} onPress={mandar} />}><View style={{ paddingHorizontal: M, gap: 18 }}>
    <View style={{ flexDirection: 'row', gap: 10 }}><Opcion ancho={w} icono="package" titulo="Por correo" debajo={e ? `${e.nombre} · ${euros(e.precio)}` : 'Te lo manda'} puesta={envio === 'correo'} onPress={() => setEnvio('correo')} /><Opcion ancho={w} icono="mapPin" titulo="En mano" debajo="Quedáis y listo" puesta={envio === 'mano'} onPress={() => { setEnvio('mano'); if (dinero.cantidad > 0) setDinero((d) => ({ ...d, como: 'mano' })) }} /></View>
    {dinero.cantidad > 0 && <View style={{ gap: 10 }}><Texto tipo="titulo">{dinero.pagaYo ? `Pagas ${euros(dinero.cantidad)}` : `Te paga ${euros(dinero.cantidad)}`}</Texto><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{COMOS.filter((c) => envio === 'mano' || c.id !== 'mano').map((c) => <Opcion key={c.id} ancho={w} icono={ICONO_COMO[c.id]} titulo={c.nombre} puesta={dinero.como === c.id} onPress={() => setDinero((d) => ({ ...d, como: c.id }))} />)}</View>{cobroYo && <TextInput style={campo} value={cobro[dinero.como] || ''} onChangeText={(v) => setCobro((x) => ({ ...x, [dinero.como]: v }))} placeholder={dato.campo} placeholderTextColor={t.medio} keyboardType={dinero.como === 'bizum' ? 'phone-pad' : 'email-address'} autoCapitalize="none" />}</View>}
    {envio === 'correo' && recibo && <View style={{ gap: 10 }}><Texto tipo="titulo">Dónde te lo manda</Texto><Direccion dir={dir} setDir={setDir} /></View>}
    <TextInput style={[campo, { height: 84, paddingTop: 15, textAlignVertical: 'top' }]} multiline value={nota} onChangeText={setNota} maxLength={500} placeholder="Escríbele algo, si quieres" placeholderTextColor={t.medio} />
  </View></Hoja>
}
export function Direccion({ dir, setDir }) {
  const campo = usarCampo(); const t = usarTema(); const [abre, setAbre] = useState(false)
  if (dir.calle && dir.ciudad && !abre && !validarDireccion(dir).error) return <Toque onPress={() => setAbre(true)} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 13, padding: 15, borderRadius: 20, backgroundColor: t.caja }}><Icono nombre="mapPin" tamano={24} color="medio" /><View style={{ flex: 1 }}>{lineasDeDireccion(dir).map((l, i) => <Texto key={i} tipo={i ? 'chico' : 'fuerte'} color={i ? 'medio' : 'texto'}>{l}</Texto>)}</View><Icono nombre="edit" tamano={20} color="medio" /></Toque>
  return <View style={{ gap: 9 }}>{CAMPOS_DIRECCION.map((c) => <TextInput key={c.id} style={campo} value={dir[c.id] || ''} onFocus={() => setAbre(true)} onChangeText={(v) => setDir((d) => ({ ...d, [c.id]: v }))} placeholder={`${c.nombre}${c.opcional ? ' (si quieres)' : ''}`} placeholderTextColor={t.medio} autoComplete={{ nombre: 'name', calle: 'street-address', cp: 'postal-code', telefono: 'tel' }[c.id] || 'off'} keyboardType={c.id === 'telefono' ? 'phone-pad' : 'default'} maxLength={c.max} />)}</View>
}
const fraseDe = (e) => e.frase.replace(/ \(seguimiento [^)]*\)/, '').replace(/^Te toca: ./, (x) => x.slice(-1).toUpperCase())
// ══ EL TRATO ══
const TITULO = { compro: 'Le compras a', vendo: 'Le vendes a', cambio: 'Cambio con' }
export default function Trato({ route, navigation }) {
  const { id } = route.params
  const yo = usarYo(); const t = usarTema(); const a = usarAcento('Colección'); const s = useSafeAreaInsets()
  const q = usarTratos(); const o = (q.data || []).find((x) => x.id === id)
  const [hoja, setHoja] = useState(null); const [va, setVa] = useState(false)
  const nombre = nombreDe(o?.otro)
  const P = useQuery({ queryKey: ['precios-de-trato', o?.id, o?.items.length], enabled: Boolean(o), queryFn: () => preciosGuardados([...new Set(o.items.map((x) => x.card_id))]) })
  const antes = o?.anterior && (q.data || []).find((x) => x.id === o.anterior)
  const cambia = useMemo(() => (o && antes && o.para === yo ? cambiosDesde(antes, o, yo) : []), [o, antes])
  useLayoutEffect(() => navigation.setOptions({ title: '', headerRight: () => o && <View style={{ flexDirection: 'row' }}><BotonDeCabecera icono="messageSquare" nombre="Escribir" onPress={() => navigation.navigate(o.conversacion ? 'Conversacion' : 'Persona', o.conversacion ? { id: o.conversacion, persona: o.otro } : { username: o.otro?.username, id: o.otro?.id, perfil: o.otro })} /><BotonDeCabecera icono="moreHorizontal" nombre="Más" onPress={() => setHoja('mas')} /></View> }), [o])
  const hacer = async (accion, extra, dicho) => { setHoja(null); setVa(true); try { await darPaso(o, accion, extra); vibrar('bien'); if (dicho) avisar(dicho, 'bien') } catch (e) { vibrar('mal'); avisar(e.message || 'No se ha podido', 'error') } setVa(false) }
  const seguro = (titulo, texto, si, fn) => Alert.alert(titulo, texto, [{ text: 'No', style: 'cancel' }, { text: si, style: 'destructive', onPress: fn }])
  if (!o) return q.isPending || q.isFetching ? <Siluetas n={4} alto={130} /> : q.isError ? <Fallo reintentar={q.refetch} /> : <Vacio icono="arrowLeftRight" titulo="Este trato ya no está" />
  const e = estadoDe(o, yo, nombre), otro = o.otro?.id, tipo = tipoDe(o.items, yo), d = dineroDeOferta(o, yo)
  const mias = o.items.filter((x) => x.quien === yo), suyas = o.items.filter((x) => x.quien !== yo), suma = (L) => L.reduce((n, x) => n + (Number(x.precio) || 0) * (x.cantidad || 1), 0)
  const pasos = pasosDelTrato(o, yo, nombre), hecha = o.estado === 'hecha'
  // Lo que toca ahora, en un botón.
  const B = []
  if (o.estado === 'enviada' && o.para === yo) B.push(['Aceptar', 'check', () => (o.envio === 'correo' ? setHoja('aceptar') : seguro('¿Lo aceptas?', `Quedas con ${nombre} para dároslo en mano.`, 'Aceptar', () => hacer('aceptar', { envio: null }, 'Aceptado')))], ['Cambiar algo', 'edit', () => navigation.navigate('Proponer', { otro: o.otro, anterior: o }), 1])
  else if (o.estado === 'aceptada' && !o.problema_at) {
    if (faltaDireccion(o, yo)) B.push(['Poner mi dirección', 'mapPin', () => setHoja('dir')])
    else if (faltaCobro(o, yo) || faltaComoCobrar(o, yo)) B.push(['Decir cómo cobro', 'wallet', () => setHoja('cobro')])
    else if (faltaPagar(o, yo)) B.push(['Ya le he pagado', 'check', () => hacer('pagado', {}, 'Se lo hemos dicho')])
    else if (faltaMandar(o, yo) && e.tono === 'toca' && e.corto === 'Mándaselo') B.push(['Ya lo he enviado', 'send', () => setHoja('enviado')])
    if (e.acciones.includes('lo-tengo') && !B.length) { const x = suyas.length ? 'Ya lo tengo' : 'Dinero recibido'; B.push([x, 'check', () => seguro(`¿${x}?`, suyas.length ? 'Las cartas pasan a tu colección cuando lo confirméis los dos.' : 'Confirma solo si ya te ha llegado el dinero.', 'Sí', () => hacer('lo-tengo', {}, 'Confirmado'))]) }
  }
  if (puedeRecordar(o, yo)) B.push(['Darle un toque', 'bell', () => hacer('toque', {}, `Se lo hemos recordado a ${nombre}`), 1])
  const dirOtro = o.direcciones?.[otro], cobra = quienCobra(o), cobroOtro = cobra === otro && o.cobros?.[otro]
  const pagaEnvio = pagaElEnvio(o), porCorreo = vaPorCorreo(o) ? enviosDelTrato(o) : [], leToca = o.estado === 'aceptada' && (faltaMandar(o, yo) || faltaPagar(o, yo))
  const mercado = P.data ? fraseDeMercado({ tipo, das: mias, recibes: suyas, dinero: d.cantidad || 0, cmDe: (x) => valorDeCopia({ ...x, cantidad: 1 }, P.data) }) : null
  return <Seccion value="Colección"><View style={{ flex: 1 }}><ScrollView contentContainerStyle={{ gap: 14, paddingBottom: B.length ? 150 : 50 }} refreshControl={<Tirar onRefresh={q.refetch} />}>
    <Toque hunde={0.985} onPress={() => navigation.navigate('Persona', { username: o.otro?.username, id: otro, perfil: o.otro })} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: M }}><Avatar perfil={o.otro} tamano={58} /><View style={{ flex: 1 }}><Texto tipo="chico" color="medio">{TITULO[tipo]}</Texto><Texto tipo="grande" numberOfLines={1}>{nombre}</Texto></View></Toque>
    {hecha ? <View style={{ marginHorizontal: M, height: 150, borderRadius: 28, overflow: 'hidden', justifyContent: 'center', padding: 20, backgroundColor: '#1a7f56' }}><Pokemon dex={25} tamano={170} estilo={{ position: 'absolute', right: -14, bottom: -24 }} /><Texto tipo="grande" color="#fff">{e.texto}</Texto><Texto color="#d5f3e4" estilo={{ maxWidth: '62%' }}>Las cartas ya están en su sitio</Texto></View>
      : e.frase ? <View style={{ marginHorizontal: M, padding: 18, borderRadius: 26, flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: e.tono === 'toca' ? `${a.color}2b` : t.caja }}><Icono nombre={e.tono === 'toca' ? 'zap' : 'clock'} tamano={28} color={e.tono === 'toca' ? a.color : 'medio'} /><View style={{ flex: 1, gap: 2 }}><Texto tipo="titulo">{e.corto || e.texto}</Texto>{fraseDe(e) !== `${e.corto || e.texto}.` && <Texto tipo="chico" color="medio">{fraseDe(e)}</Texto>}</View></View> : <View style={{ marginHorizontal: M, padding: 18, borderRadius: 26, backgroundColor: t.caja }}><Texto tipo="titulo">{e.texto}</Texto></View>}
    {hecha && <Valorar o={o} nombre={nombre} />}
    {cambia.length > 0 && <View style={{ marginHorizontal: M, padding: 14, borderRadius: 20, gap: 4, backgroundColor: `${t.ambar}22` }}><Texto tipo="fuerte">Ha cambiado</Texto>{cambia.map((c, i) => <Texto key={i} tipo="chico" color="medio">{c.texto || `${c.antes} → ${c.ahora}`}</Texto>)}</View>}
    <Envios o={o} yo={yo} />
    <View style={{ gap: 12, paddingHorizontal: M }}>{suyas.length > 0 && <Bandeja titulo="Recibes" L={suyas} suma={suma(suyas)} color={t.bien} />}{mias.length > 0 && <Bandeja titulo="Das" L={mias} suma={suma(mias)} color={t.ambar} />}{d.cantidad > 0 && <Dato icono={ICONO_COMO[o.dinero_como] || 'wallet'} titulo={`${d.pagaYo ? 'Y pagas' : 'Y te paga'} ${euros(d.cantidad)}`} debajo={tipo === 'cambio' ? `Quedáis en ${euros(suma(suyas) + (d.pagaYo ? 0 : d.cantidad))} y ${euros(suma(mias) + (d.pagaYo ? d.cantidad : 0))}` : ''} />}</View>
    <Desglose key={`${o.id}${leToca}`} abierto={leToca} filas={[
      d.cantidad > 0 && { k: d.pagaYo ? 'Pagas tú' : `Paga ${nombre}`, icono: ICONO_COMO[o.dinero_como] || 'wallet', v: `${euros(o.estado === 'enviada' ? d.cantidad : loQuePaga(o, d.pagaYo ? yo : otro) || d.cantidad)}${o.dinero_como ? ` por ${nombreDeComo(o.dinero_como)}` : ''}`, d: [cobroOtro?.dato && datoBonito(cobroOtro.como, cobroOtro.dato), pagadoDe(o, d.pagaYo ? yo : otro) && `Pagado: ${cuandoCorto(pagadoDe(o, d.pagaYo ? yo : otro)).toLowerCase()}`].filter(Boolean).join(' · '), copia: cobroOtro?.dato },
      { k: 'El envío', icono: 'package', v: porCorreo.length ? porCorreo.map((x) => `${x.quien === yo ? 'Tú' : nombre}: ${(TIPO[x.tipo] || 'por correo').toLowerCase()}, ${euros(x.precio)}`).join('\n') : 'En mano', d: !porCorreo.length ? '' : pagaEnvio ? `Lo ${pagaEnvio === yo ? 'pagas tú' : `paga ${nombre}`}` : 'Cada uno paga lo que manda' },
      dirOtro && { k: `Dónde se lo mandas`, icono: 'mapPin', v: lineasDeDireccion(dirOtro)[0], d: lineasDeDireccion(dirOtro).slice(1).join(' · '), copia: lineasDeDireccion(dirOtro).join('\n') },
      o.direcciones?.[yo] && { k: 'Dónde te llega', icono: 'home', v: lineasDeDireccion(o.direcciones[yo])[0], d: lineasDeDireccion(o.direcciones[yo]).slice(1).join(' · ') },
      o.nota && { k: 'Lo que os dijisteis', icono: 'messageSquare', v: `«${o.nota}»` },
      mercado && { k: 'Lo que valen hoy', icono: 'trendingUp', v: mercado },
      { k: o.aceptada_at ? 'Aceptado' : 'Propuesto', icono: 'arrowLeftRight', v: cuandoCorto(o.aceptada_at || o.created_at), d: o.version > 1 ? `${o.version}.ª versión` : '' },
    ]} />
    {(estaViva(o) || hecha) && <View style={{ marginHorizontal: M, paddingVertical: 8, paddingHorizontal: 16, borderRadius: 26, backgroundColor: t.caja }}>{pasos.map((p, i) => { const si = p.estado === 'si', ya = p.estado === 'ahora'; return <View key={p.id} style={{ flexDirection: 'row', gap: 14, minHeight: 58 }}><View style={{ alignItems: 'center', width: 30 }}><View style={{ flex: 1, width: 3, maxHeight: 13, backgroundColor: i ? (si || ya ? t.bien : t.cajaAlta) : 'transparent' }} /><View style={{ width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: si ? '#0b8a60' : ya ? a.color : t.cajaAlta }}>{si ? <Icono nombre="check" tamano={17} color="#fff" /> : <Texto tipo="chico" color={ya ? a.tinta : 'medio'} estilo={{ fontFamily: LETRA.negrita }}>{i + 1}</Texto>}</View><View style={{ flex: 1, width: 3, backgroundColor: i < pasos.length - 1 ? (si ? t.bien : t.cajaAlta) : 'transparent' }} /></View><View style={{ flex: 1, paddingTop: 15, paddingBottom: 10 }}><Texto tipo="fuerte" color={si || ya ? 'texto' : 'medio'}>{p.titulo}</Texto>{!!(p.cuando || p.quien) && <Texto tipo="nota" color="medio">{p.cuando ? cuandoCorto(p.cuando) : p.quien}</Texto>}</View></View> })}</View>}
  </ScrollView>
    {B.length > 0 && <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', gap: 10, padding: M, paddingBottom: s.bottom + 14, backgroundColor: t.fondo, borderTopWidth: 1, borderColor: t.raya }}>{B.slice(0, 2).map(([x, i, f, suave]) => <Boton key={x} texto={va ? '…' : x} icono={i} suave={Boolean(suave)} desactivado={va} onPress={f} estilo={{ flex: suave ? 1 : 1.3, paddingHorizontal: 10 }} />)}</View>}
    <Datos hoja={hoja} o={o} yo={yo} cerrar={() => setHoja(null)} hacer={hacer} nombre={nombre} />
    <Hoja abierta={hoja === 'mas'} alCerrar={() => setHoja(null)} titulo="Este trato"><View style={{ paddingHorizontal: M }}>{[
      o.estado === 'enviada' && ['edit', o.de === yo ? 'Cambiar la propuesta' : 'Hacer una contraoferta', () => { setHoja(null); navigation.navigate('Proponer', { otro: o.otro, anterior: o }) }],
      o.estado === 'enviada' && o.para === yo && ['xCircle', 'No me interesa', () => seguro('¿Le dices que no?', `${nombre} lo verá en la conversación.`, 'Decir que no', () => hacer('rechazar', {}, 'Dicho'))],
      e.acciones.includes('anular') && ['xCircle', 'Anular el trato', () => seguro('¿Anular el trato?', `${nombre} recibirá un aviso.`, 'Anular', () => hacer('anular', {}, 'Anulado'))],
      e.acciones.includes('deshacer') && ['refreshCw', 'Deshacer', () => seguro('¿Deshacer?', 'Las cartas vuelven a como estaban.', 'Deshacer', () => hacer('deshacer', {}, 'Deshecho'))],
      puedeAvisarProblema(o) && ['triangleAlert', 'Algo va mal', () => setHoja('problema')],
    ].filter(Boolean).map(([i, x, f]) => <Toque key={x} onPress={f} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 58, borderBottomWidth: 1, borderColor: t.raya }}><Icono nombre={i} tamano={23} color="medio" /><Texto tipo="fuerte">{x}</Texto></Toque>)}</View></Hoja>
  </View></Seccion>
}
const Dato = ({ icono, titulo, debajo }) => { const t = usarTema(); return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 13, padding: 15, borderRadius: 22, backgroundColor: t.caja }}><Icono nombre={icono} tamano={24} color="medio" /><View style={{ flex: 1 }}><Texto tipo="fuerte">{titulo}</Texto>{!!debajo && <Texto tipo="chico" color="medio">{debajo}</Texto>}</View></View> }
// Lo que hay que rellenar en algún paso: la dirección, el cobro, el envío o un problema.
function Datos({ hoja, o, yo, cerrar, hacer, nombre }) {
  const campo = usarCampo(); const t = usarTema(); const { width } = useWindowDimensions(); const w = anchoDe(width, 2, 10)
  const [dir, setDir] = useState({}); const [cobro, setCobro] = useState({}); const [como, setComo] = useState('bizum'); const [seg, setSeg] = useState(''); const [envio, setEnvio] = useState('correo'); const [motivo, setMotivo] = useState('no_llega'); const [texto, setTexto] = useState(''); const [va, setVa] = useState(false)
  useEffect(() => { if (hoja && yo) { miDireccion(yo).then((d) => d && setDir((x) => (x.calle ? x : d))); miCobro(yo).then((c) => c && setCobro((x) => ({ ...c, ...x }))); if (COMOS_CON_DATO[o.dinero_como]) setComo(o.dinero_como) } }, [hoja])
  const pideDir = hoja === 'dir' || (hoja === 'aceptar' && envio === 'correo' && necesitaDireccion({ ...o, envio_tipo: null }, yo) && !o.direcciones?.[yo])
  const pideCobro = hoja === 'cobro' || (hoja === 'aceptar' && COMOS_CON_DATO[o.dinero_como] && quienCobra(o) === yo && !o.cobros?.[yo])
  const guardar = async () => {
    const d = pideDir ? validarDireccion(dir) : {}; if (d.error) { vibrar('mal'); return avisar(d.error, 'error') }
    const c = pideCobro ? validarCobro(como, cobro[como]) : {}; if (c.error) { vibrar('mal'); return avisar(c.error, 'error') }
    setVa(true)
    try {
      if (d.dir) { const e = await ponerEnTrato(o.id, d.dir); if (e) throw e; guardarMiDireccion(yo, d.dir) }
      if (c.dato) { const e = await ponerCobroEnTrato(o.id, c.dato, COMOS_CON_DATO[o.dinero_como] ? null : como); if (e) throw e; guardarMiCobro(yo, { [como]: c.dato }) }
      if (hoja === 'aceptar') await hacer('aceptar', { envio: envio === 'mano' ? 'mano' : null }, 'Aceptado')
      else { await releerTratos(); vibrar('bien'); avisar('Guardado', 'bien'); cerrar() }
    } catch (e) { vibrar('mal'); avisar(e.message || 'No se ha podido', 'error') } setVa(false)
  }
  const elige = <View style={{ flexDirection: 'row', gap: 10 }}>{['bizum', 'paypal'].map((c) => <Opcion key={c} ancho={w} icono={ICONO_COMO[c]} titulo={nombreDeComo(c)} puesta={como === c} onPress={() => setComo(c)} />)}</View>
  return <>
    <Hoja abierta={['aceptar', 'dir', 'cobro'].includes(hoja)} alCerrar={cerrar} titulo={hoja === 'aceptar' ? 'Aceptar' : hoja === 'dir' ? 'Tu dirección' : '¿Cómo cobras?'} pie={<Boton texto={va ? 'Un momento…' : hoja === 'aceptar' ? 'Aceptar el trato' : 'Guardar'} desactivado={va} onPress={guardar} />}><View style={{ paddingHorizontal: M, gap: 16 }}>
      {hoja === 'aceptar' && <View style={{ flexDirection: 'row', gap: 10 }}><Opcion ancho={w} icono="package" titulo="Por correo" puesta={envio === 'correo'} onPress={() => setEnvio('correo')} /><Opcion ancho={w} icono="mapPin" titulo="En mano" puesta={envio === 'mano'} onPress={() => setEnvio('mano')} /></View>}
      {pideDir && <>{hoja === 'aceptar' && <Texto tipo="titulo">Dónde te lo manda</Texto>}<Direccion dir={dir} setDir={setDir} /></>}
      {pideCobro && <>{!COMOS_CON_DATO[o.dinero_como] && elige}<TextInput style={campo} value={cobro[como] || ''} onChangeText={(v) => setCobro((x) => ({ ...x, [como]: v }))} placeholder={COMOS_CON_DATO[como].campo} placeholderTextColor={t.medio} keyboardType={como === 'bizum' ? 'phone-pad' : 'email-address'} autoCapitalize="none" /></>}
    </View></Hoja>
    <Hoja abierta={hoja === 'enviado'} alCerrar={cerrar} titulo="¿Lo has enviado?" pie={<Boton texto="Ya lo he enviado" icono="send" onPress={() => hacer('enviado', { seguimiento: seg.trim() }, `${nombre} ya lo sabe`)} />}><View style={{ paddingHorizontal: M, gap: 10 }}><Texto color="medio">Si tiene número de seguimiento, ponlo y lo verá.</Texto><TextInput style={campo} value={seg} onChangeText={setSeg} placeholder="Número de seguimiento" placeholderTextColor={t.medio} autoCapitalize="characters" autoCorrect={false} /></View></Hoja>
    <Hoja abierta={hoja === 'problema'} alCerrar={cerrar} titulo="¿Qué ha pasado?" pie={<Boton texto="Avisar al equipo" icono="flag" onPress={() => hacer('problema', { motivo, texto: texto.trim() }, 'Lo miramos y os escribimos')} />}><View style={{ paddingHorizontal: M, gap: 14 }}><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{MOTIVOS_DE_PROBLEMA.map(([k, x]) => <Ficha key={k} texto={x} puesta={motivo === k} onPress={() => setMotivo(k)} />)}</View><TextInput style={[campo, { height: 100, paddingTop: 15, textAlignVertical: 'top' }]} multiline value={texto} onChangeText={setTexto} placeholder="Cuéntanoslo" placeholderTextColor={t.medio} /></View></Hoja>
  </>
}
// Al acabar: ¿ha ido bien? Es lo que sale en su perfil.
function Valorar({ o, nombre }) {
  const yo = usarYo(); const { releer } = usarSesion(); const t = usarTema()
  const q = useQuery({ queryKey: ['confirmacion', o.confirmacion], enabled: Boolean(o.confirmacion), queryFn: async () => (await confirmacionesPorId([o.confirmacion])) })
  const c = q.data?.get?.(o.confirmacion) || (Array.isArray(q.data) ? q.data[0] : null)
  if (!c || miValoracion(c, yo)) return null
  const dar = async (v) => { vibrar('bien'); const { error } = await supabase.rpc('cambio_valorar', { p_id: o.confirmacion, p_valor: v }); if (error) return avisar(error.message, 'error'); avisar('¡Gracias!', 'bien'); q.refetch(); mirarLogrosDeColeccion(yo, releer, 1500) }
  return <View style={{ marginHorizontal: M, padding: 18, borderRadius: 26, gap: 14, backgroundColor: t.caja }}><Texto tipo="titulo" centro>¿Ha ido bien con {nombre}?</Texto><View style={{ flexDirection: 'row', gap: 10 }}><Boton texto="Todo bien" icono="smile" color="#0b8a60" tinta="#fff" onPress={() => dar('bien')} estilo={{ flex: 1 }} /><Boton suave texto="No" onPress={() => dar('problema')} estilo={{ flex: 1, backgroundColor: t.cajaAlta }} /></View></View>
}
