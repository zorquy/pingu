// Los seis retos del día, jugados con el dedo. Las preguntas y el resultado los pone el mismo
// árbitro que en la web (retos_jugar): la app solo los pinta y manda cada jugada.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ScrollView, View, useWindowDimensions } from 'react-native'
import { Image } from 'expo-image'
import { LinearGradient } from 'expo-linear-gradient'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, { FadeIn, FadeInDown, LinearTransition, ZoomIn, interpolate, useAnimatedStyle, useSharedValue, cancelAnimation, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { M, Seccion, usarTema } from '../base/tema'
import { usarSesion, usarYo } from '../base/sesion'
import { supabase } from '../base/supabase'
import { cliente, lanzar } from '../base/datos'
import { avisar } from '../base/avisar'
import { mirarLogros } from '../base/logros'
import { Texto } from '../piezas/Texto'
import { Toque, vibrar } from '../piezas/Toque'
import { Icono } from '../piezas/Icono'
import { Pokemon } from '../piezas/Pokemon'
import { Carta, PROPORCION } from '../piezas/Carta'
import { Boton, Fallo, Silueta, Siluetas, Vacio, deLaWeb } from '../piezas/base'
import { COLOR_RETO } from '../base/color-reto'
import { hoyDeEseReto } from '../datos/retos-cuentas'
import { usarHoyDeUnReto } from '../datos/retos-de-todos'
import { CampoDeBuscar } from '../piezas/CampoDeBuscar'
import { FlashList } from '@shopify/flash-list'
import { ElegirSet } from '../piezas/ElegirSet'
import { CaraACara, Llega, usarRetar } from '../piezas/Duelo'
import { usarRetardo } from '../datos/buscar'
import { logosDe, nombreSet, usarSets } from '../datos/coleccion'
import { buscarCartasUnaVez, buscarComoEnCartas } from '../../../js/buscar-cartas.js'
import { ordenarPorExpansion } from '../../../js/buscador.js'
import { nombreDeCarta } from '../../../js/catalogo-series.js'
import { diaLibre, otraLibre } from '../../../js/retos-libre.js'
import { euros } from '../../../js/cardmarket.js'
import { RETOS, xpDe } from '../../../js/retos-xp.js'
import { diaDeHoy, pedirTablero, vigencia } from '../datos/reto-del-dia'
import { POKEMON_POR_DEX } from '../../../js/torneos/sprites-pokemon.js'

const FUNCION = { carta: 'carta-del-dia', caro: 'mas-caro', silueta: 'quien-es', ordena: 'ordena-precio', expansion: 'que-expansion', parejas: 'parejas' }
const claveFicha = (j) => `pokedoc-ficha-${j}`
const fichaDe = (j, dia) => { try { const g = JSON.parse(localStorage.getItem(claveFicha(j)) || 'null'); return g?.dia === dia ? g : null } catch { return null } }

export function usarRetosDeHoy() {
  const yo = usarYo()
  const dia = diaDeHoy()
  const q = useQuery({ queryKey: ['retos', yo, dia], queryFn: async () => {
    const local = Object.fromEntries(RETOS.map((r) => [r.juego, fichaDe(r.juego, dia)]).filter(([, g]) => g?.hecho).map(([j, g]) => [j, { xp: 0, ...g.hecho }]))
    if (!yo) return { hechos: local, racha: 0 }
    const [r, n] = await Promise.all([supabase.from('retos_resultados').select('juego, xp, aciertos, total').eq('user_id', yo).eq('day', dia), supabase.rpc('retos_mis_numeros', { p_dias: 7 })])
    return { hechos: Object.fromEntries((r.data || []).map((x) => [x.juego, x])), racha: n.data?.racha ?? n.data?.racha_actual ?? 0 }
  } })
  return { hechos: q.data?.hechos || {}, racha: Number(q.data?.racha) || 0, releer: q.refetch }
}
const tableroDe = (juego, dia, libre) => ({ queryKey: ['reto', juego, libre || dia], staleTime: vigencia(libre, dia), queryFn: () => pedirTablero(FUNCION[juego], { libre, hoy: dia }) })
const fotosDe = (p) => [p.foto, ...(p.cartas || []).map((c) => c.foto), ...(p.rondas || []).flatMap((r) => [r.foto, ...(r.opciones || []).map((o) => o.logo_tcggo || o.logo_scrydex)])].filter((u) => typeof u === 'string' && u).map(deLaWeb)
// Lo que se va a jugar baja antes de tocarlo, con sus fotos: por eso la lista de retos y el final
// de uno lo llaman. De uno en uno, para no quitarle sitio a lo que se está viendo.
export async function prepararRetos(juegos, libre) {
  const dia = diaDeHoy()
  for (const j of juegos) try { const p = await cliente.fetchQuery(tableroDe(j, dia, libre)); await Image.prefetch(fotosDe(p), 'memory-disk') } catch {}
}
// Con `libre` es «otra»: una partida de más, sin XP ni racha, y las hay para repetir sin fin.
async function jugar(juego, dia, jugada, libre) {
  const cual = libre ? `${juego}-libre` : juego; if (libre) dia = diaLibre(libre)
  const { data, error } = await supabase.rpc('retos_jugar', { p_juego: juego, p_dia: dia, p_libre: libre || null, p_jugada: jugada, p_ficha: fichaDe(cual, dia)?.ficha || null })
  if (error) throw new Error(String(error.message).replace(/^reto:\s*/, ''))
  const E = data.estado
  try { localStorage.setItem(claveFicha(cual), JSON.stringify({ dia, ficha: data.ficha, hecho: E?.terminada ? { xp: data.guardado?.xp || 0 } : null })) } catch {}
  if (E?.terminada && jugada && !libre) cliente.invalidateQueries({ queryKey: ['retos'] })
  return data
}
export default function Reto({ route, navigation }) {
  const { juego, libre, reta } = route.params
  const r = RETOS.find((x) => x.juego === juego)
  const s = useSafeAreaInsets()
  const hoy = useMemo(() => diaDeHoy(), [])
  const [p, setP] = useState(null)
  const [fallo, setFallo] = useState(null)
  const [fin, setFin] = useState(false)
  const en = useRef(false)
  const tablero = tableroDe(juego, hoy, libre)
  const pub = useQuery(tablero)
  // El árbitro juega SIEMPRE el día del tablero que se ve.
  const dia = (!libre && pub.data?.dia) || hoy
  // El tablero lo crea su función la primera vez que se pide: el árbitro no lo conoce hasta
  // entonces. En «otra» se espera siempre; en el del día, solo si el árbitro dice que no está.
  const abrir = async () => {
    setFallo(null)
    try {
      if (libre) await cliente.fetchQuery(tablero)
      const pronto = libre ? null : jugar(juego, hoy, null, libre).catch(() => null)
      const suyo = (!libre && (await cliente.fetchQuery(tablero)).dia) || hoy, ya = await pronto
      const d = ya && suyo === hoy ? ya : await jugar(juego, suyo, null, libre)
      setP(d); if (d.estado.terminada) setFin(true)
    } catch (e) { setFallo(e) }
  }
  useEffect(() => { abrir() }, [])
  useLayoutEffect(() => navigation.setOptions({ headerShown: false }), [])
  // Manda una jugada; `ver` son los milisegundos que se enseña el resultado antes de seguir.
  const mandar = async (jugada, ver = 900) => {
    if (en.current) return null
    en.current = true
    try {
      const d = await jugar(juego, dia, jugada, libre)
      const bien = d.eco?.bien === true || d.eco?.pareja === true || (Array.isArray(d.eco?.bien) && d.eco.bien.every(Boolean)) || d.eco?.det?.nombre?.estado === 'si'
      if (juego !== 'parejas' || d.eco?.pareja != null) vibrar(bien ? 'bien' : 'mal')
      const seguir = () => { setP(d); en.current = false; if (d.estado.terminada) setTimeout(() => setFin(true), juego === 'caro' || juego === 'expansion' ? 0 : 500) }
      ver ? setTimeout(seguir, ver) : seguir()
      return d.eco
    } catch (e) { en.current = false; avisar(e.message || 'No ha llegado', 'error'); return null }
  }
  const Juego = JUEGOS[juego]
  const E = p?.estado
  return (
    <Seccion value="Aprender"><View style={{ flex: 1, backgroundColor: COLOR_RETO[juego] }}>
      <LinearGradient colors={['transparent', 'rgba(4,10,18,.5)']} style={{ position: 'absolute', inset: 0 }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: s.top + 6, paddingHorizontal: 12, height: s.top + 60 }}>
        <Toque accessibilityLabel="Salir" hunde={0.88} onPress={navigation.goBack} estilo={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Icono nombre="x" tamano={26} color="#fff" /></Toque>
        <Texto tipo="titulo" color="#fff" numberOfLines={1} estilo={{ flex: 1, textAlign: 'center' }}>{r.titulo}</Texto><View style={{ width: 44 }} />
      </View>
      <View style={{ flex: 1, paddingBottom: s.bottom + 12 }}>
        {reta && !fin && !libre && <Llega reta={reta} dia={dia} titulo={r.titulo} />}
        {fallo || pub.isError ? <Claro><Fallo reintentar={() => { abrir(); pub.refetch() }} /></Claro> : !E || !pub.data ? <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><Silueta alto={330} ancho={236} radio={16} /></View> : fin ? <Final juego={juego} libre={libre} reta={reta} dia={dia} p={p} pub={pub.data} navigation={navigation} /> : <Juego E={E} pub={pub.data} mandar={mandar} />}
      </View>
    </View></Seccion>
  )
}
const Claro = ({ children }) => { const t = usarTema(); return <View style={{ flex: 1, margin: 16, borderRadius: 24, justifyContent: 'center', backgroundColor: t.fondo }}>{children}</View> }
const Puntos = ({ tira, n }) => <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8, paddingVertical: 8 }}>{Array.from({ length: n }, (_, i) => <View key={i} style={{ width: tira.length === i ? 26 : 12, height: 12, borderRadius: 6, backgroundColor: tira[i] === true ? '#4ade80' : tira[i] === false ? '#ff8080' : i === tira.length ? '#fff' : '#ffffff4d' }} />)}</View>
const FONDO = 'rgba(6,12,20,.44)', RAYA = 'rgba(255,255,255,.18)'
const colorDe = (e, base = FONDO) => (e === 'bien' ? '#17905a' : e === 'mal' ? '#c93d4a' : base)
// Contesta en el acto: se enciende al tocarlo y late hasta que llega el resultado.
function Blanco({ texto, icono, onPress, estado, estilo, chico, color, latiendo, children }) {
  const l = useSharedValue(0)
  useEffect(() => { if (latiendo) l.value = withRepeat(withTiming(1, { duration: 380 }), -1, true); else { cancelAnimation(l); l.value = 0 } }, [latiendo])
  const brillo = useAnimatedStyle(() => ({ opacity: 0.12 + l.value * 0.3 }))
  return <Toque vibra="toque" onPress={onPress} estilo={[{ minHeight: 60, borderRadius: 22, overflow: 'hidden', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, paddingHorizontal: 14, backgroundColor: colorDe(estado, color), borderWidth: 2, borderColor: latiendo ? '#fff' : estado ? 'transparent' : RAYA }, estilo]}>{latiendo && <Animated.View style={[{ position: 'absolute', inset: 0, backgroundColor: '#fff' }, brillo]} />}{children || <>{icono && <Icono nombre={icono} tamano={23} color="#fff" />}<Texto tipo={chico ? 'chico' : 'boton'} centro color="#fff" numberOfLines={2} estilo={{ fontFamily: 'Outfit_600SemiBold' }}>{texto}</Texto></>}</Toque>
}
const FotoReto = ({ src, ancho, alto = ancho / PROPORCION, contain, estilo }) => <Image source={deLaWeb(src)} style={[{ width: ancho, height: alto, borderRadius: contain ? 0 : ancho * 0.045 }, estilo]} contentFit={contain ? 'contain' : 'cover'} transition={260} cachePolicy="memory-disk" />
export const nombreDex = (d) => { const x = POKEMON_POR_DEX[d - 1] || POKEMON_POR_DEX.find((y) => Array.isArray(y) && y[0] === d); const n = Array.isArray(x) ? x[1] : x; return n ? n[0].toUpperCase() + n.slice(1) : `Nº ${d}` }

function Silu({ E, pub, mandar }) {
  const { width, height } = useWindowDimensions()
  const [eco, setEco] = useState({}); const [va, setVa] = useState(null)
  const dicho = new Set(E.elegidos || [])
  const l = Math.min(width - 60, height * 0.42)
  const toca = async (d) => { setVa(d); const e = await mandar({ dex: d }, 480); setVa(null); if (e) setEco((x) => ({ ...x, [d]: e.bien ? 'bien' : 'mal' })) }
  return <View style={{ flex: 1, justifyContent: 'space-between' }}><View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><FotoReto src={E.foto || pub.foto} ancho={l} alto={l} contain /></View><Texto centro color="#ffffffd9" estilo={{ paddingBottom: 12 }}>{['Está borrosa: si aciertas ahora vale más', 'Te quedan 2 intentos', 'Último intento'][Math.min(2, dicho.size)]}</Texto><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: 16 }}>{pub.opciones.map((d) => <Blanco key={d} latiendo={va === d} texto={nombreDex(d)} estado={eco[d] || (dicho.has(d) ? 'mal' : null)} onPress={() => !dicho.has(d) && !eco[d] && toca(d)} estilo={{ width: (width - 42) / 2, minHeight: 64 }} />)}</View></View>
}
function Caro({ E, pub, mandar }) {
  const { width, height } = useWindowDimensions()
  const n = E.respuestas.length
  const a = pub.cartas[n], b = pub.cartas[n + 1]
  const [eco, setEco] = useState(null)
  useEffect(() => setEco(null), [n])
  const w = Math.min((width - 48) / 2, (height - 380) * PROPORCION)
  const x = useSharedValue(0)
  const [va, setVa] = useState(null)
  const toca = async (q) => { setVa(q); x.value = withSequence(withTiming(q === 'mas' ? -26 : 26, { duration: 120 }), withSpring(0)); const e = await mandar({ respuesta: q }, 850); setVa(null); if (e) setEco(e) }
  // Se contesta también con el dedo: la carta hacia arriba (más cara) o hacia abajo (más barata).
  const dedo = Gesture.Pan().onChange((e) => { x.value = e.translationY }).onEnd((e) => { if (Math.abs(x.value) > 80 || Math.abs(e.velocityY) > 900) scheduleOnRN(toca, x.value < 0 ? 'mas' : 'menos'); x.value = withSpring(0) })
  const mueve = useAnimatedStyle(() => ({ transform: [{ translateY: x.value }] }))
  if (!b) return null
  const lado = (c, precio, bien) => <View style={{ alignItems: 'center', gap: 10, width: w }}><FotoReto src={c.foto} ancho={w} /><Texto tipo="chico" color="#fff" centro numberOfLines={2}>{c.name_es || c.name}</Texto><View style={{ height: 36, paddingHorizontal: 16, borderRadius: 18, justifyContent: 'center', backgroundColor: bien == null ? '#ffffff2e' : bien ? '#1f9d5b' : '#d64550' }}><Texto tipo="titulo" color="#fff">{precio == null ? '?' : bien == null ? euros(precio) : <Contando a={precio} />}</Texto></View></View>
  return <View style={{ flex: 1, justifyContent: 'space-between' }}><Puntos tira={E.respuestas} n={5} /><Animated.View key={n} entering={FadeInDown.springify().damping(18)} style={{ flexDirection: 'row', justifyContent: 'center', gap: 16 }}>{lado(a, E.precios[n])}<GestureDetector gesture={dedo}><Animated.View style={mueve}>{lado(b, eco?.precio, eco ? eco.bien : null)}</Animated.View></GestureDetector></Animated.View><View style={{ paddingHorizontal: 16, gap: 10 }}><Texto centro color="#ffffffd9">¿La de la derecha es más cara o más barata?</Texto><View style={{ flexDirection: 'row', gap: 10 }}><Blanco texto="Más barata" icono="arrowDown" color="#be185d" latiendo={va === 'menos'} onPress={() => !eco && !va && toca('menos')} estilo={{ flex: 1, minHeight: 78 }} /><Blanco texto="Más cara" icono="abrir" color="#0d7a57" latiendo={va === 'mas'} onPress={() => !eco && !va && toca('mas')} estilo={{ flex: 1, minHeight: 78 }} /></View></View></View>
}
function Ordena({ E, pub, mandar }) {
  const { width, height } = useWindowDimensions()
  const [orden, setOrden] = useState(() => E.intentos?.at(-1) || pub.cartas.map((c) => c.id))
  const [bien, setBien] = useState(E.bien?.at(-1) || null)
  const alto = Math.min(132, (height - 320) / 4)
  const mover = (de, a) => { setOrden((o) => { const n = [...o]; n.splice(a, 0, n.splice(de, 1)[0]); return n }); setBien(null); vibrar() }
  const comprobar = async () => { const e = await mandar({ orden }, 700); if (e) setBien(e.bien) }
  return <View style={{ flex: 1, justifyContent: 'space-between', paddingHorizontal: 16 }}><View style={{ gap: 8 }}><View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingVertical: 4 }}><Icono nombre="arrowDown" tamano={17} color="#fff" /><Texto tipo="fuerte" color="#fff">La más barata, arriba</Texto></View>{orden.map((id, i) => <FilaOrdena key={id} c={pub.cartas.find((x) => x.id === id)} i={i} alto={alto} mover={mover} ancho={width - 32} estado={bien ? (bien[i] ? 'bien' : 'mal') : null} />)}</View><View style={{ gap: 10 }}><Texto tipo="chico" centro color="#ffffffd9">{3 - (E.intentos?.length || 0)} {3 - (E.intentos?.length || 0) === 1 ? 'intento' : 'intentos'}</Texto><Blanco texto="Comprobar" icono="check" onPress={comprobar} /></View></View>
}
function FilaOrdena({ c, i, alto, mover, ancho, estado }) {
  const y = useSharedValue(0), z = useSharedValue(0)
  const paso = alto + 8
  const dedo = Gesture.Pan().onStart(() => { z.value = 1; scheduleOnRN(vibrar, 'golpe') }).onChange((e) => { y.value = e.translationY }).onEnd(() => { const a = Math.max(0, Math.min(3, i + Math.round(y.value / paso))); if (a !== i) scheduleOnRN(mover, i, a); y.value = withSpring(0, { damping: 22, stiffness: 300 }); z.value = 0 })
  const st = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }, { scale: withTiming(z.value ? 1.03 : 1, { duration: 120 }) }], zIndex: z.value ? 5 : 0 }))
  const dibujo = ancho * 1.02
  return <GestureDetector gesture={dedo}><Animated.View layout={LinearTransition.springify().damping(20)} style={[{ width: ancho, height: alto, borderRadius: 24, overflow: 'hidden', backgroundColor: '#0d1a24', borderWidth: 3, borderColor: estado ? colorDe(estado) : 'transparent' }, st]}>
    <FotoReto src={c.foto} ancho={dibujo} estilo={{ position: 'absolute', left: ancho * 0.12, top: -dibujo * 0.2 }} />
    <LinearGradient colors={estado ? [`${colorDe(estado)}`, `${colorDe(estado)}99`, `${colorDe(estado)}00`] : ['rgba(6,12,20,.95)', 'rgba(6,12,20,.55)', 'rgba(6,12,20,0)']} locations={[0, 0.45, 0.85]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ position: 'absolute', inset: 0 }} />
    <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 13, paddingHorizontal: 12 }}><FotoReto src={c.foto} ancho={(alto - 22) * PROPORCION} estilo={{ boxShadow: '0 6px 14px rgba(0,0,0,.5)' }} /><Texto tipo="titulo" color="#fff" numberOfLines={2} estilo={{ flex: 1 }}>{c.name_es || c.name}</Texto><View style={{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(6,12,20,.72)' }}>{estado ? <Icono nombre={estado === 'bien' ? 'check' : 'x'} tamano={20} color="#fff" /> : <Icono nombre="moreHorizontal" tamano={20} color="#fff" />}</View></View></Animated.View></GestureDetector>
}
// El precio que se descubre sube contando hasta el suyo.
function Contando({ a }) {
  const [v, setV] = useState(0)
  useEffect(() => { const t0 = Date.now(); let r; const paso = () => { const k = Math.min(1, (Date.now() - t0) / 460); setV(a * (1 - Math.pow(1 - k, 3))); if (k < 1) r = requestAnimationFrame(paso) }; paso(); return () => cancelAnimationFrame(r) }, [a])
  return euros(v)
}
const lg = (o) => o.logo_tcggo || o.logo_scrydex
function Expa({ E, pub, mandar }) {
  const { width, height } = useWindowDimensions()
  const n = E.elegidas.length
  const r = pub.rondas[n]
  const [eco, setEco] = useState(null)
  useEffect(() => setEco(null), [n])
  const [va, setVa] = useState(null)
  if (!r) return null
  const toca = async (id) => { setVa(id); const e = await mandar({ set: id }, 800); setVa(null); if (e) setEco({ ...e, mia: id }) }
  const h = height - 430
  return <View style={{ flex: 1, justifyContent: 'space-between' }}><Puntos tira={E.tira} n={5} /><Animated.View key={n} entering={FadeInDown.springify().damping(18)} style={{ alignItems: 'center' }}><FotoReto src={r.foto} ancho={Math.min(width * 0.62, h * PROPORCION)} /></Animated.View><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: 16 }}>{r.opciones.map((o) => { const st = eco && (o.id === eco.buena ? 'bien' : o.id === eco.mia ? 'mal' : null); return <Blanco key={o.id} estado={st} latiendo={va === o.id} onPress={() => !eco && !va && toca(o.id)} estilo={{ width: (width - 42) / 2, minHeight: 92, flexDirection: 'column', gap: 6, paddingVertical: 10 }}>{lg(o) && !st && <Image source={lg(o)} blurRadius={22} style={{ position: 'absolute', left: -40, right: -40, top: -30, bottom: -30, opacity: 0.5 }} contentFit="cover" cachePolicy="memory-disk" />}{lg(o) && <Image source={lg(o)} style={{ width: '86%', height: 42 }} contentFit="contain" cachePolicy="memory-disk" />}<Texto tipo="nota" color="#fff" centro numberOfLines={1} estilo={{ fontFamily: 'Inter_600SemiBold' }}>{o.name}</Texto></Blanco> })}</View></View>
}
function Parejas({ E, pub, mandar }) {
  const { width, height } = useWindowDimensions()
  const [vistas, setVistas] = useState(() => ({ ...E.descubiertas, ...(E.abierta ? { [E.abierta.hueco]: E.abierta.carta } : {}) }))
  const [hechas, setHechas] = useState(() => new Set(Object.keys(E.descubiertas || {}).map(Number)))
  const [abierta, setAbierta] = useState(E.abierta?.hueco ?? null)
  const w = Math.min((width - 32 - 24) / 3, ((height - 250) / 4 - 8) * PROPORCION)
  const toca = async (h) => {
    if (vistas[h] != null) return
    vibrar()
    const e = await mandar({ hueco: h }, 0)
    if (!e) return
    setVistas((v) => ({ ...v, [h]: e.carta }))
    if (e.pareja == null) return setAbierta(h)
    setAbierta(null)
    if (e.pareja) setHechas((s) => new Set([...s, h, e.otro]))
    else setTimeout(() => setVistas((v) => { const n = { ...v }; delete n[h]; delete n[e.otro]; return n }), 900)
  }
  return <View style={{ flex: 1, justifyContent: 'space-between' }}><Texto centro color="#ffffffd9">{E.movimientos} {E.movimientos === 1 ? 'movimiento' : 'movimientos'} · {hechas.size / 2} de 6</Texto><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center', width: w * 3 + 24, alignSelf: 'center' }}>{Array.from({ length: 12 }, (_, h) => <CartaVuelta key={h} ancho={w} carta={vistas[h] != null ? pub.cartas[vistas[h]] : null} hecha={hechas.has(h)} onPress={() => toca(h)} />)}</View><View style={{ height: 10 }} /></View>
}
function CartaVuelta({ ancho, carta, hecha, onPress }) {
  const g = useSharedValue(carta ? 1 : 0), sal = useSharedValue(1)
  const ult = useRef(carta)
  if (carta) ult.current = carta
  useEffect(() => { g.value = withTiming(carta ? 1 : 0, { duration: 280 }) }, [Boolean(carta)])
  useEffect(() => { if (hecha) sal.value = withDelay(260, withSequence(withSpring(1.08), withSpring(1))) }, [hecha])
  const cara = useAnimatedStyle(() => ({ position: 'absolute', backfaceVisibility: 'hidden', transform: [{ perspective: 900 }, { rotateY: `${interpolate(g.value, [0, 1], [180, 360])}deg` }] }))
  const dorso = useAnimatedStyle(() => ({ backfaceVisibility: 'hidden', transform: [{ perspective: 900 }, { rotateY: `${interpolate(g.value, [0, 1], [0, 180])}deg` }] }))
  const caja = useAnimatedStyle(() => ({ transform: [{ scale: sal.value }] }))
  return <Toque hunde={0.95} accessibilityLabel={carta ? carta.name : 'Carta boca abajo'} onPress={onPress}><Animated.View style={[{ width: ancho, height: ancho / PROPORCION }, caja]}><Animated.View style={dorso}><Image source={require('../../recursos/dorso.webp')} style={{ width: ancho, height: ancho / PROPORCION, borderRadius: ancho * 0.06 }} contentFit="cover" /></Animated.View><Animated.View style={cara}>{ult.current && <Carta carta={ult.current} ancho={ancho} />}</Animated.View></Animated.View></Toque>
}
// Todas las que pueden ser, por expansiones y de la más nueva a la más vieja, como en la web.
const COLUMNAS = 'id,market,set_id,local_id,name,name_es,name_en,image_path,image_scrydex,image_tcggo,types,rarity,rarity_en,dex_ids,tcg_sets(name,name_en,tcg_online_code,serie_id,serie_name,serie_name_en,oculto,release_date)'
function Posibles({ b, set, dice }) {
  const t = usarTema(); const { width } = useWindowDimensions(); const w = (width - 32 - 20) / 3
  const { sets } = usarSets('WEST'); const x = usarRetardo(b.trim())
  const q = useQuery({ queryKey: ['cual-es', x.toLowerCase(), set?.id || ''], meta: { guardar: false }, staleTime: Infinity, placeholderData: (y) => y, queryFn: async () => {
    const poke = (c) => { c = c.in('category', ['Pokemon', 'Pokémon']); return set ? c.eq('set_id', set.id) : c }
    if (x.length < 2) return (await buscarCartasUnaVez('', 400, { columnas: COLUMNAS, market: 'WEST', filtrar: poke })).sort((a, b) => String(a.local_id).localeCompare(String(b.local_id), 'es', { numeric: true }))
    const r = await buscarComoEnCartas(x, 800, { columnas: COLUMNAS, market: 'WEST', sets, filtrar: poke })
    return ordenarPorExpansion(r.lista, r.leida, sets)
  } })
  const filas = useMemo(() => { const F = []; const n = new Map(); for (const c of q.data || []) n.set(c.set_id, (n.get(c.set_id) || 0) + 1); let de = null; for (const c of q.data || []) { if (c.set_id !== de) { de = c.set_id; F.push({ id: `s-${de}`, set: sets.find((s) => s.id === de) || { id: de, market: 'WEST', ...c.tcg_sets }, n: n.get(de) }) } if (F.at(-1).L?.length < 3) F.at(-1).L.push(c); else F.push({ id: c.id, L: [c] }) } return F }, [q.data, sets])
  return <View style={{ flex: 1, marginHorizontal: 8, borderRadius: 24, overflow: 'hidden', backgroundColor: t.fondo, opacity: q.isPlaceholderData ? 0.6 : 1 }}><FlashList data={filas} keyExtractor={(f) => f.id} getItemType={(f) => (f.set ? 'set' : 'cartas')} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={{ paddingBottom: 30 }}
    ListEmptyComponent={q.isPending ? <Siluetas n={4} alto={120} /> : q.isError ? <Fallo reintentar={q.refetch} /> : <Vacio icono="search" titulo="Ninguna se llama así" />}
    renderItem={({ item: f }) => f.set ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingTop: 18, paddingBottom: 10 }}><Image source={logosDe(f.set)[0]} style={{ width: 74, height: 30 }} contentFit="contain" cachePolicy="memory-disk" /><Texto tipo="fuerte" numberOfLines={1} estilo={{ flex: 1 }}>{nombreSet(f.set)}</Texto><Texto tipo="nota" color="medio">{(f.set.release_date || '').slice(0, 4)} · {f.n}</Texto></View>
      : <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 8, paddingBottom: 10 }}>{f.L.map((c) => <Toque key={c.id} accessibilityLabel={`${nombreDeCarta(c)} ${c.local_id}`} onPress={() => dice(c)}><Carta carta={c} ancho={w} /><Texto tipo="nota" color="medio" centro estilo={{ paddingTop: 3 }}>{c.local_id}</Texto></Toque>)}</View>} /></View>
}
const PISTA = { era: 'Era', tipo: 'Tipo', rareza: 'Rareza', ilustrador: 'Ilustrador', inicial: 'Empieza por' }
function CartaDia({ E, pub, mandar }) {
  const { width, height } = useWindowDimensions()
  const t = usarTema()
  const [b, setB] = useState(''); const [set, setSet] = useState(null); const [elegir, setElegir] = useState(false)
  const [ult, setUlt] = useState(null)
  const dice = async (c) => { setB(''); setSet(null); setUlt(c); await mandar({ carta: c.id }, 0) }
  const P = Object.entries(E.pistas || {}).filter(([, v]) => v)
  const w = Math.min(width * 0.6, (height - 430) * PROPORCION)
  const arriba = <View style={{ gap: 12, paddingBottom: 12 }}><Puntos tira={E.intentos.map(() => false)} n={6} />
    <CampoDeBuscar valor={b} alCambiar={setB} pista="¿Qué carta es?" />
    <Toque vibra="toque" onPress={() => (set ? setSet(null) : setElegir(true))} estilo={{ alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 8, height: 42, paddingHorizontal: 16, borderRadius: 21, backgroundColor: set ? '#fff' : '#ffffff26' }}><Icono nombre="layers" tamano={18} color={set ? '#10202c' : '#fff'} /><Texto tipo="chico" color={set ? '#10202c' : '#fff'} numberOfLines={1} estilo={{ maxWidth: width - 130, fontFamily: 'Inter_600SemiBold' }}>{set ? nombreSet(set) : 'Elegir su expansión'}</Texto><Icono nombre={set ? 'x' : 'chevronDown'} tamano={16} color={set ? '#10202c' : '#fff'} /></Toque>
    <ElegirSet abierta={elegir} cerrar={() => setElegir(false)} elegir={(s) => { setSet(s); setElegir(false) }} /></View>
  // Un solo árbol: si el campo cambiara de sitio al escribir, se cerraría el teclado.
  return <View style={{ flex: 1 }}>{arriba}{b.trim().length > 1 || set ? <Posibles b={b} set={set} dice={dice} /> : <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 20, gap: 14 }}>
      <View style={{ alignItems: 'center' }}><FotoReto src={E.foto || pub.foto} ancho={w} /></View>
      {P.length > 0 && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center', paddingHorizontal: 16 }}>{P.map(([k, v]) => <Animated.View key={k} entering={ZoomIn} style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 16, backgroundColor: '#ffffff26' }}><Texto tipo="nota" color="#ffffffb0">{PISTA[k]}</Texto><Texto tipo="fuerte" color="#fff">{String(v?.nombre || v)}</Texto></Animated.View>)}</View>}
      {ult && <Texto centro color="#ffffffd9">No era {ult.name_es || ult.name}. La foto se aclara.</Texto>}
  </ScrollView>}</View>
}
const JUEGOS = { silueta: Silu, caro: Caro, ordena: Ordena, expansion: Expa, parejas: Parejas, carta: CartaDia }

function Final({ juego, libre, reta, dia, p, pub, navigation }) {
  const retar = usarRetar()
  const E = p.estado
  const { width } = useWindowDimensions()
  const { hechos } = usarRetosDeHoy()
  const yo = usarYo(); const { releer } = usarSesion()
  const tira = E.respuestas || (juego === 'expansion' && E.tira) || null
  const intentos = juego === 'silueta' ? E.elegidos?.length : juego === 'parejas' ? E.movimientos : E.intentos?.length
  const bien = tira ? tira.filter(Boolean).length : null
  const xp = p.guardado?.xp ?? xpDe(juego, { aciertos: bien ?? (E.acertada ? 1 : 0), total: tira ? 5 : 1, intentos, acertada: E.acertada, tira })
  const gano = tira ? bien >= 3 : juego === 'parejas' || E.acertada
  const siguiente = RETOS.find((r) => r.juego !== juego && !hechos[r.juego])
  const c = useQuery({ queryKey: ['carta-reto', E.respuesta], enabled: Boolean(E.respuesta), queryFn: async () => lanzar(await supabase.from('tcg_cards').select('id, market, set_id, local_id, name, name_es, name_en, image_path, image_scrydex, image_tcggo').eq('id', E.respuesta).eq('market', 'WEST').maybeSingle()) })
  const [proxima] = useState(() => otraLibre(libre))
  const hoy = hoyDeEseReto(juego, usarHoyDeUnReto(juego, dia, !libre && juego !== 'parejas').data)
  useEffect(() => { if (yo && !libre) { releer(); mirarLogros(yo, null, releer) } vibrar(gano ? 'bien' : 'mal'); (async () => { if (siguiente) await prepararRetos([siguiente.juego]); await prepararRetos([juego], proxima) })() }, [])
  return <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', alignItems: 'center', gap: 16, padding: 20 }}>
    {juego === 'silueta' && <Animated.View entering={ZoomIn.springify().damping(12)}><Pokemon dex={E.buena} tamano={Math.min(260, width * 0.66)} /></Animated.View>}
    {c.data && <Animated.View entering={ZoomIn.springify().damping(14)}><Toque onPress={() => navigation.navigate('Carta', { id: c.data.id, market: 'WEST', carta: c.data })}><Carta carta={c.data} calidad="high" ancho={Math.min(230, width * 0.56)} /></Toque></Animated.View>}
    <Texto tipo="cifra" color="#fff" centro>{tira ? `${bien} de 5` : juego === 'silueta' ? nombreDex(E.buena) : juego === 'carta' ? (c.data?.name_es || c.data?.name || '') : juego === 'parejas' ? `${E.movimientos} movimientos` : gano ? '¡Bien!' : 'Otra vez será'}</Texto>
    {tira && <Puntos tira={tira} n={5} />}
    <Texto color="#ffffffd9" centro>{tira ? (bien === 5 ? '¡Pleno!' : gano ? 'Muy bien.' : 'A la próxima.') : gano ? (juego === 'parejas' ? '¡Todas las parejas!' : `A la ${['primera', 'segunda', 'tercera', 'cuarta', 'quinta', 'sexta'][intentos - 1] || 'última'}.`) : 'Prueba con otra.'}</Texto>
    <Animated.View entering={FadeIn.delay(300)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 20, height: 48, borderRadius: 24, backgroundColor: '#ffffff26' }}><Icono nombre="zap" tamano={22} color="#fde047" /><Texto tipo="titulo" color="#fff">{libre ? 'Por gusto' : yo ? `+${xp} XP` : `Con cuenta: +${xp} XP`}</Texto></Animated.View>
    {hoy && <Animated.View entering={FadeIn.delay(450)} accessible accessibilityLabel={`${hoy.texto}, el ${hoy.por} %`} style={{ alignSelf: 'stretch', gap: 9, padding: 16, borderRadius: 22, backgroundColor: '#ffffff1f' }}><View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Texto tipo="fuerte" color="#fff">{hoy.texto}</Texto><Texto tipo="titulo" color="#fff">{hoy.por} %</Texto></View><View style={{ height: 10, borderRadius: 5, backgroundColor: '#ffffff30' }}><View style={{ width: `${hoy.por}%`, height: 10, borderRadius: 5, backgroundColor: '#fde047' }} /></View></Animated.View>}
    {reta && !libre && <CaraACara reta={reta} juego={juego} dia={dia} E={E} />}
    <View style={{ alignSelf: 'stretch', gap: 10, marginTop: 14 }}>{!libre && <Blanco texto="Retar a un amigo" icono="users" color="#be185d" onPress={() => retar(RETOS.find((x) => x.juego === juego), dia, E)} />}{siguiente && <Blanco texto={`Siguiente: ${siguiente.titulo}`} icono={siguiente.icono} onPress={() => navigation.replace('Reto', { juego: siguiente.juego })} />}<Blanco texto="Jugar otra" icono="refreshCw" onPress={() => navigation.replace('Reto', { juego, libre: proxima })} /><Toque onPress={navigation.goBack} estilo={{ minHeight: 48, alignItems: 'center', justifyContent: 'center' }}><Texto tipo="boton" color="#fff">Volver</Texto></Toque></View>
  </ScrollView>
}
