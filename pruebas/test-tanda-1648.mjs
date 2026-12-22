// Tanda 1648 — En la app: cuatro iconos en la carta (js/app-ficha.js), «Tú» en seis filas
// (js/menu-tu.js) y Novedades en una línea por cambio (js/novedades.js).
import { readFileSync, existsSync } from 'node:fs'
import { abrirApp, chromium } from './app-marco-fixture.mjs'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const ck = (l, ok, x = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${ok ? '' : ' — ' + String(typeof x === 'object' ? JSON.stringify(x) : x).slice(0, 400)}`) }
console.log('— Puro')
const d = JSON.parse(readFileSync(`${RAIZ}/novedades.json`, 'utf8'))
const nuevas = d.entradas.filter((e) => e.fecha >= '2026-11-23')
ck('cada novedad desde el 23 de noviembre lleva su título corto', nuevas.length >= 180 && nuevas.every((e) => e.titulo && e.titulo.length <= 46), nuevas.filter((e) => !e.titulo || e.titulo.length > 46).map((e) => e.texto.slice(0, 40)))
ck('las capturas que se nombran existen y pesan poco', d.entradas.filter((e) => e.captura).every((e) => existsSync(RAIZ + e.captura) && readFileSync(RAIZ + e.captura).length < 70000))
const { rotuloDeSemana, tituloDe, filaDeLaApp } = await import(`${RAIZ}/js/novedades.js`)
const hoy = new Date(2026, 11, 23, 10)
ck('«Esta semana» y «La semana pasada»', rotuloDeSemana('2026-12-21', 'x', hoy) === 'Esta semana' && rotuloDeSemana('2026-12-14', 'x', hoy) === 'La semana pasada' && rotuloDeSemana('2026-12-07', 'Semana del 7', hoy) === 'Semana del 7')
ck('sin título, la primera frase; y una captura solo de nuestra carpeta', tituloDe({ texto: 'Los filtros, iguales. Y más.' }) === 'Los filtros, iguales' && !/<img/.test(filaDeLaApp({ texto: 'x', captura: 'https://malo.es/a.webp' })))

const b = await chromium.launch()
console.log('— La app')
await Promise.all([
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1' })
    await p.ir('/carta/charizard-ex-sv08-1'); await p.espera("d.querySelectorAll('.app-carta-acciones button:not([hidden])').length === 4")
    let r = await p.D("const f = [...d.querySelectorAll('.app-carta-acciones button')].map((x) => x.getBoundingClientRect()); return { fila: new Set(f.map((x) => Math.round(x.top))).size, viejos: ['#cmAviso', '#cmComparar', '.eta-anadir', '.carta-mercado-ir'].filter((s) => d.querySelector(s)?.getClientRects().length), ancho: d.documentElement.scrollWidth <= w.innerWidth }")
    ck('/carta: cuatro iconos en una fila y los enlaces de antes, fuera', r.fila === 1 && !r.viejos.length && r.ancho, r)
    await p.toca('.app-carta-acciones [data-que=comparar]'); await p.espera("d.querySelector('dialog[open]')").catch(() => {})
    ck('«Comparar» hace lo de siempre', await p.D("return Boolean(d.querySelector('dialog[open]'))"))
    ck('sin errores (/carta)', !p.err.length, p.err)
    await p.ir('/cartas?set=sv08'); await p.espera("d.querySelector('.mc-bolsillo-enlace')"); await p.toca('.mc-bolsillo-enlace')
    await p.espera("d.getElementById('mcEditor')?.open && d.querySelectorAll('#mcEditor .app-carta-acciones button:not([hidden])').length >= 2").catch(() => {})
    r = await p.D("return { visibles: [...d.querySelectorAll('#mcEditor .app-carta-acciones button:not([hidden])')].map((x) => x.textContent.trim()), viejo: d.getElementById('mcEdAviso').getClientRects().length }")
    ck('la hoja de Mi colección, igual', r.visibles.includes('Avísame') && r.visibles.includes('Al álbum') && !r.viejo, r)
    ck('sin errores (la hoja)', !p.err.length, p.err)
  })(),
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1' })
    await p.ir('/novedades'); await p.espera("d.querySelectorAll('.nv-app-fila').length > 4")
    const r = await p.D("const f = [...d.querySelectorAll('.nv-app-fila:not(.nv-app-grande)')].map((x) => Math.round(x.getBoundingClientRect().height)); return { grandes: d.querySelectorAll('.nv-app-grande').length, alto: Math.max(...f), viejas: d.querySelectorAll('.nv-fila').length, dest: d.getElementById('nvDestacadasSeccion').getClientRects().length, ancho: d.documentElement.scrollWidth <= w.innerWidth }")
    ck('una línea por cambio y una con captura', r.grandes >= 1 && r.alto < 96 && !r.viejas && !r.dest && r.ancho, r)
    ck('sin errores (novedades)', !p.err.length, p.err)
  })(),
  (async () => {
    const p = await abrirApp(b, { quien: 'user-1' })
    await p.espera("d.querySelector('.app-hoy-set')"); await p.D("w.localStorage.getItem('pd-app-set')")
    await p.D("d.getElementById('navUserBtn')?.click() || d.querySelector('.nav-user button, .nav-user-btn')?.click()"); await p.espera("d.querySelectorAll('.tu-app .tu-lista > a').length === 6 && d.querySelector('#navUserDropdown').getClientRects().length").catch(() => {})
    const r = await p.D("return { filas: [...d.querySelectorAll('.tu-app .tu-lista > a')].map((x) => x.textContent.trim().replace(/\\s+/g, ' ')), baldosas: d.querySelectorAll('.tu-baldosas').length }")
    ck('«Tú»: seis filas, con el set que viene', r.filas.length === 6 && !r.baldosas && /Lanzamientos ?.+ene/.test(r.filas[4]), r)
    await p.ir('/ajustes'); await p.espera("d.querySelector('.aja-fila')")
    ck('Invitar, Apoyar y salir están en Ajustes', await p.D("const t = d.querySelector('.aj-lista').textContent; return /Invitar a un amigo/.test(t) && /Apoyar PokeDoc/.test(t) && /Cerrar sesión/.test(t)"))
    ck('sin errores (tú y ajustes)', !p.err.length, p.err)
  })(),
])
await b.close()
console.log(fails ? `\n❌ ${fails} fallos` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
