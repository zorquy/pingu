// Las fotos de los mensajes: van a un cajón privado y se ven con una dirección que caduca. El mismo sitio y la
// misma forma que en la web (js/mensajes-adjuntos.js); aquí las encoge el móvil.
import * as Fotos from 'expo-image-picker'
import { File } from 'expo-file-system'
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '../base/supabase'
import { MAX_FOTOS, adjuntosDe, cartasDe, medidaReducida } from '../../../js/mensajes-puro.js'
import { cartasPorClaves } from '../../../js/mi-coleccion/datos.js'
import { productosPorIds } from '../../../js/productos-valor.js'

const CUBO = 'mensajes-adjuntos'
export async function elegirFotos(deCamara) {
  if (deCamara) { const p = await Fotos.requestCameraPermissionsAsync(); if (!p.granted) return null }
  const r = deCamara ? await Fotos.launchCameraAsync({ mediaTypes: ['images'], quality: 1 }) : await Fotos.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: MAX_FOTOS, quality: 1 })
  return r.canceled ? null : r.assets.slice(0, MAX_FOTOS)
}
export async function subirFotos(conversacion, L) {
  const hechas = []
  try {
    for (const f of L) {
      const m = medidaReducida(f.width || 1600, f.height || 1600); const w = Math.round(m.ancho ?? m.w ?? 1600), h = Math.round(m.alto ?? m.h ?? 1600)
      const c = ImageManipulator.manipulate(f.uri); c.resize({ width: w, height: h }); const r = await (await c.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.82 })
      const ruta = `${conversacion}/${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}.jpg`
      const { error } = await supabase.storage.from(CUBO).upload(ruta, await new File(r.uri).arrayBuffer(), { contentType: 'image/jpeg', upsert: false }); if (error) throw error
      hechas.push({ ruta, w, h })
    }
    return hechas
  } catch (e) { if (hechas.length) borrarFotos(hechas); throw e }
}
export const borrarFotos = (L) => supabase.storage.from(CUBO).remove(L.map((x) => x.ruta)).then(() => {}, () => {})

// Lo que llevan los mensajes de un hilo: la dirección de cada foto y la carta o la caja de cada tarjeta.
export function usarAdjuntos(mensajes) {
  const rutas = [...new Set((mensajes || []).flatMap(adjuntosDe).map((x) => x.ruta))], C = (mensajes || []).flatMap(cartasDe)
  const fotos = useQuery({ queryKey: ['adjuntos', rutas.join()], enabled: rutas.length > 0, placeholderData: (x) => x, staleTime: 50 * 60_000, gcTime: 55 * 60_000, meta: { guardar: false }, queryFn: async () => { const { data } = await supabase.storage.from(CUBO).createSignedUrls(rutas, 3600); return new Map((data || []).filter((x) => x.signedUrl).map((x) => [x.path, x.signedUrl])) } }).data
  const cartas = useQuery({ queryKey: ['cartas-de-hilo', C.map((x) => x.card_id || x.product_id).join()], enabled: C.length > 0, placeholderData: (x) => x, queryFn: async () => { const [c, p] = await Promise.all([cartasPorClaves(C.filter((x) => x.card_id)), productosPorIds(C.map((x) => Number(x.product_id)).filter(Boolean))]); return { c, p } } }).data
  return { fotos: fotos || new Map(), cartas: cartas || { c: new Map(), p: new Map() } }
}
