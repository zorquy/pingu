// Tanda 1715 — App: el cambio, con todo dentro; y «Ver en Correos» con el número puesto (web y app).
let fails = 0
const check = (l, ok, extra = "") => { if (!ok) fails++; console.log(`${ok ? "  ok " : "  FALLA "} ${l}${!ok && extra !== "" ? " — " + JSON.stringify(extra).slice(0, 400) : ""}`) }
const fin = () => { console.log(fails ? `\n❌ ${fails} FALLAN` : "\n✅ TODO BIEN"); process.exit(fails ? 1 : 0) }
import { readFileSync, mkdtempSync, writeFileSync } from "node:fs"
const R = process.env.PD_RAIZ || "/home/user/pingu", lee = (f) => readFileSync(`${R}/${f}`, "utf8")

const P = await import(`${R}/js/cambio-propuesta-puro.js`)
const it = (quien, precio) => ({ quien, precio, cantidad: 1 })
const venta = { items: [it('a', 40)], dinero: 40, envio_tipo: 'certificado', envio_precio: 7.06 }, cambio = { items: [it('a', 20), it('b', 30)], dinero: 0, envio_tipo: 'certificado', envio_precio: 7.06 }
check('si solo manda uno, vale el envío elegido', P.enviosDelTrato(venta)[0].precio === 7.06 && P.enviosDelTrato(venta).length === 1)
check('en un cambio, cada uno el suyo', P.enviosDelTrato(cambio).map((x) => x.tipo).join() === 'normal,certificado', P.enviosDelTrato(cambio))
check('sin cartas no se cae', P.enviosDelTrato({}).length === 0)
check('el enlace lleva el número, sin espacios y sin nada raro', P.enCorreos(' PQ7F 3A0 ').endsWith('?tracking-number=PQ7F3A0') && P.enCorreos('a&b=c').endsWith('=a%26b%3Dc'))
const T = lee('app-movil/src/pantallas/Trato.js'), D = lee('app-movil/src/piezas/DatosDelTrato.js'), W = lee('js/cambio-propuesta.js')
check('la web y la app usan el mismo enlace', /href="\$\{enCorreos\(seg\)\}"/.test(W) && /abrirFuera\(enCorreos\(e\.seg\)\)/.test(D) && !/localizador\/envios/.test(W + D + T))
check('la web sigue copiando el número', /clipboard\?\.writeText\(correos\.dataset\.cpCorreos\)/.test(W))
check('al tocar Correos en la app, también se copia', /copiar\(\); abrirFuera/.test(D))
check('salen los dos envíos, el tuyo también', /enviosDelTrato\(o\)\.map/.test(D) && /mio: e\.quien === yo/.test(D))
check('en «Datos del trato» está lo de la web', ['Pagas tú', 'El envío', 'Dónde se lo mandas', 'Dónde te llega', 'Lo que os dijisteis', 'Lo que valen hoy', 'Aceptado'].every((x) => T.includes(x)))
check('se abre solo cuando te toca pagar o mandar', /leToca = o\.estado === 'aceptada' && \(faltaMandar\(o, yo\) \|\| faltaPagar\(o, yo\)\)/.test(T) && /abierto=\{leToca\}/.test(T))
fin()
