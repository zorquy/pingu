// Tanda 1573 — Creadores, segunda vuelta (II) (PINGU eligió lo recomendado):
//   · El creador de la semana se lo GANA: el que más aportó la semana pasada
//     (de lunes a domingo), sin repetir dos semanas seguidas si otro aportó; un
//     empate va por turnos y, si nadie aportó, vuelven los turnos de antes. Su
//     tarjeta dice por qué («2 aportes la semana pasada: 2 posts»).
//   · «Únete» de /creadores lleva a Colabora con «Soy creador de contenido»
//     marcado; un creador deja sus redes (obligatorias) y no tiene que escribir
//     cinco líneas; la solicitud lleva «Redes: …».
//   · En TU perfil, «Tu ficha de creador · N de 4» con lo que te falta; se va
//     sola con la ficha completa y nunca sale en el perfil de otra persona.
import { chromium, contexto, BASE } from './fixtures-app.mjs'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`) }
const b = await chromium.launch()

console.log('── 0. Lo puro: quién es el de la semana ──')
{
  const ctx = await contexto(b, false, 'none')
  const page = await ctx.newPage()
  await page.goto(`${BASE}/creadores`, { waitUntil: 'domcontentloaded' })
  const r = await page.evaluate(async () => {
    const m = await import('/js/creadores.js')
    const A = { id: 'a', username: 'ana' }, B = { id: 'b', username: 'bea' }, C = { id: 'c', username: 'carla' }
    const hoy = new Date(2026, 11, 16) // miércoles
    const d = (y, mo, da) => new Date(y, mo, da, 12).toISOString()
    // La semana pasada (7–13 dic): Bea 3, Ana 1. La anterior (30 nov–6 dic): Ana 2.
    const cosas = [
      { autor: 'b', tipo: 'post', fecha: d(2026, 11, 8) }, { autor: 'b', tipo: 'post', fecha: d(2026, 11, 9) }, { autor: 'b', tipo: 'guia', fecha: d(2026, 11, 13) },
      { autor: 'a', tipo: 'guia', fecha: d(2026, 11, 10) },
      { autor: 'a', tipo: 'post', fecha: d(2026, 11, 2) }, { autor: 'a', tipo: 'post', fecha: d(2026, 11, 3) },
      { autor: 'c', tipo: 'post', fecha: d(2026, 9, 1) },
      // Esta semana no cuenta todavía.
      { autor: 'c', tipo: 'post', fecha: d(2026, 11, 15) }, { autor: 'c', tipo: 'post', fecha: d(2026, 11, 15) }, { autor: 'c', tipo: 'post', fecha: d(2026, 11, 15) }, { autor: 'c', tipo: 'post', fecha: d(2026, 11, 15) },
    ]
    const gente = [A, B, C]
    // La semana de después: Bea fue la última; si Bea vuelve a ser la que más, gana la siguiente con aportes.
    const sig = new Date(2026, 11, 23)
    const cosas2 = [...cosas.filter((c) => !(c.autor === 'c' && c.fecha.startsWith('2026-12-15'))), { autor: 'b', tipo: 'post', fecha: d(2026, 11, 16) }, { autor: 'b', tipo: 'post', fecha: d(2026, 11, 17) }, { autor: 'a', tipo: 'post', fecha: d(2026, 11, 18) }]
    return {
      gana: m.deLaSemana(gente, cosas, hoy)?.id,
      porque: m.porqueDeLaSemana(B, cosas, hoy),
      lunes: m.lunesDe(hoy).getDate(),
      noRepite: m.deLaSemana(gente, cosas2, sig)?.id,
      nadie: m.deLaSemana(gente, cosas, new Date(2027, 5, 1))?.id || null,
      vacio: m.deLaSemana(gente, [], hoy),
    }
  })
  check('gana quien más aportó la semana pasada (Bea, 3)', r.gana === 'b', JSON.stringify(r))
  check('  …y lo de esta semana aún no cuenta (Carla, 4 posts hoy)', r.gana !== 'c')
  check('el porqué lo cuenta', r.porque === '3 aportes la semana pasada: 2 posts y 1 guía', r.porque)
  check('la semana empieza el lunes', r.lunes === 14, r.lunes)
  check('nadie lo es dos semanas seguidas si otro aportó', r.noRepite === 'a', r.noRepite)
  check('si nadie aportó, vuelven los turnos (alguien con algo)', ['a', 'b', 'c'].includes(r.nadie), r.nadie)
  check('sin nada de nadie, no hay de la semana', r.vacio === null)
  await ctx.close()
}

console.log('── 1. /creadores: el de la semana dice por qué ──')
{
  const extra = () => {
    const hace = (d) => new Date(Date.now() - d * 864e5)
    const lunes = new Date(); lunes.setHours(12, 0, 0, 0); lunes.setDate(lunes.getDate() - ((lunes.getDay() + 6) % 7))
    const pasada = new Date(lunes); pasada.setDate(pasada.getDate() - 3)
    Object.assign(window.__FAKE_PERFIL__ || (window.__FAKE_PERFIL__ = {}), { is_creator: true, creador_temas: ['precios'], red_instagram: 'pingucollects', bio: 'Coleccionista.' })
    for (const p of window.__FAKE_PERFILES__ || []) if (p.username === 'Misty') Object.assign(p, { is_creator: true, creador_temas: ['aperturas'], red_instagram: 'misty_tcg' })
    window.__FAKE_FILAS__ = { ...(window.__FAKE_FILAS__ || {}), creador_posts: [
      { id: 'cp1', user_id: 'user-2', enlace: 'https://www.instagram.com/p/A/', titulo: 'Uno', portada: null, publicado_el: pasada.toISOString().slice(0, 10), created_at: pasada.toISOString() },
      { id: 'cp2', user_id: 'user-2', enlace: 'https://www.instagram.com/p/B/', titulo: 'Dos', portada: null, publicado_el: pasada.toISOString().slice(0, 10), created_at: pasada.toISOString() },
      { id: 'cp3', user_id: 'user-1', enlace: 'https://www.instagram.com/p/C/', titulo: 'Tres', portada: null, publicado_el: hace(40).toISOString().slice(0, 10), created_at: hace(40).toISOString() },
    ] }
  }
  const ctx = await contexto(b, false, 'user-1', extra)
  const page = await ctx.newPage()
  const errores = []; page.on('pageerror', (e) => errores.push(String(e).slice(0, 160)))
  await page.goto(`${BASE}/creadores`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(3800)
  const r = await page.evaluate(() => {
    const t = document.querySelector('.cr-de-semana')
    return { quien: t?.querySelector('.cr-quien small')?.textContent, porque: t?.querySelector('.cr-porque')?.textContent.trim(), unete: document.querySelector('.cr-unete')?.getAttribute('href'), ven: document.querySelector('.cr-ven')?.getAttribute('href') }
  })
  const quienes = await page.evaluate(() => (window.__FAKE_PERFILES__ || []).filter((p) => p.id === 'user-2').map((p) => p.username))
  check('el de la semana es quien aportó la semana pasada', r.quien === `@${quienes[0]}`, JSON.stringify(r))
  check('  …con su porqué', /^2 aportes la semana pasada: 2 posts$/.test(r.porque || ''), r.porque)
  check('«Únete» y la caja de abajo llevan a Colabora como creador', /quiere=creador/.test(r.unete || '') && /quiere=creador/.test(r.ven || ''), JSON.stringify(r))
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}

console.log('── 2. Colabora: «Soy creador de contenido» y sus redes ──')
{
  const ctx = await contexto(b, true, 'user-1', () => { window.__FAKE_FILAS__ = { ...(window.__FAKE_FILAS__ || {}), collab_applications: [] } })
  const page = await ctx.newPage()
  const errores = []; page.on('pageerror', (e) => errores.push(String(e).slice(0, 160)))
  await page.goto(`${BASE}/colabora?quiere=creador#colaboraFormTitulo`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(3000)
  const r = await page.evaluate(() => ({ marcado: document.querySelector('#colaboraRoles input[value="creador"]')?.checked, redes: !document.getElementById('colaboraRedesCampo')?.classList.contains('hidden'), ficha: document.querySelector('[data-puesto="creador"]')?.classList.contains('elegido') }))
  check('llega con «Soy creador de contenido» marcado y su ficha elegida', r.marcado && r.ficha, JSON.stringify(r))
  check('  …y el campo de redes a la vista', r.redes)
  await page.fill('#colaboraPorQue', 'Me gusta la web.')
  await page.click('#colaboraEnviar')
  await page.waitForTimeout(500)
  const sinRedes = await page.evaluate(() => (window.__TABLAS__?.collab_applications || []).length)
  check('sin redes no se envía', sinRedes === 0, sinRedes)
  await page.fill('#colaboraRedes', 'instagram.com/holobros_oficial')
  await page.click('#colaboraEnviar')
  await page.waitForTimeout(1200)
  const fila = await page.evaluate(() => (window.__TABLAS__?.collab_applications || []).at(-1))
  check('con sus redes se envía sin tener que escribir cinco líneas', fila?.roles?.includes('creador') && /^Redes: instagram\.com\/holobros_oficial/.test(fila?.experiencia || ''), JSON.stringify(fila))
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}

console.log('── 3. Tu ficha de creador en tu perfil ──')
for (const [nombre, perfil, sale] of [['a medias', { is_creator: true, avatar_url: null, bio: '', creador_temas: [], red_instagram: 'pingu' }, true], ['completa', { is_creator: true, avatar_url: 'https://example.com/a.png', bio: 'Hola', creador_temas: ['precios'], red_instagram: 'pingu' }, false]]) {
  const ctx = await contexto(b, true, 'user-1', `Object.assign(window.__FAKE_PERFIL__ || (window.__FAKE_PERFIL__ = {}), ${JSON.stringify(perfil)})`)
  await ctx.route(/example\.com/, (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="4" height="4"/>' }))
  const page = await ctx.newPage()
  const errores = []; page.on('pageerror', (e) => errores.push(String(e).slice(0, 160)))
  await page.goto(`${BASE}/perfil.html#conpokedoc`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(3500)
  await page.click('[data-pgrupo="comunidad"]').catch(() => {})
  await page.waitForTimeout(400)
  await page.click('[data-com-ver="conpokedoc"]').catch(() => {})
  await page.waitForTimeout(400)
  const r = await page.evaluate(() => {
    const f = document.querySelector('#perfilConPokedoc .cpk-ficha')
    return f ? { cab: f.querySelector('.cpk-ficha-cab b').textContent, hechos: f.querySelectorAll('li.hecho').length, botones: f.querySelectorAll('[data-ficha-editar]').length } : null
  })
  if (sale) {
    check(`ficha ${nombre}: sale con lo que falta`, r?.cab === 'Tu ficha de creador · 1 de 4' && r.hechos === 1 && r.botones === 3, JSON.stringify(r))
    await page.click('#perfilConPokedoc [data-ficha-editar]')
    await page.waitForTimeout(600)
    const abierto = await page.evaluate(() => Boolean(document.getElementById('peDisplayName')))
    check('  …y «Ponerlo» abre Editar perfil', abierto)
  } else check(`ficha ${nombre}: no sale`, r === null, JSON.stringify(r))
  check('sin errores', !errores.length, errores.join(' | '))
  await ctx.close()
}

await b.close()
console.log(fails ? `\n❌ ${fails} FALLAN` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
