import { View } from 'react-native'
import { useQuery } from '@tanstack/react-query'
import { useNavigation } from '@react-navigation/native'
import { cartasPorIds } from '../../../js/mi-coleccion/datos.js'
import { Carta, PROPORCION } from './Carta'
import { Toque } from './Toque'
import { Silueta } from './base'

export function CartasPorId({ ids, ancho }) {
  const nav = useNavigation()
  const { data } = useQuery({ queryKey: ['cartas', ...ids], queryFn: async () => { const m = await cartasPorIds(ids); return ids.map((id) => m.get?.(id) || (Array.isArray(m) && m.find((c) => c.id === id))).filter(Boolean) }, staleTime: 864e5 })
  const c = Math.min(4, Math.max(ids.length, 1)), w = ids.length === 1 ? ancho * 0.56 : (ancho - 8 * (c - 1)) / c - 0.5
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>{data ? data.map((x) => <Toque key={x.id} onPress={() => nav.navigate('Carta', { id: x.id, market: x.market, carta: x })}><Carta carta={x} ancho={w} calidad={ids.length === 1 ? 'high' : 'low'} /></Toque>) : ids.map((id) => <Silueta key={id} ancho={w} alto={w / PROPORCION} radio={8} />)}</View>
}
