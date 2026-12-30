// Tanda 1748 — Lo puro de la mesa de cartas: leer una lista pegada por columnas
// (con la de Bulbapedia tal cual), juntarla con lo que hay, qué se guarda y
// enderezar las hechas a mano. Se queda con los casos de la 957, la 961, la
// 962 y la 1300, que leían listas con otro lector.
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
let fails = 0
const check = (l, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${extra && !ok ? ' — ' + String(extra).slice(0, 500) : ''}`) }
const { leerLista } = await import(`${RAIZ}/admin/js/mesa-lector.js`)
const m = await import(`${RAIZ}/admin/js/mesa-puro.js`)
const v = (r) => r.cartas.map((c) => [c.n, c.name, c.name_en || '', c.category || '', c.trainer_type || (c.types || []).join('+'), c.rarity || ''].join('|')).join(' / ')

console.log('── Leer ──')
let r = leerLista({ texto: "Dialga Half Deck\nNo.\tCard\tType\tQuantity\n001/014\tMagnemite\tLightning\t2×\n007/014\tDialga\tMetal\t1×\n012/014\tDusk Ball\tT\t1×\n013/014\tMom's Kindness\tSu\t1×\n—\tLightning Energy\tLightning E\t6×" })
check('número, nombre, tipo y cantidad: la cantidad no cuenta', v(r) === "001|Magnemite||Pokemon|Lightning| / 007|Dialga||Pokemon|Metal| / 012|Dusk Ball||Trainer|| / 013|Mom's Kindness||Trainer|Supporter|", v(r))
check('  …el título aparte y la energía sin número fuera', r.titulo === 'Dialga Half Deck' && r.aparte.map((x) => x.name).join() === 'Lightning Energy', JSON.stringify([r.titulo, r.aparte]))
r = leerLista({ texto: '\tTreecko\tGrass\t2×\n\tGrovyle\tGrass\t1×\n\tPokémon Catcher\tI\t1×\n\tGrass Energy\tGrass E\t6×' })
check('sin números, por orden desde la 1', r.sinNumero && v(r) === '001|Treecko||Pokemon|Grass| / 002|Grovyle||Pokemon|Grass| / 003|Pokémon Catcher||Trainer|Item|', v(r))
r = leerLista({ texto: 'Magnemite Lightning 2x\nDialga Metal 1x\nLightning Energy 6x' })
check('también separado por espacios', v(r) === '001|Magnemite||Pokemon|Lightning| / 002|Dialga||Pokemon|Metal|' && r.aparte.length === 1, v(r))
r = leerLista({ texto: '001\tB\tScyther\n002\tB\tVirizionGX\n003\tB\tTapu Bulu' })
check('una columna que es siempre la misma letra no es el nombre (la que rompió 37 cartas)', v(r).startsWith('001|Scyther|') && r.cartas.length === 3, v(r))
r = leerLista({ texto: '001 · ストライク · Scyther\n002 · アサナン · Meditite' })
check('japonés e inglés (957)', v(r).startsWith('001|ストライク|Scyther|'), v(r))
r = leerLista({ texto: "No.\tName\tType\tRarity\n001/049\tBulbasaur\tGrass\tC\n003/049\tVenusaur ex\tGrass\tRR\n015/049\tProfessor's Research\t\tU\n" })
check('la tabla de una expansión, con rareza (962)', r.cartas.length === 3 && r.cartas[1].name === 'Venusaur ex' && r.cartas[1].types.join() === 'Grass' && r.cartas.every((c) => !c.name_en) && !r.raras.length, v(r) + JSON.stringify(r.raras))
r = leerLista({ texto: '1\tAlakazam\tPsychic\tRare Holo\n4\tCharizard\tFire\tRare Holo\n58\tPikachu\tLightning\tCommon\nesto no es una carta' })
check('una línea sin número en una lista que los trae se queda fuera, y se dice (1300)', r.cartas.length === 3 && r.aparte.map((x) => x.name).join() === 'esto no es una carta', v(r))
// (El tipo que es un dibujo necesita DOM: lo mira la de pantalla.)
r = leerLista({ texto: '4\tJolteon\thttps://x/4.png\n5\tFlareon\thttps://x/5.png' })
check('una dirección en la fila es la foto (961)', r.cartas[0]?.name === 'Jolteon' && r.cartas[0]?.foto === 'https://x/4.png', JSON.stringify(r.cartas))

console.log('── Juntar y guardar ──')
const fila = (id, n, name, mas = {}) => ({ id, market: 'WEST', set_id: 'x', local_id: n, name, name_en: name, category: 'Pokemon', types: ['Fire'], rarity: 'Common', ...mas })
const lista = (t) => leerLista({ texto: t }).cartas
let cs = [m.cartaDeFila(fila('a', '4', 'Charizard'), [], '2024-01-01'), m.cartaDeFila(fila('b', '58', 'Pikachu', { types: [], rarity: null }), [], '2024-01-01')]
let j = m.juntar(cs, lista('004\tCharizard\tWater\n58\tPikachu\tLightning\n1\tAlakazam\tPsychic\n'), 'WEST')
check('de la que ya está solo se rellena lo vacío, y «004» es la 4', j.cartas.length === 3 && j.cartas[1].tipos.join() === 'Fire' && j.cartas[2].tipos.join() === 'Lightning', JSON.stringify(j.cartas.map((c) => [c.n, c.tipos])))
j = m.juntar(cs, lista('58\tRaichu\tLightning'), 'WEST')
check('un número que es de otra carta no se pisa', j.otras.join() === '58' && j.cartas.length === 2)
check('la nueva sin rareza sale en Normal', m.cartaDeLeida(lista('001\tMagnemite\tLightning')[0], 'WEST').v.join() === 'normal')
check('el número siguiente respeta los ceros y las letras', m.siguienteNumero([{ n: '013' }]) === '014' && m.siguienteNumero([]) === '001')
const set = { id: 'x', origen: null, cuenta: 2, nueva: false }
check('sin tocar nada, no se guarda nada', m.planDeGuardar({ set, cartas: cs }).cuantas === 0, JSON.stringify(m.planDeGuardar({ set, cartas: cs })))
cs[0].v = ['holo']
let plan = m.planDeGuardar({ set, cartas: cs })
check('tocar una versión manda solo las de esa carta', plan.cuantas === 1 && plan.datos.cartas[0].id === 'a' && !plan.datos.cartas[0].campos && plan.datos.cartas[0].versiones.map((x) => x.etiqueta).join() === 'Holo', JSON.stringify(plan))
cs[0].v = []
check('sin ninguna versión, no se puede', m.problemas(cs, set).some((x) => /sin ninguna versión/.test(x.texto)))

console.log('── Enderezar las hechas a mano ──')
const mano = (name, en = name, mas = {}) => m.cartaDeFila({ id: 'z', market: 'WEST', set_id: 'x', local_id: '1', name, name_en: en, category: null, types: null, origen: 'mano', ...mas }, [], '2018-01-01')
const sabe = { Scyther: { category: 'Pokemon', types: ['Grass'], name_en: 'Scyther', dex_ids: [123] }, 'Charizard-GX': { category: 'Pokemon', types: ['Fire'], name_en: 'Charizard-GX' }, CharizardGX: { category: 'Pokemon', types: ['Fire'], name_en: 'Charizard-GX' } }
let c = m.completar(mano('B', 'Scyther'), sabe, 'WEST')
check('«B» con el nombre en el inglés', c.name === 'Scyther' && c.tipos.join() === 'Grass', JSON.stringify(c))
c = m.completar(mano('Bulbasaur — Planta'), {}, 'WEST')
check('«Bulbasaur — Planta»', c.name === 'Bulbasaur' && c.tipos.join() === 'Grass', JSON.stringify(c))
c = m.completar(mano("Bill's Maintenance — Entrenador (Partidario)"), {}, 'WEST')
check('«— Entrenador (Partidario)»', c.name === "Bill's Maintenance" && c.cat === 'Trainer' && c.clase === 'Supporter', JSON.stringify(c))
c = m.completar(mano('Multi Energy — Energía especial'), {}, 'WEST')
check('«— Energía especial»', c.name === 'Multi Energy' && c.cat === 'Energy', JSON.stringify(c))
c = m.completar(mano('CharizardGX'), sabe, 'WEST')
check('«CharizardGX», como lo escribe el catálogo', c.name === 'Charizard-GX', c.name)
c = m.completar(mano('Rare Candy', 'I'), {}, 'WEST')
check('una «I» en el inglés es un Objeto', c.name === 'Rare Candy' && c.cat === 'Trainer' && c.clase === 'Item' && c.en !== 'I', JSON.stringify(c))
c = m.completar(mano('N', 'N', { category: 'Trainer', trainer_type: 'Supporter' }), {}, 'WEST')
check('la carta que se llama «N» se queda como está', c.name === 'N' && !Object.keys(m.camposDe(c)).length, JSON.stringify(m.camposDe(c)))
console.log(fails ? `\n❌ ${fails} FALLAN` : '\n✅ TODO BIEN')
process.exit(fails ? 1 : 0)
