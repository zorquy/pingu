// La foto de una carta: la misma cadena de fuentes que la web (js/escaneo-carta.js), con la
// caché de imágenes del móvil. Si una falla, la siguiente; si no hay, su nombre.
import { memo, useMemo, useState } from 'react'
import { View } from 'react-native'
import { Image } from 'expo-image'
import { cadenaDeEscaneo } from '../../../js/escaneo-carta.js'
import { nombreDeCarta } from '../../../js/catalogo-series.js'
import { usarTema } from '../base/tema'
import { Texto } from './Texto'

export const PROPORCION = 63 / 88
export const Carta = memo(function Carta({ carta, ancho, calidad = 'low', apagada = false, radio, estilo, prioridad }) {
  const t = usarTema()
  const cadena = useMemo(() => cadenaDeEscaneo(carta || {}, null, calidad), [carta, calidad])
  const [fallo, setFallo] = useState({ de: null, n: 0 })
  const n = fallo.de === cadena ? fallo.n : 0
  const r = radio ?? Math.max(4, ancho * 0.045)
  const otra = () => setFallo({ de: cadena, n: n + 1 })
  return (
    <View style={[{ width: ancho, height: ancho / PROPORCION, borderRadius: r, overflow: 'hidden', backgroundColor: t.cajaAlta }, estilo]}>
      {cadena[n]
        ? <Image source={cadena[n]} placeholder={calidad === 'high' ? cadenaDeEscaneo(carta || {}, null, 'low')[n] : null} placeholderContentFit="cover" recyclingKey={`${carta?.id}|${carta?.market}`} style={{ flex: 1, opacity: apagada ? 0.32 : 1 }} contentFit="cover" cachePolicy="memory-disk" transition={120} priority={prioridad}
            onError={otra} onLoad={(e) => { if (/pokemontcg\.io/.test(cadena[n]) && e.source?.width === 640 && e.source?.height === 892) otra() }} />
        : <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 6 }}><Texto tipo="nota" color="medio" centro numberOfLines={3}>{nombreDeCarta(carta || {})}</Texto></View>}
    </View>
  )
})
