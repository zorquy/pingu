import { supabase } from '../base/supabase'

// Las visitas al escaparate, para el Panel de la tienda: una por móvil y día, como en la web. Desde la app no se
// contaba ninguna (1731). `qr`: quien llega por el código de su mostrador.
export function contarVisita(id, qr) {
  const clave = `pd-visto-tienda-${id}`, hoy = new Date().toLocaleDateString('sv')
  if (globalThis.localStorage?.getItem(clave) === hoy) return
  globalThis.localStorage?.setItem(clave, hoy)
  supabase.rpc('tienda_contar_visita', { p_tienda: id, p_qr: Boolean(qr) }).then(() => {}, () => {})
}
