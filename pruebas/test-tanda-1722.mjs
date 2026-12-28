// Tanda 1722 — Elegir varias cartas en la app: la elección, lo que guarda y cómo se deshace.
let fails = 0
const check = (l, ok, extra = "") => { if (!ok) fails++; console.log(`${ok ? "  ok " : "  FALLA "} ${l}${!ok && extra !== "" ? " — " + JSON.stringify(extra).slice(0, 400) : ""}`) }
const fin = () => { console.log(fails ? `\n❌ ${fails} FALLAN` : "\n✅ TODO BIEN"); process.exit(fails ? 1 : 0) }
import { readFileSync, mkdtempSync, writeFileSync } from "node:fs"
const R = process.env.PD_RAIZ || "/home/user/pingu", S = `${R}/app-movil/src/`, lee = (f) => readFileSync(S + f, "utf8")
const suelto = async (f, cambia) => { const d = mkdtempSync("/tmp/t-"); writeFileSync(`${d}/m.mjs`, cambia(lee(f)).replaceAll("'../../../js/", `'${R}/js/`)); return import(`${d}/m.mjs`) }

const { crearEleccion } = await suelto("piezas/eleccion.js", (s) => s.replace(/^import .*react'$/m, "const createContext = () => ({}), useContext = () => {}, useState = () => [], useSyncExternalStore = () => {}"))
const E = crearEleccion(), L = "abcdefghi".split("").map((k) => ({ k, carta: { id: k } }))
E.poner(L); E.agarrar("b")
check("mantener no elige todavía", !E.activa() && E.marca("b") === "agarrada" && E.marca("c") === null)
const antes = new Set()
E.pintar(antes, "b", "e")
check("arrastrar: de la primera a la que está debajo", E.activa() && E.elegidas().map((x) => x.k).join("") === "bcde")
E.pintar(antes, "b", "c"); check("volver atrás suelta", E.elegidas().map((x) => x.k).join("") === "bc")
E.pintar(antes, "b", "a"); check("y hacia arriba también", E.cuantas() === 2 && E.marca("a") === true && E.marca("c") === false)
E.pintar(E.foto(), "a", "a", true); check("empezar en una elegida la quita", E.cuantas() === 1 && E.marca("a") === false)
E.poner(L.slice(4)); E.todas(); check("«Todas» son las que deja el filtro, y no suelta las escondidas", E.cuantas() === 6 && E.todasPuestas())
E.todas(); check("otra vez, ninguna de las que se ven", E.cuantas() === 1 && E.elegidas()[0].carta.id === "b")
E.salir(); check("salir lo deja limpio", !E.activa() && E.cuantas() === 0 && E.marca("a") === null)

// Una base de mentira con lo justo, para ver que deshacer deja todo como estaba.
globalThis.__B = { user_collection: [], user_wants: [], user_albums: [] }
const falso = `const supabase = { from: (t) => { const F = []; let que = 'leer', cuerpo; const q = {
  select: () => q, insert: (c) => (que = 'meter', cuerpo = [].concat(c), q), update: (c) => (que = 'cambiar', cuerpo = c, q), delete: () => (que = 'borrar', q),
  eq: (k, v) => (F.push((x) => x[k] === v), q), in: (k, v) => (F.push((x) => v.includes(x[k])), q), maybeSingle: () => (q.uno = 1, q),
  then: (bien) => { const B = globalThis.__B, S = B[t].filter((x) => F.every((f) => f(x))); let data = S
    if (que === 'meter') { data = cuerpo.map((c) => ({ id: 'n' + Math.random(), cambio: 0, ...c })); B[t].push(...data) } else if (que === 'cambiar') S.forEach((x) => Object.assign(x, cuerpo)); else if (que === 'borrar') B[t] = B[t].filter((x) => !S.includes(x))
    return Promise.resolve({ data: q.uno ? data[0] : data }).then(bien) } }; return q } }
const D = { traducir: (e) => e, deseosTachadosPor: () => [], actualizar: async (id, c) => Object.assign(globalThis.__B.user_collection.find((x) => x.id === id), c),
  anadirVarias: async (yo, F, market) => F.map((f) => { const B = globalThis.__B.user_collection, ya = B.find((x) => x.card_id === f.card_id && x.idioma === f.idioma && x.variante === f.variante); if (ya) { ya.cantidad += f.cantidad; return { ...ya } } const l = { id: 'n' + Math.random(), user_id: yo, market, cambio: 0, ...f }; B.push(l); return { ...l } }) }
const anadirDeseos = async (yo, L) => { const n = L.filter((d) => !globalThis.__B.user_wants.some((x) => x.card_id === d.card_id)).map((d) => ({ id: 'w' + d.card_id, user_id: yo, ...d })); globalThis.__B.user_wants.push(...n); return n }`
const V = await suelto("datos/varias.js", (s) => s.replace(/^import \{ supabase \}.*$/m, falso).replace(/^import \* as D.*$/m, "").replace(/^import \{ anadirDeseos \}.*$/m, ""))
const B = globalThis.__B, linea = (id, mas) => ({ id, user_id: "yo", card_id: id, market: "WEST", idioma: "es", estado: "NM", variante: "normal", cantidad: 1, cambio: 0, ...mas })
const foto = () => JSON.stringify(B.user_collection.map(({ id, ...x }) => x).sort((a, b) => a.card_id.localeCompare(b.card_id)), (k, v) => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v))
B.user_collection = [linea("x", { precio_compra: 12, notas: "de Ana", gradeo: "PSA 9", valor_manual: null, created_at: "2026-01-02" }), linea("y", { cantidad: 3, cambio: 3 })]
let era = foto(), r = await V.quitarLas("yo", B.user_collection.map((l) => ({ ...l })))
check("quitar: una copia de cada una", B.user_collection.length === 1 && B.user_collection[0].cantidad === 2 && B.user_collection[0].cambio === 2 && r.texto === "2 copias quitadas", r.texto)
await r.deshacer(); check("deshacer la devuelve entera: precio, nota, nota de gradeo y fecha", foto() === era, foto())
r = await V.anadirLas("yo", [{ card_id: "y", market: "WEST", idioma: "es", estado: "NM", variante: "normal", cantidad: 1 }, { card_id: "z", market: "WEST", idioma: "es", estado: "NM", variante: "reverse", cantidad: 2 }, { card_id: "z", market: "WEST", idioma: "es", estado: "NM", variante: "reverse", cantidad: 1 }])
check("añadir: la que ya tienes sube y las repetidas se juntan", B.user_collection.find((l) => l.card_id === "y").cantidad === 4 && B.user_collection.filter((l) => l.card_id === "z").length === 1 && r.texto === "4 cartas añadidas", r.texto)
await r.deshacer(); check("deshacer añadir: como estaba", foto() === era, foto())
r = await V.darLas("yo", B.user_collection.map((l) => ({ ...l })), 2); check("dar: una de cada, sin tocar las que ya das", B.user_collection.find((l) => l.card_id === "y").cambio === 3 && B.user_collection.find((l) => l.card_id === "x").cambio === 1 && r.texto === "1 carta en lo que das · 2 no las tienes", r.texto)
await r.deshacer(); check("deshacer dar", foto() === era)
r = await V.dejarDeDarLas("yo", B.user_collection.filter((l) => l.cambio > 0).map((l) => ({ ...l }))); await r.deshacer(); check("dejar de dar y deshacer devuelve las tres que dabas", foto() === era)
B.user_wants = [{ id: "w1", user_id: "yo", card_id: "x", idioma: "en", notas: "mint", prioridad: 2, created_at: "2026-03-01" }]
r = await V.quererLas("yo", [{ id: "x" }, { id: "q" }, { id: "q" }]); check("quiero: solo las que faltaban", r.texto === "1 en Quiero" && B.user_wants.length === 2, r.texto); await r.deshacer()
r = await V.dejarDeQuererLas("yo", [...B.user_wants]); await r.deshacer(); check("quitar de Quiero y deshacer conserva idioma, nota y fecha", B.user_wants.length === 1 && B.user_wants[0].notas === "mint" && B.user_wants[0].idioma === "en" && B.user_wants[0].created_at === "2026-03-01", B.user_wants)
const al = V.llenarAlbum({ cartas: [{ id: "a" }, null, { id: "b" }], paginas: 1, rejilla: "3x3" }, [{ id: "a" }, { id: "c" }, { id: "d" }])
check("álbum: primero el hueco, luego al final, y la que está no se repite", al.estaban === 1 && al.entran === 2 && al.cartas[1]?.id === "c" && al.cartas[3]?.id === "d", al)

const P = { Expansion: "lados", Cuenta: "lados", Cambios: "", Buscar: "lados" }
for (const p of Object.keys(P)) { const s = lee(`pantallas/${p}.js`); check(`${p}: elegir, botón y barra`, /<Elegir E=/.test(s) && /<BotonDeElegir E=/.test(s) && /<BarraDeElegir E=/.test(s) && Boolean(P[p]) === /<Elegir [^>]*lados/.test(s)) }
// En Buscar, mi «E» tapaba la de los euros y buscar reventaba.
for (const f of ["pantallas/Expansion.js", "pantallas/Cuenta.js", "pantallas/Cambios.js", "pantallas/Buscar.js", "piezas/Elegir.js"]) { const s = lee(f), de = [...s.matchAll(/^import ([^']+) from/gm)].flatMap((m) => m[1].replace(/[{}]|\* as/g, "").split(",").map((x) => x.trim().split(" as ").pop())).filter(Boolean); const tapa = de.filter((n) => new RegExp(`(const|let|, ) ?${n.replace("$", "\\$")} = use|(const|let) ${n.replace("$", "\\$")} =`).test(s)); check(`${f}: nada tapa lo que importa`, !tapa.length, tapa) }
check("el menú ofrece «Seleccionar varias» solo si la lista lo tiene", /elegir && yo && \['checkSquare', 'Seleccionar varias'/.test(lee("pantallas/MenuDeCarta.js")))
fin()
