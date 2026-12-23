// Dos, tres o cuatro opciones que caben a lo ancho: sin deslizar, con su número.
import { View } from 'react-native'
import { usarAcento, usarTema } from '../base/tema'
import { Texto } from './Texto'
import { Toque } from './Toque'

export function Trio({ opciones, elegida, alElegir, estilo }) {
  const t = usarTema(); const a = usarAcento()
  return <View style={[{ flexDirection: 'row', padding: 4, borderRadius: 22, backgroundColor: t.caja }, estilo]}>{opciones.map(([k, x, n]) => { const si = elegida === k; return <Toque key={k} vibra="toque" accessibilityState={{ selected: si }} onPress={() => alElegir(k)} estilo={{ flex: 1, height: 38, borderRadius: 18, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: si ? a.color : 'transparent' }}><Texto tipo="chico" color={si ? a.tinta : 'medio'} numberOfLines={1} estilo={{ fontFamily: 'Inter_600SemiBold' }}>{x}</Texto>{n != null && <Texto tipo="nota" color={si ? a.tinta : 'tenue'}>{n}</Texto>}</Toque> })}</View>
}
