// Tanda 1695 — La app: lo apuntado sin red no se pierde y nunca dice algo que no es. Con las reglas de verdad
// (base/pendientes-reglas.js y base/red.js) y el react-query de la app: apuntar sin red, cerrar, cambiar de versión y
// de cuenta, volver y enviarse UNA vez; lo que se cortó a medio enviar no se repite; un vacío que es un fallo no pisa
// lo guardado; y los avisos, sin inglés ni códigos.
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
const REPO = process.env.PD_RAIZ || '/home/user/pingu', R = `${REPO}/app-movil/src/`
let fails = 0
const check = (l, ok, x = '') => { if (!ok) fails++; console.log(`${ok ? '  ok ' : '  FALLA '} ${l}${!ok && x !== '' ? ' — ' + String(typeof x === 'string' ? x : JSON.stringify(x)).slice(0, 400) : ''}`) }
const G = await import(`${R}base/pendientes-reglas.js`), W = await import(`${R}base/red.js`)
const { QueryClient, onlineManager, hydrate, MutationObserver } = createRequire(`${REPO}/app-movil/package.json`)('@tanstack/react-query')
const espera = (ms = 20) => new Promise((r) => setTimeout(r, ms))

console.log('── Lo que queda por enviar ──')
const K = ['coleccion', 'anadir']
let disco = {}
const enTexto = (m) => ({ mutationKey: m.options.mutationKey, scope: m.options.scope, state: { ...m.state, context: undefined } })
// Una app recién abierta, con el mismo disco. `enviados` es lo que llega a la base.
const abrir = (enviados, { falla = null, tarda = 0 } = {}) => {
  const c = new QueryClient({ defaultOptions: { mutations: { networkMode: 'always' } } })
  c.setMutationDefaults(K, { scope: { id: 'coleccion' }, networkMode: 'online', mutationFn: async (v) => { if (tarda) await espera(tarda); if (falla) throw new Error(falla); enviados.push(v._id) } })
  c.getMutationCache().subscribe((e) => { if (e.type !== 'removed') disco = JSON.parse(JSON.stringify(G.trasCambiar(disco, e.mutation, enTexto))) })
  const apuntar = (id, yo = 'ane') => new MutationObserver(c, { mutationKey: K }).mutate({ _id: id, _yo: yo }).catch(() => {})
  const reponer = (yo) => { const r = G.paraReponer(disco, yo, new Set(c.getMutationCache().getAll().map(G.idDe))); hydrate(c, { mutations: r.poner, queries: [] }); c.resumePausedMutations(); return r }
  return { c, apuntar, reponer }
}
let env = []
onlineManager.setOnline(false)
let a = abrir(env); a.apuntar('uno'); a.apuntar('dos'); await espera()
check('sin red, dos cosas en el disco y ninguna enviada', Object.keys(disco).join() === 'uno,dos' && !env.length, disco)
check('  …sin arrastrar la colección de antes', !JSON.stringify(disco).includes('context":{'))
a.c.clear(); await espera()
check('cerrar sesión no las borra', Object.keys(disco).length === 2)
onlineManager.setOnline(true)
let b = abrir(env); b.reponer('bea'); await espera()
check('otra cuenta ni las ve ni las manda', !env.length && Object.keys(disco).length === 2)
b = abrir(env); b.reponer('ane'); b.reponer('ane'); await espera(60)
check('al volver ella (con otra versión de la app), se envían en orden y una sola vez', env.join() === 'uno,dos', env)
check('  …y salen del disco', Object.keys(disco).length === 0, disco)

env = []; onlineManager.setOnline(false)
a = abrir(env, { tarda: 200 }); a.apuntar('tres'); await espera(); onlineManager.setOnline(true); a.c.resumePausedMutations(); await espera(40)
check('mientras se envía queda marcada', disco.tres?.vuelo === true, disco)
const corte = JSON.parse(JSON.stringify(disco)); await espera(250); disco = corte; env = []
b = abrir(env); const r = b.reponer('ane'); await espera(40)
check('si se cerró a medio enviar no se repite (podría haber entrado): se dice', r.cortadas.map((x) => x.id).join() === 'tres' && !env.length, r)

disco = {}; env = []; onlineManager.setOnline(true)
a = abrir(env); a.apuntar('cuatro'); await espera()
check('con red no pasa por el disco', env.join() === 'cuatro' && Object.keys(disco).length === 0, disco)
onlineManager.setOnline(false); a = abrir(env, { falla: 'No queda' }); a.apuntar('cinco'); await espera(); onlineManager.setOnline(true); a.c.resumePausedMutations(); await espera(40)
check('si la base dice que no, sale del disco (la pantalla ya lo dice)', Object.keys(disco).length === 0, disco)
const viejo = { clientState: { mutations: [{ mutationKey: K, state: { isPaused: true, status: 'pending', variables: { _id: 'v', _yo: 'ane' } } }, { state: { isPaused: true, status: 'pending', variables: 'hola' } }] } }
check('se rescatan las que la 1.3.2 dejó en la caché', Object.keys(G.rescatar(viejo)).join() === 'v' && G.rescatar(null) && !Object.keys(G.rescatar(null)).length)

console.log('── Un vacío que es un fallo ──')
const caido = async () => { W.apuntarRespuesta(false); return [] }
check('una lista vacía porque la base no contestó es un error', await W.deVerdad(caido).then(() => false, () => true) && W.estaCaido())
check('una vacía de verdad es vacía', (await W.deVerdad(async () => { W.apuntarRespuesta(true); return [] })).length === 0 && !W.estaCaido())
check('si llegó algo, se enseña lo que llegó', (await W.deVerdad(async () => { W.apuntarRespuesta(false); return [1] })).length === 1)
check('vacío: listas, mapas y objetos sin nada; un cero también', [[], null, new Map(), { a: [], b: null }, { n: 0 }].every(W.vacio) && ![[1], { a: 1 }, 'x', true].some(W.vacio))

console.log('── Las palabras ──')
check('la red, en español', ['TypeError: Network request failed', 'Aborted', 'upstream connect error', 'Load failed'].every((x) => /mira tu conexión/.test(W.dicho(x))))
check('un código de la base no se enseña', ['new row violates row-level security policy', 'PGRST116', 'duplicate key value'].every((x) => /Prueba otra vez/.test(W.dicho(x))))
check('lo que dice la base en español se queda', W.dicho('Ya no queda: Oddish.') === 'Ya no queda: Oddish.')

console.log('── Puesto en la app ──')
const f = (p) => readFileSync(R + p, 'utf8')
check('lo que no se guarda en el móvil no espera red: falla y se dice', /mutations: \{ networkMode: 'always' \}/.test(f('base/datos.js')) && /shouldDehydrateMutation: \(\) => false/.test(f('base/datos.js')))
check('colección, ventas y mensajes sí esperan, con su dueño', ['datos/coleccion.js', 'tienda/datos.js', 'datos/mensajes.js'].every((p) => /networkMode: 'online'/.test(f(p))) && /const v = \{ _yo: yo, lineas/.test(f('tienda/datos.js')) && /_yo: yo, _id: `mio-/.test(f('pantallas/Mensajes.js')))
check('las consultas pasan por `deVerdad` y por el fetch vigilado', /deVerdad\(\(\) => f\(c\)\)/.test(f('base/datos.js')) && /fetch: vigilado/.test(f('base/supabase.js')) && /retry: false, timeout: 15_000/.test(f('base/supabase.js')))
check('el botón de un aviso se llama `hacer` en todas partes', !/alPulsar:/.test(f('piezas/ComprarEnTienda.js') + f('piezas/Pedido.js')))
console.log(fails ? `\n❌ ${fails} FALLAN` : '\n✅ TODO BIEN'); process.exit(fails ? 1 : 0)
