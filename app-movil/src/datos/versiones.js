// Las versiones de una expansión, cada una en su casilla (1710): las mismas cuentas que «Separar» en la web.
import { useQuery } from '@tanstack/react-query'
import { claveDeCarta, versionesDeSets } from '../../../js/mi-coleccion/datos.js'
import { corregirVersionesImposibles, nombreDeVariante, pegarVersiones, variantesDeCarta } from '../../../js/mi-coleccion/variantes.js'
import { idsDeColeccion } from '../../../js/catalogo-series.js'

export const usarVersionesDeSet = (id, market, hace) => useQuery({ queryKey: ['versiones-set', market, id], staleTime: 12 * 36e5, enabled: Boolean(hace && id), queryFn: () => versionesDeSets([...new Set([id, ...idsDeColeccion(id)])], market) })
// Copias, no las cartas de la caché: pegar versiones escribe en ellas. Una versión tuya que no esté en el catálogo también sale.
export function separarVersiones(cartas, filas, lineas) {
  const C = cartas.map((c) => ({ ...c })); pegarVersiones(C, filas)
  const de = new Map(C.map((c) => [claveDeCarta(c.id, c.market), c])), k = (l) => claveDeCarta(l.card_id, l.market)
  const L = corregirVersionesImposibles((lineas || []).filter((l) => de.has(k(l))).map((l) => ({ ...l })), (l) => de.get(k(l)))
  const cuantas = new Map(), tuyas = new Map()
  for (const l of L) { const v = l.variante || 'normal'; cuantas.set(`${k(l)}|${v}`, (cuantas.get(`${k(l)}|${v}`) || 0) + (Number(l.cantidad) || 1)); tuyas.set(k(l), (tuyas.get(k(l)) || new Set()).add(v)) }
  const casillas = new Map([...de].map(([clave, c]) => { const V = variantesDeCarta(c); return [clave, [...V, ...[...(tuyas.get(clave) || [])].filter((v) => !V.some((x) => x.nuestro === v)).map((v) => ({ nuestro: v, nombre: nombreDeVariante(v) }))].map((v) => ({ ...c, __variante: v.nuestro, __nombre: v.nombre }))] }))
  return { casillas, tengo: (c) => cuantas.get(`${claveDeCarta(c.id, c.market)}|${c.__variante}`) || 0 }
}
