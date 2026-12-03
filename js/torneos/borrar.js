import { supabase } from '../supabase.js'

export async function borrarTorneo(torneoId, inscritosDentro = 0) {
  const diferido = inscritosDentro > 0
  const { error } = diferido
    ? await supabase
        .from('tournaments')
        .update({
          status: 'cancelled',
          delete_after_notice_at: new Date().toISOString(),
          cancel_notified_at: null,
        })
        .eq('id', torneoId)
    : await supabase.from('tournaments').delete().eq('id', torneoId)
  return { error, diferido }
}

export function anunciarBorrado(nombre, inscritosDentro = 0) {
  sessionStorage.setItem('torneo-borrado', nombre)
  sessionStorage.setItem('torneo-borrado-inscritos', String(inscritosDentro))
}

export function textoConfirmarBorrado(inscritosDentro = 0) {
  return inscritosDentro
    ? `¿Seguro? Se avisa a ${inscritosDentro} inscrito${inscritosDentro === 1 ? '' : 's'} y se borra`
    : '¿Seguro? No hay vuelta atrás'
}
