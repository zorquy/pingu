// Lo que más se busca (1738): las cartas que más gente tiene en Quiero, contadas en la base. Sin su
// migración, o sin red, devuelve una lista vacía y ese trozo del buscador no sale.
import { supabase } from './supabase.js'

export async function masBuscadas(columnas, limite = 12) {
  const { data, error } = await supabase.rpc('cartas_mas_buscadas', { p_limite: limite })
  if (error || !data?.length) return []
  const { data: cartas } = await supabase.from('tcg_cards').select(columnas).in('id', data.map((x) => x.card_id))
  return juntarBuscadas(data, cartas || [])
}
// Puro: en su orden y una vez cada una. Un id puede estar en los dos catálogos, y Quiero no dice cuál.
export function juntarBuscadas(filas, cartas) {
  return filas.map((x) => {
    const c = cartas.filter((y) => y.id === x.card_id).sort((a, b) => (b.market === 'WEST') - (a.market === 'WEST'))[0]
    return c ? { ...c, personas: Number(x.personas) } : null
  }).filter(Boolean)
}
// Los cuadros de energía: escriben «tipo fuego», que el buscador entiende como «todas las de fuego».
export const ENERGIAS_PARA_TOCAR = [
  { nombre: 'Fuego', buscar: 'tipo fuego', color: '#e8552d', dex: 4 }, { nombre: 'Agua', buscar: 'tipo agua', color: '#2f7fd0', dex: 7 }, { nombre: 'Planta', buscar: 'tipo planta', color: '#35913f', dex: 1 },
  { nombre: 'Rayo', buscar: 'tipo rayo', color: '#b98d05', dex: 25 }, { nombre: 'Psíquico', buscar: 'tipo psíquico', color: '#8a4fd0', dex: 150 }, { nombre: 'Lucha', buscar: 'tipo lucha', color: '#b0602c', dex: 68 },
]
