// EL TABLERO: el móvil en medio de la mesa. Cada uno ve lo suyo del derecho y toca lo suyo: el
// daño del activo y de los cinco del banquillo, los premios, y en el centro moneda, dado y reloj.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Alert, View, useWindowDimensions } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { useKeepAwake } from 'expo-keep-awake'
import Animated, { FadeIn, FadeOut, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated'
import { aparecer } from '../base/muelle'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { guardarPreferencia, leerPreferencia } from '../base/preferencias'
import { Icono } from '../piezas/Icono'
import { Pokemon } from '../piezas/Pokemon'
import { Texto } from '../piezas/Texto'
import { Toque, vibrar } from '../piezas/Toque'

const ORO = '#e4b44a'
const LADOS = [{ colores: ['#5b35b8', '#2a1a5e'] }, { colores: ['#c23a4e', '#8f1f33'] }]
const DIBUJOS = [6, 9, 3, 94, 149, 248, 384, 445, 448, 487, 658, 887]
const suelto = () => ({ dano: [0, 0, 0, 0, 0, 0], premios: 6, en: 0 })
const nuevo = () => { const a = Math.floor(Math.random() * DIBUJOS.length); return { lados: [suelto(), suelto()], dex: [DIBUJOS[a], DIBUJOS[(a + 1 + Math.floor(Math.random() * (DIBUJOS.length - 1))) % DIBUJOS.length]], reloj: null } }
const guardado = () => { try { const x = JSON.parse(leerPreferencia('tablero') || ''); return x?.lados?.length === 2 && Date.now() - x.en < 6 * 36e5 ? x : null } catch { return null } }
const cara = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }

export default function Tablero({ route, navigation }) {
  useKeepAwake()
  const { hasta, rival } = route.params || {}
  const s = useSafeAreaInsets(); const [m, setM] = useState(() => guardado() || nuevo()); const [sale, setSale] = useState(null); const [ya, setYa] = useState(Date.now())
  useLayoutEffect(() => navigation.setOptions({ headerShown: false }), [])
  useEffect(() => guardarPreferencia('tablero', JSON.stringify({ ...m, en: Date.now() })), [m])
  // El de la ronda, si vienes de tu mesa; si no, uno de 25 minutos que se para y sigue.
  const queda = hasta ? new Date(hasta) - ya : m.reloj?.hasta ? m.reloj.hasta - ya : m.reloj?.queda ?? 25 * 6e4
  const corre = Boolean(hasta || m.reloj?.hasta); const sono = useRef(queda <= 0)
  useEffect(() => { if (!corre) return; const r = setInterval(() => setYa(Date.now()), 500); return () => clearInterval(r) }, [corre])
  useEffect(() => { if (queda <= 0 && !sono.current) { sono.current = true; vibrar('mal') } if (queda > 0) sono.current = false }, [queda <= 0])
  const cambia = (i, f) => setM((x) => ({ ...x, lados: x.lados.map((l, k) => (k === i ? { ...l, ...f(l) } : l)) }))
  const tira = (que) => { vibrar('golpe'); const v = que === 'moneda' ? (Math.random() < 0.5 ? 'Cara' : 'Cruz') : 1 + Math.floor(Math.random() * 6); setSale({ que, v, en: Date.now() }); setTimeout(() => vibrar('bien'), 520) }
  useEffect(() => { if (!sale) return; const r = setTimeout(() => setSale(null), 2600); return () => clearTimeout(r) }, [sale])
  const reloj = () => { if (hasta) return; vibrar('toque'); setYa(Date.now()); setM((x) => ({ ...x, reloj: x.reloj?.hasta ? { queda: Math.max(0, x.reloj.hasta - Date.now()) } : { hasta: Date.now() + (x.reloj?.queda > 0 ? x.reloj.queda : 25 * 6e4) } })) }
  const otra = () => Alert.alert('¿Otra partida?', 'Se quita el daño y vuelven los premios.', [{ text: 'No', style: 'cancel' }, { text: 'Otra', onPress: () => { vibrar('bien'); setM((x) => ({ ...nuevo(), reloj: hasta ? null : x.reloj })) } }])
  const lado = (i) => <Lado key={i} l={m.lados[i]} dex={m.dex[i]} colores={LADOS[i].colores} nombre={i ? rival || 'Rival' : 'Tú'} gira={i === 1} borde={i ? s.top : s.bottom} gana={m.lados[i].premios === 0} cambia={(f) => cambia(i, f)} />
  return <View style={{ flex: 1, backgroundColor: '#0b1219' }}>
    {lado(1)}
    <View style={{ height: 82, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-evenly', paddingHorizontal: 6 }}>
      <Mando icono="x" texto="Salir" color="#9fb3bd" onPress={navigation.goBack} />
      <Mando icono="coins" texto="Moneda" color={ORO} onPress={() => tira('moneda')} />
      <Mando icono="dado" texto="Dado" color="#7cbae4" onPress={() => tira('dado')} />
      <Mando icono={corre ? 'pausa' : 'clock'} texto={cara(queda)} color={queda <= 0 ? '#f87171' : '#fff'} onPress={reloj} />
      <Mando icono="refreshCw" texto="Otra" color="#34d399" onPress={otra} />
    </View>
    {lado(0)}
    {sale && <Sale key={sale.en} {...sale} />}
  </View>
}
const Mando = ({ icono, texto, color, onPress }) => <Toque accessibilityLabel={texto} hunde={0.88} onPress={onPress} estilo={{ minWidth: 60, height: 66, alignItems: 'center', justifyContent: 'center', gap: 6 }}><Icono nombre={icono} tamano={27} color={color} /><Texto tipo="nota" color="#fff" estilo={{ fontVariant: ['tabular-nums'] }}>{texto}</Texto></Toque>
function Lado({ l, dex, colores, nombre, gira, borde, gana, cambia }) {
  const { width, height } = useWindowDimensions(); const alto = (height - 82) / 2, bajo = alto < 330
  const e = useSharedValue(1); const cifra = useAnimatedStyle(() => ({ transform: [{ scale: e.value }] }))
  const sube = (n) => { vibrar('toque'); e.value = withSequence(withTiming(1.12, { duration: 70 }), withTiming(1, { duration: 130 })); cambia((x) => ({ dano: x.dano.map((d, k) => (k === x.en ? Math.max(0, Math.min(990, d + n)) : d)) })) }
  const cae = () => { if (!l.dano[l.en]) return; vibrar('golpe'); cambia((x) => ({ dano: x.dano.map((d, k) => (k === x.en ? 0 : d)) })) }
  return <View style={{ flex: 1, overflow: 'hidden', transform: gira ? [{ rotate: '180deg' }] : [] }}><LinearGradient colors={colores} style={{ position: 'absolute', inset: 0 }} />
    <Pokemon dex={dex} tamano={Math.min(230, alto * 0.72)} estilo={{ position: 'absolute', right: -22, top: 34, opacity: gana ? 0.25 : 0.85 }} />
    <View style={{ flex: 1, padding: 16, paddingBottom: Math.max(16, borde + 8), justifyContent: 'space-between' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Texto tipo="titulo" color="#fff" numberOfLines={1} estilo={{ flexShrink: 1 }}>{nombre}</Texto>
        <Toque accessibilityLabel={`${l.premios} premios. Toca al coger uno`} hunde={0.94} onPress={() => { vibrar('golpe'); cambia((x) => ({ premios: Math.max(0, x.premios - 1) })) }} onLongPress={() => cambia((x) => ({ premios: Math.min(6, x.premios + 1) }))} estilo={{ flexDirection: 'row', gap: 5, padding: 6, marginRight: -6 }}>{[0, 1, 2, 3, 4, 5].map((k) => <View key={k} style={{ width: 25, height: 35, borderRadius: 5, borderWidth: 1, borderColor: k < l.premios ? '#f6e2ae' : 'rgba(255,255,255,.25)', backgroundColor: k < l.premios ? ORO : 'transparent' }} />)}</Toque></View>
      {gana ? <Animated.View entering={aparecer()} style={{ alignItems: 'center', gap: 8 }}><Icono nombre="crown" tamano={64} color={ORO} /><Texto tipo="cifra" color="#fff">{nombre === 'Tú' ? '¡Ganas!' : '¡Gana!'}</Texto></Animated.View>
        : <Toque accessibilityLabel={`${l.dano[l.en]} de daño`} onPress={() => sube(10)} onLongPress={cae} hunde={1} estilo={{ alignSelf: 'flex-start' }}><Animated.View style={[{ transformOrigin: 'left' }, cifra]}><Texto tipo="cifra" color="#fff" maxFontSizeMultiplier={1} estilo={{ fontSize: bajo ? 66 : 84, lineHeight: bajo ? 72 : 90 }}>{l.dano[l.en]}</Texto></Animated.View><Texto tipo="chico" color="rgba(255,255,255,.75)">{l.en ? `de daño · banquillo ${l.en}` : 'de daño al activo'}</Texto></Toque>}
      <View style={{ gap: 11 }}>
        <View style={{ flexDirection: 'row', gap: 7 }}>{l.dano.map((d, k) => <Toque key={k} vibra="toque" accessibilityLabel={k ? `Banquillo ${k}, ${d} de daño` : `Activo, ${d} de daño`} accessibilityState={{ selected: l.en === k }} onPress={() => cambia(() => ({ en: k }))} estilo={{ flex: k ? 1 : 1.5, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: l.en === k ? '#fff' : 'transparent', backgroundColor: 'rgba(0,0,0,.24)' }}>{d ? <Texto tipo="fuerte" color="#fff" maxFontSizeMultiplier={1.1}>{d}</Texto> : k ? <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: 'rgba(255,255,255,.35)' }} /> : <Texto tipo="nota" color="#fff" maxFontSizeMultiplier={1.1}>Activo</Texto>}</Toque>)}</View>
        <View style={{ flexDirection: 'row', gap: 9 }}>{[-10, 10, 50, 100].map((n) => <Toque key={n} accessibilityLabel={n < 0 ? 'Quitar 10' : `Poner ${n}`} hunde={0.9} onPress={() => sube(n)} estilo={{ flex: 1, height: 56, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,.2)' }}><Texto tipo="titulo" color="#fff" maxFontSizeMultiplier={1.1}>{n < 0 ? '−10' : `+${n}`}</Texto></Toque>)}</View>
      </View>
    </View>
  </View>
}
// Lo que sale, para los dos: el de enfrente lo lee del derecho.
function Sale({ que, v }) {
  const g = useSharedValue(0); useEffect(() => { g.value = withTiming(1, { duration: 560 }) }, [])
  const st = useAnimatedStyle(() => ({ transform: [{ perspective: 700 }, { translateY: -Math.sin(g.value * Math.PI) * 90 }, que === 'moneda' ? { rotateX: `${g.value * 1080}deg` } : { rotate: `${g.value * 720}deg` }] }))
  const letra = <Texto tipo="grande" color="#1a1204">{que === 'moneda' ? v : ''}</Texto>
  return <Animated.View pointerEvents="none" entering={FadeIn.duration(80)} exiting={FadeOut} style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(4,8,12,.45)' }}>
    <Animated.View style={[que === 'moneda' ? { width: 150, height: 150, borderRadius: 75, alignItems: 'center', justifyContent: 'center', gap: 4, borderWidth: 7, borderColor: '#f6e2ae', backgroundColor: v === 'Cara' ? ORO : '#c3ced6' } : { width: 130, height: 130, borderRadius: 30, backgroundColor: '#fff' }, st]}>
      {que === 'moneda' ? <><View style={{ transform: [{ rotate: '180deg' }] }}>{letra}</View><View style={{ width: 90, height: 2, backgroundColor: 'rgba(0,0,0,.2)' }} />{letra}</> : <Puntos n={v} />}
    </Animated.View>
  </Animated.View>
}
const SITIOS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }
const Puntos = ({ n }) => <View accessibilityLabel={String(n)} style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', padding: 14 }}>{Array.from({ length: 9 }, (_, i) => <View key={i} style={{ width: 34, height: 34, alignItems: 'center', justifyContent: 'center' }}>{SITIOS[n].includes(i) && <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: '#0d1b2a' }} />}</View>)}</View>
