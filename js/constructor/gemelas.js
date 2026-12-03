import { plano } from '../clave-de-nombre.js'

export const CAMPOS_DE_FICHA = ['category', 'stage', 'evolve_from', 'trainer_type', 'energy_type', 'suffix', 'hp', 'types', 'name_es']
export const CAMPOS_DE_JUEGO = ['attacks', 'abilities', 'retreat', 'weaknesses', 'resistances', 'hp', 'types', 'stage', 'evolve_from']

const vacio = (v) => v == null || v === '' || (Array.isArray(v) && !v.length)
const SOLO_LA_MISMA = new Set(['attacks', 'abilities', 'retreat', 'weaknesses', 'resistances', 'evolve_from', 'stage'])

// ¿Le falta algo que se pueda pedir a otra impresión?
export const faltanDatos = (c, campos = CAMPOS_DE_FICHA) => Boolean(c?.name_key || c?.name) && campos.some((k) => vacio(c?.[k]))

export const claveDeGemela = (c) => c?.name_key || plano(c?.name) || null

function forma(campo, v) {
  if (vacio(v)) return null
  if (campo === 'attacks') return JSON.stringify(v.map((a) => [(a?.cost || []).length, String(a?.damage ?? '').replace(/\D/g, '')]))
  if (campo === 'abilities') return JSON.stringify(v.map((a) => String(a?.type || 'ability').toLowerCase()))
  if (campo === 'weaknesses' || campo === 'resistances') return JSON.stringify(v.map((x) => plano(x?.type)))
  if (campo === 'types') return JSON.stringify([...v].map(plano).sort())
  if (campo === 'hp' || campo === 'retreat') return String(Number(v))
  if (Array.isArray(v)) return JSON.stringify(v)
  if (typeof v === 'object') return JSON.stringify(v)
  return plano(v)
}

// «129/162» → { numero: '129', total: 162 }.
function deDondeViene(localId) {
  const m = /^\s*([A-Za-z]*\d+[A-Za-z]?)\s*\/\s*(\d+)\s*$/.exec(String(localId ?? ''))
  return m ? { numero: m[1].replace(/^0+(?=\d)/, '').toLowerCase(), total: Number(m[2]) } : null
}
const numeroPlano = (n) => String(n ?? '').trim().toLowerCase().replace(/^0+(?=\d)/, '')

export function completarConGemelas(c, gemelas, { campos = CAMPOS_DE_FICHA, totalDeSet = () => null } = {}) {
  if (!c) return c
  const faltan = campos.filter((k) => vacio(c[k]))
  if (!faltan.length) return c
  const clave = claveDeGemela(c)
  const otras = (gemelas || []).filter((g) => g && g.id !== c.id && claveDeGemela(g) === clave)
  if (!otras.length) return c
  const origen = deDondeViene(c.local_id)
  const original = origen ? otras.find((g) => numeroPlano(g.local_id) === origen.numero && Number(totalDeSet(g.set_id)) === origen.total) : null
  const unanime = (lista, k) => {
    const con = lista.filter((g) => !vacio(g[k]))
    return con.length && new Set(con.map((g) => forma(k, g[k]))).size === 1 ? con[0][k] : null
  }
  const psUnanimes = (lista) => lista.length > 0 && (lista.every((g) => vacio(g.hp)) || unanime(lista, 'hp') != null)
  const grupo = [otras, otras.filter((g) => g.regulation_mark)].find(psUnanimes) || null
  const fuera = { ...c }
  let cambia = false
  for (const k of faltan) {
    let valor = null
    if (original && !vacio(original[k])) valor = original[k]
    else if (grupo) valor = unanime(grupo, k)
    else if (!SOLO_LA_MISMA.has(k) && k !== 'hp') valor = unanime(otras, k)
    if (valor != null) {
      fuera[k] = valor
      cambia = true
    }
  }
  return cambia ? fuera : c
}
