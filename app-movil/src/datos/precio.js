// Lo que vale una carta del catálogo, con la misma cuenta que la web.
import { valorDeCopia } from './coleccion'
export const precioRealDe = (precios, carta, idioma) => { if (!precios || !carta) return null; const v = valorDeCopia({ card_id: carta.id, market: carta.market, idioma: idioma || (carta.market === 'JP' ? 'ja' : 'en'), variante: carta.__variante || 'normal', cantidad: 1 }, precios); return v > 0 ? v : null }
