// La letra de la app: 12, 14, 16, 20, 28 y 42. Crece con el tamaño de letra del móvil, con tope.
import { Text } from 'react-native'
import { LETRA, usarTema } from '../base/tema'

const TIPO = {
  nota: [12, 16, LETRA.media], chico: [14, 19, LETRA.normal], normal: [16, 22, LETRA.normal], fuerte: [16, 21, LETRA.fuerte],
  titulo: [20, 25, LETRA.titulo], grande: [28, 33, LETRA.titulo], cifra: [42, 46, LETRA.titulo], boton: [16, 20, LETRA.tituloMedio],
}
export function Texto({ tipo = 'normal', color = 'texto', centro, estilo, children, ...r }) {
  const t = usarTema()
  const [fontSize, lineHeight, fontFamily] = TIPO[tipo]
  return <Text maxFontSizeMultiplier={1.35} {...r} style={[{ fontSize, lineHeight, fontFamily, color: t[color] || color, textAlign: centro ? 'center' : undefined, includeFontPadding: false }, estilo]}>{children}</Text>
}
