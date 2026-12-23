// Tirar hacia abajo para ver lo nuevo, igual en todas las listas: el círculo del móvil mientras se
// tira y, al soltar, la mascota que se asoma hasta que llega.
import { RefreshControl } from 'react-native'
import { usarTema } from '../base/tema'
import { conMascota } from '../base/escena'
import { vibrar } from './Toque'

export function Tirar({ onRefresh, ...r }) {
  const t = usarTema()
  return <RefreshControl refreshing={false} tintColor={t.medio} colors={['#34b67f']} progressBackgroundColor={t.caja} {...r} onRefresh={() => { vibrar(); conMascota(onRefresh) }} />
}
