// 1683: una hoja de álbum entera. La rejilla, los vacíos, el idioma y dónde cae cada carta en el álbum.
import fs from 'node:fs'
import { FORMAS, enPartes, huecoVacio, idiomaDeLaHoja, ponerHoja, rejilla } from '/home/user/pingu/app-movil/src/base/hoja-de-album.js'
import { REJILLAS } from '/home/user/pingu/js/mi-coleccion/album-forma.js'
const A = `${process.env.PD_RAIZ || '/home/user/pingu'}/app-movil/`, lee = (f) => fs.readFileSync(A + f, 'utf8')
let mal = 0
const ok = (que, si, extra = '') => { console.log(si ? '✅' : '❌', que, si ? '' : JSON.stringify(extra).slice(0, 300)); if (!si) mal++ }
for (const f of FORMAS) { const R = rejilla(f, 390, 520); ok(`${f.id}: ${R.length} huecos dentro de la foto y con forma de carta`, R.length === f.filas * f.columnas && R.every((c) => c.x >= 0 && c.y >= 0 && c.x + c.w <= 390 && c.y + c.h <= 520.5 && Math.abs(c.w / c.h - 0.7) < 0.02), R[0]) }
ok('las formas son las de los álbumes', FORMAS.every((f) => REJILLAS.some((r) => r.id === f.id && r.columnas === f.columnas && r.filas === f.filas)) && FORMAS.length === REJILLAS.length)
ok('en partes de uno', enPartes({ x: 39, y: 52, w: 78, h: 104 }, 390, 520).join() === '0.1,0.1,0.2,0.2')
const v = (p, ...l) => huecoVacio({ hay: true, parecidas: [{ parecido: p }], lineas: l.map((texto) => ({ texto })) })
ok('vacío: no se parece a nada, o a medias y sin letras', huecoVacio({ hay: false }) && v(0.5, 'Charizard') && v(0.62) && v(0.62, 'II'))
ok('no vacío: se parece, o a medias pero se lee', !v(0.75) && !v(0.62, '045/198') && !v(0.6, 'Charizard') && !v(0.6, 'リザードン'))
const c = (idioma, idiomaSeguro) => ({ carta: {}, idioma, idiomaSeguro })
ok('las que no se leen, el idioma de la mayoría', idiomaDeLaHoja([c('es', true), c('es', true), c('en', true), c(null, false), {}, c('ja', true)]) === 'es' && idiomaDeLaHoja([c('ja', true)], 'en') === 'en')
const b = (id) => ({ id }), H = [b('a'), null, b('c'), null, null, null, null, null, b('i')]
let r = ponerHoja([b('x')], H, { misma: true, porPagina: 9 })
ok('misma rejilla: página nueva y cada una en su bolsillo', r.pagina === 1 && r.cartas[9].id === 'a' && r.cartas[11].id === 'c' && r.cartas[17].id === 'i' && !r.cartas[10].id && r.cartas.length === 18, r)
r = ponerHoja([], H, { misma: true, porPagina: 9 }); ok('álbum vacío: la primera página', r.pagina === 0 && r.cartas[0].id === 'a' && r.cartas[8].id === 'i')
r = ponerHoja([b('x'), {}, {}, {}, {}, {}, {}, {}, {}, b('y')], H, { misma: true, porPagina: 9, pagina: 0 })
ok('no pisa: la que cae en un sitio ocupado va al siguiente libre', r.cartas[0].id === 'x' && r.cartas[2].id === 'c' && r.cartas[8].id === 'i' && r.cartas[1].id === 'a' && r.cartas[9].id === 'y', r)
r = ponerHoja([], H, { misma: false, porPagina: 4 }); ok('otra rejilla: seguidas', r.cartas.map((x) => x.id).join() === 'a,c,i', r)
r = ponerHoja(Array.from({ length: 1079 }, (_, i) => b(i + 1)), H, { misma: false, porPagina: 9, tope: 1080 }); ok('lleno: dice cuántas no caben y no las mete', r.cartas.length === 1080 && r.fuera === 2, [r.cartas.length, r.fuera])
const K = lee('modules/lector/android/src/main/java/es/pokedoc/lector/LectorModule.kt'), I = lee('modules/lector/ios/LectorModule.swift')
ok('los dos móviles tienen lo mismo', ['leerHueco', 'soltarFoto', 'leerFoto', 'conNumero'].every((f) => K.includes(`"${f}"`) && I.includes(`"${f}"`)))
ok('nada entra sin aclarar las dudosas', /if \(dudas\) return setDuda/.test(lee('src/pantallas/HojaDeAlbum.js')))
console.log(mal ? `\n${mal} mal` : '\nTodo bien'); process.exit(mal ? 1 : 0)
