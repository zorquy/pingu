// El dibujo de un Pokémon (el oficial) y su dibujito de píxeles.
import { useState } from 'react'
import { Image } from 'expo-image'
import { idDeArte, respaldoDeSprite, urlDeSprite } from '../../../js/torneos/sprites-pokemon.js'

const ARTE = (b, d) => `${b}/PokeAPI/sprites${b.includes('jsdelivr') ? '@' : '/'}master/sprites/pokemon/other/official-artwork/${d}.png`
const BASES = ['https://cdn.jsdelivr.net/gh', 'https://raw.githubusercontent.com']
export function Pokemon({ dex, tamano = 90, estilo, silueta }) {
  const [n, setN] = useState(0)
  if (!dex || n > 1) return null
  return <Image source={ARTE(BASES[n], idDeArte(Number(dex)) || dex)} onError={() => setN(n + 1)} tintColor={silueta} style={[{ width: tamano, height: tamano }, estilo]} contentFit="contain" cachePolicy="memory-disk" recyclingKey={String(dex)} />
}
// Los iconos de un arquetipo del meta: «dragapult», «kangaskhan-mega».
export function Sprites({ iconos = [], dexes = [], tamano = 40 }) {
  const L = iconos.length ? iconos.map((i) => `https://r2.limitlesstcg.net/pokemon/gen9/${i}.png`) : dexes.map(urlDeSprite).filter(Boolean)
  return L.slice(0, 2).map((u, i) => <Sprite key={u} url={u} tamano={tamano} estilo={i ? { marginLeft: -tamano * 0.28 } : null} />)
}
function Sprite({ url, tamano, estilo }) {
  const [otra, setOtra] = useState(null)
  return <Image source={otra || url} onError={() => { const r = respaldoDeSprite(otra || url); if (r && r !== otra) setOtra(r) }} style={[{ width: tamano, height: tamano }, estilo]} contentFit="contain" cachePolicy="memory-disk" />
}
// Los tres iniciales de cada región en un solo dibujo (1710): van dentro de la app, así que salen al momento.
const INICIALES = { Kanto: require('../../recursos/iniciales/kanto.webp'), Johto: require('../../recursos/iniciales/johto.webp'), Hoenn: require('../../recursos/iniciales/hoenn.webp'), Sinnoh: require('../../recursos/iniciales/sinnoh.webp'), Teselia: require('../../recursos/iniciales/teselia.webp'), Kalos: require('../../recursos/iniciales/kalos.webp'), Alola: require('../../recursos/iniciales/alola.webp'), Galar: require('../../recursos/iniciales/galar.webp'), Paldea: require('../../recursos/iniciales/paldea.webp') }
export const Iniciales = ({ region, ancho }) => <Image source={INICIALES[region]} style={{ width: ancho, height: Math.round((ancho * 222) / 330) }} contentFit="contain" />
