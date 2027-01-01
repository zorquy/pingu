// UNA COMPRA, EL «TE DA» DE UN CAMBIO, UN LOTE QUE SE DESGLOSA O METER STOCK: son la misma lista de
// líneas con su idioma, su estado, lo que valen y lo que pagas. Aquí, sus cuentas.
import { useCallback, useRef, useState } from 'react'
import { preciosGuardados } from '../../../js/mi-coleccion/datos.js'
import { ESTADO_POR_DEFECTO } from '../../../js/cardmarket.js'
import { pagasPorPct } from '../../../js/tiendas-puro.js'
import { idiomasDeProducto, precioDeProductoEnIdioma } from '../../../js/productos.js'
import { valorDeCopia } from '../datos/coleccion'
import { idiomaPara, idiomaQueVale, mirarIdiomas } from '../datos/idiomas'
import { versionDe } from '../pantallas/Escaner'

let cuenta = 0
export const leerPct = (k, d) => { const v = Number(globalThis.localStorage?.getItem(k)); return globalThis.localStorage?.getItem(k) && v >= 0 && v <= 200 ? v : d }
export const guardar = (k, v) => globalThis.localStorage?.setItem(k, String(v))
export const leerDe = (k, lista, d) => { const v = globalThis.localStorage?.getItem(k); return lista.includes(v) ? v : d }

export const cmDeProducto = (p, idioma) => precioDeProductoEnIdioma(p, idioma)?.valor || null
// El idioma de un sellado: el último que usaste, si ese producto sale en él. El catálogo solo dice el del nombre
// («Elite Trainer Box»), así que hasta la 1731 una caja en español entraba siempre como inglesa.
const IDIOMA_SELLADO = 'pokedoc-prod-idioma'
export const idiomaDeSellado = (p) => { const L = idiomasDeProducto(p); return leerDe(IDIOMA_SELLADO, L, L[0]) }
export const recordarIdiomaSellado = (i) => guardar(IDIOMA_SELLADO, i)
export const valeDe = (l) => (l.vale != null && Number.isFinite(l.vale) ? l.vale : l.cm ?? null)
const conPagas = (l, pct) => (l.tocado ? l : { ...l, pagas: pagasPorPct(valeDe(l), pct) })
const conCm = (l) => (l.producto ? { ...l, cm: cmDeProducto(l.producto, l.idioma) } : l.carta && l.P ? { ...l, cm: valorDeCopia({ card_id: l.carta.id, market: l.market, idioma: l.idioma, variante: l.variante, gradeo: l.gradeo, cantidad: 1 }, l.P) } : l)

// `x`: { carta } o { producto }, con lo que se sepa (idioma, de la cámara).
export const lineaNueva = ({ carta, producto, idioma, idiomaSeguro }) => (carta
  ? { clave: `l${++cuenta}`, carta, card_id: carta.id, market: carta.market || 'WEST', idioma: idioma ? idiomaQueVale(carta, idioma) : idiomaPara(carta), idiomaSeguro: idiomaSeguro !== false, estado: ESTADO_POR_DEFECTO, variante: versionDe(carta), gradeo: null, unidades: 1, cm: null, vale: null, pagas: null }
  : { clave: `l${++cuenta}`, producto, product_id: producto.id, market: producto.market === 'JP' ? 'JP' : 'WEST', idioma: idioma || idiomaDeSellado(producto), idiomaSeguro: true, estado: 'sellado', variante: 'normal', unidades: 1, cm: cmDeProducto(producto, idioma || idiomaDeSellado(producto)), vale: null, pagas: null })
export const loteNuevo = () => ({ clave: `l${++cuenta}`, lote: true, unidades: 1, vale: null, cartas: null, pagas: null, foto: null })

// La lista viva. Cambiar el tanto por ciento mueve lo que pagas de todas las que no has tocado a mano.
export function usarLineasDeCompra(pct, inicial) {
  const [L, setL] = useState(inicial || []); const p = useRef(pct)
  if (p.current !== pct) { p.current = pct; setL((x) => x.map((l) => conPagas(l, pct))) }
  const cambiar = useCallback((clave, c) => setL((x) => x.map((l) => (l.clave === clave ? conPagas(conCm({ ...l, ...c }), p.current) : l))), [])
  const meter = useCallback((x) => {
    const l = conPagas(x.lote ? loteNuevo() : lineaNueva(x), p.current); setL((y) => [l, ...y])
    // La base puede tardar en decir en qué idiomas salió: entonces se corrige, si no lo has tocado tú.
    if (l.carta) void mirarIdiomas([l.carta]).then(() => setL((y) => y.map((z) => (z.clave === l.clave && z.idioma === l.idioma && z.idioma !== idiomaQueVale(z.carta, z.idioma) ? conPagas(conCm({ ...z, idioma: idiomaPara(z.carta) }), p.current) : z))))
    if (l.carta) preciosGuardados([l.carta.id]).then((P) => cambiar(l.clave, { P }), () => {})
    return l
  }, [cambiar])
  return { L, setL, meter, cambiar, quitar: useCallback((clave) => setL((x) => x.filter((l) => l.clave !== clave)), []) }
}

// Como las pide la base (`tienda_comprar`, el «te da» de `tienda_cambio` y `tienda_lote_desglosar`).
export const paraLaBase = (L, pct) => L.map((l) => (l.lote
  ? { lote: true, coste: l.pagas, valorado: l.vale, cartas: l.cartas, foto: l.rutaFoto || null, pct: l.tocado ? null : Math.round(pct) }
  : { ...(l.carta ? { card_id: l.carta.id, idioma: l.idioma, estado: l.gradeo ? 'NM' : l.estado, variante: l.variante, gradeo: l.gradeo || null } : { product_id: Number(l.product_id), idioma: l.idioma }), market: l.market, unidades: l.unidades, coste: l.pagas, cm: l.cm, valorado: valeDe(l) }))
