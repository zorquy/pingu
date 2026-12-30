// Tanda 1753 — Lo que no toca la pantalla: leer una lista, el tipo por el nombre, el número de Cardmarket, casar fotos y qué se guarda.
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
const P = await import(`${RAIZ}/admin/js/productos-puro.js`)
let fails = 0
const es = (l, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${ok ? '' : ` — ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`}`) }
for (const [n, t] of [['Surging Sparks Elite Trainer Box', 'etb'], ['Caja de Entrenador Élite de Mega Evolución', 'etb'], ['Caja de 36 sobres', 'caja'], ['Sobre de Caos Naciente', 'sobre'], ['Lata de Pikachu', 'lata'], ['Dialga Half Deck', 'mazo'], ['Colección Premium Charizard', 'coleccion'], ['Surging Sparks Booster', 'sobre'], ['Dado gigante', 'otro']]) es(`tipo de «${n}»`, P.tipoPorNombre(n), t)
es('Cardmarket: el número', P.idDeCardmarket(' 271913 '), 271913)
es('Cardmarket: la dirección con idProduct', P.idDeCardmarket('https://www.cardmarket.com/es/Pokemon/Products?idProduct=271913'), 271913)
es('Cardmarket: la dirección de su foto', P.idDeCardmarket('https://product-images.s3.cardmarket.com/52/SSP/785900/785900.jpg'), 785900)
es('Cardmarket: la página normal no lo trae', P.idDeCardmarket('https://www.cardmarket.com/es/Pokemon/Products/Booster-Boxes/Surging-Sparks'), null)
es('fechas', ['8 nov 2024', 'November 8, 2024', '08/11/2024', '2024-11-08', '8 de noviembre de 2024'].map(P.fechaDe), Array(5).fill('2024-11-08'))
es('una fecha imposible', P.fechaDe('40/11/2024'), null)
es('dinero', ['54,99 €', '1.234,50', '1,234.50', '', '-3'].map(P.numeroDe), [54.99, 1234.5, 1234.5, null, null])
const r = P.leerProductos('Name\tRelease date\tPrice\nSurging Sparks Elite Trainer Box\t8 nov 2024\t54,99 €\n151 Booster Bundle\t\t$26.94\n\n• Lata de Pikachu · 19,99 €\nhttps://x.com/pagina\nCaja rara; Blíster; https://x.com/f.png')
es('lista: nombre, fecha, PVP en euros (los dólares no), tipo y foto', r.productos, [{ name: 'Surging Sparks Elite Trainer Box', fecha: '2024-11-08', pvp: 54.99, tipo: 'etb' }, { name: '151 Booster Bundle', tipo: 'bundle' }, { name: 'Lata de Pikachu', pvp: 19.99, tipo: 'lata' }, { name: 'Caja rara', tipo: 'blister', image: 'https://x.com/f.png' }])
es('lo que no se entiende, se dice', r.raras, ['https://x.com/pagina'])
const L = [{ k: 'a', name: 'Surging Sparks Booster Box' }, { k: 'b', name: 'Surging Sparks Booster Bundle' }, { k: 'c', name: 'Surging Sparks Elite Trainer Box' }]
es('fotos por el nombre', P.casarFotos(['surging-sparks-booster-box.png', 'Elite Trainer Box (surging sparks).jpg', 'IMG_2034.jpg'], L), ['a', 'c', null])
es('una foto y un solo hueco', P.casarFotos(['IMG_1.jpg'], [{ k: 'a', name: 'X', image: 'y' }, { k: 'b', name: 'Z' }]), ['b'])
const f = P.productoDeFila({ id: 7, name: 'Lata', tipo: 'otro', cm_lowest: 20, pvp_eur: 15, market: 'WEST' }, [{ contenido_tipo: 'product', contenido_id: 3, cantidad: 4, nombre: 'Sobre' }])
const antes = new Map([[f.k, structuredClone(f)]])
es('sin tocar nada no se guarda nada', P.planDeGuardar([f], antes).datos, [])
f.tipo = 'lata'; f.precio = '99'; f.dentro[0].n = 5; f.tocado = true
es('solo lo cambiado, y el precio de TCGGO no', P.planDeGuardar([f], antes).datos, [{ id: 7, campos: { tipo: 'lata' }, contenido: [{ tipo: 'product', id: 3, cantidad: 5 }] }])
const n = P.productoNuevo({ name: ' Mazo ', tipo: 'mazo', precio: '12,5' })
es('uno nuevo', P.planDeGuardar([n], antes).datos, [{ nueva: true, campos: { name: 'Mazo', tipo: 'mazo', cm_lowest: 12.5 } }])
es('repetidos', P.repetidos([f, P.productoNuevo({ name: 'lata' })]).length, 1)
es('sin nombre no se guarda', P.problemas([P.productoNuevo()]).length, 1)
es('el mazo que ya se llama mazo', [P.nombreDeSiempre('Charmander Deck', 'Deck'), P.nombreDeSiempre('151', 'Booster')], ['Charmander Deck', '151 Booster'])
console.log(fails ? `\n❌ ${fails} FALLA` : '\n✅ TODO BIEN'); process.exit(fails ? 1 : 0)
