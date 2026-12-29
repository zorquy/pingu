// Lo que dice el reto al contestar (1743), sin pantalla: así se prueba solo.
const Y = (L) => (L.length > 1 ? `${L.slice(0, -1).join(', ')} y ${L.at(-1)}` : L[0] || '')
const QUE = { era: 'la era', tipo: 'el tipo', rareza: 'la rareza' }

// Un intento de «¿Qué carta es?». `det` es lo que contesta el árbitro.
export function reaccionDeCarta(det, nombre) {
  if (!det) return null
  const si = ['era', 'tipo', 'rareza'].filter((k) => det[k]?.estado === 'si')
  const con = `Has acertado ${Y(si.map((k) => QUE[k]))}.`
  if (det.nombre?.motivo === 'impresion') return { tono: 'casi', titulo: '¡Es ese Pokémon!', texto: 'Pero en otra carta suya.' }
  if (det.nombre?.estado === 'casi') return { tono: 'casi', titulo: '¡Muy cerca!', texto: `Es de la familia de ${nombre}.` }
  if (si.length > 1) return { tono: 'casi', titulo: '¡Te acercas!', texto: con }
  if (si.length) return { tono: 'casi', titulo: 'Algo hay', texto: con }
  return { tono: 'mal', titulo: 'Nada de nada', texto: `No se parece a ${nombre}.` }
}

// Lo que ya se sabe de la carta: lo que has acertado, lo que cuenta una pista y lo que queda cerrado.
export const DATOS = ['era', 'tipo', 'rareza', 'ilustrador', 'inicial']
export function loQueSeSabe(intentos = [], pistas = {}) {
  return DATOS.map((k, i) => {
    const mia = intentos.findIndex((x) => x.det?.[k]?.estado === 'si')
    if (mia >= 0) return { k, estado: 'bien', de: mia }
    if (k in pistas) return { k, estado: 'pista', valor: pistas[k] }
    const cerca = [...intentos].reverse().find((x) => x.det?.[k]?.flecha)
    return { k, estado: 'cerrada', al: i + 1, flecha: cerca?.det[k].flecha || null, id: cerca?.id }
  })
}
