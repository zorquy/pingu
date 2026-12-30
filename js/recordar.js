// Lo que se elige en una lista, para la próxima (1756): el orden, para siempre; los filtros, lo que dura la visita.
const leer = (caja, k) => { try { return caja().getItem(k) } catch { return null } }
const poner = (caja, k, v) => { try { v == null ? caja().removeItem(k) : caja().setItem(k, v) } catch { /* sin memoria, vale para esta vez */ } }
const fija = () => localStorage
const visita = () => sessionStorage
export const ordenGuardado = (donde, inicial, vale) => { const v = leer(fija, `pd-orden-${donde}`); return v && (!vale || vale.includes(v)) ? v : inicial }
export const guardarOrden = (donde, v) => poner(fija, `pd-orden-${donde}`, v)
// Los que tienen sentido («Precio, las más caras»): `{ orden, sentido }`.
export const ordenYSentido = (donde, inicial, vale) => {
  const [orden, sentido] = (leer(fija, `pd-orden-${donde}`) || '').split(':')
  return vale.includes(orden) ? { orden, sentido: sentido === 'asc' || sentido === 'desc' ? sentido : null } : { orden: inicial, sentido: null }
}
export const guardarOrdenYSentido = (donde, orden, sentido) => guardarOrden(donde, sentido ? `${orden}:${sentido}` : orden)
export const filtrosDeLaVisita = (donde) => { try { return JSON.parse(leer(visita, `pd-filtros-${donde}`)) || {} } catch { return {} } }
export const guardarFiltros = (donde, cambios) => {
  const f = cambios && Object.entries({ ...filtrosDeLaVisita(donde), ...cambios }).filter(([, v]) => (Array.isArray(v) ? v.length : v))
  poner(visita, `pd-filtros-${donde}`, f?.length ? JSON.stringify(Object.fromEntries(f)) : null)
}
