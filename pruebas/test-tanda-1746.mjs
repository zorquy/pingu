// Tanda 1746: los álbumes de tienda en las apps. Las cuentas (casar la foto de una página con el stock), el enlace del QR
// y que cada forma de vender de la app diga de qué álbum sacar la carta.
import fs from 'fs'
import path from 'path'
import { pathToFileURL } from 'url'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let mal = 0
const ok = (t, c, d = '') => { console.log(`  ${c ? 'ok ' : 'MAL'} ${t}${c ? '' : ` — ${d}`}`); if (!c) mal++ }
const lee = (f) => fs.readFileSync(path.join(RAIZ, f), 'utf8')
const { casarHoja } = await import(pathToFileURL(path.join(RAIZ, 'js/tienda-albumes-puro.js')))
const L = (id, card_id, o) => ({ id, card_id, market: 'WEST', idioma: 'es', variante: 'normal', unidades: 1, ...o })
const h = (i, card_id, o) => ({ i, card_id, market: 'WEST', idioma: 'es', variante: 'normal', ...o })

let r = casarHoja([h(0, 'a'), h(4, 'b')], [L('1', 'a'), L('2', 'b')])
ok('cada carta, a su hueco', JSON.stringify(r) === JSON.stringify({ puestas: [{ i: 0, id: '1' }, { i: 4, id: '2' }], faltan: [] }), JSON.stringify(r))
r = casarHoja([h(0, 'a', { idioma: 'en' })], [L('1', 'a'), L('2', 'a', { idioma: 'en' })])
ok('entre dos iguales, la del idioma que se ve', r.puestas[0].id === '2')
r = casarHoja([h(0, 'a'), h(1, 'a'), h(2, 'a')], [L('1', 'a', { unidades: 2 })])
ok('dos copias van en un hueco y la tercera falta', r.puestas.length === 1 && r.faltan.length === 1 && r.faltan[0].i === 2, JSON.stringify(r))
ok('una vendida no cuenta', casarHoja([h(0, 'a')], [L('1', 'a', { unidades: 0 })]).faltan.length === 1)
ok('la japonesa no es la occidental', casarHoja([h(0, 'a')], [L('1', 'a', { market: 'JP' })]).faltan.length === 1)

// El enlace: el trozo de enlaces.js, sin arrancar la app.
const E = lee('app-movil/src/enlaces.js'), linea = E.split('\n').find((l) => l.includes("['AlbumDeTienda'"))
const va = new Function('u', `const x = new URL(u), p = x.pathname.split('/').filter(Boolean), q = x.searchParams; ${linea}; return null`)
const id = 'aaaaaaaa-0000-4000-8000-000000000001'
let d = va(`https://pokedoc.es/tiendas/kanto?album=${id}&utm_source=qr`)
ok('el QR abre el álbum, y cuenta como QR', d?.[0] === 'AlbumDeTienda' && d[1].id === id && d[1].username === 'kanto' && d[1].qr === true, JSON.stringify(d))
ok('sin QR, no cuenta', !va(`https://pokedoc.es/tiendas/kanto?album=${id}`)[1].qr)
ok('la tienda a secas sigue abriendo la tienda', va('https://pokedoc.es/tiendas/kanto') === null)
ok('un álbum que no es un id no abre nada raro', va('https://pokedoc.es/tiendas/kanto?album=hola') === null)

const App = lee('app-movil/src/App.js')
for (const n of ['AlbumDeStock', 'AlbumDeTienda']) ok(`la pantalla ${n} está puesta`, App.includes(`name="${n}"`))
const P = lee('app-movil/src/tienda/Pedidos.js'), M = lee('app-movil/src/tienda/Mostrador.js')
ok('venta y cambio dicen de qué álbum sacarla', M.includes('<SacarDelAlbum ids='))
ok('pedido y reserva, también', (P.match(/avisarSacar\(/g) || []).length === 2 && !/mutate\(\{ que: 'hecha'/.test(P))
ok('esa hoja está montada en el modo tienda', lee('app-movil/src/tienda/Secciones.js').includes('<HojaDeSacar'))
ok('la visita la cuentan los dos: tienda y álbum', ['Tienda', 'AlbumDeTienda'].every((f) => lee(`app-movil/src/pantallas/${f}.js`).includes('contarVisita(')))
ok('los dos sistemas abren /tiendas/ en la app', lee('app-movil/app.json').includes('"/tiendas/"') && lee('netlify/functions/enlaces-iphone.mjs').includes("'/tiendas/*'"))
console.log(mal ? `\n❌ ${mal} MAL` : '\n✅ TODO BIEN'); process.exit(mal ? 1 : 0)
