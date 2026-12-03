const PAISES = /^(españa|spain|espanya|espainia)$/i
export function ciudadDe(t) {
  if (t?.modalidad !== 'presencial') return null
  const trozos = String(t.direccion || '')
    .split(',')
    .map((s) => s.replace(/\b\d{4,5}\b/g, '').replace(/\(.*?\)/g, '').trim())
    .filter(Boolean)
  while (trozos.length && PAISES.test(trozos[trozos.length - 1])) trozos.pop()
  const ciudad = trozos.length > 1 ? trozos[trozos.length - 1] : null
  if (!ciudad || /\d/.test(ciudad)) return null
  // «bilbao» y «BILBAO» son la misma: la primera en mayúscula, como se escribe.
  return ciudad.length <= 3 ? ciudad.toUpperCase() : ciudad.charAt(0).toUpperCase() + ciudad.slice(1)
}

export function ciudadesDe(torneos) {
  const cuenta = new Map()
  for (const t of torneos || []) {
    const c = ciudadDe(t)
    if (c) cuenta.set(c, (cuenta.get(c) || 0) + 1)
  }
  return [...cuenta].map(([ciudad, n]) => ({ ciudad, n })).sort((a, b) => b.n - a.n || a.ciudad.localeCompare(b.ciudad, 'es'))
}

const inicioDelDia = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()

export function tramoDe(t, ahora = new Date()) {
  if (t.status === 'in_progress') return 'hoy'
  const dias = Math.round((inicioDelDia(new Date(t.start_at)) - inicioDelDia(ahora)) / 864e5)
  if (dias <= 0) return 'hoy'
  return dias <= 7 ? 'semana' : 'luego'
}

export const TRAMOS = [
  ['hoy', 'Hoy'],
  ['semana', 'Esta semana'],
  ['luego', 'Más adelante'],
]

export function ordenarProximos(torneos, { cuando = (t) => t.start_at, enJuego = (t) => t.status === 'in_progress' } = {}) {
  return [...(torneos || [])].sort((a, b) => enJuego(b) - enJuego(a) || new Date(cuando(a)) - new Date(cuando(b)))
}

// Los terminados, del último al primero, en grupos por mes («Noviembre 2026»).
export function terminadosPorMes(torneos) {
  const grupos = []
  for (const t of [...(torneos || [])].sort((a, b) => new Date(b.start_at) - new Date(a.start_at))) {
    const d = new Date(t.start_at)
    const clave = `${d.getFullYear()}-${d.getMonth()}`
    let g = grupos[grupos.length - 1]
    if (!g || g.clave !== clave) {
      const mes = d.toLocaleString('es-ES', { month: 'long' })
      g = { clave, texto: `${mes.charAt(0).toUpperCase()}${mes.slice(1)} ${d.getFullYear()}`, torneos: [] }
      grupos.push(g)
    }
    g.torneos.push(t)
  }
  return grupos
}

const plano = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export const FILTROS = ['todos', 'mios', 'online', 'persona', 'oficiales', 'ligas']
export function filtrarTorneos(torneos, { filtro = 'todos', ciudad = null, busca = '', mio = () => false, oficial = () => false, organiza = () => '' } = {}) {
  const q = plano(busca).trim()
  return (torneos || []).filter((t) => {
    if (filtro === 'mios' && !mio(t)) return false
    if (filtro === 'online' && t.modalidad === 'presencial') return false
    if (filtro === 'persona' && (t.modalidad !== 'presencial' || (ciudad && ciudadDe(t) !== ciudad))) return false
    if (filtro === 'oficiales' && !oficial(t)) return false
    if (filtro === 'ligas' && t.format !== 'league') return false
    if (q && !plano([t.name, t.lugar, t.direccion, organiza(t)].join(' ')).includes(q)) return false
    return true
  })
}

export function borradoresDe(torneos, userId) {
  if (!userId) return []
  return (torneos || []).filter((t) => t.status === 'draft' && t.admin_id === userId)
}

const PASO_DIAS = { semanal: 7, quincenal: 14 }
export function textoDeRepite(t) {
  if (!t?.repite || !PASO_DIAS[t.repite] || !t.start_at) return ''
  const dia = new Date(t.start_at).toLocaleDateString('es-ES', { weekday: 'long', timeZone: 'Europe/Madrid' })
  return t.repite === 'quincenal' ? `Cada dos ${dia === 'sábado' || dia === 'domingo' ? dia + 's' : dia}` : `Cada ${dia}`
}

export function proximasDeSerie(t, cuantas = 3) {
  const paso = PASO_DIAS[t?.repite]
  if (!paso || !t.start_at) return []
  const fechas = []
  const d = new Date(t.start_at)
  for (let i = 0; i < cuantas; i++) {
    d.setDate(d.getDate() + paso)
    fechas.push(new Date(d))
  }
  return fechas
}
