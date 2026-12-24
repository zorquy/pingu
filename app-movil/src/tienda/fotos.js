// Las fotos de una tienda, en su cubo público y con los nombres de la web (js/tienda-fotos.js).
import { File } from 'expo-file-system'
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator'
import { supabase } from '../base/supabase'

const CUBO = 'tienda-fotos'
export const urlDeFotoDeTienda = (ruta) => (ruta ? supabase.storage.from(CUBO).getPublicUrl(ruta).data.publicUrl : null)
async function subir(ruta, foto) {
  // Una foto del móvil pesa entre 3 y 8 MB: a 1.400 de lado se ve igual y sube en un momento.
  const c = ImageManipulator.manipulate(foto.uri); if (Math.max(foto.width || 0, foto.height || 0) > 1400) c.resize(foto.width > foto.height ? { width: 1400 } : { height: 1400 })
  const r = await (await c.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.8 })
  const { error } = await supabase.storage.from(CUBO).upload(ruta, await new File(r.uri).arrayBuffer(), { contentType: 'image/jpeg' })
  if (error) throw error
  return ruta
}
export const subirFotoDeTienda = (yo, stock, lado, foto) => subir(`${yo}/${stock}-${lado}-${Date.now()}.jpg`, foto)
export const subirFotoDeLote = (yo, foto) => subir(`${yo}/lotes/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`, foto)
