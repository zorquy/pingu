// Las versiones de una expansión, cada una en su casilla (1710): las mismas cuentas que «Separar» en la web.
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { cliente } from '../base/datos'
import { cartasPorIds, claveDeCarta, versionesDeCartas, versionesDeSets } from '../../../js/mi-coleccion/datos.js'
import { IDIOMAS, versionesDelIdioma } from '../../../js/cardmarket.js'
import { reglasDeVersiones } from '../../../js/idiomas-de-set.js'
import { corregirVersionesImposibles, nombreDeVariante, pegarVersiones, variantesDeCarta, versionDeVariante } from '../../../js/mi-coleccion/variantes.js'
import { idsDeColeccion } from '../../../js/catalogo-series.js'
import { mirarIdiomas, usarIdiomas } from './idiomas'

export const usarVersionesDeSet = (id, market, hace) => useQuery({ queryKey: ['versiones-set', market, id], staleTime: 12 * 36e5, enabled: Boolean(hace && id), queryFn: () => versionesDeSets([...new Set([id, ...idsDeColeccion(id)])], market) })
// Las de lo que se ha encontrado al buscar: ahí hay cartas de muchas expansiones y llegan sin sus `variants`.
export const usarVersionesDeVarias = (cartas) => useQuery({ queryKey: ['versiones-buscadas', cartas.map((c) => c.id).join()], staleTime: 12 * 36e5, enabled: cartas.length > 0, placeholderData: keepPreviousData, queryFn: async () => { const ids = cartas.map((c) => c.id), [filas, llenas] = await Promise.all([versionesDeCartas(ids), cartasPorIds(ids, cartas[0].market || 'WEST')]); return { filas, llenas: [...llenas.values()] } } })
// Copias, no las cartas de la caché: pegar versiones escribe en ellas. Una versión tuya que no esté en el catálogo también sale.
export function separarVersiones(cartas, filas, lineas) {
  const C = cartas.map((c) => ({ ...c })); pegarVersiones(C, filas)
  const de = new Map(C.map((c) => [claveDeCarta(c.id, c.market), c])), k = (l) => claveDeCarta(l.card_id, l.market)
  const L = corregirVersionesImposibles((lineas || []).filter((l) => de.has(k(l))).map((l) => ({ ...l })), (l) => de.get(k(l)))
  const cuantas = new Map(), tuyas = new Map()
  for (const l of L) { const v = l.variante || 'normal'; cuantas.set(`${k(l)}|${v}`, (cuantas.get(`${k(l)}|${v}`) || 0) + (Number(l.cantidad) || 1)); tuyas.set(k(l), (tuyas.get(k(l)) || new Set()).add(v)) }
  const casillas = new Map([...de].map(([clave, c]) => { const V = variantesDeCarta(c); return [clave, [...V, ...[...(tuyas.get(clave) || [])].filter((v) => !V.some((x) => x.nuestro === v)).map((v) => ({ nuestro: v, nombre: nombreDeVariante(v) }))].map((v) => ({ ...c, __variante: v.nuestro, __nombre: v.nombre, __imagen: versionDeVariante(c, v.nuestro)?.imagen || null }))] }))
  return { casillas, tengo: (c) => cuantas.get(`${claveDeCarta(c.id, c.market)}|${c.__variante}`) || 0 }
}

// ── Las de UNA carta, para preguntar cuál tienes al añadirla (1714) ──
// Las cartas de las listas no traen sus versiones (1.ª edición, Poké Ball…) y las del buscador ni siquiera sus
// `variants`: hay que pedirlas, o parece que solo existe la normal.
const deCarta = (c) => variantesDeCarta(c || {}).map((v) => ({ id: v.nuestro, nombre: v.nombre }))
async function pedirVersiones(carta) {
  const market = carta.market || 'WEST'
  const [filas, llena] = await Promise.all([versionesDeCartas([carta.id]), carta.variants && carta.rarity !== undefined ? carta : cartasPorIds([carta.id], market).then((m) => m.get(carta.id) || carta)])
  const c = { ...llena }; pegarVersiones([c], filas)
  return armar(c, filas.length > 0, await reglasDeVersiones(c.set_id, market))
}
// Sin mapas dentro: esto se guarda en el móvil como texto.
function armar(c, hay, reglas) {
  const todas = deCarta(c)
  return { hay, todas, fotos: Object.fromEntries(todas.map((v) => [v.id, versionDeVariante(c, v.id)?.imagen]).filter(([, f]) => f)), por: Object.fromEntries(IDIOMAS.map((i) => [i.id, versionesDelIdioma(todas, reglas, i.id, c.id).versiones.map(({ id, nombre }) => ({ id, nombre }))])) }
}
// Las de muchas a la vez (1722), en dos preguntas por catálogo y no en dos por carta. Con mala señal, lo que ya se sabe.
export async function versionesDeVarias(cartas) {
  const out = new Map()
  const todo = Promise.all([...new Set(cartas.map((c) => c.market || 'WEST'))].map(async (market) => {
    const L = [...new Map(cartas.filter((c) => (c.market || 'WEST') === market).map((c) => [c.id, c])).values()], cortas = L.filter((c) => !c.variants || c.rarity === undefined).map((c) => c.id)
    const [filas, llenas] = await Promise.all([versionesDeCartas(L.map((c) => c.id)), cortas.length ? cartasPorIds(cortas, market) : new Map()])
    const C = L.map((c) => ({ ...(llenas.get(c.id) || c) })); pegarVersiones(C, filas); const con = new Set(filas.map((f) => f.card_id))
    await Promise.all(C.map(async (c) => out.set(claveDeCarta(c.id, market), armar(c, con.has(c.id), await reglasDeVersiones(c.set_id, market)))))
  }))
  await Promise.race([todo.catch(() => {}), new Promise((r) => setTimeout(r, 8000))]); return out
}
// Con mala señal no se espera sin fin: a los cuatro segundos se pregunta con lo que ya se sabe.
const consulta = (carta) => ({ queryKey: ['versiones-carta', carta?.market || 'WEST', carta?.id], retry: false, staleTime: (q) => (q.state?.data?.hay ? 12 * 36e5 : 0), queryFn: () => Promise.race([pedirVersiones(carta), new Promise((_, mal) => setTimeout(() => mal(new Error('tarda')), 4000))]) })
export const versionesEn = (V, idioma, carta) => V?.por?.[idioma] || V?.todas || deCarta(carta)
// Y, de paso, en qué idiomas salió.
export const mirarVersiones = (carta) => Promise.all([cliente.fetchQuery({ ...consulta(carta), staleTime: 12 * 36e5 }).catch(() => null), mirarIdiomas([carta])]).then(([V]) => V)
export function usarVersiones(carta, hace = true) {
  const q = useQuery({ ...consulta(carta), enabled: Boolean(hace && carta?.id) }), i = usarIdiomas(carta)
  return { todas: q.data?.todas || [], foto: (id) => q.data?.fotos?.[id] || null, de: (idioma) => versionesEn(q.data, idioma, carta), mirando: i.mirando || (q.isPending && q.fetchStatus === 'fetching') }
}
// La que se pone si nadie dice nada: la corriente, nunca la 1.ª edición (en las antiguas va la primera de la lista).
export const versionCorriente = (L) => ['normal', 'unlimited', 'holo'].find((id) => L.some((v) => v.id === id)) || L[0]?.id || 'normal'
