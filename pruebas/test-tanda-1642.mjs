// Tanda 1642 — Remates de la app: nada se sale con la letra grande, una pantalla vacía con un
// solo dibujo, sin iconos de imagen rota, y los dos temas se leen.
import { abrirApp, chromium } from './app-marco-fixture.mjs'
let fails = 0
const ck = (l, ok, x = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${ok ? '' : ' — ' + String(typeof x === 'object' ? JSON.stringify(x) : x).slice(0, 500)}`) }
const b = await chromium.launch()
const RUTAS = ['/', '/mi-coleccion', '/mi-coleccion?ver=album', '/cartas?set=sv08', '/foro', '/usuarios', '/aprender', '/cursos', '/torneos', '/mazos', '/novedades', '/tiendas']
const VE = `const W = w.innerWidth; const t = [...d.querySelectorAll('.bm > a')].map((a) => { const r = d.createRange(); r.selectNodeContents(a); return r.getBoundingClientRect() }); return { sobra: d.documentElement.scrollWidth - W, juntas: t.some((r, i) => i && r.width && r.left < t[i - 1].right + 1) }`
await Promise.all([0, 1].map(async (k) => {
  const p = await abrirApp(b, { quien: 'user-1', previo: () => document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = '21px' }) })
  const mal = []
  for (const r of RUTAS.filter((_, i) => i % 2 === k)) { await p.ir(r, 1500); const x = await p.D(VE); if (x.sobra > 1 || x.juntas) mal.push([r, x]) }
  ck(`letra grande (${k + 1} de 2): nada se sale ni se toca`, !mal.length, mal)
  ck('sin errores', !p.err.length, p.err)
}).concat((async () => {
  const p = await abrirApp(b, { quien: 'user-1', previo: () => localStorage.setItem('pokedoc-theme', 'light') })
  await p.ir('/guardados', 2500)
  const v = await p.D("const e = d.querySelector('.empty-state'); return e && { dos: w.getComputedStyle(e, '::before').content !== 'none', mascota: !!e.querySelector('[data-mascota]') }")
  ck('Guardados vacío: la mascota y nada más', v && v.mascota && !v.dos, v)
  await p.D("const i = d.createElement('img'); i.id = 'rota'; i.alt = 'texto'; i.src = '/no-existe-nunca.webp'; d.querySelector('main').append(i)"); await p.espera("d.querySelector('#rota.app-sin-foto')").catch(() => {})
  ck('una foto que no llega no enseña el icono roto', await p.D("return w.getComputedStyle(d.querySelector('#rota')).visibility === 'hidden'"))
  await p.D("d.querySelector('#rota').src = '/assets/app/entrada/sv035-199.webp'"); await p.espera("d.querySelector('#rota:not(.app-sin-foto)')").catch(() => {})
  ck('y si al final llega, se ve', await p.D("return w.getComputedStyle(d.querySelector('#rota')).visibility === 'visible'"))
  const claro = await p.D("const c = w.getComputedStyle(d.body); return [c.backgroundColor, c.color]")
  ck('en claro, fondo claro y letra oscura', /rgb\((2[0-9]{2}|255)/.test(claro[0]) && !/rgb\((2[0-9]{2}|255)/.test(claro[1]), claro)
})()))
await b.close()
console.log(fails ? `\n❌ ${fails} fallos` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
