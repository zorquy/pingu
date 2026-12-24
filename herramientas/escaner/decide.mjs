// Lo que hace la app con lo que da la cadena (tuberia.py texto): ¿acierta?, ¿la da por segura y no es?, ¿y el idioma?
import fs from 'node:fs'
import { register } from 'node:module'
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n){ try { return await n(s,c) } catch (e) { return n(s+'.js',c) } }`))
const { mirador, cartaDeFila } = await import('/home/user/pingu/app-movil/src/base/escaner-decidir.js')
const F = fs.readFileSync(process.argv[2] + '/cartas.tsv', 'utf8').split('\n'), R = JSON.parse(fs.readFileSync(process.argv[3]))
const I = fs.readFileSync(process.argv[2] + '/indice.bin'), dim = I.readInt32LE(8), porNum = new Map(); F.forEach((f, i) => { const c = f.split('\t'); if (c[7]) { const k = `${c[3]}/${c[7]}`; (porNum.get(k) || porNum.set(k, []).get(k)).push(i) } })
const punto = (i, z) => { let s = 0; for (let j = 0; j < dim; j++) s += z[j] * I.readInt8(32 + i * dim + j); return s / 300 }
const cod = [...new Set(F.map((f) => f.split('\t')[8]).filter(Boolean))], T = {}, mal = []
for (const x of R) {
  const m = mirador({ codigos: cod }); if (x.V.length) m.visto({ serie: 0, hay: true, vistas: 3, parecidas: x.V.map(([i, s]) => ({ fila: F[i], parecido: s })) }); m.leido({ serie: 0, lineas: x.lineas, toda: true })
  const nn = m.numero; if (nn && x.z && !process.env.SIN_NUMERO) m.sumar(0, nn.formas.flatMap((y) => porNum.get(`${y}/${nn.total}`) || []).map((i) => ({ fila: F[i], parecido: punto(i, x.z) })).sort((a, b) => b.parecido - a.parecido).slice(0, 12))
  const j = m.juzgar(), b = cartaDeFila(F[x.i]), g = b.market === 'JP' ? 'japonesas' : x.idioma === 'en' || x.idioma === 'es' ? x.idioma : 'fr·de·it·pt', si = (j.carta?.id === b.id && j.carta?.market === b.market) || (process.env.JP_VALE && x.idioma === 'ja' && j.carta?.market === 'JP' && x.V.slice(0, 3).some(([i]) => cartaDeFila(F[i]).id === j.carta.id))
  for (const k of [g, 'TODAS']) { const t = (T[k] ||= { n: 0, uno: 0, tres: 0, seg: 0, segmal: 0, id: 0, idmal: 0, dib: 0 }); t.n++; if (si) t.uno++; if (x.V[0]?.[0] === x.i) t.dib++
    if (si || j.otras.slice(0, 2).some((c) => c.id === b.id)) t.tres++; if (j.segura) { t.seg++; if (!si) t.segmal++ } if (j.idioma === x.idioma) t.id++; else if (j.idioma && j.idiomaSeguro) t.idmal++ }
  if (!si) mal.push([b.id, b.name_en || b.name, x.idioma, '→', j.carta?.id, j.segura ? 'SEGURA' : 'duda', (j.separa ?? 0).toFixed(2), j.numero, j.nombre].join(' '))
}
const p = (a, n) => (100 * a / n).toFixed(1).padStart(6)
for (const [k, t] of Object.entries(T)) console.log(k.padEnd(12), String(t.n).padStart(4), 'dibujo', p(t.dib, t.n), ' bien', p(t.uno, t.n), ' entre 3', p(t.tres, t.n), ' | segura', p(t.seg, t.n), ' y no era', p(t.segmal, t.n), ' | idioma', p(t.id, t.n), ' mal y seguro', p(t.idmal, t.n))
console.log(mal.slice(0, Number(process.argv[4] || 12)).join('\n'))
