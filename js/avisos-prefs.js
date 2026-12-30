
export const GRUPOS_CAMPANITA = [
  { id: 'mensajes', titulo: 'Mensajes privados', tipos: ['private_message'] },
  { id: 'menciones', titulo: 'Cuando te mencionan con @tunombre', tipos: ['forum_mention'] },
  { id: 'guias', titulo: 'Comentarios en tus guías, y cuando le sirven a alguien', tipos: ['guide_comment', 'guide_helpful'] },
  { id: 'correcciones', titulo: 'Correcciones que te sugieren, y cuando aceptan la tuya', tipos: ['guide_suggestion', 'guide_suggestion_accepted'] },
  { id: 'revision', titulo: 'Cuando tu guía se aprueba o necesita cambios', tipos: ['guide_approved', 'guide_rejected'] },
  { id: 'peticion', titulo: 'Cuando se escribe una guía que pediste', tipos: ['guide_request_fulfilled'] },
  { id: 'respuestas', titulo: 'Respuestas a tus comentarios', tipos: ['comment_reply'] },
  { id: 'foro', titulo: 'Respuestas y reacciones en el foro', tipos: ['forum_reply', 'forum_reaction', 'forum_solucion'] },
  { id: 'seguidores', titulo: 'Nuevos seguidores', tipos: ['new_follower'] },
  { id: 'seguidos', titulo: 'Guías nuevas de quien sigues, y los posts de los creadores que sigues', tipos: ['followed_guide_published', 'creador_post'] },
  { id: 'torneo', titulo: 'Tu torneo: la ronda, tu partida, la plaza, la jornada de tu liga y el final', tipos: ['torneo_ronda', 'torneo_partida', 'torneo_final', 'torneo_cancelado', 'torneo_recordatorio', 'torneo_plaza', 'torneo_jornada'] },
  { id: 'torneo-apertura', titulo: 'Torneos nuevos con inscripciones abiertas', tipos: ['torneo_apertura'] },
  { id: 'torneo-juez', titulo: 'En un torneo tuyo: cuando llaman a un juez o no ha empezado a su hora', tipos: ['torneo_juez', 'torneo_sin_empezar'] },
  { id: 'cambios', titulo: 'Cuando alguien da una carta que buscas', tipos: ['trade_match', 'trade_match_seguido'] },
  { id: 'cambios-buscan', titulo: 'Cuando alguien busca una carta que das', tipos: ['trade_busca'] },
  { id: 'redondo', titulo: 'Cambio redondo: da una que buscas y busca una que das', tipos: ['trade_redondo'] },
  { id: 'tus-cartas', titulo: 'Tus cartas: suben, bajan las que quieres o te faltan pocas', tipos: ['carta_sube', 'carta_baja', 'set_casi'] },
  { id: 'retos', titulo: 'Los retos de hoy, tu racha y la liga', tipos: ['reto_dia', 'liga_cierra'] },
  { id: 'tiendas', titulo: 'Cuando una tienda tiene una carta que buscas', tipos: ['tienda_la_tiene'] },
  { id: 'tiendas-seguidas', titulo: 'Novedades de las tiendas que sigues', tipos: ['tienda_novedad'] },
  { id: 'compras', titulo: 'Tus compras a tiendas: ofertas, respuestas y envíos', tipos: ['tienda_oferta', 'tienda_fotos'] },
  { id: 'valoraciones', titulo: 'Valoraciones: lo que dicen de ti, y cuando te toca valorar', tipos: ['valoracion', 'valorar'] },
  { id: 'evento', titulo: 'La víspera de un evento al que vas: quién lleva lo que buscas', tipos: ['evento_vispera'] },
  { id: 'lunes', titulo: 'El resumen de tu semana, los lunes', tipos: ['resumen_lunes'] },
  { id: 'equipo', titulo: 'Novedades y avisos del equipo de PokeDoc', tipos: ['aviso_equipo'] },
]

export const GRUPOS_CORREO = [
  { id: 'mensajes', titulo: 'Mensajes privados', tipos: ['private_message'] },
  { id: 'respuestas', titulo: 'Respuestas a tus comentarios y en temas que sigues', tipos: ['comment_reply', 'forum_reply'] },
  { id: 'menciones', titulo: 'Cuando te mencionan con @tunombre', tipos: ['forum_mention'] },
  { id: 'seguidores', titulo: 'Seguidores nuevos', tipos: ['new_follower'] },
  { id: 'revision', titulo: 'Cuando tu guía se aprueba o necesita cambios', tipos: ['guide_approved', 'guide_rejected'] },
  { id: 'resumen', titulo: 'El resumen semanal de la comunidad', tipos: ['weekly_digest'] },
  { id: 'torneo', titulo: 'Tu torneo: la ronda, tu partida, la plaza, la jornada de tu liga y el final', tipos: ['torneo_partida', 'torneo_recordatorio', 'torneo_cancelado', 'torneo_plaza', 'torneo_jornada', 'torneo_ronda', 'torneo_final'] },
]

export function gruposDe(tipos, grupos) {
  const hay = new Set(Object.keys(tipos || {}))
  const salida = []
  const vistos = new Set()
  for (const g of grupos) {
    const propios = g.tipos.filter((t) => hay.has(t))
    if (!propios.length) continue
    propios.forEach((t) => vistos.add(t))
    salida.push({ ...g, tipos: propios })
  }
  for (const t of hay) if (!vistos.has(t)) salida.push({ id: t, titulo: tipos[t], tipos: [t] })
  return salida
}

export function estaActivo(grupo, apagados) {
  const a = new Set(apagados || [])
  return grupo.tipos.some((t) => !a.has(t))
}

// La lista de apagados con el grupo entero puesto o quitado.
export function conGrupo(apagados, grupo, activo) {
  const a = new Set(apagados || [])
  for (const t of grupo.tipos) activo ? a.delete(t) : a.add(t)
  return [...a]
}

export const SECCIONES_AVISOS = [
  { id: 'mensajes', titulo: 'Mensajes y menciones', filas: [
    { id: 'mensajes', titulo: 'Mensajes privados', tipos: ['private_message'] },
    { id: 'menciones', titulo: 'Cuando te mencionan con @tunombre', tipos: ['forum_mention'] },
  ] },
  { id: 'foro', titulo: 'Foro y comentarios', filas: [
    { id: 'respuestas', titulo: 'Respuestas a tus comentarios', tipos: ['comment_reply'] },
    { id: 'foro', titulo: 'Respuestas y reacciones en el foro', tipos: ['forum_reply', 'forum_reaction', 'forum_solucion'] },
  ] },
  { id: 'guias', titulo: 'Tus guías', filas: [
    { id: 'guias', titulo: 'Comentarios en tus guías, y cuando le sirven a alguien', tipos: ['guide_comment', 'guide_helpful'] },
    { id: 'correcciones', titulo: 'Correcciones que te sugieren, y cuando aceptan la tuya', tipos: ['guide_suggestion', 'guide_suggestion_accepted'] },
    { id: 'revision', titulo: 'Cuando tu guía se aprueba o necesita cambios', tipos: ['guide_approved', 'guide_rejected'] },
    { id: 'peticion', titulo: 'Cuando se escribe una guía que pediste', tipos: ['guide_request_fulfilled'] },
  ] },
  { id: 'gente', titulo: 'Gente', filas: [
    { id: 'seguidores', titulo: 'Nuevos seguidores', tipos: ['new_follower'] },
    { id: 'seguidos', titulo: 'Guías nuevas de quien sigues, y los posts de los creadores que sigues', tipos: ['followed_guide_published', 'creador_post'] },
    { id: 'invitados', titulo: 'Cuando alguien que invitaste juega su primer reto', tipos: ['invitado_premio'] },
  ] },
  { id: 'torneos', titulo: 'Torneos', filas: [
    { id: 'torneo', titulo: 'Tu torneo: la ronda, tu partida, la plaza, la jornada de tu liga y el final', tipos: ['torneo_ronda', 'torneo_partida', 'torneo_final', 'torneo_cancelado', 'torneo_recordatorio', 'torneo_plaza', 'torneo_jornada'] },
    { id: 'torneo-aviso', titulo: 'Avisos del organizador durante un torneo', tipos: ['torneo_aviso'] },
    { id: 'torneo-apertura', titulo: 'Torneos nuevos con inscripciones abiertas', tipos: ['torneo_apertura'] },
    { id: 'torneo-juez', titulo: 'En un torneo tuyo: cuando llaman a un juez o no ha empezado a su hora', tipos: ['torneo_juez', 'torneo_sin_empezar'] },
  ] },
  // Lo tuyo (1706): de estos llega como mucho uno al día.
  { id: 'tuyo', titulo: 'Tus cartas y tus retos', filas: [
    { id: 'sube', titulo: 'Cuando sube mucho una carta tuya', tipos: ['carta_sube'] },
    { id: 'baja', titulo: 'Cuando baja mucho una carta que quieres', tipos: ['carta_baja'] },
    { id: 'casi', titulo: 'Cuando te faltan pocas para acabar una expansión', tipos: ['set_casi'] },
    { id: 'reto', titulo: 'Los retos de hoy y tu racha', tipos: ['reto_dia'] },
    { id: 'liga', titulo: 'Cuando va a cerrar la liga de la semana', tipos: ['liga_cierra'] },
  ] },
  { id: 'cambios', titulo: 'Cambios y tiendas', filas: [
    { id: 'cambios', titulo: 'Cuando alguien da una carta que buscas', tipos: ['trade_match', 'trade_match_seguido'] },
    { id: 'cambios-buscan', titulo: 'Cuando alguien busca una carta que das', tipos: ['trade_busca'] },
    { id: 'redondo', titulo: 'Cambio redondo: da una que buscas y busca una que das', tipos: ['trade_redondo'] },
    { id: 'tiendas', titulo: 'Cuando una tienda tiene una carta que buscas', tipos: ['tienda_la_tiene'] },
    { id: 'tiendas-seguidas', titulo: 'Novedades de las tiendas que sigues', tipos: ['tienda_novedad'] },
    { id: 'compras', titulo: 'Tus compras a tiendas: ofertas, respuestas y envíos', tipos: ['tienda_oferta', 'tienda_fotos'] },
    { id: 'valoraciones', titulo: 'Valoraciones: lo que dicen de ti, y cuando te toca valorar', tipos: ['valoracion', 'valorar'] },
    { id: 'evento', titulo: 'La víspera de un evento al que vas: quién lleva lo que buscas', tipos: ['evento_vispera'] },
  ] },
  { id: 'pokedoc', titulo: 'De PokeDoc', filas: [
    { id: 'lunes', titulo: 'El resumen de tu semana, los lunes', tipos: ['resumen_lunes'] },
    { id: 'resumen', titulo: 'El resumen semanal de la comunidad', tipos: ['weekly_digest'] },
    // El ciclo (1491): la vuelta (con su recordatorio de los tres días) y el mes.
    { id: 'vuelve', titulo: 'Si llevas semanas sin entrar, lo que te has perdido', tipos: ['vuelve', 'bienvenida_racha'] },
    { id: 'mes', titulo: 'Tu mes en cartas, el día 1 de cada mes', tipos: ['tu_mes'] },
    { id: 'tu-anio', titulo: 'Tu año en PokeDoc, en diciembre', tipos: ['tu_anio'] },
    { id: 'equipo', titulo: 'Novedades y avisos del equipo de PokeDoc', tipos: ['aviso_equipo'] },
  ] },
]

export const tiposEn = (fila, tipos) => fila.tipos.filter((t) => Object.hasOwn(tipos || {}, t))

export function seccionesDeAvisos(canales) {
  const todos = new Set(Object.values(canales).flatMap((t) => Object.keys(t || {})))
  const colocados = new Set()
  const salida = []
  for (const s of SECCIONES_AVISOS) {
    const filas = s.filas.filter((f) => Object.values(canales).some((t) => tiposEn(f, t).length))
    filas.forEach((f) => f.tipos.forEach((t) => colocados.add(t)))
    if (filas.length) salida.push({ ...s, filas })
  }
  const sueltos = [...todos].filter((t) => !colocados.has(t))
  if (sueltos.length) {
    const titulo = (t) => Object.values(canales).map((x) => x?.[t]).find(Boolean) || t
    salida.push({ id: 'otros', titulo: 'Otros', filas: sueltos.map((t) => ({ id: t, titulo: titulo(t), tipos: [t] })) })
  }
  return salida
}

export function estadoDeSeccion(seccion, tipos, apagados) {
  const filas = seccion.filas.map((f) => tiposEn(f, tipos)).filter((t) => t.length)
  if (!filas.length) return null
  const puestas = filas.filter((t) => estaActivo({ tipos: t }, apagados)).length
  return puestas === filas.length ? 'si' : puestas ? 'medias' : 'no'
}
