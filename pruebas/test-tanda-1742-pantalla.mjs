// Tanda 1742 — «Para ti» en la portada de la web: PC y móvil, «Ahora no», sin nada, sin la migración y sin saltos.
import { chromium, contexto, BASE } from '../herramientas/propuesta-compacta/comun.mjs'
import { esconder, lasTuyas } from '/home/user/pingu/js/para-ti-puro.js'
let fails = 0
const check = (l, ok, x = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${ok ? '' : ' — ' + JSON.stringify(x).slice(0, 500)}`) }
const carta = (id, ruta) => ({ id, market: 'WEST', set_id: id.split('-')[0], local_id: id.split('-')[1], name: 'Carta', image_path: ruta })
const L = [
  { clave: 'trato:1', de: 'cambio', icono: 'arrowLeftRight', ceja: 'Te toca a ti', titulo: '@Misty te propone un cambio', texto: '1 suya por 2 tuyas', cartas: [carta('sv08.5-161', 'sv/sv08.5/161'), carta('sv03-223', 'sv/sv03/223')], link: '/mi-coleccion?ver=cambios#oferta-1' },
  { clave: 'guia:1', de: 'aprender', icono: 'bookOpen', ceja: 'Sigue leyendo', titulo: 'Aprende a jugar con las cartas Pokémon', texto: 'Te quedan 4 minutos', pct: 55, foto: '/assets/og-image.png', link: '/guia/a' },
  { clave: 'casi:1', de: 'cartas', icono: 'cards', ceja: 'Te faltan 3', titulo: 'Acaba <b>151</b>', texto: '2 personas dan alguna', pct: 98, logo: '/assets/logo.svg', link: '/cartas?set=sv03.5' },
  { clave: 'escribe', de: 'aprender', icono: 'edit', ceja: '32 de 32 guías leídas', titulo: 'Te las has leído todas. ¿Escribes la siguiente?', texto: 'Elige tema y empieza', dex: 235, link: '/editor-guia' },
]
const M = 864e5
check('tres como mucho, y lo escondido vuelve al mes', lasTuyas(L).length === 3 && lasTuyas(L, { 'trato:1': 0 }, 29 * M).map((x) => x.clave).join() === 'guia:1,casi:1,escribe' && lasTuyas(L, { 'trato:1': 0 }, 31 * M)[0].clave === 'trato:1')
check('al esconder se tiran las que ya cumplieron', Object.keys(esconder({ a: 0, b: 20 * M }, 'c', 40 * M)).join() === 'b,c')
check('una tarjeta rara no se pinta', !lasTuyas([{ clave: 'x' }, null, { clave: 'y', titulo: 'a', link: '/', de: 'otro' }]).length && !lasTuyas(undefined).length)

const b = await chromium.launch({ args: ['--ignore-certificate-errors'] })
async function abrir(movil, datos, cruces = null) {
  const c = await contexto(b, movil)
  await c.addInitScript(([l, x]) => { if (l) { window.__PARA_TI__ = l; window.__CRUCES__ = x }  }, [datos, cruces])
  const p = await c.newPage(); p.errores = []; p.on('pageerror', (e) => p.errores.push(String(e)))
  await p.goto(BASE + '/index.html'); await p.waitForSelector('.hoy-ficha'); await p.waitForTimeout(1500)
  return p
}
const ver = (p) => p.evaluate(() => { const h = document.getElementById('sigueSeccion'), T = [...h.querySelectorAll('.pt')]; return { visto: h.offsetHeight > 0, h2: h.querySelector('h2')?.textContent, t: T.map((x) => x.querySelector('b').textContent), href: T.map((x) => x.querySelector('a').getAttribute('href')), alto: [...new Set(T.map((x) => x.offsetHeight))], esq: h.querySelectorAll('.skeleton').length, cartas: T[0]?.querySelectorAll('.pt-cartas img').length, ancho: document.documentElement.scrollWidth <= innerWidth + 1, mide: h.offsetHeight, fichas: [...document.querySelectorAll('.hoy-ficha')].map((x) => x.innerText.replace(/\s+/g, ' ')) } })
const SAL = process.env.SAL
await Promise.all([true, false].map(async (movil) => {
  const q = movil ? 'móvil' : 'PC'
  const p = await abrir(movil, L), v = await ver(p)
  check(`${q}: «Para ti» con tres, igual de altas y con el texto escapado`, v.h2 === 'Para ti' && v.t.length === 3 && v.t[2] === 'Acaba <b>151</b>' && v.alto.length === 1 && v.cartas === 2 && !v.esq, v)
  check(`${q}: cada una a lo suyo, sin salirse, sin errores y con el alto que tenía guardado`, v.href[1] === '/guia/a' && v.ancho && !p.errores.length && Math.abs(v.mide - 174) < 8, { v, e: p.errores })
  if (SAL) { await p.evaluate(() => document.getElementById('sigueSeccion').scrollIntoView({ block: 'center' })); await p.waitForTimeout(700); await p.screenshot({ path: `${SAL}/w-${movil ? 'movil' : 'pc'}.png` }) }
  if (!movil) await p.hover('.pt'); await p.click('[data-pt-no="trato:1"]')
  check(`${q}: «Ahora no» y entra la siguiente`, (await ver(p)).t.join('|').startsWith('Aprende') && (await ver(p)).t.length === 3, (await ver(p)).t)
  await p.reload(); await p.waitForSelector('.pt'); check(`${q}: y no vuelve al recargar`, !(await ver(p)).t.some((x) => /Misty/.test(x)))
  await p.context().close()
}))
await Promise.all([
  (async () => {
    const p = await abrir(true, []), v = await ver(p); check('sin nada que decirte, no sale (ni su hueco)', !v.visto && !v.esq, v)
    const f = await p.evaluate(async () => { const { fichasHtml } = await import('/js/hoy.js'), t = { slug: 'x', name: 'Copa', start_at: new Date(Date.now() + 9e8).toISOString() }, c = { juega: false, personas: 3 }; return [fichasHtml({ torneo: t, cruces: c }), fichasHtml({ torneo: t, cruces: { ...c, juega: true } }), fichasHtml({ torneo: t, cruces: { ...c, personas: 0 } })].map((x) => /3 personas/.test(x)) })
    check('si no juegas nunca, tus cruces en vez del torneo de otros', f.join() === 'true,false,false', f); await p.context().close()
  })(),
  (async () => { const p = await abrir(true, null), v = await ver(p); check('sin la migración, lo de antes o nada, pero nunca el esqueleto', !v.esq && v.h2 !== 'Para ti' && !p.errores.length, { v, e: p.errores }); await p.context().close() })(),
])
await b.close(); console.log(fails ? `\n❌ ${fails} FALLA(S)` : '\n✅ TODO BIEN'); process.exit(fails ? 1 : 0)
