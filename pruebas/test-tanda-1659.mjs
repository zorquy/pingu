// Tanda 1659 — En la app: proponer un cambio con dos montones en grande y lo que ganas en medio, una
// tienda con lo que tiene de tu lista y las cartas de dos en dos, y el perfil de otra persona
// empezando por vuestro cruce (js/app-tratos.js).
import { readFileSync } from 'node:fs'
import { abrirApp, chromium } from './app-marco-fixture.mjs'
let fails = 0
const ck = (l, ok, x = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${ok ? '' : ' — ' + String(typeof x === 'object' ? JSON.stringify(x) : x).slice(0, 500)}`) }
const conCruce = eval(readFileSync(new URL('./test-tanda-1636.mjs', import.meta.url), 'utf8').match(/^const conCruce = (.*)$/m)[1])
const tienda = () => {
  const T = { id: 'tienda-1', username: 'rincon', display_name: 'El Rincón', tipo: 'tienda', avatar_url: null }
  if (window.__FAKE_PERFILES__) window.__FAKE_PERFILES__.push(T)
  window.__FAKE_FILAS__ = { ...(window.__FAKE_FILAS__ || {}), tiendas: [{ user_id: 'tienda-1', ciudad: 'Bilbao', direccion: 'Calle Ercilla 12', precio_visible: true }] }
  const N = [[1, 'Charizard ex', 189], [3, 'Gardevoir ex', 24], [4, 'e-Nigma', 1.5], [6, 'Lugia V', 32], [7, 'Giratina VSTAR', 11], [13, 'Terapagos ex', 8], [14, 'Ogerpon ex', 6.5], [15, 'Fezandipiti ex', 4]]
  const F = N.map(([n, nombre, precio], i) => ({ id: 'e' + i, card_id: 'sv08-' + n, market: 'WEST', product_id: null, nombre, set_id: 'sv08', numero: String(n), idioma: i % 3 ? 'es' : 'en', estado: 'NM', variante: 'normal', gradeo: null, unidades: 1 + (i % 2), precio, de_tu_lista: n > 12 }))
  window.__RPC_RESPUESTAS__ = { ...(window.__RPC_RESPUESTAS__ || {}), tienda_escaparate: (a) => { const f = a.p_filtros || {}; const L = F.filter((x) => (!f.carta || x.card_id === f.carta) && (!f.lista || x.de_tu_lista)); return { total: L.length, en_escaparate: F.length, precios: true, de_tu_lista: 3, facetas: { catalogo: { WEST: 8 }, idioma: { es: 5, en: 3 }, sets: { sv08: 8 } }, filas: L } } }
}
const b = await chromium.launch()
await Promise.all([
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1', previo: conCruce })
    const r = await p.evaluate(async () => { const { balanceDe, importe } = await PokeDocMarco.tarjeta.f.contentWindow.eval("import('/js/app-tratos.js')"); return { i: importe('1.234,50 €'), nada: importe(''), g: balanceDe(17.76, 0.5), j: balanceDe(20, 19.8), p: balanceDe(5, 12), s: balanceDe(null, 3) } })
    ck('lo que ganas, lo que pones y lo que cuadra', r.i === 1234.5 && r.nada === null && /^Ganas 17,26/.test(r.g.texto) && r.j.clase === 'justo' && /^Le das 7,00.*de más$/.test(r.p.texto) && r.s === null, r)
    await p.ir('/usuario/Misty', 2500); await p.espera("d.querySelector('#pcCruce .perfil-cruce-mini')")
    const f = await p.D("const c = d.getElementById('pcCruce').getBoundingClientRect(), t = d.getElementById('perfilTrueque').getBoundingClientRect(); return { h: d.querySelector('#pcCruce h2').textContent, antes: c.top < t.top && c.top >= d.querySelector('.profile-hero').getBoundingClientRect().bottom - 30, ancho: c.width === w.innerWidth, botones: [...d.querySelectorAll('.perfil-cruce-acciones > *')].filter((x) => x.offsetHeight).map((x) => x.textContent.trim()).join(), repe: d.querySelector('.pt-comun')?.offsetHeight || 0 }")
    ck('el perfil de otra persona empieza por vuestro cruce, con un botón', /^Os cuadran? \d+ cartas?$/.test(f.h) && f.antes && f.ancho && f.botones === 'Proponer cambio' && !f.repe, f)
    await p.toca('[data-cruce-proponer]'); await p.espera("d.getElementById('cpDialogo')?.open && d.querySelectorAll('.cp-tira-carta').length > 1"); await p.waitForTimeout(700)
    const g = await p.D("const x = (s) => d.querySelector(s).getBoundingClientRect(), D = x('#cpDialogo'); const L = [...d.querySelectorAll('.cp-tira-carta')].map((c) => c.getBoundingClientRect()); return { llena: D.top === 0 && D.height === w.innerHeight && D.width === w.innerWidth, t: d.getElementById('cpTitulo').textContent, alto: Math.min(...L.map((r) => r.height)), dentro: L.every((r) => r.right <= w.innerWidth && r.left >= 0), dice: d.querySelector('.cp-cruz').textContent.trim(), sig: x('#cpSiguiente').bottom <= w.innerHeight, scroll: d.getElementById('cpCuerpo').scrollHeight - d.getElementById('cpCuerpo').clientHeight }")
    ck('proponer, a pantalla completa y sin bajar', g.llena && / y tú$/.test(g.t) && g.sig && g.scroll < 4, g)
    ck('las cartas en grande y el balance en medio', g.alto >= 130 && g.dentro && /Ganas|cuadra|de más/.test(g.dice), g)
    await p.toca('[data-cp-carta]'); await p.waitForTimeout(400)
    ck('el precio de una carta cabe', await p.D("return [...d.querySelectorAll('.cp-carta-hoja *')].every((x) => x.getBoundingClientRect().right <= w.innerWidth + 1)"))
    ck('sin errores (cruce y proponer)', !p.err.length, p.err)
  })(),
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1', previo: tienda })
    await p.ir('/tiendas/rincon', 1500); await p.espera("d.querySelectorAll('.pt-carta').length > 3 && d.querySelector('.pt-tuyas-icono img')")
    const r = await p.D("const L = [...d.querySelectorAll('.pt-rejilla .pt-foto')].map((x) => x.getBoundingClientRect()); const pr = d.querySelector('.pt-precio'); return { h: d.querySelector('.pt-quien h1').offsetHeight, sub: d.querySelector('.pt-quien-texto small').textContent, lista: d.querySelector('.pt-tuyas').innerText.replace(/\\s+/g, ' '), ancho: L[0].width, dos: Math.abs(L[0].top - L[1].top) < 2 && L[2].top > L[0].bottom, letra: parseFloat(w.getComputedStyle(pr).fontSize), escribir: d.querySelector('.pt-botones a').offsetHeight, sobra: [...d.querySelectorAll('.pt-interesa')].filter((x) => x.offsetHeight).length, desborda: d.documentElement.scrollWidth > w.innerWidth }")
    ck('la tienda: quién es, dónde y escribirle', r.h > 0 && r.sub === 'Bilbao · Calle Ercilla 12' && r.escribir >= 44, r)
    ck('lo que tiene de tu lista, con lo que cuesta', /Tiene 3 de tu lista/.test(r.lista) && /18,50/.test(r.lista), r)
    ck('las cartas, de dos en dos y con el precio en grande', r.dos && r.ancho > 150 && r.letra >= 20 && !r.sobra && !r.desborda, r)
    ck('sin errores (tienda)', !p.err.length, p.err)
  })(),
])
await b.close()
console.log(fails ? `\n❌ ${fails} fallos` : '\n✅ Todo bien')
process.exit(fails ? 1 : 0)
