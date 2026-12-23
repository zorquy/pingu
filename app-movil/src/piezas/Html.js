// Una guía, una noticia o un mensaje del foro, con piezas del móvil: el texto se selecciona, las
// fotos se abren y los enlaces de PokeDoc abren su pantalla.
import { memo, useMemo, useState } from 'react'
import { View, useWindowDimensions } from 'react-native'
import { Image } from 'expo-image'
import * as WebBrowser from 'expo-web-browser'
import { useNavigation } from '@react-navigation/native'
import { bloquesDe, leerHtml } from '../base/html'
import { deLaWeb } from './base'
import { abrirEnlace } from '../enlaces'
import { LETRA, M, usarAcento, usarTema } from '../base/tema'
import { Icono } from './Icono'
import { Texto } from './Texto'
import { Toque } from './Toque'
import { CartasPorId } from './CartasPorId'

const COLOR = { verde: ['#0b8a60', '#34d399'], rojo: ['#dc2626', '#f87171'], naranja: ['#c8720a', '#f0a940'], rosa: ['#be185d', '#f472b6'], morado: ['#7040b8', '#b389ee'], azul: ['#1e5175', '#7cbae4'], gris: ['#52717f', '#9fb3bd'], amarillo: ['#a6790a', '#f0c048'] }
export const Html = memo(function Html({ html, bloques, chico = false, alCabecera, margen = M }) {
  const L = useMemo(() => bloques || bloquesDe(leerHtml(html)), [html, bloques])
  return <View style={{ gap: chico ? 10 : 16 }}>{L.map((n, i) => <Bloque key={i} n={n} chico={chico} margen={margen} alCabecera={alCabecera} />)}</View>
})
function Linea({ hijos }) {
  const t = usarTema()
  const nav = useNavigation()
  const a = usarAcento()
  return hijos.map((n, i) => {
    if (typeof n === 'string') return n.replace(/[\r\n\t]+/g, ' ')
    if (n.t === 'br') return '\n'
    const cl = n.a.class || ''
    const c = cl.match(/rt-c-(\w+)/)?.[1], h = cl.match(/rt-h-(\w+)/)?.[1]
    const e = {}
    if (/^(strong|b)$/.test(n.t)) e.fontFamily = LETRA.negrita
    if (/^(em|i)$/.test(n.t)) e.fontStyle = 'italic'
    if (n.t === 'u') e.textDecorationLine = 'underline'
    if (n.t === 's') e.textDecorationLine = 'line-through'
    if (c && COLOR[c]) e.color = COLOR[c][t.oscuro ? 1 : 0]
    if (h && COLOR[h]) e.backgroundColor = `${COLOR[h][1]}44`
    if (n.t === 'a') { e.color = a.color; e.textDecorationLine = 'underline' }
    return <Texto key={i} color="heredado" estilo={[{ fontSize: undefined, lineHeight: undefined, fontFamily: undefined, color: undefined }, e]} onPress={n.t === 'a' && n.a.href ? () => abrirEnlace(nav, n.a.href) : undefined}><Linea hijos={n.h} /></Texto>
  })
}
function Foto({ src, ancho, carta, pie }) {
  const [r, setR] = useState(carta ? 63 / 88 : 1.5)
  const nav = useNavigation()
  return (
    <View style={{ alignItems: 'center', gap: 8 }}>
      <Toque hunde={0.985} accessibilityLabel="Ver la foto" onPress={() => nav.navigate('Foto', { src })}>
        <Image source={deLaWeb(src)} style={{ width: ancho, height: ancho / r, borderRadius: carta ? ancho * 0.045 : 14 }} contentFit="contain" cachePolicy="memory-disk" transition={150} onLoad={(e) => { const { width: w, height: h } = e.source || {}; if (w && h && Math.abs(w / h - r) > 0.02) setR(w / h) }} />
      </Toque>
      {pie}
    </View>
  )
}
const dentro = (n, t) => { for (const x of n.h) if (typeof x !== 'string') { if (x.t === t) return x; const y = dentro(x, t); if (y) return y } return null }
function Bloque({ n, chico, margen, alCabecera }) {
  const t = usarTema()
  const a = usarAcento()
  const { width } = useWindowDimensions()
  const ancho = width - margen * 2
  const [abierto, setAbierto] = useState(false)
  const cuerpo = { fontSize: chico ? 16 : 17, lineHeight: chico ? 23 : 27, fontFamily: LETRA.normal }
  const al = /rt-al-c/.test(n.a?.class) ? 'center' : /rt-al-d/.test(n.a?.class) ? 'right' : undefined
  if (n.t === 'p' || n.t === 'figcaption') return <Texto selectable estilo={[cuerpo, { textAlign: al }]}><Linea hijos={n.h} /></Texto>
  if (/^h[1-6]$/.test(n.t)) return <Texto selectable accessibilityRole="header" onLayout={alCabecera && ((e) => alCabecera(n, e.nativeEvent.layout.y))} estilo={{ marginTop: chico ? 4 : 12, fontFamily: LETRA.titulo, fontSize: n.t === 'h2' ? (chico ? 20 : 25) : chico ? 18 : 20, lineHeight: n.t === 'h2' ? (chico ? 25 : 30) : 25, textAlign: al }}><Linea hijos={n.h} /></Texto>
  if (n.t === 'ul' || n.t === 'ol') return <View style={{ gap: 8 }}>{n.h.filter((x) => x.t === 'li').map((li, i) => <View key={i} style={{ flexDirection: 'row', gap: 11 }}><Texto estilo={[cuerpo, { color: a.color, fontFamily: LETRA.negrita }]}>{n.t === 'ol' ? `${i + 1}.` : '•'}</Texto><View style={{ flex: 1, gap: 8 }}>{bloquesDe(li.h).map((x, j) => <Bloque key={j} n={x} chico={chico} margen={margen + 13} />)}</View></View>)}</View>
  if (n.t === 'blockquote') { const ojo = /caja-ojo/.test(n.a.class), dato = /caja-dato/.test(n.a.class); return <View style={{ gap: 8, padding: 14, borderRadius: 16, backgroundColor: ojo ? `${t.ambar}22` : t.caja, borderLeftWidth: 4, borderColor: ojo ? t.ambar : dato ? t.bien : a.color }}>{bloquesDe(n.h).map((x, i) => <Bloque key={i} n={x} chico margen={margen + 16} />)}</View> }
  if (n.t === 'figure') { const img = dentro(n, 'img'), pie = dentro(n, 'figcaption'); if (!img) return null; const p = parseFloat((n.a.style || '').match(/width:\s*([\d.]+)%/)?.[1]) || 0; const carta = /rt-fig-carta/.test(n.a.class); return <Foto src={img.a.src} carta={carta} ancho={ancho * (p ? Math.max(0.45, p / 100) : carta ? 0.62 : 1)} pie={pie && <Texto tipo="chico" color="medio" centro><Linea hijos={pie.h} /></Texto>} /> }
  if (n.t === 'img') return <Foto src={n.a.src} ancho={ancho} />
  if (/rt-fila/.test(n.a?.class || '')) { const F = n.h.filter((x) => x.t === 'figure'), c = Math.max(1, Number(n.a['data-cols']) || F.length || 1); return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{F.map((f, i) => { const img = dentro(f, 'img'), pie = dentro(f, 'figcaption'); return img && <Foto key={i} src={img.a.src} carta={/rt-fig-carta/.test(f.a.class)} ancho={(ancho - 8 * (c - 1)) / c - 0.5} pie={pie && <Texto tipo="nota" color="medio" centro estilo={{ maxWidth: (ancho - 8 * (c - 1)) / c }}><Linea hijos={pie.h} /></Texto>} /> })}</View> }
  if (n.t === 'tcg-deck' || n.t === 'tcg-card') return <CartasPorId ids={String(n.a['data-cards'] || n.a['data-card'] || '').split(/[,\s]+/).filter(Boolean)} ancho={ancho} />
  if (n.t === 'yt-video') return <Toque hunde={0.985} accessibilityLabel="Ver el vídeo en YouTube" onPress={() => WebBrowser.openBrowserAsync(`https://www.youtube.com/watch?v=${n.a['data-yt']}`)} estilo={{ borderRadius: 18, overflow: 'hidden' }}><Image source={`https://i.ytimg.com/vi/${n.a['data-yt']}/hqdefault.jpg`} style={{ width: ancho, height: (ancho * 9) / 16 }} contentFit="cover" /><View style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}><View style={{ width: 66, height: 46, borderRadius: 14, backgroundColor: '#e62117', alignItems: 'center', justifyContent: 'center' }}><Icono nombre="play" tamano={24} color="#fff" /></View></View></Toque>
  if (n.t === 'details') { const s = n.h.find((x) => x.t === 'summary'); return <View style={{ borderRadius: 16, backgroundColor: t.caja, overflow: 'hidden' }}><Toque hunde={0.99} vibra="toque" onPress={() => setAbierto(!abierto)} accessibilityState={{ expanded: abierto }} estilo={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 50, paddingHorizontal: 14 }}><Icono nombre={abierto ? 'eyeOff' : 'eye'} tamano={20} color="medio" /><Texto tipo="fuerte" estilo={{ flex: 1 }}>{s ? <Linea hijos={s.h} /> : 'Spoiler'}</Texto></Toque>{abierto && <View style={{ padding: 14, paddingTop: 0, gap: 10 }}>{bloquesDe(n.h.filter((x) => x !== s)).map((x, i) => <Bloque key={i} n={x} chico margen={margen + 14} />)}</View>}</View> }
  if (n.t === 'hr') return <View style={{ height: 1, backgroundColor: t.raya }} />
  return n.h?.length ? <View style={{ gap: 10 }}>{bloquesDe(n.h).map((x, i) => <Bloque key={i} n={x} chico={chico} margen={margen} />)}</View> : null
}
