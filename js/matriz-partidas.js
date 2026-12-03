import { nombreDeRondaDeLiga } from './torneos/rondas-jornada.js'

export function miResultado(resultadoMesa, soyA) {
  if (resultadoMesa === 'draw') return 'draw'
  if (resultadoMesa === 'a_wins') return soyA ? 'win' : 'loss'
  if (resultadoMesa === 'b_wins') return soyA ? 'loss' : 'win'
  if (resultadoMesa === 'forfeit_a') return soyA ? 'loss' : 'win'
  if (resultadoMesa === 'forfeit_b') return soyA ? 'win' : 'loss'
  if (resultadoMesa === 'forfeit_both') return 'loss'
  return null
}

const VACIO = () => ({ ganadas: 0, perdidas: 0, empatadas: 0, total: 0 })

function sumar(casilla, resultado) {
  if (resultado === 'win') casilla.ganadas++
  else if (resultado === 'loss') casilla.perdidas++
  else if (resultado === 'draw') casilla.empatadas++
  else return
  casilla.total++
}

export function porcentaje(casilla) {
  if (!casilla || !casilla.total) return null
  return (casilla.ganadas + casilla.empatadas * 0.5) / casilla.total
}

export function construirMatriz(partidas) {
  const filas = new Map() // clave de mi mazo → { nombre, contra: Map, total }
  const nombresRival = new Map()

  for (const p of partidas || []) {
    if (!p?.mio || !p?.rival || !p?.resultado) continue
    if (!filas.has(p.mio)) filas.set(p.mio, { clave: p.mio, nombre: p.mioNombre || p.mio, contra: new Map(), total: VACIO() })
    const fila = filas.get(p.mio)
    if (p.mioNombre) fila.nombre = p.mioNombre
    if (p.rivalNombre) nombresRival.set(p.rival, p.rivalNombre)

    if (!fila.contra.has(p.rival)) fila.contra.set(p.rival, VACIO())
    sumar(fila.contra.get(p.rival), p.resultado)
    sumar(fila.total, p.resultado)
  }

  const vecesRival = new Map()
  for (const fila of filas.values()) {
    for (const [clave, c] of fila.contra) vecesRival.set(clave, (vecesRival.get(clave) || 0) + c.total)
  }
  const columnas = [...vecesRival.entries()]
    .sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0])))
    .map(([clave]) => ({ clave, nombre: nombresRival.get(clave) || clave }))

  return {
    filas: [...filas.values()].sort((a, b) => b.total.total - a.total.total || a.nombre.localeCompare(b.nombre)),
    columnas,
  }
}

export function resumen(matriz, minimo = 3) {
  const total = VACIO()
  const enfrentamientos = []
  for (const fila of matriz.filas) {
    total.ganadas += fila.total.ganadas
    total.perdidas += fila.total.perdidas
    total.empatadas += fila.total.empatadas
    total.total += fila.total.total
    for (const [clave, casilla] of fila.contra) {
      if (casilla.total < minimo) continue
      enfrentamientos.push({
        mio: fila.nombre,
        rival: matriz.columnas.find((c) => c.clave === clave)?.nombre || clave,
        casilla,
        ratio: porcentaje(casilla),
      })
    }
  }
  enfrentamientos.sort((a, b) => b.ratio - a.ratio || b.casilla.total - a.casilla.total)
  return {
    total,
    mazos: matriz.filas.length,
    mejor: enfrentamientos[0] || null,
    peor: enfrentamientos.length > 1 ? enfrentamientos[enfrentamientos.length - 1] : null,
  }
}

export function enfrentamientosDe(fila, columnas = []) {
  const nombres = new Map((columnas || []).map((c) => [c.clave, c.nombre]))
  return [...(fila?.contra || new Map()).entries()]
    .map(([clave, casilla]) => ({
      clave,
      nombre: nombres.get(clave) || clave,
      casilla,
      ratio: porcentaje(casilla),
    }))
    .sort(
      (a, b) =>
        b.casilla.total - a.casilla.total ||
        (b.ratio ?? 0) - (a.ratio ?? 0) ||
        String(a.nombre).localeCompare(String(b.nombre))
    )
}

export function filtrarTorneos(torneos, texto = '', estado = '') {
  const q = String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()

  return (torneos || []).filter((t) => {
    if (estado === 'abiertos' && (!t.aMano || t.cerrado)) return false
    if (estado === 'cerrados' && (!t.aMano || !t.cerrado)) return false
    if (!q) return true
    const donde = [t.nombre, t.donde]
      .filter(Boolean)
      .join(' ')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
    return donde.includes(q)
  })
}

export function pestaniaConAlgo({ torneos = 0, sueltas = 0 }) {
  if (torneos > 0) return 'torneos'
  if (sueltas > 0) return 'sueltas'
  return 'torneos'
}

export function rotuloDeRonda(torneo, numero, fase) {
  const n = Number(numero)
  if (!Number.isFinite(n) || n < 1) return null
  if (fase === 'top_cut') return `Cut R${n}`
  return torneo?.format === 'league' ? nombreDeRondaDeLiga(torneo, n, { corto: true }) : `R${n}`
}

export function ordenDeRondas(a, b) {
  const fa = a.fase === 'top_cut' ? 1 : 0
  const fb = b.fase === 'top_cut' ? 1 : 0
  if (a.ronda != null && b.ronda != null) return fa - fb || a.ronda - b.ronda
  return String(a.creada || '').localeCompare(String(b.creada || ''))
}
