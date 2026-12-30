// La carita de un trato o de una tienda (1567, 1750): de «Excelente» a «Mal», y gris si aún no hay nada.
import Svg, { Circle, Path } from 'react-native-svg'

export const CARA = { excelente: ['#22b573', 'M12 21c3 3.4 9 3.4 12 0'], muybien: ['#7cc04b', 'M12.5 21c2.6 2.4 8.4 2.4 11 0'], bien: ['#e4b44a', 'M12.5 22h11'], regular: ['#f0894a', 'M12 24c3-3.2 9-3.2 12 0'], mal: ['#e5484d', 'M12 25c3-4.2 9-4.2 12 0'], nuevo: ['#8394a0', 'M12.5 22h11'] }
export const Carita = ({ clave, tamano = 48 }) => <Svg width={tamano} height={tamano} viewBox="0 0 36 36"><Circle cx={18} cy={18} r={17} fill={CARA[clave][0]} /><Circle cx={12.5} cy={14} r={2.2} fill="#06231a" /><Circle cx={23.5} cy={14} r={2.2} fill="#06231a" /><Path d={CARA[clave][1]} stroke="#06231a" strokeWidth={2.4} strokeLinecap="round" fill="none" /></Svg>
