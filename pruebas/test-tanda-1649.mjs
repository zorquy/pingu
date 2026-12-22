// Tanda 1649 — En la app: escribir en blanco (js/app-escribir.js), las cifras que solo cuentan
// si cambian (js/contar.js) y la barra con dos toques (js/app-marco.js).
import { abrirApp, chromium } from './app-marco-fixture.mjs'
let fails = 0
const ck = (l, ok, x = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${ok ? '' : ' — ' + String(typeof x === 'object' ? JSON.stringify(x) : x).slice(0, 400)}`) }
const b = await chromium.launch()
console.log('— La app')
await Promise.all([
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1' })
    await p.ir('/editor-guia'); await p.espera("d.querySelector('.app-esc-titulo') && d.querySelectorAll('.rte-tools button').length && d.getElementById('mgCategory').options.length")
    let r = await p.D("const c = (s) => d.querySelector(s).getBoundingClientRect(), v = (s) => d.querySelector(s)?.getClientRects().length || 0; return { orden: c('.app-esc-portada').bottom <= c('.app-esc-titulo').top && c('.app-esc-titulo').bottom <= c('#refRteSurface').top + 1, letra: parseFloat(w.getComputedStyle(d.querySelector('.app-esc-titulo')).fontSize), formulario: ['#editorTabs', '#mgCategory', '#mgLevel', '.editor-panel'].filter((s) => v(s)), barra: Math.round(w.innerHeight - c('.rte-toolbar').bottom), alto: c('.rte-toolbar').height, primero: c('[data-action=image]').left < 60, ancho: d.documentElement.scrollWidth <= w.innerWidth }")
    ck('portada, título y texto; el formulario no se ve y la barra va abajo', r.orden && r.letra >= 30 && !r.formulario.length && r.barra === 0 && r.alto < 90 && r.primero && r.ancho, r)
    await p.D("const t = d.querySelector('.app-esc-titulo'); t.focus(); t.value = 'Cómo montar\\ntu primer mazo'; t.dispatchEvent(new w.Event('input', { bubbles: true })); const s = d.getElementById('refRteSurface'); s.innerHTML = '<p>Sesenta cartas y un plan.</p>'; s.dispatchEvent(new w.Event('input', { bubbles: true }))")
    ck('el título llega al campo de siempre, en una línea', await p.D("return d.getElementById('mgTitle').value === 'Cómo montar tu primer mazo'"), await p.D("return d.getElementById('mgTitle').value"))
    await p.toca('.app-esc-publicar'); await p.waitForTimeout(400)
    r = await p.D("const h = d.querySelector('.app-esc-hoja'), v = (s) => h.querySelector(s)?.getClientRects().length || 0; return { abierta: h.open, tiene: ['#mgCategory', '#mgLevel', '#mgDescription', '#btnSubmit', '#btnSaveDraft', '.app-esc-curso'].filter((s) => !v(s)), sobra: ['#mgTitle', '#btnUploadCoverImage', '#mgKind', '#mgFirmaCampo'].filter((s) => v(s)) }")
    ck('«Publicar» pide lo demás', r.abierta && !r.tiene.length && !r.sobra.length, r)
    await p.toca('.app-esc-curso'); await p.waitForTimeout(300)
    r = await p.D("const v = (s) => d.querySelector(s)?.getClientRects().length || 0; return { hoja: d.querySelector('.app-esc-hoja').open, curso: v('#courseSection'), anadir: v('#btnAddCourseBlock'), barra: v('.rte-toolbar') }")
    ck('el curso, en su pantalla y ya abierto (hay texto)', !r.hoja && r.curso && r.anadir && !r.barra, r)
    await p.toca('.app-esc-vuelta'); await p.waitForTimeout(200)
    ck('y se vuelve a la guía', await p.D("return d.querySelector('.app-esc-titulo').getClientRects().length > 0 && !d.getElementById('courseSection').getClientRects().length"))
    await p.toca('.app-esc-publicar'); await p.toca('#btnSaveDraft'); await p.espera("/perfil/.test(w.location.pathname)").catch(() => {})
    ck('«Guardar borrador» guarda y lleva al perfil', await p.D("return /perfil/.test(w.location.pathname)"), await p.D('return w.location.href'))
    ck('sin errores (escribir)', !p.err.length, p.err)
  })(),
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1' })
    const r = await p.D("return (async () => { const { calcularCifra } = await w.eval(\"import('/js/contar.js')\"); const e = d.createElement('b'); e.id = 'prueba1649'; d.body.append(e); calcularCifra(e, '531'); const primera = 'calculando' in e.dataset; await new Promise((ok) => w.setTimeout(ok, 1300)); calcularCifra(e, '531'); const igual = 'calculando' in e.dataset; calcularCifra(e, '540'); const otra = 'calculando' in e.dataset; await new Promise((ok) => w.setTimeout(ok, 1300)); return { primera, igual, otra, texto: e.textContent } })()")
    ck('una cifra cuenta la primera vez y cuando cambia, no si sigue igual', r.primera && !r.igual && r.otra && r.texto === '540', r)
    await p.evaluate(() => PokeDocMarco.irA('Comunidad')); await p.waitForTimeout(1500)
    await p.D("d.body.style.minHeight = '3000px'; w.scrollTo(0, 900)"); await p.waitForTimeout(200)
    await p.D("[...d.querySelectorAll('.bm > a')].find((a) => /Comunidad/.test(a.textContent)).click()"); await p.waitForTimeout(900)
    const arriba = await p.D('return w.scrollY')
    await p.D("[...d.querySelectorAll('.bm > a')].find((a) => /Comunidad/.test(a.textContent)).click()"); await p.waitForTimeout(1200)
    const busca = await p.D("return { ruta: w.location.pathname, campo: d.activeElement?.tagName }")
    ck('la barra: el primer toque sube, el segundo abre el buscador', arriba === 0 && (busca.campo === 'INPUT' || /buscar/.test(busca.ruta)), { arriba, busca })
    ck('sin errores (barra y cifras)', !p.err.length, p.err)
  })(),
])
await b.close()
console.log(fails ? `\n❌ ${fails} fallos` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
