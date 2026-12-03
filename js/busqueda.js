import { plegarTexto } from './texto.js'

export function faltaLaColumna(error) {
  if (!error) return false
  return error.code === '42703' || /search_norm/.test(`${error.message || ''} ${error.details || ''}`)
}

export async function conVueltaAtras(consultaPlegada, consultaAntigua) {
  const resultado = await consultaPlegada()
  if (!faltaLaColumna(resultado.error)) return resultado
  console.warn(
    '[busqueda] Falta la columna search_norm: se busca sin plegar acentos. ' +
      'Ejecuta supabase-migration-busqueda-acentos.sql en Supabase.'
  )
  return consultaAntigua()
}

export function terminoParaFiltro(consulta) {
  return plegarTexto(consulta).replace(/[,()%]/g, ' ').trim()
}
