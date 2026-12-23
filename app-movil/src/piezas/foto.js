// Elegir una foto del móvil y subirla donde las guarda la web (el mismo sitio y los mismos nombres).
import * as Fotos from 'expo-image-picker'
import { File } from 'expo-file-system'
import { supabase } from '../base/supabase'

export async function elegirFoto(aspect) {
  const r = await Fotos.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect, quality: 0.85 })
  return r.canceled ? null : r.assets[0]
}
export async function subirFoto(yo, foto, tipo) {
  const mime = foto.mimeType || 'image/jpeg', ext = { 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' }[mime] || 'jpg', ruta = `${yo}/${tipo}-${Date.now()}.${ext}`
  const datos = await new File(foto.uri).arrayBuffer()
  if (datos.byteLength > 8 * 1024 * 1024) throw new Error('La foto pesa demasiado')
  const { error } = await supabase.storage.from('avatars').upload(ruta, datos, { contentType: mime, upsert: true })
  if (error) throw new Error('No se ha podido subir la foto')
  return supabase.storage.from('avatars').getPublicUrl(ruta).data.publicUrl
}
