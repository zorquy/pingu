// La energía y la rareza de una carta, con el dibujo que llevan impreso (los de la web).
import { Image } from 'expo-image'
import { SvgXml } from 'react-native-svg'
import { MARCAS, rarezaEs } from '../../../js/rarezas.js'
import { usarTema } from '../base/tema'
import { deLaWeb } from './base'

const LETRA_DE = { Grass: 'G', Fire: 'R', Water: 'W', Lightning: 'L', Psychic: 'P', Fighting: 'F', Darkness: 'D', Metal: 'M', Dragon: 'N', Colorless: 'C', Fairy: 'Y' }
const EN = { Planta: 'Grass', Fuego: 'Fire', Agua: 'Water', Rayo: 'Lightning', Psíquico: 'Psychic', Lucha: 'Fighting', Oscuridad: 'Darkness', Oscura: 'Darkness', Metal: 'Metal', Metálica: 'Metal', Dragón: 'Dragon', Incoloro: 'Colorless', Incolora: 'Colorless', Hada: 'Fairy' }
export const Energia = ({ tipo, tamano = 24 }) => { const l = LETRA_DE[tipo] || LETRA_DE[EN[tipo]]; return l ? <Image source={deLaWeb(`/assets/energias-redondas/${l}.svg`)} style={{ width: tamano, height: tamano }} cachePolicy="memory-disk" /> : null }
const COLOR = { oro: '#e4b44a', holo: '#7cbae4', mega: '#f16da4', megahiper: '#f0a940' }
export function Rareza({ valor, tamano = 20 }) {
  const t = usarTema(); const n = rarezaEs(valor)
  const m = MARCAS[n] || MARCAS[Object.keys(MARCAS).filter((k) => String(n || '').startsWith(`${k} `)).sort((a, b) => b.length - a.length)[0]]
  if (!m) return null
  const [, , w, h] = (m.vista || '0 0 24 24').split(' ').map(Number)
  return <SvgXml xml={`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${m.vista || '0 0 24 24'}" fill="currentColor">${m.forma}</svg>`} width={(tamano * w) / h} height={tamano} color={COLOR[m.acabado] || t.texto} />
}
