export const MARCA_TIENDA = 'pd-tienda'

const SUYAS = ['tienda', 'cartas', 'torneos', 'torneo', 'mensajes', 'privacidad', 'terminos', 'sobre', '404', 'sin-conexion', 'auth', 'alta-tienda', 'reset-password', 'onboarding']

export function puedeAbrirTienda(ruta, buscar, tienda) {
  const tramos = String(ruta || '/').replace(/\.html$/, '').split('/').filter(Boolean)
  const k = (tramos[0] || 'index').toLowerCase()
  if (k !== 'usuario' && !((k === 'tiendas' || k === 's') && tramos[1])) return SUYAS.includes(k)
  // Su perfil sí (es su escaparate), el de otra persona no.
  const p = new URLSearchParams(buscar || '')
  const u = tramos[1] ? decodeURIComponent(tramos[1]) : p.get('u')
  if (u) return Boolean(tienda?.u) && u.toLowerCase() === String(tienda.u).toLowerCase()
  return Boolean(tienda?.id) && p.get('id') === tienda.id
}

export function tiendaRecordada() {
  try { return JSON.parse(localStorage.getItem(MARCA_TIENDA) || 'null') } catch { return null }
}

export function recordarTienda(perfil) {
  try {
    if (perfil) localStorage.setItem(MARCA_TIENDA, JSON.stringify({ u: perfil.username || '', id: perfil.id }))
    else localStorage.removeItem(MARCA_TIENDA)
  } catch {}
}
