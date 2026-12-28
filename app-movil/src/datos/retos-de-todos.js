// Lo que hay debajo de los seis retos (1718): la clasificación, cuánta gente ha jugado hoy y tus números. Son las mismas
// funciones de la base que usa la web, y su clave empieza por «retos»: al acabar uno se vuelven a pedir solas.
import { useQuery } from '@tanstack/react-query'
import { cliente, lanzar } from '../base/datos'
import { supabase } from '../base/supabase'
import { usarYo } from '../base/sesion'
import { diaDeHoy } from './reto-del-dia'

const rpc = async (f, a) => lanzar(await supabase.rpc(f, a))
export const usarClasificacion = (periodo) => { const yo = usarYo(); return useQuery({ queryKey: ['retos', 'clasificacion', yo, periodo], queryFn: () => rpc('portada_clasificacion', { p_periodo: periodo }) }) }
export const usarGenteDeHoy = () => { const yo = usarYo(), dia = diaDeHoy(); return useQuery({ queryKey: ['retos', 'gente', yo, dia], queryFn: () => rpc('retos_comunidad', { p_dia: dia }) }) }
export const usarMisRetos = () => { const yo = usarYo(); return useQuery({ queryKey: ['retos', 'mios', yo, diaDeHoy()], enabled: Boolean(yo), queryFn: () => rpc('retos_mis_numeros', { p_dias: 30 }) }) }
export const usarHoyDeUnReto = (juego, dia, si) => useQuery({ queryKey: ['retos', 'hoy-de', juego, dia], enabled: si, queryFn: () => rpc('retos_estadisticas', { p_juego: juego, p_dia: dia }) })
export async function salirConMiNombre(yo, si) {
  lanzar(await supabase.from('user_profiles').update({ retos_oculto: !si }).eq('id', yo).select('id'))
  await cliente.invalidateQueries({ queryKey: ['retos'] })
}
