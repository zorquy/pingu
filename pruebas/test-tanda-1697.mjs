// 1697: la primera vez sin red, y lo que ya no está, se dicen (antes: huecos grises o una pantalla vacía).
import { readFileSync } from 'node:fs'
const A = `${process.env.PD_RAIZ || '/home/user/pingu'}/app-movil/src/`, lee = (p) => readFileSync(A + p, 'utf8')
let fails = 0; const check = (q, ok) => { console.log(ok ? '✅' : '❌ FALLA', q); if (!ok) fails++ }
const B = lee('piezas/base.js')
check('sin red y sin nada guardado, los huecos lo dicen', /function Siluetas[\s\S]{0,420}usarHayRed\(\)[\s\S]{0,420}titulo="Sin cobertura"/.test(B))
check('la píldora encogida tiene nombre para el lector de pantalla', /accessibilityLabel=\{red \? 'PokeDoc no contesta' : 'Sin cobertura'\}/.test(lee('piezas/SinCobertura.js')))
for (const [f, t] of [['Tema', 'Este tema ya no está'], ['Curso', 'Este curso ya no está'], ['Foro', 'Esta sala ya no está'], ['Guia', 'Esta guía ya no está'], ['Persona', 'Esta cuenta ya no está'], ['Torneo', 'Este torneo ya no está'], ['Album', 'Este álbum ya no está']]) check(`${f}: «${t}»`, lee(`pantallas/${f}.js`).includes(t))
check('sin perfil aún, «Hola» y sin coma', /'Alguien' \? 'Hola' :/.test(lee('pantallas/Inicio.js')))
check('iPhone: «Tiempo» entero en la isla', /Text\("Tiempo"\)\.lineLimit\(1\)\.minimumScaleFactor/.test(lee('../targets/widgets/Ronda.swift')))
console.log(fails ? `\n❌ ${fails} FALLAN` : '\n✅ TODO BIEN'); process.exit(fails ? 1 : 0)
