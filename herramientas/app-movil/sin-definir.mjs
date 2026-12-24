// Los nombres que la app usa sin importarlos ni declararlos. En la app no los caza nadie hasta que esa
// pantalla se abre (y entonces se cierra), así que se miran todos aquí, en un segundo.
import { createRequire } from 'node:module'
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu', APP = path.join(RAIZ, 'app-movil')
const req = createRequire(path.join(APP, 'package.json'))
const { parse } = req('@babel/parser'), traverse = req('@babel/traverse').default
const SABIDOS = new Set('globalThis window document navigator console fetch AbortSignal setTimeout clearTimeout setInterval clearInterval requestAnimationFrame cancelAnimationFrame requestIdleCallback Promise Map Set WeakMap WeakSet Array Object String Number Boolean Math Date JSON Intl RegExp Error TypeError Symbol Proxy Reflect URL URLSearchParams FormData Blob Headers AbortController TextDecoder TextEncoder Uint8Array Uint8ClampedArray Uint16Array Int32Array Float32Array ArrayBuffer DataView BigInt parseInt parseFloat isNaN isFinite NaN Infinity undefined encodeURIComponent decodeURIComponent encodeURI atob btoa structuredClone performance require module process __DEV__ localStorage alert queueMicrotask arguments Response Request Function crypto global'.split(' '))
const ficheros = (d) => readdirSync(d, { withFileTypes: true }).flatMap((x) => (x.isDirectory() ? ficheros(path.join(d, x.name)) : /\.js$/.test(x.name) ? [path.join(d, x.name)] : []))
export function sinDefinir() {
  const mal = []
  for (const f of ficheros(path.join(APP, 'src'))) {
    const arbol = parse(readFileSync(f, 'utf8'), { sourceType: 'module', plugins: ['jsx'] })
    traverse(arbol, { Program(p) {
      for (const n of Object.keys(p.scope.globals)) if (!SABIDOS.has(n)) mal.push(`${path.relative(APP, f)}: ${n}`)
      p.traverse({ JSXOpeningElement(q) { let n = q.node.name; while (n.type === 'JSXMemberExpression') n = n.object; if (/^[A-Z]/.test(n.name) && !q.scope.hasBinding(n.name)) mal.push(`${path.relative(APP, f)}: <${n.name}>`) } })
    } })
  }
  return [...new Set(mal)]
}
if (process.argv[1] === new URL(import.meta.url).pathname) { const m = sinDefinir(); console.log(m.length ? m.join('\n') : 'ninguno') }
