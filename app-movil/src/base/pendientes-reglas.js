// LO QUE QUEDA POR ENVIAR, sus reglas (1695). Sin nada de la app, para poder probarlas. Lo guardado es un objeto
// { id: { de, m, vuelo } }: de quién es, la mutación tal cual y si se estaba enviando cuando se guardó.
export const idDe = (m) => { const v = m?.state?.variables; return v?._id || (v?.en ? `v-${v.en}` : null) }
export const duenoDe = (m) => m?.state?.variables?._yo || null

// Qué hacer con lo guardado cuando una mutación cambia. Solo entra lo que ESPERA red; sale cuando se resuelve (bien o
// mal, que ya se dice en la pantalla). Que desaparezca de la memoria (cerrar sesión, otra cuenta) no la saca.
export function trasCambiar(guardado, m, enTexto) {
  const id = idDe(m), s = m?.state; if (!id || !s) return guardado
  if (s.isPaused && s.status === 'pending') return guardado[id] && !guardado[id].vuelo ? guardado : { ...guardado, [id]: { de: duenoDe(m), m: enTexto(m) } }
  if (!guardado[id]) return guardado
  if (s.status === 'success' || s.status === 'error') { const { [id]: _, ...resto } = guardado; return resto }
  return guardado[id].vuelo ? guardado : { ...guardado, [id]: { ...guardado[id], vuelo: true } }
}

// Al abrir (o al entrar en una cuenta): lo suyo que no esté ya en memoria. Lo que se cortó A MEDIO enviar no se repite,
// que podría haber entrado: se devuelve aparte para decirlo.
export function paraReponer(guardado, yo, enMemoria = new Set()) {
  const suyo = Object.entries(guardado).filter(([id, x]) => x.de === yo && !enMemoria.has(id))
  return { poner: suyo.filter(([, x]) => !x.vuelo).map(([, x]) => x.m), cortadas: suyo.filter(([, x]) => x.vuelo).map(([id, x]) => ({ id, m: x.m })) }
}

// De la caché de una versión anterior (1.3.2 y antes), donde iban con todo lo demás.
export function rescatar(blob) {
  const G = {}
  for (const m of blob?.clientState?.mutations || []) { const id = idDe(m); if (id && m.state?.isPaused && m.mutationKey) G[id] = { de: duenoDe(m), m } }
  return G
}
