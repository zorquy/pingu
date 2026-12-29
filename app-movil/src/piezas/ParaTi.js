// «PARA TI» (1742): hasta tres tarjetas con algo tuyo, elegidas por la base (`para_ti_de`). Las reglas de cuáles y el «Ahora
// no» de un mes son los de la web (js/para-ti-puro.js). Mantener pulsada una la levanta y deja quitarla.
import { useRef, useState } from 'react'
import { View, useWindowDimensions } from 'react-native'
import { Image } from 'expo-image'
import { LinearGradient } from 'expo-linear-gradient'
import { useNavigation } from '@react-navigation/native'
import { COLOR, TINTA, esconder, lasTuyas } from '../../../js/para-ti-puro.js'
import { guardarPreferencia, leerPreferencia } from '../base/preferencias'
import { M, usarAcento, usarTema } from '../base/tema'
import { abrirEnlace } from '../enlaces'
import { Carta } from './Carta'
import { Deslizable } from './Deslizable'
import { Icono } from './Icono'
import { ALTO, Levantada, Opciones, usarLevantada } from './Levantada'
import { Pokemon } from './Pokemon'
import { Texto } from './Texto'
import { Toque } from './Toque'
import { Boton, Tramo, deLaWeb } from './base'

const LLAVE = 'para-ti-no', H = 136
const leer = () => { try { return JSON.parse(leerPreferencia(LLAVE) || '{}') || {} } catch { return {} } }
// El mazo se abre aquí; el enlace que manda la base es el del constructor de la web.
const ir = (nav, x) => (x.tipo === 'mazo' ? nav.navigate('Mazo', { id: x.clave.slice(5) }) : abrirEnlace(nav, x.link))

export function Abanico({ L, w }) {
  const n = L.length
  return <View style={{ width: w + (n - 1) * w * 0.5, height: w * 1.55, justifyContent: 'center' }}>{L.map((c, i) => <Carta key={c.id} carta={c} ancho={w} estilo={{ position: 'absolute', left: i * w * 0.5, transform: [{ rotate: `${(i - (n - 1) / 2) * 9}deg` }, { translateY: Math.abs(i - (n - 1) / 2) * 5 }] }} />)}</View>
}
function Cuerpo({ x, ancho }) {
  const t = usarTema(), c = COLOR[x.de], tinta = TINTA[x.de][t.oscuro ? 1 : 0]
  return <View style={{ width: ancho, height: H, borderRadius: 24, overflow: 'hidden', backgroundColor: t.caja }}>
    <LinearGradient colors={[`${c}${t.oscuro ? '40' : '30'}`, `${c}10`]} start={{ x: 1, y: 0 }} end={{ x: 0, y: 1 }} style={{ position: 'absolute', inset: 0 }} />
    <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 14, gap: 10 }}>
      <View style={{ flex: 1, gap: 3 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Icono nombre={x.icono} tamano={15} color={tinta} /><Texto tipo="nota" color={tinta} numberOfLines={1} estilo={{ flex: 1, fontFamily: 'Inter_600SemiBold' }}>{x.ceja}</Texto></View>
        <Texto tipo="fuerte" numberOfLines={2} estilo={{ fontSize: 17, lineHeight: 21 }}>{x.titulo}</Texto>
        <Texto tipo="chico" color="medio" numberOfLines={1}>{x.texto}</Texto>
        {x.pct != null && <View style={{ height: 6, borderRadius: 3, backgroundColor: `${c}33`, marginTop: 6, overflow: 'hidden' }}><View style={{ width: `${x.pct}%`, height: 6, borderRadius: 3, backgroundColor: c }} /></View>}
      </View>
      {x.cartas.length ? <Abanico L={x.cartas} w={x.cartas.length > 2 ? 48 : x.cartas.length > 1 ? 58 : 72} /> : x.foto ? <Image source={deLaWeb(x.foto)} style={{ width: 116, height: 96, borderRadius: 16, backgroundColor: t.cajaAlta }} contentFit="cover" cachePolicy="memory-disk" /> : x.logo ? <Image source={x.logo} style={{ width: 104, height: 64 }} contentFit="contain" cachePolicy="memory-disk" /> : x.dex ? <Pokemon dex={x.dex} tamano={98} /> : null}
    </View>
  </View>
}
function Tarjeta({ x, ancho, alPulsar }) {
  const nav = useNavigation(), ref = useRef(null)
  const levantar = () => (ref.current?.measureInWindow ? ref.current.measureInWindow((a, b, w) => alPulsar({ x, desde: w ? { x: a, y: b, w } : null })) : alPulsar({ x, desde: null }))
  return <View ref={ref} collapsable={false}><Toque hunde={0.985} onPress={() => ir(nav, x)} onLongPress={levantar} accessibilityLabel={`${x.ceja}. ${x.titulo}. ${x.texto}`} accessibilityHint="Mantén pulsado para quitarla" accessibilityActions={[{ name: 'longpress', label: 'Ahora no' }]} onAccessibilityAction={levantar}><Cuerpo x={x} ancho={ancho} /></Toque></View>
}
function Menu({ x, desde, ancho, quitar, cerrar }) {
  const L = usarLevantada(cerrar), { fuera } = L, nav = useNavigation()
  return <Levantada L={L} desde={desde} ancho={ancho} proporcion={ancho / H} radio={24 / ancho} mh={2 * ALTO + 12} nombre={`Abrir ${x.titulo}`} alTocar={() => fuera(() => ir(nav, x))} foto={(W) => <Cuerpo x={x} ancho={W} />}><Opciones O={[['arrowRight', 'Abrir', () => fuera(() => ir(nav, x))], ['clock', 'Ahora no', () => fuera(quitar)]]} /></Levantada>
}
export function ParaTi({ lista }) {
  const { width } = useWindowDimensions(), [no, setNo] = useState(leer), [menu, setMenu] = useState(null)
  const L = lasTuyas(lista, no)
  if (!L.length) return null
  const w = Math.round(L.length === 1 ? width - 2 * M : width * 0.84)
  const quitar = (x) => { const g = esconder(leer(), x.clave); guardarPreferencia(LLAVE, JSON.stringify(g)); setNo(g) }
  const T = L.map((x) => <Tarjeta key={x.clave} x={x} ancho={w} alPulsar={setMenu} />)
  return <>
    <Tramo titulo="Para ti" estilo={{ marginTop: 20 }} />
    {L.length === 1 ? <View style={{ paddingHorizontal: M }}>{T}</View> : <Deslizable snapToInterval={w + 10} decelerationRate="fast" contentContainerStyle={{ gap: 10, paddingHorizontal: M }}>{T}</Deslizable>}
    {menu && <Menu {...menu} ancho={w} quitar={() => quitar(menu.x)} cerrar={() => setMenu(null)} />}
  </>
}

// Sin una sola carta: por dónde empezar, y los tres primeros pasos (los de la web, js/primeros-pasos.js).
const FAN = [{ id: 'sv08-238', set_id: 'sv08', local_id: '238', market: 'WEST', image_path: 'sv/sv08/238' }, { id: 'sv03-223', set_id: 'sv03', local_id: '223', market: 'WEST', image_path: 'sv/sv03/223' }, { id: 'sv08.5-161', set_id: 'sv08.5', local_id: '161', market: 'WEST', image_path: 'sv/sv08.5/161' }]
export function Empieza({ pasos }) {
  const t = usarTema(), nav = useNavigation(), a = usarAcento()
  const P = [['cards', 'Tu primera carta', false, () => nav.navigate('Escaner')], ['bookOpen', 'Lee una guía', pasos?.leer, () => nav.navigate('Aprender', { parte: { id: 'guias', en: Date.now() } })], ['messageSquare', 'Preséntate', pasos?.foro, () => nav.navigate('Comunidad', { parte: { id: 'foro', en: Date.now() } })]]
  return <View style={{ marginHorizontal: M, marginTop: 4, borderRadius: 26, overflow: 'hidden', backgroundColor: t.caja }}>
    <LinearGradient colors={['#e4a11b40', '#e4a11b08']} start={{ x: 1, y: 0 }} end={{ x: 0, y: 1 }} style={{ position: 'absolute', inset: 0 }} />
    <View style={{ flexDirection: 'row', alignItems: 'center', padding: 18, gap: 10 }}><View style={{ flex: 1, gap: 4 }}><Texto tipo="titulo">Tu colección empieza con una carta</Texto><Texto tipo="chico" color="medio">Escanéala y verás lo que vale.</Texto></View><Abanico L={FAN} w={60} /></View>
    <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 18, paddingBottom: 16 }}><Boton texto="Escanear" icono="camera" onPress={() => nav.navigate('Escaner')} /><Boton texto="Buscar" color={t.cajaAlta} tinta={t.texto} icono="search" onPress={() => nav.navigate('Buscar')} /></View>
    <View style={{ flexDirection: 'row', borderTopWidth: 1, borderColor: t.raya }}>{P.map(([ic, x, ya, f]) => <Toque key={x} onPress={f} accessibilityLabel={ya ? `${x}, hecho` : x} estilo={{ flex: 1, alignItems: 'center', gap: 5, paddingVertical: 12 }}><View style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: ya ? t.bien : t.cajaAlta }}><Icono nombre={ya ? 'check' : ic} tamano={18} color={ya ? '#04150d' : a.color} /></View><Texto tipo="nota" color="medio" centro>{x}</Texto></Toque>)}</View>
  </View>
}
