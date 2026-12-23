// 1677/1678: la app de las TIENDAS. Con la app de ordenador (WEB = carpeta de `expo export -p web`) y una tienda
// inventada: vender buscando, sin red, comprar y cambiar, mirando lo que se manda a la base. Y lo que se ve en el código.
import fs from 'node:fs'
import { spawnSync } from 'node:child_process'
const R = process.env.PD_RAIZ || '/home/user/pingu', A = `${R}/app-movil/src/`, WEB = process.env.WEB
let mal = 0
const ok = (que, si, extra = '') => { console.log(si ? '✅' : '❌', que, si ? '' : String(extra).slice(0, 400)); if (!si) mal++ }
const lee = (f) => fs.readFileSync(A + f, 'utf8')
const T = fs.readdirSync(`${A}tienda`), todo = T.map((f) => lee('tienda/' + f)).join('\n')

const app = lee('App.js')
ok('la tienda y la persona tienen cada una su app, según el tipo de cuenta', /tipo === 'tienda'/.test(app) && /key=\{/.test(app))
ok('a Secciones se vuelve con pop, también en la tienda', [...todo.matchAll(/(?:navigate|ir)\('Secciones'[^\n]{0,180}/g)].every((m) => /pop: true/.test(m[0])))
ok('nadie usa Modal suelto en la tienda', !/<Modal\b/.test(todo))
ok('vender no depende de la cámara: hay buscador y la cámara es un botón al lado', /nombre="Con la cámara"|Con la cámara/.test(lee('tienda/Mostrador.js')) && /HAY_LECTOR/.test(lee('tienda/Mostrador.js')))
ok('una venta sin red se guarda y se manda al volver', /mutationKey: \['tienda', 'vender'\]/.test(lee('tienda/datos.js')) && /sinRed/.test(lee('tienda/datos.js')))
const recibo = lee('tienda/Recibo.js')
ok('el recibo que se manda no lleva coste ni ganancia', !/coste|ganas|benef/i.test(recibo.slice(recibo.indexOf('const textoDe'), recibo.indexOf('export function Recibo'))))
ok('del plan se dice hasta cuándo, y nada de precios ni de pagar', !/€ al mes|€\/mes|Pagar ahora|suscr[ií]bete/i.test(todo))
const c = lee('base/cuentas.js')
ok('salir de una cuenta no cierra las demás ni la web', /scope: 'local'/.test(lee('base/sesion.js')) && /cuentas/.test(c))

if (WEB && fs.existsSync(`${WEB}/index.html`)) {
  const H = new URL('../herramientas/app-movil/webtienda.mjs', import.meta.url).pathname
  const abre = (m) => `js:__nav.navigate('Mostrador',{modo:'${m}'})`
  const r = spawnSync('node', [H,
    `vender@@${abre('vender')}@@1500@@xy:150,95@@escribe:umbreon@@1200@@xy:200,250@@700@@Cobrar@@900@@Bizum@@700@@Cobrado@@1500`,
    `sinred@@${abre('vender')}@@1500@@=Umbreon ex, 1.150 €@@600@@sinred@@400@@Cobrar@@900@@Efectivo@@700@@Cobrado@@1200@@js:document.body.innerText.slice(0,400)@@conred@@3500`,
    `comprar@@${abre('comprar')}@@1500@@xy:150,95@@escribe:giratina@@3000@@xy:70,300@@900@@Pagar@@900@@Efectivo@@700@@Pagado@@1500`,
  ], { encoding: 'utf8', env: { ...process.env, WEB, APUNTA: '1' }, timeout: 110000 })
  const L = r.stdout.split('\n'), rpc = (n, f) => L.filter((x) => x.startsWith(`RPC ${n} ${f} `)).map((x) => JSON.parse(x.slice(`RPC ${n} ${f} `.length)))
  if (process.env.VER) console.log(r.stdout.slice(0, 6000))
  const v = rpc('vender', 'tienda_vender')
  ok('vender: una sola venta, con su precio, y por Bizum', v.length === 1 && v[0].p_pago === 'bizum' && v[0].p_lineas.length === 1 && v[0].p_lineas[0].precio === 1150 && v[0].p_lineas[0].unidades === 1, JSON.stringify(v) + r.stdout.slice(0, 600))
  const k = rpc('comprar', 'tienda_comprar')
  ok('comprar: una compra en efectivo, con lo que se paga', k.length === 1 && k[0].p_pago === 'efectivo' && k[0].p_lineas.length === 1 && k[0].p_lineas[0].card_id && Number(k[0].p_lineas[0].coste) > 0, JSON.stringify(k))
  const s = rpc('sinred', 'tienda_vender')
  ok('sin red: se cobra igual y, al volver, se manda una vez', s.length === 1 && s[0].p_pago === 'efectivo' && s[0].p_lineas[0].precio === 1150, JSON.stringify(s) + L.filter((x) => /sinred/.test(x)).join(' ').slice(0, 600))
  ok('sin errores', !L.some((x) => x.startsWith('!!') && !/ARIA attribute/.test(x)) && !/no está/.test(r.stdout), r.stdout.slice(-600))
} else console.log('·  sin WEB: la parte de tocar no se prueba')
console.log(mal ? `FALLAN ${mal}` : 'TODO BIEN'); process.exit(mal ? 1 : 0)
