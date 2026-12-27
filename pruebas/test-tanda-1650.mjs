// Tanda 1650 — En la app: tu copia se edita tocando y se guarda al darle a «Listo»
// (js/app-tocar.js), los filtros son tejas y la Pokédex va de tres en tres.
import { abrirApp, chromium } from './app-marco-fixture.mjs'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const ck = (l, ok, x = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${ok ? '' : ' — ' + String(typeof x === 'object' ? JSON.stringify(x) : x).slice(0, 500)}`) }
console.log('— Puro')
const { haCambiado, faltaLaNota } = await import(`${RAIZ}/js/app-tocar.js`)
ck('sin tocar nada no ha cambiado; con otro estado, sí', !haCambiado({ a: '1', b: '' }, { a: 1, b: null }) && haCambiado({ a: '1' }, { a: '2' }) && !haCambiado(null, { a: 1 }))
ck('una casa sin su nota no se puede guardar', faltaLaNota({ casa: 'PSA', nota: '' }) && !faltaLaNota({ casa: 'PSA', nota: '9' }) && !faltaLaNota({ casa: '', nota: '' }) && faltaLaNota({ casa: 'otra', libre: ' ' }) && !faltaLaNota({ casa: 'otra', libre: 'GMA 9' }))

const b = await chromium.launch()
const ABRIR = async (p) => {
  await p.ir('/cartas?set=sv08'); await p.espera("d.querySelector('.mc-bolsillo-enlace')"); await p.toca('.mc-bolsillo-enlace')
  await p.espera("d.getElementById('mcEditor')?.open && d.querySelector('.app-copia')"); await p.waitForTimeout(500)
  await p.toca('#mcEdEditar'); await p.espera("d.querySelector('.app-copia-listo')")
}
console.log('— La app')
await Promise.all([
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1' })
    await ABRIR(p); await p.waitForTimeout(600)
    let r = await p.D("const v = (s) => [...d.querySelectorAll(s)].filter((x) => x.getClientRects().length).length; const h = d.getElementById('mcEdCopiaBloque').getBoundingClientRect(), l = d.querySelector('.app-copia-listo').getBoundingClientRect(); const top = d.elementFromPoint(l.x + 40, l.y + 20); return { selects: v('#mcEdCopiaBloque select'), banderas: v('.app-copia-banderas button'), estados: v('.app-copia-estados button'), puesto: d.querySelector('.app-copia-estados [aria-checked=true]')?.textContent, dentro: l.bottom <= w.innerHeight + 1, encima: Boolean(top?.closest('.app-copia-listo')), pie: v('.app-ficha-pie'), ancho: d.getElementById('mcEdCopiaBloque').scrollWidth <= w.innerWidth }")
    ck('banderas y colores en vez de desplegables, con «Listo» a la vista y sin velo encima', !r.selects && r.banderas >= 5 && r.estados === 7 && r.puesto && r.dentro && r.encima && !r.pie && r.ancho, r)
    r = await p.D("const c = [...d.querySelectorAll('.app-copia button')].filter((x) => x.getClientRects().length).map((x) => [x.textContent.trim(), Math.round(x.getBoundingClientRect().width), Math.round(x.getBoundingClientRect().height)]); return c.filter(([, a, h]) => h < 44 || a < 40)")
    ck('todo lo que se toca mide 44 de alto', !r.length, r)
    // Espía lo que se guarda.
    await p.D("w.__cambios = []; const f = w.d; ['mcEdGradeoNota'].forEach((id) => d.getElementById(id).addEventListener('change', () => w.__cambios.push([...'x'].map(() => ({ idioma: d.getElementById('mcEdIdioma').value, estado: d.getElementById('mcEdEstado').value, casa: d.getElementById('mcEdGradeoCasa').value, nota: d.getElementById('mcEdGradeoNota').value, copias: d.getElementById('mcEdCantidad').value }))[0]), true))")
    await p.toca('.app-copia [data-g=idioma][data-v=en]'); await p.toca('.app-copia [data-g=estado][data-v=EX]'); await p.toca('.app-copia [data-paso=cantidad][data-n="1"]')
    await p.toca('.app-copia [data-g=casa][data-v=PSA]')
    r = await p.D("const l = d.querySelector('.app-copia-listo'); return { listo: l.disabled, texto: l.textContent, sinGuardar: w.__cambios.length, campo: d.getElementById('mcEdEstado').value }")
    ck('antes de «Listo» no se toca nada de la página, y sin nota no deja', r.listo && /nota/.test(r.texto) && r.sinGuardar === 0 && r.campo !== 'EX', r)
    await p.toca('.app-copia [data-g=nota][data-v="9"]'); await p.toca('.app-copia-listo'); await p.waitForTimeout(900)
    r = await p.D("return { c: w.__cambios, cerrada: d.getElementById('mcEdCopiaBloque').classList.contains('hidden'), tienes: d.getElementById('mcEdTienes').textContent, chapas: d.getElementById('mcEdCopiaChapas').textContent }")
    ck('«Listo» guarda todo de una vez y cierra', r.c.length === 1 && r.c[0].idioma === 'en' && r.c[0].estado === 'EX' && r.c[0].casa === 'PSA' && r.c[0].nota === '9' && r.c[0].copias === '3' && r.cerrada && /3/.test(r.tienes) && /PSA/.test(r.chapas), r)
    // Se vuelve a abrir con lo guardado y salir sin «Listo» no cambia nada.
    await p.toca('#mcEdEditar'); await p.waitForTimeout(400)
    r = await p.D("return ['idioma', 'estado', 'casa', 'nota'].map((g) => d.querySelector(`.app-copia [data-g=${g}][aria-checked=true]`)?.dataset.v)")
    ck('al volver a abrirla está lo guardado', r.join() === 'en,EX,PSA,9', r)
    await p.toca('.app-copia [data-g=estado][data-v=PO]'); await p.toca('#mcEdSubvelo'); await p.waitForTimeout(900)
    r = await p.D("return { cerrada: d.getElementById('mcEdCopiaBloque').classList.contains('hidden'), n: w.__cambios.length, chapas: d.getElementById('mcEdCopiaChapas').textContent, aviso: d.body.textContent.includes('Sin guardar') }")
    ck('salir sin «Listo» no guarda, y lo dice', r.cerrada && r.n === 1 && !/PO/.test(r.chapas) && r.aviso, r)
    // Separar una: pasa a editar la nueva.
    await p.toca('#mcEdEditar'); await p.waitForTimeout(300); await p.toca('.app-copia [data-hace=separar]'); await p.waitForTimeout(1200)
    r = await p.D("return { abierta: !d.getElementById('mcEdCopiaBloque').classList.contains('hidden'), copias: d.querySelector('.app-copia-paso output')?.textContent, otras: d.querySelectorAll('.app-copia-otras > *').length }")
    ck('«Sepárala» abre la nueva, de una copia', r.abierta && r.copias === '1', r)
    ck('sin errores (tu copia)', !p.err.length, p.err)
  })(),
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1' })
    for (const [u, que] of [['/cartas?set=sv08', 'expansión'], ['/mi-coleccion?ver=mercado', 'Mercado'], ['/mi-coleccion?ver=buscar', 'Buscar']]) {
      await p.ir(u); await p.espera("[...d.querySelectorAll('[data-todo]')].some((x) => x.getClientRects().length)")
      await p.D("[...d.querySelectorAll('[data-todo]')].find((x) => x.getClientRects().length).click()"); await p.waitForTimeout(700)
      const r = await p.D(`const q = d.querySelector('dialog[open]'), vis = (x) => x.getClientRects().length > 0; const mide = (s) => [...q.querySelectorAll(s)].filter(vis).map((x) => x.getBoundingClientRect())
        const tejas = mide('[data-hoja=mostrar] button, [data-hoja=rareza] button'), en = mide('[data-hoja=energia] img')
        return { fila: tejas.filter((t) => Math.abs(t.top - tejas[0].top) < 2).length, alto: Math.min(...tejas.map((t) => t.height)), en: en[0]?.width, casillas: mide('.mc-seg-casilla').length, sobra: q.scrollWidth > q.clientWidth + 1, texto: q.textContent.includes('Las que tengo') }`)
      ck(`${que}: tejas en fila, sin renglones ni casillas`, r.fila >= (que === 'expansión' ? 1 : 2) && r.alto >= 72 && !r.casillas && !r.sobra && !r.texto && (que === 'Mercado' || r.en === 44), r)
      await p.D("d.querySelector('dialog[open]').close()")
    }
    await p.ir('/cartas?set=sv08'); await p.espera("[...d.querySelectorAll('[data-todo]')].some((x) => x.getClientRects().length)"); await p.D("[...d.querySelectorAll('[data-todo]')].find((x) => x.getClientRects().length).click()"); await p.waitForTimeout(500)
    const antes = await p.D("return d.querySelector('dialog[open] .mc-panel-pie .btn-primary').textContent.trim()")
    await p.toca('dialog[open] [data-hoja=rareza] .mc-seg-lista button'); await p.waitForTimeout(500)
    ck('al tocar una teja, el botón dice cuántas quedan', antes !== await p.D("return d.querySelector('dialog[open] .mc-panel-pie .btn-primary').textContent.trim()"), antes)
    ck('sin errores (filtros)', !p.err.length, p.err)
  })(),
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1' })
    await p.ir('/mi-coleccion?ver=pokedex'); await p.espera("d.querySelector('.pdx-especie.tengo') && d.querySelector('.app-dex-region strong')?.textContent")
    let r = await p.D("const f = [...d.querySelectorAll('.pdx-especie')].slice(0, 6).map((x) => Math.round(x.getBoundingClientRect().top)); return { porFila: f.filter((y) => y === f[0]).length, region: d.querySelector('.app-dex-region strong').textContent, cuenta: d.querySelector('.app-dex-region small').textContent, arte: (({ src, dataset }) => src + dataset.respaldos)(d.querySelector('.pdx-especie.tengo .pdx-sprite img')), buscador: d.querySelector('#mcPdxBuscar').getClientRects().length, ancho: d.documentElement.scrollWidth <= w.innerWidth, sombras: JSON.parse(w.localStorage.getItem('pd-dex-sombras')).length, enciende: d.querySelectorAll('.app-enciende').length }")
    ck('de tres en tres, con la región y su anillo arriba', r.porFila === 3 && r.region === 'Kanto' && /^\d+ de 151 Pokémon$/.test(r.cuenta) && /official-artwork/.test(r.arte) && !r.buscador && r.ancho, r)
    ck('la primera vez se apuntan las sombras, sin encender nada', r.sombras > 100 && r.enciende === 0, r)
    await p.toca('.app-dex-region'); await p.waitForTimeout(300)
    ck('la región se cambia tocándola', await p.D("return d.getElementById('mcPdxRegionHoja').open"))
    await p.toca('[data-pdx-region="1"]'); await p.waitForTimeout(500)
    r = await p.D("return { arriba: d.querySelector('.app-dex-region strong').textContent, enciende: d.querySelectorAll('.app-enciende').length }")
    ck('y arriba sale la nueva, sin encender los que ya tenías', r.arriba === 'Johto' && !r.enciende, r)
    await p.toca('.app-dex-cab [data-hace=filtrar]'); await p.waitForTimeout(500)
    ck('el catálogo va dentro de los filtros', await p.D("return Boolean(d.querySelector('dialog[open] .app-dex-catalogo [data-vista=ja]')?.getClientRects().length)"))
    await p.D("d.querySelector('dialog[open]').close()"); await p.toca('.app-dex-cab [data-hace=buscar]')
    await p.D("const c = d.getElementById('mcPdxBuscar'); c.value = 'charizard'; c.dispatchEvent(new w.Event('input', { bubbles: true }))"); await p.waitForTimeout(500)
    r = await p.D("return { n: d.querySelectorAll('.pdx-especie').length, arriba: d.querySelector('.app-dex-region strong').textContent }")
    ck('la lupa saca el buscador y busca en toda la Pokédex', r.n >= 1 && r.n < 5 && r.arriba === 'Toda la Pokédex', r)
    // Uno que se consigue después se enciende.
    await p.D("w.localStorage.setItem('pd-dex-sombras', '[1, 6]')"); await p.ir('/mi-coleccion?ver=pokedex&otra=1'); await p.espera("d.querySelector('.pdx-especie.tengo')")
    ck('uno nuevo se enciende', await p.D("return d.querySelectorAll('.pdx-especie.app-enciende').length") > 0)
    ck('sin errores (Pokédex)', !p.err.length, p.err)
  })(),
])
await b.close()
console.log(fails ? `\n❌ ${fails} fallos` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
