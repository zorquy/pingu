import { supabase } from './supabase.js'

export const REQUISITOS = [
  { tabla: 'guide_comments', columna: 'reply_to_id', fichero: 'supabase-migration-guide-forum.sql', rompe: 'Nadie puede comentar en las guías.' },
  { tabla: 'user_progress', columna: 'read_at', fichero: 'supabase-migration-guias-leidas.sql', rompe: 'Leer una guía no cuenta ni da XP.' },
  { tabla: 'user_profiles', columna: 'hide_activity', fichero: 'supabase-migration-actividad.sql', rompe: 'El hilo de actividad no carga.' },
  { tabla: 'user_profiles', columna: 'username', fichero: 'supabase-migration-usernames.sql', rompe: 'Los perfiles públicos y el directorio no funcionan.' },
  { tabla: 'user_profiles', columna: 'current_streak', fichero: 'supabase-migration-streak.sql', rompe: 'La racha diaria no se guarda.' },
  { tabla: 'user_profiles', columna: 'streak_shields', fichero: 'supabase-migration-protector.sql', rompe: 'El protector de racha no se guarda ni se gasta.' },
  { tabla: 'user_profiles', columna: 'notification_prefs_disabled', fichero: 'supabase-migration-notification-prefs.sql', rompe: 'No se pueden desactivar los avisos.' },
  { tabla: 'user_profiles', columna: 'is_banned', fichero: 'supabase-migration-user-moderation.sql', rompe: 'No se puede banear ni silenciar a nadie.' },
  { tabla: 'guides', columna: 'review_status', fichero: 'supabase-migration-community-guides.sql', rompe: 'Las guías de la comunidad y la cola de revisión no funcionan.' },
  { tabla: 'categories', columna: 'icon_image', fichero: 'supabase-migration-category-icon-image.sql', rompe: 'Los iconos de categoría no se ven.' },
  { tabla: 'user_follows', columna: 'follower_id', fichero: 'supabase-migration-follows.sql', rompe: 'No se puede seguir a nadie.' },
  { tabla: 'content_reports', columna: 'status', fichero: 'supabase-migration-content-reports.sql', rompe: 'No se puede reportar contenido.' },
  { tabla: 'app_feedback', columna: 'body', fichero: 'supabase-migration-app-feedback.sql', rompe: 'El botón de feedback no guarda nada.' },
  { tabla: 'client_errors', columna: 'message', fichero: 'supabase-migration-client-errors.sql', rompe: 'Los errores de los usuarios no se registran.' },
  { tabla: 'page_views', columna: 'path', fichero: 'supabase-migration-page-views.sql', rompe: 'No hay analítica de visitas.' },
  { tabla: 'user_notifications', columna: 'read_at', fichero: 'supabase-migration-user-notifications.sql', rompe: 'La campanita de avisos no funciona.' },
  { tabla: 'private_messages', columna: 'body', fichero: 'supabase-migration-private-messages.sql', rompe: 'Los mensajes privados no funcionan.' },
  { tabla: 'account_deletion_requests', columna: 'status', fichero: 'supabase-migration-account-deletion-requests.sql', rompe: 'No se puede pedir la baja de cuenta.' },
  { tabla: 'guide_pro_content', columna: 'blocks', fichero: 'supabase-migration-guide-pro-content.sql', rompe: 'El contenido Pro no se carga.' },
  { tabla: 'tcg_cards', columna: 'name_search', fichero: 'supabase-migration-cartas.sql', rompe: 'El buscador de cartas del editor no encuentra nada.' },
  { tabla: 'tcg_cards', columna: 'name_es', fichero: 'supabase-migration-cartas-nombre-es.sql', rompe: 'Las fichas de carta salen con el nombre en inglés y el buscador no encuentra por el español.' },
  { tabla: 'tcg_sets', columna: 'imported_at', fichero: 'supabase-migration-cartas.sql', rompe: 'No se pueden importar las cartas.' },
  { tabla: 'tcg_sets', columna: 'names_fixed_at', fichero: 'supabase-migration-cartas-nombre-es.sql', rompe: 'Las cartas engordadas en español se quedan con el nombre traducido en la clave, y su bloque de torneos no sale.' },
  { tabla: 'tcg_sets', columna: 'regulation_mark', fichero: 'supabase-migration-marcas-por-set.sql', rompe: 'Los sets que TCGdex no marca dejan sus cartas sin marca, y la ficha dice que no son legales cuando sí lo son.' },
  { tabla: 'tcg_sets', columna: 'curado_at', fichero: 'supabase-migration-sets-curado.sql', rompe: 'El código de TCG Live no se cura, y los sets salen con el identificador de TCGdex (ME05) en vez del que usa la gente (PBL).' },
  { tabla: 'tournaments', columna: 'finish_notified_at', fichero: 'supabase-migration-torneos.sql', rompe: 'Los avisos de torneo (ronda, cancelación, recordatorio, final) no salen.' },
  { tabla: 'judge_calls', columna: 'notified_at', fichero: 'supabase-migration-torneos.sql', rompe: 'Llamar a un juez no le avisa.' },
  { tabla: 'tournament_registrations', columna: 'participation_confirmed_at', fichero: 'supabase-migration-torneos.sql', rompe: 'La inscripción en dos pasos no funciona.' },
  { tabla: 'tcg_cards', columna: 'regulation_mark', fichero: 'supabase-migration-cartas-marcas.sql', rompe: 'Las decklists no comprueban el reglamento (marcas H/I/J).' },
  { tabla: 'tcg_cards', columna: 'detalle_at', fichero: 'supabase-migration-cartas-detalle.sql', rompe: 'Las cartas no se engordan: sin PS, ataques, rareza ni ilustrador, y la función cartas-detalle falla cada hora.' },
  { tabla: 'tcg_archetypes', columna: 'requiere', fichero: 'supabase-migration-arquetipos.sql', rompe: 'Los mazos salen siempre deducidos: el catálogo de arquetipos no existe.' },
  { tabla: 'match_log', columna: 'rival_mazo', fichero: 'supabase-migration-partidas.sql', rompe: '/mis-partidas no deja apuntar partidas de fuera (las de torneo sí salen).' },
  { tabla: 'tcg_sets', columna: 'tcg_online_code', fichero: 'supabase-migration-sets-live.sql', rompe: 'Los sets nuevos no traen su código de TCG Live: sus cartas salen sin imagen en las decklists.' },
  { tabla: 'match_log', columna: 'torneo_id', fichero: 'supabase-migration-partidas-torneos.sql', rompe: '/mis-partidas no deja apuntar torneos (las partidas sueltas sí funcionan).' },
  { tabla: 'tournaments', columna: 'image_url', fichero: 'supabase-migration-torneos-imagen.sql', rompe: 'No se puede poner imagen a un torneo (crear y editar torneos sí funciona).' },
  { tabla: 'tournaments', columna: 'decklist_visibility', fichero: 'supabase-migration-torneos-listas.sql', rompe: 'El modo «listas nunca públicas» no se guarda (los otros dos modos van por el booleano viejo).' },
  { tabla: 'tournaments', columna: 'banner_url', fichero: 'supabase-migration-torneos-banner.sql', rompe: 'No se puede poner banner a un torneo (todo lo demás funciona).' },
  { tabla: 'tournaments', columna: 'prizes', fichero: 'supabase-migration-torneos-premios.sql', rompe: 'Los premios de un torneo no se guardan: se pueden escribir y al recargar no están.' },
  { tabla: 'tournament_join_codes', columna: 'code', fichero: 'supabase-migration-torneos-codigo.sql', rompe: 'Los torneos con código no guardan el suyo: se ven, pero no se puede entrar.' },
  { tabla: 'user_wants', columna: 'prioridad', fichero: 'supabase-migration-intercambios.sql', rompe: 'La pestaña «Cambios» de Mi colección no funciona: nadie puede apuntar lo que busca ni ver quién le encaja.' },
  { tabla: 'user_wants', columna: 'variante', fichero: 'supabase-migration-1047-deseos-con-version.sql', rompe: 'Al poner el corazón no se puede elegir Holo o Normal, y los cruces no miran la versión (lo demás funciona).' },
  { tabla: 'user_collection_value', columna: 'valor', fichero: 'supabase-migration-valor-historico.sql', rompe: 'La gráfica del valor de una colección no sale nunca (el resto de Mi colección funciona).' },
  { tabla: 'replays', columna: 'compartida', fichero: 'supabase-migration-repeticiones.sql', rompe: 'No se pueden guardar repeticiones ni compartirlas con un enlace corto (el enlace largo, que lleva la partida dentro, sigue funcionando).' },
  { tabla: 'replays', columna: 'notas', fichero: 'supabase-migration-repeticiones.sql', rompe: 'Las repeticiones guardadas no llevan su mazo ni se les pueden poner notas (guardar y compartir sí funcionan): hay que ejecutar la migración otra vez.' },
  { tabla: 'match_log', columna: 'replay_id', fichero: 'supabase-migration-repeticiones.sql', rompe: 'Guardar una repetición no la apunta en Mis partidas: hay que ejecutar la migración otra vez.' },
  { tabla: 'tournament_match_replays', columna: 'replay_id', fichero: 'supabase-migration-repeticiones.sql', rompe: 'No se puede adjuntar la repetición de una partida de torneo: hay que ejecutar la migración otra vez.' },
  { tabla: 'tcg_eras', columna: 'market', fichero: 'supabase-migration-colecciones-editables.sql', rompe: 'Las eras del catálogo no se pueden editar desde /admin.' },
  { tabla: 'carta_del_dia', columna: 'day', fichero: 'supabase-migration-carta-del-dia.sql', rompe: 'El reto «¿Qué carta es?» no tiene carta.' },
  { tabla: 'mas_caro_del_dia', columna: 'day', fichero: 'supabase-migration-mas-caro.sql', rompe: 'El reto «¿Más caro o más barato?» no tiene partida.' },
  // 1268: el árbitro de los retos. Sin ella, ningún reto se puede jugar.
  { rpc: 'retos_jugar', args: { p_juego: 'carta', p_dia: '1900-01-02', p_libre: 1 }, fichero: 'supabase-migration-1268-retos-arbitro.sql', rompe: 'Los retos diarios no se pueden jugar (dicen «Este reto se está actualizando»).' },
  { tabla: 'enlaces_cortos', columna: 'id', fichero: 'supabase-migration-enlaces-cortos.sql', rompe: 'Los enlaces cortos no se crean (el largo sigue funcionando).' },
  { tabla: 'tcg_card_prices', columna: 'cm_url', fichero: 'supabase-migration-precios-url.sql', rompe: 'Las fichas no enlazan a la página exacta de Cardmarket.' },
  { tabla: 'tcg_card_prices', columna: 'tp_normal_market', fichero: 'supabase-migration-precios-tcgplayer.sql', rompe: 'Los precios de TCGplayer no se guardan.' },
  { tabla: 'tcg_cards', columna: 'cm_id_product_propio', fichero: 'supabase-migration-cardmarket-propio.sql', rompe: 'El emparejamiento propio con Cardmarket no se guarda.' },
  { tabla: 'tcg_card_prices', columna: 'cm_low_en', fichero: 'supabase-migration-tcggo-precios.sql', rompe: 'Los precios por idioma de TCGGO no se guardan.' },
  { tabla: 'tcg_card_prices', columna: 'cm_low_ja', fichero: 'supabase-migration-tcggo-japones.sql', rompe: 'Las cartas japonesas no tienen precio.' },
  { tabla: 'tcg_card_history', columna: 'card_id', fichero: 'supabase-migration-tcggo-historial.sql', rompe: 'La gráfica del histórico de una carta no sale.' },
  { tabla: 'tcg_cards', columna: 'tcggo_id', fichero: 'supabase-migration-tcggo-catalogo.sql', rompe: 'El catálogo de TCGGO no se escribe: los sets nuevos no entran.' },
  { tabla: 'tcg_set_valor', columna: 'set_id', fichero: 'supabase-migration-tcggo-expansiones.sql', rompe: 'Las expansiones no enseñan su valor.' },
  // match_log_mazo_propio es un DISPARADOR: la API no lo enseña. Se mira su columna.
  { tabla: 'match_log', columna: 'user_deck_id', fichero: 'supabase-migration-partidas-mazo-guardado.sql', rompe: 'Mis partidas no puede apuntar el mazo guardado con el que jugaste.' },
  { tabla: 'user_price_alerts', columna: 'id', fichero: 'supabase-migration-avisos-precio.sql', rompe: 'Los avisos de precio no se pueden poner.' },
  { tabla: 'tcg_card_prices', columna: 'cm_low_ko', fichero: 'supabase-migration-tcggo-corea-china.sql', rompe: 'Las cartas coreanas y chinas no tienen precio.' },
  { tabla: 'match_log', columna: 'formato', fichero: 'supabase-migration-partidas-juegos.sql', rompe: 'Las partidas no guardan su formato ni sus juegos.' },
  { tabla: 'user_showcase', columna: 'user_id', fichero: 'supabase-migration-vitrina.sql', rompe: 'La vitrina del perfil no se guarda.' },
  { tabla: 'user_release_alerts', columna: 'id', fichero: 'supabase-migration-avisos-lanzamientos.sql', rompe: 'No se puede pedir aviso de un lanzamiento.' },
  { tabla: 'user_albums', columna: 'tipo', fichero: 'supabase-migration-albumes-tipos.sql', rompe: 'Los álbumes no guardan su tipo (binder, archivador…).' },
  { tabla: 'tcg_products', columna: 'id', fichero: 'supabase-migration-productos.sql', rompe: 'La pestaña Productos de Mi colección no tiene nada.' },
  { tabla: 'user_albums', columna: 'portada', fichero: 'supabase-migration-albumes-portada.sql', rompe: 'Los álbumes no guardan su portada.' },
  { tabla: 'user_albums', columna: 'fondos', fichero: 'supabase-migration-1762-imagenes-de-album.sql', rompe: 'En los álbumes no sale el botón de poner imágenes ni los títulos de página.' },
  { rpc: 'coleccion_seguidos_y_mis_deseos', fichero: 'supabase-migration-seguidos-y-deseos.sql', rompe: 'El bloque de quién tiene lo que te falta no sale.' },
  { tabla: 'tcg_product_history', columna: 'product_id', fichero: 'supabase-migration-productos-ficha.sql', rompe: 'La ficha de un producto sale sin gráfica.' },
  { rpc: 'intercambios_mercado', fichero: 'supabase-migration-mercado.sql', rompe: 'El Mercado sale vacío.' },
  { tabla: 'tournament_matchday_decklists', columna: 'tournament_id', fichero: 'supabase-migration-torneos-jornadas.sql', rompe: 'En las ligas no se puede entregar la lista de cada jornada.' },
  { tabla: 'tcg_products', columna: 'market', fichero: 'supabase-migration-productos-mercado.sql', rompe: 'Los productos japoneses no se traen y la estantería de Productos cuenta a trozos.' },
  { tabla: 'page_vitals', columna: 'lcp_ms', fichero: 'supabase-migration-vitales.sql', rompe: 'No se apunta lo que tarda cada página y «Lo que tarda de verdad» de /admin sale vacío.' },
  { tabla: 'user_play_pokemon', columna: 'player_id', fichero: 'supabase-migration-play-pokemon.sql', rompe: 'El Player ID no se guarda en el perfil y la decklist oficial del constructor no se rellena sola con tus datos.' },
  { tabla: 'page_views', columna: 'origen', fichero: 'supabase-migration-analitica.sql', rompe: 'Las visitas no dicen de dónde llegan y el panel nuevo de Analítica no sale.' },
  { tabla: 'tournaments', columna: 'rounds_per_matchday', fichero: 'supabase-migration-torneos-rondas-jornada.sql', rompe: 'En una liga no se pueden jugar varias rondas por jornada.' },
  { tabla: 'match_log_torneos', columna: 'puesto', fichero: 'supabase-migration-1070-torneos-mazo-y-puesto.sql', rompe: 'Un torneo apuntado no se puede hacer con un mazo guardado ni guardar tu puesto (la imagen sale sin él).' },
  { tabla: 'match_log_ajustes', columna: 'user_deck_id', fichero: 'supabase-migration-1070-torneos-mazo-y-puesto.sql', rompe: 'No se puede elegir un mazo predeterminado en Mis partidas ni en Mis mazos.' },
  // Tanda 1446: torneos en persona.
  { tabla: 'tcg_products', columna: 'origen', fichero: 'supabase-migration-1753-productos-a-mano.sql', rompe: 'En /admin → Productos no se puede guardar nada.' },
  { rpc: 'panel_de_la_app', fichero: 'supabase-migration-1754-quien-usa-la-app.sql', rompe: 'En /admin → La app no sale nadie.' },
  { tabla: 'valoraciones', columna: 'visible_at', fichero: 'supabase-migration-1750-valoraciones.sql', rompe: 'No se puede valorar a las tiendas ni decir qué falló en un trato.' },
  { tabla: 'tournaments', columna: 'modalidad', fichero: 'supabase-migration-1446-torneos-en-persona.sql', rompe: 'No se pueden crear torneos en persona (los online funcionan igual).' },
  { tabla: 'tournament_registrations', columna: 'entrada_at', fichero: 'supabase-migration-1446-torneos-en-persona.sql', rompe: 'La puerta de un torneo en persona no puede dar entrada.' },
]

function faltaDeVerdad(error) {
  const msg = (error?.message || '').toLowerCase()
  const code = error?.code || ''
  if (['42703', '42P01', 'PGRST204', 'PGRST205'].includes(code)) return true
  return /could not find|does not exist|schema cache|unknown column/.test(msg)
}

export function veredictoDeSonda(error) {
  if (!error) return { estado: 'ok' }
  if (error.code === 'PGRST202' || /could not find the function/i.test(error.message || '')) return { estado: 'falta', detalle: error.message }
  return { estado: 'ok', detalle: error.message }
}

async function sondearFuncion(nombre, args = {}) {
  const { error } = await supabase.rpc(nombre, args, { head: true, get: true })
  return veredictoDeSonda(error)
}

export async function checkSchema() {
  const resultados = await Promise.all(
    REQUISITOS.map(async (r) => {
      if (r.rpc) return { ...r, ...(await sondearFuncion(r.rpc, r.args)) }
      const { error } = await supabase.from(r.tabla).select(r.columna).limit(1)
      if (!error) return { ...r, estado: 'ok' }
      // «permission denied» es que la tabla EXISTE y no la puedes leer (798).
      if (error.code === '42501') return { ...r, estado: 'ok', detalle: 'Existe (sin permiso de lectura para tu cuenta).' }
      if (faltaDeVerdad(error)) return { ...r, estado: 'falta', detalle: error.message }
      return { ...r, estado: 'duda', detalle: error.message }
    })
  )
  return {
    resultados,
    faltan: resultados.filter((r) => r.estado === 'falta'),
    dudas: resultados.filter((r) => r.estado === 'duda'),
  }
}
