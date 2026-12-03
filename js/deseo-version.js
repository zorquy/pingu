
export const casaVersion = (deseo, copia) => !deseo?.variante || deseo.variante === (copia?.variante || 'normal')

export function deseosPorCartaYVersion(lista = []) {
  const m = new Map()
  for (const d of lista) {
    const k = `${d.card_id}|${d.variante || ''}`
    if (!m.has(k)) m.set(k, { card_id: d.card_id, variante: d.variante || null, filas: [] })
    m.get(k).filas.push(d)
  }
  return [...m.values()]
}

let hay = null
export const hayVariante = () => hay

export const faltaVariante = (e) =>
  !!e && ['42703', 'PGRST204'].includes(e.code) && /variante/i.test(`${e.message || ''} ${e.details || ''}`)

export async function conVariante(columnas, pedir) {
  if (hay !== false) {
    const r = await pedir(`${columnas},variante`)
    if (!faltaVariante(r.error)) {
      if (!r.error) hay = true
      return r
    }
    hay = false
  }
  return pedir(columnas)
}

// Para las pruebas.
export const _ponerHay = (v) => { hay = v }
