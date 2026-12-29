// 1740: lo buscado, en el otro catálogo. Datos inventados y sin red: la pieza de la web, y que cartas.html y mi-coleccion.html le den sitio.
import { readFileSync } from 'fs'
import { pathToFileURL } from 'url'
const R = process.env.PD_RAIZ || '/home/user/pingu'
let mal = 0
const check = (que, bien, detalle = '') => { console.log(`${bien ? '✓' : '✗'} ${que}${bien ? '' : ' → ' + detalle}`); if (!bien) mal++ }
const { tambienEnHtml, pintarTambienEn } = await import(pathToFileURL(`${R}/js/mi-coleccion/tambien-en.js`))
const L = Array.from({ length: 30 }, (_, i) => ({ id: `c${i}`, market: 'JP' }))
const carta = (c) => `<a class="mc-resultado" data-carta="${c.id}"></a>`
const h = tambienEnHtml(L, 'JP', carta)
check('doce como mucho, y la cuenta entera', h.split('data-carta=').length - 1 === 12 && h.includes('<span>30</span>'), h.slice(0, 200))
check('la bandera es la del otro catálogo', h.includes('data-idioma="ja"') && tambienEnHtml(L, 'WEST', carta).includes('También en occidental'))
check('sin ninguna, nada', tambienEnHtml([], 'JP', carta) === '')
const pinta = async (r, sigue = () => true) => { const caja = { innerHTML: '' }, idas = []; await pintarTambienEn(caja, { market: 'JP', buscar: async () => r, preparar: async (l) => l, sigue, cartaHtml: carta, ir: async (c) => { idas.push(c) } }); return { caja, idas } }
check('lo parecido no cuenta como «lo mismo»', (await pinta({ lista: L, parecidas: true })).caja.innerHTML === '')
check('una versión buscada, tampoco', (await pinta({ lista: L, version: 'metal' })).caja.innerHTML === '')
check('si ya se está buscando otra cosa, no pinta', (await pinta({ lista: L }, () => false)).caja.innerHTML === '')
const { caja, idas } = await pinta({ lista: L })
const toque = (id, mas = {}) => { let parado = false; caja.onclick({ button: 0, preventDefault: () => { parado = true }, target: { closest: (s) => (s === '[data-tambien]' ? (id ? null : {}) : id ? { dataset: { carta: id } } : null) }, ...mas }); return parado }
check('tocar una carta la abre en SU catálogo, sin irse de la página', toque('c3') && idas[0]?.id === 'c3')
toque(null); check('tocar la cabecera cambia de catálogo sin abrir ninguna', idas.length === 2 && idas[1] === null)
check('con Ctrl se abre su página, como cualquier enlace', !toque('c4', { ctrlKey: true }) && idas.length === 2)
const mc = readFileSync(`${R}/js/mi-coleccion.js`, 'utf8')
check('se cambia de catálogo ANTES de abrir: la ficha añade con el que está puesto', /await cambiarVista\(otra\.id, \{ recordar: false \}\)\s+if \(carta\) abrirCarta\(/.test(mc))
for (const p of ['cartas.html', 'mi-coleccion.html']) check(`${p}: su caja, fuera de la de resultados`, /id="mcBuscarResultados"><\/div>\s*<div id="mcBuscarTambien">/.test(readFileSync(`${R}/${p}`, 'utf8')))
const app = readFileSync(`${R}/app-movil/src/pantallas/Buscar.js`, 'utf8')
check('app: el desplegable y la fila', app.includes('titulo="Catálogo"') && app.includes('<TambienEn '))
console.log(mal ? `❌ ${mal} FALLOS` : '✅ TODO BIEN'); process.exit(mal ? 1 : 0)
