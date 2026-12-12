// Capturas REALES para el carrusel de Creadores (móvil 390×844, oscuro): un
// perfil de creadora con su check y sus redes, Comunidad → Creadores, su parte
// Comunidad con sus posts y una noticia firmada como creadora.
import { chromium, contexto, BASE } from '/tmp/wt-pruebas/pruebas/fixtures-app.mjs'
const S = '/tmp/claude-0/-home-user/b9afdd5d-e7a3-5d00-bfc6-d85d45049058/scratchpad/carrusel-creadores/arte'
const extra = () => {
  const hace = (d) => new Date(Date.now() - d * 864e5).toISOString()
  Object.assign(window.__FAKE_PERFIL__ || (window.__FAKE_PERFIL__ = {}), { username: 'lucia_tcg', display_name: 'Lucía', is_creator: true, creador_temas: ['precios', 'aperturas'], red_instagram: 'lucia_tcg', red_youtube: 'LuciaTCG', red_tiktok: 'lucia.tcg', bio: 'Abro sobres y cuento qué vale la pena. Vídeos cada semana.', avatar_url: '/carrusel-arte/sv-sv03.5-205.webp', banner_url: '/carrusel-arte/swsh-swsh7-215.webp' })
  for (const p of window.__FAKE_PERFILES__ || []) if (p.username === 'Misty') Object.assign(p, { username: 'dani_compite', display_name: 'Dani', is_creator: true, creador_temas: ['competitivo'], red_youtube: 'DaniCompite', red_instagram: 'dani_compite', bio: 'Mazos que ganan torneos, explicados.', avatar_url: '/carrusel-arte/sv-sv08-238.webp', banner_url: '/carrusel-arte/sv-sv03.5-199.webp' })
  window.__FAKE_FILAS__ = { ...(window.__FAKE_FILAS__ || {}), creador_posts: [
    { id: 'cp1', user_id: 'user-1', enlace: 'https://www.instagram.com/p/C1abc/', titulo: 'Las 10 cartas que más han subido en 2026', portada: '/carrusel-arte/sv-sv03.5-199.webp', publicado_el: hace(1).slice(0, 10), created_at: hace(1) },
    { id: 'cp2', user_id: 'user-1', enlace: 'https://www.youtube.com/watch?v=abc', titulo: 'Abro una caja entera de Chispas Fulgurantes', portada: '/carrusel-arte/sv-sv08-238.webp', publicado_el: hace(4).slice(0, 10), created_at: hace(4) },
    { id: 'cp3', user_id: 'user-1', enlace: 'https://www.tiktok.com/@lucia.tcg/video/1', titulo: '¿Merece la pena el Umbreon VMAX?', portada: '/carrusel-arte/swsh-swsh7-215.webp', publicado_el: hace(8).slice(0, 10), created_at: hace(8) },
    { id: 'cp4', user_id: 'user-2', enlace: 'https://www.youtube.com/watch?v=def', titulo: 'El mazo que ganó el regional', portada: '/carrusel-arte/sv-sv02-269.webp', publicado_el: hace(2).slice(0, 10), created_at: hace(2) },
  ] }
  window.__FAKE_NOTICIAS__ = [{ id: 'n-1', slug: 'mas-caidas-2026', title: 'Las cartas que más han caído en 2026', description: 'El repaso del año, carta a carta.', kind: 'news', firma: 'creador', author_id: 'user-1', review_status: 'approved', published_at: hace(1), created_at: hace(1), category_id: null, cover_image: '/carrusel-arte/sv-sv04.5-232.webp', image_ratio: 1.78, reference_blocks: [{ type: 'heading', text: 'Las diez que más han bajado' }, { type: 'paragraph', text: 'Diez cartas que valían mucho en enero y hoy se encuentran por la mitad. Te cuento por qué y si es buen momento para comprar.' }, { type: 'paragraph', text: 'Lo explico también en vídeo, en mi canal.' }] }]
  try { localStorage.setItem('pokedoc-theme', 'dark') } catch {}
}
const b = await chromium.launch()
async function foto(ruta, nombre, antes = null) {
  const ctx = await contexto(b, true, 'user-1', extra)
  await ctx.route(/\/carrusel-arte\//, (r) => r.continue())
  const p = await ctx.newPage()
  p.on('pageerror', (e) => console.log('ERROR', String(e).slice(0, 160)))
  await p.goto(`${BASE}${ruta}`, { waitUntil: 'domcontentloaded' })
  await p.waitForTimeout(4200)
  if (antes) await antes(p)
  await p.waitForTimeout(800)
  await p.screenshot({ path: `${S}/pantalla-${nombre}.png` })
  console.log(nombre)
  await ctx.close()
}
await foto('/perfil.html?ver=comunidad', 'perfil', async (p) => {
  // Como la ve otra persona: sin el cuadro para colgar un post, ni los botones de borrar.
  await p.addStyleTag({ content: '#cpkNuevo, .cpk-borrar, .profile-hero-edit-btn#btnEditBanner, #btnEditAvatar { display: none !important }' })
})
await foto('/creadores', 'creadores')
await foto('/guia?slug=mas-caidas-2026', 'noticia')
await b.close()
