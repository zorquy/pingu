// Tanda 1602 (pantalla) — Solo posts donde sale PokeDoc. En tu perfil: la regla y
// «¿Cómo sale PokeDoc?» al colgar (obligatorio; el minuto solo en una mención de
// YouTube), la chapa de cada post y la de su red en su color, y «¿Cómo?» en los de
// antes. El equipo, en el perfil de otro: «Sin decir» y el ⋯ que quita el post con su
// motivo y avisa. Y en Únete, «Qué cuenta como post con PokeDoc».
import { chromium, contexto } from '../herramientas/propuesta-compacta/comun.mjs'
const BASE = process.env.PD_BASE || 'http://localhost:8892'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`) }

const POSTS = (uid) => `window.__FAKE_PERFILES__ = (window.__FAKE_PERFILES__ || []).map((p) => p.id === 'user-2' ? { ...p, is_creator: true, instagram: 'misty' } : p);
  window.__FAKE_PERFIL__ = Object.assign(window.__FAKE_PERFIL__ || {}, { is_creator: true });
  window.__FAKE_FILAS__ = Object.assign(window.__FAKE_FILAS__ || {}, { creador_posts: [
    { id: 'p1', user_id: '${uid}', enlace: 'https://www.instagram.com/p/DSa1/', titulo: 'Las que más han bajado', portada: 'https://portadas.test/1.svg', publicado_el: '2026-12-12', created_at: '2026-12-12T10:00:00Z', como: 'datos', minuto: null },
    { id: 'p2', user_id: '${uid}', enlace: 'https://www.youtube.com/watch?v=abc', titulo: 'Así detecto falsas', portada: 'https://portadas.test/2.svg', publicado_el: '2026-12-08', created_at: '2026-12-08T10:00:00Z', como: 'mencion', minuto: 200 },
    { id: 'p3', user_id: '${uid}', enlace: 'https://www.tiktok.com/@a/video/1', titulo: 'Abro una caja', portada: 'https://portadas.test/3.svg', publicado_el: '2026-12-05', created_at: '2026-12-05T10:00:00Z', como: null, minuto: null },
  ] });`
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="50"><rect width="40" height="50" fill="#468"/></svg>'

const b = await chromium.launch()
async function abrir(movil, quien, url, uid = quien, extra = '') {
  const ctx = await contexto(b, movil, quien, POSTS(uid) + extra)
  await ctx.route(/portadas\.test/, (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: SVG }))
  await ctx.route(/i\.ytimg\.com|\/\.netlify\/functions\/portada-post/, (r) => r.fulfill({ status: 404, body: '' }))
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => { const t = String(e); if (!/Transition was aborted/.test(t)) errores.push(t.slice(0, 180)) })
  await page.goto(`${BASE}${url}`, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector(url.includes('unete') ? '#cuenta' : '.cpk-fila', { timeout: 10000 }).catch(() => {})
  await page.waitForTimeout(800)
  return { ctx, page, errores }
}

for (const movil of [true, false]) {
  const d = movil ? 'móvil' : 'PC'
  console.log(`── Tu perfil (${d}) ──`)
  {
    const { ctx, page, errores } = await abrir(movil, 'user-1', '/perfil.html?ver=conpokedoc')
    const r = await page.evaluate(() => {
      const fila = (id) => document.querySelector(`.cpk-fila[data-post="${id}"]`)
      const fondo = (el) => el ? getComputedStyle(el).backgroundImage + '|' + getComputedStyle(el).backgroundColor : ''
      return {
        ig: fondo(fila('p1')?.querySelector('.cpk-chapa[data-red="instagram"]')),
        yt: fondo(fila('p2')?.querySelector('.cpk-chapa[data-red="youtube"]')),
        tt: fondo(fila('p3')?.querySelector('.cpk-chapa[data-red="tiktok"]')),
        como1: fila('p1')?.querySelector('.cpk-como')?.textContent.trim(),
        como2: fila('p2')?.querySelector('.cpk-como')?.textContent.trim(),
        href2: fila('p2')?.querySelector('a')?.getAttribute('href'),
        falta: !!fila('p3')?.querySelector('button[data-cpk-como]'),
        equipo: document.querySelectorAll('.cpk-equipo').length,
      }
    })
    check(`${d}: la chapa de cada red en su color (Instagram degradado, YouTube rojo, TikTok negro)`, /linear-gradient/.test(r.ig) && /rgb\(230, 33, 23\)/.test(r.yt) && /rgb\(17, 17, 17\)/.test(r.tt), JSON.stringify(r))
    check(`${d}: la chapa de cómo sale PokeDoc («Datos», «Mención 3:20»)`, r.como1 === 'Datos' && r.como2 === 'Mención 3:20', `${r.como1} | ${r.como2}`)
    check(`${d}: el enlace de la mención salta al minuto`, r.href2 === 'https://www.youtube.com/watch?v=abc&t=200s', r.href2)
    check(`${d}: el post de antes te pide «¿Cómo?», y en tu perfil no sale el ⋯ del equipo`, r.falta && r.equipo === 0, JSON.stringify(r))
    // «¿Cómo?» → elegir «Enseño la web»
    await page.click('.cpk-fila[data-post="p3"] [data-cpk-como]')
    await page.waitForSelector('dialog.cpk-hoja[open]')
    const hoja = await page.evaluate(() => { const h = document.querySelector('dialog.cpk-hoja[open]').getBoundingClientRect(); return { tejas: document.querySelectorAll('dialog.cpk-hoja [data-cpk-elige]').length, abajo: Math.round(innerHeight - h.bottom), ancho: Math.round(h.width), vw: innerWidth } })
    check(`${d}: «¿Cómo?» abre una hoja con las cuatro (${movil ? 'desde abajo' : 'centrada'})`, hoja.tejas === 4 && (movil ? hoja.abajo <= 1 && hoja.ancho === hoja.vw : hoja.abajo > 20), JSON.stringify(hoja))
    await page.click('dialog.cpk-hoja [data-cpk-elige="web"]')
    await page.waitForTimeout(600)
    const tras = await page.evaluate(() => ({ db: window.__TABLAS__.creador_posts.find((p) => p.id === 'p3')?.como, chapa: document.querySelector('.cpk-fila[data-post="p3"] .cpk-como')?.textContent.trim(), abierta: !!document.querySelector('dialog.cpk-hoja') }))
    check(`${d}: elegir «Enseño la web» lo guarda y pone su chapa`, tras.db === 'web' && tras.chapa === 'Web' && !tras.abierta, JSON.stringify(tras))
    // Colgar
    await page.evaluate(() => { document.querySelector('.cpk-colgar').open = true })
    await page.fill('#cpkEnlace', 'https://www.youtube.com/watch?v=nuevo')
    await page.fill('#cpkTitulo', 'Mi vídeo nuevo')
    const regla = await page.evaluate(() => ({ regla: /Solo posts donde salga PokeDoc/.test(document.querySelector('.cpk-regla')?.textContent || ''), enlace: document.querySelector('.cpk-regla a')?.getAttribute('href'), tejas: document.querySelectorAll('.cpk-nuevo .cpk-teja').length, minuto: document.querySelector('#cpkMinutoCaja')?.hidden }))
    check(`${d}: el formulario lleva la regla (con «Qué cuenta») y las cuatro tejas; el minuto, escondido`, regla.regla && regla.enlace === '/creadores/unete#cuenta' && regla.tejas === 4 && regla.minuto === true, JSON.stringify(regla))
    await page.click('#cpkEnviar')
    await page.waitForTimeout(300)
    const sinComo = await page.evaluate(() => ({ error: document.querySelector('#cpkError')?.textContent, n: window.__TABLAS__.creador_posts.length }))
    check(`${d}: sin decir cómo sale PokeDoc no se cuelga`, /Di cómo sale PokeDoc/.test(sinComo.error) && sinComo.n === 3, JSON.stringify(sinComo))
    await page.click('.cpk-nuevo .cpk-teja:has(input[value="mencion"])')
    const vis = await page.evaluate(() => document.querySelector('#cpkMinutoCaja').hidden)
    check(`${d}: con «Lo menciono» en YouTube sale el minuto`, vis === false)
    await page.fill('#cpkMinuto', '3:75')
    await page.click('#cpkEnviar')
    await page.waitForTimeout(300)
    check(`${d}: un minuto mal escrito avisa`, /3:20/.test(await page.textContent('#cpkError')))
    await page.fill('#cpkMinuto', '12:05')
    await page.click('#cpkEnviar')
    await page.waitForTimeout(1500)
    const nuevo = await page.evaluate(() => window.__TABLAS__.creador_posts.find((p) => p.titulo === 'Mi vídeo nuevo'))
    check(`${d}: se cuelga con su «cómo» y el minuto en segundos`, nuevo?.como === 'mencion' && nuevo?.minuto === 725, JSON.stringify(nuevo))
    const sobra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    check(`${d}: sin desbordar`, sobra <= 0, sobra)
    check(`${d}: sin errores`, !errores.length, errores.join(' | '))
    await ctx.close()
  }
  console.log(`── El equipo, en el perfil de un creador (${d}) ──`)
  {
    // En el móvil, con la función de la base (1602); en el PC, sin ella (el respaldo).
    const extra = movil ? 'window.__RPC_RESPUESTAS__ = Object.assign(window.__RPC_RESPUESTAS__ || {}, { quitar_post_de_creador: null });' : "window.__RPC_ERRORES__ = Object.assign(window.__RPC_ERRORES__ || {}, { quitar_post_de_creador: { code: 'PGRST202', message: 'no existe' } });"
    const { ctx, page, errores } = await abrir(movil, 'admin-1', '/usuario/misty#conpokedoc', 'user-2', extra)
    const r = await page.evaluate(() => ({ equipo: document.querySelectorAll('.cpk-fila .cpk-equipo').length, borrar: document.querySelectorAll('.cpk-borrar').length, sin: document.querySelector('.cpk-fila[data-post="p3"] .cpk-como-sin')?.textContent.trim(), pedir: !!document.querySelector('[data-cpk-como]') }))
    check(`${d}: un ⋯ en cada post, «Sin decir» en el de antes y nada de lo del dueño`, r.equipo === 3 && r.borrar === 0 && r.sin === 'Sin decir' && !r.pedir, JSON.stringify(r))
    await page.click('.cpk-fila[data-post="p3"] .cpk-equipo')
    await page.waitForSelector('dialog.cpk-hoja[open]')
    const leer = () => page.evaluate(() => ({ motivos: [...document.querySelectorAll('.cpk-motivo')].map((m) => m.textContent.trim()), marcado: document.querySelector('input[name="cpkMotivo"]:checked')?.value, casilla: !!document.querySelector('dialog.cpk-hoja input[type="checkbox"]'), nota: !!document.querySelector('#cpkNota'), titulo: document.querySelector('.cpk-hoja-post b')?.textContent, previa: document.querySelector('.cpk-previa')?.innerText || '', boton: document.querySelector('.cpk-quitar')?.textContent.trim(), cita: document.querySelector('.cpk-previa .av-cita')?.textContent || '' }))
    const h = await leer()
    check(`${d}: la hoja de quitar: el post, cuatro motivos («No sale PokeDoc» marcado), la nota y SIN casilla de avisar`, h.motivos.length === 4 && h.marcado === 'no-sale' && !h.casilla && h.nota && /Abro una caja/.test(h.titulo) && h.boton === 'Quitar y avisar', JSON.stringify(h))
    check(`${d}: «Así le llegará» enseña el aviso del motivo`, /Hemos quitado un post de tu perfil/.test(h.previa) && /«Abro una caja» no es un post con PokeDoc/.test(h.previa) && /También por correo/.test(h.previa), h.previa)
    await page.click('.cpk-motivo:has(input[value="otro"])')
    await page.click('.cpk-quitar')
    await page.waitForTimeout(300)
    const sinNota = await page.evaluate(() => ({ error: document.querySelector('dialog.cpk-hoja .cpk-error')?.textContent, abierta: !!document.querySelector('dialog.cpk-hoja[open]'), llamadas: (window.__RPCS__ || []).filter((r) => r.nombre === 'quitar_post_de_creador').length }))
    check(`${d}: con «Otro motivo» y sin nota no se quita`, /cuéntale por qué/.test(sinNota.error || '') && sinNota.abierta && sinNota.llamadas === 0, JSON.stringify(sinNota))
    await page.click('.cpk-motivo:has(input[value="publicidad"])')
    await page.fill('#cpkNota', 'Los sorteos, mejor en tus redes.')
    const h2 = await leer()
    check(`${d}: la vista previa cambia con el motivo y lleva la nota como cita`, /es publicidad/.test(h2.previa) && /Los sorteos, mejor en tus redes\./.test(h2.cita) && /Equipo PokeDoc/.test(h2.cita), JSON.stringify(h2))
    await page.click('.cpk-quitar')
    await page.waitForTimeout(1500)
    const tras = await page.evaluate(() => ({ rpc: (window.__RPCS__ || []).find((r) => r.nombre === 'quitar_post_de_creador')?.args, queda: window.__TABLAS__.creador_posts.some((p) => p.id === 'p3'), fila: !!document.querySelector('.cpk-fila[data-post="p3"]'), aviso: (window.__TABLAS__.user_notifications || []).find((n) => n.type === 'creador_post_quitado'), toast: document.body.innerText.match(/Post quitado[^\n]*/)?.[0] }))
    if (movil) check(`${d}: quitar pide a la base quitar y avisar, con motivo y nota, y lo saca de la lista`, tras.rpc?.p_post === 'p3' && tras.rpc?.p_motivo === 'publicidad' && tras.rpc?.p_nota === 'Los sorteos, mejor en tus redes.' && !tras.fila && /Le hemos avisado a Misty/.test(tras.toast || ''), JSON.stringify(tras))
    else check(`${d}: sin la migración, se quita y se avisa desde la web con el mismo texto`, !tras.queda && !tras.fila && tras.aviso?.recipient_id === 'user-2' && tras.aviso?.title === 'Hemos quitado un post de tu perfil' && /es publicidad/.test(tras.aviso?.body || '') && /\n«Los sorteos, mejor en tus redes\.»$/.test(tras.aviso?.body || '') && tras.aviso?.link === '/creadores/unete#cuenta', JSON.stringify(tras))
    check(`${d}: sin errores`, !errores.length, errores.join(' | '))
    await ctx.close()
  }
  {
    const { ctx, page } = await abrir(movil, 'user-1', '/usuario/misty#conpokedoc', 'user-2')
    check(`${d}: alguien que no es del equipo no ve el ⋯ ni «Sin decir»`, (await page.locator('.cpk-equipo, .cpk-como-sin').count()) === 0)
    await ctx.close()
  }
  console.log(`── Únete como creador (${d}) ──`)
  {
    const { ctx, page, errores } = await abrir(movil, 'user-1', '/creadores-unete.html')
    const r = await page.evaluate(() => {
      const s = document.querySelector('#cuenta')
      return { si: s?.querySelectorAll('.cu-si li').length, no: s?.querySelectorAll('.cu-no li').length, iconos: [...(s?.querySelectorAll('li > span') || [])].every((x) => x.querySelector('svg')), antes: s?.previousElementSibling?.classList.contains('cu-dos'), columnas: getComputedStyle(s.querySelector('.cu-cuenta')).gridTemplateColumns.split(' ').length }
    })
    check(`${d}: «Qué cuenta como post con PokeDoc», con 4 síes y 3 noes y sus iconos, debajo de lo que damos y pedimos`, r.si === 4 && r.no === 3 && r.iconos && r.antes, JSON.stringify(r))
    check(`${d}: ${movil ? 'una columna' : 'Sí y No lado a lado'}`, r.columnas === (movil ? 1 : 2), r.columnas)
    const sobra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    check(`${d}: sin desbordar`, sobra <= 0, sobra)
    check(`${d}: sin errores`, !errores.length, errores.join(' | '))
    await ctx.close()
  }
}
console.log('── El aviso, en Avisos ──')
for (const movil of [true, false]) {
  const d = movil ? 'móvil' : 'PC'
  const ahora = Date.now()
  const AV = `window.__FAKE_FILAS__ = Object.assign(window.__FAKE_FILAS__ || {}, { user_notifications: [
    { id: 'q1', recipient_id: 'user-1', type: 'creador_post_quitado', title: 'Hemos quitado un post de tu perfil', body: '«Abro una caja» no es un post con PokeDoc: en tu perfil van los posts donde sale la web, sus datos o una mención.\\n«Si lo haces usando PokeDoc, ese sí cuenta.»', link: '/creadores/unete#cuenta', read_at: null, created_at: '${new Date(ahora - 60000).toISOString()}' },
    { id: 'q2', recipient_id: 'user-1', type: 'creador_post_quitado', title: 'Hemos quitado un post de tu perfil', body: '«Sorteo» es publicidad: en tu perfil no van sorteos ni anuncios, solo posts donde sale PokeDoc.', link: '/creadores/unete#cuenta', read_at: null, created_at: '${new Date(ahora - 120000).toISOString()}' },
  ] });`
  const ctx = await contexto(b, movil, 'user-1', AV)
  const page = await ctx.newPage()
  const errores = []
  page.on('pageerror', (e) => errores.push(String(e).slice(0, 180)))
  await page.goto(`${BASE}/avisos.html`, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('[data-tipo="creador_post_quitado"]', { timeout: 10000 }).catch(() => {})
  await page.waitForTimeout(800)
  const r = await page.evaluate(() => [...document.querySelectorAll('.nav-bell-item[data-tipo="creador_post_quitado"]')].map((f) => ({ ico: f.querySelector('.av-ico')?.dataset.seccion, color: getComputedStyle(f.querySelector('.av-ico')).color, accion: f.querySelector('.av-accion')?.textContent, cita: f.querySelector('.av-cita')?.textContent || '', cuerpo: f.querySelector('.nav-bell-item-body')?.textContent || '', href: f.getAttribute('href') })))
  check(`${d}: dos posts quitados, dos avisos (no se juntan)`, r.length === 2, JSON.stringify(r))
  check(`${d}: con escudo ámbar, «Qué cuenta» y enlace a lo que cuenta`, r.every((x) => x.ico === 'norma' && x.accion === 'Qué cuenta' && x.href === '/creadores/unete#cuenta') && !/rgb\(31, 81, 117\)/.test(r[0]?.color || ''), JSON.stringify(r))
  check(`${d}: la nota del equipo, como cita; sin nota, sin cita`, /Si lo haces usando PokeDoc/.test(r[0]?.cita) && /Equipo PokeDoc/.test(r[0]?.cita) && r[1]?.cita === '' && !/\n/.test(r[0]?.cuerpo.split('«Si')[0] || ''), JSON.stringify(r))
  check(`${d}: sin errores`, !errores.length, errores.join(' | '))
  await ctx.close()
}
await b.close()
console.log(fails ? `\n${fails} FALLAN` : '\nTODO BIEN')
process.exit(fails ? 1 : 0)
