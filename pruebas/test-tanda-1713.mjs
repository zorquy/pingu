// Tanda 1713 — App: el modo tienda más claro (abanico, cestas aparte, pestañas fijas, menos sitios) y sus fallos.
import { readFileSync } from 'node:fs'
const R = process.env.PD_RAIZ || '/home/user/pingu', lee = (f) => readFileSync(`${R}/app-movil/src/${f}`, 'utf8')
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${!ok && extra !== '' ? ' — ' + JSON.stringify(extra).slice(0, 300) : ''}`) }
const S = lee('tienda/Secciones.js'), A = lee('tienda/Abanico.js'), M = lee('tienda/Mostrador.js'), P = lee('tienda/Panel.js'), K = lee('tienda/Stock.js'), T = lee('tienda/TuTienda.js'), App = lee('App.js')
const { medias, cuantasAMedias } = await import(`${R}/app-movil/src/tienda/medias.js`)
medias.vender = { V: [{ vender: 2 }, { vender: 1 }], C: [] }; medias.cambio = { V: [{ vender: 1 }], C: [{ lote: true, unidades: 1 }, { unidades: 3 }] }
check('cada cosa del mostrador guarda lo suyo, y cuenta lo que hay a medias', cuantasAMedias('vender') === 3 && cuantasAMedias('comprar') === 0 && cuantasAMedias('cambio') === 5)
check('el botón del centro abre el abanico, en una capa', /onPress=\{\(\) => setAbre\(true\)\}/.test(S) && /<Capa alCerrar=\{cerrar\}>/.test(A) && ['vender', 'comprar', 'cambio'].every((x) => A.includes(`id="${x}"`)))
check('lo vendido hoy respeta el ojo', /oculto \? TAPADO/.test(A))
check('el Mostrador lee y deja la cesta de su modo', /medias\[params\?\.modo \|\| 'vender'\]\.V/.test(M) && /medias\[modo\] = \{ V, C: C\.L \}/.test(M))
check('«Vaciar» se puede deshacer', /texto: 'Deshacer', hacer:/.test(M))
const partes = [...S.matchAll(/id: '(\w+)', texto: '([^']+)'/g)].map((x) => x[1])
check('nueve partes en vez de quince', partes.join() === 'hoy,ventas,cifras,stock,porponer,ofertas,reservas,mensajes,escaparate', partes)
const sueltas = ['CajaDeTienda', 'CatalogoDeTienda', 'LotesDeTienda', 'DatosDeTienda', 'NovedadesDeTienda', 'TorneosDeTienda']
check('las que salieron del menú siguen a mano: están en la pila y algo lleva a ellas', sueltas.every((x) => App.includes(`'${x}'`) && (A + P + K + T).includes(x)), sueltas.filter((x) => !(A + P + K + T).includes(x)))
check('nadie manda a una parte que ya no existe', !/irA\(nav, '\w+', '(caja|lotes|catalogo|datos|novedades|torneos)'/.test(P + K + T + M))
check('«Verla» sube a la pila: la sección también se llama Tienda', /nav\.getParent\(\)\?\.navigate\('Tienda'/.test(T))
check('una expansión con más de una página de líneas las trae todas', /q\.hasNextPage && !q\.isFetchingNextPage\) q\.fetchNextPage\(\)/.test(K))
check('un lote abre su hoja para decir cuánto', /meterLote = \(\) => setLinea\(C\.meter\(\{ lote: true \}\)\)/.test(M))
check('sin ventas ayer no se compara', /d\.anterior\?\.importe > 0 \? comparacion/.test(P))
check('lo que te toca va lo primero del Panel', P.indexOf('"Te toca"') > 0 && P.indexOf('"Te toca"') < P.indexOf('Vendido hoy') && P.indexOf('Vendido hoy') < P.indexOf('<PrimerosPasos'))
const orden = M.match(/const deNuevaAVieja = (.*)\n/)[1]; const f = new Function(`return ${orden}`)()
check('al comprar, de la expansión más nueva a la más vieja', f([{ id: 1, set_id: 'a' }, { id: 2, set_id: 'b' }, { id: 3, set_id: 'b' }, { id: 4, set_id: 'x' }], [{ id: 'a', release_date: '1999-01-09' }, { id: 'b', release_date: '2026-11-13' }]).map((x) => x.id).join() === '2,3,1,4')
check('mientras no se sabe si es una tienda, no se enseña la app de una persona', /const duda = Boolean\(sesion\) && !tipo && !sinPerfil/.test(App) && /<Entrando \/>/.test(App))
if (fails) { console.log(`❌ ${fails} FALLAN`); process.exit(1) }
console.log('✅ Todo bien')
