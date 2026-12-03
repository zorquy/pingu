// Mudar los porqués largos de un fichero a SCHEMA (tanda 1528; la 780 lo hizo a
// mano con la portada). Aquí no hay build step: un comentario es un byte que
// baja cada visitante, y en Mi colección eran más de la mitad de lo que pesa
// comprimido (CSS 98 → 45 KB, JS 134 → 61). La regla es la de la 489 y la 780:
// el porqué largo vive en SCHEMA y en el fichero se queda solo lo de una línea.
//
//   node mudar-porques.mjs 1528 css/mi-coleccion.css [más ficheros]
//
// Escribe los ficheros sin sus comentarios largos y deja la sección de SCHEMA
// en $PD_SALIDA (por defecto, /tmp/porques-<tanda>.md), para pegarla. Cada
// entrada dice el fichero y la línea de código que va justo después
// («antes de …»), como la 780.
//
// Qué se muda: un comentario de bloque de más de una línea o de más de 110
// caracteres, y en JS una racha de dos o más líneas seguidas de `//` sola en su
// renglón (o una sola de más de 110). Lo que va detrás de código en su misma
// línea se queda. En JS los comentarios los encuentra `acorn` (un `//` dentro de
// una cadena o de una plantilla no es un comentario); en CSS no hay cadenas con
// `/*` (lo comprueba antes de tocar nada).
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const acorn = require('/opt/node-tools/node_modules/acorn')

const [tanda, ...ficheros] = process.argv.slice(2)
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
const SALIDA = process.env.PD_SALIDA || `/tmp/porques-${tanda}.md`
const LARGO = 110
let n = 0
const entradas = []

function comentariosCss(texto) {
  if (/["'][^"'\n]*\/\*/.test(texto)) throw new Error('hay un /* dentro de una cadena: no se toca a ciegas')
  const lista = []
  const re = /\/\*[\s\S]*?\*\//g
  let m
  while ((m = re.exec(texto))) lista.push({ start: m.index, end: m.index + m[0].length, tipo: 'bloque', valor: m[0].slice(2, -2) })
  return lista
}

function comentariosJs(texto) {
  const lista = []
  acorn.parse(texto, {
    ecmaVersion: 'latest',
    sourceType: 'module',
    allowHashBang: true,
    onComment: (bloque, valor, start, end) => lista.push({ start, end, tipo: bloque ? 'bloque' : 'linea', valor }),
  })
  return lista
}

// ¿El comentario ocupa sus renglones enteros (nada de código delante ni detrás)?
function solo(texto, c) {
  const ini = texto.lastIndexOf('\n', c.start - 1) + 1
  let fin = texto.indexOf('\n', c.end)
  if (fin < 0) fin = texto.length
  return { entero: !texto.slice(ini, c.start).trim() && !texto.slice(c.end, fin).trim(), ini, fin }
}

// Junta las rachas de `//` seguidas (cada una sola en su renglón).
function grupos(texto, lista) {
  const out = []
  for (const c of lista) {
    const s = solo(texto, c)
    const prev = out.at(-1)
    if (c.tipo === 'linea' && s.entero && prev && prev.tipo === 'linea' && prev.entero && !texto.slice(prev.fin + 1, s.ini).trim()) {
      prev.partes.push(c)
      prev.end = c.end
      prev.fin = s.fin
      continue
    }
    out.push({ ...c, ...s, partes: [c] })
  }
  return out
}

function textoDe(g) {
  if (g.tipo === 'linea') return g.partes.map((p) => p.valor.replace(/^ /, '')).join('\n')
  const lineas = g.valor.split('\n').map((l) => l.replace(/^\s*\* ?/, (x) => (/\*/.test(x) ? '' : x)))
  // quitar la sangría común
  const conTexto = lineas.slice(1).filter((l) => l.trim())
  const sangria = conTexto.length ? Math.min(...conTexto.map((l) => l.match(/^\s*/)[0].length)) : 0
  return [lineas[0].trim(), ...lineas.slice(1).map((l) => l.slice(sangria))].join('\n').trim()
}

const esLargo = (g) => (g.tipo === 'bloque' ? g.valor.includes('\n') || g.end - g.start > LARGO : g.partes.length > 1 || g.end - g.start > LARGO)

for (const f of ficheros) {
  const ruta = join(RAIZ, f)
  const texto = readFileSync(ruta, 'utf8')
  const lista = f.endsWith('.css') ? comentariosCss(texto) : comentariosJs(texto)
  const gs = grupos(texto, lista).filter(esLargo)
  let nuevo = ''
  let desde = 0
  const delFichero = []
  for (const g of gs) {
    if (g.entero) {
      // fuera los renglones enteros (y el salto de línea del último)
      nuevo += texto.slice(desde, g.ini)
      desde = Math.min(texto.length, g.fin + 1)
    } else {
      // detrás de código: se quita el comentario y los espacios de antes
      let a = g.start
      while (a > 0 && (texto[a - 1] === ' ' || texto[a - 1] === '\t')) a--
      nuevo += texto.slice(desde, a)
      // un espacio en su lugar si lo de detrás no es fin de línea: `a/*x*/b` no puede quedar `ab`
      if (texto[g.end] && texto[g.end] !== '\n') nuevo += ' '
      desde = g.end
    }
    // la línea de código que viene detrás, para encontrar el sitio
    // (sin ningún comentario: la línea siguiente puede ser la mitad de otro)
    let resto = ''
    let p = g.end
    for (const c of lista) {
      if (c.start < p) continue
      resto += texto.slice(p, c.start) + ' '
      p = c.end
    }
    resto += texto.slice(p)
    const ancla = (resto.split('\n').map((l) => l.trim()).find(Boolean) || '(final del fichero)').slice(0, 90)
    delFichero.push({ ancla, texto: textoDe(g) })
  }
  nuevo += texto.slice(desde)
  // un renglón en blanco doble que deja una mudanza se queda en uno
  nuevo = nuevo.replace(/\n{3,}/g, '\n\n')
  // Lo que queda tiene que ser LO MISMO para la máquina, o no se escribe nada.
  if (f.endsWith('.js')) {
    const arbol = (t) => JSON.stringify(acorn.parse(t, { ecmaVersion: 'latest', sourceType: 'module', allowHashBang: true }), (k, v) => (k === 'start' || k === 'end' || k === 'raw' && false ? undefined : v))
    if (arbol(texto) !== arbol(nuevo)) throw new Error(`${f}: el árbol cambia al quitar los comentarios`)
  } else {
    const plano = (t) => t.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\s+/g, ' ').replace(/ ?([{};:,>]) ?/g, '$1').trim()
    if (plano(texto) !== plano(nuevo)) throw new Error(`${f}: el CSS cambia al quitar los comentarios`)
  }
  writeFileSync(ruta, nuevo)
  for (const e of delFichero) {
    n++
    entradas.push(`**S${tanda}.${n}** · \`${f}\` · antes de \`${e.ancla.replace(/`/g, "'")}\`\n\n${e.texto.split('\n').map((l) => `> ${l}`.trimEnd()).join('\n')}\n`)
  }
  console.log(`${f}: ${gs.length} porqués mudados, ${texto.length} → ${nuevo.length} caracteres`)
}
writeFileSync(SALIDA, entradas.join('\n'))
console.log(`${n} entradas en ${SALIDA}`)
