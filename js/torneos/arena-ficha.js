import { escapeHtml } from '../html.js'
import { numJornadas, rondasPorJornada, hastaDondeSeJugo, textoDeCancelado } from './rondas-jornada.js'
import { jornadasDeLiga } from './liga-en-curso.js'
import { cuentaDeCabecera } from './cabecera.js'
import { sinEmpezar } from './sin-empezar.js'
import { esEnLaPuerta, yaEsElDia, tamanoDe } from './en-la-puerta.js'

const DIA = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb']
const hora = (d) => d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })

export function datosDeFicha(t, { ronda = null, rondas = null, todas = null, activos = 0, campeon = '', ahora = Date.now() } = {}) {
  const inicio = new Date(t.start_at)
  const liga = t.format === 'league'
  const fin = ['finished', 'cancelled'].includes(t.status)
  const enJuego = t.status === 'in_progress'
  const cuenta = cuentaDeCabecera(t, { rondas, ronda, ahora })
  const cuando = {
    b: `${DIA[inicio.getDay()]} ${inicio.getDate()} · ${hora(inicio)}`,
    s: fin ? inicio.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' }) : enJuego ? `empezó a las ${hora(inicio)}` : cuenta ? `${cuenta.hoy ? 'hoy, en' : 'en'} ${cuenta.valor}` : 'cuándo',
    clase: cuenta?.hoy ? 'hoy' : '',
  }
  const formato = liga
    ? { b: `${numJornadas(t)} jornadas`, s: `${rondasPorJornada(t) > 1 ? `${rondasPorJornada(t)} rondas · ` : ''}BO${t.swiss_bo ?? 1}` }
    : { b: `${t.swiss_rounds}${t.top_cut_size ? ` + top ${t.top_cut_size}` : ' rondas'}`, s: `suizo · BO${t.swiss_bo ?? 1}${t.round_time_minutes ? ` · ${t.round_time_minutes} min` : ''}` }
  // Un cancelado que no empezó no «jugó»: estaban apuntados (1501).
  const hasta = t.status === 'cancelled' ? hastaDondeSeJugo(t, todas) : null
  const jugadores = {
    b: `${activos}${t.max_players && !fin && !enJuego ? `/${t.max_players}` : ''}`,
    s: hasta?.jugada === false ? 'apuntados' : fin ? 'jugaron' : enJuego ? 'jugando' : t.max_players ? (t.max_players - activos > 0 ? `plazas · quedan ${t.max_players - activos}` : 'plazas · completo') : 'apuntados',
  }
  // En la puerta (1581): hasta el día, el tamaño; el día, los que ya están en la sala.
  const puerta = esEnLaPuerta(t) && !fin && !enJuego && t.status !== 'cancelled'
  const elDia = puerta && yaEsElDia(t, ahora)
  if (puerta && !elDia) Object.assign(jugadores, { b: tamanoDe(t).grande, s: 'jugadores · plazas en la puerta' })
  else if (elDia) Object.assign(jugadores, { s: t.max_players ? (t.max_players - activos > 0 ? `ya en la sala · quedan ${t.max_players - activos}` : 'ya en la sala · completo') : 'ya en la sala' })
  let estado
  if (t.status === 'cancelled') estado = { b: liga ? 'Cancelada' : 'Cancelado', s: textoDeCancelado(hasta, { corto: false, top: t.top_cut_size }), clase: 'suave' }
  else if (fin) estado = { b: 'Terminado', s: campeon ? `ganó ${campeon}` : 'resultados', clase: 'oro' }
  else if (enJuego && liga && Array.isArray(rondas)) {
    const { siguiente, total } = jornadasDeLiga(t, rondas)
    estado = siguiente?.estado === 'en_juego'
      ? { b: `Jornada ${siguiente.n}`, s: `de ${total} · en juego`, clase: 'vivo' }
      : { b: `Jornada ${siguiente?.n || '—'}`, s: siguiente?.fecha ? `de ${total} · ${DIA[new Date(siguiente.fecha).getDay()]} ${new Date(siguiente.fecha).getDate()}` : `de ${total}`, clase: '' }
  } else if (enJuego) {
    const corte = ronda?.phase === 'top_cut'
    estado = { b: corte ? `Top ${t.top_cut_size}` : `Ronda ${ronda?.round_number || 1}`, s: corte ? 'en juego' : `de ${t.swiss_rounds} · en juego`, clase: 'vivo' }
  } else if (sinEmpezar(t, new Date(ahora))) {
    // Pasada su hora sin empezar (1554): ni «Abierto» ni «Cerrado».
    estado = { b: 'Sin empezar', s: 'si no empieza hoy, se cancela', clase: 'aviso' }
  } else if (t.modalidad === 'presencial' && t.inscripcion === 'organizador' && !liga) {
    estado = { b: 'En la puerta', s: yaEsElDia(t, ahora) ? 'apuntándose ahora' : 'te apuntan al llegar', clase: 'abierto' }
  } else estado = t.status === 'registration_open' ? { b: 'Abierto', s: 'inscripción', clase: 'abierto' } : { b: 'Cerrado', s: 'inscripción', clase: 'suave' }
  return [
    { ...cuando, rotulo: 'Cuándo' },
    { ...formato, rotulo: 'Formato' },
    { ...jugadores, rotulo: 'Jugadores' },
    { ...estado, rotulo: 'Estado' },
  ]
}

export function datosDeFichaHtml(datos) {
  return datos
    .map((d) => `<div class="tficha-dato${d.clase ? ` ${d.clase}` : ''}"><dt class="sr-only">${escapeHtml(d.rotulo)}</dt><dd><b>${d.clase === 'vivo' ? '<span class="torneo-punto" aria-hidden="true"></span>' : ''}${escapeHtml(d.b)}</b><small>${escapeHtml(d.s)}</small></dd></div>`)
    .join('')
}
