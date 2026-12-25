// UNA PARTIDA DE TCG LIVE, VISTA: se pega su registro y se ve jugada a jugada, con las cartas en la
// mesa. Quien lee el registro y lleva la mesa son los módulos de la web (js/repeticiones/).
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Alert, ScrollView, TextInput, View, useWindowDimensions } from 'react-native'
import * as Portapapeles from 'expo-clipboard'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, { FadeIn, LinearTransition, ZoomIn, useAnimatedStyle, useSharedValue } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { M, Seccion, usarAcento, usarTema } from '../base/tema'
import { usarYo } from '../base/sesion'
import { avisar } from '../base/avisar'
import { Boton, Fallo, Siluetas, Vacio } from '../piezas/base'
import { Carta, PROPORCION } from '../piezas/Carta'
import { Hoja } from '../piezas/Hoja'
import { Icono } from '../piezas/Icono'
import { Texto } from '../piezas/Texto'
import { Tirar } from '../piezas/Tirar'
import { Toque, vibrar } from '../piezas/Toque'
import { SinCuenta } from './Coleccion'
import { resolverLineas } from '../../../js/constructor/datos.js'
import { esEnergiaBasica, imagenDeEnergiaBasica, plano } from '../../../js/constructor/nucleo.js'
import { borrar, guardar, leer, misRepeticiones } from '../../../js/repeticiones/datos.js'
import { EJEMPLO } from '../../../js/repeticiones/ejemplo.js'
import { arriba, fotos, indiceDeTurnos } from '../../../js/repeticiones/estado.js'
import { leerRegistro } from '../../../js/repeticiones/registro.js'
import { Image } from 'expo-image'

const nombresDe = (l) => { const V = new Map(); const pon = (n) => { if (n && n !== '?' && !V.has(plano(n))) V.set(plano(n), n) }; for (const e of l.eventos) { for (const c of ['carta', 'a', 'de', 'pokemon', 'objetivo', 'sube', 'baja']) pon(e[c]); for (const c of e.cartas || []) pon(c) } return [...V.values()] }

export function Repeticiones({ navigation }) {
  const { width: ancho } = useWindowDimensions()
  const yo = usarYo(); const t = usarTema(); const qc = useQueryClient(); const [pega, setPega] = useState(false)
  const q = useQuery({ queryKey: ['repeticiones', yo], enabled: Boolean(yo), queryFn: () => misRepeticiones(yo) })
  useLayoutEffect(() => navigation.setOptions({ title: 'Tus repeticiones' }), [])
  const quitar = (x) => Alert.alert('¿Borrar esta repetición?', x.titulo || '', [{ text: 'No', style: 'cancel' }, { text: 'Borrar', style: 'destructive', onPress: async () => { try { await borrar(x.id); qc.invalidateQueries({ queryKey: ['repeticiones', yo] }) } catch (e) { avisar(e.message, 'error') } } }])
  return <Seccion value="Jugar"><ScrollView contentContainerStyle={{ paddingBottom: 60, gap: 10, paddingHorizontal: M }} refreshControl={<Tirar onRefresh={q.refetch} />}>
    <View style={{ flexDirection: 'row', gap: 10, paddingBottom: 8 }}><Boton texto={ancho < 350 ? 'Pegar' : 'Pegar una partida'} icono="copy" onPress={() => setPega(true)} estilo={{ flex: 1 }} /><Boton suave texto="Ver un ejemplo" onPress={() => navigation.navigate('Repeticion', { registro: EJEMPLO, titulo: 'De ejemplo' })} /></View>
    {!yo ? <SinCuenta icono="play" titulo="Guarda tus partidas" texto="Sin cuenta también puedes pegar una y verla." /> : q.isError ? <Fallo reintentar={q.refetch} /> : q.isPending ? <Siluetas n={5} alto={76} /> : !q.data.length ? <Vacio icono="play" titulo="Aún no hay ninguna" texto="En TCG Live, al acabar: «Exportar registro». Luego pégalo aquí." /> : q.data.map((x) => <Toque key={x.id} hunde={0.985} onPress={() => navigation.navigate('Repeticion', { id: x.id, titulo: x.titulo })} onLongPress={() => quitar(x)} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 22, backgroundColor: t.caja }}><View style={{ width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', backgroundColor: '#9d7bf533' }}><Icono nombre="play" tamano={24} color="#9d7bf5" /></View><View style={{ flex: 1, gap: 2 }}><Texto tipo="fuerte" numberOfLines={1}>{x.titulo || `${x.jugador_a} contra ${x.jugador_b}`}</Texto><Texto tipo="chico" color="medio" numberOfLines={1}>{[x.ganador && `Gana ${x.ganador}`, x.turnos && `${x.turnos} turnos`, new Date(x.created_at).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })].filter(Boolean).join(' · ')}</Texto></View><Icono nombre="chevronRight" tamano={18} color="tenue" /></Toque>)}
  </ScrollView><Pegar abierta={pega} cerrar={() => setPega(false)} ver={(registro) => { setPega(false); setTimeout(() => navigation.navigate('Repeticion', { registro, nueva: true }), 220) }} /></Seccion>
}
function Pegar({ abierta, cerrar, ver }) {
  const t = usarTema(); const [x, setX] = useState('')
  useEffect(() => { if (abierta) { setX(''); Portapapeles.getStringAsync().then((s) => { if (s?.length > 200 && /turn|turno/i.test(s)) setX(s) }).catch(() => {}) } }, [abierta])
  const usar = () => { try { const l = leerRegistro(x); if (l.jugadores.length < 2 || l.eventos.length < 3) throw 0; ver(x) } catch { avisar('Eso no parece el registro de una partida', 'error') } }
  return <Hoja abierta={abierta} alCerrar={cerrar} titulo="Pega la partida" pie={<Boton texto="Verla" icono="play" desactivado={x.trim().length < 80} onPress={usar} />}><View style={{ paddingHorizontal: M, gap: 12 }}><Texto color="medio">En TCG Live, al acabar la partida, toca «Exportar registro» y vuelve aquí.</Texto><TextInput value={x} onChangeText={setX} multiline textAlignVertical="top" placeholder="El registro entero" placeholderTextColor={t.medio} style={{ height: 220, padding: 14, borderRadius: 20, fontSize: 14, color: t.texto, backgroundColor: t.caja }} /></View></Hoja>
}

export default function Repeticion({ route, navigation }) {
  const { id, registro, titulo, nueva } = route.params; const s = useSafeAreaInsets(); const t = usarTema(); const a = usarAcento('Jugar'); const yo = usarYo(); const qc = useQueryClient(); const { width, height } = useWindowDimensions()
  const q = useQuery({ queryKey: ['repeticion', id], enabled: Boolean(id), staleTime: Infinity, queryFn: () => leer(id) })
  const texto = registro || q.data?.registro
  const l = useMemo(() => { try { const x = texto && leerRegistro(texto); return x?.jugadores?.length > 1 ? x : null } catch { return null } }, [texto])
  const nombres = useMemo(() => (l ? nombresDe(l) : []), [l])
  const c = useQuery({ queryKey: ['repeticion-cartas', nombres.join('|')], enabled: nombres.length > 0, staleTime: 864e5, queryFn: async () => { const C = new Map(); const T = []; for (let k = 0; k < nombres.length; k += 8) T.push(nombres.slice(k, k + 8)); await Promise.all(T.map(async (L) => { try { for (const r of (await resolverLineas(L.map((nombre) => ({ n: 1, nombre })))).resueltas) C.set(plano(r.linea.nombre), r.carta) } catch {} })); return C } })
  const cartas = c.data || new Map(); const de = (n) => cartas.get(plano(n)) || null
  const F = useMemo(() => (l ? fotos(l, { psDe: (n) => Number(cartas.get(plano(n))?.hp) || null }) : []), [l, c.data])
  const turnos = useMemo(() => (l ? indiceDeTurnos(l) : []), [l])
  const [i, setI] = useState(0); const [va, setVa] = useState(false); const [guardada, setGuardada] = useState(false); const [ver, setVer] = useState(null)
  const f = F[Math.min(i, F.length - 1)], fin = F.length - 1
  useEffect(() => { if (!va) return; if (i >= fin) return setVa(false); const largo = String(F[i]?.linea || '').length; const r = setTimeout(() => setI((x) => x + 1), Math.min(2600, 850 + largo * 9)); return () => clearTimeout(r) }, [va, i, fin])
  const apuntar = async () => { if (!yo) return navigation.navigate('Entrar'); setGuardada(true); try { await guardar({ registro: texto, titulo: `${l.jugadores[0]} contra ${l.jugadores[1]}`, jugadores: l.jugadores, ganador: F.at(-1)?.fin?.ganador || null, turnos: turnos.length }); vibrar('bien'); avisar('Guardada en tus repeticiones'); qc.invalidateQueries({ queryKey: ['repeticiones'] }) } catch (e) { setGuardada(false); avisar(e.message, 'error') } }
  useLayoutEffect(() => navigation.setOptions({ title: titulo || (l ? `${l.jugadores[0]} · ${l.jugadores[1]}` : ''), headerRight: () => nueva && l && !guardada ? <Boton texto="Guardar" onPress={apuntar} estilo={{ minHeight: 40, paddingHorizontal: 16 }} /> : null }), [l, guardada, F])
  if (!l || !f) return <Seccion value="Jugar">{q.isError || (texto && !l) ? <Vacio icono="play" titulo="No se puede ver esta partida" texto="El registro no está entero o ya no existe." /> : q.isPending && id ? <Siluetas n={4} alto={130} /> : <Vacio icono="play" titulo="Esta partida ya no está" />}</Seccion>
  const abajo = f.protagonista, rival = f.orden.find((n) => n !== abajo), alto = (height - s.top - s.bottom - 58 - 196) / 2
  const T = turnos.filter((x) => x.foto <= i).at(-1); const salta = (d) => { vibrar(); setVa(false); if (d > 0) setI(turnos.find((x) => x.foto > i)?.foto ?? fin); else setI(turnos.filter((x) => x.foto < i).at(-1)?.foto ?? 0) }
  return <Seccion value="Jugar"><View style={{ flex: 1, paddingBottom: s.bottom + 10 }}>
    <Lado p={f.jugadores[rival]} de={de} alto={alto} ancho={width} turno={f.deQuien === rival} girado ver={setVer} />
    <Toque hunde={1} onPress={() => { setVa(false); setI((x) => Math.min(fin, x + 1)) }} estilo={{ minHeight: 66, marginHorizontal: M, marginVertical: 6, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20, justifyContent: 'center', backgroundColor: t.caja }}><Animated.View key={i} entering={FadeIn.duration(160)}><Texto tipo="chico" centro numberOfLines={3} color="texto">{f.fin ? f.fin.ganador ? `Gana ${f.fin.ganador}` : f.linea || 'Fin' : f.linea || 'Empieza la partida'}</Texto></Animated.View></Toque>
    <Lado p={f.jugadores[abajo]} de={de} alto={alto} ancho={width} turno={f.deQuien === abajo} ver={setVer} />
    <View style={{ paddingHorizontal: M, gap: 8, paddingTop: 8 }}>
      <Linea n={fin} i={i} alPoner={(k) => { setVa(false); setI(k) }} ancho={width - 2 * M} color={a.color} marcas={turnos.map((x) => x.foto)} />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16 }}>
        <Texto tipo="chico" color="medio" estilo={{ position: 'absolute', left: 0 }}>{T ? `Turno ${T.n}` : 'Preparando'}</Texto>
        <Redonda i="chevronLeft" x="Turno anterior" f={() => salta(-1)} /><Redonda grande i={va ? 'pausa' : 'play'} x={va ? 'Parar' : 'Ver'} f={() => { vibrar('golpe'); if (i >= fin) setI(0); setVa(!va) }} color={a.color} tinta={a.tinta} /><Redonda i="chevronRight" x="Turno siguiente" f={() => salta(1)} />
        <Texto tipo="chico" color="medio" estilo={{ position: 'absolute', right: 0 }}>{i} de {fin}</Texto></View>
    </View>
    <Hoja abierta={Boolean(ver)} alCerrar={() => setVer(null)} titulo={ver?.titulo}><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 9, paddingHorizontal: M, paddingBottom: 10 }}>{(ver?.L || []).map((n, k) => <Toque key={k} onPress={() => { const x = de(n); if (x) { setVer(null); setTimeout(() => navigation.navigate('Carta', { id: x.id, market: x.market, carta: x }), 220) } }}><Naipe n={n} c={de(n)} w={(width - 2 * M - 27) / 4} /></Toque>)}{ver && !ver.L.length && <Texto color="medio">Nada por ahora.</Texto>}</View></Hoja>
  </View></Seccion>
}
const Redonda = ({ i, x, f, grande, color, tinta }) => { const t = usarTema(); const l = grande ? 62 : 50; return <Toque accessibilityLabel={x} hunde={0.88} onPress={f} estilo={{ width: l, height: l, borderRadius: l / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: color || t.caja }}><Icono nombre={i} tamano={grande ? 28 : 23} color={tinta || 'texto'} /></Toque> }
// La línea de la partida: se arrastra a cualquier momento; las rayitas son los turnos.
function Linea({ n, i, alPoner, ancho, color, marcas }) {
  const t = usarTema(); const x = useSharedValue(0); const ult = useRef(-1); const u = n ? ancho / n : 0
  useEffect(() => { x.value = i * u }, [i, u])
  const pon = (k) => { if (k === ult.current) return; ult.current = k; alPoner(k) }
  const dedo = Gesture.Pan().minDistance(0).onBegin((e) => { x.value = Math.max(0, Math.min(ancho, e.x)); scheduleOnRN(pon, Math.round(x.value / (u || 1))) }).onUpdate((e) => { x.value = Math.max(0, Math.min(ancho, e.x)); scheduleOnRN(pon, Math.round(x.value / (u || 1))) })
  const lleno = useAnimatedStyle(() => ({ width: x.value })), bola = useAnimatedStyle(() => ({ transform: [{ translateX: x.value - 11 }] }))
  return <GestureDetector gesture={dedo}><View accessible accessibilityRole="adjustable" accessibilityLabel={`Jugada ${i} de ${n}`} style={{ height: 34, justifyContent: 'center' }}><View style={{ height: 8, borderRadius: 4, backgroundColor: t.cajaAlta }}><Animated.View style={[{ height: 8, borderRadius: 4, backgroundColor: color }, lleno]} />{marcas.map((m) => <View key={m} style={{ position: 'absolute', left: m * u, top: 0, width: 2, height: 8, backgroundColor: t.fondo }} />)}</View><Animated.View style={[{ position: 'absolute', width: 22, height: 22, borderRadius: 11, backgroundColor: '#fff', borderWidth: 4, borderColor: color }, bola]} /></View></GestureDetector>
}
function Naipe({ n, c, w }) {
  const e = esEnergiaBasica(c || { name: n }) && !c?.image_path && imagenDeEnergiaBasica(c || { name: n })
  return e ? <Image source={e.url} style={{ width: w, height: w / PROPORCION, borderRadius: w * 0.05 }} contentFit="cover" cachePolicy="memory-disk" /> : <Carta carta={c || { name: n }} ancho={w} />
}
const COLOR_ESTADO = { envenenado: '#9d5bd2', quemado: '#e0662f', dormido: '#5b7fb5', paralizado: '#d6b32c', confundido: '#d65c97' }
function EnMesa({ s, w, de, ver }) {
  if (!s) return <View style={{ width: w, height: w / PROPORCION, borderRadius: w * 0.06, borderWidth: 2, borderStyle: 'dashed', borderColor: 'rgba(150,170,185,.3)' }} />
  return <Animated.View key={s.id} layout={LinearTransition.springify().damping(18)} entering={ZoomIn.springify().damping(15)}><Toque onPress={() => ver({ titulo: arriba(s), L: [...[...s.cartas].reverse(), s.herramienta, ...s.energias].filter(Boolean) })} accessibilityLabel={`${arriba(s)}, ${s.danio} de daño, ${s.energias.length} energías`}><View style={{ opacity: s.ko ? 0.35 : 1 }}><Naipe n={arriba(s)} c={de(arriba(s))} w={w} /></View>
    {s.danio > 0 && <View style={{ position: 'absolute', right: -4, top: -6, minWidth: 30, height: 24, paddingHorizontal: 6, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#e5484d' }}><Texto tipo="nota" color="#fff" maxFontSizeMultiplier={1} estilo={{ fontFamily: 'Inter_700Bold' }}>{s.danio}</Texto></View>}
    {s.energias.length > 0 && <View style={{ position: 'absolute', left: -4, bottom: -4, height: 24, paddingHorizontal: 7, borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: '#e4b44a' }}><Icono nombre="zap" tamano={13} color="#1a1204" /><Texto tipo="nota" color="#1a1204" maxFontSizeMultiplier={1} estilo={{ fontFamily: 'Inter_700Bold' }}>{s.energias.length}</Texto></View>}
    {(s.estados || []).map((e, k) => <View key={e} style={{ position: 'absolute', left: 4 + k * 16, top: 4, width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: '#fff', backgroundColor: COLOR_ESTADO[plano(e)] || '#64748b' }} />)}</Toque></Animated.View>
}
function Lado({ p, de, alto, ancho, turno, girado, ver }) {
  const t = usarTema(); const w5 = Math.min((ancho - 2 * M - 32) / 5, (alto - 40) * 0.36 * PROPORCION), wA = Math.min(ancho * 0.3, ((alto - 40) * 0.56) * PROPORCION)
  const cifra = (icono, n, x, f) => <Toque disabled={!f} onPress={f} accessibilityLabel={`${n} ${x}`} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 32 }}><Icono nombre={icono} tamano={17} color="medio" /><Texto tipo="fuerte" maxFontSizeMultiplier={1.1}>{n}</Texto></Toque>
  const cabeza = <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, height: 32 }}><View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: turno ? '#34d399' : 'transparent' }} /><Texto tipo="fuerte" numberOfLines={1} estilo={{ flex: 1, marginLeft: -4 }}>{p.nombre}</Texto><View accessibilityLabel={`${p.premios} premios`} style={{ flexDirection: 'row', gap: 3 }}>{Array.from({ length: 6 }, (_, k) => <View key={k} style={{ width: 9, height: 13, borderRadius: 2, backgroundColor: k < p.premios ? '#e4b44a' : t.cajaAlta }} />)}</View>{cifra('cards', p.mano, 'en la mano', p.manoConocida?.length ? () => ver({ titulo: `La mano de ${p.nombre}`, L: p.manoConocida }) : null)}{cifra('layers', p.mazo, 'en el mazo')}{cifra('trash', p.descarte.length, 'en el descarte', () => ver({ titulo: `El descarte de ${p.nombre}`, L: [...p.descarte].reverse() }))}</View>
  const banca = <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8 }}>{Array.from({ length: Math.max(5, p.banca.length) }, (_, k) => <EnMesa key={p.banca[k]?.id || `v${k}`} s={p.banca[k]} w={p.banca.length > 5 ? w5 * 0.6 : w5} de={de} ver={ver} />)}</View>
  const activo = <View style={{ alignItems: 'center' }}><EnMesa s={p.activo} w={wA} de={de} ver={ver} /></View>
  return <View style={{ height: alto, paddingHorizontal: M, justifyContent: 'space-between' }}>{girado ? <>{cabeza}{banca}{activo}</> : <>{activo}{banca}{cabeza}</>}</View>
}
