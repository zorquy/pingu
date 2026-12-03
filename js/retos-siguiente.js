import { escapeHtml } from './html.js'
import { RETOS, resumenLocal, resumenDeBase } from './retos-xp.js'

export function siguienteReto(actual, hecho, retos = RETOS) {
  const i = retos.findIndex((r) => r.juego === actual)
  const orden = i < 0 ? retos : [...retos.slice(i + 1), ...retos.slice(0, i)]
  return orden.find((r) => r.juego !== actual && !hecho(r.juego)) || null
}

export function hechoHoy(dia, numerosHoy = null) {
  const leer = (clave) => { try { return JSON.parse(localStorage.getItem(clave) || 'null') } catch { return null } }
  return (juego) => {
    const reto = RETOS.find((r) => r.juego === juego)
    return Boolean(resumenDeBase(juego, numerosHoy?.[juego])?.hecho || resumenLocal(juego, reto?.local ? leer(reto.local) : null, dia)?.hecho)
  }
}

export function siguienteRetoHtml(siguiente) {
  return `${siguiente ? `<a class="btn-primary rj-siguiente" href="${escapeHtml(siguiente.ruta)}">Siguiente: ${escapeHtml(siguiente.titulo)} →</a>` : ''}<a class="btn-secondary rj-volver-retos" href="/retos">${siguiente ? 'Volver a los retos' : 'Todos hechos por hoy · Volver a los retos'}</a>`
}
