// 1667 (APK 7): lo que se cerraba (guardado viejo), las filas que se deslizan, «¿Qué carta es?» entera y los idiomas de cada catálogo.
import fs from 'fs'
import path from 'path'
const R = process.env.PD_RAIZ || '/home/user/pingu', A = R + '/app-movil/src/'
let mal = 0
const ok = (n, v, d = '') => { console.log(`${v ? '✅' : '❌'} ${n}${v ? '' : ' · ' + d}`); if (!v) mal++ }
const lee = (f) => fs.readFileSync(f, 'utf8')
const todos = fs.readdirSync(A, { recursive: true }).filter((f) => f.endsWith('.js')).map((f) => [f, lee(path.join(A, f))])
// Lo guardado por un APK no lo lee el siguiente.
ok('lo guardado en el móvil lleva el número del APK', /buster: String\(PAQUETE\)/.test(lee(A + 'base/datos.js')) && Number(lee(A + 'base/version.js').match(/PAQUETE = (\d+)/)?.[1]) >= 7)
const app = lee(A + 'App.js'), nav = lee(A + 'navegacion.js'), g = lee(A + 'piezas/Guarda.js')
ok('un fallo se queda en su pantalla, en su parte y nunca llega a cerrar la app', /screenLayout=\{conGuarda\}/.test(app) && /<Guarda nombre="todo"><Todo \/><\/Guarda>/.test(app) && /<Guarda nombre=\{p\.id\}><p\.Pantalla \/>/.test(nav) && /vigilarFallos\(\)/.test(app))
ok('al fallar se tira lo guardado y se vuelve a pintar, pero no la cola de cambios sin enviar', /getDerivedStateFromError/.test(g) && /removeQueries\(\)/.test(g) && !/cliente\.clear\(\)/.test(g))
const f = lee(A + 'base/fallos.js')
ok('el fallo llega a Admin → Errores y dice que es de la app', /client_errors/.test(f) && /PokeDoc app \$\{PAQUETE\}/.test(f))
// Las filas que se deslizan dentro de una parte.
const sueltas = todos.filter(([n, s]) => n !== path.join('piezas', 'Deslizable.js') && /<ScrollView horizontal|<FlatList[^>]*horizontal/.test(s)).map(([n]) => n)
ok('ninguna fila de lado usa el ScrollView normal: en Android saltaría a la parte siguiente', !sueltas.length, sueltas.join())
ok('Deslizable es el de los gestos', /from 'react-native-gesture-handler'/.test(lee(A + 'piezas/Deslizable.js')))
// «¿Qué carta es?»
const r = lee(A + 'pantallas/Retos.js'), web = lee(R + '/js/carta-del-dia-juego.js')
ok('salen todas las que casan, por expansiones, no las doce primeras', /ordenarPorExpansion/.test(r) && /buscarComoEnCartas\(x, 800/.test(r) && !/slice\(0, 12\)/.test(r))
ok('las dos escrituras de la categoría, en la app y en la web', [r, web].every((s) => /in\('category', \['Pokemon', 'Pokémon'\]\)/.test(s)) && !/eq\('category', 'Pokemon'\)/.test(web))
ok('el campo no cambia de sitio al escribir (se cerraba el teclado)', (r.match(/<CampoDeBuscar valor=\{b\}/g) || []).length === 1 && r.indexOf('<CampoDeBuscar valor={b}') < r.indexOf('? <Posibles b={b}'))
ok('los retos que quedan bajan mientras miras la lista', /prepararRetos\(/.test(lee(A + 'pantallas/Aprender.js')))
// Los idiomas de cada catálogo.
const b = lee(A + 'piezas/Bandera.js'), t = fs.mkdtempSync('/tmp/t67-') + '/x.mjs'
fs.writeFileSync(t, `export const HAY_BANDERA = ['es','en','fr','de','it','pt','ja','ko','zh','zh-tw']\n` + b.slice(b.indexOf('const ASIATICOS')))
const { idiomasDe } = await import(t)
ok('una carta occidental no ofrece coreano, chino ni japonés; una japonesa, solo esos', idiomasDe('WEST').join() === 'es,en,fr,de,it,pt' && idiomasDe('JP').join() === 'ja,ko,zh,zh-tw')
// Un trato abre el trato.
const c = lee(A + 'pantallas/Cambios.js')
ok('en Cruces la tarjeta abre el trato y el nombre, la persona', /<Toque hunde=\{0\.985\} onPress=\{mesa\}/.test(c) && /accessibilityLabel=\{`Ver a \$\{nombreDe\(x\)\}`\}/.test(c))
// El arranque.
const j = JSON.parse(lee(R + '/app-movil/app.json')).expo.plugins.find((x) => x[0] === 'expo-splash-screen')[1]
ok('el logo del arranque cabe en el círculo de Android (sin recortar)', j.image.endsWith('arranque.png') && j.imageWidth * Math.SQRT2 <= 192, String(j.imageWidth))
console.log(mal ? `${mal} MAL` : 'TODO BIEN'); process.exit(mal ? 1 : 0)
