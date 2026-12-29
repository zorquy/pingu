// QUÉ ENLACES DE POKEDOC.ES ABRE LA APP DEL IPHONE (tanda 1741): lo que Apple lee en
// /.well-known/apple-app-site-association. Es la pareja de .well-known/assetlinks.json,
// y las rutas son las mismas que `intentFilters` de app-movil/app.json (lo compara la
// prueba 1741). Es una función y no un fichero porque el equipo de la cuenta ya vive en
// Netlify (APNS_TEAM_ID) y aquí no se copia.
export const RUTAS = ['/carta/*', '/guia/*', '/noticias/*', '/tema/*', '/foro/*', '/usuario/*', '/tiendas/*', '/torneo/*', '/eventos/*', '/curso/*', '/rep/*']

export const asociacion = (equipo) => ({ applinks: { details: [{ appIDs: [`${equipo}.es.pokedoc.app`], components: RUTAS.map((r) => ({ '/': r })) }] } })

export default async function handler(req, ctx, env = process.env) {
  const equipo = (env.APNS_TEAM_ID || '').trim()
  // Sin el equipo, un error y no un fichero a medias: Apple lo guarda.
  if (!/^[A-Z0-9]{10}$/.test(equipo)) return new Response('Falta APNS_TEAM_ID', { status: 503, headers: { 'cache-control': 'no-store' } })
  return new Response(JSON.stringify(asociacion(equipo)), { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=3600' } })
}
