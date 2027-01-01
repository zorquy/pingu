// App (1764) — Ninguna pantalla de la app escribe a mano qué idiomas tiene una carta: todas preguntan a datos/idiomas.js.
import fs from 'node:fs'; import path from 'node:path'
const R = (process.env.PD_RAIZ || '/home/user/pingu') + '/app-movil/src'; let fails = 0
const check = (l, ok, x = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${ok ? '' : ' — ' + JSON.stringify(x)}`) }
const T = fs.readdirSync(R, { recursive: true }).filter((f) => f.endsWith('.js')).map((f) => [f, fs.readFileSync(path.join(R, f), 'utf8')])
check('nadie usa la lista por catálogo de antes', !T.some(([, s]) => /idiomasDe\(market|idiomasDe\(x\.market|idiomaGuardado/.test(s)), T.filter(([, s]) => /idiomaGuardado|idiomasDe\(market/.test(s)).map(([f]) => f))
for (const f of ['piezas/Copia.js', 'piezas/ComoLaQuiero.js', 'piezas/Elegir.js', 'pantallas/Carta.js', 'pantallas/MenuDeCarta.js', 'pantallas/Escaner.js', 'pantallas/FotoCompartida.js', 'tienda/lineas.js', 'tienda/Stock.js']) check(`${f} pregunta los de su expansión`, /from '\.\.?\/(datos\/)?(\.\.\/)?(datos\/)?idiomas'/.test(T.find(([g]) => g === f)[1]))
const { idiomasParaAnadirEn, IDIOMAS } = await import(`${R}/../../js/cardmarket.js`)
const B = IDIOMAS.filter((i) => ['es', 'en', 'fr', 'de', 'it', 'pt'].includes(i.id)), L = (m, d) => idiomasParaAnadirEn(m, B, d).map((i) => i.id).sort().join()
check('Dragon: alemán, inglés, francés e italiano', L('WEST', ['de', 'en', 'fr', 'it']) === 'de,en,fr,it')
check('si no se sabe, todos', L('WEST', null) === 'de,en,es,fr,it,pt')
check('una japonesa, los asiáticos de su expansión', L('JP', ['ja', 'ko', 'zh']) === 'ja,ko,zh' && L('JP', null) === 'ja')
console.log(fails ? `\n❌ ${fails} FALLOS` : '\n✅ TODO BIEN'); process.exit(fails ? 1 : 0)
