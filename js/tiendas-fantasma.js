import { supabase } from './supabase.js'
import { sinFantasmas } from './tiendas-puro.js'

let pedidas = null
export function tiendasDePruebas() {
  if (!pedidas) {
    pedidas = Promise.resolve(supabase.from('tiendas').select('user_id').eq('de_pruebas', true))
      .then(({ data, error }) => new Set(error || !Array.isArray(data) ? [] : data.map((f) => f.user_id)))
      .catch(() => new Set())
  }
  return pedidas
}

export async function quitarFantasmas(perfiles, yo = null) {
  return sinFantasmas(perfiles, await tiendasDePruebas(), yo)
}
