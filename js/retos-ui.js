import { escapeHtml } from './html.js'
import { icons } from './icons.js'
import { siguienteReto, hechoHoy } from './retos-siguiente.js'
import { otraLibre, rutaLibre } from './retos-libre.js'
import { textoSaltoLiga } from './liga-salto.js'

// Lo que falta para el reto de mañana (medianoche UTC, como `numeroDelDia`).
export function hastaManana(ahora = new Date()) {
  const manana = Date.UTC(ahora.getUTCFullYear(), ahora.getUTCMonth(), ahora.getUTCDate() + 1)
  const s = Math.max(0, Math.floor((manana - ahora.getTime()) / 1000))
  const dos = (n) => String(n).padStart(2, '0')
  return `${dos(Math.floor(s / 3600))}:${dos(Math.floor((s % 3600) / 60))}:${dos(s % 60)}`
}

// Una cuenta atrás que se mueve sola. Devuelve cómo pararla.
export function cuentaAtras(caja, texto = 'La siguiente en') {
  if (!caja) return () => {}
  const pintar = () => { caja.innerHTML = `${icons.clock(14)} ${escapeHtml(texto)} <b>${hastaManana()}</b>` }
  pintar()
  const t = setInterval(pintar, 1000)
  return () => clearInterval(t)
}

export function premiosHtml(guardado, { posible = 0, volver = '/retos', racha = 0, rachaTexto = 'días seguidos' } = {}) {
  const premios = []
  if (guardado?.nuevo) {
    premios.push(`<div class="rj-premio xp"><b>+${guardado.xp || 0} XP</b><small>por el reto de hoy</small></div>`)
    if (guardado.perfecto) premios.push(`<div class="rj-premio xp"><b>+${guardado.xpPerfecto} XP</b><small>día perfecto</small></div>`)
    if (guardado.bonoRacha) premios.push(`<div class="rj-premio xp"><b>+${guardado.xpRacha} XP</b><small>${guardado.racha} días jugando</small></div>`)
  } else if (guardado?.nuevo === false) {
    premios.push(`<div class="rj-premio xp"><b>+${guardado.xp || 0} XP</b><small>ya contados hoy</small></div>`)
  }
  // Sin cuenta, una franja de una línea con su botón (1552): antes era una
  // caja con su párrafo en medio del final.
  const cuenta = guardado?.sinCuenta
    ? `<div class="rj-cuenta" data-guarda><span><b>Guarda tu día${posible > 0 ? ` y sus ${posible} XP` : ''}</b><small>Tu racha y la liga, con tu cuenta gratis</small></span><a class="btn-primary" href="/auth.html?registro=1&amp;volver=${encodeURIComponent(volver)}">Crear cuenta</a></div>`
    : ''
  if (racha >= 2) premios.push(`<div class="rj-premio racha"><b>${racha} días</b><small>${escapeHtml(rachaTexto)}</small></div>`)
  const liga = guardado?.liga ? textoSaltoLiga(guardado.liga.antes, guardado.liga.despues) : ''
  const ligaHtml = liga ? `<a class="rj-liga" href="/retos#clasificacion">${icons.trophy(16)} ${escapeHtml(liga)}</a>` : ''
  return `${cuenta}${premios.length || ligaHtml ? `<div class="rj-premios">${premios.join('')}${ligaHtml}</div>` : ''}`
}

// El reparto: `cuentas` = { 1: n, 2: n… }; `tuyo` = la fila de hoy.
export function repartoHtml(cuentas, { filas = 6, tuyo = null } = {}) {
  const valores = Array.from({ length: filas }, (_, i) => Number(cuentas?.[i + 1]) || 0)
  const max = Math.max(1, ...valores)
  return `<div class="rj-reparto" aria-label="Tus partidas por intentos">${valores
    .map((n, i) => `<div class="rj-reparto-fila">${i + 1}<span class="rj-reparto-barra${tuyo === i + 1 ? ' tuyo' : ''}" style="width:${Math.max(8, Math.round((n / max) * 100))}%">${n}</span></div>`)
    .join('')}</div>`
}

// El % de la gente que lo ha acertado hoy, o nada con menos de cinco.
export function genteHtml(stats, texto = 'lo ha acertado') {
  const j = Number(stats?.jugadores) || 0
  if (j < 5) return ''
  return ` · hoy ${texto} el ${Math.round(((Number(stats.acertaron) || 0) / j) * 100)} % de la gente`
}

export function salidasHtml({ juego, ruta, dia, libre = null, compartirId = '', cuentaId = '', numerosHoy = null, reta = false }) {
  const hecho = hechoHoy(dia, numerosHoy)
  const siguiente = siguienteReto(juego, hecho)
  const principal = libre && !hecho(juego)
    ? `<a class="btn-primary rj-siguiente" href="${escapeHtml(ruta)}">Jugar la de hoy, que da XP →</a>`
    : siguiente
      ? `<a class="btn-primary rj-siguiente" href="${escapeHtml(siguiente.ruta)}">Siguiente: ${escapeHtml(siguiente.titulo)} →</a>`
      : '<a class="btn-primary rj-siguiente" href="/retos">Todos hechos por hoy · Volver a los retos</a>'
  // Debajo del botón grande, tres iconos con su palabra (1552, «Repaso de la
  // web», C): Retar, Compartir y Otra vez. Antes eran tres botones anchos más
  // y el final no cabía en la pantalla.
  const ico = (icono, texto, attrs, tag = 'button') => `<${tag} ${tag === 'button' ? 'type="button" ' : ''}class="rj-ico ${attrs.clase || ''}"${attrs.id ? ` id="${escapeHtml(attrs.id)}"` : ''}${attrs.href ? ` href="${escapeHtml(attrs.href)}"` : ''}${attrs.extra || ''} aria-label="${attrs.label}"><span class="rj-ico-bola" aria-hidden="true">${icono}</span><span aria-hidden="true">${texto}</span></${tag}>`
  const retar = reta && !libre ? ico(icons.users(20), 'Retar', { clase: 'rj-reta', extra: ' data-reta', label: 'Retar a un amigo' }) : ''
  const compartir = libre ? '' : ico(icons.share(20), 'Compartir', { id: compartirId, label: 'Compartir' })
  const otra = ico(icons.refreshCw(20), libre ? 'Otra más' : 'Otra vez', { clase: 'rj-otra', href: rutaLibre(ruta, otraLibre(libre)), label: libre ? 'Otra más' : 'Jugar otra vez' }, 'a')
  return `<div class="rj-salidas">${principal}<div class="rj-salidas-iconos">${retar}${compartir}${otra}</div>${cuentaId ? `<span class="rj-cuenta" id="${escapeHtml(cuentaId)}"></span>` : ''}</div>`
}

export function avisoLibreHtml(hechaHoy, ruta) {
  return `<p class="rj-libre" role="note">${icons.refreshCw(16)}<span><b>Partida libre:</b> esta no da XP. ${hechaHoy ? 'La de hoy ya la tienes.' : `<a href="${escapeHtml(ruta)}">Juega antes la de hoy</a>, que sí da.`}</span></p>`
}

// La frase del reto (1743, reto-reaccion.js), siempre en su sitio. Solo se mueve si cambia.
export function decir(r, caja = document.getElementById('rjDice')) {
  if (!caja || !r) return
  const html = `<b>${escapeHtml(r.titulo)}</b><span>${escapeHtml(r.texto || '')}</span>`
  if (caja.dataset.dicho === html) return
  const primera = !caja.dataset.dicho
  caja.dataset.dicho = html
  caja.innerHTML = html
  caja.classList.remove('nueva')
  if (!primera) { void caja.offsetWidth; caja.classList.add('nueva') }
}

// Acabado (1552): la página lo sabe para esconder lo que ya no se juega (la
// pareja grande, las opciones) y dejar el final arriba, en una pantalla.
export function marcarAcabado(si) {
  document.body.classList.toggle('rj-acabado', Boolean(si))
}
