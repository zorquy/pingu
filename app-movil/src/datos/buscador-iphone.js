// Tus cartas en el buscador del iPhone (tanda 1686): deslizas hacia abajo, escribes «umbreon» y salen. Se vuelven a dejar
// cuando cambian, y si la colección está cerrada con la cara no se deja ninguna.
import { useEffect } from 'react'
import { HAY_BUSCADOR, indexar } from '../../modules/casa'
import { usarYo } from '../base/sesion'
import { usarCerrojo } from '../base/cerrojo'
import { guardarPreferencia, leerPreferencia } from '../base/preferencias'
import { usarLineas } from './coleccion'
import { cartasPorClaves, claveDeLineaEnMercado } from '../../../js/mi-coleccion/datos.js'
import { nombreDeCarta, nombreDeSet } from '../../../js/catalogo-series.js'

const TOPE = 1500
export function paraElBuscador(lineas, cartas) {
  const m = new Map()
  for (const l of lineas) { const k = claveDeLineaEnMercado(l); const x = m.get(k); if (x) x.n += Number(l.cantidad) || 1; else m.set(k, { c: cartas.get(k), n: Number(l.cantidad) || 1 }) }
  return [...m.values()].filter((x) => x.c).slice(0, TOPE).map(({ c, n }) => ({ ruta: `/carta/${encodeURIComponent(c.id)}`, nombre: nombreDeCarta(c), debajo: `${nombreDeSet(c.tcg_sets || {})} · ${c.local_id}${n > 1 ? ` · tienes ${n}` : ' · la tienes'}` }))
}
export function BuscadorDelIphone() {
  const yo = usarYo(), { data: L } = usarLineas(), cerrada = usarCerrojo().puesto
  const firma = !yo || cerrada ? 'nada' : L ? `${yo}|${L.length}|${L.reduce((n, l) => n + (Number(l.cantidad) || 1), 0)}|${L[0]?.id || ''}` : null
  useEffect(() => {
    if (!HAY_BUSCADOR || !firma || leerPreferencia('buscador') === firma) return
    const k = setTimeout(async () => { try { await indexar(firma === 'nada' ? [] : paraElBuscador(L, await cartasPorClaves(L))); guardarPreferencia('buscador', firma) } catch {} }, 6000)
    return () => clearTimeout(k)
  }, [firma])
  return null
}
