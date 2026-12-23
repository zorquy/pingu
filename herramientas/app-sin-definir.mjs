// Nombres que se usan y no existen, en toda la app nativa: en un móvil eso cierra la pantalla, y al
// empaquetar no se nota. Recorre app-movil/src con el analizador que ya trae Metro.
import { createRequire } from 'module'
import fs from 'fs'
import path from 'path'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu', APP = path.join(RAIZ, 'app-movil')
const require = createRequire(path.join(APP, 'package.json'))
const { parse } = require('@babel/parser'), traverse = require('@babel/traverse').default
const DE_FABRICA = new Set('globalThis undefined NaN Infinity Object Array String Number Boolean Math JSON Date Map Set WeakMap Promise RegExp Error TypeError Symbol Intl console setTimeout clearTimeout setInterval clearInterval requestAnimationFrame cancelAnimationFrame fetch URL URLSearchParams AbortController AbortSignal require __DEV__ parseInt parseFloat isNaN encodeURIComponent decodeURIComponent structuredClone queueMicrotask localStorage sessionStorage performance arguments btoa atob FormData Blob crypto module process TextEncoder TextDecoder Uint8Array ArrayBuffer Buffer document window self Response'.split(' '))
export function sinDefinir(texto, nombre = '') {
  const L = []
  traverse(parse(texto, { sourceType: 'module', plugins: ['jsx'], sourceFilename: nombre }), {
    Program: { exit(p) { for (const [k, n] of Object.entries(p.scope.globals)) if (!DE_FABRICA.has(k)) L.push(`${nombre}:${n.loc.start.line} ${k}`) } },
  })
  return L
}
// Un gancho (useX, usarX) después de un `return`, en la misma función: la pantalla se cae el día que ese return salta.
export function ganchosTarde(texto, nombre = '') {
  const L = []
  const HOOK = /^(use[A-Z]|usar[A-Z])/
  traverse(parse(texto, { sourceType: 'module', plugins: ['jsx'], sourceFilename: nombre }), {
    Function(p) {
      if (p.node.body.type !== 'BlockStatement') return
      let corte = null
      p.get('body.body').forEach((st) => {
        if (!corte) { st.traverse({ Function(q) { q.skip() }, ReturnStatement() { corte = st } }); if (st.isReturnStatement()) corte = null; if (corte === st) return }
        if (corte) { const mira = (c) => { const n = c.node.callee.name || c.node.callee.property?.name || ''; if (HOOK.test(n)) L.push(`${nombre}:${c.node.loc.start.line} ${n}`) }; st.traverse({ Function(q) { q.skip() }, CallExpression: mira }) }
      })
    },
  })
  return L
}
const de = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((x) => (x.isDirectory() ? de(path.join(d, x.name)) : /\.js$/.test(x.name) ? [path.join(d, x.name)] : []))
export const enLaApp = (mira = sinDefinir) => de(path.join(APP, 'src')).flatMap((f) => mira(fs.readFileSync(f, 'utf8'), path.relative(APP, f)))
if (process.argv[1]?.endsWith('app-sin-definir.mjs')) { const L = [...enLaApp(), ...enLaApp(ganchosTarde).map((x) => `gancho tarde ${x}`)]; console.log(L.length ? L.join('\n') : 'ninguno sin definir ni gancho tarde'); process.exit(L.length ? 1 : 0) }
