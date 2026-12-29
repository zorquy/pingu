// A TU HISTORIA: una carta, un logro o tu torneo, con el fondo que elijas y pokedoc.es puesto,
// directo a las historias de Instagram. Sin Instagram, a donde quieras.
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { View, useWindowDimensions } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { File } from 'expo-file-system'
import * as Compartir from 'expo-sharing'
import { captureRef } from 'react-native-view-shot'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { M } from '../base/tema'
import { usarSesion } from '../base/sesion'
import { avisar } from '../base/avisar'
import { Texto } from '../piezas/Texto'
import { Toque } from '../piezas/Toque'
import { Icono } from '../piezas/Icono'
import { Carta } from '../piezas/Carta'
import { Pokemon } from '../piezas/Pokemon'
import { Boton } from '../piezas/base'
import { HAY_HISTORIAS, aInstagram } from '../../modules/casa'
import { nombreDeCarta } from '../../../js/catalogo-series.js'
import { colorDeCarta } from './Carta'
import { Medalla } from './Logros'
import { Semanas } from '../piezas/RetosDeTodos'
import { num } from '../piezas/bloques'

const FONDOS = [['#5a2c8a', '#1b1140'], ['#1f5a7c', '#0b2033'], ['#8f1f33', '#35091a'], ['#1f8f60', '#0a2b1f'], ['#c8860f', '#3d2503'], ['#22303c', '#0b1219']]
const TITULO = { carta: ['Mi última joya', 'La busco', 'La cambio'], logro: ['¡Conseguido!'], torneo: ['¡Campeón!'], mes: ['Mi mes en PokeDoc'] }
export default function Historia({ route, navigation }) {
  const { que, carta, set, logro, torneo, mes } = route.params; const { perfil } = usarSesion(); const s = useSafeAreaInsets(); const { width, height } = useWindowDimensions()
  const fondos = useMemo(() => (carta ? [[colorDeCarta(carta), '#0b1219'], ...FONDOS] : que === 'torneo' ? [FONDOS[4], ...FONDOS.filter((_, i) => i !== 4)] : FONDOS), [])
  const [f, setF] = useState(0); const [k, setK] = useState(0); const [va, setVa] = useState(false); const ref = useRef(null)
  useLayoutEffect(() => navigation.setOptions({ headerShown: false }), [])
  // 9:16, tan grande como quepa. Se fotografía a 1080 × 1920, sea como sea la pantalla.
  const h = Math.min(height - s.top - s.bottom - 270, ((width - 60) * 16) / 9), w = (h * 9) / 16, u = w / 270
  const titulos = TITULO[que] || TITULO.carta
  const foto = async () => { const x = await captureRef(ref, { format: 'png', quality: 1, result: 'tmpfile', width: 1080, height: 1920 }); return x.startsWith('file') ? x : `file://${x}` }
  const mandar = async (insta) => {
    setVa(true)
    try { const x = await foto(); if (!(insta && await aInstagram(new File(x).contentUri))) { if (insta) avisar('No encuentro Instagram: elige dónde'); await Compartir.shareAsync(x, { mimeType: 'image/png', dialogTitle: 'Compartir' }) } } catch { avisar('No se ha podido preparar', 'error') }
    setVa(false)
  }
  const T = (p) => <Texto color="#fff" centro maxFontSizeMultiplier={1} {...p} />
  return <View style={{ flex: 1, backgroundColor: '#05090d', paddingTop: s.top, paddingBottom: s.bottom + 14 }}>
    <View style={{ height: 56, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8 }}><Toque accessibilityLabel="Cerrar" hunde={0.88} onPress={navigation.goBack} estilo={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}><Icono nombre="x" tamano={26} color="#fff" /></Toque><Texto tipo="titulo" color="#fff">A tu historia</Texto></View>
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><View style={{ width: w, height: h, borderRadius: 24, overflow: 'hidden' }}><View ref={ref} collapsable={false} style={{ width: w, height: h, alignItems: 'center', justifyContent: 'space-between', paddingVertical: 40 * u, paddingHorizontal: 18 * u }}>
      <LinearGradient colors={[...fondos[f], '#0b1219']} style={{ position: 'absolute', inset: 0 }} />
      <T tipo="titulo" estilo={{ fontSize: 25 * u, lineHeight: 31 * u }}>{titulos[k]}</T>
      {que === 'carta' && <Carta carta={carta} ancho={w * 0.7} calidad="high" prioridad="high" estilo={{ transform: [{ rotate: '-3deg' }], boxShadow: `0 ${18 * u}px ${42 * u}px rgba(0,0,0,.55)` }} />}
      {que === 'logro' && <Medalla x={logro} tamano={150 * u} />}
      {que === 'torneo' && <View style={{ alignItems: 'center' }}><Pokemon dex={torneo.dex || 887} tamano={210 * u} /><Icono nombre="crown" tamano={50 * u} color="#e4b44a" /></View>}
      {que === 'mes' && <View style={{ alignSelf: 'stretch' }}><Semanas dias={mes.dias} ancho={w - 36 * u} hueco={5 * u} alto={30 * u} vacia="rgba(255,255,255,.12)" /></View>}
      <View style={{ alignItems: 'center', gap: 5 * u }}>
        <T tipo="grande" numberOfLines={2} estilo={{ fontSize: 23 * u, lineHeight: 28 * u }}>{que === 'carta' ? nombreDeCarta(carta) : que === 'logro' ? logro.title : que === 'mes' ? `${num(mes.jugados)} ${mes.jugados === 1 ? 'reto' : 'retos'}` : torneo.nombre}</T>
        <T tipo="chico" numberOfLines={2} estilo={{ fontSize: 13 * u, lineHeight: 18 * u, opacity: 0.8 }}>{que === 'carta' ? set : que === 'logro' ? logro.description : que === 'mes' ? `Mejor racha: ${mes.racha} ${mes.racha === 1 ? 'día' : 'días'}\n${mes.perfectos} con los seis hechos` : torneo.texto}</T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 * u, marginTop: 12 * u, paddingHorizontal: 13 * u, height: 28 * u, borderRadius: 14 * u, backgroundColor: 'rgba(255,255,255,.16)' }}><T tipo="fuerte" estilo={{ fontSize: 12.5 * u, lineHeight: 17 * u }}>{perfil?.username ? `@${perfil.username} · ` : ''}pokedoc.es</T></View>
      </View>
    </View></View></View>
    <View style={{ gap: 14, paddingTop: 14 }}>
      {titulos.length > 1 && <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8 }}>{titulos.map((x, i) => <Toque key={x} vibra="toque" accessibilityState={{ selected: k === i }} onPress={() => setK(i)} estilo={{ height: 40, paddingHorizontal: 15, borderRadius: 20, justifyContent: 'center', backgroundColor: k === i ? '#fff' : 'rgba(255,255,255,.14)' }}><Texto tipo="chico" color={k === i ? '#0b1219' : '#fff'} estilo={{ fontFamily: 'Inter_600SemiBold' }}>{x}</Texto></Toque>)}</View>}
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8 }}>{fondos.map((c, i) => <Toque key={i} vibra="toque" accessibilityLabel={`Fondo ${i + 1}`} accessibilityState={{ selected: f === i }} onPress={() => setF(i)} estilo={{ width: 44, height: 44, padding: 3, borderRadius: 22, borderWidth: 3, borderColor: f === i ? '#fff' : 'transparent' }}><View style={{ flex: 1, borderRadius: 18, backgroundColor: c[0], borderWidth: 1, borderColor: 'rgba(255,255,255,.3)' }} /></Toque>)}</View>
      <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: M }}>{HAY_HISTORIAS && <Boton texto={va ? 'Preparándola…' : 'A Instagram'} icono="instagram" color="#d9488b" tinta="#fff" desactivado={va} onPress={() => mandar(true)} estilo={{ flex: 1 }} />}<Boton texto={HAY_HISTORIAS ? '' : 'Compartir'} icono="share" color="rgba(255,255,255,.16)" tinta="#fff" desactivado={va} onPress={() => mandar(false)} estilo={HAY_HISTORIAS ? { width: 64 } : { flex: 1 }} /></View>
    </View>
  </View>
}
