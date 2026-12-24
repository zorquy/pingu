// 1685: una foto compartida con PokeDoc (¿está bien de precio?) y «Escanear» en los ajustes rápidos de Android.
import fs from 'node:fs'
import { juicioDe, leerPrecio } from '/home/user/pingu/app-movil/src/base/juicio.js'
const A = `${process.env.PD_RAIZ || '/home/user/pingu'}/app-movil/`, lee = (f) => fs.readFileSync(A + f, 'utf8')
let mal = 0
const ok = (que, si, extra = '') => { console.log(si ? '✅' : '❌', que, si ? '' : JSON.stringify(extra).slice(0, 300)); if (!si) mal++ }
ok('bueno, justo, algo caro y muy caro', ['bueno', 'justo', 'algo', 'caro'].join() === [80, 104, 120, 150].map((x) => juicioDe(x, 100).id).join())
ok('los bordes', juicioDe(90, 100).id === 'bueno' && juicioDe(91, 100).id === 'justo' && juicioDe(108, 100).id === 'justo' && juicioDe(25.01, 20).id === 'algo')
ok('sin precio no opina', juicioDe(10, null) === null && juicioDe(null, 10) === null && juicioDe(0, 10) === null)
ok('entiende los precios como se escriben', [['12,50', 12.5], ['1.200', 1200], ['1.200,50', 1200.5], ['12.5', 12.5], ['30 €', 30], ['', null], ['abc', null]].every(([a, b]) => leerPrecio(a) === b), ['12,50', '1.200', '1.200,50', '12.5', '30 €'].map(leerPrecio))
const J = JSON.parse(lee('app.json')).expo.plugins.find((x) => x[0] === 'expo-sharing')?.[1]
ok('las dos apps salen en «Compartir» con fotos', J.ios.enabled && J.ios.activationRule.supportsImageWithMaxCount === 1 && J.android.singleShareMimeTypes.includes('image/*'))
ok('la foto se copia antes de olvidar lo compartido', /const copia = foto && guardar\(foto\.contentUri\); olvidar\(\)/.test(lee('src/piezas/LoCompartido.js')))
const X = lee('modules/casa/android/src/main/AndroidManifest.xml'), K = lee('modules/casa/android/src/main/java/es/pokedoc/casa/Azulejo.kt')
ok('el azulejo solo lo puede usar el sistema', /android:name="\.Azulejo"[^>]*BIND_QUICK_SETTINGS_TILE/.test(X))
ok('en Android 14 se abre con PendingIntent: sin él se cierra la app', /SDK_INT >= 34\) startActivityAndCollapse\(PendingIntent/.test(K))
ok('la bandera lleva a Cardmarket, y el idioma se elige aparte', /<PreciosPorIdioma/.test(lee('src/pantallas/FotoCompartida.js')) && /onPress=\{\(\) => setIdioma\(id\)\}/.test(lee('src/pantallas/FotoCompartida.js')))
console.log(mal ? `\n${mal} mal` : '\nTodo bien'); process.exit(mal ? 1 : 0)
