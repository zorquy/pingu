const PALABRAS_DE_TIPO = [
  ['G', /\bplanta\b|\bgrass\b/], ['R', /\bfuego\b|\bfire\b/], ['W', /\bagua\b|\bwater\b/],
  ['L', /\brayo\b|el[eé]ctric|\blightning\b/], ['P', /ps[ií]quic|\bpsychic\b/], ['F', /\blucha\b|\bfighting\b/],
  ['D', /\boscur[oa]\b|siniestr|\bdarkness\b/], ['M', /\bmetal\b|\bacero\b/], ['N', /\bdrag[oó]n\b/], ['Y', /\bhada\b|\bfairy\b/],
]
export function energiaDeTexto(texto) {
  const t = String(texto || '').toLowerCase()
  for (const [letra, re] of PALABRAS_DE_TIPO) if (re.test(t)) return letra
  return null
}
