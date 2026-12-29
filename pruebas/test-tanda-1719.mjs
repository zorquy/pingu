// Tanda 1719 — App: quién tiene lo que buscas, los productos de una expansión y lo raro de un logro.
let fails = 0
const check = (l, ok, extra = "") => { if (!ok) fails++; console.log(`${ok ? "  ok " : "  FALLA "} ${l}${!ok && extra !== "" ? " — " + JSON.stringify(extra).slice(0, 400) : ""}`) }
const fin = () => { console.log(fails ? `\n❌ ${fails} FALLAN` : "\n✅ TODO BIEN"); process.exit(fails ? 1 : 0) }
import { readFileSync, mkdtempSync, writeFileSync } from "node:fs"
const R = process.env.PD_RAIZ || "/home/user/pingu", lee = (f) => readFileSync(`${R}/${f}`, "utf8"), A = "app-movil/src/"
const suelto = async (f) => { const d = mkdtempSync("/tmp/t-"); writeFileSync(`${d}/m.mjs`, lee(f).replaceAll("\x27../../../js/", `\x27${R}/js/`)); return import(`${d}/m.mjs`) }

const { textoDeReparto } = await import(`${R}/js/logro-objetivo.js`)
const tuyo = lee(A + 'pantallas/Logros.js'), enc = lee(A + 'piezas/Encontrar.js'), dat = lee(A + 'datos/encontrar.js'), ti = lee(A + 'pantallas/Tienda.js')
const app = (p, t) => textoDeReparto(p, t).replace(/\bla\b/, 'lo').replace(/^La\b/, 'Lo')
check('un logro: «Lo tiene el 13 %»', app(13, 100) === 'Lo tiene el 13 %' && app(0, 100) === 'Nadie lo tiene aún' && app(1, 1000) === 'Lo tiene menos del 1 %' && tuyo.includes(".replace(/\\bla\\b/, 'lo').replace(/^La\\b/, 'Lo')"))
check('¿La tengo?: tienes, la buscas o te falta', /`Tienes \$\{n\}`/.test(enc) && /'La buscas'/.test(enc) && /'Te falta'/.test(enc))
check('…y sin saberlo aún no dice «Te falta»', /if \(!yo \|\| !lineas\) return null/.test(enc))
check('nada sale vacío: ni los cruces ni las tiendas', /if \(!F\.length\) return null/.test(enc) && /if \(!T\.length\) return null/.test(enc))
check('los cruces, solo si vas', /enabled: Boolean\(id && yo && si\)/.test(dat) && /voy=\{Boolean\(e\.voy\)\}/.test(lee(A + 'pantallas/Evento.js')))
check('la tienda se abre por «Las que buscas»', /useState\(buscas \? 'lista' : ''\)/.test(ti) && /sec === 'lista' \? \{ de_tu_lista: true \}/.test(ti))
const sql = lee('supabase-esquema-actual.sql')
check('las funciones existen en la base', ['tiendas_con_mis_deseos', 'evento_cruces', 'tienda_escaparate', 'logros_reparto'].every((f) => sql.includes(`FUNCTION public.${f}(`)) && /f->>'de_tu_lista'/.test(sql))
const exp = lee(A + 'pantallas/Expansion.js')
check('«Sus productos» solo si los hay, y la pantalla existe', /sellado\.length > 0 && <Fila titulo="Sus productos"/.test(exp) && /name="ProductosDeSet"/.test(lee(A + 'App.js')))
check('la expansión no enseña lo que vale (PINGU lo quitó)', !/Lo tuyo/.test(exp))
fin()
