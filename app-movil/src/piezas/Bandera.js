// Las banderas, dibujadas: los emojis de bandera cambian (o faltan) según el móvil.
import { View } from 'react-native'
import Svg, { Circle, G, Path, Rect } from 'react-native-svg'
import { idiomaDe } from '../../../js/cardmarket.js'
const H = (...c) => c.map(([y, h, f], i) => <Rect key={i} y={y} width="30" height={h} fill={f} />)
const V = (...c) => c.map(([x, w, f], i) => <Rect key={i} x={x} width={w} height="20" fill={f} />)
const E = 'M0-3L.9-.9 3-.9 1.3.5 1.9 2.7 0 1.4-1.9 2.7-1.3.5-3-.9-.9-.9z'
const DIBUJO = {
  occ: [<Rect key="a" width="30" height="20" fill="#4b92db" />, <G key="b" fill="none" stroke="#fff" strokeWidth="1.3"><Circle cx="15" cy="10" r="6.4" /><Path d="M15 3.6c4 4 4 8.800 0 12.800M15 3.600c-4 4-4 8.800 0 12.800M8.600 10h12.800M9.600 6.800h10.800M9.600 13.200h10.800" /></G>],
  es: H([0, 20, '#c60b1e'], [5, 10, '#ffc400']), fr: V([0, 10, '#0055a4'], [10, 10, '#fff'], [20, 10, '#ef4135']), it: V([0, 10, '#009246'], [10, 10, '#fff'], [20, 10, '#ce2b37']),
  de: H([0, 7, '#111'], [6.6, 7, '#dd0000'], [13.3, 7, '#ffce00']), nl: H([0, 7, '#ae1c28'], [6.6, 7, '#fff'], [13.3, 7, '#21468b']),
  pt: [...V([0, 12, '#006600'], [12, 18, '#ff0000']), <Circle key="c" cx="12" cy="10" r="4" fill="#ffcc00" />, <Circle key="d" cx="12" cy="10" r="2" fill="#fff" />],
  en: [<Rect key="a" width="30" height="20" fill="#012169" />, <Path key="b" d="M0 0L30 20M30 0L0 20" stroke="#fff" strokeWidth="4" />, <Path key="c" d="M0 0L30 20M30 0L0 20" stroke="#c8102e" strokeWidth="1.6" />, <Path key="d" d="M15 0V20M0 10H30" stroke="#fff" strokeWidth="6.6" />, <Path key="e" d="M15 0V20M0 10H30" stroke="#c8102e" strokeWidth="4" />],
  ja: [<Rect key="a" width="30" height="20" fill="#fff" />, <Circle key="b" cx="15" cy="10" r="5.6" fill="#bc002d" />],
  ko: [<Rect key="a" width="30" height="20" fill="#fff" />, <Path key="b" d="M10 10a5 5 0 0 1 10 0z" fill="#cd2e3a" />, <Path key="c" d="M10 10a5 5 0 0 0 10 0z" fill="#0047a0" />, <Path key="d" d="M5 4l3-2M5.8 5.2l3-2M22 16.8l3-2M22.8 18l3-2M22 3.2l3 2M5 16l3 2" stroke="#111" strokeWidth="1" />],
  zh: [<Rect key="a" width="30" height="20" fill="#de2910" />, <G key="b" transform="translate(6 6) scale(1.2)"><Path d={E} fill="#ffde00" /></G>, ...[[12, 3], [14, 6], [14, 9.5], [12, 12]].map(([x, y]) => <Circle key={y} cx={x} cy={y} r="1" fill="#ffde00" />)],
}
// En el orden en que se eligen: el inglés salía el último, fuera de la vista (1688).
const ORDEN = ['es', 'en', 'fr', 'de', 'it', 'pt', 'nl']
const puesto = (k) => (ORDEN.indexOf(k) + 1 || 99)
export const HAY_BANDERA = Object.keys(DIBUJO).filter((k) => k !== 'occ').sort((a, b) => puesto(a) - puesto(b))
export function Bandera({ idioma, ancho = 28 }) {
  if (!DIBUJO[idioma]) return null
  return <View accessibilityLabel={idioma === 'occ' ? 'Occidental' : idiomaDe(idioma).nombre} style={{ width: ancho, height: (ancho * 2) / 3, borderRadius: ancho * 0.13, overflow: 'hidden' }}><Svg width={ancho} height={(ancho * 2) / 3} viewBox="0 0 30 20">{DIBUJO[idioma]}</Svg>{/* El blanco de Japón o Corea se perdía sobre el fondo claro. */}<View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: ancho * 0.13, borderWidth: 1, borderColor: 'rgba(0,0,0,0.16)' }} /></View>
}
// Cada catálogo tiene sus idiomas: una carta occidental no existe en japonés, ni al revés.
const ASIATICOS = ['ja', 'ko', 'zh']
export const idiomasDe = (market) => HAY_BANDERA.filter((i) => (market === 'JP') === ASIATICOS.some((a) => i.startsWith(a)))
