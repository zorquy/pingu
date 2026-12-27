// Tanda 1717 — App: nueve temas.
let fails = 0
const check = (l, ok, extra = "") => { if (!ok) fails++; console.log(`${ok ? "  ok " : "  FALLA "} ${l}${!ok && extra !== "" ? " — " + JSON.stringify(extra).slice(0, 400) : ""}`) }
const fin = () => { console.log(fails ? `\n❌ ${fails} FALLAN` : "\n✅ TODO BIEN"); process.exit(fails ? 1 : 0) }
import { readFileSync, mkdtempSync, writeFileSync } from "node:fs"
const R = process.env.PD_RAIZ || "/home/user/pingu", lee = (f) => readFileSync(`${R}/${f}`, "utf8")

const s = lee('app-movil/src/base/tema.js'), i = s.indexOf('const T = ('), j = s.indexOf('export function Tema(')
const d = mkdtempSync('/tmp/tem-'); writeFileSync(`${d}/t.mjs`, s.slice(i, j).replace(/^const Contexto.*$/m, ''))
const { TEMAS, enNavidad, temasDeHoy } = await import(`${d}/t.mjs`)
check('son nueve', Object.keys(TEMAS).length === 9)
const lum = (h) => { const c = h.length === 4 ? [...h.slice(1)].map((x) => x + x) : h.slice(1).match(/../g); const [r, g, b] = c.map((x) => parseInt(x, 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }
const texto = { oscuro: [...s.matchAll(/(texto|medio): '(#[0-9a-f]+)'/gi)].slice(0, 2).map((m) => m[2]) }
const pares = [...s.matchAll(/export const (oscuro|claro) = \{([\s\S]*?)\}/g)]
const B = Object.fromEntries((pares.length ? pares : [...s.matchAll(/const (oscuro|claro) = \{([\s\S]*?)\}/g)]).map((m) => [m[1], Object.fromEntries([...m[2].matchAll(/(\w+): '(#[0-9a-fA-F]+)'/g)].map((x) => [x[1], x[2]]))]))
const mal = []
for (const [k, x] of Object.entries(TEMAS)) for (const l of ['oscuro', 'claro']) if (x[l]) {
  for (const f of ['fondo', 'caja', 'cajaAlta', 'barra']) for (const c of ['texto', 'medio']) { const r = contraste(x[l][c] || B[l][c], x[l][f]); if (r < 4.5) mal.push([k, l, c, f, r.toFixed(2)].join(' ')) }
  const r = contraste(...x[l].acento); if (r < 4.5) mal.push([k, l, 'botón', r.toFixed(2)].join(' '))
  for (const f of ['fondo', 'caja']) { const q = contraste(x[l].acento[0], x[l][f]); if (q < 3) mal.push([k, l, 'color sobre ' + f, q.toFixed(2)].join(' ')) }
}
check('se lee todo en los nueve, en claro y en oscuro', !mal.length && B.oscuro?.texto && B.claro?.medio, mal.length ? mal : Object.keys(B))
check('Navidad, del 22 de diciembre al 6 de enero', enNavidad(new Date(2026, 11, 22)) && enNavidad(new Date(2027, 0, 6)) && !enNavidad(new Date(2027, 0, 7)) && !enNavidad(new Date(2026, 11, 21)))
check('fuera de fecha no está en la lista', temasDeHoy(new Date(2027, 1, 1)).length === 8 && temasDeHoy(new Date(2026, 11, 27)).length === 9)
check('y quien la tenga puesta vuelve al de siempre', /\(tema !== 'navidad' \|\| enNavidad\(\)\) && TEMAS\[tema\]/.test(s))
check('se guarda en el móvil', /guardarPreferencia\('tema', m\)/.test(lee('app-movil/src/base/preferencias.js')) && !/__pref/.test(lee('app-movil/src/base/preferencias.js')))
fin()
