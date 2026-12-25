// Lo que enseñan los widgets, que lo deja la app cada vez que cambia: así no gastan batería ni datos.
import { useEffect } from 'react'
import { usarValor, cambioDesde, nombreSet } from './coleccion'
import { usarYo } from '../base/sesion'
import { usarCerrojo } from '../base/cerrojo'
import { leerPreferencia } from '../base/preferencias'
import { diaDeHoy } from './reto-del-dia'
import { usarRetosDeHoy } from '../pantallas/Retos'
import { RETOS } from '../../../js/retos-xp.js'
import { usarProximos } from '../pantallas/Inicio'
import { euros } from '../../../js/cardmarket.js'
import { HAY_CASA, dejarWidgets } from '../../modules/casa'

export function paraWidgets({ yo, total, puntos, tapado, hechos, racha, sets, hoy }) {
  const c = cambioDesde(puntos, 30, true), s = (sets || []).find((x) => x.release_date >= hoy)
  return {
    valor: !yo ? 'Entra en PokeDoc' : tapado ? '••••• €' : total == null ? '—' : euros(total),
    cambio: yo && c ? `${c.euros >= 0 ? '▲' : '▼'} ${tapado || c.pct == null ? '' : `${euros(Math.abs(c.euros))} · `}${c.pct == null ? '' : `${Math.abs(c.pct).toLocaleString('es-ES', { maximumFractionDigits: 1 })} %`} este mes` : '',
    sube: !c || c.euros >= 0, puntos: yo ? puntos.slice(-60).map((p) => Math.round(p.valor)) : [],
    retosDia: hoy, retos: Object.keys(hechos).length, retosDe: RETOS.length, racha,
    set: s ? { nombre: nombreSet(s), dia: s.release_date, logo: s.logo_tcggo || s.logo_scrydex || '' } : null,
  }
}
export function DejarWidgets() {
  const yo = usarYo(); const v = usarValor(); const { hechos, racha } = usarRetosDeHoy(); const sets = usarProximos().data; const c = usarCerrojo()
  const d = JSON.stringify(paraWidgets({ yo, total: v.total, puntos: v.puntos, tapado: c.puesto || leerPreferencia('valor-oculto') === '1', hechos, racha, sets, hoy: diaDeHoy() }))
  useEffect(() => { if (!HAY_CASA) return; const r = setTimeout(() => dejarWidgets(JSON.parse(d)), 1500); return () => clearTimeout(r) }, [d])
  return null
}
