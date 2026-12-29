// Tanda 1743 — los retos te contestan: lo que se sabe de la carta, sus pistas y las frases.
// (La cuenta de la base, con PostgreSQL de verdad, en test-tanda-1268.mjs.)
import { readFileSync } from 'node:fs'
const REPO = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra ? ' — ' + String(extra).slice(0, 300) : ''}`) }
const C = await import(`${REPO}/js/carta-del-dia.js`)
const R = await import(`${REPO}/js/reto-reaccion.js`)
const det = (o) => ({ det: Object.fromEntries(['nombre', 'era', 'tipo', 'rareza'].map((k) => [k, typeof o[k] === 'object' ? o[k] : { estado: o[k] || 'no', flecha: null }])) })

console.log('── El tipo y la rareza, en cualquier idioma ──')
const con = (types, rarity) => ({ id: Math.random(), name: 'x', types: [types], rarity })
for (const [a, b] of [['Planta', 'Grass'], ['Oscura', 'Darkness'], ['Metálica', 'Metal'], ['Psíquico', 'Psychic'], ['Incolora', 'Colorless'], ['Dragón', 'Dragon'], ['Fuego', 'Fire'], ['Agua', 'Water'], ['Rayo', 'Lightning'], ['Lucha', 'Fighting']]) check(`${a} es ${b}`, C.compararDetallado(con(a), con(b)).tipo.estado === 'si')
check('Planta no es Fire', C.compararDetallado(con('Planta'), con('Fire')).tipo.estado === 'no')
const rar = (a, b) => C.compararDetallado(con('Fire', a), con('Fire', b)).rareza
check('Común es Common', rar('Común', 'Common').estado === 'si')
check('Ultra Rare es Rare Ultra', rar('Ultra Rare', 'Rare Ultra').estado === 'si' && rar('Holo Rare V', 'Rare Holo V').estado === 'si')
check('Rare no es Rare Holo', rar('Rare', 'Rare Holo').estado !== 'si')
check('«None» no acierta con «None»', rar('None', 'None').estado === 'no')

console.log('── Una pista por fallo, y nunca de lo que ya has acertado ──')
check('sin intentos, ninguna', C.pistasAbiertas([]).length === 0)
check('un fallo entero abre la era', C.pistasAbiertas([det({})]).join() === 'era')
check('si aciertas la era, abre el tipo', C.pistasAbiertas([det({ era: 'si' })]).join() === 'tipo')
check('la que ya estaba abierta se queda', C.pistasAbiertas([det({}), det({ era: 'si' })]).join() === 'era,tipo')
check('acertadas las tres, siguen el ilustrador y la inicial', C.pistasAbiertas([det({ era: 'si', tipo: 'si', rareza: 'si' }), det({ era: 'si' }), det({})]).join() === 'ilustrador,inicial')

console.log('── Lo que se sabe ──')
let s = R.loQueSeSabe([], {})
check('al empezar todo cerrado, a su fallo', s.map((x) => `${x.k}${x.estado}${x.al}`).join() === 'eracerrada1,tipocerrada2,rarezacerrada3,ilustradorcerrada4,inicialcerrada5')
let L = [det({ rareza: 'si', era: { estado: 'no', flecha: 'antigua' } })]
s = R.loQueSeSabe(L, { era: 'sm' })
check('la acertada en verde, la pista abierta y el resto dice cuándo', s.map((x) => x.estado).join() === 'pista,cerrada,bien,cerrada,cerrada' && s[1].al === 2 && s[3].al === 3 && s[4].al === 4, JSON.stringify(s))
L = [det({ tipo: 'si', rareza: { estado: 'casi', flecha: 'comun' } })]
s = R.loQueSeSabe(L, { era: 'sm' })
check('la flecha del último intento se queda en lo cerrado', s[2].estado === 'cerrada' && s[2].flecha === 'comun')
for (let n = 0, I = []; n < 5; n++) {
  const ab = C.pistasAbiertas(I); const x = R.loQueSeSabe(I, Object.fromEntries(ab.map((k) => [k, 1]))); const prox = x.filter((y) => y.estado === 'cerrada').sort((a, b) => a.al - b.al)[0]
  I = [...I, det({ tipo: n === 1 ? 'si' : 'no' })]
  if (prox) { const nueva = C.pistasAbiertas(I).find((k) => !ab.includes(k)); check(`fallo ${n + 1}: «al fallar ${prox.al}» dice la verdad (${nueva})`, prox.al === n + 1 && (nueva === prox.k || n === 1), JSON.stringify([prox, nueva])) }
}

console.log('── Las frases ──')
const f = (o, n = 'Parasect') => R.reaccionDeCarta(det(o).det, n)
check('familia', f({ nombre: 'casi' }).titulo === '¡Muy cerca!' && /Parasect/.test(f({ nombre: 'casi' }).texto))
check('el mismo Pokémon en otra carta', /otra carta/.test(f({ nombre: { estado: 'casi', motivo: 'impresion' } }).texto))
check('dos cosas', f({ era: 'si', tipo: 'si' }).texto === 'Has acertado la era y el tipo.')
check('una', f({ era: 'si' }).texto === 'Has acertado la era.')
check('nada', /No se parece/.test(f({}).texto))
check('más caro', R.reaccionDeCaro({ respuestas: [true, true], eco: { bien: true } }).titulo === '¡Sí!' && /3 seguidas/.test(R.reaccionDeCaro({ respuestas: [true, true], eco: { bien: true } }).texto))
check('  …y con la racha, la siguiente vale el doble', /doble/.test(R.reaccionDeCaro({ respuestas: [true, true] }).texto) && !/doble/.test(R.reaccionDeCaro({ respuestas: [true, false] }).texto))
check('ordena', R.reaccionDeOrdena({ bien: [[true, false, true, false]], quedan: 2 }).titulo === '2 de 4 en su sitio' && /2 intentos/.test(R.reaccionDeOrdena({ bien: [[true, false, true, false]], quedan: 2 }).texto))
check('  …y ninguna', R.reaccionDeOrdena({ bien: [[false, false, false, false]], quedan: 1 }).titulo === 'Ninguna en su sitio' && /1 intento\b/.test(R.reaccionDeOrdena({ bien: [[false, false, false, false]], quedan: 1 }).texto))
check('silueta', R.reaccionDeSilueta({ fallos: 1, nombre: 'Haunter' }).titulo === 'Haunter no es')
check('expansión', R.reaccionDeExpansion({ n: 2, eco: { bien: false }, buena: 'Hidden Fates' }).titulo === 'Era Hidden Fates')
check('parejas', R.reaccionDeParejas({ hechas: 3, movimientos: 4, pareja: true }).titulo === '¡Pareja! 3 de 6')
check('  …si no lo son, no dice «¡Pareja!»', R.reaccionDeParejas({ hechas: 3, movimientos: 5, pareja: false }).titulo === 'No son iguales' && R.reaccionDeParejas({ hechas: 3, movimientos: 5 }).titulo === '3 de 6 parejas')

console.log('── Los seis lo usan ──')
for (const j of ['carta-del-dia', 'mas-caro', 'quien-es', 'ordena-precio', 'que-expansion', 'parejas']) check(`${j}: su frase sale de reto-reaccion.js`, /from '\.\/reto-reaccion\.js'/.test(readFileSync(`${REPO}/js/${j}-juego.js`, 'utf8')))
check('la app, del mismo sitio', /reto-reaccion/.test(readFileSync(`${REPO}/app-movil/src/pantallas/Retos.js`, 'utf8')))
console.log(fails ? `\n${fails} FALLOS` : '\nTodo en orden')
process.exit(fails ? 1 : 0)
