export function puestoDe(filas, userId) {
  return filas.findIndex((f) => f.user_id === userId) + 1
}

export function textoSaltoLiga(antes, despues) {
  if (!despues) return ''
  if (!antes) return `Entras en la liga de la semana: vas ${despues}.º`
  if (despues < antes) return `¡Subes del ${antes}.º al ${despues}.º en la liga de la semana!`
  if (despues === antes) return `Sigues ${despues}.º en la liga de la semana`
  return ''
}
