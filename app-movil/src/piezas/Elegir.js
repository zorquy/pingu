// ELEGIR VARIAS CARTAS (1722), una pieza para expansión, tus cartas, Quiero, Doy y Buscar. Se entra por el botón, por
// el menú de una carta o manteniendo una y arrastrando. Una pantalla: `const E = usarEleccion()`, <Elegir> alrededor de
// su lista, <BotonDeElegir> donde quepa, su cabecera mientras se elige y <BarraDeElegir> al final.
import { useEffect, useMemo, useRef, useState } from 'react'
import { BackHandler, Share, View } from 'react-native'
import { onlineManager, useQueryClient } from '@tanstack/react-query'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, { FadeIn, FadeOut, useSharedValue } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { M, usarAcento, usarTema } from '../base/tema'
import { usarSesion, usarYo } from '../base/sesion'
import { avisar } from '../base/avisar'
import { mirarLogros } from '../base/logros'
import { mirarLogrosDeColeccion } from '../datos/logros-de-coleccion'
import { aparecer } from '../base/muelle'
import { usarFijar } from '../navegacion'
import { ContextoDeElegir, usarDeEleccion, usarMarca } from './eleccion'
import { Boton, Fila } from './base'
import { Copia } from './Copia'
import { PreguntarVersiones } from './CualVersion'
import { Hoja } from './Hoja'
import { Icono } from './Icono'
import { Texto } from './Texto'
import { Toque, vibrar } from './Toque'
import { idiomaPara, idiomaQueVale, mirarIdiomas, usarIdiomas } from '../datos/idiomas'
import { PROPORCION } from './Carta'
import { usarDeseos, usarLineas } from '../datos/coleccion'
import { versionesDeVarias, versionesEn } from '../datos/versiones'
import { anadirLas, darLas, dejarDeDarLas, dejarDeQuererLas, meterLasEnAlbum, plural, quererLas, quitarLas } from '../datos/varias'
import { TAPA, usarAlbumes } from '../pantallas/Album'
import { LinearGradient } from 'expo-linear-gradient'
import { ESTADO_POR_DEFECTO } from '../../../js/cardmarket.js'
import { nombreDeCarta } from '../../../js/catalogo-series.js'
import { versionPosible } from '../../../js/mi-coleccion/variantes.js'

const LETRA = { fontFamily: 'Inter_600SemiBold' }
export const usarActiva = (E) => usarDeEleccion(E, (e) => e.activa())
export const usarElegidas = (E) => usarDeEleccion(E, (e) => (e.activa() ? e.cuantas() : 0))

// El aro y la marca de una casilla. Va dentro de la casilla, encima de su carta.
export function Marca({ k, ancho }) {
  const m = usarMarca(k), a = usarAcento()
  if (m == null) return null
  const si = m === true, cogida = m === 'agarrada'
  return <View pointerEvents="none" style={{ position: 'absolute', zIndex: 5, left: 0, top: 0, width: ancho, height: ancho / PROPORCION, borderRadius: ancho * 0.05, borderWidth: si || cogida ? 3 : 0, borderColor: a.color, backgroundColor: si ? `${a.color}33` : 'transparent' }}>{!cogida && <View style={{ position: 'absolute', top: si ? 3 : 6, right: si ? 3 : 6, width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: si ? a.color : '#ffffffdd', backgroundColor: si ? a.color : 'rgba(6,12,18,.45)', alignItems: 'center', justifyContent: 'center' }}>{si && <Icono nombre="check" tamano={15} color={a.tinta} />}</View>}</View>
}
const cajaDe = (r) => { const c = r?.current?.getBoundingClientRect?.(); return c?.width ? c : null }

// Alrededor de la lista. `lista` es su ref; `lados`, si arrastrar de lado también elige (no donde se pasa de parte).
export function Elegir({ E, items, lista, lados, pista, children }) {
  const yo = usarYo(), activa = usarActiva(E), caja = useRef(null), listo = useSharedValue(0), d = useRef({}).current
  useEffect(() => { E.poner(items) }, [E, items])
  useEffect(() => () => { clearInterval(d.reloj); E.salir() }, [E])
  useEffect(() => { if (!activa) return; const s = BackHandler.addEventListener('hardwareBackPress', () => { E.salir(); return true }); return () => s.remove() }, [activa])
  useEffect(() => E.oir(() => { const q = E.agarrada(); if (q !== d.q) { d.q = q; if (q) { d.k = q; listo.value = 1 } } }), [E])
  const debajo = (x, y) => { const c = cajaDe(caja); if (!c) return null; const X = c.x + x, Y = c.y + y; for (const z of E.casillas) { const r = cajaDe(z.ref); if (r && X >= r.x && X <= r.x + r.width && Y >= r.y && Y <= r.y + r.height) return z } return null }
  const empezar = (k) => { d.k = k; d.antes = E.activa() ? E.foto() : new Set(); d.quita = E.activa() && E.marca(k) === true; d.pinta = true; if (E.pintar(d.antes, k, k, d.quita)) vibrar() }
  const pintar = () => { const z = debajo(d.x, d.y); if (z && E.pintar(d.antes, d.k, z.k, d.quita)) vibrar() }
  // En el borde, la lista sigue sola: más deprisa cuanto más cerca.
  const borde = () => { const c = cajaDe(caja); if (!c) return 0; const arriba = 80 - d.y, abajo = d.y - (c.height - 170); return arriba > 0 ? -Math.min(14, 3 + arriba / 7) : abajo > 0 ? Math.min(14, 3 + abajo / 7) : 0 }
  const seguir = () => { if (d.reloj) return; d.reloj = setInterval(() => { const v = borde(); if (!v || !d.pinta) { clearInterval(d.reloj); d.reloj = null; return } const l = lista.current, y = Math.max(0, (l?.getAbsoluteLastScrollOffset?.() ?? l?.donde?.() ?? 0) + v); l?.scrollToOffset ? l.scrollToOffset({ offset: y, animated: false }) : l?.scrollTo?.({ y, animated: false }); pintar() }, 16) }
  const mover = (x, y, dx, dy) => { d.x = x; d.y = y; if (!d.pinta) { if (!d.k || dx * dx + dy * dy < 144) return; empezar(d.k) } pintar(); if (borde()) seguir() }
  const deLado = (x, y, x0, y0) => { d.x = x; d.y = y; const z = debajo(x0, y0); if (z) { empezar(z.k); pintar() } }
  const soltar = (menu) => { clearInterval(d.reloj); d.reloj = null; const k = d.k, pinto = d.pinta; d.k = null; d.pinta = false; listo.value = 0; if (pinto) E.acabaDePintar(); if (!k || pinto) return; const ya = E.activa(), z = [...E.casillas].find((c) => c.k === k); E.agarrar(null); if (!menu) return; ya ? E.alternar(k) : z?.menu() }
  const manos = useRef({}); manos.current = { mover, deLado, soltar }
  // Un solo gesto y siempre el mismo: si cambiara al empezar a elegir, el dedo que está puesto se quedaría sin él.
  const eligiendo = useSharedValue(0), x0 = useSharedValue(0), y0 = useSharedValue(0), modo = useSharedValue(0)
  useEffect(() => { eligiendo.value = activa && lados ? 1 : 0 }, [activa, lados])
  const gesto = useMemo(() => {
    const mueve = (...n) => manos.current.mover(...n), suelta = (si) => manos.current.soltar(si), lado = (...n) => manos.current.deLado(...n)
    // Se activa si una carta está mantenida y el dedo se mueve, o de lado cuando ya se está eligiendo. Hasta entonces los
    // botones y el deslizar de la lista no se enteran. El borde izquierdo se deja para volver atrás con el dedo.
    return Gesture.Pan().manualActivation(true)
      .onTouchesDown((e) => { 'worklet'; const q = e.allTouches[0]; x0.value = q.x; y0.value = q.y; modo.value = 0 })
      .onTouchesMove((e, s) => {
        'worklet'
        if (modo.value) return
        const q = e.allTouches[0], dx = Math.abs(q.x - x0.value), dy = Math.abs(q.y - y0.value)
        if (listo.value) { modo.value = 1; s.activate() }
        else if (eligiendo.value && x0.value > 24 && dx > 14 && dx > dy * 1.5) { modo.value = 2; s.activate(); scheduleOnRN(lado, q.x, q.y, x0.value, y0.value) }
      })
      .onUpdate((e) => { 'worklet'; if (modo.value) scheduleOnRN(mueve, e.x, e.y, e.x - x0.value, e.y - y0.value) })
      .onTouchesUp(() => { 'worklet'; scheduleOnRN(suelta, true) })
      .onFinalize(() => { 'worklet'; scheduleOnRN(suelta, false) })
  }, [])
  // Sin cuenta no hay dónde guardar: la carta mantenida saca su menú, como siempre.
  return <ContextoDeElegir.Provider value={yo ? E : null}><GestureDetector gesture={gesto}><View ref={caja} collapsable={false} style={{ flex: 1 }}>{children}<Pista E={E} texto={pista} /></View></GestureDetector></ContextoDeElegir.Provider>
}
function Pista({ E, texto = 'Suelta para el menú · Arrastra para elegir' }) {
  const si = usarDeEleccion(E, (e) => Boolean(e.agarrada()) && !e.activa())
  return si ? <Animated.View pointerEvents="none" entering={FadeIn.duration(140)} exiting={FadeOut.duration(100)} style={{ position: 'absolute', bottom: 96, alignSelf: 'center', height: 44, paddingHorizontal: 18, borderRadius: 22, justifyContent: 'center', backgroundColor: 'rgba(6,12,18,.9)' }}><Texto tipo="chico" color="#fff" estilo={LETRA}>{texto}</Texto></Animated.View> : null
}

export function BotonDeElegir({ E, estilo, tamano = 42 }) {
  const t = usarTema(); if (!usarYo()) return null
  return <Toque accessibilityLabel="Seleccionar cartas" vibra="toque" onPress={() => E.entrar()} estilo={[{ width: tamano, height: tamano, borderRadius: tamano / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: t.caja }, estilo]}><Icono nombre="checkSquare" tamano={20} /></Toque>
}
export function CuantasElegidas({ E }) { const n = usarElegidas(E); return <Texto tipo="titulo" accessibilityLiveRegion="polite">{n ? plural(n, 'elegida', 'elegidas') : 'Elige cartas'}</Texto> }
export function DerechaDeElegir({ E }) {
  const t = usarTema(), todas = usarDeEleccion(E, (e) => e.todasPuestas())
  return <View style={{ flexDirection: 'row', gap: 8 }}><Toque vibra="toque" accessibilityLabel={todas ? 'Quitar todas' : 'Seleccionar todas'} onPress={E.todas} estilo={{ height: 42, paddingHorizontal: 16, borderRadius: 21, justifyContent: 'center', backgroundColor: t.caja }}><Texto tipo="fuerte">{todas ? 'Ninguna' : 'Todas'}</Texto></Toque><Toque accessibilityLabel="Salir de seleccionar" onPress={E.salir} estilo={{ width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: t.caja }}><Icono nombre="x" tamano={20} /></Toque></View>
}
// En la cabecera de la pantalla, mientras se elige. Sin flecha de volver: de aquí se sale con la equis o «atrás».
export const cabeceraDeElegir = (E, activa, normal) => (activa ? { headerTitle: () => <CuantasElegidas E={E} />, headerRight: () => <DerechaDeElegir E={E} />, headerBackVisible: false, gestureEnabled: false } : { headerTitle: undefined, headerBackVisible: true, gestureEnabled: true, ...normal })
// La misma, para donde no hay cabecera propia (Quiero, Doy y Buscar): ocupa el sitio de lo que tapa.
export function TiraDeElegir({ E, alto = 59 }) { return <Animated.View entering={FadeIn.duration(160)} style={{ height: alto, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: M }}><CuantasElegidas E={E} /><DerechaDeElegir E={E} /></Animated.View> }

export function BarraDeElegir({ E, abajo }) {
  const activa = usarActiva(E); usarFijar(Boolean(activa))
  return activa ? <Barra E={E} abajo={abajo} /> : null
}
function Barra({ E, abajo }) {
  const t = usarTema(), a = usarAcento(), s = useSafeAreaInsets(), yo = usarYo(), qc = useQueryClient(), { releer: releerPerfil } = usarSesion(), n = usarElegidas(E), ocupada = usarDeEleccion(E, (e) => e.ocupada())
  const lineas = usarLineas().data, deseos = usarDeseos().data, [hoja, setHoja] = useState(null), [v, setV] = useState(null), [fichas, setFichas] = useState(null)
  const L = E.elegidas(), cartas = L.map((x) => x.carta)
  // De cada carta, la línea tuya con más copias; si la lista es de líneas, la suya.
  const tuyas = useMemo(() => { const por = new Map(); for (const l of lineas || []) { const k = `${l.card_id}|${l.market || 'WEST'}`; por.set(k, [...(por.get(k) || []), l]) } return por }, [lineas])
  const lineaDe = (x) => x.linea || (tuyas.get(`${x.carta.id}|${x.carta.market || 'WEST'}`) || []).filter((l) => !x.carta.__variante || versionPosible(l.variante, x.carta) === x.carta.__variante).sort((p, q) => (q.cantidad || 1) - (p.cantidad || 1))[0]
  const mias = [...new Map(L.map(lineaDe).filter(Boolean).map((l) => [l.id, l])).values()].filter((l) => !String(l.id).startsWith('nueva-'))
  const ids = new Set(cartas.map((c) => c.id)), quiero = L.every((x) => x.deseo) ? L.map((x) => x.deseo) : (deseos || []).filter((d) => ids.has(d.card_id))
  const todasQuiero = n > 0 && (L.every((x) => x.deseo) || [...ids].every((id) => quiero.some((d) => d.card_id === id))), dadas = mias.filter((l) => l.cambio > 0), todasDoy = mias.length > 0 && dadas.length === mias.length
  const releer = () => { for (const k of ['lineas', 'deseos', 'valor-ahora']) qc.invalidateQueries({ queryKey: [k, yo] }) }
  const hacer = async (f) => {
    if (E.ocupada()) return
    if (!onlineManager.isOnline()) return avisar('Para varias a la vez hace falta señal', 'error')
    setHoja(null); E.ocupar(true)
    try {
      const r = await f(); releer(); E.salir()
      avisar(r.texto, 'success', r.deshacer && { texto: 'Deshacer', hacer: async () => { try { await r.deshacer(); avisar('Como estaba') } catch (e) { avisar(e.message || 'No se ha podido deshacer', 'error') } releer(); if (r.despues) r.despues() } }); r.despues?.()
    } catch (e) { releer(); E.ocupar(false); avisar(e.message || 'No se ha podido guardar', 'error') }
  }
  const guardar = (filas) => hacer(async () => { const r = await anadirLas(yo, filas); mirarLogros(yo, { coleccion: { cartas: new Set([...(lineas || []).map((l) => l.card_id), ...filas.map((f) => f.card_id)]).size } }, releerPerfil); mirarLogrosDeColeccion(yo, releerPerfil, 7000); return r })
  const anadir = () => {
    // Las que ya son una copia tuya, otra igual; las demás, su idioma y su estado una vez para todas.
    if (L.every((x) => x.linea)) return guardar(L.map(({ linea: l }) => ({ card_id: l.card_id, market: l.market || 'WEST', idioma: l.idioma, estado: l.estado, variante: l.variante || 'normal', cantidad: 1 })))
    setV({ idioma: idiomaPara(cartas[0]), estado: ESTADO_POR_DEFECTO, cantidad: 1 }); setHoja('anadir')
  }
  // A la que no salió en ese idioma, el suyo.
  const suIdioma = (c) => idiomaQueVale(c, v.idioma)
  const meter = (dichas) => guardar(L.map(({ k, carta: c }) => ({ card_id: c.id, market: c.market || 'WEST', idioma: suIdioma(c), estado: v.estado, variante: c.__variante || dichas[k] || 'normal', cantidad: v.cantidad })))
  const preguntar = async () => {
    const faltan = L.filter((x) => !x.carta.__variante); E.ocupar(true); await mirarIdiomas(cartas); if (!faltan.length) { E.ocupar(false); return meter({}) }
    const V = await versionesDeVarias(faltan.map((x) => x.carta)); E.ocupar(false)
    const F = faltan.map((x) => ({ id: x.k, carta: x.carta, versiones: versionesEn(V.get(`${x.carta.id}|${x.carta.market || 'WEST'}`), suIdioma(x.carta), x.carta) })), claras = Object.fromEntries(F.filter((f) => f.versiones.length < 2).map((f) => [f.id, f.versiones[0]?.id || 'normal'])), dudosas = F.filter((f) => f.versiones.length > 1)
    if (!dudosas.length) return meter(claras)
    setHoja(null); setFichas({ L: dudosas, claras })
  }
  const compartir = () => { setHoja(null); Share.share({ message: `${plural(L.length, 'carta', 'cartas')}:\n${L.slice(0, 150).map(({ carta: c }) => `· ${nombreDeCarta(c)} (${c.tcg_sets?.tcg_online_code || String(c.set_id || '').toUpperCase()} ${c.local_id})`).join('\n')}${L.length > 150 ? `\n…y ${L.length - 150} más` : ''}` }).catch(() => {}) }
  const O = [
    ['plus', 'Añadir', anadir],
    todasQuiero ? ['heartLleno', 'Ya no', () => hacer(() => dejarDeQuererLas(yo, quiero)), 'Quitar de Quiero'] : ['heart', 'Quiero', () => hacer(() => quererLas(yo, cartas))],
    todasDoy ? ['gift', 'Ya no', () => hacer(() => dejarDeDarLas(yo, dadas)), 'Dejar de darlas'] : ['gift', 'Doy', () => (mias.length ? hacer(() => darLas(yo, mias, L.length - L.filter(lineaDe).length)) : avisar('Solo puedes dar cartas que tienes', 'error'))],
    ['book', 'Álbum', () => setHoja('album')],
    ['moreHorizontal', 'Más', () => setHoja('mas')],
  ]
  return <>
    <Animated.View entering={aparecer()} style={{ position: 'absolute', left: 12, right: 12, bottom: abajo ?? s.bottom + 14, zIndex: 20, flexDirection: 'row', paddingVertical: 8, paddingHorizontal: 6, borderRadius: 28, backgroundColor: t.oscuro ? t.cajaAlta : t.caja, boxShadow: '0 10px 30px rgba(0,0,0,.45)' }}>{O.map(([i, x, f, dicho], j) => <Toque key={j} vibra="toque" accessibilityLabel={dicho || x} accessibilityState={{ disabled: !n || ocupada }} disabled={!n || ocupada} onPress={f} estilo={{ flex: 1, alignItems: 'center', gap: 4, paddingVertical: 6, opacity: n && !ocupada ? 1 : 0.45 }}><View style={{ width: 48, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: j || !n ? 'transparent' : a.color }}><Icono nombre={i} tamano={22} color={j || !n ? 'texto' : a.tinta} /></View><Texto tipo="nota" maxFontSizeMultiplier={1.15} numberOfLines={1} estilo={LETRA}>{x}</Texto></Toque>)}</Animated.View>
    <Hoja abierta={hoja === 'anadir'} alCerrar={() => setHoja(null)} titulo={`Añadir ${plural(n, 'carta', 'cartas')}`} pie={<Boton ancho desactivado={ocupada} texto={ocupada ? 'Un momento…' : `Añadir ${n === 1 ? 'la carta' : `las ${n}`}`} onPress={preguntar} />}>{v && <Copia varias corta v={v} carta={cartas[0]} cartas={cartas} poner={(c) => setV((x) => ({ ...x, ...c }))} />}</Hoja>
    <PreguntarVersiones fichas={fichas?.L} alCerrar={() => setFichas(null)} alAcabar={(d) => { const c = fichas.claras; setFichas(null); meter({ ...c, ...d }) }} />
    <Hoja abierta={hoja === 'album'} alCerrar={() => setHoja(null)} titulo="¿A qué álbum?"><Albumes elegir={(x) => hacer(async () => ({ ...(await meterLasEnAlbum(x.id, cartas)), despues: () => { qc.invalidateQueries({ queryKey: ['album', x.id] }); qc.invalidateQueries({ queryKey: ['albumes'] }) } }))} /></Hoja>
    <Hoja abierta={hoja === 'mas'} alCerrar={() => setHoja(null)} titulo={plural(n, 'elegida', 'elegidas')}>
      <Fila titulo="Compartir la lista" debajo="Para mandarla a quien quieras" izquierda={<Icono nombre="share" color="medio" />} onPress={compartir} sinRaya={!mias.length && (todasQuiero || !quiero.length)} />
      {!todasQuiero && quiero.length > 0 && <Fila titulo="Quitar de Quiero" debajo={plural(quiero.length, 'la buscas', 'las buscas')} izquierda={<Icono nombre="heart" color="medio" />} onPress={() => hacer(() => dejarDeQuererLas(yo, quiero))} />}
      {!todasDoy && dadas.length > 0 && <Fila titulo="Dejar de darlas" debajo={plural(dadas.length, 'la das', 'las das')} izquierda={<Icono nombre="gift" color="medio" />} onPress={() => hacer(() => dejarDeDarLas(yo, dadas))} />}
      {mias.length > 0 && <Fila sinRaya titulo="Quitar de tu colección" debajo={mias.length === 1 ? 'Una copia' : `Una copia de cada una: ${mias.length}`} izquierda={<Icono nombre="trash" color="#e5484d" />} onPress={() => hacer(() => quitarLas(yo, mias))} />}
    </Hoja>
  </>
}
function Albumes({ elegir }) {
  const { data } = usarAlbumes(), t = usarTema()
  if (!data) return <Texto color="medio" centro estilo={{ padding: 20 }}>Un momento…</Texto>
  if (!data.length) return <Texto color="medio" centro estilo={{ padding: 20 }}>Aún no tienes ninguno. Créalo en Cartas, Álbumes.</Texto>
  return data.map((x) => <Toque key={x.id} vibra="golpe" onPress={() => elegir(x)} estilo={{ minHeight: 62, flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: M, borderBottomWidth: 1, borderColor: t.raya }}><View style={{ width: 30, height: 40, borderRadius: 6, overflow: 'hidden' }}><LinearGradient colors={TAPA[x.tapa] || TAPA.azul} style={{ flex: 1 }} /></View><Texto tipo="fuerte" numberOfLines={1} estilo={{ flex: 1 }}>{x.nombre}</Texto><Icono nombre="chevronRight" tamano={18} color="tenue" /></Toque>)
}
