// Tanda 1611 — un premio de XP de más de 500 (varios logros a la vez) se manda
// a xp_sumar a trozos de 500 como mucho: antes iba de golpe, el servidor lo
// rechazaba («premio de XP fuera de rango: 600») y se perdía entero.
import { chromium, BASE } from './fixtures-app.mjs'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + extra : ''}`) }
const b = await chromium.launch()
const p = await b.newPage()
await p.addInitScript(() => { window.__FAKE_SESSION__ = 'u-1' })
await p.goto(`${BASE}/novedades`, { waitUntil: 'domcontentloaded' })
await p.waitForTimeout(1500)
const r = await p.evaluate(async () => {
  const g = await import('/js/gamification.js')
  const antes = (window.__RPCS__ || []).length
  await g.addXP('u-1', 1250).catch((e) => 'error ' + e.message)
  return (window.__RPCS__ || []).slice(antes).filter((x) => x.nombre === 'xp_sumar').map((x) => x.args.p_cuanto)
})
check('se manda en trozos de 500, 500 y 250', JSON.stringify(r) === '[500,500,250]', JSON.stringify(r))
check('ningún trozo pasa de 500', r.every((n) => n <= 500))
await b.close()
console.log(fails ? `\n❌ ${fails} fallos` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
