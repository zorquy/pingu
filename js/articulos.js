export function rutaDeArticulo(kind, slug) {
  const limpio = encodeURIComponent(slug || '')
  return kind === 'news' ? `/noticias/${limpio}` : `/guia/${limpio}`
}

export function slugDeArticuloEnLaUrl(ubicacion = window.location) {
  const enRuta = String(ubicacion.pathname || '').match(/\/(?:noticias|guia)\/([^/?#]+)/)
  if (enRuta) {
    try {
      return decodeURIComponent(enRuta[1])
    } catch {
      return enRuta[1]
    }
  }
  return new URLSearchParams(ubicacion.search || '').get('slug')
}

export function faltaElTipo(error) {
  if (!error) return false
  return error.code === '42703' || /\bkind\b/.test(`${error.message || ''} ${error.details || ''}`)
}

export async function conVueltaAtrasDeTipo(conFiltro, sinFiltro) {
  const resultado = await conFiltro()
  if (!faltaElTipo(resultado.error)) return resultado
  console.warn(
    '[articulos] Falta la columna `kind`: se listan guías y noticias juntas. ' +
      'Ejecuta supabase-migration-noticias.sql en Supabase.'
  )
  return sinFiltro()
}

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio',
  'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

export function fechaMaquina(iso) {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : d.toISOString()
}

export function fechaLarga(iso) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return `${d.getDate()} de ${MESES[d.getMonth()]} de ${d.getFullYear()}`
}

export function cuandoFue(iso, ahora = new Date()) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const minutos = Math.floor((ahora - d) / 60000)
  if (minutos < 1) return 'ahora mismo'
  if (minutos < 60) return `hace ${minutos} ${minutos === 1 ? 'minuto' : 'minutos'}`
  const horas = Math.floor(minutos / 60)
  if (horas < 48) return `hace ${horas} ${horas === 1 ? 'hora' : 'horas'}`
  const mismoAno = d.getFullYear() === ahora.getFullYear()
  return `${d.getDate()} de ${MESES[d.getMonth()]}${mismoAno ? '' : ` de ${d.getFullYear()}`}`
}
