// Tanda 1762 — Un álbum reportado en /admin: se ven sus imágenes y se pueden quitar de verdad.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs'
let fails = 0
const check = (l, ok, x = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${ok ? '' : ' — ' + JSON.stringify(x)?.slice(0, 300)}`) }
const A = '10000000-0000-4000-8000-000000000001', U = '00000000-0000-4000-8000-000000000001', R = `${U}/aaaaaaaa-1.webp`
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1280, height: 900 } }), errores = []
p.on('pageerror', (e) => errores.push(String(e)))
await p.addInitScript(({ A, U, R }) => {
  window.__FAKE_SESSION__ = 'admin-1'
  window.__FAKE_ALBUMES__ = [{ id: A, user_id: U, nombre: 'Mi viaje', tipo: 'binder', is_public: false, paginas: 3, cartas: [], fondos: { 0: { titulo: 'Pueblo', img: [{ r: R, x: 0, y: 0, c: 3, f: 2, px: 50, py: 50, z: 1 }] } } }]
  window.__FAKE_REPORTES_DE_CONTENIDO__ = [{ id: 'r1', reporter_id: 'admin-1', content_type: 'album', content_id: A, reason: 'Imagen inapropiada', status: 'pending', created_at: '2026-12-30T10:00:00Z' }]
}, { A, U, R })
await p.goto('http://localhost:8892/admin/index.html', { waitUntil: 'domcontentloaded' })
await p.waitForTimeout(1500)
// El reporte entra por la puerta de siempre, y «Revisar» de otro hace que la tabla se vuelva a pedir.
await p.waitForSelector('[data-album-foto-quitar]', { timeout: 10000, state: 'attached' }).catch(() => {})
const t = await p.evaluate(() => document.querySelector('.admin-album-fotos')?.closest('tr')?.innerText || '')
check('sale como Álbum, con su nombre y el título de la página', /Álbum/.test(t) && /Mi viaje/.test(t) && /Pueblo/.test(t), t)
if (process.env.SAL) await p.screenshot({ path: `${process.env.SAL}/admin.png` })
await p.evaluate(() => document.querySelector('[data-album-foto-quitar]').click())
check('el primer toque solo pregunta', await p.evaluate(() => window.__BORRADAS__.length) === 0)
await p.evaluate(() => document.querySelector('[data-album-foto-quitar]').click()); await p.waitForTimeout(900)
check('el segundo la quita del álbum y borra el archivo', await p.evaluate(async (R) => { const { supabase } = await import('/js/supabase.js'); const a = (await supabase.from('user_albums').select('*')).data[0]; return !a.fondos[0].img.length && window.__BORRADAS__.some((x) => x.ruta === R || x === R) }, R), await p.evaluate(() => window.__BORRADAS__))
check('y deja de salir', await p.locator('[data-album-foto-quitar]').count() === 0)
check('sin errores', !errores.length, errores)
await b.close(); console.log(fails ? `\n❌ ${fails} FALLOS` : '\n✅ TODO BIEN'); process.exit(fails ? 1 : 0)
