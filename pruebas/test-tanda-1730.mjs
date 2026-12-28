// 1730: la versión escrita al buscar («charizard metal»), y el escáner de una en una.
// Con datos de verdad de la base (solo lectura): si un día la Metal cambia de carta, cambia aquí.
import path from 'node:path'; import { pathToFileURL } from 'node:url'; import { readFileSync } from 'node:fs'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu', de = (f) => import(pathToFileURL(path.join(RAIZ, f)).href), lee = (f) => readFileSync(path.join(RAIZ, f), 'utf8')
let mal = 0; const ok = (q, s, x = '') => { console.log(`${s ? '  ✅' : '  ❌'} ${q}${s ? '' : ' · ' + x}`); if (!s) mal++ }
const { versionEnBusqueda, esDeVersion } = await de('js/version-dicha.js'), { normalizeSearch } = await de('js/texto.js')
const v = (t) => { const r = versionEnBusqueda(normalizeSearch(t)); return r && `${r.resto}|${r.id}` }
for (const [t, r] of [['Charizard Metal', 'charizard|metal'], ['charizard metálico', 'charizard|metal'], ['Charizard 1.ª edición', 'charizard|primera'], ['charizard 1ª ed', 'charizard|primera'], ['charizard 1 edicion', 'charizard|primera'], ['charizard primera edición', 'charizard|primera'], ['charizard 1st edition', 'charizard|primera'], ['eevee Master Ball', 'eevee|master-ball'], ['eevee poké ball', 'eevee|poke-ball'], ['pikachu reverse holo', 'pikachu|reverse'], ['metal', null], ['Poké Ball', null], ['charizard', null], ['red edwards', null], ['metagross', null]]) ok(`«${t}» → ${r}`, v(t) === r, v(t))
ok('1.ª edición sin holo también es 1.ª', esDeVersion('primera', '1st-edition-no-holo-error') && esDeVersion('primera', 'primera') && !esDeVersion('primera', 'unlimited'))

const fuente = lee('js/buscar-cartas.js')
ok('primero lo escrito tal cual, y la versión antes que las parecidas', fuente.indexOf('versionEnBusqueda(normalizeSearch(crudo))') > fuente.indexOf('leida.codigo) lista') && fuente.indexOf('versionEnBusqueda(normalizeSearch(crudo))') < fuente.lastIndexOf('buscarParecidas(crudo, limite'))
ok('lo que pesa entra solo si se usa', !/^import .*datos\.js/m.test(lee('js/version-dicha.js')))
const cam = lee('app-movil/src/piezas/Camara.js'), esc = lee('app-movil/src/pantallas/Escaner.js')
ok('parada, la cámara no da ninguna pero sigue mirando', /if \(calla\.current \|\| m\.vistas < 2\) return/.test(cam) && /callada=\{parada\} leyendo=\{!toca/.test(esc))
ok('y el idioma que llega tarde sigue entrando (va antes de callar)', cam.indexOf('alIdioma?.(e.id') < cam.indexOf('if (calla.current ||'))
console.log(mal ? `❌ ${mal} mal` : 'TODO BIEN'); process.exit(mal ? 1 : 0)
