// La foto de una carta: la misma cadena de fuentes que la web (js/escaneo-carta.js), con la
// caché de imágenes del móvil. Si una falla, la siguiente; si no hay, su nombre.
import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { onlineManager } from '@tanstack/react-query'
import { View } from 'react-native'
import { Image } from 'expo-image'
import { cadenaDeEscaneo } from '../../../js/escaneo-carta.js'
import { nombreDeCarta } from '../../../js/catalogo-series.js'
import { usarTema } from '../base/tema'
import { Texto } from './Texto'

export const PROPORCION = 63 / 88
// En Android una descarga no caduca nunca: con mala señal se quedaba colgada y el hueco, vacío para siempre (1729). Si en
// 12 s no llega NADA de ella se pide otra vez la misma, y así tres veces antes de probar otra fuente: con muchas a la vez, las
// últimas solo están en la cola. Mientras, el hueco dice cuál es. Al volver la señal se empieza de nuevo.
const COLGADA = [12000, 20000, 30000], SIN_NOMBRE = 1300
export const Carta = memo(function Carta({ carta, ancho, calidad = 'low', apagada = false, radio, estilo, prioridad }) {
  const t = usarTema()
  // Una versión con foto propia (la Metal, una Master Ball) enseña la suya.
  const cadena = useMemo(() => [...(carta?.__imagen ? [carta.__imagen] : []), ...cadenaDeEscaneo(carta || {}, null, calidad)], [carta, calidad])
  const [fallo, setFallo] = useState({ de: null, n: 0, vez: 0 })
  const n = fallo.de === cadena ? fallo.n : 0, vez = fallo.de === cadena ? fallo.vez : 0, clave = `${n}|${vez}`
  const llegada = useRef({}), viva = useRef(0), [tarda, setTarda] = useState(false), ya = () => llegada.current.cadena === cadena && llegada.current.clave === clave
  useEffect(() => {
    if (!cadena[n]) return cadena.length ? onlineManager.subscribe((hay) => { if (hay) setFallo({ de: cadena, n: 0, vez: vez + 1 }) }) : undefined
    if (tarda) setTarda(false)
    if (ya()) return undefined
    const tope = COLGADA[vez % 3]; let b
    const mirar = (en) => { b = setTimeout(() => { if (ya()) return; const quieta = Date.now() - (viva.current || 0); if (quieta < tope) return mirar(tope - quieta); setFallo({ de: cadena, n: vez % 3 === 2 ? n + 1 : n, vez: vez + 1 }) }, en) }
    const a = setTimeout(() => { if (!ya()) setTarda(true) }, SIN_NOMBRE); viva.current = 0; mirar(tope)
    return () => { clearTimeout(a); clearTimeout(b) }
  }, [cadena, clave])
  const r = radio ?? Math.max(4, ancho * 0.045)
  const otra = () => setFallo({ de: cadena, n: n + 1, vez: 0 })
  const nombre = <View style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center', padding: 6 }}><Texto tipo="nota" color="medio" centro numberOfLines={3}>{nombreDeCarta(carta || {})}</Texto></View>
  return (
    <View style={[{ width: ancho, height: ancho / PROPORCION, borderRadius: r, overflow: 'hidden', backgroundColor: t.cajaAlta }, estilo]}>
      {tarda && cadena[n] && !ya() && nombre}
      {cadena[n]
        ? <Image key={vez} source={cadena[n]} placeholder={calidad === 'high' && !carta?.__imagen ? cadenaDeEscaneo(carta || {}, null, 'low')[n] : null} placeholderContentFit="cover" recyclingKey={`${carta?.id}|${carta?.market}|${carta?.__variante || ''}`} style={{ flex: 1, opacity: apagada ? 0.32 : 1 }} contentFit="cover" cachePolicy="memory-disk" transition={120} priority={prioridad}
            onError={otra} onProgress={() => { viva.current = Date.now() }} onLoad={(e) => { llegada.current = { cadena, clave }; if (tarda) setTarda(false); if (/pokemontcg\.io/.test(cadena[n]) && e.source?.width === 640 && e.source?.height === 892) otra() }} />
        : nombre}
    </View>
  )
})
