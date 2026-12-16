// La portada de un post enlazado (tanda 1584, PINGU: «si dejas algo sin portada,
// que coja la preview»). Lo puro, que comparten la web y la función
// `netlify/functions/portada-post.mjs`: qué red es, la miniatura de YouTube (que
// no necesita pedir nada) y leer la `og:image` de la página de un post.

// El ID de un vídeo de YouTube: watch?v=, youtu.be/, shorts/, live/ y embed/.
export function idDeYoutube(url) {
  let u
  try { u = new URL(url) } catch { return null }
  const host = u.hostname.replace(/^(www|m)\./, '')
  let id = null
  if (host === 'youtu.be') id = u.pathname.slice(1).split('/')[0]
  else if (host === 'youtube.com') id = u.searchParams.get('v') || (u.pathname.match(/^\/(shorts|live|embed)\/([^/?]+)/) || [])[2] || null
  return id && /^[A-Za-z0-9_-]{6,20}$/.test(id) ? id : null
}

// La de YouTube sale de su ID, sin pedir nada: se pinta tal cual (hqdefault
// existe siempre; la grande, no en todos los vídeos).
export const miniaturaDeYoutube = (url) => {
  const id = idDeYoutube(url)
  return id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : null
}

// Lo que se pinta de un post: su portada o, si no tiene y es de YouTube, la miniatura.
export const portadaDePost = (enlace, portada) => portada || miniaturaDeYoutube(enlace) || null

export function redDePost(url) {
  let h
  try { h = new URL(url).hostname.replace(/^(www|m)\./, '') } catch { return null }
  if (h === 'instagram.com') return 'instagram'
  if (h === 'tiktok.com') return 'tiktok'
  if (h === 'youtube.com' || h === 'youtu.be') return 'youtube'
  if (h === 'x.com' || h === 'twitter.com') return 'x'
  return null
}

// La imagen que la red da para la vista previa: og:image, o twitter:image. Con
// las comillas en cualquier orden de atributos y las &amp; deshechas.
export function imagenDePagina(html) {
  const metas = String(html || '').match(/<meta\b[^>]*>/gi) || []
  for (const clave of ['og:image:secure_url', 'og:image', 'twitter:image', 'twitter:image:src']) {
    for (const m of metas) {
      const prop = (m.match(/\b(?:property|name)\s*=\s*["']([^"']+)["']/i) || [])[1]
      if ((prop || '').toLowerCase() !== clave) continue
      const contenido = (m.match(/\bcontent\s*=\s*["']([^"']+)["']/i) || [])[1]
      if (contenido && /^https:\/\//i.test(contenido)) return contenido.replace(/&amp;/g, '&')
    }
  }
  return null
}

// De dónde se deja bajar la imagen: los servidores de fotos de cada red, y
// ninguno más (que la función no sirva de puente para cualquier cosa).
const HOSTS_DE_IMAGEN = [/\.cdninstagram\.com$/, /\.fbcdn\.net$/, /\.tiktokcdn(-[a-z]+)?\.com$/, /\.tiktokcdn\.com$/, /^i\.ytimg\.com$/, /^pbs\.twimg\.com$/, /\.ibyteimg\.com$/]
export function imagenPermitida(url) {
  let u
  try { u = new URL(url) } catch { return false }
  return u.protocol === 'https:' && HOSTS_DE_IMAGEN.some((r) => r.test(u.hostname))
}
