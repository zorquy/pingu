export const PRACTICE_TYPES = ['quiz', 'truefalse', 'fillblank', 'match', 'order', 'cartaquiz', 'zonas', 'ordenprecio', 'clasifica', 'intruso', 'desliza', 'memoria', 'escribe', 'diferencias']

export function esPractica(block) {
  return !!block && PRACTICE_TYPES.includes(block.type)
}

export function guideHasCourse(guide) {
  if (!Array.isArray(guide?.blocks) || guide.blocks.length === 0) return false
  return guide.blocks.some(esPractica)
}

export function guideHasReference(guide) {
  if (typeof guide?.has_reference_blocks === 'boolean') return guide.has_reference_blocks
  return Array.isArray(guide?.reference_blocks) && guide.reference_blocks.length > 0
}
