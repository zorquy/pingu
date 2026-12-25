// Tanda 1694 — El pedido a una tienda en las apps. Se mira el código (la app no corre aquí sin compilarla): que usa las
// cuentas de la web, que no se ofrece si la base no sabe de pedidos, que lo que llevas va por tienda, que el «+» no va
// dentro del botón de la carta (un lector de pantalla no lo encontraría) y que la tienda no puede aceptar lo que no tiene.
import { readFileSync } from 'node:fs'
const R = (process.env.PD_RAIZ || '/home/user/pingu') + '/app-movil/src/'
let fails = 0
const check = (l, ok, x = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${!ok && x ? ' — ' + x : ''}`) }
const f = (p) => readFileSync(R + p, 'utf8')
const P = f('piezas/Pedido.js'), T = f('pantallas/Tienda.js'), O = f('tienda/Pedidos.js'), C = f('piezas/ComprarEnTienda.js'), D = f('tienda/datos.js')
check('las cuentas son las de la web', /from '..\/..\/..\/js\/tienda-pedido-puro\.js'/.test(P))
check('sin `pedidos` en las condiciones no hay «+» ni barra', /vale: \(x\) => Boolean\(cond\?\.pedidos\)/.test(P) && /pedido\.lineas\.length > 0 && pedido\.activo/.test(T))
check('lo que llevas, una lista por tienda', /const clave = `pedido:\$\{tienda\}`/.test(P))
const fila = T.slice(T.indexOf('renderItem='), T.indexOf('<BotonMas'))
check('el «+» va al lado del botón de la carta, no dentro', fila.trimEnd().endsWith('</Toque>'))
check('no manda precios: solo la carta y cuántas', /p_lineas: L\.map\(\(l\) => \(\{ stock: l\.id, unidades: l\.n \}\)\)/.test(P))
check('la tienda no puede aceptar si le falta alguna', /desactivado=\{va \|\| faltan\.length > 0\} onPress=\{aceptar\}/.test(P))
check('Mensajes y el panel pintan las líneas y contestan con lo mismo', [C, O].every((x) => /<LineasDePedido /.test(x) && /<ContestarPedido /.test(x)) && /ofertasConDibujo/.test(D) && /ofertasConDibujo/.test(C))
check('la oferta que llega tarde a la conversación baja la lista hasta ella', /alLlegar=\{m\.id === filas\.at\(-1\)\.id/.test(f('pantallas/Mensajes.js')) && /baja\.current, ms/.test(C))
console.log(fails ? `\n❌ ${fails} FALLAN` : '\n✅ TODO BIEN'); process.exit(fails ? 1 : 0)
