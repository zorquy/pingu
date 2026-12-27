// Tanda 1716 — App: lo que no es una carta no se añade, y la hoja de álbum torcida se recoloca.
let fails = 0
const check = (l, ok, extra = "") => { if (!ok) fails++; console.log(`${ok ? "  ok " : "  FALLA "} ${l}${!ok && extra !== "" ? " — " + JSON.stringify(extra).slice(0, 400) : ""}`) }
const fin = () => { console.log(fails ? `\n❌ ${fails} FALLAN` : "\n✅ TODO BIEN"); process.exit(fails ? 1 : 0) }
import { readFileSync, mkdtempSync, writeFileSync } from "node:fs"
const R = process.env.PD_RAIZ || "/home/user/pingu", lee = (f) => readFileSync(`${R}/${f}`, "utf8")

const d = mkdtempSync('/tmp/esc-')
writeFileSync(`${d}/i.mjs`, lee('app-movil/src/base/idioma-de-texto.js').replace(/'\.\.\/\.\.\/\.\.\/js\//g, `'${R}/js/`))
writeFileSync(`${d}/e.mjs`, lee('app-movil/src/base/escaner-decidir.js').replace(/'\.\.\/\.\.\/\.\.\/js\//g, `'${R}/js/`).replace("'./idioma-de-texto.js'", "'./i.mjs'"))
writeFileSync(`${d}/h.mjs`, lee('app-movil/src/base/hoja-de-album.js'))
const { mirador, noEsCarta } = await import(`${d}/e.mjs`), { FORMAS, encajar, rejilla, repetidas } = await import(`${d}/h.mjs`)
const fila = (id, num, total, nombre) => [id, 'WEST', 'sv1', num, nombre, nombre, nombre, total, 'SVI', 'Escarlata'].join('\t')
const mira = (P, lineas = [], numerosDe = []) => { const m = mirador(); m.visto({ serie: 0, hay: true, vistas: 5, parecidas: P }); if (lineas.length) m.leido({ serie: 0, lineas, toda: false }); if (numerosDe.length) m.sumar(0, numerosDe); return m.juzgar() }
const fuego = { fila: fila('sv1-257', '257', '198', 'Energía Fuego'), parecido: 0.62 }
check('un libro rojo no es una energía', noEsCarta(mira([fuego])) && !mira([fuego]).segura)
check('una carta de verdad, sí', !noEsCarta(mira([{ ...fuego, parecido: 0.9 }])) && mira([{ ...fuego, parecido: 0.9 }]).segura)
const numero = [{ texto: '123/198', x: 0.1, y: 0.95, alto: 0.02, ancho: 0.1 }]
const otra = mira([fuego], numero, [{ fila: fila('sv1-123', '123', '198', 'Pikachu'), parecido: 0.21 }])
check('una de otro juego con un número como el nuestro, tampoco', noEsCarta(otra), otra)
const brillo = mira([fuego], [...numero, { texto: 'Pikachu', x: 0.1, y: 0.05, alto: 0.05, ancho: 0.4 }], [{ fila: fila('sv1-123', '123', '198', 'Pikachu'), parecido: 0.35 }])
check('una nuestra con mucho brillo, si se le lee el nombre y el número, sí', !noEsCarta(brillo) && brillo.carta?.id === 'sv1-123', { id: brillo.carta?.id, n: brillo.numero, nom: brillo.nombre, casa: brillo.casa, f: brillo.fuerza })
// La hoja: una rejilla girada, movida y más pequeña que la de la pantalla.
const f = FORMAS[0], W = 360, H = 480, G = rejilla(f, W, H), a = 0.12, esc = 0.8
const real = (x, y) => { const u = (x - W / 2) * esc, v = (y - H / 2) * esc; return [W / 2 + 14 + u * Math.cos(a) - v * Math.sin(a), H / 2 - 9 + u * Math.sin(a) + v * Math.cos(a)] }
const carta = (c) => { const cx = c.x + c.w / 2, cy = c.y + c.h / 2, w = c.w * 0.45, h = w / 0.716; return [[-w, -h], [w, -h], [w, h], [-w, h]].flatMap(([p, q]) => real(cx + p, cy + q)) }
const L = G.map((c, i) => ([0, 2, 4, 5, 7].includes(i) ? { p: 0.9, q: carta(c) } : null)), N = encajar(L, G, f)
const error = (N) => Math.max(...N.map((c, i) => { const [x, y] = real(G[i].x + G[i].w / 2, G[i].y + G[i].h / 2); return Math.hypot(c.x + c.w / 2 - x, c.y + c.h / 2 - y) }))
check('con cinco cartas sabe dónde están los nueve huecos', N && error(N) < 1, N && error(N))
check('y de qué tamaño son', Math.abs(N[0].w - G[0].w * esc) < 1.5, [N[0].w, G[0].w * esc])
const mala = L.map((x, i) => (i === 7 ? { p: 0.8, q: carta(G[1]) } : x)); mala[6] = { p: 0.9, q: carta(G[6]) }
check('una mal leída no la descoloca', error(encajar(mala, G, f)) < 1.5, error(encajar(mala, G, f)))
check('con tres no se fía', encajar(L.map((x, i) => (i > 4 ? null : x)), G, f) === null)
check('si están todas en la misma línea, tampoco', encajar(rejilla(FORMAS[3], W, H).map((c, i) => (i < 4 ? { p: 0.9, q: carta(c) } : null)), rejilla(FORMAS[3], W, H), FORMAS[3]) === null)
check('la misma carta en dos huecos se queda en el suyo', [...repetidas(G.map((c, i) => (i < 2 ? { p: 0.9, q: [G[1]].flatMap((c) => [c.x, c.y, c.x + c.w, c.y, c.x + c.w, c.y + c.h, c.x, c.y + c.h]) } : null)), G)].join() === '0')
const S = lee('app-movil/src/pantallas/HojaDeAlbum.js'), K = lee('app-movil/src/piezas/Camara.js')
check('lo que tú ya has dicho no se pisa', /const pon = \(i, c\) => cambiar\(i, \(f\) => \(f\.dicha \? \{\} : c\)\)/.test(S))
check('la cámara y las fotos usan el mismo listón', /if \(noEsCarta\(j\)\)/.test(K) && /nada = noEsCarta/.test(K) && !/0\.42/.test(K))
fin()
