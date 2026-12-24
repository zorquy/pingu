// En el ordenador no hay lector. En desarrollo se finge para las capturas: con `__LECTOR` puesto
// antes de cargar, `__ve(x)` hace de dibujo y `__lee(x)`, de texto.
import { useEffect, useRef } from 'react'
import { View } from 'react-native'

const finge = __DEV__ && Boolean(globalThis.__LECTOR)
export const HAY_LECTOR = finge
export const Lector = finge ? function Finge({ onVisto, onLeido, onEstado, style }) {
  const r = useRef({}); r.current = { onVisto, onLeido }
  useEffect(() => { globalThis.__ve = (x) => r.current.onVisto({ nativeEvent: x }); globalThis.__lee = (x) => r.current.onLeido({ nativeEvent: x }); onEstado({ nativeEvent: { lista: true, luz: true } }) }, [])
  return <View style={[style, { backgroundColor: '#4a5a52' }]} />
} : null
export const leerFoto = () => Promise.resolve(globalThis.__FOTO?.() || { lineas: [], parecidas: [] })
export const versionDeHuellas = () => ''
export const ponerHuellas = () => Promise.resolve('')
export const conNumero = async () => []
// `__HUECO(caja)` hace de hoja de álbum, y `__HOJA` es la foto.
export const HAY_HOJAS = finge
export const leerHueco = async (uri, caja) => { await new Promise((r) => setTimeout(r, 90)); return globalThis.__HUECO(caja) }
export const soltarFoto = () => {}
