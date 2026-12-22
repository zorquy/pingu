// Tanda 1644 — Abrir al momento con lo de la fila tocada, hojas a media altura, fotos de
// antemano y las pistas de los gestos, una vez.
import { abrirApp, chromium } from './app-marco-fixture.mjs'
let fails = 0
const ck = (l, ok, x = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${ok ? '' : ' — ' + String(typeof x === 'object' ? JSON.stringify(x) : x).slice(0, 500)}`) }
const b = await chromium.launch()
// Se retiene la «llena» para medir la vista previa y, después, la página de verdad.
const ABRE = async ([sel]) => {
  const M = PokeDocMarco, d = M.tarjeta.f.contentDocument, lle = M.estaLlena
  M.estaLlena = function (t) { return t.__ya ? lle.call(this, t) : false }
  let a = sel && [...d.querySelectorAll(sel)].find((x) => x.getClientRects().length)
  if (!sel) { a = d.createElement('a'); a.href = '/carta/charizard-ex-sv08-1'; a.setAttribute('aria-label', 'Charizard ex (1)'); a.innerHTML = '<img src="/assets/app/entrada/sv035-199.webp">'; d.querySelector('main').prepend(a); await a.querySelector('img').decode() }
  a.click()
  await new Promise((r) => setTimeout(r, 1000))
  const t = M.tarjeta, h = t.el.querySelector('.pv h1'), r = h?.getBoundingClientRect(), arte = t.el.querySelector('.pv-arte')
  const antes = { texto: h?.textContent, top: r?.top, left: r?.left, letra: h && getComputedStyle(h).fontSize, fondo: arte && getComputedStyle(arte).background.slice(0, 60), tapa: getComputedStyle(t.f).opacity }
  t.__ya = true
  await new Promise((r) => setTimeout(r, 3200))
  const H = [...t.f.contentDocument.querySelectorAll('main h1')].find((x) => x.offsetHeight > 5), q = H?.getBoundingClientRect()
  return { antes, luego: { texto: H?.textContent.trim(), top: q?.top, left: q?.left, letra: H && getComputedStyle(H).fontSize, opacidad: getComputedStyle(t.f).opacity, previa: getComputedStyle(t.el.querySelector('.tj-espera')).visibility } }
}
await Promise.all([
  ...[['una guía', '/aprender', '.guia-fila'], ['un tema', '/foro', 'a[href*="/tema/"]'], ['una noticia', '/noticias', '.noticia-titular'], ['una persona', '/usuarios', 'a.banda-s-puesto, main a[href*="/usuario/"]'], ['una carta', '/foro', null]].map(async ([n, u, sel]) => {
    const p = await abrirApp(b, { quien: 'user-1' })
    await p.ir(u, 800); if (sel) await p.espera(`[...d.querySelectorAll('${sel}')].some((x) => x.getClientRects().length)`)
    const r = await p.evaluate(ABRE, [sel])
    ck(`${n}: entra con su título y la página lo pone en el mismo sitio`, r.antes.texto && r.luego.texto?.includes(r.antes.texto) && Math.abs(r.antes.top - r.luego.top) < 14 && r.antes.letra === r.luego.letra, r)
    ck(`${n}: la página tapa la vista previa cuando está llena`, r.antes.tapa === '0' && r.luego.opacidad === '1' && r.luego.previa === 'hidden', r)
    ck(`${n}: sin errores`, !p.err.length, p.err)
  }),
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1' })
    await p.ir('/cartas?set=sv08'); await p.espera("d.querySelector('.mc-bolsillo-enlace')")
    await p.espera("d.querySelector('.app-pista')").catch(() => {})
    ck('la pista de las cartas sale', /Mantén pulsada/.test(await p.D("return d.querySelector('.app-pista')?.textContent || ''")))
    ck('y se apunta para no volver', await p.D("return JSON.parse(w.localStorage.getItem('pd-app-pistas')).includes('carta')"))
    await p.D("d.querySelector('#mcAlbumFiltros [data-todo]').click()"); await p.waitForTimeout(700)
    const A = "const h = d.querySelector('#mcAlbumPanelFiltros'); return h.getBoundingClientRect().height / w.innerHeight"
    const media = await p.D(A)
    await p.D("const e = d.querySelector('#mcAlbumPanelFiltros .mc-panel-cuerpo h3'); const T = (t, y) => { const o = new w.Touch({ identifier: 1, target: e, clientX: 100, clientY: y }); e.dispatchEvent(new w.TouchEvent(t, { bubbles: true, cancelable: true, touches: [o], changedTouches: [o] })) }; T('touchstart', 600); T('touchmove', 560)"); await p.waitForTimeout(600)
    const entera = await p.D(A)
    ck('los filtros suben a media altura y, al tirar, enteros', media > 0.5 && media < 0.63 && entera > 0.82, { media, entera })
    ck('sin errores', !p.err.length, p.err)
  })(),
])
await b.close()
console.log(fails ? `\n❌ ${fails} fallos` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
