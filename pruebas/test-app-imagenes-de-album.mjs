// App (1763) — El PDF de las imágenes de un álbum: piezas a tamaño real, recortadas donde toca, y su mapa.
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
const R = `${process.env.PD_RAIZ || '/home/user/pingu'}`, SAL = process.env.SAL || '/tmp/claude-0'
const { register } = await import('node:module')
register('data:text/javascript,' + encodeURIComponent("export async function resolve(s,c,n){ try { return await n(s,c) } catch (e) { if (s.startsWith('.')) return n(s+'.js',c); throw e } }"))
const { pdfDeAlbum, hojasDeImagenes } = await import(`${R}/app-movil/src/piezas/imagenes-pdf.js`)
let fails = 0
const check = (l, ok, x = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${ok ? '' : ' — ' + JSON.stringify(x)}`) }
// Una foto de cuatro colores, uno por cuarto.
fs.mkdirSync(SAL, { recursive: true }); const F = `${SAL}/cuartos.jpg`
execFileSync('convert', ['(', '-size', '400x400', 'xc:red', 'xc:lime', '+append', ')', '(', 'xc:blue', 'xc:yellow', '+append', ')', '-append', '-quality', '95', F])
const foto = { ancho: 800, alto: 800, datos: fs.readFileSync(F).toString('latin1') }
const r = '00000000-0000-4000-8000-000000000001/aaaaaaaa-1.jpg', forma = { columnas: 3, filas: 3, porPagina: 9 }
const album = (m = {}) => ({ nombre: 'Mi viaje', cartas: [], fondos: { 2: { titulo: 'Pueblo', img: [{ r, x: 1, y: 0, c: 2, f: 2, px: 50, py: 50, z: 1, ...m }] } } })
const color = (pdf, p, x, y) => { fs.writeFileSync(`${SAL}/p.pdf`, pdf); execFileSync('pdftoppm', ['-r', '72', '-png', '-f', p, '-l', p, `${SAL}/p.pdf`, `${SAL}/p${p}`]); const f = fs.readdirSync(SAL).find((z) => z.startsWith(`p${p}-`)); return execFileSync('convert', [`${SAL}/${f}`, '-format', `%[pixel:p{${Math.round(x * 72 / 25.4)},${Math.round(y * 72 / 25.4)}}]`, 'info:']).toString() }
const es = (s, c) => { const [a, b, d] = s.match(/\d+/g).map(Number), v = { rojo: [1, 0, 0], verde: [0, 1, 0], azul: [0, 0, 1], amarillo: [1, 1, 0], blanco: [1, 1, 1] }[c]; return [a, b, d].every((n, i) => (v[i] ? n > 200 : n < 60)) }
const pdf = Buffer.from(pdfDeAlbum(album(), forma, new Map([[r, foto]])))
check('dos hojas: las piezas y el mapa', hojasDeImagenes(album(), forma, new Map([[r, foto]])).length === 2)
check('la foto va una sola vez dentro del PDF', pdf.toString('latin1').split('/Subtype/Image').length === 2)
// Cuatro piezas: las tres primeras en la fila de arriba y la cuarta debajo; cada una, su cuarto.
for (const [n, x, y, c] of [[1, 42, 60, 'rojo'], [2, 105, 60, 'verde'], [3, 168, 60, 'azul'], [4, 42, 148, 'amarillo']]) { const z = color(pdf, '1', x, y); check(`la pieza ${n} lleva su trozo`, es(z, c), z) }
check('fuera de las piezas no se pinta nada', es(color(pdf, '1', 105, 200), 'blanco') && es(color(pdf, '1', 6, 60), 'blanco'))
const con = album(); con.cartas = []; con.cartas[18 + 1] = { id: 'a' }; for (let i = 0; i < 20; i++) con.cartas[i] ||= {}
check('donde ya hay una carta no sale pieza', hojasDeImagenes(con, forma, new Map([[r, foto]]))[0].filter((p) => p.foto).length === 3)
const e = Buffer.from(pdfDeAlbum(album({ e: true }), forma, new Map([[r, { ...foto, mini: foto }]])))
check('«entera» se ve entera, con fondo arriba y abajo', !es(color(e, '1', 42, 18), 'blanco') && es(color(e, '1', 60, 90), 'rojo'))
check('sin fotos no hay PDF', hojasDeImagenes(album(), forma, new Map()).length === 0)
// La hoja leída con la cámara: ni las sueltas ni la página nueva caen debajo de una imagen.
const { ponerHoja } = await import(`${R}/app-movil/src/base/hoja-de-album.js`), { tapado } = await import(`${R}/js/mi-coleccion/encaje.js`)
const F2 = { 1: { img: [{ r, x: 0, y: 0, c: 3, f: 2 }] } }, tapa = (n) => tapado(F2, n, forma), K = [{ id: 'z' }]
const h1 = ponerHoja(K, [{ id: 'a' }, { id: 'b' }], { misma: true, porPagina: 9, tapa }), h2 = ponerHoja(K, [{ id: 'a' }, { id: 'b' }], { misma: false, porPagina: 9, pagina: 1, tapa })
check('la página nueva se salta la que tiene una imagen', h1.pagina === 2 && h1.cartas[18]?.id === 'a', h1)
check('las sueltas van al primer hueco sin imagen', h2.cartas[15]?.id === 'a' && h2.cartas[16]?.id === 'b', h2)
check('sin imágenes, como siempre', ponerHoja(K, [{ id: 'a' }], { misma: true, porPagina: 9 }).cartas[9]?.id === 'a')
console.log(fails ? `\n❌ ${fails} FALLOS` : '\n✅ TODO BIEN'); process.exit(fails ? 1 : 0)
