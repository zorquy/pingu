// TU AÑO: historias a pantalla completa. Se tocan los lados para pasar, se mantiene para parar, y
// la última es el póster que se comparte. Las cuentas son las de la web (js/tu-anio-*.js).
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { TAPADO, estaOculto } from '../datos/oculto'
import { Pressable, View, useWindowDimensions } from 'react-native'
import { File } from 'expo-file-system'
import * as Compartir from 'expo-sharing'
import { LinearGradient } from 'expo-linear-gradient'
import { captureRef } from 'react-native-view-shot'
import Animated, { Easing, FadeIn, FadeInDown, ZoomIn, cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useQuery } from '@tanstack/react-query'
import { M } from '../base/tema'
import { usarYo } from '../base/sesion'
import { avisar } from '../base/avisar'
import { HAY_HISTORIAS, aInstagram } from '../../modules/casa'
import { Boton, Fallo, Vacio } from '../piezas/base'
import { num } from '../piezas/bloques'
import { Carta } from '../piezas/Carta'
import { Icono } from '../piezas/Icono'
import { Energia } from '../piezas/Marcas'
import { Pokemon } from '../piezas/Pokemon'
import { Texto } from '../piezas/Texto'
import { Toque, vibrar } from '../piezas/Toque'
import '../../../js/retos-datos.js' // lo pide a medias datosDeTuAnio: aquí ya va dentro
import { datosDeTuAnio } from '../../../js/tu-anio-datos.js'
import { cifrasDeFuera, historias, nombreDeMes, textoDeCompartir } from '../../../js/tu-anio-puro.js'
import { euros } from '../../../js/cardmarket.js'
import { nombreDeCarta } from '../../../js/catalogo-series.js'

const PASO = 6500, ORO = '#e4b44a'
const FONDO = { oro: ['#c8860f', '#3d2503'], azul: ['#1f6fa8', '#0b2033'], noche: ['#2c3e6b', '#0b1024'], fuego: ['#c2410c', '#35091a'], verde: ['#1f8f60', '#0a2b1f'], violeta: ['#6d3fe0', '#1b1140'], morado: ['#8f2f8a', '#2a0d33'], 'tipo-G': ['#2f8f4a', '#0a2b14'], 'tipo-R': ['#c2410c', '#3a0f05'], 'tipo-W': ['#1d6fb8', '#082239'], 'tipo-L': ['#c99a10', '#3a2c03'], 'tipo-P': ['#7c3aed', '#1f0f45'], 'tipo-F': ['#9a4a1f', '#2e1306'], 'tipo-D': ['#33506b', '#0b141d'], 'tipo-M': ['#64748b', '#161d27'], 'tipo-N': ['#8a6d1d', '#2a2006'], 'tipo-C': ['#7b8794', '#1c232b'], 'tipo-Y': ['#c0478a', '#380f27'] }
const EN = { G: 'Grass', R: 'Fire', W: 'Water', L: 'Lightning', P: 'Psychic', F: 'Fighting', D: 'Darkness', M: 'Metal', N: 'Dragon', C: 'Colorless', Y: 'Fairy' }
const T = (p) => <Texto color="#fff" centro maxFontSizeMultiplier={1.1} {...p} />
const Entra = ({ d = 0, children, estilo }) => <Animated.View entering={FadeInDown.delay(d).springify().damping(17)} style={[{ alignItems: 'center', gap: 6 }, estilo]}>{children}</Animated.View>
export const usarTuAnio = (si = true) => { const yo = usarYo(); return useQuery({ queryKey: ['tu-anio', yo], enabled: Boolean(yo) && si, staleTime: 6 * 36e5, queryFn: () => datosDeTuAnio() }) }

export default function TuAnio({ navigation }) {
  const s = useSafeAreaInsets(); const yo = usarYo(); const q = usarTuAnio(); const r = q.data; const { width } = useWindowDimensions()
  const L = useMemo(() => historias(r), [r]); const [i, setI] = useState(0); const t = useSharedValue(0); const ref = useRef(null); const [va, setVa] = useState(false)
  useLayoutEffect(() => navigation.setOptions({ headerShown: false }), [])
  const h = L[i], ultima = i === L.length - 1
  const seguir = () => setI((x) => Math.min(L.length - 1, x + 1))
  const correr = () => { if (!h || ultima) return; t.value = withTiming(1, { duration: PASO * (1 - t.value), easing: Easing.linear }, (bien) => { if (bien) scheduleOnRN(seguir) }) }
  useEffect(() => { cancelAnimation(t); t.value = ultima ? 1 : 0; if (r) { vibrar(); correr() } return () => cancelAnimation(t) }, [i, Boolean(r)])
  const barra = useAnimatedStyle(() => ({ width: `${t.value * 100}%` }))
  // Tocar pasa; mantener para, y al soltar sigue por donde iba.
  const zona = (d) => ({ delayLongPress: 260, onPressIn: () => cancelAnimation(t), onPressOut: correr, onLongPress: () => {}, onPress: () => setI((x) => Math.max(0, Math.min(L.length - 1, x + d))) })
  const compartir = async (insta) => {
    setVa(true)
    try { let x = await captureRef(ref, { format: 'png', quality: 1, result: 'tmpfile', width: 1080, height: 1920 }); x = x.startsWith('file') ? x : `file://${x}`; if (!(insta && await aInstagram(new File(x).contentUri))) { if (insta) avisar('No encuentro Instagram: elige dónde'); await Compartir.shareAsync(x, { mimeType: 'image/png', dialogTitle: textoDeCompartir(r) }) } } catch { avisar('No se ha podido preparar', 'error') }
    setVa(false)
  }
  const cerrar = <Toque accessibilityLabel="Cerrar" hunde={0.88} onPress={navigation.goBack} estilo={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}><Icono nombre="x" tamano={26} color="#fff" /></Toque>
  if (!r || !L.length || !r.cartas) return <View style={{ flex: 1, paddingTop: s.top + 8, paddingLeft: 8, backgroundColor: '#0b1219' }}>{cerrar}<View style={{ flex: 1, justifyContent: 'center' }}>{!yo ? <Vacio icono="sparkles" titulo="Tu año en cartas" texto="Entra con tu cuenta para verlo." boton="Entrar" onPress={() => navigation.replace('Entrar')} /> : q.isError ? <Fallo reintentar={q.refetch} /> : q.isPending ? <Entra><Icono nombre="sparkles" tamano={44} color={ORO} /><T tipo="titulo">Contando tu año…</T></Entra> : <Vacio icono="cards" titulo="Aún no hay cartas este año" texto="Añade las tuyas y vuelve." />}</View></View>
  const F = FONDO[h.fondo] || FONDO.azul
  return <View style={{ flex: 1, backgroundColor: F[1] }}>
    <Animated.View key={h.fondo + i} entering={FadeIn.duration(320)} style={{ position: 'absolute', inset: 0 }}><LinearGradient colors={F} style={{ flex: 1 }} /></Animated.View>
    <View style={{ paddingTop: s.top + 8, paddingHorizontal: 10, zIndex: 3 }}><View style={{ flexDirection: 'row', gap: 4 }}>{L.map((_, k) => <View key={k} style={{ flex: 1, height: 4, borderRadius: 2, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,.3)' }}>{k < i ? <View style={{ flex: 1, backgroundColor: '#fff' }} /> : k === i ? <Animated.View style={[{ height: 4, backgroundColor: '#fff' }, barra]} /> : null}</View>)}</View>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: 8 }}><Texto tipo="fuerte" color="#fff" estilo={{ flex: 1 }}>Tu {r.anio} en PokeDoc</Texto>{cerrar}</View></View>
    <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 26, paddingBottom: ultima ? 0 : s.bottom + 30 }}>{ultima ? <Poster r={r} ancho={width} lienzo={ref} /> : <View key={i} style={{ alignItems: 'center', gap: 16 }}><Historia h={h} r={r} ancho={width} /></View>}</View>
    {ultima && <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: M, paddingBottom: s.bottom + 14, zIndex: 4 }}><Toque accessibilityLabel="Verlo otra vez" onPress={() => setI(0)} estilo={{ width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,.18)' }}><Icono nombre="refreshCw" tamano={23} color="#fff" /></Toque>{HAY_HISTORIAS && <Boton texto="A Instagram" icono="instagram" color="#d9488b" tinta="#fff" desactivado={va} onPress={() => compartir(true)} estilo={{ flex: 1, minHeight: 54 }} />}<Boton texto={HAY_HISTORIAS ? '' : 'Compartir'} icono="share" color="#fff" tinta="#10202c" desactivado={va} onPress={() => compartir(false)} estilo={{ flex: HAY_HISTORIAS ? 0 : 1, minHeight: 54 }} /></View>}
    <View pointerEvents="box-none" style={{ position: 'absolute', inset: 0, top: s.top + 70, bottom: ultima ? s.bottom + 84 : 0, flexDirection: 'row' }}><Pressable accessibilityLabel="Anterior" style={{ flex: 1 }} {...zona(-1)} />{!ultima && <Pressable accessibilityLabel="Siguiente" style={{ flex: 2 }} {...zona(1)} />}</View>
  </View>
}
// Las barras de los meses, creciendo de una en una.
function Mes({ n, max, top, m, alto, ancho }) { const v = useSharedValue(0); useEffect(() => { v.value = withDelay(260 + m * 45, withSpring(1, { damping: 14, stiffness: 130 })) }, []); const st = useAnimatedStyle(() => ({ height: Math.max(4, (n / max) * alto) * v.value })); return <View style={{ width: ancho, alignItems: 'center', gap: 6 }}><View style={{ height: alto, justifyContent: 'flex-end' }}><Animated.View style={[{ width: ancho * 0.72, borderRadius: 6, backgroundColor: top ? ORO : 'rgba(255,255,255,.4)' }, st]} /></View><T tipo="nota" estilo={{ fontSize: 11, opacity: top ? 1 : 0.7 }}>{nombreDeMes(m)[0].toUpperCase()}</T></View> }
const Meses = ({ r, ancho, alto = 130 }) => { const max = Math.max(1, ...r.porMes); return <View style={{ flexDirection: 'row', gap: 3 }}>{r.porMes.map((n, m) => <Mes key={m} n={n} m={m} max={max} top={m === r.mesTop} alto={alto} ancho={ancho / 12 - 3} />)}</View> }
const Abanico = ({ L, ancho }) => <View style={{ height: ancho * 0.95, width: ancho * 2, alignItems: 'center' }}>{L.map((c, k) => { const g = (k - (L.length - 1) / 2); return <Animated.View key={c.id} entering={ZoomIn.delay(160 + k * 110).springify().damping(13)} style={{ position: 'absolute', transform: [{ translateX: g * ancho * 0.42 }, { translateY: Math.abs(g) * ancho * 0.08 }, { rotate: `${g * 11}deg` }], boxShadow: '0 14px 30px rgba(0,0,0,.45)', borderRadius: 8 }}><Carta carta={c} ancho={ancho * 0.62} calidad="high" /></Animated.View> })}</View>
function Historia({ h, r, ancho }) {
  const w = ancho - 52
  if (h.tipo === 'portada') return <><Abanico L={r.portada || []} ancho={w * 0.62} /><Entra d={420}><T tipo="cifra" estilo={{ fontSize: 40, lineHeight: 46 }}>{r.nombre || 'Tu año'}</T><T estilo={{ opacity: 0.85 }}>Así ha sido tu {r.anio} en cartas</T></Entra></>
  if (h.tipo === 'cartas') return <><Entra><T estilo={{ opacity: 0.85 }}>Has añadido</T><T tipo="cifra" estilo={{ fontSize: 84, lineHeight: 92 }}>{num(r.cartas)}</T><T tipo="titulo">{r.cartas === 1 ? 'carta a tu colección' : 'cartas a tu colección'}</T></Entra><Meses r={r} ancho={w} /><Entra d={900}><T tipo="fuerte">Tu mes: {nombreDeMes(r.mesTop)}{r.setDelMes ? `, con ${r.setDelMes}` : ''}</T></Entra></>
  if (h.tipo === 'cara') return <><T estilo={{ opacity: 0.85 }}>Tu carta más cara del año</T><Animated.View entering={ZoomIn.springify().damping(13)} style={{ boxShadow: '0 20px 44px rgba(0,0,0,.5)', borderRadius: 12 }}><Carta carta={r.masCara.carta} ancho={w * 0.68} calidad="high" /></Animated.View><Entra d={300}><T tipo="titulo">{nombreDeCarta(r.masCara.carta)}</T>{r.masCara.precio ? <T tipo="cifra" color={ORO}>{euros(r.masCara.precio)}</T> : null}</Entra></>
  if (h.tipo === 'pokemon') return <><T estilo={{ opacity: 0.85 }}>Tu Pokémon del año</T><Animated.View entering={ZoomIn.springify().damping(11)}><Pokemon dex={r.pokemon.dex} tamano={w * 0.9} /></Animated.View><Entra d={260}><T tipo="cifra">{r.pokemon.nombre}</T><T tipo="titulo">{r.pokemon.cartas} cartas suyas</T></Entra></>
  if (h.tipo === 'energia') return <><T estilo={{ opacity: 0.85 }}>Tu energía</T><Animated.View entering={ZoomIn.springify().damping(11)}><Energia tipo={EN[r.energia.letra]} tamano={w * 0.5} /></Animated.View><Entra d={240}><T tipo="cifra" estilo={{ fontSize: 36, lineHeight: 42 }}>Tipo {r.energia.nombre}</T><T>El {r.energia.pct} % de tus Pokémon del año</T></Entra>{r.energia.siguientes.length > 0 && <Entra d={480} estilo={{ flexDirection: 'row', gap: 18 }}>{r.energia.siguientes.map((x) => <View key={x.letra} style={{ alignItems: 'center', gap: 6 }}><Energia tipo={EN[x.letra]} tamano={40} /><T tipo="fuerte">{x.pct} %</T></View>)}</Entra>}</>
  if (h.tipo === 'valor') { const si = r.valor.pct >= 0; return <><T estilo={{ opacity: 0.85 }}>Tu colección valía</T><Entra><T tipo="titulo" estilo={{ opacity: 0.6, textDecorationLine: 'line-through' }}>{estaOculto() ? TAPADO : euros(r.valor.desde)}</T></Entra><Entra d={380}><T estilo={{ opacity: 0.85 }}>y ahora</T><T tipo="cifra" estilo={{ fontSize: 50, lineHeight: 58 }}>{estaOculto() ? TAPADO : euros(r.valor.hoy)}</T></Entra><Entra d={700} estilo={{ flexDirection: 'row', paddingHorizontal: 20, height: 52, borderRadius: 26, backgroundColor: 'rgba(0,0,0,.28)' }}><Icono nombre={si ? 'trendingUp' : 'arrowDown'} tamano={24} color={si ? '#6ee7b7' : '#fca5a5'} /><T tipo="titulo">{si ? '+' : '−'}{Math.abs(r.valor.pct)} %</T></Entra>{r.mesSubida != null && <Entra d={900}><T estilo={{ opacity: 0.85 }}>El mayor salto, en {nombreDeMes(r.mesSubida)}</T></Entra>}</> }
  if (h.tipo === 'forma') return <><T estilo={{ opacity: 0.85 }}>Tu forma de coleccionar</T><Animated.View entering={ZoomIn.springify().damping(13)} style={{ width: w * 0.88, alignItems: 'center', gap: 14, padding: 26, borderRadius: 32, backgroundColor: 'rgba(0,0,0,.3)', borderWidth: 2, borderColor: 'rgba(255,255,255,.25)' }}><View style={{ width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center', backgroundColor: ORO }}><Icono nombre={r.forma.icono} tamano={50} color="#1a1204" /></View><T tipo="grande">{r.forma.nombre}</T><T estilo={{ opacity: 0.85 }}>{r.forma.frase}</T>{r.forma.rasgos.map((x) => <View key={x} style={{ alignSelf: 'stretch', paddingVertical: 10, paddingHorizontal: 14, borderRadius: 16, backgroundColor: 'rgba(255,255,255,.12)' }}><T tipo="fuerte">{x}</T></View>)}</Animated.View></>
  if (h.tipo === 'frente') { const f = r.frente; return <><T estilo={{ opacity: 0.85 }}>Tú frente a PokeDoc</T><Entra><T tipo="cifra" estilo={{ fontSize: 60, lineHeight: 68 }}>{f.top ? `Top ${f.top} %` : num(f.coleccionistas)}</T><T tipo="titulo">{f.top ? 'de quien más ha añadido' : 'coleccionistas este año'}</T></Entra><View style={{ flexDirection: 'row', gap: 12 }}>{f.pokemon && <Entra d={400} estilo={{ width: (w - 12) / 2, padding: 14, borderRadius: 26, backgroundColor: 'rgba(0,0,0,.26)' }}><Pokemon dex={f.pokemon.dex} tamano={104} /><T tipo="fuerte">{f.pokemon.nombre}</T><T tipo="nota" estilo={{ opacity: 0.8 }}>{f.mismoPokemon ? 'El de todos, ¡y el tuyo!' : 'El de todos'}</T></Entra>}{f.energia && <Entra d={520} estilo={{ width: (w - 12) / 2, padding: 14, borderRadius: 26, justifyContent: 'center', backgroundColor: 'rgba(0,0,0,.26)' }}><Energia tipo={EN[f.energia.letra]} tamano={78} /><T tipo="fuerte" estilo={{ marginTop: 12 }}>{f.energia.nombre}</T><T tipo="nota" estilo={{ opacity: 0.8 }}>{f.mismaEnergia ? 'La de todos, ¡y la tuya!' : 'La de todos'}</T></Entra>}</View></> }
  return <><T estilo={{ opacity: 0.85 }}>Y además de coleccionar</T><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'center' }}>{cifrasDeFuera(r.extra).map((c, k) => <Entra key={c.texto} d={k * 90} estilo={{ width: (w - 12) / 2, paddingVertical: 18, borderRadius: 26, backgroundColor: 'rgba(0,0,0,.26)' }}><Icono nombre={c.icono} tamano={28} color={ORO} /><T tipo="grande">{c.n}</T><T tipo="chico" estilo={{ opacity: 0.85 }}>{c.texto}</T></Entra>)}</View></>
}
// El póster: 9:16, se fotografía a 1080 × 1920. Sin euros: eso lo enseña quien quiera, desde la web.
function Poster({ r, ancho, lienzo }) {
  const { height } = useWindowDimensions(); const h = Math.min(height * 0.7, ((ancho - 60) * 16) / 9), w = (h * 9) / 16, u = w / 270
  const P = ({ n, x, icono }) => <View style={{ flex: 1, alignItems: 'center', gap: 3 * u, paddingVertical: 10 * u, borderRadius: 16 * u, backgroundColor: 'rgba(0,0,0,.28)' }}>{icono}<T tipo="fuerte" numberOfLines={1} maxFontSizeMultiplier={1} estilo={{ fontSize: 14 * u, lineHeight: 18 * u }}>{n}</T><T tipo="nota" maxFontSizeMultiplier={1} estilo={{ fontSize: 9.5 * u, lineHeight: 12 * u, opacity: 0.8 }}>{x}</T></View>
  return <Animated.View entering={ZoomIn.springify().damping(15)} style={{ alignItems: 'center' }}><View style={{ borderRadius: 26, overflow: 'hidden' }}><View ref={lienzo} collapsable={false} style={{ width: w, height: h, padding: 18 * u, paddingVertical: 24 * u, justifyContent: 'space-between' }}>
    <LinearGradient colors={['#2b7ab0', '#173c5c', '#0b1219']} style={{ position: 'absolute', inset: 0 }} />
    {r.pokemon && <Pokemon dex={r.pokemon.dex} tamano={172 * u} estilo={{ position: 'absolute', right: -30 * u, top: 26 * u, opacity: 0.95 }} />}
    <View style={{ gap: 2 * u }}><Texto tipo="fuerte" color="#ffffffcc" maxFontSizeMultiplier={1} estilo={{ fontSize: 13 * u, lineHeight: 17 * u }}>Mi {r.anio} en cartas</Texto><Texto tipo="cifra" color="#fff" maxFontSizeMultiplier={1} estilo={{ fontSize: 62 * u, lineHeight: 68 * u }}>{num(r.cartas)}</Texto><Texto tipo="titulo" color="#fff" maxFontSizeMultiplier={1} estilo={{ fontSize: 17 * u, lineHeight: 21 * u }}>{r.cartas === 1 ? 'carta nueva' : 'cartas nuevas'}</Texto></View>
    <View style={{ gap: 9 * u }}>
      <View style={{ flexDirection: 'row', gap: 9 * u }}>{r.pokemon && <P n={r.pokemon.nombre} x="mi Pokémon" icono={<Icono nombre="heart" tamano={17 * u} color="#f472b6" />} />}{r.energia && <P n={r.energia.nombre} x="mi energía" icono={<Energia tipo={EN[r.energia.letra]} tamano={18 * u} />} />}</View>
      {r.forma && <View style={{ flexDirection: 'row' }}><P n={r.forma.nombre} x="mi forma de coleccionar" icono={<Icono nombre={r.forma.icono} tamano={18 * u} color={ORO} />} /></View>}
      <View style={{ paddingTop: 6 * u, alignItems: 'center' }}><View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 58 * u, gap: 4 * u }}>{r.porMes.map((n, m) => <View key={m} style={{ width: (w - 36 * u) / 12 - 4 * u, height: Math.max(3, (n / Math.max(1, ...r.porMes)) * 58) * u, borderRadius: 4 * u, backgroundColor: m === r.mesTop ? ORO : 'rgba(255,255,255,.38)' }} />)}</View><View style={{ flexDirection: 'row', gap: 4 * u, paddingTop: 4 * u }}>{r.porMes.map((_, m) => <T key={m} tipo="nota" maxFontSizeMultiplier={1} estilo={{ width: (w - 36 * u) / 12 - 4 * u, fontSize: 8.5 * u, lineHeight: 11 * u, opacity: 0.75 }}>{nombreDeMes(m)[0].toUpperCase()}</T>)}</View></View>
      <T tipo="fuerte" maxFontSizeMultiplier={1} estilo={{ fontSize: 12 * u, lineHeight: 16 * u, marginTop: 6 * u }}>{r.usuario ? `@${r.usuario} · ` : ''}pokedoc.es</T>
    </View>
  </View></View></Animated.View>
}
