
export const ESTADOS = {
  draft: { texto: 'Borrador', clase: 'badge-progress' },
  pending: { texto: 'Pendiente de revisión', clase: 'badge-pro' },
  rejected: { texto: 'Rechazada', clase: 'badge-danger' },
  aprobada_sin_publicar: { texto: 'Aprobada, sin publicar', clase: 'badge-progress' },
  publicada: { texto: 'Publicada', clase: 'badge-completed' },
}

export function estadoDeGuia(guia) {
  if (!guia) return ESTADOS.draft
  if (guia.review_status === 'rejected') return ESTADOS.rejected
  if (guia.review_status === 'pending') return ESTADOS.pending
  if (guia.review_status === 'approved') {
    return guia.published_at ? ESTADOS.publicada : ESTADOS.aprobada_sin_publicar
  }
  return guia.published_at ? ESTADOS.publicada : ESTADOS.draft
}

export const laVeLaGente = (guia) => !!guia?.published_at || guia?.review_status === 'pending'
