// TU COLECCIÓN Y LA DE OTRA PERSONA (tanda 1684): lo que tiene y te falta, lo que tenéis los dos y lo que solo tienes tú. Se
// compara la carta, no la versión ni el idioma: «la tengo, pero en inglés» sigue siendo tenerla.
import { claveDeLineaEnMercado } from './datos.js'

// { faltan, dos, solo }: listas de líneas, una por carta; en `faltan` y `dos`, las suyas.
export function frenteAFrente(suyas, mias) {
  const unaPorCarta = (L) => { const m = new Map(); for (const l of L || []) { const k = claveDeLineaEnMercado(l); if (!m.has(k)) m.set(k, l) } return m }
  const S = unaPorCarta(suyas), M = unaPorCarta(mias)
  return {
    faltan: [...S].filter(([k]) => !M.has(k)).map(([, l]) => l),
    dos: [...S].filter(([k]) => M.has(k)).map(([, l]) => l),
    solo: [...M].filter(([k]) => !S.has(k)).map(([, l]) => l),
  }
}
