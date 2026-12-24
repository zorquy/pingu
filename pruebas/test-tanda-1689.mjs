// 1689: en el mostrador de la web, la bandera en vez de las letras; y los tipos de energía sin repetir.
import fs from 'node:fs'
const R = process.env.PD_RAIZ || '/home/user/pingu', lee = (f) => fs.readFileSync(`${R}/${f}`, 'utf8')
let mal = 0
const ok = (que, si, extra = '') => { console.log(si ? '✅' : '❌', que, si ? '' : JSON.stringify(extra).slice(0, 300)); if (!si) mal++ }
const { tipoEs, TIPOS_ES } = await import(`${R}/js/carta-traducciones.js`), { lengua } = await import(`${R}/js/precio-vista.js`)
const L = ['Metal', 'Metálica', 'Darkness', 'Oscura', 'Oscuro', 'Psychic', 'Psíquica', 'Colorless', 'Incoloro'].map(tipoEs)
ok('cada tipo tiene un solo nombre', new Set(L).size === 4 && L.every((x) => Object.values(TIPOS_ES).includes(x)), L)
ok('la bandera se ve y se lee', /pv-bandera" data-idioma="en"/.test(lengua('en')) && /title="Inglés"/.test(lengua('en')) && /sr-only">EN</.test(lengua('en')) && lengua('') === '')
const F = ['js/tienda-vender.js', 'js/tienda-comprar.js', 'js/tienda-por-poner.js']
ok('en el mostrador no quedan idiomas en letras', F.every((f) => !/tdm-idi">\$\{escapeHtml/.test(lee(f)) && !/banderaHtml\([^)]*\)\}\$\{escapeHtml\([^)]*toUpperCase/.test(lee(f))))
ok('y a las tres les llega el estilo de las banderas', F.every((f) => /hojaInyectada\('css\/cardmarket\.css'\)/.test(lee(f))))
console.log(mal ? `\n${mal} mal` : '\nTodo bien'); process.exit(mal ? 1 : 0)
