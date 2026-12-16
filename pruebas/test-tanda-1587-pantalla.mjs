// Tanda 1587 — «Únete como creador» (/creadores/unete). PINGU: «lo de los
// creadores de contenido creo que es otra cosa… otro tipo de formulario… y en
// esa misma página explicar qué significa ser un creador de PokeDoc». Mira:
//   · lo puro: la solicitud a texto y de vuelta, y lo que cambia «Darle el check»;
//   · sin cuenta: la página entera (qué es, damos/pedimos, el kit) y «Entrar»;
//   · con cuenta: el formulario con lo suyo ya puesto, sus errores y el envío;
//   · un creador ve «Ya eres creador»; quien ya mandó una, «Ya tienes una»;
//   · Colabora ya no tiene «Creador» y su enlace viejo lleva aquí;
//   · Creadores enlaza aquí; /admin enseña las redes y da el check;
//   · el kit se descarga (cada fichero existe) y nada se sale de la pantalla.
import { existsSync } from 'node:fs'
import { chromium, contexto } from '../herramientas/propuesta-compacta/comun.mjs'

const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
const BASE = process.env.PD_BASE || 'http://localhost:8892'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`) }

console.log('── 1. Lo puro ──')
{
  const s = await import(`${RAIZ}/js/creador-solicitud.js`)
  const texto = s.textoDeSolicitud({ redes: { red_instagram: 'holo.bros', red_youtube: 'HoloBros' }, temas: ['precios', 'coleccion', 'inventado'], post: 'https://www.instagram.com/p/abc/' })
  check('a texto: redes, temas y post, cada cosa en su línea', texto === 'Redes: instagram @holo.bros · youtube @HoloBros\nTemas: precios, coleccion\nPost: https://www.instagram.com/p/abc/', texto)
  const vuelta = s.solicitudDeTexto(texto)
  check('y de vuelta, igual', JSON.stringify(vuelta) === JSON.stringify({ redes: { red_instagram: 'holo.bros', red_youtube: 'HoloBros' }, temas: ['precios', 'coleccion'], post: 'https://www.instagram.com/p/abc/' }), JSON.stringify(vuelta))
  const vieja = s.solicitudDeTexto('Redes: instagram.com/pingu, mi canal de YouTube · Ha hecho un blog')
  check('una solicitud de antes (texto a mano) no rompe: sin redes entendidas', Object.keys(vieja.redes).length === 0 && !vieja.temas.length, JSON.stringify(vieja))
  const cambios = s.cambiosParaElCheck({ red_instagram: 'yaestaba', creador_temas: [] }, vuelta)
  check('«Darle el check»: la marca, y solo lo que el perfil tenga vacío', cambios.is_creator === true && !('red_instagram' in cambios) && cambios.red_youtube === 'HoloBros' && cambios.creador_temas.join() === 'precios,coleccion', JSON.stringify(cambios))
  check('  …y unos temas que ya tenía no se pisan', !('creador_temas' in s.cambiosParaElCheck({ creador_temas: ['japones'] }, vuelta)))
}

console.log('── 2. El kit: cada descarga existe ──')
{
  const { readFileSync } = await import('node:fs')
  const html = readFileSync(`${RAIZ}/creadores-unete.html`, 'utf8')
  const rutas = [...html.matchAll(/(?:href|src)="(\/assets\/kit-creadores\/[^"]+)"/g)].map((m) => m[1])
  const faltan = rutas.filter((r) => !existsSync(RAIZ + r))
  check(`las ${rutas.length} piezas, miniaturas y el ZIP están en el repo`, rutas.length >= 17 && !faltan.length, faltan.join(', '))
  check('la dirección /creadores/unete lleva a la página', /from = "\/creadores\/unete"\s+to = "\/creadores-unete\.html"/.test(readFileSync(`${RAIZ}/netlify.toml`, 'utf8')))
  check('Colabora ya no tiene la ficha de creador', !/data-puesto="creador"|colaboraRedes/.test(readFileSync(`${RAIZ}/colabora.html`, 'utf8')))
  check('Creadores enlaza a la página nueva', /href="\/creadores\/unete"/.test(readFileSync(`${RAIZ}/creadores.html`, 'utf8')) && /\/creadores\/unete/.test(readFileSync(`${RAIZ}/js/creadores.js`, 'utf8')))
}

const b = await chromium.launch()
const CREADORES = `window.__FAKE_PERFILES__ = [
  { id: 'cre-1', username: 'deckmasters', display_name: 'Deckmasters', is_creator: true },
  { id: 'cre-2', username: 'holobros', display_name: 'HoloBros', is_creator: true },
  { id: 'cre-3', username: 'mcm', display_name: 'MCM Tuber', is_creator: true },
  { id: 'cre-4', username: 'pingu', display_name: 'PINGU', is_creator: true },
  { id: 'cre-5', username: 'fuera', display_name: 'Baneado', is_creator: true, is_banned: true },
];`

for (const movil of [true, false]) {
  const d = movil ? 'móvil' : 'PC'
  console.log(`── 3. Sin cuenta (${d}) ──`)
  {
    const ctx = await contexto(b, movil, 'none', CREADORES)
    const p = await ctx.newPage()
    const errores = []
    p.on('pageerror', (e) => errores.push(String(e)))
    await p.goto(`${BASE}/creadores-unete.html`, { waitUntil: 'networkidle' })
    const r = await p.evaluate(() => ({
      h1: document.querySelector('.cu-hero h1')?.textContent,
      caras: document.getElementById('cuCaras')?.hidden === false ? document.getElementById('cuCaras').textContent : '',
      fotos: document.querySelectorAll('#cuCaras .cu-cara').length,
      secciones: [...document.querySelectorAll('.cu h2')].map((h) => h.textContent.trim()),
      piezas: document.querySelectorAll('.cu-pieza').length,
      descargas: [...document.querySelectorAll('.cu-pieza a[download]')].length,
      zip: document.querySelector('.cu-kit-cab a[download]')?.getAttribute('href'),
      iconos: [...document.querySelectorAll('.cu [data-ico]')].every((s) => s.querySelector('svg')),
      entrar: !document.getElementById('cuEntrar').hidden && /volver=%2Fcreadores%2Funete/.test(document.getElementById('cuEntrarBtn').href),
      form: document.getElementById('cuForm').hidden,
      ancho: document.documentElement.scrollWidth <= innerWidth,
      // Solo un aviso a la vista (un `display` del CSS pisaba el `hidden`).
      visibles: ['cuEntrar', 'cuYaEres', 'cuYaEsta', 'cuForm', 'cuGracias'].filter((id) => document.getElementById(id).offsetParent !== null),
      seccion: document.documentElement.dataset.seccion,
    }))
    check('el título y las secciones', r.h1 === 'Crea contenido de cartas con PokeDoc' && ['Qué es ser creador de PokeDoc', 'Lo que te damos', 'Lo que te pedimos', 'Cómo funciona', 'El kit para creadores', 'Quiero ser creador'].every((t) => r.secciones.includes(t)), JSON.stringify(r.secciones))
    check('«Ya están…» con las caras de verdad, sin el baneado', r.fotos === 4 && /Ya están .+ y 1 más/.test(r.caras) && !/Baneado/.test(r.caras), r.caras)
    check('el kit: 8 piezas, cada una con su descarga, y el ZIP', r.piezas === 8 && r.descargas === 8 && /pokedoc-kit-creadores\.zip$/.test(r.zip || ''))
    check('todos los iconos pintados', r.iconos)
    check('sin cuenta: «Entrar o registrarse» que vuelve aquí, sin formulario', r.entrar && r.form)
    check('nada se sale de la pantalla', r.ancho)
    check('de lo de abajo, solo se ve «Entrar»', r.visibles.join() === 'cuEntrar', r.visibles.join())
    check('con el rosa de Comunidad', r.seccion === 'comunidad', r.seccion)
    check('sin errores', !errores.length, errores.join(' | '))
    await ctx.close()
  }
}

console.log('── 4. Con cuenta: el formulario ──')
{
  const ctx = await contexto(b, true, 'user-1', `${CREADORES} window.__FAKE_PERFIL__ = { red_instagram: 'ash.cartas', creador_temas: ['precios'] };`)
  const p = await ctx.newPage()
  const errores = []
  p.on('pageerror', (e) => errores.push(String(e)))
  await p.goto(`${BASE}/creadores-unete.html#solicitud`, { waitUntil: 'networkidle' })
  const r = await p.evaluate(() => ({
    form: !document.getElementById('cuForm').hidden,
    yo: document.getElementById('cuYo').textContent,
    redes: document.querySelectorAll('.cu-red input').length,
    ig: document.querySelector('.cu-red[data-red="red_instagram"] input')?.value,
    temas: document.querySelectorAll('#cuTemas input').length,
    marcados: [...document.querySelectorAll('#cuTemas input:checked')].map((i) => i.value),
  }))
  check('sale el formulario con tu cuenta', r.form && /Ash/.test(r.yo), r.yo)
  check('cuatro redes, con la que ya tienes puesta', r.redes === 4 && r.ig === 'ash.cartas', r.ig)
  check('los siete temas, con los tuyos marcados', r.temas === 7 && r.marcados.join() === 'precios', r.marcados.join())

  const aviso = async () => { await p.waitForTimeout(250); return p.evaluate(() => [...document.querySelectorAll('.toast, [class*="toast"]')].map((t) => t.textContent).join(' | ')) }
  await p.fill('.cu-red[data-red="red_instagram"] input', '')
  await p.click('#cuEnviar')
  check('sin redes no se manda', /al menos una de tus redes/.test(await aviso()))
  await p.fill('.cu-red[data-red="red_x"] input', 'esto no vale!!')
  await p.click('#cuEnviar')
  check('una cuenta rara se marca en rojo', /no la entendemos/.test(await aviso()) && (await p.$eval('.cu-red[data-red="red_x"]', (e) => e.classList.contains('mal'))))
  await p.fill('.cu-red[data-red="red_x"] input', '')
  await p.fill('.cu-red[data-red="red_youtube"] input', 'https://www.youtube.com/@AshCartas')
  await p.fill('#cuPost', 'https://www.facebook.com/algo')
  await p.click('#cuEnviar')
  check('un post que no es de una red se rechaza', /Instagram, TikTok, YouTube o X/.test(await aviso()))
  await p.fill('#cuPost', 'https://www.instagram.com/p/DSabc123/')
  await p.click('#cuEnviar')
  check('sin marcar «He leído» no se manda', /Marca que has leído/.test(await aviso()))
  await p.click('#cuTemas label:has(input[value="coleccion"])')
  await p.check('#cuAcepto')
  await p.fill('#cuNota', 'Hago tops de precios cada semana.')
  await p.click('#cuEnviar')
  await p.waitForTimeout(400)
  const fila = await p.evaluate(async () => {
    const { supabase } = await import('/js/supabase.js')
    const { data } = await supabase.from('collab_applications').select('*').eq('user_id', 'user-1')
    return { fila: data?.[0], gracias: !document.getElementById('cuGracias').hidden }
  })
  check('se manda: rol creador, redes y temas en el texto, la nota aparte', fila.gracias && fila.fila?.roles?.join() === 'creador' && fila.fila.horas === 'media' && fila.fila.experiencia === 'Redes: youtube @AshCartas\nTemas: precios, coleccion\nPost: https://www.instagram.com/p/DSabc123/' && fila.fila.muestra === 'Hago tops de precios cada semana.', JSON.stringify(fila.fila))
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}

console.log('── 5. Ya creador, ya con solicitud ──')
{
  let ctx = await contexto(b, true, 'user-1', `${CREADORES} window.__FAKE_PERFIL__ = { is_creator: true };`)
  let p = await ctx.newPage()
  await p.goto(`${BASE}/creadores-unete.html`, { waitUntil: 'networkidle' })
  check('un creador ve «Ya eres creador» con su perfil, sin formulario', await p.evaluate(() => !document.getElementById('cuYaEres').hidden && document.getElementById('cuForm').hidden && /\/usuario\/Ash/.test(document.getElementById('cuMiPerfil').href)))
  await ctx.close()
  ctx = await contexto(b, true, 'user-2', `${CREADORES} window.__FAKE_COLABORA__ = [{}];`)
  p = await ctx.newPage()
  await p.goto(`${BASE}/creadores-unete.html`, { waitUntil: 'networkidle' })
  check('quien ya mandó una ve «Ya tienes una solicitud»', await p.evaluate(() => !document.getElementById('cuYaEsta').hidden && document.getElementById('cuForm').hidden))
  await ctx.close()
}

console.log('── 6. Colabora y Creadores ──')
{
  const ctx = await contexto(b, true, 'user-1')
  const p = await ctx.newPage()
  await p.goto(`${BASE}/colabora.html`, { waitUntil: 'networkidle' })
  const r = await p.evaluate(() => ({
    creador: !!document.querySelector('[data-puesto="creador"]'),
    enlace: document.querySelector('.colabora-a-creadores')?.getAttribute('href'),
    opciones: [...document.querySelectorAll('#colaboraRoles input')].map((i) => i.value),
  }))
  check('Colabora: sin la ficha de creador y con el enlace a la página', !r.creador && r.enlace === '/creadores/unete' && !r.opciones.includes('creador'), JSON.stringify(r))
  await p.goto(`${BASE}/colabora.html?quiere=creador`, { waitUntil: 'domcontentloaded' })
  await p.waitForURL(/creadores\/unete/, { timeout: 4000 }).catch(() => {})
  check('el enlace viejo (?quiere=creador) lleva a la página nueva', /\/creadores\/unete#solicitud$/.test(p.url()), p.url())
  await ctx.close()
}

console.log('── 7. /admin: las redes y «Darle el check» ──')
{
  const ctx = await contexto(b, false, 'admin-1', `${CREADORES}
    window.__FAKE_PERFILES__.push({ id: 'cand-1', username: 'holonuevo', display_name: 'Holo Nuevo', red_instagram: null, creador_temas: [] });
    window.__FAKE_FILAS__ = Object.assign(window.__FAKE_FILAS__ || {}, { collab_applications: [
      { id: 'sol-1', user_id: 'cand-1', roles: ['creador'], horas: 'media', experiencia: 'Redes: instagram @holo.nuevo · tiktok @holonuevo\\nTemas: precios, aperturas', por_que: null, muestra: 'Hola', status: 'nueva', created_at: '2026-12-16T10:00:00Z' },
    ] });`)
  const p = await ctx.newPage()
  const errores = []
  p.on('pageerror', (e) => errores.push(String(e)))
  await p.goto(`${BASE}/admin/#colabora`, { waitUntil: 'networkidle' })
  await p.evaluate(() => document.querySelector('[data-section="colabora"], [data-seccion="colabora"], a[href="#colabora"]')?.click())
  await p.waitForSelector('[data-colabora-check]', { timeout: 6000 }).catch(() => {})
  const tarjeta = await p.evaluate(() => document.getElementById('colaboraLista')?.textContent || '')
  check('la solicitud enseña las redes enlazadas y de qué habla', /Instagram @holo\.nuevo/.test(tarjeta) && /TikTok @holonuevo/.test(tarjeta) && /Precios, Aperturas/.test(tarjeta), tarjeta.slice(0, 300))
  await p.click('[data-colabora-check]').catch(() => {})
  await p.waitForTimeout(500)
  const despues = await p.evaluate(async () => {
    const { supabase } = await import('/js/supabase.js')
    const { data: perfil } = await supabase.from('user_profiles').select('*').eq('id', 'cand-1').single()
    const { data: sol } = await supabase.from('collab_applications').select('*').eq('id', 'sol-1').single()
    return { perfil, sol }
  })
  check('«Darle el check»: marca, redes y temas en su perfil, y la solicitud aceptada', despues.perfil?.is_creator === true && despues.perfil.red_instagram === 'holo.nuevo' && despues.perfil.red_tiktok === 'holonuevo' && despues.perfil.creador_temas?.join() === 'precios,aperturas' && despues.sol?.status === 'aceptada', JSON.stringify({ p: despues.perfil && { c: despues.perfil.is_creator, ig: despues.perfil.red_instagram, t: despues.perfil.creador_temas }, s: despues.sol?.status }))
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}

await b.close()
console.log(fails ? `\n❌ FALLAN ${fails}` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
