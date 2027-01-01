// Tanda 1762 — Las cuentas de las imágenes que ocupan varios bolsillos.
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
const E = await import(`${RAIZ}/js/mi-coleccion/encaje.js`)
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${!ok ? ' — ' + JSON.stringify(extra).slice(0, 300) : ''}`) }
const U = '00000000-0000-4000-8000-000000000001', R = `${U}/aaaaaaaa-1.webp`, R2 = `${U}/bbbbbbbb-2.jpg`
const f34 = { columnas: 4, filas: 3, porPagina: 12 }
let p = E.propuestas(1, 4, 3, new Set())
check('una cuadrada en 4×3: las primeras se ven casi enteras y ocupan mucho', p[0].ve > 0.93 && p[0].n >= 6, p)
check('una cuadrada en 3×3 propone 3×2', E.propuestas(1, 3, 3, new Set())[0].n === 6, E.propuestas(1, 3, 3, new Set())[0])
check('una vertical de móvil propone algo más alto que ancho', (() => { const o = E.propuestas(9 / 16, 3, 3, new Set())[0]; return o.c <= o.f })())
check('una panorámica, una tira', (() => { const o = E.propuestas(3, 4, 3, new Set())[0]; return o.c === 4 && o.f === 1 })())
const ocup = E.ocupadosDe([{ id: 'a' }, {}, {}, {}, { id: 'b' }], 0, [], f34)
p = E.propuestas(1, 4, 3, ocup)
check('ninguna propuesta pisa una carta', p.length && p.every((o) => { for (let j = 0; j < o.f; j++) for (let i = 0; i < o.c; i++) if (ocup.has((o.y + j) * 4 + o.x + i)) return false; return true }), p)
check('con la página llena no hay propuestas; con un hueco suelto, ese', E.propuestas(1, 2, 2, new Set([0, 1, 2, 3])).length === 0 && E.propuestas(1, 2, 2, new Set([0, 1, 2]))[0].n === 1)
check('una ruta de otra web no vale', !E.rutaVale('https://x.y/a.webp') && !E.rutaVale(`${U}/../x.webp`) && E.rutaVale(R))
let F = E.conImagen({}, 2, null, { r: R, x: 1, y: 0, c: 3, f: 2 })
F = E.conHoja(F, 2, { titulo: 'Mi pueblo' })
const h = E.hojaDe(F, 2, 4, 3)
check('lo guardado se lee con su encuadre por defecto', h.titulo === 'Mi pueblo' && h.img[0].px === 50 && h.img[0].z === 1 && h.img[0].e === false, h)
const c = E.hojaDe(F, 2, 2, 2).img[0]
check('al pasar a una rejilla más pequeña, no se sale', c.x + c.c <= 2 && c.y + c.f <= 2, c)
check('valores rotos no rompen', E.hojaDe({ 0: { img: [{ r: R, x: null, y: 'z', c: -3, f: 99, z: 0 }] } }, 0, 3, 3).img[0].f === 3)
check('tapado dice qué bolsillos, por número de álbum', E.tapado(F, 25, f34) && E.tapado(F, 31, f34) && !E.tapado(F, 24, f34) && !E.tapado(F, 1, f34))
check('quitar la imagen deja el título; quitar el título, nada', Object.keys(E.conImagen(F, 2, 0, null)[2]).join() === 'titulo' && !Object.keys(E.conHoja(E.conImagen(F, 2, 0, null), 2, { titulo: '' })).length)
check('no toca lo que se le pasa', F[2].img.length === 1)
check('sinRuta la quita de todas las páginas', !E.hayImagenes(E.sinRuta(E.conImagen(F, 5, null, { r: R }), R)) && E.hayImagenes(E.sinRuta(E.conImagen(F, 5, null, { r: R2 }), R)))
const t = E.trozoDe(1000, 500, 300, 300)
check('llenar: una apaisada en un cuadrado se ve por el centro', t.sw === 500 && t.sh === 500 && t.sx === 250 && t.sy === 0, t)
const q = E.trozoDe(1000, 500, 300, 300, { px: 50, py: 50, z: 2 })
check('con zoom 2 se ve la mitad', q.sw === 250 && q.sy === 125, q)
const mv = E.encuadreMovido(1000, 500, 300, 300, { px: 50, py: 50, z: 1 }, 75, 40)
check('arrastrar a la derecha enseña lo de la izquierda y no se pasa', mv.px === 25 && mv.py === 50 && E.encuadreMovido(1000, 500, 300, 300, { px: 50, py: 50, z: 1 }, 9999, 0).px === 0, mv)
{
  const S = await import(`${process.env.PD_RAIZ || '/home/user/pingu'}/js/mi-coleccion/album-sitio.js`)
  const fondos = { 0: { img: [{ r: '00000000-0000-4000-8000-000000000001/aaaaaaaa-1.webp', x: 0, y: 0, c: 3, f: 2 }] }, 1: { img: [{ r: '00000000-0000-4000-8000-000000000001/aaaaaaaa-1.webp', x: 0, y: 0, c: 3, f: 3 }] } }
  check('desde la ficha, el primer hueco salta los seis que tapa la imagen', S.sitioLibre({ rejilla: '3x3', cartas: [], fondos }) === 6)
  check('…y una página entera de imagen', S.sitioLibre({ rejilla: '3x3', cartas: Array.from({ length: 9 }, (_, i) => (i > 5 ? { id: 'a' + i } : {})), fondos }) === 18)
  const C = S.conLaCarta({ rejilla: '3x3', cartas: [], fondos }, { id: 'z' })
  check('…y rellena con huecos hasta ahí', C.length === 7 && C[6].id === 'z' && !C[0].id)
  check('sin imágenes, como siempre', S.sitioLibre({ cartas: [{ id: 'a' }, {}, { id: 'b' }] }) === 1 && S.sitioLibre({ cartas: [{ id: 'a' }] }) === 1)
}
console.log(fails ? `\n❌ ${fails} FALLOS` : '\n✅ TODO BIEN'); process.exit(fails ? 1 : 0)
