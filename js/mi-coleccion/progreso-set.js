
import { variantesDeCarta, cuentaParaMaestro } from './variantes.js'

export function esAdicional(carta, oficiales) {
  const n = Number(carta?.local_id)
  return Boolean(oficiales) && Number.isFinite(n) && n > oficiales
}

export function progresoDeSet({ cartas = [], set = null, tengo = () => 0 } = {}) {
  const oficiales = Number(set?.card_count_official) || 0
  const base = []
  const extra = []
  for (const c of cartas) (esAdicional(c, oficiales) ? extra : base).push(c)

  const cuenta = (lista) => ({
    tengo: lista.filter((c) => tengo(c.id) > 0).length,
    total: lista.length,
  })

  let maestroTengo = 0
  let maestroTotal = 0
  for (const c of cartas) {
    for (const v of variantesDeCarta(c).filter(cuentaParaMaestro)) {
      maestroTotal++
      if (tengo(c.id, v.nuestro) > 0) maestroTengo++
    }
  }

  return {
    completo: cuenta(base),
    maestro: { tengo: maestroTengo, total: maestroTotal },
    adicional: cuenta(extra),
  }
}

export function porcentaje({ tengo, total }) {
  return total > 0 ? Math.round((tengo / total) * 100) : null
}

export function barrasDeSet(progreso) {
  return [
    { id: 'completo', nombre: 'Set completo', ...progreso.completo },
    { id: 'maestro', nombre: 'Set maestro', ...progreso.maestro },
    { id: 'adicional', nombre: 'Adicionales', ...progreso.adicional },
  ].filter((b) => b.total > 0)
}
