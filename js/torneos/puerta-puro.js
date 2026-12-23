// Lo de la puerta que no toca la página: lo usan la ficha del torneo y la app (1664).

// Lo que lleva el QR de «Tu entrada» (torneo.js, 1452): pokedoc-entrada:<torneo>:<usuario>.
export function leerEntrada(texto, torneoId) {
  const m = /^pokedoc-entrada:([^:\s]+):([^:\s]+)$/.exec(String(texto || '').trim())
  if (!m) return { error: 'Ese QR no es una entrada de PokeDoc.' }
  if (m[1] !== String(torneoId)) return { error: 'Esa entrada es de otro torneo.' }
  return { usuario: m[2] }
}
