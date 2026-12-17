// Tanda 1574 — Seguir a un creador te avisa de lo que cuelga (PINGU eligió los
// tres extras de «Creadores, segunda vuelta»). Las guías ya avisaban («Guías
// nuevas de quien sigues»); ahora, al colgar un post con PokeDoc, cada seguidor
// recibe `creador_post` («<Nombre> ha colgado un post nuevo», el título y el
// enlace a su «Con PokeDoc»), salvo quien lo tiene apagado; y en Ajustes se
// apaga junto con las guías de quien sigues.
import { chromium, contexto, BASE } from './fixtures-app.mjs'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`) }
const b = await chromium.launch()
const extra = () => {
  Object.assign(window.__FAKE_PERFIL__ || (window.__FAKE_PERFIL__ = {}), { is_creator: true, creador_temas: ['precios'], red_instagram: 'pingucollects' })
  const perfiles = window.__FAKE_PERFILES__ || []
  const otros = perfiles.filter((p) => p.id !== 'user-1').slice(0, 3)
  if (otros[2]) otros[2].notification_prefs_disabled = ['creador_post']
  window.__SEGUIDORES_1574__ = otros.map((p) => p.id)
  window.__APAGADO_1574__ = otros[2]?.id || null
  window.__FAKE_FILAS__ = { ...(window.__FAKE_FILAS__ || {}), user_follows: [...((window.__FAKE_FILAS__ || {}).user_follows || []), ...otros.map((p) => ({ follower_id: p.id, following_id: 'user-1', created_at: new Date().toISOString() }))], creador_posts: [] }
}
const ctx = await contexto(b, false, 'user-1', extra)
const page = await ctx.newPage()
const errores = []; page.on('pageerror', (e) => errores.push(String(e).slice(0, 160)))
await page.goto(`${BASE}/perfil.html`, { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(3500)
await page.click('[data-pgrupo="comunidad"]').catch(() => {})
await page.waitForTimeout(400)
await page.click('[data-com-ver="conpokedoc"]').catch(() => {})
await page.waitForTimeout(400)
await page.evaluate(() => { const d = document.querySelector('.cpk-colgar'); if (d) d.open = true })
await page.fill('#cpkEnlace', 'https://www.instagram.com/p/Cxyz123/')
await page.fill('#cpkTitulo', 'Top 10 cartas que más suben')
// Desde la 1602 hay que decir cómo sale PokeDoc para colgarlo.
await page.click('.cpk-nuevo .cpk-teja:has(input[value="datos"])').catch(() => {})
await page.click('#cpkEnviar')
await page.waitForTimeout(1800)
const r = await page.evaluate(() => {
  const avisos = (window.__TABLAS__?.user_notifications || []).filter((n) => n.type === 'creador_post')
  const todos = [...new Set((window.__TABLAS__?.user_follows || []).filter((f) => f.following_id === 'user-1').map((f) => f.follower_id))]
  return { avisos, seguidores: todos, apagado: window.__APAGADO_1574__, posts: (window.__TABLAS__?.creador_posts || []).length }
})
check('el post se cuelga', r.posts >= 1, r.posts)
const para = new Set(r.avisos.map((a) => a.recipient_id))
const esperados = r.seguidores.filter((id) => id !== r.apagado && id !== 'user-1')
check('cada seguidor recibe su aviso', esperados.length >= 1 && esperados.every((id) => para.has(id)), JSON.stringify([...para]))
check('  …menos quien tiene apagados estos avisos', r.apagado && !para.has(r.apagado), r.apagado)
check('  …uno por persona, nunca a ti', r.avisos.length === para.size && para.size === esperados.length && !para.has('user-1'), `${r.avisos.length} avisos, ${esperados.length} esperados`)
const a = r.avisos[0] || {}
check('el aviso dice quién y qué, y lleva a su «Con PokeDoc»', / ha colgado un post nuevo$/.test(a.title || '') && a.body === 'Top 10 cartas que más suben' && /^\/usuario\/[^/]+#conpokedoc$/.test(a.link || ''), JSON.stringify(a))
const prefs = await page.evaluate(async () => {
  const m = await import('/js/avisos-prefs.js')
  const g = m.GRUPOS_CAMPANITA.find((x) => x.tipos.includes('creador_post'))
  const s = m.SECCIONES_AVISOS.flatMap((x) => x.filas).find((x) => x.tipos.includes('creador_post'))
  return { g: g?.tipos, s: s?.tipos }
})
check('en Ajustes se apaga junto con las guías de quien sigues', prefs.g?.includes('followed_guide_published') && prefs.s?.includes('followed_guide_published'), JSON.stringify(prefs))
check('sin errores', !errores.length, errores.join(' | '))
await ctx.close()
await b.close()
console.log(fails ? `\n❌ ${fails} FALLAN` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
