// Tanda 1721 — Las animaciones, más tranquilas: un solo sitio para los muelles y sin rebotes.
let fails = 0
const check = (l, ok, extra = "") => { if (!ok) fails++; console.log(`${ok ? "  ok " : "  FALLA "} ${l}${!ok && extra !== "" ? " — " + JSON.stringify(extra).slice(0, 400) : ""}`) }
const fin = () => { console.log(fails ? `\n❌ ${fails} FALLAN` : "\n✅ TODO BIEN"); process.exit(fails ? 1 : 0) }
import { readFileSync, readdirSync } from "node:fs"
const S = `${process.env.PD_RAIZ || "/home/user/pingu"}/app-movil/src/`, lee = (f) => readFileSync(S + f, "utf8")
const todos = readdirSync(S, { recursive: true }).filter((f) => f.endsWith(".js") && f !== "base/muelle.js")
check("hay app que mirar", todos.length > 100, todos.length)
const con = (re) => todos.filter((f) => re.test(lee(f)))
check("nadie pone un muelle por su cuenta", !con(/withSpring\(|\.springify\(/).length, con(/withSpring\(|\.springify\(/))
check("ni curvas que rebotan", !con(/Easing\.(back|elastic|bounce)|Bounce(In|Out)/).length, con(/Easing\.(back|elastic|bounce)|Bounce(In|Out)/))
const m = lee("base/muelle.js")
// Reanimated 4 da peso 4 si no se dice: era lo que hacía rebotar todo.
check("el muelle dice su peso y no se pasa de largo", /mass: 1/.test(m) && /overshootClamping: true/.test(m))
const r = Number(m.match(/rigidez = (\d+)/)?.[1]), am = m.match(/damping: ([^,}]+)/)?.[1]
check("amortiguado del todo", r > 0 && new Function("rigidez", `return ${am}`)(r) >= 2 * Math.sqrt(r) - 0.01, { r, am })
const f = con(/\bfiesta\(/)
check("la fiesta, solo donde se gana algo", f.length > 0 && f.every((x) => ["piezas/Escena.js", "pantallas/TorneoJugar.js", "pantallas/TuAnio.js"].includes(x)), f)
const T = lee("piezas/Toque.js")
check("tocar apenas hunde", /hunde = 0\.98/.test(T) && /0\.97/.test(T))
check("…y respeta lo apagado que ya estaba", /StyleSheet\.flatten/.test(T))
fin()
