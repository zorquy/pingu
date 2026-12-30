// ── Las fotos de la mesa (tanda 1748; venían de la 961 y la 1300) ──
//
// Las que se sueltan se ven al momento desde el navegador y se suben al
// GUARDAR: así «Deshacer» deshace también una foto, y lo que no se guarda no
// deja ficheros sueltos en el cubo.
import { supabase } from '../../js/supabase.js'
import { validateImageFile } from '../../js/app.js'
import { comprimirImagen, extensionDe } from '../../js/imagen-comprimir.js'
import { urlDePatron } from './fotos-lote-puro.js'

const ficheros = new Map() // dirección del navegador → fichero
export function fotoLocal(f) {
  const url = URL.createObjectURL(f)
  ficheros.set(url, f)
  return url
}
export const esLocal = (url) => /^blob:/.test(String(url || ''))

async function subir(userId, url) {
  const f = ficheros.get(url)
  validateImageFile(f, 15)
  const { blob, tipo } = await comprimirImagen(f)
  const ruta = `${userId}/cartas/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extensionDe(tipo)}`
  const { error } = await supabase.storage.from('guide-images').upload(ruta, blob, { contentType: tipo, upsert: false })
  if (error) throw error
  return supabase.storage.from('guide-images').getPublicUrl(ruta).data.publicUrl
}

// Sube las que falten, de tres en tres, y devuelve dirección local → la buena.
// Las que ya subieron en un intento anterior no se repiten.
const subidas = new Map()
export async function subirFotos(urls, alAvanzar = () => {}) {
  const { data: { session } = {} } = await supabase.auth.getSession()
  if (!session) throw new Error('Hay que entrar para subir fotos.')
  const faltan = [...new Set(urls)].filter((u) => !subidas.has(u))
  let hechas = 0
  for (let i = 0; i < faltan.length; i += 3) {
    await Promise.all(faltan.slice(i, i + 3).map(async (u) => { subidas.set(u, await subir(session.user.id, u)); alAvanzar(++hechas, faltan.length) }))
  }
  return subidas
}

// Con `<img>`, que es lo que hará la web: un 404, una red cerrada o un servidor
// que no contesta (la 888) son «no».
const carga = (url) => new Promise((ok) => {
  const i = new Image()
  const t = setTimeout(() => { i.src = ''; ok(false) }, 8000)
  i.onload = () => { clearTimeout(t); ok(i.naturalWidth > 0) }
  i.onerror = () => { clearTimeout(t); ok(false) }
  i.src = url
})
// Una dirección con el número dentro ({n}): solo se quedan las que cargan.
export async function probarPatron(patron, cartas, setId, alAvanzar = () => {}) {
  const buenas = new Map()
  for (let i = 0; i < cartas.length; i += 4) {
    await Promise.all(cartas.slice(i, i + 4).map(async (c) => {
      const url = urlDePatron(patron, { id: c.id, local_id: c.n }, setId)
      if (url && (await carga(url))) buenas.set(c.k, url)
    }))
    alAvanzar(Math.min(i + 4, cartas.length), cartas.length)
  }
  return buenas
}

// El texto de una captura de la lista (1300). El plan gratuito del lector no
// admite más de ~1 MB: se reduce antes.
export async function leerCaptura(fichero, idioma) {
  const { data: { session } = {} } = await supabase.auth.getSession()
  const res = await fetch('/.netlify/functions/leer-lista', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${session?.access_token || ''}` },
    body: JSON.stringify({ imagen: await aDataUrl(fichero), idioma }),
  })
  const r = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(r.error || `El lector contestó ${res.status}`)
  const texto = String(r.texto || '').trim()
  if (!texto) throw new Error('No he leído nada en la captura.')
  return texto
}

function aDataUrl(fichero) {
  return new Promise((ok, mal) => {
    const img = new Image()
    const url = URL.createObjectURL(fichero)
    img.onload = () => {
      URL.revokeObjectURL(url)
      let escala = Math.min(1, 2000 / Math.max(img.width, img.height))
      const lienzo = document.createElement('canvas')
      const pintar = () => {
        lienzo.width = Math.round(img.width * escala)
        lienzo.height = Math.round(img.height * escala)
        const ctx = lienzo.getContext('2d')
        ctx.fillStyle = '#fff'
        ctx.fillRect(0, 0, lienzo.width, lienzo.height)
        ctx.drawImage(img, 0, 0, lienzo.width, lienzo.height)
        return lienzo.toDataURL('image/jpeg', 0.85)
      }
      let d = pintar()
      while (d.length > 1.3 * 1024 * 1024 && escala > 0.3) { escala *= 0.8; d = pintar() }
      ok(d)
    }
    img.onerror = () => { URL.revokeObjectURL(url); mal(new Error('No he podido abrir la imagen.')) }
    img.src = url
  })
}
