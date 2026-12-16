// Las cifras de los cursos (tanda 1585): cuántos lo han completado y cuántos con
// oro, de `cifras_de_cursos` (migración 1585). Sin la migración, o sin red, no hay
// cifras y quien pinta no pone nada: nunca un «0» que no es verdad.
import { supabase } from './supabase.js'

const guardadas = new Map()

export async function cifrasDeCursos(ids) {
  const faltan = [...new Set((ids || []).filter(Boolean))].filter((id) => !guardadas.has(id))
  if (faltan.length) {
    try {
      const { data, error } = await supabase.rpc('cifras_de_cursos', { p_ids: faltan })
      if (!error && Array.isArray(data)) {
        for (const f of data) guardadas.set(f.guide_id, { completados: Number(f.completados) || 0, oros: Number(f.oros) || 0 })
      }
    } catch {
      // Sin la función todavía: sin cifras.
    }
  }
  return new Map((ids || []).filter((id) => guardadas.has(id)).map((id) => [id, guardadas.get(id)]))
}

// Con punto desde los miles («3.412»): `toLocaleString` en español no lo pone con 4 cifras.
export { milesXp as miles } from './niveles.js'
import { milesXp as miles } from './niveles.js'

// «214 lo han completado» / «1 lo ha completado». Con cero, nada (se lee «sé el primero»).
export function textoDeCompletados(c) {
  const n = Number(c?.completados) || 0
  if (!n) return 'Sé el primero en completarlo'
  return `${miles(n)} ${n === 1 ? 'lo ha completado' : 'lo han completado'}`
}

// Las lecturas de una guía (view_count): a partir de 10, que con menos parece vacía.
export const textoDeLecturas = (n) => (Number(n) >= 10 ? `${miles(n)} lecturas` : '')

// En una lista ya pintada (Aprender, 1585): cada «Con curso» con `data-curso-de`
// pasa a decir cuántos lo han hecho, cuando llegan las cifras.
export async function ponerCifrasDeCursos(raiz) {
  const huecos = [...(raiz?.querySelectorAll('[data-curso-de]') || [])]
  if (!huecos.length) return
  const cifras = await cifrasDeCursos(huecos.map((h) => h.dataset.cursoDe))
  for (const h of huecos) {
    const n = cifras.get(h.dataset.cursoDe)?.completados || 0
    if (!n || !h.isConnected) continue
    const texto = [...h.childNodes].reverse().find((x) => x.nodeType === 3)
    if (texto) texto.textContent = `Curso · ${miles(n)} ${n === 1 ? 'lo ha hecho' : 'lo han hecho'}`
  }
}
