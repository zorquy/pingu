// Tanda 1652 — En la app: tu mazo con cuatro cartas por fila y guardado solo (js/app-mazo.js y
// js/constructor.js), probar una mano en abanico (js/app-mano.js) y el glosario con abecedario.
import { readFileSync } from 'node:fs'
import { abrirApp, chromium } from './app-marco-fixture.mjs'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const ck = (l, ok, x = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${ok ? '' : ' — ' + String(typeof x === 'object' ? JSON.stringify(x) : x).slice(0, 500)}`) }
console.log('— Puro')
const { cifrasDelReparto, comoVa, soloFaltan } = await import(`${RAIZ}/js/app-mazo.js`)
const { abanicoDe } = await import(`${RAIZ}/js/app-mano.js`)
ck('las cifras del mazo y lo que falta', cifrasDelReparto('33 Pokémon · 9 Entrenador · 0 Energía').join() === '33,9,0' && cifrasDelReparto('').join() === '0,0,0' && comoVa(42) === '42 de 60 · faltan 18' && comoVa(60) === '60 de 60' && comoVa(62) === '62 de 60 · sobran 2')
ck('«Faltan 18 cartas» no es algo por revisar; otra cosa, sí', soloFaltan(['Faltan 18 cartas para llegar a 60.']) && !soloFaltan(['Faltan 18 cartas para llegar a 60.', 'Más de 4 copias']) && !soloFaltan([]))
const dentro = (n, w) => abanicoDe(n, w).every((s) => s.x >= 0 && s.x + 112 <= w)
ck('el abanico cabe con 1, 7 y 15 cartas, en un móvil estrecho también', [1, 2, 7, 15].every((n) => dentro(n, 360) && dentro(n, 412)) && abanicoDe(0, 400).length === 0)
const c = readFileSync(`${RAIZ}/js/constructor.js`, 'utf8')
ck('un mazo a medio leer no se guarda solo', /seGuardaSolo = \(\) => Boolean\(EN_LA_APP && estado\.sesion && !estado\.soloLectura && !estado\.incompleto\)/.test(c) && /estado\.incompleto = \(fila\.cards/.test(c))

const b = await chromium.launch()
console.log('— La app')
await Promise.all([
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1' })
    await p.ir('/constructor?mazo=mazo-1'); await p.espera("d.querySelectorAll('#cmMazo .cm-carta').length > 4 && d.querySelector('.app-mazo-abanico img')")
    let r = await p.D("const t = [...d.querySelectorAll('.cm-seccion:nth-of-type(n) .cm-carta')].slice(0, 5).map((x) => Math.round(x.getBoundingClientRect().top)); const v = (s) => [...d.querySelectorAll(s)].filter((x) => x.getClientRects().length).length; return { fila: t.filter((y) => y === t[0]).length, fuera: v('.cm-pestanias, #cmProbar, .cm-carta-botones, .cm-hero-arte'), abanico: v('.app-mazo-abanico img'), linea: d.querySelector('.app-mazo-linea span').textContent, estado: d.querySelector('.app-mazo-linea small').textContent, sello: v('#cmSello'), anadir: v('.app-mazo-anadir'), deshacer: v('[aria-label=Deshacer].app-barra-boton'), ancho: d.documentElement.scrollWidth <= w.innerWidth }")
    ck('cuatro por fila, su abanico arriba y «Añadir cartas» a mano', r.fila === 4 && !r.fuera && r.abanico === 3 && /^\d+ de 60/.test(r.linea) && r.anadir === 1 && r.ancho, r)
    ck('sin nada que deshacer no sale el botón', r.deshacer === 0, r)
    r = await p.D("return { boton: d.getElementById('cmGuardar').getClientRects().length, aviso: d.getElementById('cmAviso').textContent }")
    ck('si faltan cartas del catálogo, no se guarda solo: lo dice y deja el botón', r.boton === 1 && /20 cartas de este mazo no han llegado/.test(r.aviso), r)
    // Quitar una se guarda sola (este, entero).
    await p.ir('/constructor?mazo=mazo-2'); await p.espera("d.querySelectorAll('#cmMazo .cm-carta').length > 4 && d.documentElement.classList.contains('app-autoguarda')")
    await p.D("w.__antes = Number(d.querySelector('#cmTotal strong').textContent)"); await p.toca('#cmMazo .cm-carta-img'); await p.waitForTimeout(300); await p.toca('#cmCartaMenos'); await p.waitForTimeout(150)
    const medio = await p.D("return d.getElementById('cmEstadoGuardado').textContent")
    await p.espera("d.getElementById('cmEstadoGuardado').textContent === 'Guardado'", 6000).catch(() => {})
    r = await p.D("return { medio: arg, ahora: d.getElementById('cmEstadoGuardado').textContent, total: Number(d.querySelector('#cmTotal strong').textContent) - w.__antes, avisos: [...d.querySelectorAll('.toast')].map((x) => x.textContent).join(), borrador: JSON.parse(w.localStorage.getItem('pokedoc-constructor-borrador')).cambiado }", medio)
    ck('quitar una se guarda sola, sin aviso', r.medio === 'Guardando…' && r.ahora === 'Guardado' && r.total === -1 && !/guardado/i.test(r.avisos) && r.borrador === false, r)
    await p.toca('#cmModalCarta [data-cerrar]'); await p.waitForTimeout(200)
    await p.D("[...d.querySelectorAll('.app-barra-boton')].find((x) => x.getAttribute('aria-label') === 'Deshacer').click()"); await p.waitForTimeout(300)
    ck('«Deshacer» la devuelve', await p.D("return Number(d.querySelector('#cmTotal strong').textContent) - w.__antes") === 0)
    // Buscar es una hoja: atrás la cierra y sigues en el mazo.
    await p.toca('.app-mazo-anadir'); await p.espera("d.querySelector('.app-mazo-buscar')?.open && d.querySelector('.cm-resultado')")
    r = await p.D("const l = d.querySelector('.app-mazo-listo'), q = l.getBoundingClientRect(); return { listo: l.textContent, encima: Boolean(d.elementFromPoint(q.x + 60, q.y + 20)?.closest('.app-mazo-listo')), filtros: [...d.querySelectorAll('.cm-filtros select:not(.sr-only)')].filter((x) => x.getClientRects().length).length, chips: d.querySelectorAll('.cm-filtros .chips-de-select [data-valor]').length }")
    ck('buscar a pantalla completa, con las categorías a mano y lo demás guardado', /^Listo · \d+ de 60$/.test(r.listo) && r.encima && !r.filtros && r.chips === 4, r)
    await p.toca('.cm-resultado-img'); await p.waitForTimeout(200)
    await p.evaluate(() => PokeDocMarco.tarjeta.f.contentDocument.querySelector('.app-mazo-buscar').requestClose())
    await p.waitForTimeout(300)
    r = await p.D("return { u: w.location.pathname, abierta: d.querySelector('.app-mazo-buscar').open, vista: d.getElementById('cmRejilla').dataset.vista, cartas: d.querySelector('#cmMazo .cm-carta').getClientRects().length }")
    ck('al cerrarla vuelves a tu mazo', /constructor/.test(r.u) && !r.abierta && r.vista === 'mazo' && r.cartas === 1, r)
    await p.D("[...d.querySelectorAll('.app-barra-boton')].find((x) => x.getAttribute('aria-label') === 'Más opciones').click()"); await p.waitForTimeout(300)
    r = await p.D("const q = d.querySelector('.app-mazo-hoja'); return { abre: q.open, botones: [...q.querySelectorAll('[data-accion]')].filter((x) => x.getClientRects().length).map((x) => x.dataset.accion) }")
    ck('lo demás, en los tres puntos', r.abre && ['enlace', 'tcglive', 'decklist', 'importar', 'vaciar', 'laboratorio'].every((x) => r.botones.includes(x)), r)
    ck('sin errores (mazo)', !p.err.length, p.err)
  })(),
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1' })
    await p.ir('/laboratorio?mazo=mazo-1'); await p.espera("d.querySelectorAll('#labMano .lab-mano-carta[style]').length === 7"); await p.waitForTimeout(900)
    let r = await p.D("const f = [...d.querySelectorAll('.lab-mano-carta')].map((x) => x.getBoundingClientRect()); const b = d.querySelector('.lab-barra').getBoundingClientRect(); const c = d.querySelector('.lab-cerrar-lab').getBoundingClientRect(); return { barra: c.top, sa: parseFloat(w.getComputedStyle(d.documentElement).getPropertyValue('--sa-top')), anchas: f[3].width >= 110, girada: d.querySelector('.lab-mano-carta').getAttribute('style'), guia: d.querySelector('.lab-guia').textContent, menu: d.querySelector('.lab-barra-botones').getClientRects().length, ancho: d.getElementById('laboratorio').scrollWidth <= w.innerWidth, alto: d.querySelector('.lab-mesa').scrollHeight - d.querySelector('.lab-mesa').clientHeight }")
    ck('la barra empieza debajo de la hora del móvil', r.sa > 0 && r.barra >= r.sa, r)
    ck('la mano en abanico y una sola frase', r.anchas && /--g:-/.test(r.girada) && r.guia === 'Elige tu Pokémon activo' && !r.menu && r.ancho && r.alto <= 4, r)
    // Se toca una de la mano y va de activo.
    await p.toca('.lab-jugable .lab-carta'); await p.waitForTimeout(700)
    r = await p.D("return { mano: d.querySelectorAll('.lab-mano-carta').length, guia: d.querySelector('.lab-guia').textContent, activo: Boolean(d.querySelector('.lab-zona-activo .lab-carta, .lab-zona-activo img')), empezar: d.querySelector('[data-accion=empezar]').getClientRects().length }")
    ck('tocar una la pone de activo y sale «Empezar»', r.mano === 6 && r.activo && /banca/.test(r.guia) && r.empezar === 1, r)
    await p.toca('.app-mano-puntos'); await p.waitForTimeout(200)
    ck('los tres puntos sacan lo demás', await p.D("return !d.getElementById('appManoMenu').hidden && [...d.querySelectorAll('#appManoMenu .lab-btn')].filter((x) => x.getClientRects().length).length === 4"))
    await p.toca('#appManoMenu [data-accion=panel]'); await p.waitForTimeout(500)
    ck('y siguen haciendo lo suyo', await p.D("return d.getElementById('laboratorio').classList.contains('lab-con-panel') && d.getElementById('appManoMenu').hidden"))
    ck('sin errores (la mano)', !p.err.length, p.err)
  })(),
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1' })
    await p.ir('/glosario'); await p.espera("d.querySelectorAll('.app-letras button').length > 8")
    let r = await p.D("const l = d.querySelector('.glosario-termino .glosario-linea'); return { tam: parseFloat(w.getComputedStyle(d.querySelector('.glosario-hoy strong')).fontSize), entera: l.scrollHeight <= l.clientHeight + 1, letras: d.querySelectorAll('.app-letras button').length, primeras: d.querySelectorAll('.app-primera').length, mandos: d.querySelector('.glosario-mandos').getClientRects().length, ancho: d.documentElement.scrollWidth <= w.innerWidth }")
    ck('la palabra de hoy en grande, las definiciones enteras y el abecedario', r.tam >= 30 && r.entera && r.letras === r.primeras && !r.mandos && r.ancho, r)
    await p.toca('.app-letras [data-l=M]'); await p.waitForTimeout(300)
    const y = await p.D("return d.querySelector('.app-primera[data-letra=M]').getBoundingClientRect().top")
    ck('una letra lleva a la suya, por debajo de la barra', y > 60 && y < 260, y)
    await p.D("d.querySelector('.bm-pastilla').click()"); await p.waitForTimeout(300)
    await p.D("const c = d.getElementById('glosarioBuscar'); c.value = 'mulligan'; c.dispatchEvent(new w.Event('input', { bubbles: true }))"); await p.waitForTimeout(300)
    r = await p.D("return { u: w.location.pathname, foco: d.activeElement.id, n: [...d.querySelectorAll('.glosario-termino')].filter((x) => x.getClientRects().length).length, primeras: d.querySelectorAll('.app-primera').length }")
    ck('la lupa busca en el glosario', /glosario/.test(r.u) && r.foco === 'glosarioBuscar' && r.n >= 1 && r.n < 12 && r.primeras >= 1, r)
    ck('sin errores (glosario)', !p.err.length, p.err)
  })(),
])
await b.close()
console.log(fails ? `\n❌ ${fails} fallos` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
