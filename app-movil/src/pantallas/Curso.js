// Jugar un curso: una pregunta por pantalla, se responde tocando o deslizando, y al fallar, otra
// oportunidad al final. Las reglas (puntos, racha, medallas) son las de js/curso-juego.js.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ScrollView, TextInput, View, useWindowDimensions } from 'react-native'
import { Image } from 'expo-image'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, { FadeInRight, ZoomIn, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { aparecer, muelle, recolocar } from '../base/muelle'
import { scheduleOnRN } from 'react-native-worklets'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { KeyboardAvoidingView } from 'react-native-keyboard-controller'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { LETRA, M, Seccion, usarTema } from '../base/tema'
import { usarSesion, usarYo } from '../base/sesion'
import { mirarLogros } from '../base/logros'
import { supabase } from '../base/supabase'
import { lanzar } from '../base/datos'
import { avisar } from '../base/avisar'
import { textoPlano } from '../base/html'
import { Texto } from '../piezas/Texto'
import { Toque, vibrar } from '../piezas/Toque'
import { Icono } from '../piezas/Icono'
import { Pokemon } from '../piezas/Pokemon'
import { Carta } from '../piezas/Carta'
import { Boton, Fallo, Siluetas, Vacio } from '../piezas/base'
import { MEDALLA, usarGuias, COLOR_TEMA } from './Aprender'
import { anotarRespuesta, cerrarPartida, claveDePregunta, esPractica, multiplicadorDe, normaliza, nuevaPartida, xpPorMejoraDeMedalla } from '../../../js/curso-juego.js'
import { guardarPartida, mejorPartida } from '../../../js/curso-datos.js'
import { temasCompletosTras } from '../../../js/temas-completos.js'
import { cartasPorIds } from '../../../js/mi-coleccion/datos.js'

const limpio = (s) => textoPlano(String(s || '').replace(/\[\/?\w+(=[^\]]*)?\]/g, '').replace(/\*\*/g, ''))
const baraja = (L) => L.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1])
const JUGABLES = new Set(['quiz', 'truefalse', 'fillblank', 'match', 'order', 'desliza', 'escribe', 'zonas', 'memoria', 'intruso', 'cartaquiz'])
const PASOS = new Set(['hook', 'concept', 'warning', 'checklist', ...JUGABLES])

export default function Curso({ route, navigation }) {
  const { slug } = route.params
  const t = usarTema()
  const s = useSafeAreaInsets()
  const yo = usarYo(); const { releer } = usarSesion()
  const qc = useQueryClient()
  const temas = usarGuias().data?.temas || []
  const q = useQuery({ queryKey: ['curso', slug], queryFn: async () => lanzar(await supabase.from('guides').select('id, slug, title, category_id, xp_reward, blocks').eq('slug', slug).maybeSingle()) })
  const g = q.data
  const [pasos, setPasos] = useState(null)
  const [i, setI] = useState(0)
  const [hecho, setHecho] = useState(null) // { bien }
  const [final, setFinal] = useState(null)
  const partida = useRef(null)
  const desde = useRef(Date.now())
  useLayoutEffect(() => navigation.setOptions({ headerShown: false }), [])
  const empezar = () => { const P = (g.blocks || []).filter((b) => PASOS.has(b.type)); setPasos(P); partida.current = nuevaPartida(P.filter((b) => esPractica(b) && JUGABLES.has(b.type)).length); desde.current = Date.now(); setI(0); setHecho(null); setFinal(null); if (yo) supabase.from('user_progress').upsert({ user_id: yo, guide_id: g.id, status: 'started', started_at: new Date().toISOString() }, { onConflict: 'user_id,guide_id', ignoreDuplicates: true }).then(() => {}, () => {}) }
  useEffect(() => { if (g && !pasos) empezar() }, [g])
  const b = pasos?.[i]
  const responder = (bien) => { if (hecho) return; anotarRespuesta(partida.current, { clave: claveDePregunta(b), acierto: bien, esRepesca: b.__repesca }); vibrar(bien ? 'bien' : 'mal'); setHecho({ bien }); if (!bien && !b.__repesca) setPasos((P) => [...P, { ...b, __repesca: true }]) }
  const seguir = async () => {
    vibrar(); setHecho(null)
    if (i + 1 < pasos.length) return setI(i + 1)
    const r = cerrarPartida(partida.current)
    setFinal({ ...r, xp: 0 })
    vibrar('bien')
    if (!yo) return
    try {
      const [antes, prog] = await Promise.all([mejorPartida(yo, g.id), supabase.from('user_progress').select('status').eq('user_id', yo).eq('guide_id', g.id).maybeSingle()])
      const primera = prog.data?.status !== 'completed'
      lanzar(await supabase.from('user_progress').upsert({ user_id: yo, guide_id: g.id, status: 'completed', completed_at: new Date().toISOString(), ...(primera ? { xp_earned: g.xp_reward || 20 } : {}) }, { onConflict: 'user_id,guide_id' }))
      const fila = await guardarPartida(yo, g.id, r, Date.now() - desde.current)
      const xp = (primera ? g.xp_reward || 20 : 0) + xpPorMejoraDeMedalla(antes?.medal, fila?.medal || r.medal)
      if (xp > 0) await supabase.rpc('xp_sumar', { p_cuanto: xp })
      setFinal({ ...r, xp })
      qc.invalidateQueries({ queryKey: ['progreso'] }); releer()
      const T = await temasCompletosTras(supabase, yo, { guia: g.id, tema: g.category_id, slug: temas.find((c) => c.id === g.category_id)?.slug }).catch(() => [])
      mirarLogros(yo, T.length ? { temasCompletos: T } : null, releer)
    } catch { avisar('No se ha podido guardar', 'error') }
  }
  if (q.isError && !q.data) return <View style={{ flex: 1, paddingTop: s.top }}><Fallo reintentar={q.refetch} /></View>
  if (g === null) return <View style={{ flex: 1, paddingTop: s.top + 40 }}><Vacio icono="graduationCap" titulo="Este curso ya no está" boton="Volver" onPress={navigation.goBack} /></View>
  if (!pasos || !b) return <View style={{ flex: 1, paddingTop: s.top + 70 }}><Siluetas n={5} alto={74} /></View>
  const color = COLOR_TEMA[temas.find((c) => c.id === g.category_id)?.slug] || '#0f9488'
  const juego = JUGABLES.has(b.type)
  const Tipo = TIPOS[b.type]
  const racha = partida.current.racha
  return (
    <Seccion value="Aprender"><View style={{ flex: 1, backgroundColor: t.fondo, paddingTop: s.top }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, height: 56, paddingHorizontal: 12 }}><Toque accessibilityLabel="Salir" hunde={0.88} onPress={navigation.goBack} estilo={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Icono nombre="x" tamano={26} color="medio" /></Toque><Progreso valor={final ? 1 : i / pasos.length} color={color} />{racha >= 2 ? <Animated.View key={racha} entering={aparecer()} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, minWidth: 44 }}><Icono nombre="flame" tamano={22} color="ambar" /><Texto tipo="fuerte" color="ambar">{racha}{multiplicadorDe(racha) > 1 ? ` ×${multiplicadorDe(racha)}` : ''}</Texto></Animated.View> : <View style={{ width: 20 }} />}</View>
      {final ? <Fin f={final} g={g} yo={yo} navigation={navigation} otra={empezar} /> : <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <Animated.View key={`${i}`} entering={FadeInRight.duration(220)} style={{ flex: 1 }}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, padding: M, paddingTop: 14, gap: 18 }}>{b.__repesca && <Texto tipo="chico" color="ambar">Otra oportunidad</Texto>}<Tipo b={b} responder={responder} hecho={hecho} color={color} tema={temas.find((c) => c.id === g.category_id)} /></ScrollView></Animated.View>
        {(hecho || !juego) && <Animated.View entering={hecho ? FadeInRight.duration(1) : undefined} style={{ padding: M, paddingBottom: s.bottom + 14, gap: 12, backgroundColor: hecho ? (hecho.bien ? (t.oscuro ? '#0f3a26' : '#dff6e9') : t.oscuro ? '#43191e' : '#fde5e7') : t.fondo, borderTopLeftRadius: 26, borderTopRightRadius: 26 }}>{hecho && <><View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}><Icono nombre={hecho.bien ? 'checkCircle' : 'xCircle'} tamano={26} color={hecho.bien ? 'bien' : 'mal'} /><Texto tipo="titulo">{hecho.bien ? '¡Eso es!' : 'No era esa'}</Texto></View>{!!b.explanation && <Texto>{limpio(b.explanation)}</Texto>}</>}<Boton texto={!hecho && b.type === 'hook' ? 'Empezar' : 'Seguir'} onPress={seguir} color={hecho && !hecho.bien ? '#d64550' : color} tinta="#fff" /></Animated.View>}
      </KeyboardAvoidingView>}
    </View></Seccion>
  )
}
function Progreso({ valor, color }) { const t = usarTema(); const x = useSharedValue(valor); useEffect(() => { x.value = muelle(valor, { rigidez: 150 }) }, [valor]); const st = useAnimatedStyle(() => ({ width: `${Math.min(1, x.value) * 100}%` })); return <View style={{ flex: 1, height: 12, borderRadius: 6, overflow: 'hidden', backgroundColor: t.cajaAlta }}><Animated.View style={[{ height: 12, borderRadius: 6, backgroundColor: color }, st]} /></View> }
const Pregunta = ({ children }) => <Texto tipo="grande" estilo={{ fontSize: 25, lineHeight: 31 }}>{limpio(children)}</Texto>
function Opcion({ texto, estado, onPress, children, estilo }) { const t = usarTema(); return <Toque vibra="toque" onPress={onPress} estilo={[{ minHeight: 62, borderRadius: 20, paddingHorizontal: 18, paddingVertical: 14, justifyContent: 'center', borderWidth: 2, borderColor: estado === 'bien' ? '#22a06b' : estado === 'mal' ? '#d64550' : estado === 'si' ? t.texto : t.raya, backgroundColor: estado === 'bien' ? '#22a06b33' : estado === 'mal' ? '#d6455033' : t.caja }, estilo]}>{children || <Texto tipo="fuerte">{limpio(texto)}</Texto>}</Toque> }

function Hook({ b, tema, color }) { return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 18 }}><View style={{ width: 210, height: 210, borderRadius: 105, alignItems: 'center', justifyContent: 'center', backgroundColor: color }}><Pokemon dex={tema?.pokemon} tamano={190} /></View><Texto tipo="grande" centro>{limpio(b.headline)}</Texto><Texto color="medio" centro estilo={{ fontSize: 17, lineHeight: 25 }}>{limpio(b.subtext)}</Texto></View> }
function Concepto({ b }) { const t = usarTema(); return <View style={{ gap: 16 }}>{b.image_url && <Image source={b.image_url} style={{ width: '100%', aspectRatio: Number(b.image_ratio) || 1.6, borderRadius: 20 }} contentFit="cover" />}<Pregunta>{b.title}</Pregunta><Texto estilo={{ fontSize: 18, lineHeight: 28 }}>{limpio(b.body)}</Texto>{!!b.highlight && <View style={{ padding: 16, borderRadius: 18, backgroundColor: b.type === 'warning' ? `${t.ambar}2b` : t.caja }}><Texto tipo="fuerte">{limpio(b.highlight)}</Texto></View>}</View> }
function Lista({ b, color }) { return <View style={{ gap: 14 }}><Pregunta>{b.title}</Pregunta>{b.items.map((x, i) => <View key={i} style={{ flexDirection: 'row', gap: 12 }}><Icono nombre="checkCircle" tamano={24} color={color} /><Texto estilo={{ flex: 1, fontSize: 17, lineHeight: 25 }}>{limpio(x)}</Texto></View>)}</View> }
function Quiz({ b, responder, hecho }) { const [m, setM] = useState(null); const buena = b.type === 'truefalse' ? (b.is_true ? 0 : 1) : b.correct_index; const O = b.type === 'truefalse' ? ['Verdadero', 'Falso'] : b.options; return <><Pregunta>{b.question || b.statement}</Pregunta><View style={{ gap: 11 }}>{O.map((o, i) => <Opcion key={i} texto={o} estado={hecho ? (i === buena ? 'bien' : i === m ? 'mal' : null) : null} onPress={() => { if (hecho) return; setM(i); responder(i === buena) }} />)}</View></> }
function Hueco({ b, responder, hecho }) { const [m, setM] = useState(null); const O = useMemo(() => baraja(b.options), [b]); return <><Texto tipo="grande" estilo={{ fontSize: 24, lineHeight: 36 }}>{limpio(b.before)} <Texto tipo="grande" color={hecho ? 'bien' : 'tenue'} estilo={{ fontSize: 24, textDecorationLine: 'underline' }}>{hecho ? b.correct_option : '        '}</Texto> {limpio(b.after)}</Texto><View style={{ gap: 11 }}>{O.map((o) => <Opcion key={o} texto={o} estado={hecho ? (o === b.correct_option ? 'bien' : o === m ? 'mal' : null) : null} onPress={() => { if (hecho) return; setM(o); responder(o === b.correct_option) }} />)}</View></> }
function Parejas({ b, responder }) {
  const D = useMemo(() => baraja(b.pairs.map((p, i) => ({ t: p.right, i }))), [b])
  const [a, setA] = useState(null); const [ok, setOk] = useState({}); const [mal, setMal] = useState(null); const fallos = useRef(0)
  const toca = (j) => { if (a == null || ok[j] != null) return; const bien = b.pairs[a].right === D[j].t; if (bien) { vibrar('bien'); const n = { ...ok, [j]: a }; setOk(n); setA(null); if (Object.keys(n).length === b.pairs.length) responder(fallos.current === 0) } else { fallos.current++; vibrar('mal'); setMal(j); setTimeout(() => setMal(null), 450) } }
  const hechas = new Set(Object.values(ok))
  return <><Pregunta>{b.title || 'Une las parejas'}</Pregunta><View style={{ flexDirection: 'row', gap: 10 }}><View style={{ flex: 1, gap: 10 }}>{b.pairs.map((p, i) => <Opcion key={i} estado={hechas.has(i) ? 'bien' : a === i ? 'si' : null} onPress={() => !hechas.has(i) && setA(i)} estilo={{ height: 86, paddingHorizontal: 12 }}><Texto tipo="chico" numberOfLines={4}>{limpio(p.left)}</Texto></Opcion>)}</View><View style={{ flex: 1, gap: 10 }}>{D.map((d, j) => <Opcion key={j} estado={ok[j] != null ? 'bien' : mal === j ? 'mal' : null} onPress={() => toca(j)} estilo={{ height: 86, paddingHorizontal: 12 }}><Texto tipo="chico" numberOfLines={4}>{limpio(d.t)}</Texto></Opcion>)}</View></View></>
}
function Ordenar({ b, responder, hecho, color }) {
  const [L, setL] = useState(() => { let x = baraja(b.items); if (x.join() === b.items.join()) x = [...x].reverse(); return x })
  const mover = (a, d) => { const j = Math.max(0, Math.min(L.length - 1, a + d)); if (j === a) return; vibrar(); setL((o) => { const n = [...o]; n.splice(j, 0, n.splice(a, 1)[0]); return n }) }
  return <><Pregunta>{b.title || 'Ponlo en orden'}</Pregunta><Texto color="medio">Mantén y arrastra</Texto><View style={{ gap: 10 }}>{L.map((x, i) => <FilaMueve key={x} texto={x} i={i} mover={mover} estado={hecho ? (b.items[i] === x ? 'bien' : 'mal') : null} bloqueada={Boolean(hecho)} />)}</View>{!hecho && <Boton texto="Comprobar" color={color} tinta="#fff" onPress={() => responder(L.join('|') === b.items.join('|'))} />}</>
}
function FilaMueve({ texto, i, mover, estado, bloqueada }) {
  const y = useSharedValue(0), z = useSharedValue(0), alto = useSharedValue(70)
  const d = Gesture.Pan().enabled(!bloqueada).activateAfterLongPress(140).onStart(() => { z.value = 1; scheduleOnRN(vibrar, 'golpe') }).onChange((e) => { y.value = e.translationY }).onEnd(() => { scheduleOnRN(mover, i, Math.round(y.value / (alto.value + 10))); y.value = muelle(0); z.value = 0 })
  const st = useAnimatedStyle(() => ({ zIndex: z.value ? 5 : 0, transform: [{ translateY: y.value }, { scale: withTiming(z.value ? 1.03 : 1, { duration: 120 }) }] }))
  return <GestureDetector gesture={d}><Animated.View layout={recolocar()} onLayout={(e) => { alto.value = e.nativeEvent.layout.height }} style={st}><Opcion estado={estado}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Texto tipo="fuerte" color="medio">{i + 1}</Texto><Texto estilo={{ flex: 1 }}>{limpio(texto)}</Texto></View></Opcion></Animated.View></GestureDetector>
}
function Desliza({ b, responder }) {
  const { width } = useWindowDimensions()
  const [n, setN] = useState(0); const fallos = useRef(0); const [eco, setEco] = useState(null)
  const x = useSharedValue(0)
  const A = b.afirmaciones
  const dice = (si) => { const bien = A[n].es_verdad === si; if (!bien) fallos.current++; vibrar(bien ? 'bien' : 'mal'); setEco(bien); setTimeout(() => { setEco(null); x.value = 0; if (n + 1 < A.length) setN(n + 1); else responder(fallos.current === 0) }, 420) }
  const d = Gesture.Pan().enabled(eco == null).onChange((e) => { x.value = e.translationX }).onEnd((e) => { if (Math.abs(x.value) > 100 || Math.abs(e.velocityX) > 900) { const si = x.value > 0; x.value = withTiming(si ? width : -width, { duration: 200 }); scheduleOnRN(dice, si) } else x.value = muelle(0) })
  const st = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { rotateZ: `${x.value / 22}deg` }] }))
  return <><Pregunta>{b.title}</Pregunta><View style={{ height: 230 }}><GestureDetector gesture={d}><Animated.View key={n} entering={ZoomIn.duration(180)} style={[{ height: 230 }, st]}><Opcion estado={eco == null ? null : eco ? 'bien' : 'mal'} estilo={{ height: 230 }}><Texto tipo="titulo" centro>{limpio(A[n].text)}</Texto></Opcion></Animated.View></GestureDetector></View><Texto tipo="nota" color="medio" centro>{n + 1} de {A.length}</Texto><View style={{ flexDirection: 'row', gap: 12 }}><Boton suave icono="x" texto="Mala señal" onPress={() => eco == null && dice(false)} estilo={{ flex: 1 }} /><Boton suave icono="check" texto="Buena señal" onPress={() => eco == null && dice(true)} estilo={{ flex: 1 }} /></View></>
}
function Escribe({ b, responder, hecho, color }) { const t = usarTema(); const [v, setV] = useState(''); const n = (x) => normaliza(x).normalize('NFD').replace(/[̀-ͯ]/g, ''); const va = () => v.trim() && responder(b.answers.some((a) => n(a) === n(v))); return <><Pregunta>{b.question}</Pregunta><TextInput value={v} onChangeText={setV} editable={!hecho} autoFocus placeholder="Escríbelo aquí" placeholderTextColor={t.medio} onSubmitEditing={va} returnKeyType="done" autoCorrect={false} style={{ height: 60, borderRadius: 20, paddingHorizontal: 18, fontSize: 19, fontFamily: LETRA.media, color: t.texto, backgroundColor: t.caja }} />{hecho && !hecho.bien ? <Texto tipo="fuerte">Era: {b.answers[0]}</Texto> : !hecho && <Boton texto="Comprobar" desactivado={!v.trim()} onPress={va} color={color} tinta="#fff" />}</> }
function Zonas({ b, responder, hecho }) { const { width } = useWindowDimensions(); const w = width - 2 * M; const [r, setR] = useState(b.image_ratio || 0.72); const [p, setP] = useState(null); return <><Pregunta>{b.question}</Pregunta><Toque hunde={1} onPress={(e) => { if (hecho) return; const x = (e.nativeEvent.locationX / w) * 100, y = (e.nativeEvent.locationY / (w / r)) * 100; setP({ x, y }); responder(b.zones.some((z) => Math.hypot(x - z.x, (y - z.y) / r) <= z.r + 2)) }}><Image source={b.image_url} onLoad={(e) => setR(e.source.width / e.source.height)} style={{ width: w, height: w / r, borderRadius: 18 }} contentFit="cover" pointerEvents="none" />{hecho && b.zones.map((z, i) => <View key={i} style={{ position: 'absolute', left: ((z.x - z.r) / 100) * w, top: (z.y / 100) * (w / r) - (z.r / 100) * w, width: (z.r / 50) * w, height: (z.r / 50) * w, borderRadius: w, borderWidth: 3, borderColor: '#4ade80' }} />)}{p && <View style={{ position: 'absolute', left: (p.x / 100) * w - 13, top: (p.y / 100) * (w / r) - 13, width: 26, height: 26, borderRadius: 13, backgroundColor: hecho?.bien ? '#22a06b' : '#d64550', borderWidth: 3, borderColor: '#fff' }} />}</Toque></> }
const usarCartas = (ids) => useQuery({ queryKey: ['cartas', ...ids], staleTime: Infinity, queryFn: async () => { const m = await cartasPorIds(ids); return ids.map((id) => m.get?.(id) || (Array.isArray(m) && m.find((c) => c.id === id))).filter(Boolean) } }).data || []
function Memoria({ b, responder }) {
  const { width } = useWindowDimensions(); const C = usarCartas(b.card_ids)
  const M2 = useMemo(() => baraja([...C, ...C].map((c, i) => ({ c, i }))), [C.length]); const [v, setV] = useState([]); const [ok, setOk] = useState(new Set()); const n = useRef(0)
  const w = (width - 2 * M - 27) / 4
  const toca = (j) => { if (v.length === 2 || v.includes(j) || ok.has(M2[j].c.id)) return; vibrar(); const x = [...v, j]; setV(x); if (x.length < 2) return; n.current++; if (M2[x[0]].c.id === M2[x[1]].c.id) { const o = new Set([...ok, M2[j].c.id]); vibrar('bien'); setOk(o); setV([]); if (o.size === C.length) responder(n.current <= C.length * 2 + 2) } else setTimeout(() => setV([]), 800) }
  return <><Pregunta>{b.title || 'Encuentra las parejas'}</Pregunta><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 9 }}>{M2.map((x, j) => <Toque key={j} hunde={0.94} onPress={() => toca(j)}>{v.includes(j) || ok.has(x.c.id) ? <Carta carta={x.c} ancho={w} /> : <Image source={require('../../recursos/dorso.webp')} style={{ width: w, height: (w * 88) / 63, borderRadius: 6 }} />}</Toque>)}</View></>
}
function Intruso({ b, responder, hecho }) { const { width } = useWindowDimensions(); const ids = b.card_ids || (b.cards || []).map((c) => c.id); const C = usarCartas(ids); const buena = b.intruso_id || b.correct_id; const [m, setM] = useState(null); return <><Pregunta>{b.question}</Pregunta><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>{C.map((c) => <Toque key={c.id} onPress={() => { if (hecho) return; setM(c.id); responder(c.id === buena) }} estilo={{ borderRadius: 12, borderWidth: 4, borderColor: hecho ? (c.id === buena ? '#22a06b' : c.id === m ? '#d64550' : 'transparent') : 'transparent' }}><Carta carta={c} ancho={(width - 2 * M - 28) / 2} /></Toque>)}</View></> }
const TIPOS = { hook: Hook, concept: Concepto, warning: Concepto, checklist: Lista, quiz: Quiz, truefalse: Quiz, fillblank: Hueco, match: Parejas, order: Ordenar, desliza: Desliza, escribe: Escribe, zonas: Zonas, memoria: Memoria, intruso: Intruso, cartaquiz: Intruso }

function Fin({ f, g, yo, navigation, otra }) {
  const s = useSafeAreaInsets(); const t = usarTema()
  return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24, paddingBottom: s.bottom + 20 }}><Animated.View entering={aparecer()} style={{ width: 150, height: 150, borderRadius: 75, alignItems: 'center', justifyContent: 'center', backgroundColor: MEDALLA[f.medal] || t.cajaAlta }}><Icono nombre="trophy" tamano={74} color={f.medal ? '#1b1503' : 'medio'} /></Animated.View><Texto tipo="grande" centro>{f.medal ? `Medalla de ${f.medal}` : 'Curso terminado'}</Texto><Texto color="medio" centro>{f.correct} de {f.total} a la primera · {f.score} puntos</Texto>{(f.xp > 0 || !yo) && <Texto tipo="titulo" color="ambar">{yo ? `+${f.xp} XP` : 'Entra y te guardamos la medalla'}</Texto>}<View style={{ alignSelf: 'stretch', gap: 10, marginTop: 20 }}><Boton texto="Listo" onPress={navigation.goBack} />{f.medal !== 'oro' && <Boton suave texto="A por el oro" icono="refreshCw" onPress={otra} />}</View></View>
}
