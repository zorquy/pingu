export function plano(texto) {
  return String(texto ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
}

export function claveDeNombre(carta) {
  if (carta?.name_es) return plano(carta.name_es)
  return String(carta?.name_key || plano(carta?.name))
}
