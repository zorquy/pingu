// Las piezas de pantalla que comparten los retos diarios (tanda 835): la
// cuenta atrás, lo que has ganado y el reparto de intentos. Su CSS está en
// css/retos-juego.css. Sin Supabase: lo que se pinta llega ya calculado.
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

// Lo ganado, según lo que contestó `guardarResultado` (js/retos-datos.js).
// `posible` es la XP que habría dado con cuenta; `volver`, a dónde volver
// tras registrarse.
export function premiosHtml(guardado, { posible = 0, volver = '/retos', racha = 0, rachaTexto = 'días seguidos' } = {}) {
  const premios = []
  if (guardado?.nuevo) {
    premios.push(`<div class="rj-premio xp"><b>+${guardado.xp || 0} XP</b><small>por el reto de hoy</small></div>`)
    if (guardado.perfecto) premios.push(`<div class="rj-premio xp"><b>+${guardado.xpPerfecto} XP</b><small>día perfecto</small></div>`)
    if (guardado.bonoRacha) premios.push(`<div class="rj-premio xp"><b>+${guardado.xpRacha} XP</b><small>${guardado.racha} días jugando</small></div>`)
  } else if (guardado?.nuevo === false) {
    premios.push(`<div class="rj-premio xp"><b>+${guardado.xp || 0} XP</b><small>ya contados hoy</small></div>`)
  }
  // SIN CUENTA, AL ACABAR SE PIDE (1487, la D2 de «Inicio sin cuenta»: el
  // reto se juega sin cuenta y aquí se ofrece guardarlo). Era una nota
  // pequeña («Crea tu cuenta y cuentan»); ahora un aviso con su botón.
  const cuenta = guardado?.sinCuenta
    ? `<div class="rj-cuenta"><span><b>Guarda tu día${posible > 0 ? ` y sus ${posible} XP` : ''}</b><small>Crea tu cuenta gratis: tu racha, tu XP y la liga de la semana.</small></span><a class="btn-primary" href="/auth.html?registro=1&amp;volver=${encodeURIComponent(volver)}">Crear mi cuenta</a></div>`
    : ''
  if (racha >= 2) premios.push(`<div class="rj-premio racha"><b>${racha} días</b><small>${escapeHtml(rachaTexto)}</small></div>`)
  // La liga de la semana (989): la XP de los seis retos, de lunes a domingo.
  // Se ve entera en /retos (1188; antes, en la portada).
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


// Las salidas del final, las mismas en los cinco juegos (988, PINGU:
// «demasiados botones»): el siguiente reto que te quede hoy, grande; debajo,
// Compartir y «Jugar otra vez»; y la cuenta atrás. Sin «Compartir mi día» ni
// «Volver a los retos» (la flecha de arriba ya vuelve), salvo cuando ya no
// queda ninguno: entonces el botón grande es la vuelta. En una partida libre
// no se comparte (la de hoy es la misma para todos; una libre no la compara
// nadie), y si la de hoy no está hecha, el botón grande lleva a ella.
// `dia` es el de HOY de verdad, también en una libre.
// `reta` (1493): «Retar a un amigo», debajo del siguiente. Lo engancha
// reta-amigo.js, que no baja la portada.
export function salidasHtml({ juego, ruta, dia, libre = null, compartirId = '', cuentaId = '', numerosHoy = null, reta = false }) {
  const hecho = hechoHoy(dia, numerosHoy)
  const siguiente = siguienteReto(juego, hecho)
  const principal = libre && !hecho(juego)
    ? `<a class="btn-primary rj-siguiente" href="${escapeHtml(ruta)}">Jugar la de hoy, que da XP →</a>`
    : siguiente
      ? `<a class="btn-primary rj-siguiente" href="${escapeHtml(siguiente.ruta)}">Siguiente: ${escapeHtml(siguiente.titulo)} →</a>`
      : '<a class="btn-primary rj-siguiente" href="/retos">Todos hechos por hoy · Volver a los retos</a>'
  const compartir = libre ? '' : `<button type="button" class="btn-secondary" id="${escapeHtml(compartirId)}">${icons.share(16)} Compartir</button>`
  const otra = `<a class="btn-secondary rj-otra" href="${escapeHtml(rutaLibre(ruta, otraLibre(libre)))}">${icons.refreshCw(16)} ${libre ? 'Otra más' : 'Jugar otra vez'}</a>`
  const retar = reta && !libre ? `<button type="button" class="btn-secondary rj-reta" data-reta>${icons.users(16)} Retar a un amigo</button>` : ''
  return `<div class="rj-salidas">${principal}${retar}<div class="rj-salidas-fila">${compartir}${otra}</div>${cuentaId ? `<span class="rj-cuenta" id="${escapeHtml(cuentaId)}"></span>` : ''}</div>`
}

// El aviso de arriba en una partida libre: que no da XP, y si la de hoy no
// está hecha, a ella.
export function avisoLibreHtml(hechaHoy, ruta) {
  return `<p class="rj-libre" role="note">${icons.refreshCw(16)}<span><b>Partida libre:</b> esta no da XP. ${hechaHoy ? 'La de hoy ya la tienes.' : `<a href="${escapeHtml(ruta)}">Juega antes la de hoy</a>, que sí da.`}</span></p>`
}
