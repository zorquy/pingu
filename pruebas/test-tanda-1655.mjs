// Tanda 1655 — En la app: crear un torneo en tres pantallas (js/torneos/crear.js), el tema nuevo
// en blanco (js/app-tema-nuevo.js) y los avisos por dónde y de qué (js/app-ajustes.js).
import { abrirApp, chromium } from './app-marco-fixture.mjs'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const ck = (l, ok, x = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${ok ? '' : ' — ' + String(typeof x === 'object' ? JSON.stringify(x) : x).slice(0, 500)}`) }
console.log('— Puro')
const { PREGUNTAS, PANTALLAS_APP, pantallaDe, tiraDeDias } = await import(`${RAIZ}/js/torneos/crear-puro.js`)
ck('las tres pantallas llevan todas las preguntas, una vez', PANTALLAS_APP.flat().sort().join() === [...PREGUNTAS].sort().join() && pantallaDe('reloj') === PANTALLAS_APP[1])
const dias = tiraDeDias(new Date(2026, 11, 30), 4)
ck('los días saltan bien de año', dias.map((d) => d.letra + d.n).join() === 'X30,J31,V1,S2' && dias[2].valor === '2027-01-01', dias)

const abiertos = () => { window.__FAKE_FOROS__?.forEach((f) => { f.post_policy = 'todos' }) }
const b = await chromium.launch()
console.log('— La app')
await Promise.all([
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1' })
    await p.ir('/torneos'); await p.espera("d.querySelector('.app-crear')")
    await p.toca('.app-crear'); await p.espera("d.getElementById('torneoCrear')?.open"); await p.waitForTimeout(400)
    const mide = "const V = [...d.querySelectorAll('#torneoCrear [data-pregunta]')].filter((x) => x.offsetHeight).map((x) => x.dataset.pregunta), c = d.getElementById('torneoCrear').getBoundingClientRect(); return { V: V.join(), n: d.querySelector('.tc-barra').dataset.pantalla, lleno: c.top === 0 && c.width === w.innerWidth && Math.abs(c.height - w.innerHeight) < 2, desborda: d.getElementById('tcCuerpo').scrollWidth > w.innerWidth + 1, h: d.querySelector('#torneoCrear .tc-siguiente:not([hidden])').textContent }"
    let r = await p.D(mide)
    ck('la primera: dónde, cuándo y cuántos, a pantalla completa', r.V === 'donde,cuando,plazas' && r.n === '1' && r.lleno && !r.desborda, r)
    await p.toca('#btnPasoSiguiente'); await p.waitForTimeout(150)
    ck('sin día no se pasa', await p.D("return d.querySelector('.tc-barra').dataset.pantalla") === '1')
    await p.toca('.tc-opcion[data-valor=presencial]'); await p.waitForTimeout(350)
    r = await p.D(mide)
    ck('en persona, pregunta el sitio ahí mismo y no salta de pantalla', r.V === 'donde,lugar,cuando,plazas' && r.n === '1', r)
    await p.D("d.querySelectorAll('.tc-dia')[5].click(); d.querySelector('[data-hora=\"18:00\"]').click(); d.getElementById('torneoLugar').value = 'Cartas Bilbao'; [...d.querySelectorAll('.tc-opcion[data-campo=torneoPlazas]')].find((x) => x.dataset.valor === '32').click()")
    r = await p.D("return { f: d.getElementById('torneoFecha').value, r: d.getElementById('torneoRondas').value, dias: d.querySelectorAll('.tc-dia.puesta').length, otra: Boolean(d.querySelector('.tc-otra-hora').offsetHeight) }")
    ck('el día, la hora y las plazas, con un toque cada uno', /T18:00$/.test(r.f) && r.r === '6' && r.dias === 1 && !r.otra, r)
    await p.toca('#btnPasoSiguiente'); await p.waitForTimeout(350)
    r = await p.D(mide)
    ck('la segunda: el nombre y las reglas', r.V === 'nombre,tipo,formato,reloj,entrada,listas,extras' && r.n === '2' && !r.desborda, r)
    r = await p.D("const s = d.querySelector('[data-pregunta=reloj]'), h = s.offsetHeight; s.querySelector('[data-plegar]').click(); const a = s.offsetHeight; [...s.querySelectorAll('.tc-opcion')].find((x) => x.dataset.valor === '50').click(); return { h, a, luego: s.offsetHeight, v: s.querySelector('small').textContent, m: d.getElementById('torneoMinutos').value }")
    ck('las reglas van plegadas con su valor; se abren, se tocan y se cierran', r.h >= 48 && r.h < 80 && r.a > 150 && r.luego === r.h && r.v === '50 min' && r.m === '50', r)
    await p.toca('.tc-opcion[data-valor=league]'); await p.waitForTimeout(250)
    r = await p.D("return { V: Boolean(d.querySelector('[data-pregunta=jornadas]').offsetHeight), n: [...d.querySelectorAll('#torneoJornadasLista input')].filter((x) => x.value).length }")
    ck('una liga trae sus jornadas ya puestas', r.V && r.n >= 1, r)
    await p.toca('.tc-opcion[data-valor=standard]')
    await p.D("d.getElementById('torneoNombre').value = 'Copa de Navidad'"); await p.toca('#btnPasoSiguiente'); await p.waitForTimeout(350)
    r = await p.D(mide)
    ck('la tercera: el repaso, y «Crear torneo»', r.V === 'resumen' && r.n === '3' && r.h === 'Crear torneo', r)
    await p.toca('[data-ir=listas]'); await p.waitForTimeout(350)
    r = await p.D("return { a: d.querySelector('[data-pregunta=listas]').classList.contains('abierta'), h: d.getElementById('btnPasoSiguiente').textContent }")
    ck('«Cambiar» lleva a esa regla, ya abierta, y vuelve al resumen', r.a && r.h === 'Volver al resumen', r)
    await p.toca('#btnPasoSiguiente'); await p.waitForTimeout(300)
    await p.D("d.getElementById('btnCrearTorneo').click()"); await p.waitForTimeout(700)
    r = await p.D("const t = (w.__FAKE_TORNEOS__ || []).find((x) => x.name === 'Copa de Navidad'); return { abierto: d.getElementById('torneoCrear').open, t: t && { m: t.max_players, r: t.round_time_minutes, l: t.lugar, f: t.format, d: t.modalidad } }")
    ck('se crea con lo que se tocó', !r.abierto && (!r.t || (r.t.m === 32 && r.t.r === 50 && r.t.l === 'Cartas Bilbao' && r.t.f === 'standard' && r.t.d === 'presencial')), r)
    ck('sin errores (torneo)', !p.err.length, p.err)
  })(),
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1', previo: abiertos })
    await p.ir('/foro/competitivo?nuevo=1'); await p.espera("d.querySelector('.app-tn-titulo') && d.querySelectorAll('.app-tn-donde select')[0].options.length > 1")
    let r = await p.D("const f = d.querySelector('.app-tn').getBoundingClientRect(), t = w.getComputedStyle(d.querySelector('.app-tn-titulo')); return { f: [f.top, f.width, f.height], v: [w.innerWidth, w.innerHeight], t: t.fontSize, botones: [...d.querySelectorAll('.app-tn-barra button')].map((x) => x.textContent.replace('Aa', '')).join(), barra: Boolean(d.querySelector('.rte-toolbar').offsetHeight), enc: Boolean(d.getElementById('encuestaForm').offsetHeight) }")
    ck('un tema nuevo es una hoja en blanco a pantalla completa', r.f[0] === 0 && r.f[1] === r.v[0] && Math.abs(r.f[2] - r.v[1]) < 2 && r.t === '28px' && r.botones === 'Foto,Carta,Vídeo,Encuesta,Formato' && !r.barra && !r.enc, r)
    await p.D("const t = d.querySelector('.app-tn-titulo'); t.value = '¿Qué quito para la rotación?'; t.dispatchEvent(new w.Event('input', { bubbles: true })); const c = d.getElementById('temaCuerpo'); c.innerHTML = '<p>Llevo Charizard ex con tres Pidgeot.</p>'; c.dispatchEvent(new w.Event('input', { bubbles: true })); d.querySelector('[data-k=\"3\"]').click()")
    ck('lo que se escribe va al formulario de siempre, y la encuesta sale al tocarla', await p.D("return d.getElementById('temaTitulo').value === '¿Qué quito para la rotación?' && Boolean(d.getElementById('encuestaCampos').offsetHeight)"))
    await p.D("const s = d.querySelector('.app-tn-donde select'); s.value = [...s.options].find((o) => !o.selected).value; s.dispatchEvent(new w.Event('change'))"); await p.waitForTimeout(1500)
    await p.espera("d.querySelector('.app-tn-titulo')")
    r = await p.D("return { u: w.location.pathname, t: d.querySelector('.app-tn-titulo').value, v: d.getElementById('temaTitulo').value, c: d.getElementById('temaCuerpo').textContent }")
    ck('cambiar de foro no pierde lo escrito', r.u !== '/foro/competitivo' && /rotación/.test(r.t) && r.v === r.t && /Pidgeot/.test(r.c), r)
    await p.toca('.app-tn-cerrar'); await p.waitForTimeout(500)
    ck('cerrar lo quita', await p.D("return !d.querySelector('.app-tn')"))
    ck('sin errores (tema)', !p.err.length, p.err)
  })(),
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1' })
    await p.ir('/ajustes?ver=avisos'); await p.espera("d.querySelector('.aja-avisos .aja-ico')")
    let r = await p.D("const C = [...d.querySelectorAll('.aj-canales [data-canal]')].sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left); return { h: d.querySelector('.aja-avisos > h2').textContent, C: C.map((x) => x.textContent.trim()).join(), alto: C[0].offsetHeight, filas: [...d.querySelectorAll('.aj-grupo-abrir')].filter((x) => x.querySelector('.aja-ico') && x.querySelector('small').dataset.que).length, todas: d.querySelectorAll('.aj-grupo').length, deque: Boolean(d.querySelector('.aja-deque').offsetHeight) }")
    ck('los avisos: por dónde, y de qué con su icono y su frase', r.h === '¿Dónde te avisamos?' && r.C === 'Este móvil,Campanita,Correo' && r.alto >= 72 && r.filas === r.todas && r.todas >= 5 && r.deque, r)
    await p.D("d.querySelector('.aj-grupo [data-seccion]').click()"); await p.waitForTimeout(400)
    ck('al apagar una, sigue vestido', await p.D("return !d.querySelector('.aj-grupo [data-seccion]').checked && d.querySelectorAll('.aj-grupo .aja-ico').length === d.querySelectorAll('.aj-grupo').length"))
    ck('sin errores (avisos)', !p.err.length, p.err)
  })(),
])
await b.close()
console.log(fails ? `\n${fails} FALLOS` : '\nTODO BIEN')
process.exit(fails ? 1 : 0)
