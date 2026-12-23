// En el ordenador no hay lector. En desarrollo se finge para las capturas: con `__LECTOR` puesto
// antes de cargar, `__lee(lineas)` hace de cámara.
import { useEffect, useRef } from 'react'
import { View } from 'react-native'

const finge = __DEV__ && Boolean(globalThis.__LECTOR)
export const HAY_LECTOR = finge
export const Lector = finge ? function Finge({ onLeido, onEstado, style }) {
  const r = useRef(onLeido); r.current = onLeido
  useEffect(() => { globalThis.__lee = (lineas) => r.current({ nativeEvent: { lineas } }); onEstado({ nativeEvent: { lista: true, luz: true } }) }, [])
  return <View style={[style, { backgroundColor: '#4a5a52' }]} />
} : null
export const leerFoto = () => Promise.resolve([])
