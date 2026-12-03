function mitades(hasta) {
  const n = []
  for (let v = 10; v >= hasta - 0.001; v -= 0.5) n.push(String(v))
  return n
}

export const CASAS = [
  { id: 'PSA', nombre: 'PSA', notas: ['10', '9', '8', '7', '6', '5', '4', '3', '2', '1.5', '1', 'Authentic'] },
  { id: 'BGS', nombre: 'Beckett (BGS)', notas: ['10 Black Label', ...mitades(1)] },
  { id: 'CGC', nombre: 'CGC', notas: ['10 Perfect', ...mitades(0.5)] },
  { id: 'SGC', nombre: 'SGC', notas: mitades(1) },
  { id: 'ACE', nombre: 'ACE', notas: mitades(1) },
]

export const OTRA = 'otra'

export const casaDe = (id) => CASAS.find((c) => c.id === id) || null
export const notasDeCasa = (id) => casaDe(id)?.notas || []

export function escribirGradeo(casa, nota) {
  if (!casa) return null
  if (casa === OTRA) return (nota || '').trim().slice(0, 20) || null
  if (!nota) return null
  return `${casa} ${nota}`.slice(0, 20)
}

export function leerGradeo(txt) {
  const t = (txt || '').trim()
  if (!t) return { casa: '', nota: '', libre: '' }
  const sep = t.indexOf(' ')
  if (sep > 0) {
    const casa = casaDe(t.slice(0, sep).toUpperCase())
    const nota = t.slice(sep + 1).trim()
    if (casa && casa.notas.includes(nota)) return { casa: casa.id, nota, libre: '' }
  }
  return { casa: OTRA, nota: '', libre: t }
}
