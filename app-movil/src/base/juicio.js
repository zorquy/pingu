// ¿Está bien de precio? (tanda 1685). `pide` es lo que te piden y `vale`, el mercado para esa versión e idioma.
export function juicioDe(pide, vale) {
  if (!(pide > 0) || !(vale > 0)) return null
  const pct = Math.round((pide / vale - 1) * 100)
  if (pct <= -10) return { id: 'bueno', texto: 'Buen precio', pct, color: '#0b8a60', icono: 'thumbsUp' }
  if (pct <= 8) return { id: 'justo', texto: 'Está en su precio', pct, color: '#2f7fb5', icono: 'check' }
  if (pct <= 25) return { id: 'algo', texto: 'Algo caro', pct, color: '#c0780c', icono: 'alertTriangle' }
  return { id: 'caro', texto: 'Muy caro', pct, color: '#d64550', icono: 'x' }
}
export const leerPrecio = (x) => { const n = Number(String(x || '').replace(/[^\d.,]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')); return Number.isFinite(n) && n > 0 ? n : null }
