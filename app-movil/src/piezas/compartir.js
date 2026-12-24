// Sacar cosas de la app: una foto de una pieza de la pantalla o un fichero, por la hoja del móvil.
import { Share } from 'react-native'
import * as Compartir from 'expo-sharing'
import { File, Paths } from 'expo-file-system'
import { captureRef } from 'react-native-view-shot'

export async function compartirVista(ref, nombre = 'pokedoc') {
  const uri = await captureRef(ref, { format: 'png', quality: 1, result: 'tmpfile', fileName: nombre })
  await Compartir.shareAsync(uri.startsWith('file') ? uri : `file://${uri}`, { mimeType: 'image/png', dialogTitle: 'Compartir' })
  return uri
}
export async function compartirFichero(nombre, contenido, mimeType) {
  const f = new File(Paths.cache, nombre)
  if (f.exists) f.delete()
  f.create()
  f.write(contenido)
  await Compartir.shareAsync(f.uri, { mimeType, dialogTitle: nombre })
}
export async function elegirFichero(tipos) {
  const r = await File.pickFileAsync({ mimeTypes: tipos })
  const f = r?.result ?? r
  if (!f || r?.canceled) return null
  return { nombre: f.name, texto: await f.text() }
}
export const compartirTexto = (message) => Share.share({ message }).catch(() => {})
