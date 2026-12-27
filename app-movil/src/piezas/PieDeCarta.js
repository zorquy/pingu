// Debajo de una carta en una expansión (1710): su nombre y, en la línea de abajo, su número con la rareza que lleva impresa o
// la versión que es, si están separadas.
import { View } from 'react-native'
import { nombreDeCarta } from '../../../js/catalogo-series.js'
import { Rareza } from './Marcas'
import { Version } from './Senas'
import { Texto } from './Texto'

export const PieDeCarta = ({ carta, apagada }) => <View style={{ gap: 1 }}>
  <Texto tipo="chico" color={apagada ? 'medio' : 'texto'} numberOfLines={1} estilo={{ fontFamily: 'Inter_600SemiBold' }}>{nombreDeCarta(carta)}</Texto>
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, height: 18 }}><Texto tipo="nota" color="medio">{carta.local_id}</Texto>{carta.__variante
    ? <><Version id={carta.__variante} tamano={14} /><Texto tipo="nota" color="medio" numberOfLines={1} estilo={{ flex: 1 }}>{carta.__nombre === 'Reverse holo' ? 'Reverse' : carta.__nombre}</Texto></>
    : <View style={{ opacity: apagada ? 0.6 : 1 }}><Rareza valor={carta.rarity_en || carta.rarity} tamano={12} /></View>}</View>
</View>
