// La portada de un post de Instagram, TikTok, YouTube o X (tanda 1584): la web
// la pide al colgar un post sin portada, y la sube a su almacén como si la
// hubiera elegido el creador (los enlaces de Instagram y TikTok caducan; la
// copia, no). Devuelve LA IMAGEN, no su dirección.
//
// Patrón inyectable: `pedir` se cambia en las pruebas.
import { redDePost, idDeYoutube, imagenDePagina, imagenPermitida, embedDeInstagram, imagenDeEmbed } from '../../js/portada-post.js'
import { ENLACE_DE_POST } from '../../js/perfil-redes.js'

// Las redes dan su vista previa a los «robots» que leen enlaces (el de Facebook,
// que es quien hace las de WhatsApp), no a un navegador sin sesión.
const ROBOT = 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)'
// La página de insertar es para navegadores: se pide como uno.
const NAVEGADOR = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36'
const MAX = 5 * 1024 * 1024

export async function dondeEstaLaPortada(enlace, pedir) {
  const red = redDePost(enlace)
  if (red === 'youtube') {
    const id = idDeYoutube(enlace)
    return id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : null
  }
  if (red === 'tiktok') {
    const r = await pedir(`https://www.tiktok.com/oembed?url=${encodeURIComponent(enlace)}`)
    if (!r.ok) return null
    return (await r.json().catch(() => null))?.thumbnail_url || null
  }
  if (red === 'instagram' || red === 'x') {
    const r = await pedir(enlace, { headers: { 'user-agent': ROBOT, 'accept-language': 'es-ES,es;q=0.9' } }).catch(() => null)
    const deLaPagina = r?.ok ? imagenDePagina(await r.text().catch(() => '')) : null
    if (deLaPagina && imagenPermitida(deLaPagina)) return deLaPagina
    // Instagram, sin vista previa para el servidor (1597): la página de insertar.
    const embed = red === 'instagram' ? embedDeInstagram(enlace) : null
    if (!embed) return deLaPagina
    const e = await pedir(embed, { headers: { 'user-agent': NAVEGADOR, 'accept-language': 'es-ES,es;q=0.9' } }).catch(() => null)
    return e?.ok ? imagenDeEmbed(await e.text().catch(() => '')) : null
  }
  return null
}

export async function portadaDePost(enlace, { pedir = fetch } = {}) {
  if (!ENLACE_DE_POST.test(String(enlace || ''))) return { error: 'Ese enlace no es de un post de Instagram, TikTok, YouTube o X.', estado: 400 }
  const donde = await dondeEstaLaPortada(enlace, pedir).catch(() => null)
  if (!donde || !imagenPermitida(donde)) return { error: 'Esa red no da portada para este post.', estado: 404 }
  const r = await pedir(donde, { headers: { 'user-agent': ROBOT } }).catch(() => null)
  const tipo = r?.headers?.get('content-type') || ''
  if (!r?.ok || !/^image\//.test(tipo)) return { error: 'No se ha podido bajar la portada.', estado: 502 }
  const bytes = new Uint8Array(await r.arrayBuffer())
  if (!bytes.length || bytes.length > MAX) return { error: 'La portada es demasiado grande.', estado: 502 }
  return { bytes, tipo }
}

export default async (req) => {
  const enlace = new URL(req.url).searchParams.get('url') || ''
  const r = await portadaDePost(enlace)
  if (r.error) return Response.json({ error: r.error }, { status: r.estado, headers: { 'cache-control': 'no-store' } })
  return new Response(r.bytes, { headers: { 'content-type': r.tipo, 'cache-control': 'public, max-age=86400', 'netlify-cdn-cache-control': 'public, durable, max-age=86400' } })
}
