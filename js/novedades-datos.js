
export const TIPOS = {
  nuevo: { rotulo: 'Nuevo', filtro: 'Nuevo' },
  mejora: { rotulo: 'Mejora', filtro: 'Mejoras' },
  arreglo: { rotulo: 'Arreglo', filtro: 'Arreglos' },
}

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

function partes(fecha) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(fecha || ''))
  return m ? { y: Number(m[1]), mes: Number(m[2]), d: Number(m[3]) } : null
}

// El lunes de la semana de una fecha, también como «AAAA-MM-DD».
export function lunesDe(fecha) {
  const p = partes(fecha)
  if (!p) return null
  const dia = new Date(Date.UTC(p.y, p.mes - 1, p.d))
  const desde = (dia.getUTCDay() + 6) % 7
  dia.setUTCDate(dia.getUTCDate() - desde)
  return dia.toISOString().slice(0, 10)
}

export function rotuloDeSemana(lunes) {
  const p = partes(lunes)
  return p ? `Semana del ${p.d} de ${MESES[p.mes - 1]}` : ''
}

export function nombreDeMes(mes) {
  const m = /^(\d{4})-(\d{2})/.exec(String(mes || ''))
  return m ? MESES[Number(m[2]) - 1] : ''
}

// Hoy en España, «AAAA-MM-DD».
const hoyEnEspana = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())

export function entradasValidas(entradas, { hoy = hoyEnEspana() } = {}) {
  return (Array.isArray(entradas) ? entradas : []).filter((e) => e && TIPOS[e.tipo] && partes(e.fecha) && String(e.fecha).slice(0, 10) <= hoy && typeof e.texto === 'string' && e.texto.trim())
}

export function porSemanas(entradas, filtro = null) {
  const lista = entradasValidas(entradas).filter((e) => !filtro || e.tipo === filtro)
  const semanas = new Map()
  lista.forEach((e, i) => {
    const lunes = lunesDe(e.fecha)
    if (!semanas.has(lunes)) semanas.set(lunes, [])
    semanas.get(lunes).push({ ...e, orden: i })
  })
  return [...semanas.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([lunes, es]) => ({ lunes, rotulo: rotuloDeSemana(lunes), entradas: es.sort((a, b) => b.fecha.localeCompare(a.fecha) || a.orden - b.orden) }))
}

// Las destacadas: las del mes más reciente que tenga, como mucho tres.
export function destacadasDelMes(destacadas) {
  const validas = (Array.isArray(destacadas) ? destacadas : []).filter((d) => d && /^\d{4}-\d{2}$/.test(String(d.mes)) && d.titulo)
  if (!validas.length) return { mes: null, lista: [] }
  const mes = validas.map((d) => d.mes).sort().at(-1)
  return { mes, lista: validas.filter((d) => d.mes === mes).slice(0, 3) }
}

export function semanasNuevas(semanas, visto) {
  if (!visto) return new Set()
  return new Set(semanas.filter((s) => s.entradas.some((e) => e.fecha > visto)).map((s) => s.lunes))
}

export function ultimaFecha(entradas) {
  return entradasValidas(entradas).map((e) => e.fecha).sort().at(-1) || null
}

export function hayNovedades(entradas, visto) {
  const ultima = ultimaFecha(entradas)
  return Boolean(ultima && (!visto || ultima > visto))
}

export const CLAVE_VISTO = 'pokedoc-novedades-visto'

export function cuentasDelMes(entradas = [], hoy = new Date().toISOString().slice(0, 10)) {
  const mes = hoy.slice(0, 7)
  const delMes = entradas.filter((e) => String(e.fecha || '').slice(0, 7) === mes)
  return { total: delMes.length, nuevo: delMes.filter((e) => e.tipo === 'nuevo').length, arreglo: delMes.filter((e) => e.tipo === 'arreglo').length }
}
