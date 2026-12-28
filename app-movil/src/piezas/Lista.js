// La lista de la app. FlashList viene pensada para un chat: si llega algo ARRIBA, se queda donde estaba para que no se
// mueva lo que lees. En una lista de avisos es al revés: se abre con lo guardado, llega el aviso nuevo y se quedaba
// escondido encima, y había que tirar hacia abajo para verlo (1735). Aquí se queda arriba, y quien quiera lo del chat
// (una conversación) lo pide con `maintainVisibleContentPosition`.
import { FlashList as DeShopify } from '@shopify/flash-list'

const QUIETA = { disabled: true }
export const FlashList = (p) => <DeShopify maintainVisibleContentPosition={QUIETA} {...p} />
