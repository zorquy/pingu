import { chromium, contexto, BASE } from './fixtures-app.mjs'
const b = await chromium.launch()
const ctx = await contexto(b, true, 'user-1')
for (const r of ['/', '/retos']) {
  const p = await ctx.newPage()
  await p.goto(`${BASE}${r}`, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(2500)
  console.log(r, await p.evaluate(() => {
    const at = (x, y) => { const e = document.elementFromPoint(x, y); const out = []; let n = e; for (let i = 0; i < 6 && n; i++, n = n.parentElement) out.push(n.tagName.toLowerCase() + (n.id ? '#' + n.id : '') + (n.className && typeof n.className === 'string' ? '.' + n.className.trim().split(/\s+/).slice(0, 3).join('.') : '')); return out.join(' < ') }
    const mayus = [...document.querySelectorAll('main *')].filter((e) => getComputedStyle(e).textTransform === 'uppercase' && e.childElementCount === 0 && e.textContent.trim()).slice(0, 12).map((e) => e.className + ':' + e.textContent.trim().slice(0, 20))
    return { pildora: at(100, 572), b1: at(60, 330), b2: at(200, 330), b3: at(150, 260), mayus }
  }))
  await p.close()
}
await b.close()
