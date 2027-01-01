// Las imágenes que cada uno sube para sus álbumes (1763): el mismo cubo, los mismos nombres y los mismos límites que la web.
import { Image } from 'react-native'
import { File, Paths } from 'expo-file-system'
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator'
import * as Fotos from 'expo-image-picker'
import { randomUUID } from 'expo-crypto'
import { supabase } from '../base/supabase'
import { compartirFichero } from '../piezas/compartir'
import { pdfDeAlbum } from '../piezas/imagenes-pdf'
import { CUBO, MAX_FOTOS, hojaDe, paginasConImagen } from '../../../js/mi-coleccion/encaje.js'

export const urlDe = (r) => supabase.storage.from(CUBO).getPublicUrl(r).data.publicUrl
export const medir = (uri) => new Promise((ok, mal) => Image.getSize(uri, (ancho, alto) => ok({ ancho, alto }), () => mal(new Error('Esa imagen no se puede leer'))))
// Del carrete, encogida a 2.000 de lado: se ve igual en la página y en papel, y sube en un momento.
export async function elegirImagen() {
  const r = await Fotos.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 }); const f = r.canceled ? null : r.assets?.[0]; if (!f) return null
  const c = ImageManipulator.manipulate(f.uri); if (Math.max(f.width || 0, f.height || 0) > 2000) c.resize(f.width > f.height ? { width: 2000 } : { height: 2000 })
  const x = await (await c.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.85 })
  return { uri: x.uri, ancho: x.width, alto: x.height }
}
export async function subirImagen(yo, uri) {
  const r = `${yo}/${randomUUID()}.jpg`
  const { error } = await supabase.storage.from(CUBO).upload(r, await new File(uri).arrayBuffer(), { contentType: 'image/jpeg', cacheControl: '31536000' })
  if (error) throw new Error(/row-level|policy|Unauthorized/i.test(error.message || '') ? `El máximo son ${MAX_FOTOS} imágenes por persona` : 'No se ha podido subir')
  return r
}
export async function misImagenes(yo) {
  const { data, error } = await supabase.storage.from(CUBO).list(yo, { limit: 100, sortBy: { column: 'created_at', order: 'desc' } })
  if (error) throw error
  return (data || []).filter((x) => x?.name && !x.name.startsWith('.')).map((x) => `${yo}/${x.name}`)
}
// De todos tus álbumes y del cubo.
export async function borrarImagen(r) {
  const { error } = await supabase.rpc('album_foto_quitar', { p_ruta: r }); if (error) throw error
  await supabase.storage.from(CUBO).remove([r])
}
// En piezas de 63 × 88 mm, para recortar y meter en los bolsillos.
export async function imprimirImagenes(album, forma) {
  const P = paginasConImagen(album.fondos), I = P.flatMap((p) => hojaDe(album.fondos, p, forma.columnas, forma.filas).img), fotos = new Map()
  const jpeg = async (uri, ancho, calidad) => { const c = ImageManipulator.manipulate(uri); if (ancho) c.resize({ width: ancho }); const r = await (await c.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: calidad }), B = new Uint8Array(await new File(r.uri).arrayBuffer()); let s = ''; for (let k = 0; k < B.length; k += 8192) s += String.fromCharCode.apply(null, B.subarray(k, k + 8192)); return { ancho: r.width, alto: r.height, datos: s } }
  // De una en una: varias fotos grandes a la vez dejan sin memoria a un móvil viejo.
  for (const r of new Set(I.map((x) => x.r))) {
    try {
      const f = new File(Paths.cache, `album-${r.split('/')[1]}`); if (!f.exists) await File.downloadFileAsync(urlDe(r), f)
      const foto = await jpeg(f.uri, null, 0.9); if (I.some((x) => x.r === r && x.e)) foto.mini = await jpeg(f.uri, 24, 0.9)
      fotos.set(r, foto)
    } catch { /* la que no se pueda bajar no sale: las demás, sí */ }
  }
  if (!fotos.size) throw new Error('No se han podido bajar las imágenes. Mira tu conexión')
  await compartirFichero('imagenes-de-album.pdf', pdfDeAlbum(album, forma, fotos), 'application/pdf')
}
