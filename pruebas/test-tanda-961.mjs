// Tanda 961 — las fotos de todas las cartas de un set a la vez, en /admin.
//
// PINGU: «es un poco tedioso tener que descargarme 60 imágenes y meterlas una
// a una». Lo puro (de qué carta es cada fichero, la dirección con el número)
// en Node, y en el navegador: soltar cuatro fotos (una sin casar, dos para la
// misma carta), subirlas y que cada carta quede con la suya; y una dirección
// con {n3} de la que solo existen unas cuantas, que pone solo esas.
import { join } from 'node:path'

const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
const BASE = process.env.PD_BASE || 'http://localhost:8892'
let fails = 0
const check = (l, ok, extra = '') => {
  if (!ok) fails++
  console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`)
}

console.log('── Lo puro ──')
const p = await import(join(RAIZ, 'admin/js/fotos-lote-puro.js'))
const CARTAS = [
  { id: 'base2-1', local_id: '1', name: 'Clefable' }, { id: 'base2-4', local_id: '4', name: 'Jolteon' },
  { id: 'base2-12', local_id: '12', name: 'Pinsir' }, { id: 'base2-64', local_id: '64', name: 'Weedle' },
  { id: 'dp7-SH2', local_id: 'SH2', name: 'Duskull' },
]
const de = (n) => p.cartaDeFichero(n, CARTAS)?.id || null
check('«4.jpg», «004.png» y «Jolteon 4.webp» son la 4', de('4.jpg') === 'base2-4' && de('004.png') === 'base2-4' && de('Jolteon 4.webp') === 'base2-4')
check('«jungle-4-64.jpg» es la 4, no la 64 (el segundo es la cuenta del set)', de('jungle-4-64.jpg') === 'base2-4')
check('«base2-12.png» por el id entero, y no la 1', de('base2-12.png') === 'base2-12')
check('«SH2.png» y «sh02.webp» son la SH2', de('SH2.png') === 'dp7-SH2' && de('sh02.webp') === 'dp7-SH2')
check('«IMG_9999.jpg» no casa con nada', de('IMG_9999.jpg') === null)
const casadas = p.casarFicheros(['1.jpg', '01.png', '4.jpg', 'foto.jpg'], CARTAS)
check('dos ficheros para la misma carta: «repetida» las dos; sin número, «sin casar»', casadas.map((f) => f.motivo || 'ok').join() === 'repetida,repetida,ok,sin casar', casadas.map((f) => f.motivo || 'ok').join())
check('la dirección con {n3} lleva los ceros, {n} no', p.urlDePatron('https://x/{n3}.png', CARTAS[1]) === 'https://x/004.png' && p.urlDePatron('https://x/{n}.png', CARTAS[1]) === 'https://x/4.png')
check('  …con {id} y {set}', p.urlDePatron('https://x/{set}/{id}.png', CARTAS[4], 'dp7') === 'https://x/dp7/dp7-SH2.png')
check('  …un número con letras no se rellena', p.urlDePatron('https://x/{n3}.png', CARTAS[4]) === 'https://x/SH2.png')
check('  …sin hueco o sin https no vale (sería la misma foto para todas)', p.urlDePatron('https://x/foto.png', CARTAS[1]) === null && p.urlDePatron('http://x/{n}.png', CARTAS[1]) === null)
// Soltarlas en /admin, en la 1748.
console.log(fails ? `\n${fails} FALLAN` : '\nTodo en verde')
process.exit(fails ? 1 : 0)
