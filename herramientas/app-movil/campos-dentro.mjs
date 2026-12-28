// Un componente definido DENTRO de otro es un tipo nuevo en cada pintado: React lo desmonta y, si lleva un campo de
// texto, el teclado se cierra tras la primera letra (tanda 1731). Esto los busca en toda la app.
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path'
const RAIZ = process.env.PD_RAIZ || '/home/user/pingu'
const req = createRequire(RAIZ + '/app-movil/package.json'); const { parse } = req('@babel/parser'); const traverse = req('@babel/traverse').default
const CAMPO = /^(TextInput|Campo\w*|Buscador\w*|Escribir\w*|BottomSheetTextInput)$/
export function malos(codigo) {
  const M = []; const ast = parse(codigo, { sourceType: 'module', plugins: ['jsx'] })
  traverse(ast, { Function(p) {
    const n = p.node.id?.name || (p.parentPath.isVariableDeclarator() && p.parent.id.name)
    if (!n || !/^[A-Z]/.test(n) || !p.getFunctionParent()) return
    let lleva = null; p.traverse({ JSXOpeningElement(q) { const x = q.node.name.name; if (CAMPO.test(x)) lleva = x } })
    if (!lleva) return
    // Usado como etiqueta (<Dinero/>), no llamado como función: solo así se desmonta.
    let etiqueta = false; p.getFunctionParent().traverse({ JSXOpeningElement(q) { if (q.node.name.name === n) etiqueta = true } })
    if (etiqueta) M.push({ n, lleva, linea: p.node.loc.start.line })
  } })
  return M
}
export function todos() {
  const L = []; const ver = (d) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const r = path.join(d, f.name); if (f.isDirectory()) ver(r); else if (f.name.endsWith('.js')) for (const m of malos(fs.readFileSync(r, 'utf8'))) L.push(`${path.relative(RAIZ, r)}:${m.linea} ${m.n} lleva ${m.lleva}`) } }
  ver(RAIZ + '/app-movil/src'); return L
}
if (process.argv[1]?.endsWith('campos-dentro.mjs')) console.log(todos().join('\n') || 'ninguno')
