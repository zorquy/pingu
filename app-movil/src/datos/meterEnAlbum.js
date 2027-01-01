// Una carta, al primer hueco libre del álbum que se elija. Desde el menú de la carta y desde su ficha.
import { supabase } from '../base/supabase'
import { avisar } from '../base/avisar'
import { MAX_CARTAS, bolsilloDe, sitioLibre } from '../../../js/mi-coleccion/album-sitio.js'

export async function meterEnAlbum(x, carta, qc) {
  const { data: f, error } = await supabase.from('user_albums').select('*').eq('id', x.id).maybeSingle()
  if (error || !f) return avisar('No se ha podido guardar', 'error')
  const C = [...(f.cartas || [])]; const n = x.tipo === 'set' ? C.length : sitioLibre(f)
  if (n >= MAX_CARTAS) return avisar('Ese álbum está lleno', 'error')
  while (C.length < n) C.push({})
  C[n] = bolsilloDe(carta)
  const r = await supabase.from('user_albums').update({ cartas: C, updated_at: new Date().toISOString() }).eq('id', x.id)
  if (r.error) return avisar('No se ha podido guardar', 'error')
  qc.setQueryData(['album', x.id], (z) => z && { ...z, cartas: C }); qc.invalidateQueries({ queryKey: ['albumes'] }); avisar(`En ${x.nombre}`)
}
