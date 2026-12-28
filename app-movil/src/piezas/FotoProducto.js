// La foto de un sellado (1731). Llegan con el fondo transparente, así que el recuadro es del color del tema: en
// oscuro, un blanco puro deslumbraba en medio de la pantalla. Todas las pantallas la pintan con esta pieza.
import { View } from 'react-native'
import { Image } from 'expo-image'
import { usarTema } from '../base/tema'

export const fondoDeFoto = (t) => (t.oscuro ? t.cajaAlta : '#fff')
export function FotoProducto({ src, estilo, children }) {
  const t = usarTema()
  return <View style={[{ backgroundColor: fondoDeFoto(t) }, estilo]}>{!!src && <Image source={src} style={{ flex: 1 }} contentFit="contain" cachePolicy="memory-disk" />}{children}</View>
}
