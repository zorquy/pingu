import { mecanicasDe } from './mecanicas.js'
// Doble de Supabase para las pruebas de torneos (reconstruido en la
// tanda 223: el original se perdió al reiniciarse el contenedor).
//
// NO va en el repo por la norma de CLAUDE.md. Vive solo en el entorno
// de pruebas, y sync-forum.sh lo respeta al copiar el sitio.
//
// Emula lo justo de PostgREST que usan /torneos y /torneo: el
// encadenado select/eq/in/is/order/limit + maybeSingle/single, y las
// escrituras insert/update/upsert/delete. Cada escritura se apunta en
// sessionStorage para que una prueba pueda comprobar QUÉ se guardó
// aunque la página navegue después.

// El doble se copia ENCIMA de js/supabase.js, así que `./texto.js` es el
// de verdad. Se importa para generar `name_search` con la MISMA función
// que usa la web: una copia a mano del cálculo de una columna generada se
// separa de la base sin dar error (tanda 447).
import { normalizeSearch } from './texto.js'
// La tabla del envío automático (1108): la misma que la web y que `cambio_envio_tarifa`.
import { enviosDe as enviosDeLaOferta } from './cambio-propuesta-puro.js'

// ── Las tablas ──
// Las tablas cuyo `user_id` tiene `default auth.uid()` en la base.
const TABLAS_CON_DUENO = ['user_collection', 'user_albums', 'user_wants', 'user_want_lists', 'user_want_list_items', 'user_collection_value', 'user_folders', 'match_log', 'match_log_ajustes']

const T = {
  user_profiles: [],
  content_reports: [],
  // El cumpleaños, privado (1304); sin la migración, `__SIN_TABLAS__`.
  user_cumple: [],
  // Lo privado del perfil (1306): sin filas, la web lee el perfil como antes.
  user_privado: [],
  // Las tiendas (1067).
  tiendas: [],
  tienda_solicitudes: [],
  tienda_stock: [],
  tienda_vistas: [],
  tournaments: [],
  tournament_registrations: [],
  tournament_join_codes: [],
  user_collection: [],
  user_albums: [],
  // Lo que cada uno busca (tanda 376). Lo que DA no es tabla: es la
  // columna `cambio` de su linea de `user_collection`.
  user_wants: [],
  // Las listas de «La quiero» (1057); sin la migración, `__SIN_TABLAS__`.
  user_want_lists: [],
  user_want_list_items: [],
  // A quién sigue cada uno (tanda 773: el filtro «Gente que sigo» de los
  // cruces). En la base, `user_follows(follower_id, following_id)`.
  user_follows: [],
  user_release_alerts: [],
  // La foto diaria del valor de una coleccion (tanda 377).
  user_collection_value: [],
  // Los precios guardados de Cardmarket (tanda 585): `cm_url` es el
  // enlace exacto que trae pokemontcg.io cuando TCGdex no tiene precio.
  tcg_card_prices: [],
  // Las otras versiones de TCGGO (807; la web las pinta desde la 822).
  tcg_card_versions: [],
  // Los idiomas de un set y las versiones de cada idioma, a mano (956).
  tcg_set_idiomas_mano: [],
  tcg_version_idioma: [],
  // Las CARPETAS (tandas 402 y 411), que el doble no tenia hasta la 477:
  // `listarCarpetas` daba un 42P01, el cliente lo lee como «falta la
  // migracion» y la pestaña salia vacia en TODAS las pruebas. O sea que
  // la pantalla de carpetas no la habia probado nadie nunca, y nada lo
  // cantaba porque el vacio es un estado legitimo de esa pantalla.
  collection_folders: [],
  collection_folder_cards: [],
  // La vitrina del perfil (743).
  user_showcase: [],
  // Los productos sellados (762): el catálogo de TCGGO y los de cada uno.
  tcg_products: [],
  user_products: [],
  // Qué lleva dentro cada producto (1026).
  tcg_product_contenido: [],
  tournament_decklists: [],
  // Los datos de Play! Pokémon de cada uno, privados (tanda 834).
  user_play_pokemon: [],
  // Las jornadas de una liga (tandas 634 y 635): cuáles están cerradas y
  // la lista de cada uno para cada jornada.
  tournament_matchday_closures: [],
  tournament_matchday_decklists: [],
  rounds: [],
  tournament_matches: [],
  match_reports: [],
  match_results: [],
  pairing_history: [],
  judge_applications: [],
  tournament_updates: [],
  collab_applications: [],
  judge_calls: [],
  judge_messages: [],
  match_messages: [],
  forum_sections: [],
  forum_boards: [],
  forum_threads: [],
  forum_posts: [],
  forum_post_reactions: [],
  forum_thread_reads: [],
  forum_subscriptions: [],
  // Las encuestas del foro (tanda 314). Tres tablas: la encuesta de un
  // tema, sus opciones y los votos.
  forum_polls: [],
  forum_poll_options: [],
  forum_poll_votes: [],
  user_notifications: [],
  // Los avisos de precio (665).
  user_price_alerts: [],
  tcg_cards: [],
  // Los cameos (1760).
  tcg_cameos: [],
  tcg_archetypes: [],
  tcg_sets: [],
  // Lo corregido a mano en el catálogo (885).
  tcg_correcciones: [],
  // Lo que vale cada expansión, día a día (tanda 646).
  tcg_set_valor: [],
  tcg_card_history: [],
  // Los nombres y el orden que se les pone a las eras desde /admin (550).
  tcg_eras: [],
  tcg_card_play: [],
  // Los mazos del constructor (tanda 361).
  user_decks: [],
  // Las repeticiones guardadas (tanda 480). Solo las ve, cambia y borra
  // su dueño (ver `aplicar`), y se guardan y se abren por sus funciones,
  // como en supabase-migration-repeticiones.sql.
  replays: [],
  // Las repeticiones adjuntas a una mesa de torneo (tanda 496): quién las
  // ve lo decide la política (los dos jugadores, quien lleva el torneo y
  // sus jueces), y nadie escribe en la tabla: se adjunta por función.
  tournament_match_replays: [],
  // Los premios ya dados (tanda 516): una fila por jugador y torneo.
  tournament_prize_deliveries: [],
  // Los mazos del meta (tanda 520, para la ficha de /meta/:arquetipo):
  // el doble no los tenía y la ficha salía siempre «Mazo no encontrado».
  meta_arquetipos: [],
  meta_guias: [],
  // Las cartas de las listas del meta, sumadas por día: de ahí sale qué
  // impresión de un Pokémon se juega de verdad en una repetición.
  meta_cartas_dia: [],
  // Los puzles (tanda 521) y sus respuestas.
  replay_puzzles: [],
  // Los enlaces cortos (tanda 591): solo por sus dos funciones.
  enlaces_cortos: [],
  replay_puzzle_answers: [],
  match_log: [],
  match_log_torneos: [],
  // Tu mazo predeterminado (tanda 1070): una fila por persona, privada.
  match_log_ajustes: [],
  guides: [],
  categories: [],
  guide_suggestions: [],
  site_settings: [],
  push_subscriptions: [],
  achievement_definitions: [],
  adviento_casillas: [],
  // Quién dio o quitó un logro a mano (1118).
  logros_a_mano: [],
  // 1120: lo que el equipo manda a la campanita de todos.
  avisos_enviados: [],
  // 1121: silencios y baneos con motivo y fecha de fin.
  moderaciones: [],
  // 1122: los textos de los correos que cambia el equipo, y la cola para la prueba.
  correo_textos: [],
  email_outbox: [],
  user_achievements: [],
  daily_challenge_results: [],
  user_progress: [],
  profile_comments: [],
  guide_comments: [],
  xp_mes: [],
}

// ── Quién eres ──
// Por defecto un admin, que es quien puede entrar hoy en torneos.
const PERSONAS = {
  'admin-1': { username: 'Admin', is_admin: true },
  // Moderación NO es administración: ordena el foro pero no abre ni
  // cierra secciones. Hace falta como persona propia para poder exigir
  // la diferencia (tanda 256).
  'mod-1': { username: 'Brock', is_admin: false, is_moderator: true },
  // Ash llega con medallas de torneo ya ganadas: hace falta para probar
  // la vitrina del perfil sin tener que jugarse un torneo entero.
  'user-1': { username: 'Ash', is_admin: false, achievements: ['torneo_jugado', 'torneo_podio', 'torneo_campeon'] },
  'user-2': { username: 'Misty', is_admin: false },
  'user-3': { username: 'jesus', is_admin: false },
}
for (const [id, p] of Object.entries(PERSONAS)) {
  T.user_profiles.push({
    id,
    username: p.username,
    display_name: p.username,
    is_admin: p.is_admin,
    // El rol de organizador de torneos (tanda 295): en la base la columna
    // tiene valor por defecto, así que aquí NINGUNA fila la tiene vacía.
    is_tournament_admin: !!p.is_tournament_admin,
    is_moderator: !!p.is_moderator,
    achievements: p.achievements || [],
    avatar_url: null,
    xp: 0,
    notification_prefs_disabled: [],
    notification_email_disabled: [],
  })
}

// Gente a medida (tanda 301). Las cinco personas de arriba son fijas y no
// tienen ni XP ni racha ni fecha de actividad: /usuarios vive justo de
// eso. Este gancho MEZCLA por id —retoca la que ya existe, añade la que
// no— para que una prueba pueda montar una comunidad entera sin tocar
// las cinco de siempre, que usan las demás pruebas.
const genteExtra = typeof window !== 'undefined' ? window.__FAKE_PERFILES__ : null
if (Array.isArray(genteExtra)) {
  for (const fila of genteExtra) {
    const ya = T.user_profiles.find((p) => p.id === fila.id)
    if (ya) Object.assign(ya, fila)
    else
      T.user_profiles.push({
        is_admin: false,
        is_tournament_admin: false,
        is_moderator: false,
        achievements: [],
        avatar_url: null,
        xp: 0,
        notification_prefs_disabled: [],
        notification_email_disabled: [],
        ...fila,
      })
  }
}

const quienSoy = typeof window !== 'undefined' ? window.__FAKE_SESSION__ || 'admin-1' : 'admin-1'

// Retoques sobre el perfil de QUIEN MIRA (tanda 295). Así una prueba
// puede darle el rol de organizador de torneos sin inventarse una
// persona nueva ni reescribir la tabla entera.
const retoqueDePerfil = typeof window !== 'undefined' ? window.__FAKE_PERFIL__ : null
if (retoqueDePerfil && typeof retoqueDePerfil === 'object') {
  const fila = T.user_profiles.find((p) => p.id === quienSoy)
  if (fila) Object.assign(fila, retoqueDePerfil)
}
// «Ver como un desconocido» (1306), como js/supabase.js: la página va sin sesión.
// Igual que el de verdad (1360): la vuelta con fallo, leída antes de nada.
export const vueltaConError = typeof location !== 'undefined' && /error_description=|error_code=|[#&?]error=/.test(location.hash + location.search) ? location.hash + location.search : ''
export const comoDesconocido = typeof location !== 'undefined' && new URLSearchParams(location.search).get('como') === 'desconocido'
if (comoDesconocido) import('./como-desconocido.js').catch(() => {})
const sesion = quienSoy === 'none' || comoDesconocido ? null : { user: { id: quienSoy, email: `${quienSoy}@pruebas.test` } }

// ── Las semillas ──
// Cada gancho rellena una tabla; los campos que no se digan toman un
// valor por defecto razonable, para que una prueba solo tenga que
// escribir lo que le importa.
// Los `default` de las columnas que el cliente no manda al insertar.
const DEFECTOS_AL_INSERTAR = {
  user_want_lists: { color: null, created_at: '2026-10-27T00:00:00Z' },
  user_want_list_items: { market: 'WEST', created_at: '2026-10-27T00:00:00Z' },
  user_price_alerts: { activo: true, disparado_at: null, precio_disparo: null, created_at: '2026-10-07T00:00:00Z' },
  user_wants: { idioma: null, variante: null, prioridad: 1, notas: null, created_at: '2026-10-07T00:00:00Z' },
  user_release_alerts: { semana: true, dia: true, preventa: false, enviados: [], created_at: '2026-10-07T00:00:00Z' },
  // 891: un mensaje nace con su hora, sin fotos y sin eliminar.
  private_messages: { adjuntos: [], deleted_at: null },
  // 969: `idioma not null default 'en'`.
  user_products: { idioma: 'en', pagado: null },
}

// Los eventos (1192): la tabla ES la lista de `__FAKE_EVENTOS__` (la misma
// referencia), así lo que escribe /admin sale en `eventos_lista`.
if (typeof window !== 'undefined' && Array.isArray(window.__FAKE_EVENTOS__)) Object.defineProperty(T, 'eventos', { get: () => window.__FAKE_EVENTOS__, set: (v) => { window.__FAKE_EVENTOS__ = v }, enumerable: true, configurable: true })

// Filas a medida en CUALQUIER tabla (tanda 891): `window.__FAKE_FILAS__ =
// { conversations: [...], private_messages: [...] }`. Para las tablas que
// no tienen gancho propio (los mensajes privados no lo tenían) y que una
// prueba quiere sembrar sin tocar el doble.
const filasAMedida = typeof window !== 'undefined' ? window.__FAKE_FILAS__ : null
if (filasAMedida && typeof filasAMedida === 'object') {
  for (const [tabla, filas] of Object.entries(filasAMedida)) {
    if (!Array.isArray(filas)) continue
    T[tabla] = (T[tabla] || []).concat(filas.map((f) => ({ ...f })))
  }
}

function sembrar(gancho, tabla, porDefecto) {
  const filas = typeof window !== 'undefined' ? window[gancho] : null
  if (!Array.isArray(filas)) return
  filas.forEach((fila, i) => T[tabla].push(generadas(tabla, { ...porDefecto(i), ...fila })))
}

// LAS COLUMNAS GENERADAS SE GENERAN, no se siembran (tanda 447).
//
// `name_search` y `name_key` de `tcg_cards` son columnas GENERADAS en la
// base (supabase-migration-cartas-nombre-es.sql): Postgres las calcula de
// `name` y `name_es` y NO SE PUEDEN ESCRIBIR. Aquí no se generaban, así
// que cada fixture se las escribía A MANO — y una copia a mano de algo
// que la base calcula sola dice lo que quiera el que la escribe.
//
// Lo que costó descubrirlo: la prueba del escáner buscaba «Charizard» en
// un fixture SIN `name_search`, y el `like` comparaba contra la cadena
// vacía. CERO resultados, con la carta delante. Al revés también pica:
// una fila con `name: 'Carta 1'` y `name_search: 'charizard'` habría dado
// un verde que en producción no puede pasar.
//
// Y el valor es el de la base, con sus DOS nombres pegados —el inglés y
// el español— porque el buscador tiene que encontrar por los dos.
function generadas(tabla, fila) {
  if (tabla !== 'tcg_cards') return fila
  // Si alguien la sembró a mano, se la pisa: en la base no hay forma de
  // escribirla, y una prueba que dependa de haberla escrito no habla de
  // la web.
  return {
    ...fila,
    // Y `name_en` desde la 546: el buscador tiene que encontrar una carta
    // japonesa por el nombre que la pantalla enseña.
    name_search: normalizeSearch(`${fila.name || ''} ${fila.name_es || ''} ${fila.name_en || ''}`),
    name_key: normalizeSearch(fila.name || ''),
  }
}

sembrar('__FAKE_TORNEOS__', 'tournaments', (i) => ({
  id: `torneo-${i + 1}`,
  slug: `torneo-${i + 1}`,
  admin_id: 'admin-1',
  name: `Torneo ${i + 1}`,
  description: null,
  start_at: new Date(Date.now() + 86400e3).toISOString(),
  status: 'draft',
  format: 'swiss',
  matchday_dates: null,
  max_players: 16,
  swiss_rounds: 4,
  round_time_minutes: 30,
  checkin_minutes: 5,
  swiss_bo: 1,
  top_cut_bo: 3,
  top_cut_size: 4,
  show_opponent_decklists: false,
  current_round_id: null,
  pairing_seed: 'semilla-de-prueba',
  registration_notified_at: null,
  champion_id: null,
  podium: null,
  result_announced_at: null,
  cancel_notified_at: null,
  reminder_notified_at: null,
  delete_after_notice_at: null,
}))

// Los productos sellados (762).
sembrar('__FAKE_PRODUCTOS__', 'tcg_products', (i) => ({
  // `market` es `not null default 'WEST'` (808): un producto que no diga nada es occidental.
  market: 'WEST',
  id: 9000 + i, episode_id: null, lang: 'en', name: `Producto ${i}`, tipo: 'otro', image: null,
  cm_lowest: null, cm_lowest_eu: null, cm_lowest_es: null, cm_avg30: null, release_date: null, updated_at: new Date().toISOString(),
}))
sembrar('__FAKE_PRODUCTO_CONTENIDO__', 'tcg_product_contenido', (i) => ({
  product_id: 9000, contenido_tipo: 'product', contenido_id: 9001 + i, cantidad: 1, nombre: `Contenido ${i}`, image: null, cm_lowest: null, tp_market: null, updated_at: new Date().toISOString(),
}))
sembrar('__FAKE_MIS_PRODUCTOS__', 'user_products', (i) => ({
  id: `up-${i + 1}`, user_id: 'admin-1', product_id: 9000, idioma: 'en', cantidad: 1, pagado: null, created_at: new Date().toISOString(),
}))

// Los álbumes soñados (tanda 366).
sembrar('__FAKE_ALBUMES__', 'user_albums', (i) => ({
  id: `alb-${i + 1}`,
  user_id: 'admin-1',
  nombre: `Álbum ${i + 1}`,
  descripcion: null,
  cartas: [],
  is_public: false,
  updated_at: new Date().toISOString(),
}))

// Los precios guardados (tanda 585). Solo lo que se siembre: una fila que
// no está es «todavía no se ha mirado», como en la base.
sembrar('__FAKE_PRECIOS__', 'tcg_card_prices', (i) => ({
  card_id: `set1-${i + 1}`,
  cm_id_product: null,
  cm_low: null, cm_trend: null, cm_avg30: null, cm_avg7: null,
  cm_low_holo: null, cm_trend_holo: null, cm_avg30_holo: null,
  cm_updated: null, cm_url: null, origen: null,
  // Lo de TCGGO (589): el mínimo por idioma, TCGplayer en euros, las
  // gradeadas. Null es «no lo da», como en la base.
  cm_low_en: null, cm_low_de: null, cm_low_fr: null, cm_low_es: null, cm_low_it: null, cm_low_ja: null,
  cm_disponibles: null, tp_market_eur: null, tp_mid_eur: null, cm_gradeadas: null, ebay_gradeadas: null,
  tcggo_id: null, tcggo_updated: null,
  checked_at: new Date().toISOString(),
}))

// Mi colección (tanda 365) y los álbumes a mano (366).
sembrar('__FAKE_COLECCION__', 'user_collection', (i) => ({
  id: `col-${i + 1}`,
  user_id: 'admin-1',
  card_id: `set1-${i + 1}`,
  market: 'WEST',
  idioma: 'es',
  estado: 'NM',
  variante: 'normal',
  cantidad: 1,
  // Cuantas copias de esta linea da su dueno (tanda 376). A 0 por
  // defecto: nadie da nada sin decirlo.
  cambio: 0,
  gradeo: null,
  valor_manual: null,
  precio_compra: null,
  notas: null,
  created_at: new Date(Date.now() - i * 60000).toISOString(),
  updated_at: new Date().toISOString(),
}))

// Lo que cada uno busca (tanda 376). `idioma` a null es «me da igual»,
// que no es lo mismo que «en espanol»: son los dos casos que cruzan
// distinto en el tablon.
// El valor de una coleccion dia a dia (tanda 377). La semilla va vacia:
// con menos de dos dias la grafica dice «la primera foto se toma esta
// noche», que es un estado que hay que poder probar.
sembrar('__FAKE_VALOR__', 'user_collection_value', (i) => ({
  user_id: 'admin-1',
  dia: new Date(Date.now() - i * 86400000).toISOString().slice(0, 10),
  valor: 100,
  copias: 1,
  distintas: 1,
  sin_precio: 0,
}))

sembrar('__FAKE_AVISOS__', 'user_price_alerts', (i) => ({
  id: `aviso-${i + 1}`, user_id: 'admin-1', card_id: 'carta-0', market: 'WEST', idioma: 'es', tipo: 'baja', umbral: 10, activo: true, disparado_at: null, precio_disparo: null, created_at: '2026-10-06T00:00:00Z',
}))
sembrar('__FAKE_AVISOS_LANZAMIENTO__', 'user_release_alerts', (i) => ({
  id: `al-${i + 1}`, user_id: 'admin-1', clave: `set-${i}`, market: 'WEST', nombre: `Set ${i}`, semana: true, dia: true, preventa: false, enviados: [], created_at: '2026-10-06T00:00:00Z',
}))
sembrar('__FAKE_SEGUIDOS__', 'user_follows', (i) => ({ follower_id: 'admin-1', following_id: `user-${i + 1}`, created_at: '2026-10-01T00:00:00Z' }))
sembrar('__FAKE_LISTAS__', 'user_want_lists', (i) => ({ id: `lista-${i + 1}`, user_id: 'admin-1', nombre: `Lista ${i + 1}`, color: '#6d4aa8', created_at: `2026-10-2${i}T00:00:00Z` }))
sembrar('__FAKE_LISTA_ITEMS__', 'user_want_list_items', () => ({ user_id: 'admin-1', market: 'WEST' }))
sembrar('__FAKE_DESEOS__', 'user_wants', (i) => ({
  id: `des-${i + 1}`,
  user_id: 'admin-1',
  card_id: `set1-${i + 1}`,
  idioma: null,
  prioridad: 1,
  notas: null,
  created_at: new Date(Date.now() - i * 60000).toISOString(),
}))

// El código de entrada de un torneo (tanda 367). Vive en su propia tabla
// porque la fila del torneo la lee todo el mundo.
sembrar('__FAKE_CODIGOS__', 'tournament_join_codes', (i) => ({
  tournament_id: `torneo-${i + 1}`,
  code: 'PACHA',
}))

sembrar('__FAKE_INSCRIPCIONES__', 'tournament_registrations', (i) => ({
  id: `insc-${i + 1}`,
  tournament_id: 'torneo-1',
  user_id: 'user-1',
  status: 'active',
  tcg_live_username: `TCG_${i + 1}`,
  registered_at: new Date(Date.now() - (10 - i) * 60000).toISOString(),
  dropped_at: null,
  dropped_after_round_id: null,
  participation_confirmed_at: null,
}))

sembrar('__FAKE_PLAY__', 'user_play_pokemon', () => ({
  user_id: 'user-1',
  player_id: null,
  player_name: null,
  birth_date: null,
  updated_at: '2026-10-14T00:00:00Z',
}))

sembrar('__FAKE_JORNADAS_CERRADAS__', 'tournament_matchday_closures', () => ({
  tournament_id: 'torneo-1',
  matchday: 1,
  closed_at: '2026-10-08T00:00:00Z',
}))
sembrar('__FAKE_LISTAS_JORNADA__', 'tournament_matchday_decklists', () => ({
  tournament_id: 'torneo-1',
  user_id: 'user-1',
  matchday: 1,
  raw_text: 'Pokémon: 4\n4 Pikachu SVI 63\n',
  parsed_cards: { pokemon: [{ quantity: 4, name: 'Pikachu', set: 'SVI', number: '63' }], trainer: [], energy: [], total: 4 },
  submitted_at: '2026-10-08T00:00:00Z',
}))

sembrar('__FAKE_DECKLISTS__', 'tournament_decklists', (i) => ({
  id: `deck-${i + 1}`,
  tournament_id: 'torneo-1',
  user_id: 'user-1',
  content: '',
  submitted_at: new Date().toISOString(),
  locked_at: null,
}))

sembrar('__FAKE_RONDAS__', 'rounds', (i) => ({
  id: `ronda-${i + 1}`,
  tournament_id: 'torneo-1',
  round_number: i + 1,
  phase: 'swiss',
  status: 'pending',
  started_at: new Date().toISOString(),
  ends_at: null,
  players_notified_at: null,
  checkin_warned_at: null,
}))

sembrar('__FAKE_MESAS__', 'tournament_matches', (i) => ({
  id: `mesa-${i + 1}`,
  round_id: 'ronda-1',
  table_number: i + 1,
  bracket_position: null,
  player_a_id: null,
  player_b_id: null,
  status: 'active',
  check_in_a_at: null,
  check_in_b_at: null,
  await_notified_at: null,
  resolved_notified_at: null,
}))

// Los partes de resultado. `game_number` es de la tanda 291: 0 es el
// match entero (BO1) y 1-3 cada partida de un BO3 — igual que en la base.
// Lo que la gente reporta del contenido (1762): guías, álbumes…
sembrar('__FAKE_REPORTES_DE_CONTENIDO__', 'content_reports', (i) => ({ id: `rc-${i + 1}`, status: 'pending', created_at: new Date().toISOString() }))
sembrar('__FAKE_REPORTES__', 'match_reports', (i) => ({
  id: `rep-${i + 1}`,
  match_id: 'mesa-1',
  reporter_id: 'user-1',
  result: 'win',
  game_number: 0,
  score: null,
  reported_at: new Date().toISOString(),
}))

sembrar('__FAKE_RESULTADOS__', 'match_results', (i) => ({
  id: `res-${i + 1}`,
  match_id: `mesa-${i + 1}`,
  result: 'a_wins',
  winner_id: null,
  score_a: 1,
  score_b: 0,
  resolved_by: null,
  created_at: new Date().toISOString(),
}))

// ── El foro ──
sembrar('__FAKE_SECCIONES__', 'forum_sections', (i) => ({
  id: `seccion-${i + 1}`,
  name: `Sección ${i + 1}`,
  position: i,
}))

sembrar('__FAKE_FOROS__', 'forum_boards', (i) => ({
  id: `foro-${i + 1}`,
  section_id: 'seccion-1',
  parent_id: null,
  slug: `foro-${i + 1}`,
  name: `Foro ${i + 1}`,
  description: null,
  position: i,
  is_hidden: false,
  min_role: null,
}))

sembrar('__FAKE_TEMAS__', 'forum_threads', (i) => ({
  id: `tema-${i + 1}`,
  board_id: 'foro-1',
  author_id: 'user-1',
  title: `Tema ${i + 1}`,
  prefix: null,
  is_pinned: false,
  is_locked: false,
  view_count: 0,
  post_count: 1,
  last_post_at: new Date(Date.now() - (20 - i) * 60000).toISOString(),
  created_at: new Date(Date.now() - (20 - i) * 60000).toISOString(),
}))

sembrar('__FAKE_MENSAJES__', 'forum_posts', (i) => ({
  id: `msg-${i + 1}`,
  thread_id: 'tema-1',
  author_id: 'user-1',
  body_html: `<p>Mensaje ${i + 1}</p>`,
  reply_to_id: null,
  is_solution: false,
  edited_at: null,
  created_at: new Date(Date.now() - (20 - i) * 60000).toISOString(),
}))

sembrar('__FAKE_REACCIONES__', 'forum_post_reactions', (i) => ({
  id: `reac-${i + 1}`,
  post_id: 'msg-1',
  user_id: 'user-2',
  kind: 'like',
}))

// La encuesta de un tema, sus opciones y los votos (tanda 314).
//
// Se siembran por separado a propósito: hay pruebas que necesitan una
// encuesta SIN votos (para ver que no se enseñan los resultados antes de
// votar) y otras con votos de otra gente.
sembrar('__FAKE_ENCUESTA__', 'forum_polls', (i) => ({
  thread_id: 'tema-1',
  question: `¿Pregunta ${i + 1}?`,
  multiple: false,
  closes_at: null,
}))

sembrar('__FAKE_OPCIONES__', 'forum_poll_options', (i) => ({
  id: `op-${i + 1}`,
  thread_id: 'tema-1',
  label: `Opción ${i + 1}`,
  order_pos: i,
}))

sembrar('__FAKE_VOTOS__', 'forum_poll_votes', (i) => ({
  id: `voto-${i + 1}`,
  option_id: 'op-1',
  thread_id: 'tema-1',
  user_id: `user-${i + 2}`,
}))

sembrar('__FAKE_LECTURAS__', 'forum_thread_reads', (i) => ({
  id: `lect-${i + 1}`,
  thread_id: 'tema-1',
  user_id: 'admin-1',
  read_at: new Date().toISOString(),
}))

// El catálogo curado de arquetipos (tanda 230). Sin sembrar nada, la
// tabla sale vacía y los mazos se deducen solos — que es exactamente lo
// que pasa en producción hasta que un admin la llene.
// El catálogo de cartas y sus sets (tanda 232): hacen falta para probar
// que un código de TCG Live resuelve a una carta con imagen.
sembrar('__FAKE_CARPETAS__', 'collection_folders', (i) => ({
  id: `carpeta-${i}`, user_id: 'admin-1', parent_id: null, nombre: `Carpeta ${i}`,
  icono: 'folder', dex_id: null, emoji: null, color: null, orden: i,
  created_at: new Date(2026, 0, 1 + i).toISOString(),
}))
sembrar('__FAKE_CARPETA_CARTAS__', 'collection_folder_cards', (i) => ({
  id: `cc-${i}`, user_id: 'admin-1', folder_id: 'carpeta-0', line_id: `linea-${i}`,
}))

sembrar('__FAKE_SETS__', 'tcg_sets', (i) => ({
  id: `set-${i}`, name: `Set ${i}`, market: 'WEST', logo_tcggo: null,
}))
sembrar('__FAKE_SET_VALOR__', 'tcg_set_valor', (i) => ({
  set_id: 'set-0', market: 'WEST', dia: '2026-10-05', valor_cm: null, valor_tp: null, origen: 'tcggo',
}))
sembrar('__FAKE_HISTORIAL__', 'tcg_card_history', (i) => ({
  card_id: 'carta-0', dia: '2026-10-05', cm_low: null, cm_low_es: null, cm_low_en: null, cm_low_de: null, cm_low_fr: null, cm_low_it: null, cm_low_ja: null, tp_market_eur: null, origen: 'tcggo',
}))
// Los temas que sigue alguien (746, «Siguiendo» en las conversaciones).
sembrar('__FAKE_SUSCRIPCIONES__', 'forum_subscriptions', (i) => ({
  id: `sus-${i + 1}`, thread_id: 'tema-1', user_id: 'admin-1', created_at: new Date().toISOString(),
}))
// Los avisos de la campana (736).
sembrar('__FAKE_NOTIFICACIONES__', 'user_notifications', (i) => ({
  id: `aviso-${i}`, recipient_id: 'user-1', type: 'forum_reply', title: 'Aviso', body: null, link: null, read_at: null, created_at: new Date().toISOString(),
}))
sembrar('__FAKE_VITRINA__', 'user_showcase', (i) => ({
  user_id: 'user-1', posicion: i + 1, card_id: `carta-${i}`, market: 'WEST', created_at: new Date().toISOString(),
}))
sembrar('__FAKE_IDIOMAS_MANO__', 'tcg_set_idiomas_mano', () => ({ market: 'WEST' }))
sembrar('__FAKE_VERSION_IDIOMA__', 'tcg_version_idioma', () => ({ market: 'WEST', card_id: '', hay: false }))
sembrar('__FAKE_VERSIONES__', 'tcg_card_versions', (i) => ({
  tcggo_id: 90000 + i, market: 'WEST', card_id: `set1-${i + 1}`, set_id: 'set1', numero: String(i + 1), nombre: null, etiqueta: null,
  cm_id_product: null, link_cm: null, cm_low: null, cm_low_es: null, actualizado_at: new Date().toISOString(),
}))
sembrar('__FAKE_ERAS__', 'tcg_eras', (i) => ({
  market: 'WEST', id: `era-${i}`, nombre: `Era ${i}`, orden: 0,
}))
sembrar('__FAKE_CAMEOS__', 'tcg_cameos', () => ({ market: 'WEST', leve: false }))
sembrar('__FAKE_CARTAS__', 'tcg_cards', (i) => ({
  id: `carta-${i}`, set_id: 'set-0', market: 'WEST', local_id: String(i), name: `Carta ${i}`, image_path: `x/y/${i}`,
  // Los dos ids de producto (587 y 589): null hasta que los decida TCGGO.
  cm_id_product_propio: null, tp_id_product_propio: null,
  // Lo de TCGGO en el catálogo (640).
  tcggo_id: null, image_tcggo: null, origen: null,
}))
// Lo que se juega en los torneos (tanda 325). La clave es el nombre
// normalizado, igual que en la tabla de verdad.
sembrar('__FAKE_JUEGO__', 'tcg_card_play', (i) => ({
  name_key: `carta ${i}`, name: `Carta ${i}`, decks: 0, total_copies: 0, tournaments: 0, archetypes: [],
}))

sembrar('__FAKE_AJUSTES__', 'site_settings', (i) => ({ key: `clave-${i}`, value: {} }))

// Los mazos guardados del constructor (tanda 359): los lista «Usar un
// mazo del constructor» en la decklist de un torneo, y /mazos.
sembrar('__FAKE_MAZOS__', 'user_decks', (i) => ({
  id: `mazo-${i + 1}`,
  user_id: 'user-1',
  name: `Mazo ${i + 1}`,
  format: 'standard',
  cards: [],
  cover_card: null,
  is_public: false,
  created_at: new Date(Date.now() - (i + 1) * 86400e3).toISOString(),
  updated_at: new Date(Date.now() - (i + 1) * 3600e3).toISOString(),
}))

sembrar('__FAKE_REPETICIONES__', 'replays', (i) => ({
  id: `rep${String(i + 1).padStart(7, '0')}`,
  user_id: 'user-1',
  titulo: `Repetición ${i + 1}`,
  registro: '',
  jugador_a: 'Rojo',
  jugador_b: 'Azul',
  ganador: null,
  turnos: 10,
  compartida: false,
  // Lo que se añadió en las tandas 494 y 495, con el valor por defecto de
  // la base (tanda 437: al copiar una columna, su defecto también).
  mazo_a: null,
  mazo_b: null,
  notas: [],
  // La galería (tanda 520), con sus valores por defecto de la base.
  publica: false,
  arquetipos: null,
  publicada_at: null,
  created_at: new Date(Date.now() - (i + 1) * 86400e3).toISOString(),
  updated_at: new Date(Date.now() - (i + 1) * 3600e3).toISOString(),
}))

sembrar('__FAKE_PARTIDAS__', 'match_log', (i) => ({
  id: `mlog-${i + 1}`,
  user_id: 'user-1',
  mi_mazo: 'd:mazo',
  rival_mazo: 'd:rival',
  mi_mazo_nombre: 'Mazo',
  rival_mazo_nombre: 'Rival',
  resultado: 'win',
  jugada_el: new Date().toISOString().slice(0, 10),
  // La de la tanda 627, con su valor por defecto de la base (tanda 437).
  user_deck_id: null,
  // Y las de los juegos (tanda 632): nulas, como una fila de antes.
  formato: null,
  juegos: null,
  salida: null,
}))

// Las guías de uno y las correcciones que le sugieren (tanda 253).
sembrar('__FAKE_GUIAS__', 'guides', (i) => ({
  id: `guia-${i + 1}`,
  slug: `guia-${i + 1}`,
  title: `Guía ${i + 1}`,
  // En la base la columna tiene valor por defecto: NINGUNA fila real la
  // tiene vacía. Sembrarla aquí es lo que hace que el doble se parezca a
  // la base y no a un caso que no existe.
  kind: 'guide',
  author_id: 'admin-1',
  review_status: 'published',
  published_at: '2026-08-01T10:00:00Z',
  created_at: '2026-08-01T10:00:00Z',
  submitted_at: '2026-08-01T10:00:00Z',
  category_id: null,
  blocks: [],
}))

// El muro de un perfil (tanda 308). Hacía falta para poder probar la
// pestaña que se abre: sin esta tabla el muro estaba SIEMPRE vacío en el
// doble, así que «se queda en el muro cuando tiene algo» no se podía
// comprobar — y ese es justo el caso en que la página NO debe moverte.
// Los comentarios de una guía o noticia (876): van debajo del artículo y
// desde la 876 cuentan como conversación en el foro y en el perfil.
sembrar('__FAKE_COMENTARIOS_GUIA__', 'guide_comments', (i) => ({
  id: `gc-${i + 1}`, guide_id: 'noticia-1', author_id: 'user-1', body: `Comentario ${i + 1}`, reply_to_id: null, created_at: new Date(Date.now() - i * 60000).toISOString(),
}))
sembrar('__FAKE_MURO__', 'profile_comments', (i) => ({
  id: `muro-${i + 1}`,
  profile_id: 'user-1',
  author_id: 'user-2',
  body: `Comentario ${i + 1}`,
  created_at: new Date(Date.now() - (i + 1) * 60000).toISOString(),
}))

sembrar('__FAKE_CATEGORIAS__', 'categories', (i) => ({
  id: `cat-${i + 1}`,
  slug: `categoria-${i + 1}`,
  name: `Categoría ${i + 1}`,
  description: '',
  order_pos: i,
}))

// Las noticias (tanda 269). Van a la MISMA tabla que las guías, que es
// justo lo que hay que poder probar: que los listados de guías no se
// llenan de noticias y que /noticias no se llena de guías.
sembrar('__FAKE_NOTICIAS__', 'guides', (i) => ({
  id: `noticia-${i + 1}`,
  slug: `noticia-${i + 1}`,
  title: `Noticia ${i + 1}`,
  description: `Lo que ha pasado hoy, número ${i + 1}.`,
  kind: 'news',
  author_id: 'admin-1',
  review_status: 'published',
  published_at: new Date(Date.now() - (i + 1) * 3600e3).toISOString(),
  created_at: new Date(Date.now() - (i + 1) * 3600e3).toISOString(),
  category_id: null,
  blocks: [],
}))

// El reto diario ya jugado y el progreso de los cursos (tanda 299). Sin
// estas dos tablas la portada no puede enseñar el reto HECHO ni /aprender
// la franja de «sigue donde lo dejaste»: las consultas volvían vacías y
// las dos pantallas se probaban siempre en su estado de recién llegado.
sembrar('__FAKE_RETOS__', 'daily_challenge_results', (i) => ({
  id: `reto-${i + 1}`,
  user_id: 'user-1',
  day: new Date().toISOString().slice(0, 10),
  correct: 3,
  total: 5,
  score: 30,
}))

sembrar('__FAKE_PROGRESO__', 'user_progress', (i) => ({
  id: `prog-${i + 1}`,
  user_id: 'user-1',
  guide_id: `guia-${i + 1}`,
  status: 'in_progress',
  current_block: 1,
  read_at: null,
  started_at: new Date(Date.now() - (i + 1) * 3600e3).toISOString(),
}))

// La foto de XP con la que empezó el mes: el podio de /usuarios y el
// «top del mes» de la portada salen de restar esto al total de hoy.
sembrar('__FAKE_XP_MES__', 'xp_mes', (i) => ({
  user_id: `u${i}`,
  mes: `${new Date().getUTCFullYear()}-${String(new Date().getUTCMonth() + 1).padStart(2, '0')}-01`,
  xp_inicio: 0,
}))

sembrar('__FAKE_SUGERENCIAS__', 'guide_suggestions', (i) => ({
  id: `sug-${i + 1}`,
  guide_id: 'guia-1',
  author_id: 'user-1',
  quote: 'Un trozo de la guía',
  body: 'Esto ya no es así desde el último set.',
  status: 'pending',
  created_at: '2026-09-01T10:00:00Z',
}))

// Los torneos APUNTADOS A MANO de /mis-partidas (tanda 236), con su
// cierre (tanda 251): cerrado_el null = abierto, que es como nacen.
sembrar('__FAKE_LOG_TORNEOS__', 'match_log_torneos', (i) => ({
  id: `logt-${i + 1}`,
  user_id: 'admin-1',
  nombre: `Torneo apuntado ${i + 1}`,
  donde: 'Torneo local',
  mi_mazo: 'd:mazo',
  mi_mazo_nombre: 'Mazo',
  jugado_el: '2026-08-30',
  cerrado_el: null,
  notas: null,
  // Las de la 1070, con su valor por defecto de la base (tanda 437).
  user_deck_id: null,
  puesto: null,
  jugadores: null,
}))

// Tu mazo predeterminado (tanda 1070).
sembrar('__FAKE_AJUSTES_PARTIDAS__', 'match_log_ajustes', () => ({
  user_id: 'user-1',
  user_deck_id: null,
  mi_mazo: null,
  mi_mazo_nombre: null,
  updated_at: '2026-10-27T00:00:00Z',
}))

sembrar('__FAKE_ARQUETIPOS__', 'tcg_archetypes', (i) => ({
  id: `arq-${i}`,
  nombre: `Arquetipo ${i}`,
  iconos: [],
  requiere: [],
  activo: true,
}))

sembrar('__FAKE_REPETICIONES_MESA__', 'tournament_match_replays', (i) => ({
  match_id: 'mesa-1',
  user_id: 'user-1',
  replay_id: `rep${String(i + 1).padStart(7, '0')}`,
  created_at: new Date(Date.now() - (10 - i) * 60e3).toISOString(),
  // Las DE MESA que añade un juez (tanda 555) llevan `publica`.
  publica: false,
}))

sembrar('__FAKE_ENTREGAS__', 'tournament_prize_deliveries', (i) => ({
  tournament_id: 'torneo-1',
  user_id: `user-${i + 1}`,
  delivered_at: new Date(Date.now() - 3600e3).toISOString(),
  delivered_by: 'admin-1',
}))

sembrar('__FAKE_PUZLES__', 'replay_puzzles', (i) => ({
  id: `pz${String(i + 1).padStart(8, '0')}`,
  replay_id: 'rep0000001',
  user_id: 'user-1',
  foto: 10,
  pregunta: '¿Qué jugarías aquí?',
  opciones: ['A', 'B'],
  correcta: 0,
  explicacion: 'Porque sí.',
  created_at: new Date(Date.now() - (i + 1) * 60e3).toISOString(),
}))

sembrar('__FAKE_ENLACES_CORTOS__', 'enlaces_cortos', (i) => ({
  id: `corto${String(i + 1).padStart(3, '0')}`,
  tipo: 'repeticion',
  carga: 'p=AAAA',
  creado_at: new Date().toISOString(),
}))

sembrar('__FAKE_META_CARTAS__', 'meta_cartas_dia', (i) => ({
  dia: new Date(Date.now() - i * 864e5).toISOString().slice(0, 10),
  arquetipo: 'arq-1',
  seccion: 'pokemon',
  clave: `carta-${i + 1}`,
  nombre: `Carta ${i + 1}`,
  set_codigo: 'SET',
  numero: String(i + 1),
  mazos: 1,
  copias: 1,
}))

sembrar('__FAKE_META_ARQUETIPOS__', 'meta_arquetipos', (i) => ({
  id: `arq-${i + 1}`,
  nombre: `Mazo ${i + 1}`,
  iconos: [],
  visto_at: new Date().toISOString(),
}))

// El tablón del torneo (878): avisos del organizador y sucesos de la web.
sembrar('__FAKE_TABLON__', 'tournament_updates', (i) => ({
  id: `aviso-${i + 1}`, tournament_id: 'torneo-1', author_id: 'admin-1', kind: 'aviso', body: `Aviso ${i + 1}`, created_at: new Date(Date.now() - i * 60000).toISOString(),
}))
sembrar('__FAKE_JUECES__', 'judge_applications', (i) => ({
  id: `juez-${i + 1}`,
  tournament_id: 'torneo-1',
  user_id: 'user-2',
  status: 'pending',
}))

// Las solicitudes de /colabora (tanda 361).
sembrar('__FAKE_COLABORA__', 'collab_applications', (i) => ({
  id: `colab-${i + 1}`,
  user_id: 'user-2',
  roles: ['noticias'],
  horas: 'media',
  experiencia: null,
  por_que: null,
  muestra: 'Unas líneas de ejemplo.',
  status: 'nueva',
  nota_admin: null,
  created_at: '2026-09-28T10:00:00Z',
  updated_at: '2026-09-28T10:00:00Z',
}))

sembrar('__FAKE_ADVIENTO__', 'adviento_casillas', () => ({ user_id: quienSoy, anio: 2026, abierta_at: '2026-12-01T10:00:00Z' }))
sembrar('__FAKE_LOGROS__', 'achievement_definitions', (i) => ({
  id: `logro-${i + 1}`,
  title: `Logro ${i + 1}`,
  description: '',
  emoji: 'trophy',
  rarity: 'bronze',
  xp_reward: 10,
  is_active: true,
  condition: { type: 'manual' },
}))

sembrar('__FAKE_LLAMADAS__', 'judge_calls', (i) => ({
  id: `llamada-${i + 1}`,
  tournament_id: 'torneo-1',
  match_id: null,
  created_by: 'user-1',
  assigned_judge_id: null,
  status: 'open',
  created_at: new Date().toISOString(),
}))

// Las RPC que la base todavía no conoce (una base sin la migración de
// apertura puesta).
const SIN_RPC = (typeof window !== 'undefined' && window.__SIN_RPC__) || []

// Las tablas cuya política de borrado dice que no (ver `aplicar`).
const SIN_BORRAR = (typeof window !== 'undefined' && window.__RLS_SIN_BORRAR__) || []

// Y las tablas cuya política de ACTUALIZACIÓN dice que no. Es el mismo
// silencio del borrado y pasa igual de a menudo: un UPDATE que la
// política rechaza no da error, simplemente no toca ninguna fila. Hacía
// falta para poder exigir que una pantalla que mueve o etiqueta temas se
// entere de que no ha movido nada (tanda 256).
const SIN_TOCAR = (typeof window !== 'undefined' && window.__RLS_SIN_TOCAR__) || []

// Las llamadas a RPC, para que una prueba pueda comprobarlas.
const RPCS = []
const AUTH = []
const SUBIDAS = []
const BORRADAS = []

// ── El registro de escrituras ──
// En sessionStorage y no en una variable porque las páginas navegan
// (borrar un torneo te manda a la lista) y con una variable se perdería
// justo lo que se quiere comprobar.
function anotarEscritura(tabla, filas, tipo = 'insert') {
  try {
    const previas = JSON.parse(sessionStorage.getItem('__escrituras__') || '[]')
    previas.push({ tabla, filas, tipo })
    sessionStorage.setItem('__escrituras__', JSON.stringify(previas))
  } catch {}
}

// ── forum_boards_resumen: una VISTA, no una tabla ──
// El índice del foro no lee `forum_boards` sino esta vista, que le
// añade a cada foro sus cuentas y su último mensaje. En la base es SQL
// recursivo (un foro cuenta también lo de sus subforos); aquí se
// recalcula a mano cada vez que se pide, que para el tamaño de una
// prueba sobra y evita tener que mantener las cuentas al día.
function resumenDeForos() {
  const hijosDe = (id) => {
    const directos = T.forum_boards.filter((b) => b.parent_id === id)
    return [id, ...directos.flatMap((h) => hijosDe(h.id))]
  }
  return T.forum_boards.map((b) => {
    const rama = new Set(hijosDe(b.id))
    const temas = T.forum_threads.filter((t) => rama.has(t.board_id))
    const mensajes = T.forum_posts.filter((m) => temas.some((t) => t.id === m.thread_id))
    // El último mensaje de la rama: lo que el índice enseña en «Último».
    const ultimo = [...mensajes].sort((x, y) => String(y.created_at).localeCompare(String(x.created_at)))[0]
    const suTema = ultimo ? temas.find((t) => t.id === ultimo.thread_id) : null
    return {
      ...b,
      thread_count: temas.length,
      post_count: mensajes.length,
      last_thread_id: suTema?.id || null,
      last_thread_title: suTema?.title || null,
      last_post_at: ultimo?.created_at || null,
      last_post_author_id: ultimo?.author_id || null,
    }
  })
}

// ── El encadenado ──
// Un objeto «then-able»: se puede esperar en cualquier punto de la
// cadena, igual que el cliente de verdad.
function consulta(tabla, estado = {}) {
  const st = {
    filtros: [],
    ordenes: [],
    limite: null,
    unico: null,
    op: null,
    cuerpo: null,
    // Cuando se ha filtrado por una columna que «todavía no existe».
    columnaQueFalta: null,
    ...estado,
  }

  // ── Los `select` embebidos de PostgREST (tanda 308) ──
  //
  // `.select('*, categories(name, slug)')` trae la fila relacionada
  // DENTRO de cada resultado: `fila.categories.name`. El doble no lo
  // hacía, así que devolvía las filas sin la relación y la página se
  // comportaba como si esa guía no tuviera categoría — sin dar error.
  // Lo notó la prueba de la ficha: la miga de pan salía apuntando a
  // `?slug=` vacío y parecía un fallo de la web.
  //
  // No se adivina la relación por el nombre: `categories` se enlaza por
  // `category_id`, y de «categories» a «category» no se llega con una
  // regla. Van declaradas, que además documenta cuáles usa el sitio.
  //
  // Y hay una que se resuelve por DOS columnas (tanda 437): la clave ajena
  // de `tcg_cards` a `tcg_sets` es (set_id, market) -> (id, market),
  // porque el japones comparte identificadores de set con el ingles y un
  // join por la id a secas traeria el set del otro catalogo. Resolverlo
  // aqui por la id sola dejaba una carta japonesa ensenando el nombre
  // INGLES de su coleccion, y en verde: el doble escondia justo la clase
  // de fallo que la base de verdad impide por construccion.
  const EMBEBIDOS = {
    categories: 'category_id',
    guides: 'guide_id',
    tcg_sets: 'set_id',
    forum_posts: 'post_id',
  }
  // Columnas que, ademas de la clave ajena, tienen que coincidir, con el
  // valor POR DEFECTO que tienen en la base. El defecto no es un detalle:
  // en `tcg_cards` y `tcg_sets` la columna es `not null default 'WEST'`,
  // asi que una fila de un fixture que no diga nada ES occidental. Sin
  // esto, comparar null contra 'WEST' dejaria sin set a todas las cartas
  // sembradas sin mercado, que son casi todas las de las pruebas viejas.
  const EMBEBIDOS_TAMBIEN_POR = { tcg_sets: [['market', 'WEST']] }

  const embebidosDe = (cols) => {
    const fuera = []
    // `alias:tabla!inner(campos)` — el alias y el `!inner` son opcionales.
    for (const m of String(cols || '').matchAll(/(?:(\w+):)?(\w+)(?:!\w+)?\(([^)]*)\)/g)) {
      const [, alias, nombre, campos] = m
      if (!EMBEBIDOS[nombre]) continue
      fuera.push({
        clave: alias || nombre,
        tabla: nombre,
        fk: EMBEBIDOS[nombre],
        campos: campos.split(',').map((c) => c.trim()).filter(Boolean),
      })
    }
    return fuera
  }

  const conEmbebidos = (filas) => {
    // Un cameo trae SU carta, y ella su set (1760): dos saltos, que lo de abajo no sabe dar.
    if (tabla === 'tcg_cameos' && /tcg_cards!inner/.test(st.columnas)) {
      return filas.map((f) => { const c = T.tcg_cards.find((x) => x.id === f.card_id && (x.market || 'WEST') === f.market); return c && { leve: f.leve, tcg_cards: { ...c, tcg_sets: T.tcg_sets.find((x) => x.id === c.set_id && (x.market || 'WEST') === f.market) || null } } }).filter(Boolean)
    }
    const embebidos = embebidosDe(st.columnas)
    if (!embebidos.length) return filas
    return filas.map((fila) => {
      const copia = { ...fila }
      for (const e of embebidos) {
        const tambien = EMBEBIDOS_TAMBIEN_POR[e.tabla] || []
        const relacionada = (T[e.tabla] || []).find(
          (r) => r.id === fila[e.fk] && tambien.every(([c, pordefecto]) => (r[c] ?? pordefecto) === (fila[c] ?? pordefecto)))
        // Sin relación, `null` — que es lo que devuelve PostgREST, y lo
        // que las páginas ya saben manejar con `?.`.
        // `tabla(*)` trae la fila relacionada entera (1283), como PostgREST.
        copia[e.clave] = relacionada
          ? e.campos.includes('*') ? { ...relacionada } : Object.fromEntries(e.campos.map((c) => [c, relacionada[c]]))
          : null
      }
      return copia
    })
  }

  // Las columnas que se pidieron, y SOLO esas (tanda 413), en las tablas
  // que diga `window.__PROYECTAR__`. Por defecto el doble devuelve la fila
  // entera pida lo que pida, y así un código que necesita una columna que
  // NO pide —los ataques de una carta— funciona aquí y en producción no.
  // Es optativo para no cambiarle el suelo a las pruebas de antes.
  const proyectar = (filas) => {
    const tablas = typeof window !== 'undefined' ? window.__PROYECTAR__ : null
    if (!Array.isArray(tablas) || !tablas.includes(tabla) || !st.columnas || st.columnas === '*') return filas
    const planas = String(st.columnas)
      .replace(/(?:\w+:)?\w+(?:!\w+)?\([^)]*\)/g, '')
      .split(',')
      .map((c) => c.trim().split(':').pop())
      .filter(Boolean)
    if (planas.includes('*')) return filas
    const claves = [...planas, ...embebidosDe(st.columnas).map((e) => e.clave)]
    return filas.map((f) => Object.fromEntries(claves.filter((c) => c in f).map((c) => [c, f[c]])))
  }

  const aplicar = () => {
    let filas = tabla === 'forum_boards_resumen' ? resumenDeForos() : (T[tabla] || []).slice()
    // Una política de borrado que dice que NO no da error: le añade a la
    // sentencia un filtro que no casa con nada, y el DELETE se va sin
    // haber tocado ninguna fila. Se simula igual, con un filtro, porque
    // es literalmente lo que hace Postgres — y así una prueba puede
    // comprobar que la página se entera de que no ha borrado nada.
    if (st.op === 'delete' && SIN_BORRAR.includes(tabla)) filas = []
    if (st.op === 'update' && SIN_TOCAR.includes(tabla)) filas = []
    // Las políticas de `replays`: ver, cambiar y borrar, solo lo tuyo. Sin
    // esto, una pantalla que pidiera las repeticiones SIN filtrar por su
    // dueño vería aquí las de todo el mundo, y en la base ninguna ajena.
    if (tabla === 'replays') filas = filas.filter((f) => f.user_id === (sesion?.user?.id ?? '¬'))
    // Los puzles (tanda 521): el tuyo, o el de una repetición compartida —
    // y nunca con la buena ni la explicación, que en la base no tienen
    // permiso de lectura (salen al contestar).
    if (tabla === 'replay_puzzles') {
      filas = filas.filter((f) => f.user_id === (sesion?.user?.id ?? '¬') || T.replays.some((r) => r.id === f.replay_id && r.compartida))
      // Solo al LEER (un borrado tiene que encontrar la fila de verdad).
      if (!st.op) filas = filas.map(({ correcta, explicacion, ...resto }) => resto)
    }
    // La de `tournament_match_replays` (tanda 496): las de una mesa las
    // ven sus dos jugadores, quien lleva el torneo y un juez APROBADO.
    if (tabla === 'tournament_match_replays') {
      const yo = sesion?.user?.id ?? '¬'
      const perfil = T.user_profiles.find((x) => x.id === yo) || {}
      filas = filas.filter((f) => {
        const m = T.tournament_matches.find((x) => x.id === f.match_id)
        if (!m) return false
        // Las de mesa (tanda 555): cualquiera que vea la mesa.
        if (f.publica) return true
        if (m.player_a_id === yo || m.player_b_id === yo) return true
        const t = T.rounds.find((r) => r.id === m.round_id)?.tournament_id
        if (perfil.is_admin || perfil.is_tournament_admin || T.tournaments.find((x) => x.id === t)?.admin_id === yo) return true
        return T.judge_applications.some((j) => j.tournament_id === t && j.user_id === yo && j.status === 'approved')
      })
    }
    for (const f of st.filtros) filas = filas.filter(f)
    if (st.ordenes?.length) {
      filas.sort((a, b) => {
        for (const { col, asc } of st.ordenes) {
          const x = a[col] ?? ''
          const y = b[col] ?? ''
          // Los booleanos se comparan como en SQL: false < true.
          const cmp = x === y ? 0 : x < y ? -1 : 1
          if (cmp) return cmp * (asc ? 1 : -1)
        }
        return 0
      })
    }
    if (st.limite != null) filas = filas.slice(0, st.limite)
    if (st.rango) filas = filas.slice(st.rango[0], st.rango[1] + 1)
    // Supabase corta TODA respuesta a 1.000 filas sin avisar (808). Una
    // prueba que lo necesite lo enciende con `__MAX_FILAS__` (1113): por
    // defecto no, que pruebas viejas siembran más y no van de eso.
    const tope = typeof window !== 'undefined' ? window.__MAX_FILAS__ : null
    if (tope) filas = filas.slice(0, tope)
    return filas
  }

  // El contador va ANTES del recorte: `count: 'exact'` cuenta lo que hay,
  // no lo que cabe en la página. Si contara después, el paginador del
  // foro diría siempre que solo hay una página.
  const contar = () => {
    let filas = tabla === 'forum_boards_resumen' ? resumenDeForos() : (T[tabla] || []).slice()
    for (const f of st.filtros) filas = filas.filter(f)
    return filas.length
  }

  const resolver = () => {
    // ── Una escritura que la POLÍTICA rechaza (tanda 426) ──
    //
    // En PostgREST no da error: no toca nada y vuelve con el cuerpo
    // VACÍO. Es de los fallos que más veces ha mordido en este repo
    // (CLAUDE.md lo cuenta tres veces), y el doble no sabía fingirlo: con
    // él, un código que no mira lo que vuelve pasaba por bueno aquí y
    // mentía en producción. Las tablas que lo hagan van en
    // `window.__SIN_PERMISO__`.
    const sinPermiso = (typeof window !== 'undefined' && window.__SIN_PERMISO__) || []
    if (['insert', 'upsert', 'update', 'delete'].includes(st.op) && sinPermiso.includes(tabla)) {
      return { data: st.unico ? null : [], error: null }
    }
    // La buena y la explicación de un puzle no tienen permiso de lectura:
    // el permiso es por COLUMNAS (tanda 521), y en Postgres pedirlas —o
    // pedir `*`, que las incluye— hace fallar la consulta ENTERA con 42501.
    // Quitarlas en silencio, que es lo que hacía el doble, daba por buena
    // una consulta que en la base no devuelve nada.
    if (!st.op && tabla === 'replay_puzzles') {
      const pide = String(st.columnas || '*').split(',').map((c) => c.trim().split(':').pop())
      if (pide.some((c) => c === '*' || c === 'correcta' || c === 'explicacion')) {
        return { data: null, error: { code: '42501', message: 'permission denied for table replay_puzzles' } }
      }
    }
    // Escrituras
    // Escribir una columna que la base aún no tiene (`__SIN_COLUMNAS__`)
    // falla ENTERA, como PostgREST (tanda 627): es lo que pasa si el
    // cliente manda una columna nueva antes de que se ejecute su migración.
    if (['insert', 'upsert', 'update'].includes(st.op)) {
      const faltan = (typeof window !== 'undefined' && window.__SIN_COLUMNAS__?.[tabla]) || []
      const cuerpos = Array.isArray(st.cuerpo) ? st.cuerpo : [st.cuerpo]
      const falta = faltan.find((c) => cuerpos.some((f) => f && Object.prototype.hasOwnProperty.call(f, c)))
      if (falta) return { data: null, error: { code: 'PGRST204', message: `Could not find the '${falta}' column of '${tabla}' in the schema cache` } }
      // El disparador de supabase-migration-partidas-mazo-guardado.sql: una
      // partida solo se enlaza con un mazo TUYO (ni con uno público de otro).
      // Desde la 1070 el mismo disparador cuelga también del torneo apuntado
      // y del predeterminado.
      if (['match_log', 'match_log_torneos', 'match_log_ajustes'].includes(tabla)) {
        const ajeno = cuerpos.find((f) => f?.user_deck_id && !T.user_decks.some((d) => d.id === f.user_deck_id && d.user_id === (f.user_id || sesion?.user?.id)))
        if (ajeno) return { data: null, error: { code: '42501', message: 'Ese mazo no es tuyo.' } }
      }
      // Los CHECK de la 1070: el puesto cabe y el arquetipo va entero.
      if (tabla === 'match_log_torneos' && cuerpos.some((f) => f && ((f.puesto != null && (f.puesto < 1 || f.puesto > 9999)) || (f.jugadores != null && (f.jugadores < 2 || f.jugadores > 99999)) || (f.puesto != null && f.jugadores != null && f.puesto > f.jugadores)))) {
        return { data: null, error: { code: '23514', message: 'new row for relation "match_log_torneos" violates check constraint "match_log_torneos_puesto_cabe"' } }
      }
      if (tabla === 'match_log_ajustes' && cuerpos.some((f) => f && (f.mi_mazo == null) !== (f.mi_mazo_nombre == null))) {
        return { data: null, error: { code: '23514', message: 'new row for relation "match_log_ajustes" violates check constraint "match_log_ajustes_mazo_entero"' } }
      }
    }
    if (st.op === 'insert' || st.op === 'upsert') {
      // `user_id … default auth.uid()` (tanda 580): las tablas de cada uno
      // rellenan el dueño con la sesión cuando el cliente no lo manda —
      // `anadirVarias` no lo manda—, y sin esto la fila entraba sin dueño
      // y la siguiente lectura `eq('user_id', …)` no la veía: un verde en
      // la escritura y una colección que no crece, sin ningún error.
      const conDueno = TABLAS_CON_DUENO.includes(tabla) && sesion?.user?.id ? { user_id: sesion.user.id } : {}
      // Y los `default` de la migración (751): un aviso de precio nace
      // `activo`, y sin esto `eq('activo', true)` no veía el recién puesto.
      const defectos = DEFECTOS_AL_INSERTAR[tabla] || {}
      const filas = (Array.isArray(st.cuerpo) ? st.cuerpo : [st.cuerpo]).map((f, i) => ({
        id: f.id || `${tabla}-nuevo-${(T[tabla] || []).length + i + 1}`,
        ...defectos,
        ...conDueno,
        // `created_at default now()` (891): el hilo agrupa por día y pinta la
        // hora de cada mensaje, y una fila sin fecha salía con el día en blanco.
        ...(tabla === 'private_messages' && !f.created_at ? { created_at: new Date().toISOString() } : {}),
        ...f,
      }))
      // El índice único de supabase-migration-repeticiones.sql (tanda
      // 494): la misma repetición no se apunta dos veces en Mis partidas.
      if (tabla === 'match_log' && filas.some((f) => f.replay_id && T.match_log.some((x) => x.user_id === f.user_id && x.replay_id === f.replay_id))) {
        return { data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint "match_log_repeticion"' } }
      }
      // El índice único de los deseos (376, con la versión desde la 1047):
      // persona + carta + idioma + versión, con NULL contando como uno.
      if (tabla === 'user_wants' && filas.some((f) => T.user_wants.some((x) => x.user_id === f.user_id && x.card_id === f.card_id && (x.idioma || '*') === (f.idioma || '*') && (x.variante || '*') === (f.variante || '*')))) {
        return { data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint "user_wants_unico"' } }
      }
      // La fila única de la 969: persona + producto + idioma.
      if (tabla === 'user_products' && filas.some((f) => T.user_products.some((x) => x.user_id === f.user_id && x.product_id === f.product_id && x.idioma === f.idioma))) {
        return { data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint "user_products_uno_por_idioma"' } }
      }
      // Nadie escribe en las tablas del torneo a mano (tanda 252).
      if (tabla === 'tournament_match_replays') {
        return { data: null, error: { code: '42501', message: 'permission denied for table tournament_match_replays' } }
      }
      // UN UPSERT ACTUALIZA LA QUE YA HAY (753): con `onConflict` (o el id),
      // la fila que choca se funde y no se duplica — como en la base. Antes
      // el doble lo trataba como un insert y guardar dos veces dejaba dos.
      if (st.op === 'upsert') {
        const cols = String(st.conflicto).split(',').map((c) => c.trim())
        const finales = filas.map((f) => {
          const ya = (T[tabla] || []).find((x) => cols.every((c) => f[c] !== undefined && x[c] === f[c]))
          if (!ya) { (T[tabla] = T[tabla] || []).push(f); return f }
          const { id: _id, ...resto } = f
          return Object.assign(ya, resto)
        })
        anotarEscritura(tabla, finales, st.op)
        return { data: st.unico ? finales[0] : finales, error: null }
      }
      T[tabla] = (T[tabla] || []).concat(filas)
      anotarEscritura(tabla, filas, st.op)
      return { data: st.unico ? filas[0] : filas, error: null }
    }
    if (st.op === 'update') {
      const afectadas = aplicar()
      // El índice único de los deseos vale también al cambiar uno (1047).
      if (tabla === 'user_wants' && afectadas.some((f) => {
        const n = { ...f, ...st.cuerpo }
        return T.user_wants.some((x) => x !== f && !afectadas.includes(x) && x.user_id === n.user_id && x.card_id === n.card_id && (x.idioma || '*') === (n.idioma || '*') && (x.variante || '*') === (n.variante || '*'))
      })) return { data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint "user_wants_unico"' } }
      // El disparador de la 251 (con el mazo guardado desde la 1070): cambiar
      // el mazo, el nombre o la fecha de un torneo apuntado lo arrastra a sus
      // rondas. Antes el doble no lo hacía y una prueba no podía verlo.
      const antes = tabla === 'match_log_torneos' ? afectadas.map((f) => ({ ...f })) : []
      afectadas.forEach((f) => Object.assign(f, st.cuerpo))
      if (tabla === 'match_log_torneos') {
        afectadas.forEach((t, i) => {
          const v = antes[i]
          if (['mi_mazo', 'mi_mazo_nombre', 'user_deck_id', 'nombre', 'jugado_el'].some((c) => (t[c] ?? null) !== (v[c] ?? null))) {
            for (const r of T.match_log) if (r.torneo_id === t.id) Object.assign(r, { mi_mazo: t.mi_mazo, mi_mazo_nombre: t.mi_mazo_nombre, user_deck_id: t.user_deck_id ?? null, donde: t.nombre, jugada_el: t.jugado_el })
          }
        })
      }
      anotarEscritura(tabla, afectadas.map((f) => ({ ...f })), 'update')
      return { data: st.unico ? afectadas[0] || null : afectadas, error: null }
    }
    if (st.op === 'delete') {
      const afectadas = aplicar()
      // Se anota ANTES de quitarlas: si no, una prueba no puede saber
      // QUÉ se borró, solo que algo desapareció.
      anotarEscritura(tabla, afectadas.map((f) => ({ ...f })), 'delete')
      T[tabla] = (T[tabla] || []).filter((f) => !afectadas.includes(f))
      // `match_log.user_deck_id … on delete set null` (tanda 627): borrar
      // un mazo deja sus partidas, sin el enlace.
      if (tabla === 'user_decks') for (const p of [...T.match_log, ...T.match_log_torneos, ...T.match_log_ajustes]) if (afectadas.some((d) => d.id === p.user_deck_id)) p.user_deck_id = null
      // Como PostgREST: un DELETE devuelve cuerpo SOLO si se pidió
      // (supabase-js manda `Prefer: return=representation` al encadenar
      // .select()). Sin eso, `data` es null aunque se haya borrado —
      // y esa diferencia importa: es como se distingue «borrado» de
      // «la política no dejó borrar nada», que no da error.
      const copia = afectadas.map((f) => ({ ...f }))
      return { data: st.devuelve ? copia : null, error: null }
    }
    // Lecturas
    if (st.soloCuenta) return { data: null, count: contar(), error: null }
    const filas = proyectar(conEmbebidos(aplicar()))
    if (st.unico === 'maybe') return { data: filas[0] || null, error: null }
    if (st.unico === 'one') {
      return filas.length === 1
        ? { data: filas[0], error: null }
        : { data: null, error: { message: 'no rows', code: 'PGRST116' } }
    }
    return { data: filas, count: st.pideCuenta ? contar() : null, error: null }
  }

  const api = {
    select: (cols, opciones = {}) => {
      // Se apunta tal cual llegó, sin proyectar nada (ver CONSULTAS).
      ;(CONSULTAS.columnas[tabla] = CONSULTAS.columnas[tabla] || []).push(
        cols === undefined ? '*' : String(cols)
      )
      // Pedir por su nombre una columna que falta (`__SIN_COLUMNAS__`)
      // falla entera, como en la base (tanda 520: así se sabe si una
      // migración está puesta sin tocar nada).
      const faltan = (typeof window !== 'undefined' && window.__SIN_COLUMNAS__?.[tabla]) || []
      const falta = String(cols ?? '*').split(',').map((c) => c.trim().split(':').pop()).find((c) => faltan.includes(c))
      if (falta) return cadenaRota(tabla, falta)
      return consulta(tabla, {
        ...st,
        columnas: cols === undefined ? '*' : String(cols),
        devuelve: true,
        pideCuenta: opciones.count === 'exact' || st.pideCuenta,
        soloCuenta: opciones.head === true || st.soloCuenta,
      })
    },
    range: (desde, hasta) => consulta(tabla, { ...st, rango: [desde, hasta] }),
    // `like` de PostgREST: igual que `ilike` pero distinguiendo
    // mayúsculas. FALTABA, y no era un detalle: `searchCards` lo usa, y
    // como no existía el método, la llamada reventaba, el `try/catch` de
    // `resolverCarta` se tragaba el error y el camino de respaldo POR
    // NOMBRE no lo había ejercitado ninguna prueba jamás.
    //
    // Ese es justo el camino que marcó en rojo el Mew ex de PINGU. Una
    // prueba que no puede llegar a un camino no dice nada de él, y aquí
    // ni siquiera se veía: el error se perdía en un catch.
    like: (col, patron) => {
      const faltan = (typeof window !== 'undefined' && window.__SIN_COLUMNAS__) || {}
      if ((faltan[tabla] || []).includes(col)) return cadenaRota(tabla, col)
      const re = new RegExp('^' + String(patron).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*') + '$')
      return consulta(tabla, {
        ...st,
        filtros: [...st.filtros, (f) => re.test(String(f[col] ?? valorGenerado(f, col)))],
      })
    },
    // `ilike` de PostgREST: el comodín es % y no distingue mayúsculas.
    ilike: (col, patron) => {
      // Fingir que una COLUMNA no existe, que no es lo mismo que fingir
      // que falta la tabla entera: una migración a medias deja la tabla
      // en su sitio y le falta una columna generada. Es el caso del
      // buscador del foro, que se apoya en `search_norm`.
      const faltan = (typeof window !== 'undefined' && window.__SIN_COLUMNAS__) || {}
      if ((faltan[tabla] || []).includes(col)) return cadenaRota(tabla, col)
      const re = new RegExp('^' + String(patron).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*') + '$', 'i')
      return consulta(tabla, {
        ...st,
        filtros: [...st.filtros, (f) => re.test(String(f[col] ?? valorGenerado(f, col)))],
      })
    },
    gt: (col, val) => consulta(tabla, { ...st, filtros: [...st.filtros, (f) => f[col] > val] }),
    lt: (col, val) => consulta(tabla, { ...st, filtros: [...st.filtros, (f) => f[col] < val] }),
    eq: (col, val) => {
      // Se apunta POR QUÉ columna se filtró (ver CONSULTAS.igualdades).
      // No cambia lo que devuelve el doble: sirve para poder exigir que
      // una consulta venga ACOTADA — «tráete solo las llamadas de este
      // jugador», que en la web de verdad es la diferencia entre pedir
      // una fila o pedir la cola entera del torneo.
      ;(CONSULTAS.igualdades[tabla] = CONSULTAS.igualdades[tabla] || []).push(`${col}=${val}`)
      // «Esa columna todavía no existe»: es lo que devuelve PostgREST
      // entre que se despliega el código y una persona ejecuta el SQL, y
      // es el hueco en el que el sitio se puede quedar a oscuras. Se
      // simula para poder probar los puentes de vuelta atrás.
      if (typeof window !== 'undefined' && (window.__COLUMNAS_QUE_FALTAN__ || []).includes(col)) {
        // Va en el ESTADO y no como respuesta inmediata: detrás del .eq()
        // vienen .order() y .limit(), y cada uno devuelve una consulta
        // nueva. Un error devuelto aquí se perdería en el primer eslabón.
        return consulta(tabla, { ...st, columnaQueFalta: col })
      }
      return consulta(tabla, { ...st, filtros: [...st.filtros, (f) => String(f[col]) === String(val)] })
    },
    or: (expresion) => {
      // Por comas DE PRIMER NIVEL: un «in.(H,I,J)» lleva comas dentro
      // del paréntesis y esas no separan condiciones (tanda 358).
      const partir = (texto) => {
        const trozos = []
        let nivel = 0
        let actual = ''
        for (const ch of String(texto)) {
          if (ch === '(') nivel++
          if (ch === ')') nivel--
          if (ch === ',' && nivel === 0) {
            trozos.push(actual)
            actual = ''
          } else actual += ch
        }
        if (actual) trozos.push(actual)
        return trozos
      }
      const trozos = partir(expresion)
      const prueba = (t) => {
        // «and(a.is.null,b.in.(x,y))» dentro de un or (tanda 633: las
        // colecciones nuevas sin letra, js/constructor/datos.js).
        const y = /^and\((.*)\)$/.exec(t)
        if (y) {
          const partes = partir(y[1]).map(prueba)
          return (f) => partes.every((p) => p(f))
        }
        const [col, op, ...resto] = t.split('.')
        const valor = resto.join('.')
        if (op === 'eq') return (f) => String(f[col]) === valor
        if (op === 'is') return (f) => (valor === 'null' ? f[col] == null : String(f[col]) === valor)
        // Las comparaciones de fecha del hilo de actividad
        // («completed_at.gte.…,read_at.gte.…»). Una columna vacía NO
        // cumple: en PostgREST un null no entra en un >=, y sin esto el
        // doble daría por buena media tabla.
        if (op === 'gte') return (f) => f[col] != null && f[col] >= valor
        if (op === 'lte') return (f) => f[col] != null && f[col] <= valor
        if (op === 'gt') return (f) => f[col] != null && f[col] > valor
        if (op === 'lt') return (f) => f[col] != null && f[col] < valor
        // Las dos formas que usa el buscador del constructor (tanda 358):
        // «regulation_mark.in.(H,I,J)» y «set_id.like.bw*».
        if (op === 'in') {
          const lista = valor.replace(/^\(|\)$/g, '').split(',').map((s) => s.trim())
          return (f) => lista.includes(String(f[col]))
        }
        if (op === 'like' || op === 'ilike') {
          const r = new RegExp('^' + valor.split('*').map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$', op === 'ilike' ? 'i' : '')
          return (f) => f[col] != null && r.test(String(f[col]))
        }
        // `cs` es el `@>` de Postgres sobre una columna ARRAY, y lo usa el
        // buscador desde la tanda 450: un número suelto puede ser el
        // número impreso de la carta O su número nacional de Pokédex, que
        // vive en `dex_ids`. Sin esto el doble revienta con «.or() no
        // entiende», que al menos CANTA — pero no estaba.
        if (op === 'cs') {
          const lista = valor.replace(/^\{|\}$/g, '').split(',').map((x) => x.trim()).filter(Boolean)
          return (f) => {
            const suyos = Array.isArray(f[col]) ? f[col].map(String) : []
            return lista.every((v) => suyos.includes(String(v)))
          }
        }
        // `match`/`imatch` son el `~`/`~*` de Postgres (852): el número de
        // una carta con las letras de una promo delante («XY124»).
        if (op === 'match' || op === 'imatch') {
          const r = new RegExp(valor, op === 'imatch' ? 'i' : '')
          return (f) => f[col] != null && r.test(String(f[col]))
        }
        throw new Error(`stub: .or() no entiende «${t}». Añádelo si el cliente lo usa.`)
      }
      const pruebas = trozos.map(prueba)
      return consulta(tabla, { ...st, filtros: [...st.filtros, (f) => pruebas.some((p) => p(f))] })
    },
    // `contains` de PostgREST sobre una columna ARRAY (`types`): la
    // carta lleva ESE tipo dentro. Una de dos tipos sale en los dos, y
    // una sin engordar —`types` a null— no sale en ninguno, que es lo
    // que hace la base.
    contains: (col, vals) =>
      consulta(tabla, {
        ...st,
        filtros: [...st.filtros, (f) => {
          const suyos = Array.isArray(f[col]) ? f[col] : []
          return (Array.isArray(vals) ? vals : [vals]).every((v) => suyos.includes(v))
        }],
      }),
    // Y `overlaps`, que es el primo: basta con que compartan UNO.
    overlaps: (col, vals) =>
      consulta(tabla, {
        ...st,
        filtros: [...st.filtros, (f) => {
          const suyos = Array.isArray(f[col]) ? f[col] : []
          return (Array.isArray(vals) ? vals : [vals]).some((v) => suyos.includes(v))
        }],
      }),
    neq: (col, val) => consulta(tabla, { ...st, filtros: [...st.filtros, (f) => String(f[col]) !== String(val)] }),
    in: (col, vals) => consulta(tabla, { ...st, filtros: [...st.filtros, (f) => vals.map(String).includes(String(f[col]))] }),
    is: (col, val) =>
      consulta(tabla, {
        ...st,
        filtros: [...st.filtros, (f) => (val === null ? f[col] === null || f[col] === undefined : f[col] === val)],
      }),
    not: (col, op, val) =>
      consulta(tabla, {
        ...st,
        filtros: [...st.filtros, (f) => {
          // `.not(col, 'in', '(a,b)')`, como lo escribe PostgREST (lo usa
          // el filtro de energías especiales del constructor, tanda 358).
          if (op === 'in') {
            const lista = String(val).replace(/^\(|\)$/g, '').split(',').map((s) => s.trim())
            return !lista.includes(String(f[col]))
          }
          // `.not(col, 'imatch', regex)` es `!~*` de Postgres (tanda 573):
          // lo usa el buscador para echar a TCG Pocket. Sin esto, el doble
          // comparaba la fila contra el regex como texto y dejaba pasar
          // TODO — un verde que en producción no puede pasar (la 521).
          if (op === 'imatch' || op === 'match') {
            return !new RegExp(String(val), op === 'imatch' ? 'i' : '').test(String(f[col] ?? ''))
          }
          return val === null ? f[col] !== null && f[col] !== undefined : f[col] !== val
        }],
      }),
    gte: (col, val) => consulta(tabla, { ...st, filtros: [...st.filtros, (f) => f[col] >= val] }),
    lte: (col, val) => consulta(tabla, { ...st, filtros: [...st.filtros, (f) => f[col] <= val] }),
    order: (col, opts = {}) => consulta(tabla, { ...st, ordenes: [...(st.ordenes || []), { col, asc: opts.ascending !== false }] }),
    limit: (n) => consulta(tabla, { ...st, limite: n }),
    maybeSingle: () => consulta(tabla, { ...st, unico: 'maybe' }),
    single: () => consulta(tabla, { ...st, unico: 'one' }),
    insert: (cuerpo) => consulta(tabla, { ...st, op: 'insert', cuerpo }),
    upsert: (cuerpo, opciones = {}) => consulta(tabla, { ...st, op: 'upsert', cuerpo, conflicto: opciones.onConflict || 'id' }),
    update: (cuerpo) => consulta(tabla, { ...st, op: 'update', cuerpo }),
    delete: () => consulta(tabla, { ...st, op: 'delete' }),
    // `window.__FAKE_RETRASO__ = { tcg_cards: 400 }` hace que esa tabla
    // tarde. El doble responde al instante, y hay fallos que SOLO
    // existen cuando una respuesta llega tarde: una búsqueda vieja
    // pisando a una nueva, por ejemplo. Sin poder ir lento, esos
    // arreglos no se pueden probar.
    then: (ok, mal) => {
      const ms = (typeof window !== 'undefined' && window.__FAKE_RETRASO__?.[tabla]) || 0
      // La línea de tiempo de las consultas (medir-tiempos.mjs): cuándo se
      // pidió cada una, para contar cuántas esperas van EN FILA.
      if (typeof window !== 'undefined' && window.__LINEA__) window.__LINEA__.push([tabla, Math.round(performance.now())])
      // `window.__FAKE_FALLA__ = { forum_threads: true }` hace FALLAR esa
      // tabla (tanda 718): «no se ha podido preguntar» es un estado de la
      // pantalla, y una prueba que nunca lo provoca no lo está mirando.
      const falla = typeof window !== 'undefined' && window.__FAKE_FALLA__?.[tabla]
      // `window.__FAKE_SIN_RED__ = true` (tanda 1318): TODO falla como falla
      // un fetch sin cobertura, con el mensaje que da supabase-js.
      const sinRed = typeof window !== 'undefined' && window.__FAKE_SIN_RED__
      const valor = sinRed
        ? { data: null, error: { code: '', message: 'TypeError: Failed to fetch', details: 'TypeError: Failed to fetch' } }
        : falla
        ? { data: null, error: { code: '500', message: `stub: ${tabla} falla a propósito` } }
        : st.columnaQueFalta
        ? { data: null, error: { code: '42703', message: `column ${tabla}.${st.columnaQueFalta} does not exist` } }
        : resolver()
      const p = ms ? new Promise((r) => setTimeout(() => r(valor), ms)) : Promise.resolve(valor)
      return p.then(ok, mal)
    },
  }
  return api
}

// Cuántas consultas se piden, para poder MEDIR lo que le cuesta una
// pantalla a la base en vez de estimarlo a ojo.
// `columnas` REGISTRA lo que pidió cada consulta, tabla por tabla. Ojo
// con lo que esto es: el doble sigue devolviendo la fila entera, NO
// proyecta. Registrar no es fingir — sirve para poder exigir que el
// cliente pida las columnas que debe (por ejemplo, que un visitante sin
// cuenta NO pida `*` de las inscripciones, porque en la base real el
// rol anon no tiene permiso sobre todas y la consulta fallaría entera).
// ── El ÁRBITRO de los retos (tanda 1268) ──
// `retos_jugar` en la base corrige cada jugada con lo de `retos_arbitro`. Aquí,
// lo mismo en pequeño: `window.__RETOS_FALSOS__[juego]` trae `datos` (lo que
// guarda la función del día, hecho con netlify/lib/reto-mesa.mjs de verdad
// por pruebas/retos-falsos.mjs) y, para la carta, la carta entera
// (`respuesta`) para comparar con `compararDetallado` de la web. La partida
// con cuenta vive en localStorage (como si fuera la base) y la de sin cuenta
// en una ficha (aquí sin cifrar). Lo que la base apunta al acabar se deja en
// RPCS como `retos_apuntar`.
const RESPUESTAS_DE_RETOS = new Set(['carta', 'caro', 'silueta', 'ordena', 'expansion', 'parejas'])
function retoInicial(juego, dia, f) {
  const base = { dia }
  if (juego === 'carta') return { ...base, intentos: [], acertada: false }
  if (juego === 'caro') return { ...base, respuestas: [] }
  if (juego === 'silueta') return { ...base, elegidos: [], acertada: false }
  if (juego === 'ordena') return { ...base, intentos: [], acertada: false }
  if (juego === 'expansion') return { ...base, elegidas: [], tira: [] }
  return { ...base, movimientos: 0, hechas: [], tira: [], abierta: null, mesa: f?.mesa || [0, 1, 2, 3, 4, 5, 5, 4, 3, 2, 1, 0] }
}
function retoTerminado(juego, e) {
  if (e.cerrada) return true
  if (juego === 'carta') return Boolean(e.acertada) || e.intentos.length >= 6
  if (juego === 'caro') return e.respuestas.length >= 5
  if (juego === 'silueta') return Boolean(e.acertada) || e.elegidos.length - (e.acertada ? 1 : 0) >= 3
  if (juego === 'ordena') return Boolean(e.acertada) || e.intentos.length >= 3
  if (juego === 'expansion') return e.elegidas.length >= 5
  return e.hechas.length >= 6
}
const errorDeReto = (m) => Object.assign(new Error(`reto: ${m}`), { reto: true })
function ordenaBien(precios, orden) {
  const bueno = Object.keys(precios).sort((a, b) => precios[a] - precios[b] || (a < b ? -1 : 1))
  return orden.map((k, i) => k === bueno[i])
}
async function retoMover(juego, f, e, j) {
  const d = f.datos || {}
  if (retoTerminado(juego, e)) throw errorDeReto('esta partida ya está acabada')
  e = JSON.parse(JSON.stringify(e))
  if (juego === 'carta') {
    const { compararDetallado } = await import('./carta-del-dia.js')
    const { mismaFamilia } = await import('./familias-pokemon.js')
    const g = T.tcg_cards.find((c) => c.id === j.carta && (c.market || 'WEST') === 'WEST')
    if (!g) throw errorDeReto('esa carta no está en el catálogo')
    const set = T.tcg_sets.find((x) => x.id === g.set_id && (x.market || 'WEST') === 'WEST') || g.tcg_sets || {}
    const det = compararDetallado({ ...g, tcg_sets: set }, f.respuesta, { familia: mismaFamilia })
    e.intentos.push({ id: g.id, det })
    if (det.nombre.estado === 'si') e.acertada = true
    return { e, eco: { det } }
  }
  if (juego === 'caro') {
    if (!['mas', 'menos'].includes(j.respuesta)) throw errorDeReto('respuesta desconocida')
    const n = e.respuestas.length
    const a = d.precios[n]
    const b = d.precios[n + 1]
    const bien = (j.respuesta === 'mas' && b > a) || (j.respuesta === 'menos' && b < a)
    e.respuestas.push(bien)
    return { e, eco: { bien, precio: b } }
  }
  if (juego === 'silueta') {
    if (!d.opciones.includes(j.dex)) throw errorDeReto('esa opción no está')
    if (e.elegidos.includes(j.dex)) throw errorDeReto('esa ya la has dicho')
    e.elegidos.push(j.dex)
    const bien = j.dex === d.buena
    if (bien) e.acertada = true
    return { e, eco: { bien } }
  }
  if (juego === 'ordena') {
    const ks = Object.keys(d.precios)
    if (!Array.isArray(j.orden) || j.orden.length !== ks.length || new Set(j.orden).size !== ks.length || j.orden.some((k) => !ks.includes(k))) throw errorDeReto('ese orden no vale')
    const bien = ordenaBien(d.precios, j.orden)
    e.intentos.push(j.orden)
    if (bien.every(Boolean)) e.acertada = true
    return { e, eco: { bien } }
  }
  if (juego === 'expansion') {
    const n = e.elegidas.length
    if (!d.opciones?.[n]?.includes(j.set)) throw errorDeReto('esa expansión no está entre las de esta carta')
    const bien = j.set === d.buenas[n]
    e.elegidas.push(j.set)
    e.tira.push(bien)
    return { e, eco: { bien, buena: d.buenas[n] } }
  }
  const k = Number(j.hueco)
  if (!(k >= 0 && k <= 11)) throw errorDeReto('ese hueco no existe')
  const carta = e.mesa[k]
  if (e.hechas.includes(carta)) throw errorDeReto('esa pareja ya está hecha')
  if (e.abierta == null) { e.abierta = k; return { e, eco: { hueco: k, carta } } }
  if (e.abierta === k) throw errorDeReto('esa ya está vuelta')
  const otro = e.abierta
  const pareja = e.mesa[otro] === carta
  e.abierta = null
  e.movimientos++
  e.tira.push(pareja)
  if (pareja) e.hechas.push(carta)
  return { e, eco: { hueco: k, carta, otro, otraCarta: e.mesa[otro], pareja } }
}
function retoVista(juego, f, e) {
  const d = f.datos || {}
  const fin = retoTerminado(juego, e)
  const { mesa, abierta, cerrada, ...pub } = e
  if (juego === 'carta') {
    const n = e.intentos.length
    const pistas = {}
    ;['era', 'tipo', 'rareza', 'ilustrador', 'inicial'].forEach((k, i) => { if (fin || i < n) pistas[k] = d.pistas?.[k] ?? null })
    return { ...pub, terminada: fin, pistas, foto: fin ? null : d.fotos?.[Math.min(n, 5)] ?? null, respuesta: fin ? d.respuesta?.id : null }
  }
  if (juego === 'caro') return { ...pub, terminada: fin, precios: d.precios.slice(0, e.respuestas.length + 1) }
  if (juego === 'silueta') {
    const fallos = e.elegidos.length - (e.acertada ? 1 : 0)
    return { ...pub, terminada: fin, foto: fin ? null : d.fotos?.[Math.min(fallos, 2)] ?? null, buena: fin ? d.buena : null }
  }
  if (juego === 'ordena') return { ...pub, terminada: fin, bien: e.intentos.map((o) => ordenaBien(d.precios, o)), precios: fin ? d.precios : null }
  if (juego === 'expansion') return { ...pub, terminada: fin, buenas: (d.buenas || []).slice(0, e.elegidas.length) }
  const descubiertas = {}
  e.mesa.forEach((c, h) => { if (e.hechas.includes(c)) descubiertas[h] = c })
  return { ...pub, terminada: fin, descubiertas, abierta: e.abierta != null ? { hueco: e.abierta, carta: e.mesa[e.abierta] } : null }
}
function retoResultado(juego, e) {
  if (juego === 'carta') return { aciertos: e.acertada ? 1 : 0, total: 1, intentos: e.intentos.length, acertada: Boolean(e.acertada) }
  if (juego === 'caro') return { aciertos: e.respuestas.filter(Boolean).length, total: 5, tira: e.respuestas }
  if (juego === 'silueta') return { aciertos: e.acertada ? 1 : 0, total: 1, intentos: e.elegidos.length, acertada: Boolean(e.acertada) }
  if (juego === 'ordena') return { aciertos: e.acertada ? 1 : 0, total: 1, intentos: e.intentos.length, acertada: Boolean(e.acertada) }
  if (juego === 'expansion') return { aciertos: e.tira.filter(Boolean).length, total: 5, tira: e.tira }
  return { aciertos: 6, total: 6, intentos: e.movimientos, acertada: true, tira: e.tira }
}
async function arbitroFalso({ p_juego: juego, p_dia: dia, p_libre: libre = null, p_jugada: jugada = null, p_ficha: ficha = null }) {
  const todos = (typeof window !== 'undefined' && window.__RETOS_FALSOS__) || {}
  const f = (libre && todos[`${juego}:libre`]) || todos[juego]
  if (!RESPUESTAS_DE_RETOS.has(juego)) throw errorDeReto('juego desconocido')
  if (!f) throw errorDeReto('todavía no hay reto para ese día')
  const cuenta = Boolean(sesion) && !libre
  const llave = `__arbitro__:${sesion?.user?.id || ''}:${juego}:${dia}`
  let e = null
  let guardado = null
  if (cuenta) {
    try { const g = JSON.parse(localStorage.getItem(llave) || 'null'); if (g) { e = g.e; guardado = g.guardado } } catch {}
  }
  if (!e && ficha) {
    try { const g = JSON.parse(decodeURIComponent(escape(atob(ficha)))); if (g.j === juego && g.d === dia && (g.l ?? null) === (libre ?? null)) e = g.e } catch {}
    if (e && cuenta && juego === 'parejas') e = null
  }
  if (!e) e = retoInicial(juego, dia, f)
  let eco = null
  if (jugada) ({ e, eco } = await retoMover(juego, f, e, jugada))
  if (cuenta) {
    if (retoTerminado(juego, e) && !guardado) {
      const { xpDe } = await import('./retos-xp.js')
      const r = retoResultado(juego, e)
      RPCS.push({ nombre: 'retos_apuntar', args: { juego, dia, ...r } })
      guardado = (typeof window !== 'undefined' && (window.__RETOS_GUARDADO__ || window.__RPC_RESPUESTAS__?.retos_guardar)) || { nuevo: true, xp: xpDe(juego, r) }
    }
    try { localStorage.setItem(llave, JSON.stringify({ e, guardado })) } catch {}
  }
  const nueva = cuenta ? null : btoa(unescape(encodeURIComponent(JSON.stringify({ j: juego, d: dia, l: libre ?? null, e }))))
  return { juego, dia, cuenta, estado: retoVista(juego, f, e), eco, ficha: nueva, guardado }
}

export const CONSULTAS = { n: 0, porTabla: {}, columnas: {}, igualdades: {} }

const FUERA_DEL_MERCADO = new Set(['mercado_con_tiendas', 'intercambios_mercado', 'intercambios_de_carta', 'intercambios_quien_tiene', 'intercambios_de_persona'])
const rpcDeSiempre = (n, a) => supabase.__rpc(n, a)
export const supabase = {
  from: (tabla) => {
    // Fingir que una tabla NO existe (window.__SIN_TABLAS__): es el
    // estado real de producción entre que se despliega el código y un
    // humano ejecuta la migración, y el sitio tiene que aguantarlo.
    const sinTabla = typeof window !== 'undefined' && (window.__SIN_TABLAS__ || []).includes(tabla)
    if (sinTabla) {
      const fallo = async () => ({
        data: null,
        error: { message: `relation "public.${tabla}" does not exist`, code: '42P01' },
      })
      // `then` es lo que hace que el `await` del final de CUALQUIER cadena
      // (select().eq().order().limit()…) resuelva al error. Hasta la tanda
      // 480 devolvía undefined, y una cadena larga resolvía al propio
      // Proxy: `{ data, error }` salían dos funciones y la página decía
      // «no se ha podido hablar con la base» en vez de «falta la tabla».
      const api = new Proxy(
        {},
        {
          get: (_, prop) =>
            prop === 'then' ? (bien, mal) => fallo().then(bien, mal) : prop === 'maybeSingle' || prop === 'single' ? fallo : () => api,
        }
      )
      // El await final: cualquier cadena termina resolviendo al error.
      return Object.assign(fallo(), api, { select: () => api, insert: fallo, upsert: fallo, delete: () => api })
    }
    CONSULTAS.n++
    CONSULTAS.porTabla[tabla] = (CONSULTAS.porTabla[tabla] || 0) + 1
    if (!T[tabla]) T[tabla] = []
    // Quién la pide (medir-tiempos.mjs): el primer fichero de la web en la pila.
    if (typeof window !== 'undefined' && window.__QUIEN__) {
      const linea = (new Error().stack || '').split('\n').slice(2).find((l) => /\/js\//.test(l) && !/supabase\.js/.test(l)) || ''
      const m = /\/(js\/[^:?]+)(?:\?[^:]*)?:(\d+)/.exec(linea)
      window.__QUIEN__.push([tabla, Math.round(performance.now()), m ? `${m[1]}:${m[2]}` : '?'])
    }
    return consulta(tabla)
  },
  // Las RPC se apuntan en vez de ejecutarse: a una prueba le interesa
  // QUE se llamaron y con qué, no lo que harían dentro de Postgres.
  // `forum_ver_tema` suma la visita ahí mismo, que es barato y hace que
  // el contador de la ficha se comporte como en la web de verdad.
  // Una función que devuelve CARTAS se encadena como una tabla (`.select().order().range()`, 1759):
  // eso no lo puede hacer una promesa, así que va por fuera de la de siempre.
  rpc: (nombre, args = {}) => {
    if (nombre !== 'cartas_de_mecanica') return rpcDeSiempre(nombre, args)
    RPCS.push({ nombre, args })
    const ids = T.tcg_cards.filter((c) => (c.market || 'WEST') === (args.p_market || 'WEST') && mecanicasDe(c).includes(args.p_mecanica)).map((c) => c.id)
    return consulta('tcg_cards').select('*').eq('market', args.p_market || 'WEST').in('id', ids)
  },
  __rpc: async (nombre, args = {}) => {
    // 1762: quitar una imagen de los álbumes de su dueño, como la base.
    if (nombre === 'album_foto_quitar') {
      const dueno = args.p_ruta.split('/')[0]
      let n = 0
      for (const al of T.user_albums || []) if (al.user_id === dueno && JSON.stringify(al.fondos || {}).includes(args.p_ruta)) { n++; for (const h of Object.values(al.fondos)) if (h.img) h.img = h.img.filter((i) => i.r !== args.p_ruta) }
      return { data: n, error: null }
    }
    if (nombre === 'albumes_reportados') return { data: (T.user_albums || []).filter((a) => args.p_ids.includes(a.id)), error: null }
    if (nombre === 'retos_jugar') {
      RPCS.push({ nombre, args })
      try { return { data: await arbitroFalso(args), error: null } } catch (err) { return { data: null, error: { message: err.message, code: err.reto ? 'P0001' : 'XX000' } } }
    }
    // 1109: lo que está en una propuesta enviada o aceptada no se ofrece en el
    // Mercado, los cruces ni el perfil (`cambio_libres_de` en la base). Se
    // simula dándoles una colección con lo libre en `cambio`, y se devuelve
    // la de verdad al acabar. `__SIN_1109__`: como antes.
    if (FUERA_DEL_MERCADO.has(nombre) && !args.__vista1109 && !(typeof window !== 'undefined' && window.__SIN_1109__)) {
      const original = T.user_collection
      const ofertas = T.trade_offers || []
      const enJuego = (id) => (T.trade_offer_items || []).filter((i) => i.linea === id && ['enviada', 'aceptada'].includes(ofertas.find((o) => o.id === i.oferta)?.estado)).reduce((n, i) => n + (Number(i.cantidad) || 0), 0)
      T.user_collection = original.map((c) => (Number(c.cambio) > 0 ? { ...c, cambio: Math.max(0, Math.min(Number(c.cambio), (Number(c.cantidad) || 0) - enJuego(c.id))) } : c))
      // Lo de verdad, para las funciones que la 1109 NO cambió y corren a la
      // vez (`intercambios_quien_busca`, 1241): sin esto veían la vista
      // recortada y el doble escondía un fallo que la base sí tiene.
      T.__real1109 = original
      try {
        return await supabase.rpc(nombre, { ...args, __vista1109: true })
      } finally {
        T.__real1109 = null
        T.user_collection = original
      }
    }
    if (args.__vista1109) { args = { ...args }; delete args.__vista1109 }
    RPCS.push({ nombre, args })
    // Hacer fallar una función a propósito (tanda 512): lo que pasa cuando
    // la base dice que no es justo lo que una prueba de «éxito» nunca ve.
    const fallos = (typeof window !== 'undefined' && window.__RPC_ERRORES__) || {}
    // Una función de los argumentos (1254): falla solo con unos (la llamada
    // nueva sin la migración) y deja pasar el respaldo.
    if (nombre in fallos) {
      const f = fallos[nombre]
      if (typeof f !== 'function') return { data: null, error: f }
      const error = f(args)
      if (error) return { data: null, error }
    }
    // Hacer TARDAR una función (tanda 596): lo que llega tarde a una
    // ventana que ya no es la suya solo se ve si algo llega tarde.
    const retraso = (typeof window !== 'undefined' && window.__RPC_RETRASO__?.[nombre]) || 0
    if (typeof window !== 'undefined' && window.__LINEA__) window.__LINEA__.push(['rpc:' + nombre, Math.round(performance.now())])
    if (retraso) await new Promise((ok) => setTimeout(ok, retraso))
    // Los resultados de una encuesta se CALCULAN de las tablas, como en
    // Postgres. Devolverlos a mano desde cada prueba haría que «no se
    // enseñan los resultados antes de votar» comprobara la semilla y no
    // la pantalla.
    // La cuenta de productos por expansión (808), CALCULADA de la tabla
    // como en Postgres: devolverla a mano probaría la semilla.
    // El tablón del torneo (878): la función de la base escribe la fila y
    // avisa a los inscritos. Aquí se hace lo mismo con las tablas del doble,
    // con la misma regla de quién puede (mando o juez aprobado).
    // Los idiomas de un set (911): los da la prueba. Lo que la base calcula
    // (precios + ficha de TCGdex) se prueba contra PostgreSQL de verdad.
    // Desde la 956, lo calculado (la prueba) más lo de a mano, quitado lo
    // quitado: la misma cuenta que la base.
    // Los logros (793 y 1118), CALCULADOS de las tablas como en Postgres:
    // cuánta gente tiene cada uno, y dar y quitar a mano (solo un admin, con
    // la XP del logro y el aviso al darlo).
    // El Calendario de Adviento (1285), con la regla de la base: el día de
    // España, la XP solo la primera vez y el logro con la 24.ª. La de verdad
    // se prueba contra PostgreSQL (test-tanda-1285).
    // La puerta de un torneo en persona (1446/1453), con las reglas de la base:
    // solo quien lo lleva; dar entrada marca `entrada_at` (o apunta al que llega
    // sin plaza si queda sitio); cerrar la puerta retira a quien no ha entrado.
    // La de verdad se prueba contra PostgreSQL (test-tanda-1446).
    if (['torneos_dar_entrada', 'torneos_quitar_entrada', 'torneos_cerrar_puerta'].includes(nombre)) {
      const yo = typeof window !== 'undefined' ? window.__FAKE_SESSION__ : null
      const t = T.tournaments.find((x) => x.id === args.p_torneo)
      const fallo = (message) => ({ data: null, error: { code: 'P0001', message } })
      if (!t) return fallo('Torneo no encontrado.')
      const esAdmin = T.user_profiles.find((u) => u.id === yo)?.is_admin
      if (!yo || (t.admin_id !== yo && !esAdmin)) return fallo('Solo quien lleva el torneo da entrada.')
      const regs = T.tournament_registrations.filter((r) => r.tournament_id === t.id)
      if (nombre === 'torneos_cerrar_puerta') {
        if (t.modalidad !== 'presencial' || t.inscripcion === 'libre') return { data: 0, error: null }
        let n = 0
        for (const r of regs) if (['active', 'waitlisted'].includes(r.status) && !r.entrada_at) { r.status = 'dropped'; r.dropped_at = new Date().toISOString(); n++ }
        return { data: n, error: null }
      }
      if (nombre === 'torneos_quitar_entrada') {
        if (T.rounds.some((r) => r.tournament_id === t.id)) return fallo('El torneo ya ha empezado.')
        const r = regs.find((x) => x.user_id === args.p_usuario)
        if (r) { r.entrada_at = null; r.entrada_por = null }
        return { data: Boolean(r), error: null }
      }
      if (t.modalidad !== 'presencial') return fallo('Este torneo es online: no tiene puerta.')
      if (!T.user_profiles.some((u) => u.id === args.p_usuario)) return fallo('No existe esa cuenta.')
      const ocupadas = regs.filter((r) => r.status === 'active').length
      const r = regs.find((x) => x.user_id === args.p_usuario)
      if (r) {
        if (r.status === 'dropped') return fallo('Se retiró del torneo: ya no puede volver a entrar.')
        if (r.entrada_at && r.status === 'active') return { data: 'ya_estaba', error: null }
        if (r.status === 'waitlisted' && t.max_players != null && ocupadas >= t.max_players) return fallo('No quedan plazas: está en la lista de espera.')
        r.entrada_at = new Date().toISOString(); r.entrada_por = yo; r.status = 'active'
        return { data: 'entrada', error: null }
      }
      if (t.max_players != null && ocupadas >= t.max_players) return fallo('No quedan plazas.')
      T.tournament_registrations.push({ id: `insc-${Date.now()}`, tournament_id: t.id, user_id: args.p_usuario, status: 'active', tcg_live_username: '', registered_at: new Date().toISOString(), entrada_at: new Date().toISOString(), entrada_por: yo })
      return { data: 'nuevo', error: null }
    }
    if (nombre === 'adviento_abrir') {
      const yo = typeof window !== 'undefined' ? window.__FAKE_SESSION__ : null
      if (!yo) return { data: null, error: { code: 'P0001', message: 'hay que tener sesión para abrir el calendario' } }
      const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(new Date()).map((x) => [x.type, Number(x.value)]))
      const d = Number(args.p_dia)
      if (p.month !== 12) return { data: null, error: { code: 'P0001', message: 'el calendario de Adviento es de diciembre' } }
      if (!(d >= 1 && d <= 24 && d <= p.day)) return { data: null, error: { code: 'P0001', message: 'esa casilla todavía no se puede abrir' } }
      const perfil = T.user_profiles.find((x) => x.id === yo)
      const nueva = !T.adviento_casillas.some((c) => c.user_id === yo && c.anio === p.year && c.dia === d)
      let xp = 0
      if (nueva) { T.adviento_casillas.push({ user_id: yo, anio: p.year, dia: d, abierta_at: new Date().toISOString() }); xp = 10; if (perfil) perfil.total_xp = (Number(perfil.total_xp) || 0) + 10 }
      const abiertas = T.adviento_casillas.filter((c) => c.user_id === yo && c.anio === p.year).length
      let logro = null
      const id = `adviento_${p.year}`
      const def = T.achievement_definitions.find((x) => x.id === id)
      if (abiertas >= 24 && def && perfil && !(perfil.achievements || []).includes(id)) {
        perfil.achievements = [...(perfil.achievements || []), id]
        perfil.total_xp = (Number(perfil.total_xp) || 0) + (Number(def.xp_reward) || 0)
        xp += Number(def.xp_reward) || 0
        logro = id
      }
      return { data: { nueva, xp, abiertas, logro, total_xp: perfil?.total_xp ?? null }, error: null }
    }
    if (nombre === 'logros_reparto') {
      const total = T.user_profiles.length
      return { data: T.achievement_definitions.map((d) => ({ id: d.id, personas: T.user_profiles.filter((p) => (p.achievements || []).includes(d.id)).length, total })), error: null }
    }
    if (nombre === 'admin_logro_dar' || nombre === 'admin_logro_quitar') {
      const yo = typeof window !== 'undefined' ? window.__FAKE_SESSION__ : null
      if (!T.user_profiles.find((p) => p.id === yo)?.is_admin) return { data: null, error: { code: 'P0001', message: 'solo el equipo puede dar logros' } }
      const p = T.user_profiles.find((x) => x.id === args.p_usuario)
      if (!p) return { data: null, error: { code: 'P0001', message: 'esa persona no existe' } }
      const def = T.achievement_definitions.find((d) => d.id === args.p_logro)
      const xp = Math.max(0, Number(def?.xp_reward) || 0)
      const tiene = (p.achievements || []).includes(args.p_logro)
      const dar = nombre === 'admin_logro_dar'
      if (dar ? tiene : !tiene) return { data: { ok: true, ya: true }, error: null }
      if (dar && !def) return { data: null, error: { code: 'P0001', message: 'ese logro no existe' } }
      p.achievements = dar ? [...(p.achievements || []), args.p_logro] : p.achievements.filter((x) => x !== args.p_logro)
      p.total_xp = Math.max(0, (Number(p.total_xp) || 0) + (dar ? xp : -xp))
      if (!dar && p.showcase_achievement === args.p_logro) p.showcase_achievement = null
      T.logros_a_mano.push({ id: T.logros_a_mano.length + 1, user_id: p.id, logro_id: args.p_logro, accion: dar ? 'dar' : 'quitar', motivo: args.p_motivo || null, por: yo, created_at: new Date().toISOString() })
      if (dar) T.user_notifications.push({ id: `n-logro-${T.user_notifications.length + 1}`, recipient_id: p.id, type: 'logro', title: `Tienes un logro nuevo: ${def.title}`, body: args.p_motivo || null, link: '/perfil?ver=logros', created_at: new Date().toISOString() })
      return { data: { ok: true, xp }, error: null }
    }
    // 1152: cuántas cartas distintas tienes de cada set, CALCULADO de las
    // tablas como en Postgres (la de verdad se prueba contra PostgreSQL).
    if (nombre === 'coleccion_por_set') {
      if (typeof window !== 'undefined' && window.__SIN_1152__) return { data: null, error: { code: 'PGRST202', message: 'Could not find the function public.coleccion_por_set' } }
      const yo = typeof window !== 'undefined' ? window.__FAKE_SESSION__ : null
      const mercado = args.p_market || 'WEST'
      const porSet = new Map()
      for (const l of T.user_collection || []) {
        if (l.user_id !== yo || (l.market || 'WEST') !== mercado) continue
        const c = (T.tcg_cards || []).find((x) => x.id === l.card_id && (x.market || 'WEST') === mercado)
        if (!c?.set_id) continue
        if (!porSet.has(c.set_id)) porSet.set(c.set_id, new Set())
        porSet.get(c.set_id).add(l.card_id)
      }
      return { data: [...porSet].map(([set_id, ids]) => ({ set_id, distintas: ids.size })), error: null }
    }
    // 1120: un aviso en la campanita de todas las cuentas (menos a quien lo apagó).
    if (nombre === 'admin_aviso_campanita') {
      if (typeof window !== 'undefined' && window.__SIN_1120__) return { data: null, error: { code: 'PGRST202', message: 'Could not find the function public.admin_aviso_campanita' } }
      const yo = typeof window !== 'undefined' ? window.__FAKE_SESSION__ : null
      if (!T.user_profiles.find((p) => p.id === yo)?.is_admin) return { data: null, error: { code: 'P0001', message: 'solo el equipo puede avisar a todo el mundo' } }
      const titulo = String(args.p_titulo || '').trim().slice(0, 200)
      const enlace = String(args.p_enlace || '').trim() || null
      if (!titulo) return { data: null, error: { code: 'P0001', message: 'el aviso necesita un texto' } }
      if (enlace && !/^(\/[^/]|\/$|https:\/\/)/.test(enlace)) return { data: null, error: { code: 'P0001', message: 'el enlace tiene que empezar por / o por https://' } }
      const hora = Date.now() - 3600000
      if (T.avisos_enviados.some((a) => a.titulo === titulo && (a.enlace || '') === (enlace || '') && +new Date(a.created_at) > hora)) return { data: { ok: true, ya: true, personas: 0 }, error: null }
      const para = T.user_profiles.filter((p) => !(p.notification_prefs_disabled || []).includes('aviso_equipo'))
      const ahora = new Date().toISOString()
      for (const p of para) T.user_notifications.push({ id: `n-aviso-${T.user_notifications.length + 1}`, recipient_id: p.id, type: 'aviso_equipo', title: titulo, body: args.p_cuerpo || null, link: enlace, read_at: null, created_at: ahora })
      T.avisos_enviados.push({ id: `av-${T.avisos_enviados.length + 1}`, titulo, cuerpo: args.p_cuerpo || null, enlace, personas: para.length, por: yo, created_at: ahora })
      return { data: { ok: true, personas: para.length }, error: null }
    }
    // 1122: una prueba de un correo a la cola, para quien la pide.
    if (nombre === 'admin_correo_prueba') {
      if (typeof window !== 'undefined' && window.__SIN_1122__) return { data: null, error: { code: 'PGRST202', message: 'Could not find the function public.admin_correo_prueba' } }
      const yo = typeof window !== 'undefined' ? window.__FAKE_SESSION__ || 'admin-1' : null
      if (!T.user_profiles.find((p) => p.id === yo)?.is_admin) return { data: null, error: { code: 'P0001', message: 'solo el equipo puede mandarse pruebas' } }
      T.email_outbox.push({ id: `eo-${T.email_outbox.length + 1}`, recipient_id: yo, type: args.p_tipo, subject: args.p_asunto, preview: args.p_cita || null, link: args.p_enlace || null, thread_key: `prueba:${T.email_outbox.length + 1}`, status: 'pending', created_at: new Date().toISOString() })
      return { data: { ok: true }, error: null }
    }
    // 1121: moderar con motivo y duración; lo vencido se levanta.
    if (nombre === 'admin_moderar' || nombre === 'admin_moderar_quitar' || nombre === 'moderacion_al_dia') {
      if (typeof window !== 'undefined' && window.__SIN_1121__) return { data: null, error: { code: 'PGRST202', message: `Could not find the function public.${nombre}` } }
      const ahora = new Date()
      const col = (que) => (que === 'baneo' ? 'is_banned' : 'is_muted')
      if (nombre === 'moderacion_al_dia') {
        const vencidas = T.moderaciones.filter((m) => !m.quitada_at && m.hasta && new Date(m.hasta) <= ahora)
        for (const m of vencidas) m.quitada_at = ahora.toISOString()
        for (const m of vencidas) {
          const sigue = T.moderaciones.some((x) => x.user_id === m.user_id && x.que === m.que && !x.quitada_at)
          const p = T.user_profiles.find((x) => x.id === m.user_id)
          if (p && !sigue) p[col(m.que)] = false
        }
        return { data: vencidas.length, error: null }
      }
      const yo = typeof window !== 'undefined' ? window.__FAKE_SESSION__ || 'admin-1' : null
      if (!T.user_profiles.find((p) => p.id === yo)?.is_admin) return { data: null, error: { code: 'P0001', message: 'solo el equipo puede moderar' } }
      if (args.p_usuario === yo) return { data: null, error: { code: 'P0001', message: 'a ti no' } }
      const p = T.user_profiles.find((x) => x.id === args.p_usuario)
      if (!p) return { data: null, error: { code: 'P0001', message: 'esa persona no existe' } }
      for (const m of T.moderaciones) if (m.user_id === p.id && m.que === args.p_que && !m.quitada_at) { m.quitada_at = ahora.toISOString(); m.quitada_por = yo }
      if (nombre === 'admin_moderar_quitar') {
        p[col(args.p_que)] = false
        return { data: { ok: true }, error: null }
      }
      const hasta = args.p_dias > 0 ? new Date(+ahora + args.p_dias * 86400000).toISOString() : null
      T.moderaciones.push({ id: `mod-${T.moderaciones.length + 1}`, user_id: p.id, que: args.p_que, motivo: args.p_motivo || null, hasta, por: yo, created_at: ahora.toISOString(), quitada_at: null })
      p[col(args.p_que)] = true
      return { data: { ok: true, hasta }, error: null }
    }
    if (nombre === 'idiomas_de_set' || nombre === 'idiomas_de_set_calculados') {
      const mapa = (typeof window !== 'undefined' && window.__FAKE_IDIOMAS_SET__) || null
      if (!mapa) return { data: null, error: { code: 'PGRST202', message: `Could not find the function public.${nombre}` } }
      const calc = mapa[args.p_set] || []
      if (nombre === 'idiomas_de_set_calculados') return { data: calc, error: null }
      const mano = T.tcg_set_idiomas_mano.filter((f) => f.set_id === args.p_set && (f.market || 'WEST') === (args.p_market || 'WEST'))
      const todos = [...new Set([...calc, ...mano.filter((f) => f.hay).map((f) => f.idioma)])].filter((x) => !mano.some((f) => !f.hay && f.idioma === x)).sort()
      return { data: todos, error: null }
    }
    if (nombre === 'catalogo_idioma_de_set' || nombre === 'catalogo_version_de_idioma') {
      const perfil = T.user_profiles.find((x) => x.id === sesion?.user?.id) || {}
      if (!perfil.is_admin) return { data: null, error: { code: '42501', message: 'Solo el admin corrige el catálogo.' } }
      const mk = args.p_market || 'WEST'
      if (nombre === 'catalogo_idioma_de_set') {
        T.tcg_set_idiomas_mano = T.tcg_set_idiomas_mano.filter((f) => !(f.set_id === args.p_set && (f.market || 'WEST') === mk && f.idioma === args.p_idioma))
        if (args.p_hay !== null && args.p_hay !== undefined) T.tcg_set_idiomas_mano.push({ set_id: args.p_set, market: mk, idioma: args.p_idioma, hay: args.p_hay })
        return { data: { ok: true }, error: null }
      }
      // 958: con `p_carta`, lo de esa carta (se guardan el sí y el no).
      const carta = String(args.p_carta || '').trim()
      T.tcg_version_idioma = T.tcg_version_idioma.filter((f) => !(f.set_id === args.p_set && (f.market || 'WEST') === mk && (f.card_id || '') === carta && f.variante === args.p_variante && f.idioma === args.p_idioma))
      const guarda = carta ? args.p_hay === true || args.p_hay === false : args.p_hay === false
      if (guarda) T.tcg_version_idioma.push({ set_id: args.p_set, market: mk, card_id: carta, variante: args.p_variante, idioma: args.p_idioma, hay: args.p_hay })
      return { data: { ok: true }, error: null }
    }
    if (nombre === 'torneos_tablon_escribir') {
      const yo = sesion?.user?.id || null
      if (!yo) return { data: null, error: { code: '28000', message: 'Hace falta iniciar sesión.' } }
      const t = T.tournaments.find((x) => x.id === args.p_torneo)
      if (!t) return { data: null, error: { code: 'P0002', message: 'Ese torneo no existe.' } }
      const perfil = T.user_profiles.find((p) => p.id === yo) || {}
      const mando = perfil.is_admin || perfil.is_tournament_admin || t.admin_id === yo
      const juez = T.judge_applications.some((j) => j.tournament_id === t.id && j.user_id === yo && j.status === 'approved')
      if (!mando && !juez) return { data: null, error: { code: '42501', message: 'Solo quien lleva el torneo y sus jueces escriben en el tablón.' } }
      const texto = String(args.p_texto || '').trim()
      if (!texto || texto.length > 500) return { data: null, error: { code: '22023', message: 'Un aviso tiene entre 1 y 500 letras.' } }
      const fila = { id: `aviso-nuevo-${T.tournament_updates.length + 1}`, tournament_id: t.id, author_id: args.p_auto ? null : yo, kind: args.p_auto ? 'auto' : 'aviso', body: texto, created_at: new Date().toISOString() }
      T.tournament_updates.push(fila)
      if (args.p_avisar && !args.p_auto) {
        for (const r of T.tournament_registrations.filter((x) => x.tournament_id === t.id && x.status === 'active' && x.user_id !== yo)) {
          const p = T.user_profiles.find((x) => x.id === r.user_id) || {}
          if ((p.notification_prefs_disabled || []).includes('torneo_aviso')) continue
          T.user_notifications.push({ id: `notif-tablon-${T.user_notifications.length + 1}`, recipient_id: r.user_id, type: 'torneo_aviso', title: `Aviso del torneo — ${t.name}`, body: texto, link: `/torneo?slug=${t.slug}`, read_at: null, created_at: new Date().toISOString() })
        }
      }
      return { data: fila.id, error: null }
    }
    // El catálogo corregible (885): las tres funciones de la base, con la
    // misma regla (solo el admin, solo las columnas de la lista) y la misma
    // forma de escribir: la fila se toca y la corrección se apunta aparte.
    // Las versiones a mano (934), con las reglas de la base: solo el admin,
    // nombre obligatorio y no el de una de siempre, id negativo sin el de
    // TCGGO, y no se borra la que alguien tiene.
    const quienTieneCarta = (id) => {
      const lineas = (T.user_collection || []).filter((l) => l.card_id === id)
      return {
        personas: new Set(lineas.map((l) => l.user_id)).size,
        copias: lineas.reduce((n, l) => n + (Number(l.cantidad) || 0), 0),
        deseos: (T.user_wants || []).filter((w) => w.card_id === id).length,
        albumes: (T.user_albums || []).filter((a) => (a.cartas || []).some((e) => e?.id === id)).length,
        avisos: (T.user_price_alerts || []).filter((x) => x.card_id === id).length,
        vitrina: (T.user_showcase || []).filter((x) => x.card_id === id).length,
      }
    }
    // Versiones a muchas cartas de una vez (949), con las reglas de la base:
    // solo el admin, etiquetas sin repetir (sin caja), solo filas de edición
    // al quitar, la Unlimited con el producto de la carta y las copias
    // «normal»/«holo» a Unlimited con `p_mover`.
    if (nombre === 'catalogo_versiones_lote') {
      const yo = sesion?.user?.id || null
      const perfil = T.user_profiles.find((p) => p.id === yo) || {}
      if (!yo || !perfil.is_admin) return { data: null, error: { code: '42501', message: 'Solo el admin corrige el catálogo.' } }
      T.tcg_card_versions ||= []
      const etiquetas = []
      for (const t of args.p_etiquetas || []) { const e = String(t || '').trim(); if (e && !etiquetas.some((x) => x.toLowerCase() === e.toLowerCase())) etiquetas.push(e) }
      if (!etiquetas.length) return { data: null, error: { code: '22023', message: 'Elige al menos una versión.' } }
      const ids = [...new Set((args.p_cartas || []).filter(Boolean))]
      if (!ids.length) return { data: null, error: { code: '22023', message: 'No hay ninguna carta elegida.' } }
      const cartasL = (T.tcg_cards || []).filter((c) => (c.market || 'WEST') === args.p_market && ids.includes(c.id))
      if (!cartasL.length) return { data: null, error: { code: 'P0002', message: 'Ninguna de esas cartas existe en ese catálogo.' } }
      const bajas = etiquetas.map((e) => e.toLowerCase())
      const esEd = (v, c) => v.card_id === c.id && (v.market || 'WEST') === args.p_market && v.origen === 'edicion'
      if (args.p_quitar) {
        const antes = T.tcg_card_versions.length
        T.tcg_card_versions = T.tcg_card_versions.filter((v) => !(cartasL.some((c) => esEd(v, c)) && bajas.includes(String(v.etiqueta).toLowerCase())))
        return { data: { cartas: cartasL.length, quitadas: antes - T.tcg_card_versions.length }, error: null }
      }
      let nuevas = 0, ya = 0, copias = 0
      for (const c of [...cartasL].sort((x, y) => (x.id < y.id ? -1 : 1))) {
        for (const e of etiquetas) {
          if (T.tcg_card_versions.some((v) => esEd(v, c) && String(v.etiqueta).toLowerCase() === e.toLowerCase())) { ya++; continue }
          const id = Math.min(0, ...T.tcg_card_versions.map((x) => x.tcggo_id)) - 1
          T.tcg_card_versions.push({ tcggo_id: id, market: args.p_market, card_id: c.id, set_id: c.set_id, nombre: c.name, etiqueta: e, clase: 'impresion', cm_id_product: e.toLowerCase() === 'unlimited' ? c.cm_id_product_propio ?? null : null, origen: 'edicion', actualizado_at: new Date().toISOString() })
          nuevas++
        }
      }
      if (args.p_mover && bajas.includes('unlimited')) {
        for (const l of T.user_collection || []) if (ids.includes(l.card_id) && (l.market || 'WEST') === args.p_market && ['normal', 'holo'].includes(l.variante || 'normal')) { l.variante = 'unlimited'; copias++ }
      }
      return { data: { cartas: cartasL.length, nuevas, ya, copias }, error: null }
    }
    // Pasar una colección a mano al otro catálogo (1749).
    if (nombre === 'catalogo_cambiar_de_catalogo') {
      if (window.__SIN_1749__) return { data: null, error: { code: 'PGRST202', message: 'Could not find the function' } }
      const s = T.tcg_sets.find((x) => x.id === args.p_set && (x.market || 'WEST') === args.p_market)
      if (s?.origen !== 'mano') return { data: null, error: { code: '22023', message: 'Solo se cambian de catálogo las colecciones hechas a mano' } }
      const ids = T.tcg_cards.filter((c) => c.set_id === s.id && (c.market || 'WEST') === args.p_market).map((c) => c.id)
      s.market = args.p_destino; s.serie_id = args.p_serie || null
      for (const t of ['tcg_cards', 'tcg_card_versions', 'user_collection']) for (const x of T[t] || []) if (ids.includes(t === 'tcg_cards' ? x.id : x.card_id)) x.market = args.p_destino
      return { data: { cartas: ids.length, copias: 0 }, error: null }
    }
    // Quién usa la app (1754).
    if (nombre === 'panel_de_la_app' || nombre === 'panel_de_la_app_correos') {
      if (window.__SIN_1754__) return { data: null, error: { code: 'PGRST202', message: `Could not find the function public.${nombre}` } }
      if (nombre === 'panel_de_la_app') return { data: window.__FAKE_APP__ || [], error: null }
      return { data: args.p_correos.map((c) => ({ correo: c, user_id: null, ...(window.__FAKE_TESTERS__ || {})[c] })), error: null }
    }
    // Los productos a mano (1753).
    if (['catalogo_productos_mesa', 'catalogo_guardar_productos'].includes(nombre)) {
      const mal = (code, message) => ({ data: null, error: { code, message } })
      if (typeof window !== 'undefined' && window.__SIN_1753__) return mal('PGRST202', `Could not find the function public.${nombre}`)
      if (!(T.user_profiles.find((p) => p.id === (sesion?.user?.id || null)) || {}).is_admin) return mal('42501', 'Solo el admin corrige el catálogo.')
      T.__corregidos ||= {}
      const quien = (id) => new Set([...(T.user_products || []).filter((x) => x.product_id === id).map((x) => x.user_id), ...(T.tienda_stock || []).filter((x) => x.product_id === id).map((x) => x.tienda_id)]).size
      if (nombre === 'catalogo_productos_mesa') return { data: { gente: Object.fromEntries(args.p_ids.filter(quien).map((id) => [id, quien(id)])), corregido: Object.fromEntries(args.p_ids.filter((id) => T.__corregidos[id]).map((id) => [id, T.__corregidos[id]])) }, error: null }
      const set = args.p_set ? T.tcg_sets.find((s) => s.id === args.p_set) : null
      const r = { nuevos: 0, cambiados: 0, borrados: 0, ids: [] }
      for (const x of args.p_datos) if (x.borrar && quien(x.id) && !x.pasa_a) return mal('23503', 'Lo tiene alguien: di a qué producto pasa lo suyo.')
      for (const x of args.p_datos) {
        let id = x.id
        if (x.nueva) {
          if (set && !set.tcggo_id) set.tcggo_id = -(T.__ep = (T.__ep || 1) + 1)
          id = T.__prod = (T.__prod || 2000000000) + 1
          T.tcg_products.push({ id, episode_id: set ? set.tcggo_id : -1, market: args.p_market, lang: args.p_market === 'JP' ? 'ja' : 'en', tipo: 'otro', image: null, cm_lowest: null, origen: 'mano', ...x.campos }); r.nuevos++
        } else if (x.borrar) { T.tcg_products = T.tcg_products.filter((p) => p.id !== id); for (const l of T.user_products || []) if (l.product_id === id) l.product_id = x.pasa_a; r.borrados++; continue }
        else { const p = T.tcg_products.find((y) => y.id === id); Object.assign(p, x.campos); if (p.origen !== 'mano') T.__corregidos[id] = Object.keys(x.campos || {}); if (x.mover_a) p.episode_id = T.tcg_sets.find((s) => s.id === x.mover_a).tcggo_id; r.cambiados++ }
        if (x.contenido) T.tcg_product_contenido = (T.tcg_product_contenido || []).filter((c) => c.product_id !== id).concat(x.contenido.map((c) => { const p = T.tcg_products.find((y) => y.id === c.id); return { product_id: id, contenido_tipo: c.tipo, contenido_id: c.id, cantidad: c.cantidad, nombre: p?.name || 'Carta', image: p?.image || null, cm_lowest: p?.cm_lowest ?? null } }))
        r.ids.push(id)
      }
      return { data: r, error: null }
    }
    // La mesa de cartas (1748), con las reglas de la base: quitar una de TCGGO
    // la esconde, una nuestra se borra, y si algo falla no entra nada.
    if (['catalogo_mesa', 'catalogo_conoce', 'catalogo_guardar_mesa'].includes(nombre)) {
      const mal = (code, message) => ({ data: null, error: { code, message } })
      if (typeof window !== 'undefined' && window.__SIN_1748__) return mal('PGRST202', `Could not find the function public.${nombre}`)
      const perfil = T.user_profiles.find((p) => p.id === (sesion?.user?.id || null)) || {}
      if (!perfil.is_admin) return mal('42501', 'Solo el admin corrige el catálogo.')
      const { varianteDeEtiqueta: idDe } = await import('/js/mi-coleccion/variantes.js')
      const M = args.p_market
      const plano = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '')
      if (nombre === 'catalogo_mesa') {
        const ids = (T.tcg_cards || []).filter((c) => c.set_id === args.p_set && (c.market || 'WEST') === M).map((c) => c.id)
        const por = new Map()
        for (const l of T.user_collection || []) if (ids.includes(l.card_id)) { const k = `${l.card_id}|${l.variante || 'normal'}`; const x = por.get(k) || { card_id: l.card_id, variante: l.variante || 'normal', gente: new Set(), copias: 0 }; x.gente.add(l.user_id); x.copias += Number(l.cantidad) || 0; por.set(k, x) }
        return { data: { copias: [...por.values()].map(({ gente, ...x }) => ({ ...x, personas: gente.size })), apuntadas: [...new Set([...(T.user_collection || []), ...(T.user_wants || [])].map((l) => l.card_id).filter((id) => ids.includes(id)))] }, error: null }
      }
      if (nombre === 'catalogo_conoce') {
        const data = {}
        for (const n of args.p_nombres || []) {
          const todas = (T.tcg_cards || []).filter((c) => [c.name, c.name_en, c.name_es].some((x) => plano(x) && plano(x) === plano(n)))
          const c = todas.find((x) => x.types?.length || x.trainer_type || x.category === 'Energy')
          if (c) data[n] = { category: c.category, types: c.types || undefined, trainer_type: c.trainer_type || undefined, dex_ids: c.dex_ids || undefined, name_en: c.name_en || c.name, name_ja: todas.find((x) => x.market === 'JP' && /[ぁ-ヿ一-龯]/.test(x.name))?.name }
        }
        return { data, error: null }
      }
      const d = args.p_datos || {}
      const foto = JSON.stringify([T.tcg_sets, T.tcg_cards, T.tcg_card_versions || [], T.user_collection, T.tcg_correcciones])
      const cuenta = { nuevas: 0, cambiadas: 0, borradas: 0, copias: 0 }
      const pedir = async (n, a) => { const r = await supabase.rpc(n, a); if (r.error) throw r.error; return r.data }
      try {
        if (d.set?.crear) { if (T.tcg_sets.some((s) => s.id === args.p_set && (s.market || 'WEST') === M)) throw { code: '23505', message: `Ya hay una colección «${args.p_set}» en este catálogo.` }; await pedir('catalogo_corregir', { p_tabla: 'tcg_sets', p_id: args.p_set, p_market: M, p_cambios: d.set.campos, p_crear: true }) }
        else if (Object.keys(d.set?.campos || {}).length) await pedir('catalogo_corregir', { p_tabla: 'tcg_sets', p_id: args.p_set, p_market: M, p_cambios: d.set.campos })
        T.tcg_card_versions ||= []
        for (const x of d.cartas || []) {
          if (x.nueva) { if (T.tcg_cards.some((c) => c.id === x.id)) throw { code: '23505', message: `Ya hay una carta con el id ${x.id}.` }; await pedir('catalogo_corregir', { p_tabla: 'tcg_cards', p_id: x.id, p_market: M, p_cambios: { ...x.campos, set_id: args.p_set }, p_crear: true }); cuenta.nuevas++ }
          else if (x.borrar) { await pedir('catalogo_borrar_carta', { p_id: x.id, p_market: M }); cuenta.borradas++; continue }
          else { if (x.campos) await pedir('catalogo_corregir', { p_tabla: 'tcg_cards', p_id: x.id, p_market: M, p_cambios: x.campos }); cuenta.cambiadas++ }
          if (!x.versiones) continue
          const quiere = x.versiones.map((v) => idDe(v.etiqueta))
          if (!quiere.length) throw { code: '22023', message: `La carta ${x.id} se queda sin ninguna versión.` }
          const suyas = () => T.tcg_card_versions.filter((v) => v.card_id === x.id && !v.quitada)
          T.tcg_card_versions = T.tcg_card_versions.filter((v) => !(v.card_id === x.id && ['edicion', 'mano'].includes(v.origen) && v.tcggo_id < 0 && !quiere.includes(idDe(v.etiqueta))))
          // La base las esconde con `quitada`; aquí, donde la RLS no existe, se van.
          T.tcg_card_versions = T.tcg_card_versions.filter((v) => !(v.card_id === x.id && v.origen !== 'foto' && !(v.origen == null && v.etiqueta === 'Standard') && !quiere.includes(idDe(v.etiqueta))))
          const meter = (v, origen, clase) => T.tcg_card_versions.push({ tcggo_id: Math.min(0, ...T.tcg_card_versions.map((y) => y.tcggo_id)) - 1, market: M, card_id: x.id, set_id: args.p_set, etiqueta: v.etiqueta, clase, salio_en: v.salio_en || null, origen })
          for (const v of x.versiones) {
            const id = idDe(v.etiqueta)
            const clasica = ['normal', 'holo', 'reverse', 'primera', 'unlimited', 'shadowless'].includes(id)
            if (suyas().some((y) => idDe(y.etiqueta) === id && y.origen !== 'foto' && (y.origen === 'edicion' || !['normal', 'holo'].includes(id)))) continue
            meter(v, clasica ? 'edicion' : 'mano', clasica ? 'impresion' : v.clase || 'adicional')
          }
          if (!suyas().some((y) => y.origen === 'edicion')) { const y = suyas().find((z) => quiere.includes(idDe(z.etiqueta))); meter(y, 'edicion', y.clase) }
          for (const m of x.mover || []) for (const l of T.user_collection || []) if (l.card_id === x.id && (l.variante || 'normal') === m.de) { l.variante = m.a; cuenta.copias++ }
        }
        return { data: cuenta, error: null }
      } catch (e) {
        ;[T.tcg_sets, T.tcg_cards, T.tcg_card_versions, T.user_collection, T.tcg_correcciones] = JSON.parse(foto)
        return mal(e.code || 'XX000', e.message || String(e))
      }
    }
    // Las repetidas (987): la lista la CALCULA la base (se prueba contra
    // PostgreSQL de verdad); aquí la da la prueba en __FAKE_REPETIDAS__, y
    // resolver la quita de su grupo y la apunta en «hechas», como la base.
    if (nombre === 'catalogo_posibles_repetidas' || nombre === 'catalogo_repetida_resolver' || nombre === 'catalogo_repetida_deshacer' || nombre === 'catalogo_repetidas_distintas') {
      const yo = sesion?.user?.id || null
      const perfil = T.user_profiles.find((p) => p.id === yo) || {}
      if (!yo || !perfil.is_admin) return { data: null, error: { code: '42501', message: 'Solo el admin corrige el catálogo.' } }
      const R = (typeof window !== 'undefined' && window.__FAKE_REPETIDAS__) || null
      if (!R) return { data: null, error: { code: 'PGRST202', message: `Could not find the function public.${nombre}` } }
      R.hechas ||= []
      R.distintas ||= []
      const clave = (g) => `${g.market}|${g.set_id}|${g.numero}|${g.nombre}`
      if (nombre === 'catalogo_posibles_repetidas') {
        const grupos = R.grupos.filter((g) => g.market === (args.p_market || g.market) && !R.distintas.some((d) => clave(d) === clave(g)))
        return { data: { total: grupos.length, grupos: JSON.parse(JSON.stringify(grupos)), hechas: R.hechas.filter((h) => !h.deshecha), distintas: R.distintas }, error: null }
      }
      if (nombre === 'catalogo_repetida_resolver') {
        const g = R.grupos.find((x) => x.cartas.some((c) => c.id === args.p_carta) && x.cartas.some((c) => c.id === args.p_destino))
        if (!g) return { data: null, error: { code: 'P0002', message: 'No existe la carta.' } }
        const carta = g.cartas.find((c) => c.id === args.p_carta)
        g.cartas = g.cartas.filter((c) => c.id !== args.p_carta)
        if (g.cartas.length < 2) R.grupos = R.grupos.filter((x) => x !== g)
        const id = R.hechas.length + 1
        R.hechas.unshift({ id, market: args.p_market, carta: args.p_carta, destino: args.p_destino, decision: args.p_decision, etiqueta: args.p_etiqueta, nombre: carta.name, hecha_at: new Date().toISOString(), _g: g, _c: carta })
        return { data: { hecha: id, version: -1, creada: true }, error: null }
      }
      if (nombre === 'catalogo_repetida_deshacer') {
        const h = R.hechas.find((x) => x.id === args.p_hecha && !x.deshecha)
        if (!h) return { data: null, error: { code: '22023', message: 'Eso ya se deshizo.' } }
        h.deshecha = true
        h._g.cartas.push(h._c)
        if (!R.grupos.includes(h._g)) R.grupos.push(h._g)
        return { data: { carta: h.carta, version_quitada: true }, error: null }
      }
      if (args.p_quitar) R.distintas = R.distintas.filter((d) => !(d.market === args.p_market && d.set_id === args.p_set && d.numero === args.p_numero && d.nombre === args.p_nombre))
      else R.distintas.push({ market: args.p_market, set_id: args.p_set, numero: args.p_numero, nombre: args.p_nombre, ids: args.p_ids, creado_at: new Date().toISOString() })
      return { data: true, error: null }
    }
    if (nombre === 'catalogo_quien_tiene_carta' || nombre === 'catalogo_version_mano' || nombre === 'catalogo_borrar_version_mano' || nombre === 'catalogo_version_foto') {
      const yo = sesion?.user?.id || null
      const perfil = T.user_profiles.find((p) => p.id === yo) || {}
      if (!yo || !perfil.is_admin) return { data: null, error: { code: '42501', message: 'Solo el admin corrige el catálogo.' } }
      T.tcg_card_versions ||= []
      if (nombre === 'catalogo_quien_tiene_carta') return { data: quienTieneCarta(args.p_id), error: null }
      const idDe = (e) => String(e || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40)
      // La foto de una versión (935), con la regla de la base: en la fila de
      // esa versión (la que ya tenga foto, o la de edición) o, si es una de
      // siempre sin fila, en una nueva «foto»; sin foto, esa fila se va.
      if (nombre === 'catalogo_version_foto') {
        const CLAS = { 'reverse-holo': 'reverse', reverse: 'reverse', 'reverse-holofoil': 'reverse', holo: 'holo', holofoil: 'holo', standard: 'normal', normal: 'normal', '1st-edition': 'primera', 'first-edition': 'primera' }
        const idV = (e) => { const x = idDe(e); return x ? CLAS[x] || x : 'reverse' }
        const carta = (T.tcg_cards || []).find((c) => c.id === args.p_card_id && (c.market || 'WEST') === args.p_market)
        if (!carta) return { data: null, error: { code: 'P0002', message: 'No existe la carta.' } }
        const imagen = String(args.p_imagen || '').trim() || null
        const filas = T.tcg_card_versions.filter((v) => v.card_id === carta.id && idV(v.etiqueta) === args.p_variante)
        const fila = filas.find((v) => v.imagen) || filas.find((v) => v.origen === 'edicion') || filas[0]
        if (!fila) {
          if (!imagen) return { data: null, error: null }
          const NOMBRES = { normal: 'Normal', holo: 'Holo', reverse: 'Reverse Holo', primera: '1st Edition' }
          const nueva = { tcggo_id: Math.min(0, ...T.tcg_card_versions.map((x) => x.tcggo_id)) - 1, market: args.p_market, card_id: carta.id, set_id: carta.set_id, nombre: carta.name, etiqueta: NOMBRES[args.p_variante] || args.p_variante, imagen, origen: 'foto', actualizado_at: new Date().toISOString() }
          T.tcg_card_versions.push(nueva)
          return { data: { ...nueva }, error: null }
        }
        if (!imagen && fila.origen === 'foto') { T.tcg_card_versions = T.tcg_card_versions.filter((x) => x !== fila); return { data: null, error: null } }
        fila.imagen = imagen
        return { data: { ...fila }, error: null }
      }
      if (nombre === 'catalogo_borrar_version_mano') {
        const v = T.tcg_card_versions.find((x) => x.tcggo_id === args.p_tcggo_id)
        if (!v) return { data: null, error: { code: 'P0002', message: 'Esa versión no existe.' } }
        if (v.origen !== 'mano') return { data: null, error: { code: '42501', message: 'Solo se borran las versiones hechas a mano; las de TCGGO las trae su pasada.' } }
        const copias = (T.user_collection || []).filter((l) => l.card_id === v.card_id && l.variante === idDe(v.etiqueta)).reduce((n, l) => n + (Number(l.cantidad) || 0), 0)
        if (copias) return { data: null, error: { code: '23503', message: `Hay ${copias} copias apuntadas en esa versión: no se borra.` } }
        T.tcg_card_versions = T.tcg_card_versions.filter((x) => x !== v)
        return { data: true, error: null }
      }
      const carta = (T.tcg_cards || []).find((c) => c.id === args.p_card_id && (c.market || 'WEST') === args.p_market)
      if (!carta) return { data: null, error: { code: 'P0002', message: 'No existe la carta.' } }
      const d = args.p_datos || {}
      const etiqueta = String(d.etiqueta || '').trim()
      if (!etiqueta) return { data: null, error: { code: '22023', message: 'La versión necesita un nombre.' } }
      if (['normal', 'reverse', 'holo', 'primera', 'reverse-holo', 'standard', '1st-edition', 'first-edition'].includes(idDe(etiqueta))) return { data: null, error: { code: '22023', message: 'Ese nombre es el de una versión de siempre.' } }
      const nada = (x) => (x === undefined || x === null || String(x).trim() === '' ? null : String(x).trim())
      const campos = { numero: nada(d.numero), etiqueta, icono: nada(d.icono), imagen: nada(d.imagen), salio_en: nada(d.salio_en), lanzamiento: nada(d.lanzamiento), clase: nada(d.clase) || 'adicional', link_cm: nada(d.link_cm), cm_id_product: nada(d.cm_id_product) ? Number(d.cm_id_product) : null }
      const nuevo = nada(d.tcggo_id) ? Number(d.tcggo_id) : null
      if (args.p_tcggo_id == null) {
        // La secuencia de la base no repite; aquí, la siguiente a la más
        // baja que haya (las sembradas por la prueba incluidas).
        const id = nuevo ?? Math.min(0, ...T.tcg_card_versions.map((x) => x.tcggo_id)) - 1
        if (T.tcg_card_versions.some((x) => x.tcggo_id === id)) return { data: null, error: { code: '23505', message: `Ya hay una versión con el id ${id}.` } }
        const fila = { tcggo_id: id, market: args.p_market, card_id: carta.id, set_id: carta.set_id, nombre: carta.name, origen: 'mano', actualizado_at: new Date().toISOString(), ...campos }
        T.tcg_card_versions.push(fila)
        return { data: { ...fila }, error: null }
      }
      const fila = T.tcg_card_versions.find((x) => x.tcggo_id === args.p_tcggo_id && x.card_id === carta.id && x.origen === 'mano')
      if (!fila) return { data: null, error: { code: 'P0002', message: 'Esa versión no es de esta carta o no está hecha a mano.' } }
      const vieja = idDe(fila.etiqueta)
      Object.assign(fila, campos, { tcggo_id: nuevo ?? fila.tcggo_id, actualizado_at: new Date().toISOString() })
      if (vieja !== idDe(etiqueta)) for (const l of T.user_collection || []) if (l.card_id === carta.id && l.variante === vieja) l.variante = idDe(etiqueta)
      return { data: { ...fila }, error: null }
    }
    if (nombre === 'catalogo_corregir' || nombre === 'catalogo_descorregir' || nombre === 'catalogo_borrar_carta') {
      const yo = sesion?.user?.id || null
      const perfil = T.user_profiles.find((p) => p.id === yo) || {}
      if (!yo || !perfil.is_admin) return { data: null, error: { code: '42501', message: 'Solo el admin corrige el catálogo.' } }
      const tabla = nombre === 'catalogo_borrar_carta' ? 'tcg_cards' : args.p_tabla
      const filas = T[tabla] || []
      const fila = filas.find((f) => f.id === args.p_id && (f.market || 'WEST') === args.p_market)
      // Desde la 934, cualquier carta: lo apuntado pasa antes a `p_destino`, y
      // una de las APIs deja su lápida (la de supabase-migration-934).
      if (nombre === 'catalogo_borrar_carta') {
        if (!fila) return { data: null, error: { code: 'P0002', message: 'Esa carta no existe.' } }
        const quien = quienTieneCarta(fila.id)
        const apuntada = quien.copias || quien.deseos || quien.albumes || quien.avisos || quien.vitrina
        if (apuntada && !args.p_destino) return { data: null, error: { code: '23503', message: 'Alguien la tiene apuntada: elige a qué carta pasa antes de borrarla.' } }
        if (args.p_destino) {
          if (args.p_destino === fila.id || !filas.some((f) => f.id === args.p_destino)) return { data: null, error: { code: 'P0002', message: 'La carta a la que pasan las copias no existe (o es la misma).' } }
          for (const l of T.user_collection || []) if (l.card_id === fila.id) l.card_id = args.p_destino
          T.user_wants = (T.user_wants || []).filter((w) => !(w.card_id === fila.id && T.user_wants.some((o) => o.user_id === w.user_id && o.card_id === args.p_destino && (o.idioma || '*') === (w.idioma || '*'))))
          for (const w of T.user_wants) if (w.card_id === fila.id) w.card_id = args.p_destino
          for (const a of T.user_albums || []) a.cartas = (a.cartas || []).map((e) => (e?.id === fila.id ? { ...e, id: args.p_destino } : e))
        }
        T.tcg_card_versions = (T.tcg_card_versions || []).filter((v) => v.card_id !== fila.id)
        T.tcg_correcciones = T.tcg_correcciones.filter((c) => !(c.tabla === 'tcg_cards' && c.id === fila.id && c.market === args.p_market))
        if (fila.origen !== 'mano') T.tcg_correcciones.push({ tabla: 'tcg_cards', id: fila.id, market: args.p_market, columna: '__borrada', valor: true, anterior: null, autor: yo, updated_at: new Date().toISOString() })
        T.tcg_cards = T.tcg_cards.filter((f) => f !== fila)
        return { data: { ...quien, borrada: fila.id, destino: args.p_destino || null }, error: null }
      }
      if (nombre === 'catalogo_descorregir') {
        const i = T.tcg_correcciones.findIndex((c) => c.tabla === tabla && c.id === args.p_id && c.market === args.p_market && c.columna === args.p_columna)
        if (i < 0) return { data: null, error: { code: 'P0002', message: 'Esa columna no estaba corregida.' } }
        const [c] = T.tcg_correcciones.splice(i, 1)
        if (fila) fila[args.p_columna] = c.anterior
        return { data: fila ? { ...fila } : null, error: null }
      }
      const PERMITIDAS = {
        tcg_cards: ['name', 'name_en', 'name_es', 'local_id', 'set_id', 'rarity', 'rarity_en', 'category', 'hp', 'types', 'stage', 'evolve_from', 'retreat', 'attacks', 'abilities', 'weaknesses', 'resistances', 'trainer_type', 'energy_type', 'illustrator', 'description', 'dex_ids', 'regulation_mark', 'variants', 'suffix', 'image_path', 'image_tcggo', 'image_scrydex', 'cm_id_product_propio', 'tp_id_product_propio', 'origen'],
        tcg_sets: ['name', 'name_en', 'serie_id', 'serie_name', 'serie_name_en', 'release_date', 'card_count_official', 'card_count_total', 'tcg_online_code', 'logo_tcggo', 'logo_scrydex', 'logo_path', 'symbol_scrydex', 'oculto', 'orden', 'origen', 'tcggo_gemelos'],
      }
      const cambios = args.p_cambios && typeof args.p_cambios === 'object' ? args.p_cambios : {}
      if (!PERMITIDAS[tabla]) return { data: null, error: { code: '22023', message: `Tabla desconocida: ${tabla}` } }
      if (!Object.keys(cambios).length) return { data: null, error: { code: '22023', message: 'No hay nada que cambiar.' } }
      for (const k of Object.keys(cambios)) if (!PERMITIDAS[tabla].includes(k)) return { data: null, error: { code: '22023', message: `La columna ${k} no se puede corregir desde aquí.` } }
      if (!fila) {
        if (!args.p_crear) return { data: null, error: { code: 'P0002', message: `No existe ${args.p_id} en ${tabla} (${args.p_market}).` } }
        if (tabla === 'tcg_cards' && (!cambios.set_id || !cambios.local_id || !cambios.name)) return { data: null, error: { code: '22023', message: 'Una carta nueva necesita set_id, local_id y name.' } }
        if (tabla === 'tcg_sets' && !cambios.name) return { data: null, error: { code: '22023', message: 'Un set nuevo necesita name.' } }
        const nueva = generadas(tabla, { origen: 'mano', ...cambios, id: args.p_id, market: args.p_market })
        T[tabla].push(nueva)
        return { data: { ...nueva }, error: null }
      }
      for (const [k, v] of Object.entries(cambios)) {
        const c = T.tcg_correcciones.find((x) => x.tabla === tabla && x.id === args.p_id && x.market === args.p_market && x.columna === k)
        if (c) { c.valor = v; c.updated_at = new Date().toISOString() }
        else T.tcg_correcciones.push({ tabla, id: args.p_id, market: args.p_market, columna: k, valor: v, anterior: fila[k] === undefined ? null : fila[k], autor: yo, updated_at: new Date().toISOString() })
        fila[k] = v
      }
      return { data: { ...fila }, error: null }
    }
    if (nombre === 'productos_por_expansion') {
      const m = args.p_market || 'WEST'
      const cuenta = new Map()
      for (const p of T.tcg_products) if ((p.market || 'WEST') === m && p.episode_id != null) cuenta.set(p.episode_id, (cuenta.get(p.episode_id) || 0) + 1)
      return { data: [...cuenta].map(([episode_id, productos]) => ({ episode_id, productos })), error: null }
    }
    if (nombre === 'forum_poll_resultados') {
      const opciones = T.forum_poll_options.filter((o) => o.thread_id === args.p_thread)
      return {
        data: opciones
          .slice()
          .sort((a, b) => (a.order_pos || 0) - (b.order_pos || 0))
          .map((o) => ({
            option_id: o.id,
            label: o.label,
            votos: T.forum_poll_votes.filter((v) => v.option_id === o.id).length,
          })),
        error: null,
      }
    }
    // ── El tablon de cambios (tanda 376) ──
    //
    // Se CALCULAN de las tablas, como los resultados de una encuesta:
    // devolverlos a mano desde cada prueba haria que «las dobles
    // coincidencias van primero» comprobara la semilla y no la pantalla.
    //
    // Es la misma cuenta que hace el SQL, y a proposito: si una de las
    // dos se equivoca, la prueba del navegador y la del PostgreSQL de
    // verdad dicen cosas distintas y eso se ve.
    if (nombre === 'intercambios_quien_tiene' || nombre === 'intercambios_quien_busca' || nombre === 'intercambios_de_carta') {
      const yo = sesion?.user?.id || null
      const perfil = (id) => T.user_profiles.find((p) => p.id === id) || {}
      const casa = (ida, vuelta) => !ida || ida === vuelta
      // La versión (1047): un deseo sin ella casa con todas; con ella, solo con
      // esa, y una copia sin versión es la «normal».
      const casaV = (w, c) => !w.variante || w.variante === (c.variante || 'normal')
      // `intercambios_quien_busca` no cuenta lo reservado (la 1109 no la tocó):
      // mira la colección de verdad aunque otra función esté con la recortada.
      const COL = (nombre === 'intercambios_quien_busca' && T.__real1109) || T.user_collection
      const doy = COL.filter((c) => c.user_id === yo && Number(c.cambio) > 0)
      const busco = T.user_wants.filter((w) => w.user_id === yo)
      const fila = (c, w, quien) => {
        const p = perfil(quien)
        return {
          user_id: quien,
          username: p.username || null,
          display_name: p.display_name || null,
          avatar_url: p.avatar_url || null,
          card_id: c.card_id,
          idioma: c.idioma,
          estado: c.estado,
          variante: c.variante,
          gradeo: c.gradeo || null,
          cambio: Number(c.cambio) || 0,
          prioridad: w ? w.prioridad : null,
        }
      }
      if (nombre === 'intercambios_de_carta') {
        const filas = T.user_collection
          .filter((c) => c.card_id === args.p_card_id && Number(c.cambio) > 0 && c.user_id !== yo && !perfil(c.user_id).is_banned)
          .map((c) => fila(c, null, c.user_id))
          .sort((a, b) => b.cambio - a.cambio || String(a.username).localeCompare(String(b.username)))
        return { data: filas.slice(0, args.p_limite || 20), error: null }
      }
      let filas = []
      if (nombre === 'intercambios_quien_tiene') {
        for (const w of busco) {
          for (const c of T.user_collection) {
            if (c.user_id === yo || Number(c.cambio) <= 0) continue
            if (c.card_id !== w.card_id || !casa(w.idioma, c.idioma) || !casaV(w, c)) continue
            if (perfil(c.user_id).is_banned) continue
            const f = fila(c, w, c.user_id)
            // Reciproco: esa persona busca algo que yo doy.
            f.reciproco = T.user_wants.some(
              (w2) => w2.user_id === c.user_id && doy.some((m) => m.card_id === w2.card_id && casa(w2.idioma, m.idioma) && casaV(w2, m))
            )
            filas.push(f)
          }
        }
      } else {
        for (const c of doy) {
          for (const w of T.user_wants) {
            if (w.user_id === yo) continue
            if (w.card_id !== c.card_id || !casa(w.idioma, c.idioma) || !casaV(w, c)) continue
            if (perfil(w.user_id).is_banned) continue
            const f = fila(c, w, w.user_id)
            // Reciproco: esa persona da algo que yo busco.
            f.reciproco = COL.some(
              (c2) => c2.user_id === w.user_id && Number(c2.cambio) > 0 && busco.some((b) => b.card_id === c2.card_id && casa(b.idioma, c2.idioma) && casaV(b, c2))
            )
            filas.push(f)
          }
        }
      }
      filas.sort(
        (a, b) => Number(b.reciproco) - Number(a.reciproco) || (b.prioridad || 0) - (a.prioridad || 0) ||
          b.cambio - a.cambio || String(a.username).localeCompare(String(b.username))
      )
      return { data: filas.slice(0, args.p_limite || 200), error: null }
    }
    // ── Las propuestas de cambio (942) ──
    // La MISMA lógica que supabase-migration-942-propuestas-cambio.sql
    // (probada contra PostgreSQL en sql-tanda-942.sql): validar, mover las
    // cartas, apuntar lo movido y deshacerlo. `window.__SIN_942__` hace como
    // si la migración no estuviera.
    // Los cambios hechos (795) que lee el perfil y se valoran (1105).
    // La reputación (1224), como `reputacion_de` (probada contra PostgreSQL en
    // test-tanda-1224.mjs): solo lo hecho por los dos, lo que dijo EL OTRO y
    // el tipo por la propuesta que lo cerró. `window.__SIN_1224__` hace como
    // si la migración no estuviera.
    if (nombre === 'reputacion_de') {
      if (typeof window !== 'undefined' && window.__SIN_1224__) return { data: null, error: { code: 'PGRST202', message: 'Could not find the function public.reputacion_de' } }
      const u = args.p_user
      const hechas = (T.trade_confirmations || []).filter((f) => [f.user_a, f.user_b].includes(u) && f.hecho_a_at && f.hecho_b_at)
      const suya = (f) => (f.user_a === u ? f.valoracion_b : f.valoracion_a)
      const tipo = (f) => {
        const o = (T.trade_offers || []).find((x) => x.confirmacion === f.id)
        const its = o ? (T.trade_offer_items || []).filter((i) => i.oferta === o.id) : []
        const doy = its.some((i) => i.quien === u)
        const recibo = its.some((i) => i.quien !== u)
        return doy && recibo ? 'cambio' : doy ? 'venta' : recibo ? 'compra' : 'cambio'
      }
      const cuando = hechas.map((f) => [f.hecho_a_at, f.hecho_b_at].sort().at(-1)).sort()
      return { data: [{ hechos: hechas.length, bien: hechas.filter((f) => suya(f) === 'bien').length, problemas: hechas.filter((f) => suya(f) === 'problema').length, cambios: hechas.filter((f) => tipo(f) === 'cambio').length, ventas: hechas.filter((f) => tipo(f) === 'venta').length, compras: hechas.filter((f) => tipo(f) === 'compra').length, primero: cuando[0] || null, ultimo: cuando.at(-1) || null }], error: null }
    }
    // Las valoraciones (1750): entre personas, lo justo para valorar y ver lo dicho (aquí se ven al momento; quién espera a
    // quién lo prueba test-tanda-1750.mjs contra Postgres).
    if (!(window.__RPC_RESPUESTAS__ || {})[nombre] && (nombre === 'valoraciones_estado' || (nombre === 'valorar' && args.p_trato))) {
      const filas = (T.trade_confirmations ||= [])
      const yo = sesion?.user?.id || null
      const estado = (f) => {
        const soyA = yo === f.user_a
        const v = soyA ? f.valoracion_a : f.valoracion_b
        const otro = (window.__FAKE_PERFILES__ || T.user_profiles || []).find((x) => x.id === (soyA ? f.user_b : f.user_a))
        return { a_quien: 'persona', puede: Boolean(f.hecho_a_at && f.hecho_b_at) && !(f.valoracion_a && f.valoracion_b), el_otro_ya: Boolean(soyA ? f.valoracion_b : f.valoracion_a), hasta: null, en_mano: false, sin_llegar: false, nombre: otro?.display_name || 'Alguien', mia: v ? { id: `v-${f.id}`, valor: v, motivos: [], texto: null, visible: Boolean(f.valoracion_a && f.valoracion_b) } : null }
      }
      if (nombre === 'valoraciones_estado') return { data: Object.fromEntries(filas.filter((f) => (args.p_ids || []).includes(f.id) && [f.user_a, f.user_b].includes(yo)).map((f) => [f.id, estado(f)])), error: null }
      const f = filas.find((x) => x.id === args.p_trato)
      if (!f || ![f.user_a, f.user_b].includes(yo)) return { data: null, error: { code: 'P0001', message: 'Ese cambio no es tuyo.' } }
      f[yo === f.user_a ? 'valoracion_a' : 'valoracion_b'] = args.p_valor
      return { data: estado(f), error: null }
    }
    if (nombre === 'cambios_de' || nombre === 'cambio_valorar') {
      const filas = (T.trade_confirmations ||= [])
      if (nombre === 'cambios_de') {
        const u = args.p_user
        const suyas = filas.filter((f) => [f.user_a, f.user_b].includes(u))
        return { data: [{ hechos: suyas.filter((f) => f.hecho_a_at && f.hecho_b_at).length, bien: suyas.filter((f) => (f.user_a === u && f.valoracion_b === 'bien') || (f.user_b === u && f.valoracion_a === 'bien')).length }], error: null }
      }
      const yo = sesion?.user?.id || null
      const f = filas.find((x) => x.id === args.p_id)
      if (!['bien', 'problema'].includes(args.p_valor)) return { data: null, error: { code: 'P0001', message: 'La valoración es «bien» o «problema».' } }
      if (!f || ![f.user_a, f.user_b].includes(yo)) return { data: null, error: { code: 'P0001', message: 'Ese cambio no es tuyo.' } }
      if (yo === f.user_a) Object.assign(f, { valoracion_a: args.p_valor, nota_a: args.p_nota || null })
      else Object.assign(f, { valoracion_b: args.p_valor, nota_b: args.p_nota || null })
      return { data: null, error: null }
    }
    if (/^cambio_|^cambios_reservadas$/.test(nombre) && nombre !== 'cambio_marcar' && nombre !== 'cambio_valorar') {
      if (typeof window !== 'undefined' && window.__SIN_942__) return { data: null, error: { code: 'PGRST202', message: `Could not find the function public.${nombre}` } }
      for (const t of ['trade_offers', 'trade_offer_items', 'conversations', 'conversation_participants', 'private_messages', 'trade_confirmations']) T[t] ||= []
      const yo = sesion?.user?.id || null
      const mal = (m) => ({ data: null, error: { code: 'P0001', message: m } })
      const ahora = () => new Date().toISOString()
      const nuevoId = () => (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `id-${Math.random().toString(36).slice(2)}`)
      const reservadas = (linea) => T.trade_offer_items.filter((i) => i.linea === linea && T.trade_offers.find((o) => o.id === i.oferta)?.estado === 'aceptada').reduce((n, i) => n + i.cantidad, 0)
      const avisar = (o, de, para, tipo, titulo, texto) => {
        let conv = T.conversation_participants.filter((c) => c.user_id === de).map((c) => c.conversation_id).find((id) => T.conversation_participants.some((c) => c.conversation_id === id && c.user_id === para))
        if (!conv) {
          conv = nuevoId()
          T.conversations.push({ id: conv, created_at: ahora() })
          T.conversation_participants.push({ conversation_id: conv, user_id: de }, { conversation_id: conv, user_id: para })
        }
        if (!o.conversacion) o.conversacion = conv
        // 1101: el mensaje lleva su propuesta como adjunto, y el aviso lleva a «En curso».
        const sin1101 = typeof window !== 'undefined' && window.__SIN_1101__
        const cuerpo = sin1101 ? texto : texto.replace(' La tienes arriba de la conversación.', '')
        T.private_messages.push({ id: nuevoId(), conversation_id: conv, sender_id: de, body: cuerpo, adjuntos: sin1101 ? [] : [{ tipo: 'propuesta', oferta: o.id, evento: tipo }], deleted_at: null, created_at: ahora() })
        T.user_notifications.push({ id: nuevoId(), recipient_id: para, type: tipo, title: titulo, body: cuerpo, link: sin1101 ? `/mensajes.html?c=${conv}` : `/mi-coleccion?ver=cambios#oferta-${o.id}`, read_at: null, created_at: ahora() })
      }
      const oferta = (id) => T.trade_offers.find((o) => o.id === id)
      if (nombre === 'cambios_reservadas') {
        const por = new Map()
        for (const i of T.trade_offer_items) {
          if (!i.linea || !(args.p_cards || []).includes(i.card_id) || oferta(i.oferta)?.estado !== 'aceptada') continue
          const k = `${i.quien}|${i.card_id}`
          por.set(k, (por.get(k) || 0) + i.cantidad)
        }
        return { data: [...por].map(([k, n]) => ({ user_id: k.split('|')[0], card_id: k.split('|')[1], cantidad: n })), error: null }
      }
      if (!yo) return mal('Hace falta entrar con tu cuenta.')
      if (nombre === 'cambio_lo_que_da') {
        const filas = T.user_collection.filter((c) => c.user_id === args.p_user && Number(c.cambio) > 0)
          .map((c) => ({ id: c.id, card_id: c.card_id, market: c.market || 'WEST', idioma: c.idioma, estado: c.estado, variante: c.variante || 'normal', gradeo: c.gradeo || null, cambio: Number(c.cambio), libres: Math.max(0, Math.min(Number(c.cambio), Number(c.cantidad) - reservadas(c.id))) }))
        return { data: filas, error: null }
      }
      if (nombre === 'cambio_proponer') {
        const para = args.p_para
        if (!para || para === yo) return mal('Un cambio es entre dos personas.')
        const items = Array.isArray(args.p_items) ? args.p_items : []
        if (!items.length) return mal('Una propuesta lleva al menos una carta.')
        const dinero = Number(args.p_dinero) || 0
        if (dinero > 0 && !['de', 'para'].includes(args.p_paga)) return mal('Di quién paga la diferencia.')
        let version = 1
        if (args.p_anterior) {
          const ant = oferta(args.p_anterior)
          if (!ant || ant.estado !== 'enviada' || ![ant.de, ant.para].includes(yo) || ![ant.de, ant.para].includes(para)) return mal('Esa propuesta ya no se puede cambiar.')
          version = ant.version + 1
        }
        const filas = []
        let doy = 0
        let recibo = 0
        for (const it of items) {
          const quien = it.de === 'yo' ? yo : it.de === 'otro' ? para : null
          if (!quien) return mal('Cada carta dice quién la da.')
          const n = Math.max(1, Math.min(99, Number(it.cantidad) || 1))
          if (it.linea) {
            const l = T.user_collection.find((c) => c.id === it.linea)
            if (!l || l.user_id !== quien) return mal('Una de las cartas ya no está en su colección.')
            if (quien === para && !(Number(l.cambio) > 0)) return mal('Una de sus cartas ya no la da.')
            if (n > Number(l.cantidad) - reservadas(l.id)) return mal(`De ${l.card_id} no quedan tantas copias libres.`)
            filas.push({ quien, linea: l.id, card_id: l.card_id, market: l.market || 'WEST', idioma: l.idioma, estado: l.estado, variante: l.variante || 'normal', gradeo: l.gradeo || null, cantidad: n, precio: it.precio ?? null, pedida: false })
          } else {
            if (quien === yo) return mal('Lo que das tiene que salir de tu colección.')
            if (!it.card_id) return mal('Falta la carta que le pides.')
            filas.push({ quien, linea: null, card_id: it.card_id, market: it.market || 'WEST', idioma: it.idioma || 'es', estado: it.estado || 'NM', variante: it.variante || 'normal', gradeo: null, cantidad: n, precio: it.precio ?? null, pedida: true })
          }
          if (quien === yo) doy += n
          else recibo += n
        }
        for (const o of T.trade_offers) if (o.estado === 'enviada' && ((o.de === yo && o.para === para) || (o.de === para && o.para === yo))) o.estado = 'cambiada'
        const o = { id: nuevoId(), de: yo, para, estado: 'enviada', version, anterior: args.p_anterior || null, dinero, dinero_paga: dinero > 0 ? args.p_paga : null, dinero_como: dinero > 0 ? args.p_como || null : null, nota: args.p_nota || null, conversacion: null, aceptada_at: null, recibido_de_at: null, recibido_para_at: null, hecha_at: null, deshacer_hasta: null, movimientos: null, confirmacion: null, created_at: ahora(), updated_at: ahora() }
        // 1103: lo enviado (sin la migración, las columnas no vienen).
        if (!(typeof window !== 'undefined' && window.__SIN_1103__)) Object.assign(o, { enviado_de_at: null, enviado_para_at: null, seguimiento_de: null, seguimiento_para: null })
        T.trade_offers.push(o)
        for (const f of filas) T.trade_offer_items.push({ id: nuevoId(), oferta: o.id, ...f })
        const euros = (x) => `${Number(x).toFixed(2).replace('.', ',')} €`
        avisar(o, yo, para, 'cambio_propuesta', 'Propuesta de cambio', `${args.p_anterior ? 'He cambiado la propuesta de cambio: ' : 'Te he mandado una propuesta de cambio: '}doy ${doy} ${doy === 1 ? 'carta' : 'cartas'} y recibo ${recibo} ${recibo === 1 ? 'carta' : 'cartas'}${dinero > 0 ? (args.p_paga === 'de' ? ` y te pago ${euros(dinero)}` : ` y me pagas ${euros(dinero)}`) : ''}. La tienes arriba de la conversación.`)
        return { data: o.id, error: null }
      }
      // 1102: las direcciones de los tratos por correo (`__SIN_1102__`: sin la migración).
      const sin1102 = typeof window !== 'undefined' && window.__SIN_1102__
      if ((nombre === 'cambio_direcciones' || nombre === 'cambio_direccion_poner') && sin1102) return { data: null, error: { code: 'PGRST202', message: `Could not find the function public.${nombre}` } }
      T.trade_offer_direcciones ||= []
      // 1107: el Bizum o PayPal de quien cobra (`__SIN_1107__`: sin la migración).
      const sin1107 = typeof window !== 'undefined' && window.__SIN_1107__
      if ((nombre === 'cambio_cobros' || nombre === 'cambio_cobro_poner') && sin1107) return { data: null, error: { code: 'PGRST202', message: `Could not find the function public.${nombre}` } }
      T.trade_offer_cobros ||= []
      if (nombre === 'cambio_cobros') {
        const filas = T.trade_offer_cobros.filter((c) => {
          const of = oferta(c.oferta)
          return of && (args.p_ofertas || []).includes(c.oferta) && [of.de, of.para].includes(yo) && (c.quien === yo || ['aceptada', 'hecha'].includes(of.estado))
        })
        return { data: filas.map((c) => ({ ...c })), error: null }
      }
      if (nombre === 'cambio_direcciones') {
        const filas = T.trade_offer_direcciones.filter((d) => {
          const of = oferta(d.oferta)
          return of && (args.p_ofertas || []).includes(d.oferta) && [of.de, of.para].includes(yo) && (d.quien === yo || ['aceptada', 'hecha'].includes(of.estado))
        })
        return { data: filas.map((d) => ({ ...d })), error: null }
      }
      const o = oferta(args.p_oferta)
      if (!o || ![o.de, o.para].includes(yo)) return mal('Esa propuesta no es tuya.')
      const otro = yo === o.de ? o.para : o.de
      // 1098: quien no recibe nada (regala) queda confirmado al aceptar y al deshacer.
      const recibeAlgo = (q) => T.trade_offer_items.some((i) => i.oferta === o.id && i.quien !== q) || (Number(o.dinero) > 0 && ((o.dinero_paga === 'de' && q === o.para) || (o.dinero_paga === 'para' && q === o.de)))
      const sinEsperar = () => {
        if (o.estado !== 'aceptada') return
        if (!o.recibido_de_at && !recibeAlgo(o.de)) o.recibido_de_at = ahora()
        if (!o.recibido_para_at && !recibeAlgo(o.para)) o.recibido_para_at = ahora()
      }
      // 1099: el envío.
      if (nombre === 'cambio_envio_poner') {
        if (!['mano', 'correo'].includes(args.p_envio)) return mal('El envío es en mano o por correo.')
        if (o.de !== yo) return mal('Esa propuesta no es tuya.')
        if (o.estado !== 'enviada') return mal('Esa propuesta ya no se puede cambiar.')
        o.envio = args.p_envio
        return { data: { ...o }, error: null }
      }
      if (nombre === 'cambio_cobro_poner') {
        if (!['enviada', 'aceptada'].includes(o.estado)) return mal('Ese trato ya no está en marcha.')
        if (!['bizum', 'paypal'].includes(o.dinero_como)) return mal('Ese trato no se paga por Bizum ni por PayPal.')
        const cobra = Number(o.dinero) > 0 ? (o.dinero_paga === 'de' ? o.para : o.dinero_paga === 'para' ? o.de : null) : null
        if (cobra !== yo) return mal('En ese trato no cobras tú.')
        let dato = String(args.p_dato ?? '').trim()
        if (o.dinero_como === 'bizum') {
          dato = dato.replace(/[^0-9+]/g, '')
          if (!/^\+?[0-9]{9,15}$/.test(dato)) return mal('Ese no parece un número de teléfono para Bizum.')
        } else if (dato.length < 3) return mal('Pon el email o el usuario de PayPal.')
        T.trade_offer_cobros = T.trade_offer_cobros.filter((x) => !(x.oferta === o.id && x.quien === yo))
        T.trade_offer_cobros.push({ oferta: o.id, quien: yo, como: o.dinero_como, dato })
        if (o.estado === 'aceptada') avisar(o, yo, otro, 'cambio_cobro', 'Ya tienes cómo pagarle', o.dinero_como === 'bizum' ? 'Ya tienes mi Bizum para pagarme.' : 'Ya tienes mi PayPal para pagarme.')
        return { data: null, error: null }
      }
      if (nombre === 'cambio_direccion_poner') {
        const d = args.p_dir || {}
        const v = (k) => String(d[k] ?? '').trim()
        if (!['enviada', 'aceptada'].includes(o.estado)) return mal('Ese trato ya no está en marcha.')
        if (o.envio !== 'correo' || o.envio_tipo === 'mano') return mal('Ese trato no va por correo.')
        if (!T.trade_offer_items.some((i) => i.oferta === o.id && i.quien !== yo)) return mal('En ese trato no te mandan cartas: no hace falta tu dirección.')
        if (v('nombre').length < 2 || v('calle').length < 3 || v('cp').length < 3 || v('ciudad').length < 2) return mal('Falta algo de la dirección: nombre, calle, código postal y ciudad.')
        T.trade_offer_direcciones = T.trade_offer_direcciones.filter((x) => !(x.oferta === o.id && x.quien === yo))
        T.trade_offer_direcciones.push({ oferta: o.id, quien: yo, nombre: v('nombre'), calle: v('calle'), cp: v('cp'), ciudad: v('ciudad'), provincia: v('provincia') || null, telefono: v('telefono') || null })
        if (o.estado === 'aceptada') avisar(o, yo, otro, 'cambio_direccion', 'Ya tienes su dirección', 'Ya tienes mi dirección para el envío.')
        return { data: null, error: null }
      }
      // 1500: «Algo va mal»: a moderación y, aceptado, en revisión.
      if (nombre === 'cambio_problema') {
        const que = { no_llega: 'no me ha llegado', no_es: 'no es la carta que era', estado: 'está peor de lo que se dijo', no_paga: 'no me ha pagado', otro: 'otra cosa' }[args.p_motivo]
        if (!(o.estado === 'aceptada' || o.estado === 'hecha')) return mal('Solo se puede avisar de un trato en marcha o hecho hace menos de dos semanas.')
        if (!que) return mal('Elige qué pasa.')
        if (o.estado === 'aceptada' && o.problema_at) return mal('Ya está avisado: lo estamos mirando.')
        T.content_reports ||= []
        T.content_reports.push({ id: nuevoId(), reporter_id: yo, content_type: 'trade_offer', content_id: o.id, reason: que[0].toUpperCase() + que.slice(1) + (args.p_texto ? `: ${args.p_texto}` : ''), status: 'pending', created_at: ahora() })
        if (o.estado === 'aceptada') Object.assign(o, { problema_at: ahora(), problema_de: yo })
        avisar(o, yo, otro, 'cambio_problema', 'Hay un problema con el trato', `He avisado a PokeDoc de un problema con el trato: ${que}.${o.estado === 'aceptada' ? ' Mientras lo miran, no se puede cerrar.' : ''}`)
        return { data: { ...o }, error: null }
      }
      // 1498: «Recuérdaselo», tras dos días quieto y una vez al día.
      if (nombre === 'cambio_toque') {
        if (typeof window !== 'undefined' && window.__SIN_1498__) return { data: null, error: { code: 'PGRST202', message: 'Could not find the function public.cambio_toque' } }
        if (!['enviada', 'aceptada'].includes(o.estado)) return mal('Ese trato ya no está en marcha.')
        if (o.estado === 'enviada' && o.de !== yo) return mal('Esa propuesta te toca contestarla a ti.')
        if (Date.now() - new Date(o.updated_at).getTime() < 2 * 86400000) return mal('Se puede recordar cuando lleve dos días sin moverse.')
        const campo = yo === o.de ? 'toque_de_at' : 'toque_para_at'
        if (o[campo] && Date.now() - new Date(o[campo]).getTime() < 86400000) return mal('Ya se lo has recordado hoy.')
        o[campo] = ahora()
        avisar(o, yo, otro, 'cambio_toque', 'Te recuerda vuestro trato', 'Te recuerdo nuestro trato: falta lo tuyo para seguir.')
        return { data: { ...o }, error: null }
      }
      // 1494: quien paga dice que ya ha pagado (solo avisa; confirma quien cobra).
      if (nombre === 'cambio_pagado') {
        if (o.estado !== 'aceptada') return mal('Ese trato no está aceptado.')
        if (o.envio !== 'correo' || o.envio_tipo === 'mano') return mal('Ese trato no va por correo: el pago es en mano.')
        if (yo === o.de) o.pagado_de_at = o.pagado_de_at || ahora()
        else o.pagado_para_at = o.pagado_para_at || ahora()
        avisar(o, yo, otro, 'cambio_pagado', 'Te ha pagado', 'Ya te he pagado. Cuando te llegue, confírmalo.')
        return { data: { ...o }, error: null }
      }
      if (nombre === 'cambio_enviado') {
        if (typeof window !== 'undefined' && window.__SIN_1103__) return { data: null, error: { code: 'PGRST202', message: 'Could not find the function public.cambio_enviado' } }
        if (o.estado !== 'aceptada') return mal('Ese trato no está aceptado.')
        if (o.envio !== 'correo' || o.envio_tipo === 'mano') return mal('Ese trato no va por correo.')
        if (!T.trade_offer_items.some((i) => i.oferta === o.id && i.quien === yo)) return mal('En ese trato no mandas cartas.')
        if (!T.trade_offer_direcciones.some((d) => d.oferta === o.id && d.quien === otro)) return mal('Todavía no tienes su dirección.')
        const seg = String(args.p_seguimiento ?? '').trim() || null
        if (seg && seg.length > 60) return mal('Ese número de seguimiento es demasiado largo.')
        if (yo === o.de) Object.assign(o, { enviado_de_at: o.enviado_de_at || ahora(), seguimiento_de: seg })
        else Object.assign(o, { enviado_para_at: o.enviado_para_at || ahora(), seguimiento_para: seg })
        avisar(o, yo, otro, 'cambio_enviado', 'Te lo ha enviado', `Te lo he mandado ${o.envio_tipo === 'certificado' ? 'por certificado' : 'por correo'}.${seg ? ` Seguimiento: ${seg}.` : ''}`)
        return { data: { ...o }, error: null }
      }
      if (nombre === 'cambio_aceptar') {
        if (o.para !== yo) return mal('Esa propuesta no es tuya.')
        if (o.estado !== 'enviada') return mal('Esa propuesta ya no se puede aceptar.')
        if (o.envio === 'correo') {
          if (typeof window !== 'undefined' && window.__SIN_1108__) {
            if (!['mano', 'normal', 'certificado'].includes(args.p_envio)) return mal('Elige cómo te lo manda: normal, certificado o en mano.')
            Object.assign(o, { envio_tipo: args.p_envio, envio_precio: { normal: 2, certificado: 7 }[args.p_envio] || 0 })
          } else if (args.p_envio === 'mano') Object.assign(o, { envio_tipo: 'mano', envio_precio: 0 })
          else {
            // 1108: lo calcula con lo que manda cada uno.
            const envs = enviosDeLaOferta(T.trade_offer_items.filter((i) => i.oferta === o.id), { dinero: o.dinero })
            if (envs.length === 1) Object.assign(o, { envio_tipo: envs[0].tipo, envio_precio: envs[0].precio })
            else Object.assign(o, { envio_tipo: envs.some((e) => e.tipo === 'certificado') ? 'certificado' : 'normal', envio_precio: 0 })
          }
        } else if (o.envio === 'mano') Object.assign(o, { envio_tipo: 'mano', envio_precio: 0 })
        nombre = 'cambio_contestar'
        args = { ...args, p_accion: 'aceptar' }
      }
      if (nombre === 'cambio_contestar') {
        if (args.p_accion === 'aceptar') {
          if (o.estado !== 'enviada' || yo !== o.para) return mal('Esa propuesta ya no se puede aceptar.')
          for (const it of T.trade_offer_items.filter((i) => i.oferta === o.id)) {
            if (it.linea) {
              const l = T.user_collection.find((c) => c.id === it.linea && c.user_id === it.quien)
              if (!l || Number(l.cantidad) - reservadas(l.id) < it.cantidad) return mal(`Ya no quedan copias libres de ${it.card_id} para este cambio: cámbiala o recházala.`)
            } else if (it.pedida) {
              const l = T.user_collection.filter((c) => c.user_id === it.quien && c.card_id === it.card_id).sort((a, b) => Number(b.idioma === it.idioma) - Number(a.idioma === it.idioma))[0]
              if (l) Object.assign(it, { linea: l.id, idioma: l.idioma, estado: l.estado, variante: l.variante || 'normal', gradeo: l.gradeo || null })
            }
          }
          Object.assign(o, { estado: 'aceptada', aceptada_at: ahora(), updated_at: ahora() })
          sinEsperar()
          avisar(o, yo, otro, 'cambio_aceptado', 'Han aceptado tu cambio', 'He aceptado tu propuesta. Cuando te llegue lo mío, confírmalo en la propuesta y las cartas se mueven solas.')
        } else if (args.p_accion === 'rechazar') {
          if (o.estado !== 'enviada' || yo !== o.para) return mal('Esa propuesta ya no se puede rechazar.')
          o.estado = 'rechazada'
          avisar(o, yo, otro, 'cambio_rechazado', 'Han rechazado tu cambio', 'No me cuadra esta propuesta de cambio.')
        } else if (args.p_accion === 'anular') {
          if (!((o.estado === 'enviada' && yo === o.de) || o.estado === 'aceptada')) return mal('Esa propuesta ya no se puede anular.')
          o.estado = 'anulada'
          avisar(o, yo, otro, 'cambio_anulado', 'Un cambio se ha anulado', 'He anulado la propuesta de cambio.')
        } else return mal('No sé hacer eso con una propuesta.')
        return { data: { ...o }, error: null }
      }
      if (nombre === 'cambio_lo_tengo') {
        if (o.estado !== 'aceptada') return mal('Ese cambio no está aceptado.')
        if (yo === o.de) o.recibido_de_at ||= ahora()
        else o.recibido_para_at ||= ahora()
        if (!o.recibido_de_at || !o.recibido_para_at) {
          avisar(o, yo, otro, 'cambio_recibido', 'Ya tiene lo tuyo', 'Ya me ha llegado lo tuyo.')
          return { data: { ...o }, error: null }
        }
        const hecho = []
        for (const it of T.trade_offer_items.filter((i) => i.oferta === o.id)) {
          const rec = it.quien === o.de ? o.para : o.de
          let n = it.cantidad
          const l = it.linea ? T.user_collection.find((c) => c.id === it.linea && c.user_id === it.quien) : null
          if (!l) hecho.push({ op: 'faltaba', card_id: it.card_id })
          else {
            n = Math.min(n, Number(l.cantidad))
            if (Number(l.cantidad) - n <= 0) {
              hecho.push({ op: 'borrada', fila: { ...l } })
              T.user_collection.splice(T.user_collection.indexOf(l), 1)
            } else {
              hecho.push({ op: 'restada', id: l.id, n, cambio: Number(l.cambio) })
              l.cambio = Math.max(0, Math.min(Number(l.cambio) - n, Number(l.cantidad) - n))
              l.cantidad = Number(l.cantidad) - n
            }
          }
          const dest = T.user_collection.find((c) => c.user_id === rec && c.card_id === it.card_id && (c.market || 'WEST') === it.market && c.idioma === it.idioma && c.estado === it.estado && (c.variante || 'normal') === it.variante && (c.gradeo || null) === (it.gradeo || null))
          if (dest) { dest.cantidad = Math.min(999, Number(dest.cantidad) + n); hecho.push({ op: 'sumada', id: dest.id, n }) }
          else {
            const id = nuevoId()
            T.user_collection.push({ id, user_id: rec, card_id: it.card_id, market: it.market, idioma: it.idioma, estado: it.estado, variante: it.variante, gradeo: it.gradeo, cantidad: n, cambio: 0, created_at: ahora(), updated_at: ahora() })
            hecho.push({ op: 'creada', id })
          }
          for (const w of T.user_wants.filter((x) => x.user_id === rec && x.card_id === it.card_id && (!x.idioma || x.idioma === it.idioma))) {
            hecho.push({ op: 'deseo', fila: { ...w } })
            T.user_wants.splice(T.user_wants.indexOf(w), 1)
          }
        }
        const conf = { id: nuevoId(), user_a: [o.de, o.para].sort()[0], user_b: [o.de, o.para].sort()[1], hecho_a_at: ahora(), hecho_b_at: ahora(), valoracion_a: null, valoracion_b: null, created_at: ahora() }
        T.trade_confirmations.push(conf)
        Object.assign(o, { movimientos: hecho, estado: 'hecha', hecha_at: ahora(), deshacer_hasta: new Date(Date.now() + 864e5).toISOString(), confirmacion: conf.id })
        avisar(o, yo, otro, 'cambio_hecho', 'Cambio hecho', 'Cambio hecho: las cartas ya están en la colección de cada uno.')
        return { data: { ...o }, error: null }
      }
      if (nombre === 'cambio_deshacer') {
        if (o.estado !== 'hecha' || !o.deshacer_hasta || new Date(o.deshacer_hasta) < new Date()) return mal('Ese cambio ya no se puede deshacer.')
        for (const m of [...(o.movimientos || [])].reverse()) {
          const l = m.id ? T.user_collection.find((c) => c.id === m.id) : null
          if (m.op === 'creada' && l) T.user_collection.splice(T.user_collection.indexOf(l), 1)
          if (m.op === 'sumada' && l) { if (Number(l.cantidad) <= m.n) T.user_collection.splice(T.user_collection.indexOf(l), 1); else l.cantidad -= m.n }
          if (m.op === 'restada' && l) { l.cambio = Math.min(m.cambio, Number(l.cantidad) + m.n); l.cantidad = Math.min(999, Number(l.cantidad) + m.n) }
          if (m.op === 'borrada' && !T.user_collection.some((c) => c.id === m.fila.id)) T.user_collection.push({ ...m.fila })
          if (m.op === 'deseo' && !T.user_wants.some((w) => w.id === m.fila.id)) T.user_wants.push({ ...m.fila })
        }
        T.trade_confirmations = T.trade_confirmations.filter((c) => c.id !== o.confirmacion)
        Object.assign(o, { estado: 'aceptada', recibido_de_at: null, recibido_para_at: null, hecha_at: null, deshacer_hasta: null, movimientos: null, confirmacion: null })
        sinEsperar()
        avisar(o, yo, otro, 'cambio_deshecho', 'Un cambio se ha deshecho', 'He deshecho el cambio.')
        return { data: { ...o }, error: null }
      }
    }
    // Lo que da UNA persona (887), para su perfil: la misma cuenta que
    // supabase-migration-887-cambios-perfil.sql (sin lo de un baneado; se
    // ve sin cuenta).
    if (nombre === 'intercambios_de_persona') {
      const perfil = T.user_profiles.find((p) => p.id === args.p_user) || {}
      if (perfil.is_banned) return { data: [], error: null }
      const filas = T.user_collection
        .filter((c) => c.user_id === args.p_user && Number(c.cambio) > 0)
        .map((c) => ({ card_id: c.card_id, market: c.market || 'WEST', idioma: c.idioma, estado: c.estado, variante: c.variante || null, gradeo: c.gradeo || null, cambio: Number(c.cambio) }))
      return { data: filas.slice(0, args.p_limite || 500), error: null }
    }
    // Quién la tiene (915): la MISMA cuenta que
    // supabase-migration-915-quien-la-tiene.sql (probada contra PostgreSQL en
    // sql-tanda-915.sql): los de colección pública con todas sus copias, los
    // de colección privada solo con las que dan, sin ti ni un baneado; los que
    // sigues primero, luego los que la dan, luego quien más tiene.
    // `window.__SIN_QUIEN_915__` hace como si la migración no estuviera.
    if (nombre === 'coleccion_quien_la_tiene_todos') {
      if (typeof window !== 'undefined' && window.__SIN_QUIEN_915__) return { data: null, error: { code: 'PGRST202', message: 'Could not find the function public.coleccion_quien_la_tiene_todos' } }
      const yo = sesion?.user?.id || null
      const por = new Map()
      for (const c of T.user_collection) {
        if (c.card_id !== args.p_card_id || c.user_id === yo) continue
        const x = por.get(c.user_id) || { copias: 0, da: 0 }
        x.copias += Number(c.cantidad) || 0
        x.da += Math.max(Number(c.cambio) || 0, 0)
        por.set(c.user_id, x)
      }
      const filas = []
      for (const [id, x] of por) {
        const p = T.user_profiles.find((u) => u.id === id)
        if (!p || p.is_banned || !(p.coleccion_publica || x.da > 0)) continue
        filas.push({ user_id: id, username: p.username, display_name: p.display_name || null, avatar_url: p.avatar_url || null, is_admin: !!p.is_admin, is_moderator: !!p.is_moderator, copias: p.coleccion_publica ? x.copias : x.da, da: x.da, sigues: T.user_follows.some((f) => f.follower_id === yo && f.following_id === id) })
      }
      filas.sort((a, b) => (b.sigues - a.sigues) || ((b.da > 0) - (a.da > 0)) || (b.copias - a.copias) || String(a.username).localeCompare(String(b.username)))
      const tope = Math.max(1, Math.min(args.p_limite || 12, 50))
      return { data: filas.slice(0, tope).map((f) => ({ ...f, total: filas.length })), error: null }
    }
    // El Mercado (tanda 770): lo que dan los demás, por carta. La MISMA
    // cuenta que supabase-migration-mercado.sql (probada contra PostgreSQL en
    // sql-mercado.sql): por persona y no por línea, sin lo mío ni lo de un
    // baneado, «solo las que busco» con la regla de idioma de los cruces.
    if (nombre === 'intercambios_mercado') {
      const yo = sesion?.user?.id || null
      const perfil = (id) => T.user_profiles.find((p) => p.id === id) || {}
      const market = args.p_market || 'WEST'
      const carta = (c) => T.tcg_cards.find((t) => t.id === c.card_id && (t.market || 'WEST') === (c.market || 'WEST'))
      const lineas = T.user_collection.filter((c) => {
        if (!(Number(c.cambio) > 0) || (c.market || 'WEST') !== market || c.user_id === yo || perfil(c.user_id).is_banned) return false
        if (args.p_idioma && c.idioma !== args.p_idioma) return false
        if (args.p_texto && !String(carta(c)?.name_search || '').includes(args.p_texto)) return false
        if (args.p_sets && !args.p_sets.includes(carta(c)?.set_id)) return false
        if (args.p_solo_mias && !T.user_wants.some((w) => w.user_id === yo && w.card_id === c.card_id && (!w.idioma || w.idioma === c.idioma) && (!w.variante || w.variante === (c.variante || 'normal')))) return false
        return true
      })
      const cuando = (c) => Date.parse(c.updated_at || c.created_at || 0) || 0
      const porCarta = new Map()
      for (const c of lineas) {
        const k = c.card_id
        if (!porCarta.has(k)) porCarta.set(k, { card_id: k, market, personas: 0, copias: 0, idiomas: new Set(), gente: new Map(), ultima: 0 })
        const g = porCarta.get(k)
        g.copias += Number(c.cambio)
        g.idiomas.add(c.idioma || 'es')
        g.ultima = Math.max(g.ultima, cuando(c))
        g.gente.set(c.user_id, Math.max(g.gente.get(c.user_id) || 0, cuando(c)))
      }
      const precio = (id) => { const p = T.tcg_card_prices.find((x) => x.card_id === id); return p ? Number(p.cm_low ?? p.cm_trend ?? NaN) : NaN }
      const filas = [...porCarta.values()].map((g) => {
        const orden = [...g.gente.entries()].sort((a, b) => b[1] - a[1]).map(([u]) => u)
        return {
          card_id: g.card_id, market: g.market, personas: orden.length, copias: g.copias,
          idiomas: [...g.idiomas].sort(), dan: orden,
          gente: orden.slice(0, 5).map((u) => { const p = perfil(u); return { user_id: u, username: p.username || null, display_name: p.display_name || null, avatar_url: p.avatar_url || null, is_admin: Boolean(p.is_admin), is_moderator: Boolean(p.is_moderator) } }),
          ultima: new Date(g.ultima).toISOString(),
        }
      })
      const orden = args.p_orden || 'nuevo'
      filas.sort((a, b) =>
        (orden === 'gente' ? b.personas - a.personas : 0) ||
        (orden === 'caro' ? (Number.isNaN(precio(b.card_id)) ? -1 : Number.isNaN(precio(a.card_id)) ? 1 : precio(b.card_id) - precio(a.card_id)) : 0) ||
        Date.parse(b.ultima) - Date.parse(a.ultima) || a.card_id.localeCompare(b.card_id))
      const desde = Math.max(0, args.p_desde || 0)
      const limite = Math.max(1, Math.min(args.p_limite || 60, 200))
      return { data: filas.slice(desde, desde + limite).map((f) => ({ ...f, total: filas.length })), error: null }
    }
    // La Pokédex (tanda 381). Se CALCULA del catálogo, como los
    // resultados de una encuesta: devolverlo a mano haría que «tienes 3
    // de 12» comprobara la semilla y no la pantalla.
    if (nombre === 'mecanicas_resumen') {
      const m = new Map()
      for (const c of T.tcg_cards) if ((c.market || 'WEST') === (args.p_market || 'WEST')) for (const id of mecanicasDe(c)) m.set(id, (m.get(id) || 0) + 1)
      return { data: [...m].map(([mecanica, cartas]) => ({ mecanica, cartas })), error: null }
    }
    if (nombre === 'pokedex_resumen') {
      // `p_market` desde la tanda 437: la funcion nacio sin parametro y
      // con 'WEST' escrito dentro, y el cliente la sigue llamando asi para
      // el catalogo de siempre. Sin el `||` aqui, el doble contestaria
      // vacio a la llamada vieja y la Pokedex saldria a cero.
      const quiero = args?.p_market || 'WEST'
      const porDex = new Map()
      for (const c of T.tcg_cards) {
        if ((c.market || 'WEST') !== quiero) continue
        for (const d of c.dex_ids || []) porDex.set(d, (porDex.get(d) || 0) + 1)
      }
      return {
        data: [...porDex.entries()].sort((a, b) => a[0] - b[0]).map(([dex, cartas]) => ({ dex, cartas })),
        error: null,
      }
    }
    // El resumen de las carpetas (tanda 402, en el doble desde la 477).
    //
    // Es RECURSIVO en la base: una carpeta cuenta lo suyo Y lo de sus
    // subcarpetas. Aqui se hace igual —y no sumando solo lo propio—
    // porque si no, una carpeta que solo contiene carpetas dira «0
    // cartas» en la prueba y en produccion no, que es exactamente la
    // clase de simplificacion que esconde fallos (la leccion de la 437).
    if (nombre === 'carpetas_resumen') {
      const hijasDe = new Map()
      for (const c of T.collection_folders) {
        if (!hijasDe.has(c.parent_id)) hijasDe.set(c.parent_id, [])
        hijasDe.get(c.parent_id).push(c.id)
      }
      const conSusHijas = (id, vistas = new Set()) => {
        if (vistas.has(id)) return []
        vistas.add(id)
        return [id, ...(hijasDe.get(id) || []).flatMap((h) => conSusHijas(h, vistas))]
      }
      const filas = T.collection_folders.map((c) => {
        const rama = new Set(conSusHijas(c.id))
        const lineas = new Set(
          T.collection_folder_cards.filter((x) => rama.has(x.folder_id)).map((x) => x.line_id)
        )
        let copias = 0
        for (const id of lineas) copias += Number(T.user_collection.find((l) => l.id === id)?.cantidad || 0)
        return { folder_id: c.id, cartas: lineas.size, copias }
      })
      return { data: filas, error: null }
    }
    if (nombre === 'forum_ver_tema') {
      const tema = T.forum_threads.find((t) => t.id === args.p_thread)
      if (tema) tema.view_count = (tema.view_count || 0) + 1
    }
    // Una base que todavía NO tiene la migración de apertura contesta
    // que no conoce la función. Es el caso que hace falta para probar el
    // puente del cliente (faltaLaRpc en js/torneos/comun.js): hasta que
    // se ejecute el SQL, apuntarse y reportar tienen que seguir yendo
    // por el camino de siempre.
    if ((SIN_RPC || []).includes(nombre)) {
      return {
        data: null,
        error: { code: 'PGRST202', message: `Could not find the function public.${nombre} in the schema cache` },
      }
    }
    // Un error de la RPC que NO es «no existe»: «Torneo lleno.», «Ya
    // estás inscrito.». El cliente NO puede caerse al camino viejo con
    // estos, porque se saltaría justo lo que la RPC comprueba.
    const errores = (typeof window !== 'undefined' && window.__RPC_ERROR__) || {}
    if (nombre in errores) {
      // Una cadena es un error normal de la función; un objeto permite
      // elegir el código, que hace falta para probar por separado las
      // dos formas de reconocer «esa función no existe».
      const e = errores[nombre]
      return { data: null, error: typeof e === 'string' ? { code: 'P0001', message: e } : e }
    }

    // ── Lo que hace un JUEZ (tanda 394) ──
    //
    // Se HACE sobre las tablas, como en Postgres: si solo se apuntara,
    // «dar de baja» dejaría al jugador en la lista de «Sin check-in» y la
    // prueba estaría mirando la semilla, no la pantalla. Y con la misma
    // puerta que la función de verdad (supabase-migration-torneos-
    // jueces.sql): quien lleva el torneo o un juez APROBADO de ese torneo.
    // La que vale es la del SQL, probada contra PostgreSQL en
    // sql-jueces.sql; esta es para que el navegador se comporte igual.
    // Las jornadas de una liga (tanda 635), con las MISMAS puertas que
    // las funciones de verdad (supabase-migration-torneos-jornadas.sql,
    // probadas contra PostgreSQL en sql-jornadas.sql).
    if (['torneos_lista_jornada', 'torneos_quitar_lista_jornada', 'torneos_cerrar_jornada', 'torneos_publicar_listas_jornada'].includes(nombre)) {
      const yo = sesion?.user?.id || null
      const no = (message) => ({ data: null, error: { code: 'P0001', message } })
      const t = T.tournaments.find((x) => x.id === args.p_torneo)
      if (!t) return no('Torneo no encontrado.')
      const perfil = T.user_profiles.find((p) => p.id === yo) || {}
      const manda = Boolean(perfil.is_admin || perfil.is_tournament_admin || t.admin_id === yo)
      const n = args.p_jornada
      // Una jornada son `rounds_per_matchday` rondas (849): la jornada n empieza en la ronda (n-1)·rpj+1.
      const empezada = T.rounds.some((r) => (r.tournament_id ?? 'torneo-1') === t.id && Math.ceil(r.round_number / (t.rounds_per_matchday || 1)) === n)
      const cerrada = empezada || T.tournament_matchday_closures.some((c) => c.tournament_id === t.id && c.matchday === n)
      const enRango = Number.isInteger(n) && n >= 1 && n <= t.swiss_rounds
      if (nombre === 'torneos_lista_jornada') {
        if (!yo) return no('Entra en tu cuenta para enviar tu lista.')
        if (t.format !== 'league') return no('Solo las ligas tienen lista por jornada.')
        if (['finished', 'cancelled', 'draft'].includes(t.status)) return no('La liga no admite listas ahora.')
        if (!enRango) return no('Esa jornada no existe en esta liga.')
        if (!T.tournament_registrations.some((r) => r.tournament_id === t.id && r.user_id === yo && r.status === 'active')) {
          return no('Solo los inscritos de la liga envían listas.')
        }
        if (cerrada) return no(`Las inscripciones de la jornada ${n} están cerradas.`)
        const ya = T.tournament_matchday_decklists.find((d) => d.tournament_id === t.id && d.user_id === yo && d.matchday === n)
        const fila = { tournament_id: t.id, user_id: yo, matchday: n, raw_text: args.p_texto, parsed_cards: args.p_cartas, submitted_at: new Date().toISOString() }
        if (ya) Object.assign(ya, fila)
        else T.tournament_matchday_decklists.push(fila)
        return { data: true, error: null }
      }
      if (nombre === 'torneos_quitar_lista_jornada') {
        if (!yo) return no('Entra en tu cuenta.')
        if (cerrada) return no(`Las inscripciones de la jornada ${n} están cerradas.`)
        const antes = T.tournament_matchday_decklists.length
        T.tournament_matchday_decklists = T.tournament_matchday_decklists.filter((d) => !(d.tournament_id === t.id && d.user_id === yo && d.matchday === n))
        return { data: T.tournament_matchday_decklists.length < antes, error: null }
      }
      if (nombre === 'torneos_cerrar_jornada') {
        if (!manda) return no('Solo quien lleva la liga cierra sus jornadas.')
        if (t.format !== 'league') return no('Solo las ligas tienen jornadas.')
        if (!enRango) return no('Esa jornada no existe en esta liga.')
        const habia = T.tournament_matchday_closures.some((c) => c.tournament_id === t.id && c.matchday === n)
        if (args.p_cerrar) {
          if (!habia) T.tournament_matchday_closures.push({ tournament_id: t.id, matchday: n, closed_at: new Date().toISOString() })
          return { data: !habia, error: null }
        }
        if (empezada) return no(`La jornada ${n} ya tiene pareos: deshazlos antes de reabrirla.`)
        T.tournament_matchday_closures = T.tournament_matchday_closures.filter((c) => !(c.tournament_id === t.id && c.matchday === n))
        return { data: habia, error: null }
      }
      // Publicar: la lista de esa jornada pasa a tournament_decklists.
      if (!manda) return no('Solo quien lleva la liga publica las listas.')
      const deJornada = T.tournament_matchday_decklists.filter((d) => d.tournament_id === t.id && d.matchday === n)
      for (const d of deJornada) {
        const ya = T.tournament_decklists.find((x) => x.tournament_id === t.id && x.user_id === d.user_id)
        const fila = { raw_text: d.raw_text, parsed_cards: d.parsed_cards, submitted_at: d.submitted_at, locked_at: new Date().toISOString() }
        if (ya) Object.assign(ya, fila)
        else T.tournament_decklists.push({ id: `deck-j${n}-${d.user_id}`, tournament_id: t.id, user_id: d.user_id, ...fila })
      }
      return { data: deJornada.length, error: null }
    }
    if (nombre === 'torneos_dar_de_baja' || nombre === 'torneos_resolver_como_juez') {
      const yo = sesion?.user?.id || null
      const perfil = T.user_profiles.find((p) => p.id === yo) || {}
      const manda = (t) =>
        Boolean(perfil.is_admin || perfil.is_tournament_admin || T.tournaments.find((x) => x.id === t)?.admin_id === yo)
      const juez = (t) =>
        T.judge_applications.some((j) => j.tournament_id === t && j.user_id === yo && j.status === 'approved')
      const no = (message) => ({ data: null, error: { code: 'P0001', message } })
      if (nombre === 'torneos_dar_de_baja') {
        const insc = T.tournament_registrations.find((i) => i.id === args.p_inscripcion)
        if (!insc) return no('Inscripción no encontrada.')
        if (!manda(insc.tournament_id) && !juez(insc.tournament_id)) {
          return no('Solo el organizador o un juez del torneo pueden dar de baja a un jugador.')
        }
        if (insc.status !== 'active') return { data: false, error: null }
        const t = T.tournaments.find((x) => x.id === insc.tournament_id)
        Object.assign(insc, { status: 'dropped', dropped_at: new Date().toISOString(), dropped_after_round_id: t?.current_round_id || null })
        return { data: true, error: null }
      }
      const m = T.tournament_matches.find((x) => x.id === args.p_partida)
      if (!m) return no('Mesa no encontrada.')
      const ronda = T.rounds.find((r) => r.id === m.round_id) || {}
      if (!manda(ronda.tournament_id) && !juez(ronda.tournament_id)) {
        return no('Solo el organizador o un juez del torneo pueden resolver una mesa.')
      }
      if (ronda.status !== 'active') return no('Esa ronda no está en juego.')
      if (['finished', 'bye', 'forfeit_a', 'forfeit_b', 'forfeit_both'].includes(m.status)) {
        return no('Esa mesa ya está cerrada: corregirla es cosa del organizador.')
      }
      const r = args.p_resultado
      const ganador = ['a_wins', 'forfeit_b'].includes(r) ? m.player_a_id : ['b_wins', 'forfeit_a'].includes(r) ? m.player_b_id : null
      Object.assign(m, { status: r.startsWith('forfeit') ? r : 'finished', finished_at: new Date().toISOString() })
      const ya = T.match_results.find((x) => x.match_id === m.id)
      const fila = { match_id: m.id, result: r, winner_id: ganador, resolved_by: yo }
      if (ya) Object.assign(ya, fila)
      else T.match_results.push({ id: `res-juez-${m.id}`, created_at: new Date().toISOString(), ...fila })
      return { data: true, error: null }
    }

    // ── Las repeticiones (tanda 480) ──
    //
    // Sobre la tabla, como en Postgres: guardar la MISMA partida dos veces
    // no la duplica (por persona), y abrir una ajena solo vale si está
    // compartida. La de verdad, con sus topes, se prueba contra PostgreSQL
    // en sql-repeticiones.sql; esta es para que el navegador se comporte
    // igual.
    if (nombre === 'repeticiones_guardar') {
      const yo = sesion?.user?.id
      if (!yo) return { data: null, error: { code: '42501', message: 'permission denied for function repeticiones_guardar' } }
      const texto = String(args.p_registro || '')
      if (texto.length < 100) return { data: null, error: { code: '22023', message: 'Eso no parece el registro de una partida.' } }
      const ya = T.replays.find((r) => r.user_id === yo && r.registro === texto)
      const mazo = (k) => String(args.p_mazos?.[k] || '').trim().slice(0, 120) || null
      if (ya) {
        if (args.p_titulo) ya.titulo = String(args.p_titulo).slice(0, 120)
        if (args.p_compartida != null) ya.compartida = Boolean(args.p_compartida)
        ya.mazo_a = mazo(0) ?? ya.mazo_a ?? null
        ya.mazo_b = mazo(1) ?? ya.mazo_b ?? null
        return { data: [{ id: ya.id, compartida: ya.compartida, nueva: false }], error: null }
      }
      const fila = {
        id: Math.random().toString(16).slice(2, 12).padEnd(10, '0'),
        user_id: yo,
        titulo: String(args.p_titulo || 'Repetición').slice(0, 120),
        registro: texto,
        jugador_a: args.p_jugadores?.[0] || null,
        jugador_b: args.p_jugadores?.[1] || null,
        ganador: args.p_ganador || null,
        turnos: args.p_turnos ?? null,
        compartida: Boolean(args.p_compartida),
        mazo_a: mazo(0),
        mazo_b: mazo(1),
        notas: [],
        publica: false,
        arquetipos: null,
        publicada_at: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }
      T.replays.push(fila)
      return { data: [{ id: fila.id, compartida: fila.compartida, nueva: true }], error: null }
    }
    if (nombre === 'repeticiones_leer' || nombre === 'repeticiones_resumen') {
      const yo = sesion?.user?.id
      const r = T.replays.find((x) => x.id === args.p_id && (x.compartida || (nombre === 'repeticiones_leer' && yo && x.user_id === yo)))
      if (!r) return { data: [], error: null }
      if (nombre === 'repeticiones_resumen') return { data: [{ titulo: r.titulo, jugador_a: r.jugador_a, jugador_b: r.jugador_b, turnos: r.turnos }], error: null }
      return { data: [{ registro: r.registro, titulo: r.titulo, jugador_a: r.jugador_a, jugador_b: r.jugador_b, turnos: r.turnos, created_at: r.created_at, mia: r.user_id === yo, compartida: r.compartida, notas: r.notas || [], mazo_a: r.mazo_a ?? null, mazo_b: r.mazo_b ?? null }], error: null }
    }
    // Los puzles (tanda 521), con las puertas de las funciones de verdad.
    if (nombre === 'puzles_crear') {
      const yo = sesion?.user?.id
      const no = (message, code = 'P0001') => ({ data: null, error: { code, message } })
      if (!yo) return no('Hace falta iniciar sesión.', '28000')
      const r = T.replays.find((x) => x.id === args.p_repeticion && x.user_id === yo)
      if (!r) return no('Solo se hacen puzles de repeticiones tuyas: guárdala primero.', '42501')
      const opciones = (args.p_opciones || []).map((o) => String(o ?? '').trim()).filter(Boolean)
      if (opciones.length < 2 || opciones.length > 4) return no('Hacen falta de 2 a 4 opciones.', '22023')
      if (!(args.p_correcta >= 0 && args.p_correcta < opciones.length)) return no('new row violates check constraint "replay_puzzles_correcta"', '23514')
      const fila = { id: Math.random().toString(16).slice(2, 12).padEnd(10, '0'), replay_id: r.id, user_id: yo, foto: args.p_foto, pregunta: String(args.p_pregunta).trim(), opciones, correcta: args.p_correcta, explicacion: String(args.p_explicacion).trim(), created_at: new Date().toISOString() }
      T.replay_puzzles.push(fila)
      r.compartida = true
      return { data: fila.id, error: null }
    }
    if (nombre === 'puzles_responder') {
      const yo = sesion?.user?.id
      const pz = T.replay_puzzles.find((x) => x.id === args.p_puzle && (x.user_id === yo || T.replays.some((r) => r.id === x.replay_id && r.compartida)))
      if (!pz) return { data: null, error: { code: 'P0002', message: 'Ese puzle no existe o ya no se comparte.' } }
      if (!(args.p_opcion >= 0 && args.p_opcion < pz.opciones.length)) return { data: null, error: { code: '22023', message: 'Esa opción no es de este puzle.' } }
      if (yo && !T.replay_puzzle_answers.some((a) => a.puzzle_id === pz.id && a.user_id === yo)) T.replay_puzzle_answers.push({ puzzle_id: pz.id, user_id: yo, opcion: args.p_opcion })
      const recuento = pz.opciones.map((_, k) => T.replay_puzzle_answers.filter((a) => a.puzzle_id === pz.id && a.opcion === k).length)
      const tuya = yo ? (T.replay_puzzle_answers.find((a) => a.puzzle_id === pz.id && a.user_id === yo)?.opcion ?? null) : null
      return { data: [{ correcta: pz.correcta, explicacion: pz.explicacion, recuento, tuya }], error: null }
    }
    if (nombre === 'puzles_lista') {
      const autor = (id) => {
        const p = T.user_profiles.find((x) => x.id === id)
        return p ? p.display_name || p.username : null
      }
      const filas = T.replay_puzzles
        .filter((pz) => T.replays.some((r) => r.id === pz.replay_id && r.compartida))
        .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
        .slice(0, Math.min(Math.max(args.p_limite || 20, 1), 50))
        .map((pz) => {
          const resp = T.replay_puzzle_answers.filter((a) => a.puzzle_id === pz.id)
          return { id: pz.id, pregunta: pz.pregunta, created_at: pz.created_at, autor: autor(pz.user_id), respuestas: resp.length, aciertos: resp.filter((a) => a.opcion === pz.correcta).length }
        })
      return { data: filas, error: null }
    }
    // Publicar como partida de ejemplo y la lista de un mazo (tanda 520),
    // con las puertas de las funciones de verdad.
    if (nombre === 'repeticiones_publicar') {
      const yo = sesion?.user?.id
      const no = (message, code = 'P0001') => ({ data: null, error: { code, message } })
      if (!yo) return no('Hace falta iniciar sesión.', '28000')
      const r = T.replays.find((x) => x.id === args.p_id)
      if (!r) return no('Esa repetición no existe.', 'P0002')
      const admin = T.user_profiles.find((p) => p.id === yo)?.is_admin
      if (!args.p_publica) {
        if (r.user_id !== yo && !admin) return no('Solo quien la publicó puede quitarla de la lista.', '42501')
        Object.assign(r, { publica: false, publicada_at: null })
        return { data: false, error: null }
      }
      if (r.user_id !== yo) return no('Solo quien la guardó puede publicarla.', '42501')
      const ids = [...new Set((args.p_arquetipos || []).filter((x) => /^[a-z0-9][a-z0-9-]{0,79}$/.test(x || '')))].slice(0, 2)
      if (!ids.length) return no('Ninguno de los dos mazos es de los del meta: no saldría en ninguna ficha.')
      if (T.replays.filter((x) => x.user_id === yo && x.publica && x.compartida && x.id !== r.id).length >= 30) return no('Caben 30 partidas publicadas por persona: quita alguna antes.')
      Object.assign(r, { publica: true, compartida: true, arquetipos: ids, publicada_at: r.publicada_at || new Date().toISOString() })
      return { data: true, error: null }
    }
    if (nombre === 'repeticiones_publicas') {
      const autor = (id) => {
        const p = T.user_profiles.find((x) => x.id === id)
        return p ? p.display_name || p.username : null
      }
      const filas = T.replays
        .filter((r) => r.publica && r.compartida && (r.arquetipos || []).includes(args.p_arquetipo))
        .sort((a, b) => String(b.publicada_at).localeCompare(String(a.publicada_at)))
        .slice(0, Math.min(Math.max(args.p_limite || 12, 1), 50))
        .map((r) => ({ id: r.id, titulo: r.titulo, jugador_a: r.jugador_a, jugador_b: r.jugador_b, ganador: r.ganador, turnos: r.turnos, mazo_a: r.mazo_a, mazo_b: r.mazo_b, publicada_at: r.publicada_at, autor: autor(r.user_id) }))
      return { data: filas, error: null }
    }
    // Adjuntar y quitar la repetición de una mesa (tanda 496), con las
    // mismas puertas que las funciones de verdad: solo un jugador de esa
    // mesa, solo una repetición suya, y tres como mucho (un BO3).
    if (nombre === 'torneos_adjuntar_repeticion' || nombre === 'torneos_quitar_repeticion') {
      const yo = sesion?.user?.id
      const no = (message, code = 'P0001') => ({ data: null, error: { code, message } })
      if (!yo) return no('Hace falta iniciar sesión.', '28000')
      if (nombre === 'torneos_quitar_repeticion') {
        const antes = T.tournament_match_replays.length
        T.tournament_match_replays = T.tournament_match_replays.filter((x) => !(x.match_id === args.p_partida && x.replay_id === args.p_repeticion && x.user_id === yo))
        return { data: T.tournament_match_replays.length < antes, error: null }
      }
      const m = T.tournament_matches.find((x) => x.id === args.p_partida)
      if (!m || (m.player_a_id !== yo && m.player_b_id !== yo)) return no('Solo los dos jugadores de una partida pueden adjuntarle su repetición.', '42501')
      const r = T.replays.find((x) => x.id === args.p_repeticion && x.user_id === yo)
      if (!r) return no('Esa repetición no es tuya: guárdala primero en «Tus repeticiones».', '42501')
      if (T.tournament_match_replays.some((x) => x.match_id === m.id && x.replay_id === r.id)) return { data: true, error: null }
      if (T.tournament_match_replays.filter((x) => x.match_id === m.id && x.user_id === yo).length >= 3) return no('Caben tres repeticiones tuyas por partida (una por juego de un BO3): quita una antes.')
      r.compartida = true
      T.tournament_match_replays.push({ match_id: m.id, user_id: yo, replay_id: r.id, created_at: new Date().toISOString() })
      return { data: true, error: null }
    }

    // La repetición DE MESA (tanda 555): la añade y la quita quien lleva el
    // torneo o un juez aprobado, con las mismas puertas que la función.
    // Los enlaces cortos (tanda 591), con las puertas de las funciones de
    // verdad: la forma, el tamaño y la misma carga, el mismo id.
    // «Tus números» de los retos (841): lo que siembre la prueba, para ver
    // que una partida jugada en otro aparato baja al navegador.
    // «Hoy en PokeDoc» (842): lo que siembre la prueba; sin semilla, como
    // sin la migración (la función no existe).
    if (nombre === 'retos_comunidad') {
      const d = typeof window !== 'undefined' ? window.__FAKE_RETOS_COMUNIDAD__ : null
      return d ? { data: d, error: null } : { data: null, error: { code: 'PGRST202', message: 'Could not find the function public.retos_comunidad' } }
    }
    // La portada nueva (844): la clasificación por periodo y los sucesos de
    // la comunidad. Sin semilla, como sin la migración.
    if (nombre === 'portada_clasificacion') {
      const d = typeof window !== 'undefined' ? window.__FAKE_CLASIFICACION__ : null
      const p = args.p_periodo === 'mes' ? 'mes' : 'semana'
      return d ? { data: { periodo: p, ...(d[p] || d) }, error: null } : { data: null, error: { code: 'PGRST202', message: 'Could not find the function public.portada_clasificacion' } }
    }
    // Los eventos (1192): `window.__FAKE_EVENTOS__` (cada uno con `asistentes`:
    // [{ user_id, oculto }]), o «no existe» como sin la migración.
    // El hilo de un evento firmado por PokeDoc (1198): como la función de la
    // base (hilo y primer mensaje sin autor, `de_pokedoc`), o «no existe» con
    // `__SIN_1198__`.
    if (nombre === 'evento_hilo') {
      const evs = typeof window !== 'undefined' ? window.__FAKE_EVENTOS__ : null
      if (!evs || window.__SIN_1198__) return { data: null, error: { code: 'PGRST202', message: 'Could not find the function public.evento_hilo' } }
      const yo = T.user_profiles.find((x) => x.id === quienSoy)
      if (!yo?.is_admin) return { data: null, error: { code: '42501', message: 'Solo el equipo abre los hilos de los eventos' } }
      const e = evs.find((x) => x.id === args.p_evento)
      if (!e) return { data: null, error: { code: 'P0002', message: 'Ese evento no existe' } }
      T.forum_threads = T.forum_threads || []
      T.forum_posts = T.forum_posts || []
      const hilo = e.hilo_id && T.forum_threads.find((t) => t.id === e.hilo_id)
      if (hilo) {
        const primero = T.forum_posts.filter((p) => p.thread_id === hilo.id).sort((a, b) => new Date(a.created_at) - new Date(b.created_at))[0]
        if (primero) Object.assign(primero, { author_id: null, body_html: args.p_cuerpo, edited_at: new Date().toISOString() })
        Object.assign(hilo, { title: args.p_titulo.slice(0, 150), prefix: args.p_prefijo ?? hilo.prefix, author_id: null, de_pokedoc: true })
        if ((hilo.post_count ?? 1) <= 1) hilo.last_post_author_id = null
        return { data: hilo.id, error: null }
      }
      const foro = (T.forum_boards || []).find((b) => b.slug === 'eventos')
      if (!foro) return { data: null, error: { code: 'P0002', message: 'Falta el foro «Eventos y quedadas»' } }
      const ahora = new Date().toISOString()
      const id = `hilo-${Math.random().toString(36).slice(2, 10)}`
      T.forum_threads.push({ id, board_id: foro.id, author_id: null, title: args.p_titulo.slice(0, 150), prefix: args.p_prefijo, de_pokedoc: true, is_pinned: false, is_locked: false, view_count: 0, post_count: 1, last_post_at: ahora, last_post_author_id: null, created_at: ahora })
      T.forum_posts.push({ id: `p-${id}`, thread_id: id, author_id: null, body_html: args.p_cuerpo, created_at: ahora })
      e.hilo_id = id
      return { data: id, error: null }
    }
    if (nombre === 'eventos_lista' || nombre === 'evento_ficha' || nombre === 'evento_voy') {
      const evs = typeof window !== 'undefined' ? window.__FAKE_EVENTOS__ : null
      if (!evs) return { data: null, error: { code: 'PGRST202', message: `Could not find the function public.${nombre}` } }
      const yo = quienSoy === 'none' ? null : quienSoy
      const json = (e, n) => {
        const as = e.asistentes || []
        const caras = as.filter((a) => !a.oculto).slice(0, n).map((a) => { const p = T.user_profiles.find((x) => x.id === a.user_id) || { id: a.user_id }; return { id: p.id, username: p.username, display_name: p.display_name, avatar_url: p.avatar_url || null } })
        const mia = as.find((a) => a.user_id === yo)
        const { asistentes, ...resto } = e
        // 1295: tu puesto contando a todos (también los «sin decirlo»); `__SIN_1295__` lo quita.
        const extra = (typeof window !== 'undefined' && window.__SIN_1295__) ? {} : { mi_numero: mia ? as.indexOf(mia) + 1 : 0 }
        return { ...resto, van: as.length, caras, voy: !!mia, oculto: !!mia?.oculto, ...extra }
      }
      const pub = evs.filter((e) => e.publicado !== false)
      if (nombre === 'eventos_lista') return { data: pub.slice().sort((a, b) => new Date(a.empieza) - new Date(b.empieza)).map((e) => json(e, 5)), error: null }
      if (nombre === 'evento_ficha') { const e = pub.find((x) => x.slug === args.p_slug); return { data: e ? json(e, 500) : null, error: null } }
      if (!yo) return { data: null, error: { code: '42501', message: 'permission denied for function evento_voy' } }
      const e = pub.find((x) => x.id === args.p_evento)
      if (!e) return { data: null, error: { code: 'P0001', message: 'Ese evento no existe' } }
      e.asistentes = (e.asistentes || []).filter((a) => a.user_id !== yo)
      if (args.p_voy !== false) e.asistentes.push({ user_id: yo, oculto: !!args.p_oculto })
      return { data: { voy: args.p_voy !== false, oculto: args.p_voy !== false && !!args.p_oculto, van: e.asistentes.length }, error: null }
    }
    // Quién tiene lo que buscas (1415): lo que diga la prueba si vas; sin
    // `__FAKE_EVENTO_CRUCES__`, «no existe» (sin la migración).
    if (nombre === 'evento_cruces') {
      const d = typeof window !== 'undefined' ? window.__FAKE_EVENTO_CRUCES__ : null
      if (!d) return { data: null, error: { code: 'PGRST202', message: 'Could not find the function public.evento_cruces' } }
      const yo = quienSoy === 'none' ? null : quienSoy
      const e = (window.__FAKE_EVENTOS__ || []).find((x) => x.id === args.p_evento)
      const voy = yo && (e?.asistentes || []).some((a) => a.user_id === yo)
      return { data: voy ? d : [], error: null }
    }
    // El panel de analítica (848): lo que diga la prueba, o «no existe».
    // El Resumen de la 1066: lo que diga la prueba, o «no existe» (sin la migración 1065).
    if (nombre === 'admin_analitica_resumen') {
      const d = typeof window !== 'undefined' ? window.__FAKE_RESUMEN__ : null
      return d ? { data: { ...d, dias: args.p_dias }, error: null } : { data: null, error: { code: 'PGRST202', message: 'Could not find the function public.admin_analitica_resumen' } }
    }
    if (nombre === 'admin_analitica') {
      const d = typeof window !== 'undefined' ? window.__FAKE_ANALITICA__ : null
      return d ? { data: { ...d, dias: args.p_dias }, error: null } : { data: null, error: { code: 'PGRST202', message: 'Could not find the function public.admin_analitica' } }
    }
    if (nombre === 'portada_comunidad') {
      const d = typeof window !== 'undefined' ? window.__FAKE_COMUNIDAD_SUCESOS__ : null
      return d ? { data: d.slice(0, args.p_limite || 12), error: null } : { data: null, error: { code: 'PGRST202', message: 'Could not find the function public.portada_comunidad' } }
    }
    if (nombre === 'retos_mis_numeros' && typeof window !== 'undefined' && window.__FAKE_RETOS_NUMEROS__) {
      return { data: window.__FAKE_RETOS_NUMEROS__, error: null }
    }
    if (nombre === 'enlace_corto_crear') {
      const tipo = args.p_tipo
      const carga = String(args.p_carga || '')
      const no = (message) => ({ data: null, error: { code: '22023', message } })
      if (!['repeticion', 'posicion'].includes(tipo)) return no('Ese tipo de enlace no existe.')
      if (carga.length < 8 || carga.length > 60000) return no('Eso no cabe en un enlace corto: usa el largo.')
      if ((tipo === 'repeticion' && !/^(p|t)=[A-Za-z0-9_-]+$/.test(carga)) || (tipo === 'posicion' && !/^pos=[A-Za-z0-9_-]+$/.test(carga))) return no('Eso no es un enlace de PokeDoc.')
      const ya = T.enlaces_cortos.find((e) => e.tipo === tipo && e.carga === carga)
      if (ya) return { data: ya.id, error: null }
      const letras = 'abcdefghjkmnpqrstuvwxyz23456789'
      const id = Array.from({ length: 8 }, () => letras[Math.floor(Math.random() * letras.length)]).join('')
      T.enlaces_cortos.push({ id, tipo, carga, creado_at: new Date().toISOString() })
      return { data: id, error: null }
    }
    if (nombre === 'enlace_corto_leer') {
      const e = T.enlaces_cortos.find((x) => x.id === args.p_id)
      return { data: e ? [{ tipo: e.tipo, carga: e.carga }] : [], error: null }
    }

    if (nombre === 'torneos_juez_adjuntar_repeticion' || nombre === 'torneos_juez_quitar_repeticion') {
      const yo = sesion?.user?.id
      const no = (message, code = 'P0001') => ({ data: null, error: { code, message } })
      if (!yo) return no('Hace falta iniciar sesión.', '28000')
      const m = T.tournament_matches.find((x) => x.id === args.p_partida)
      const t = m && T.rounds.find((r) => r.id === m.round_id)?.tournament_id
      const perfil = T.user_profiles.find((x) => x.id === yo) || {}
      const manda = Boolean(perfil.is_admin || perfil.is_tournament_admin || T.tournaments.find((x) => x.id === t)?.admin_id === yo)
      const juez = T.judge_applications.some((j) => j.tournament_id === t && j.user_id === yo && j.status === 'approved')
      if (!m) return no('Esa mesa no existe.', 'P0002')
      if (!manda && !juez) return no('Solo quien lleva el torneo y sus jueces añaden la repetición de una mesa.', '42501')
      if (nombre === 'torneos_juez_quitar_repeticion') {
        const antes = T.tournament_match_replays.length
        T.tournament_match_replays = T.tournament_match_replays.filter((x) => !(x.match_id === m.id && x.replay_id === args.p_repeticion && x.publica))
        return { data: T.tournament_match_replays.length < antes, error: null }
      }
      if (['pending', 'bye'].includes(m.status) || !m.player_b_id) return no('Esa mesa no tiene partida que ver (sin empezar, o un bye).')
      const r = T.replays.find((x) => x.id === args.p_repeticion && x.user_id === yo)
      if (!r) return no('Esa repetición no es tuya: guárdala primero.', '42501')
      if (T.tournament_match_replays.filter((x) => x.match_id === m.id && x.publica && x.replay_id !== r.id).length >= 3) return no('Caben tres repeticiones por mesa (una por partida de un BO3): quita una antes.')
      r.compartida = true
      const ya = T.tournament_match_replays.find((x) => x.match_id === m.id && x.replay_id === r.id)
      if (ya) ya.publica = true
      else T.tournament_match_replays.push({ match_id: m.id, user_id: yo, replay_id: r.id, created_at: new Date().toISOString(), publica: true })
      return { data: true, error: null }
    }

    // Marcar un premio como dado (tanda 516), con las puertas de la función
    // de verdad: quien lleva el torneo, terminado, y a quien lo jugó.
    if (nombre === 'torneos_premio_entregado') {
      const yo = sesion?.user?.id
      const no = (message, code = 'P0001') => ({ data: null, error: { code, message } })
      const t = T.tournaments.find((x) => x.id === args.p_torneo)
      const perfil = T.user_profiles.find((p) => p.id === yo)
      if (!yo) return no('Hace falta iniciar sesión.', '28000')
      if (!t || !(t.admin_id === yo || perfil?.is_admin || perfil?.is_tournament_admin)) return no('Solo quien lleva el torneo apunta los premios dados.', '42501')
      if (t.status !== 'finished') return no('Los premios se dan con el torneo terminado.')
      if (!T.tournament_registrations.some((r) => r.tournament_id === t.id && r.user_id === args.p_usuario)) return no('Esa persona no jugó este torneo.')
      const esta = (f) => f.tournament_id === t.id && f.user_id === args.p_usuario
      if (!args.p_entregado) T.tournament_prize_deliveries = T.tournament_prize_deliveries.filter((f) => !esta(f))
      else if (!T.tournament_prize_deliveries.some(esta)) T.tournament_prize_deliveries.push({ tournament_id: t.id, user_id: args.p_usuario, delivered_at: new Date().toISOString(), delivered_by: yo })
      return { data: Boolean(args.p_entregado), error: null }
    }

    // Y si la prueba dice qué tiene que devolver, se devuelve: la RPC de
    // reportar contesta 'esperando' o 'conciliado' y el cliente pinta
    // cosas distintas.
    // La portada en tres olas (1017): `portada_hoy`, `portada_foro` y
    // `foro_resumen`, CALCULADAS de las tablas con las mismas reglas que las
    // funciones de la base (devolverlas a mano probaría la semilla). Con
    // `window.__SIN_1017__`, como sin la migración.
    if (nombre === 'portada_hoy' || nombre === 'portada_foro' || nombre === 'foro_resumen') {
      if (typeof window !== 'undefined' && window.__SIN_1017__) return { data: null, error: { code: 'PGRST202', message: `Could not find the function public.${nombre}` } }
      // Una tabla que «no existe» (__SIN_TABLAS__) tumba la función entera,
      // como en Postgres (42P01): el cliente hace entonces lo de antes.
      const faltan = (typeof window !== 'undefined' && window.__SIN_TABLAS__) || []
      const lee = nombre === 'portada_hoy' ? ['user_collection_value', 'user_collection', 'tcg_card_prices', 'tournaments', 'tournament_registrations', 'tcg_sets', 'user_progress', 'guides', 'user_decks', 'forum_subscriptions', 'forum_threads', 'forum_thread_reads', 'course_review_queue', 'forum_posts']
        : nombre === 'portada_foro' ? ['forum_boards', 'forum_threads', 'forum_posts', 'forum_thread_reads', 'user_profiles']
        : ['forum_sections', 'forum_boards', 'forum_threads', 'forum_posts', 'forum_thread_reads', 'user_profiles']
      const falta = lee.find((t) => faltan.includes(t))
      if (falta) return { data: null, error: { code: '42P01', message: `relation "public.${falta}" does not exist` } }
      const yo = sesion?.user?.id || null
      const ms = (x) => (x ? Date.parse(x) : NaN)
      const perfilJson = (p) => ({ id: p.id, username: p.username ?? null, display_name: p.display_name ?? null, avatar_url: p.avatar_url ?? null, level: p.level ?? null, total_xp: p.total_xp ?? null, hide_activity: p.hide_activity ?? false, is_admin: p.is_admin ?? false, is_moderator: p.is_moderator ?? false })
      const perfiles = (ids) => Object.fromEntries(T.user_profiles.filter((p) => ids.includes(p.id)).map((p) => [p.id, perfilJson(p)]))
      const hasta = yo ? T.user_profiles.find((p) => p.id === yo)?.forum_read_all_at || null : null
      // La referencia de `estaSinLeer`: tu marca del tema o «todo leído», la más nueva.
      const ref = (t) => {
        const propia = (T.forum_thread_reads || []).find((x) => x.user_id === yo && x.thread_id === t.id)?.last_read_at
        const r = [propia, hasta].filter(Boolean).sort((x, y) => ms(x) - ms(y)).pop()
        return r || null
      }
      const sinLeer = (t) => Boolean(yo && t.last_post_at && (!t.last_post_author_id || t.last_post_author_id !== yo) && (!ref(t) || ms(t.last_post_at) > ms(ref(t))))
      if (nombre === 'portada_hoy') {
        if (!yo) return { data: null, error: null }
        const hoy = new Date().toISOString().slice(0, 10)
        const hace60 = new Date(Date.now() - 60 * 86400e3).toISOString().slice(0, 10)
        const lineas = (T.user_collection || []).filter((l) => l.user_id === yo)
        const { valorDeLineas } = await import('./mi-coleccion/datos.js')
        const { guideHasCourse } = await import('./guia-contenido.js')
        const precios = new Map((T.tcg_card_prices || []).map((f) => [f.card_id, f]))
        const cantidad = (l) => Math.max(0, Number(l.cantidad ?? 1) || 0)
        const registros = (T.tournament_registrations || []).filter((r) => r.user_id === yo && (r.status || 'active') === 'active').map((r) => r.tournament_id)
        const abierto = T.tournaments.filter((t) => t.status === 'registration_open' && ms(t.start_at) >= Date.now()).sort((a, b) => ms(a.start_at) - ms(b.start_at))[0]
        const progreso = (T.user_progress || []).filter((p) => p.user_id === yo && p.status != null && p.status !== 'completed' && p.started_at).sort((a, b) => ms(b.started_at) - ms(a.started_at)).slice(0, 4)
          .map((p) => { const g = T.guides.find((x) => x.id === p.guide_id); return g ? { guide_id: p.guide_id, current_block: p.current_block ?? null, status: p.status, started_at: p.started_at, read_at: p.read_at ?? null, guia: { id: g.id, slug: g.slug, title: g.title, estimated_mins: g.estimated_mins ?? null, bloques: Array.isArray(g.blocks) ? g.blocks.length : 0, curso: guideHasCourse(g) } } : null }).filter(Boolean)
        const mazos = (T.user_decks || []).filter((d) => d.user_id === yo).sort((a, b) => ms(b.updated_at) - ms(a.updated_at)).slice(0, 3)
          .map((d) => ({ id: d.id, name: d.name, updated_at: d.updated_at, cartas: (Array.isArray(d.cards) ? d.cards : []).reduce((t, c) => t + (Number(c.n) || 0), 0) }))
        const subs = (T.forum_subscriptions || []).filter((s) => s.user_id === yo).sort((a, b) => ms(b.created_at) - ms(a.created_at)).slice(0, 200)
        const nuevos = subs.map((s) => T.forum_threads.find((t) => t.id === s.thread_id)).filter((t) => t && sinLeer(t)).sort((a, b) => ms(b.last_post_at) - ms(a.last_post_at))
        const perfil = T.user_profiles.find((p) => p.id === yo) || {}
        const mios = (T.user_progress || []).filter((p) => p.user_id === yo)
        return { data: {
          dia: hoy,
          valor: {
            historia: (T.user_collection_value || []).filter((h) => h.user_id === yo && String(h.dia) >= hace60).sort((a, b) => String(a.dia).localeCompare(String(b.dia))).map((h) => ({ dia: h.dia, valor: h.valor })),
            ahora: { valor: valorDeLineas(lineas, precios), copias: lineas.reduce((t, l) => t + cantidad(l), 0), lineas: lineas.length, distintas: new Set(lineas.map((l) => l.card_id)).size, sin_precio: 0 },
          },
          torneos: T.tournaments.filter((t) => registros.includes(t.id)).map((t) => ({ id: t.id, slug: t.slug, name: t.name, start_at: t.start_at, status: t.status, format: t.format ?? 'standard', matchday_dates: t.matchday_dates ?? null,
            // 1394: el podio congelado y cuándo se cerró; con `__SIN_1394__`, como sin su migración.
            ...(typeof window !== 'undefined' && window.__SIN_1394__ ? {} : { podium: t.podium ?? null, updated_at: t.updated_at ?? null }) })),
          abierto: abierto ? { id: abierto.id, slug: abierto.slug, name: abierto.name, start_at: abierto.start_at } : null,
          sets: (T.tcg_sets || []).filter((s) => (s.market || 'WEST') === 'WEST' && s.serie_id != null && s.serie_id !== 'tcgp' && s.release_date && String(s.release_date).slice(0, 10) >= hoy).sort((a, b) => String(a.release_date).localeCompare(String(b.release_date))).slice(0, 3)
            .map((s) => ({ name: s.name ?? null, name_en: s.name_en ?? null, release_date: s.release_date, logo_tcggo: s.logo_tcggo ?? null, logo_scrydex: s.logo_scrydex ?? null, oculto: s.oculto ?? false, tcggo_id: s.tcggo_id ?? null })),
          sigue: { progreso, mazos },
          hilos: { cuenta: nuevos.length, uno: nuevos[0]?.id || null, titulo: nuevos[0]?.title || null },
          retos: (typeof window !== 'undefined' && window.__FAKE_RETOS_NUMEROS__) || null,
          comunidad: (typeof window !== 'undefined' && window.__FAKE_RETOS_COMUNIDAD__) || null,
          // 1742: las tarjetas de «Para ti»; sin ellas, como sin su migración.
          ...(typeof window !== 'undefined' && window.__PARA_TI__ ? { para_ti: window.__PARA_TI__, cruces: window.__CRUCES__ ?? null } : {}),
          repaso: (T.course_review_queue || []).filter((q) => q.user_id === yo && ms(q.review_after) <= Date.now()).length,
          pasos: { logro: (perfil.achievements || []).includes('primeros_pasos'), leer: mios.some((p) => p.read_at), curso: mios.some((p) => p.status === 'completed'), foro: T.forum_posts.some((m) => m.author_id === yo) },
        }, error: null }
      }
      if (nombre === 'portada_foro') {
        const desde = ms(args.p_desde) || new Date(new Date().setHours(0, 0, 0, 0)).getTime()
        const visibles = T.forum_boards.filter((b) => !b.is_hidden)
        const porFecha = (a, b) => (ms(b.last_post_at) || -1) - (ms(a.last_post_at) || -1)
        const temas = T.forum_threads.filter((t) => visibles.some((b) => b.id === t.board_id)).sort(porFecha).slice(0, 4)
        const deHoy = T.forum_posts.filter((m) => ms(m.created_at) >= desde).slice(0, 1000)
        const hoy = {}
        for (const m of deHoy) hoy[m.thread_id] = (hoy[m.thread_id] || 0) + 1
        const top = [...temas].sort((a, b) => (hoy[b.id] || 0) - (hoy[a.id] || 0) || porFecha(a, b))[0]
        const ultimos = top ? T.forum_posts.filter((m) => m.thread_id === top.id).sort((a, b) => ms(b.created_at) - ms(a.created_at)).slice(0, 10).map((m) => ({ id: m.id, author_id: m.author_id ?? null, body_html: String(m.body_html || '').slice(0, 1500), created_at: m.created_at })) : []
        const nuevos = {}
        for (const t of temas) {
          if (!sinLeer(t)) continue
          if (top && t.id === top.id) {
            const r = ref(t)
            nuevos[t.id] = r ? Math.max(ultimos.filter((u) => ms(u.created_at) > ms(r) && u.author_id !== yo).length, 1) : Math.min(t.post_count || 1, 10)
          } else nuevos[t.id] = 1
        }
        const ultimoDe = {}
        for (const u of ultimos) if (u.author_id && !(u.author_id in ultimoDe)) ultimoDe[u.author_id] = ms(u.created_at)
        const campos = (t) => ({ id: t.id, title: t.title ?? null, prefix: t.prefix ?? null, post_count: t.post_count ?? null, created_at: t.created_at ?? null, last_post_at: t.last_post_at ?? null, author_id: t.author_id ?? null, last_post_author_id: t.last_post_author_id ?? null, board_id: t.board_id ?? null })
        return { data: {
          temas: (top ? [top, ...temas.filter((t) => t !== top)] : temas).map(campos),
          foros: Object.fromEntries(visibles.map((b) => [b.id, b.name])),
          hoy,
          escribiendo: new Set(deHoy.map((m) => m.author_id)).size,
          ultimo: ultimos[0] || null,
          participantes: Object.keys(ultimoDe).sort((a, b) => ultimoDe[b] - ultimoDe[a]),
          perfiles: perfiles([...temas.flatMap((t) => [t.author_id, t.last_post_author_id]), ...ultimos.map((u) => u.author_id)].filter(Boolean)),
          nuevos,
          sesion: Boolean(yo),
        }, error: null }
      }
      // foro_resumen
      const foros = resumenDeForos().filter((f) => !f.is_hidden).sort((a, b) => (a.position || 0) - (b.position || 0))
      const nuevos = {}
      for (const t of T.forum_threads) if (sinLeer(t)) nuevos[t.board_id] = (nuevos[t.board_id] || 0) + 1
      const p = yo ? T.user_profiles.find((x) => x.id === yo) : null
      return { data: {
        secciones: [...T.forum_sections].sort((a, b) => (a.position || 0) - (b.position || 0)),
        foros,
        nuevos,
        perfiles: perfiles(foros.map((f) => f.last_post_author_id).filter(Boolean)),
        // 1198: los foros cuyo último mensaje es el primero de un hilo de PokeDoc.
        pokedoc: foros.filter((f) => { const t = T.forum_threads.find((x) => x.id === f.last_thread_id); return !f.last_post_author_id && t?.de_pokedoc && (t.post_count ?? 1) <= 1 }).map((f) => f.id),
        rol: p ? { staff: Boolean(p.is_admin || p.is_moderator), admin: Boolean(p.is_admin) } : null,
        marcas: Boolean(yo),
      }, error: null }
    }
    const respuesta = (typeof window !== 'undefined' && window.__RPC_RESPUESTAS__) || {}
    // Una respuesta puede ser una función de los argumentos (1079: el
    // escaparate por secciones contesta distinto a cada filtro).
    if (nombre in respuesta) {
      return { data: typeof respuesta[nombre] === 'function' ? respuesta[nombre](args) : respuesta[nombre], error: null }
    }
    // La ficha de otra persona de una vez (1531), con la regla de la base: el
    // nombre sin mayúsculas ni comodines, la reputación y las dos cuentas de la
    // tarjeta de Cambios como las cuenta la web. Con `__SIN_1531__`, la base
    // sin la migración. La de verdad se prueba contra PostgreSQL (test-tanda-1531).
    // Los totales de cada curso (1585). Sin __FAKE_CIFRAS_CURSOS__, como sin la migración.
    if (nombre === 'cifras_de_cursos') {
      const todas = typeof window !== 'undefined' ? window.__FAKE_CIFRAS_CURSOS__ : null
      if (!todas) return { data: null, error: { code: 'PGRST202', message: 'Could not find the function public.cifras_de_cursos' } }
      return { data: todas.filter((f) => !args.p_ids || args.p_ids.includes(f.guide_id)), error: null }
    }
    if (nombre === 'ficha_de_persona') {
      if (typeof window !== 'undefined' && (window.__SIN_1531__ || window.__SIN_1224__)) return { data: null, error: { code: 'PGRST202', message: 'Could not find the function public.ficha_de_persona' } }
      const buscado = String(args.p_usuario || '').trim().toLowerCase()
      const perfil = (T.user_profiles || []).find((p) => String(p.username || '').toLowerCase() === buscado)
      if (!perfil) return { data: null, error: null }
      // Dentro de la base es UN viaje: las de dentro no esperan su retraso de red.
      const retrasoAntes = typeof window !== 'undefined' ? window.__RPC_RETRASO__ : null
      if (typeof window !== 'undefined') window.__RPC_RETRASO__ = {}
      let rep, da
      try {
        rep = await supabase.rpc('reputacion_de', { p_user: perfil.id })
        da = await supabase.rpc('intercambios_de_persona', { p_user: perfil.id, p_limite: 500 })
      } finally {
        if (typeof window !== 'undefined') window.__RPC_RETRASO__ = retrasoAntes
      }
      const deseos = (T.user_wants || []).filter((w) => w.user_id === perfil.id).sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || ''))).slice(0, 1000)
      return { data: JSON.parse(JSON.stringify({
        perfil,
        rep: (Array.isArray(rep.data) ? rep.data[0] : rep.data) || null,
        da: new Set((da.data || []).map((d) => `${d.card_id}|${d.market || 'WEST'}`)).size,
        busca: new Set(deseos.map((w) => w.card_id)).size,
      })), error: null }
    }
    // El Mercado con tiendas (1069) solo existe si la prueba lo da: si no, la
    // base no tiene la migración y el cliente vuelve a `intercambios_mercado`,
    // que el doble sí calcula. Un vacío sin error sería un Mercado vacío.
    // Torneos sin atascos (1438–1440): con window.__CON_1438__ existen la
    // ficha en una consulta y «reclamar la mesa»; sin él, no (la migración
    // aún no se ha ejecutado) y la ficha va por las consultas de siempre.
    if (nombre === 'torneo_ciclo' || nombre === 'torneos_reclamar_ausencia') {
      if (typeof window === 'undefined' || !window.__CON_1438__) return { data: null, error: { code: 'PGRST202', message: `Could not find the function public.${nombre}` } }
      ;(window.__RPC_1438__ = window.__RPC_1438__ || []).push(nombre)
      const yo = sesion?.user?.id || null
      if (nombre === 'torneo_ciclo') {
        const t = T.tournaments.find((x) => x.id === args.p_torneo)
        if (!t) return { data: null, error: null }
        const rs = T.rounds.filter((r) => r.tournament_id === t.id).sort((a, b) => a.round_number - b.round_number)
        const ids = new Set(rs.map((r) => r.id))
        const ms = T.tournament_matches.filter((m) => ids.has(m.round_id))
        const mid = new Set(ms.map((m) => m.id))
        const mando = yo && (t.admin_id === yo || (T.judge_applications || []).some((j) => j.tournament_id === t.id && j.user_id === yo && j.status === 'approved'))
        const mias = new Set(ms.filter((m) => m.player_a_id === yo || m.player_b_id === yo).map((m) => m.id))
        return { data: JSON.parse(JSON.stringify({
          rondas: rs, mesas: ms,
          resultados: T.match_results.filter((x) => mid.has(x.match_id)),
          reportes: yo ? T.match_reports.filter((x) => mid.has(x.match_id) && (mando || mias.has(x.match_id))) : [],
          bajas: T.tournament_registrations.filter((i) => i.tournament_id === t.id).map((i) => ({ id: i.id, user_id: i.user_id, status: i.status, dropped_at: i.dropped_at || null, dropped_after_round_id: i.dropped_after_round_id || null })),
        })), error: null }
      }
      const m = T.tournament_matches.find((x) => x.id === args.p_partida)
      // 1445: también quien lleva o arbitra el torneo.
      const tm = T.tournaments.find((x) => x.id === T.rounds.find((r) => r.id === m?.round_id)?.tournament_id)
      const arbitra = yo && tm && (tm.admin_id === yo || (T.judge_applications || []).some((j) => j.tournament_id === tm.id && j.user_id === yo && j.status === 'approved'))
      if (!m || (yo !== m.player_a_id && yo !== m.player_b_id && !arbitra)) return { data: null, error: { message: 'Solo los jugadores de la mesa o quien lleva el torneo.' } }
      if (m.status !== 'active') return { data: m.status, error: null }
      const r = T.rounds.find((x) => x.id === m.round_id)
      const t = T.tournaments.find((x) => x.id === r?.tournament_id)
      if (!r || r.status !== 'active' || !(t?.checkin_minutes > 0)) return { data: 'sin_checkin', error: null }
      if (Date.now() <= Date.parse(r.started_at) + t.checkin_minutes * 60000) return { data: 'pronto', error: null }
      if (m.check_in_a_at && m.check_in_b_at) return { data: 'presentes', error: null }
      const status = m.check_in_a_at ? 'forfeit_b' : m.check_in_b_at ? 'forfeit_a' : 'forfeit_both'
      const winner = m.check_in_a_at ? m.player_a_id : m.check_in_b_at ? m.player_b_id : null
      m.status = status
      T.match_results.push({ id: `res-${T.match_results.length + 1}`, match_id: m.id, result: status, winner_id: winner, score: 'check_in' })
      return { data: status, error: null }
    }
    if (['mercado_con_tiendas', 'tiendas_con_la_carta', 'tiendas_agenda', 'tiendas_recien', 'mis_invitados', 'poner_padrino', 'mis_sesiones', 'cerrar_sesion', 'sobre_cifras'].includes(nombre)) return { data: null, error: { code: 'PGRST202', message: `Could not find the function public.${nombre}` } }
    // (1236: las dos de la agenda y las tiendas de una carta, igual.)
    return { data: null, error: null }
  },
  auth: {
    getSession: async () => ({ data: { session: sesion } }),
    // Doble factor (1307): `window.__FAKE_MFA__ = { factores: [{ id, status }],
    // nivel: 'aal1', codigo: '123456' }`. Sin él, nadie lo tiene puesto.
    mfa: (() => {
      const M = () => (typeof window !== 'undefined' && window.__FAKE_MFA__) || (window.__FAKE_MFA__ = { factores: [], nivel: 'aal1', codigo: '123456' })
      const apunta = (que, datos = {}) => { AUTH.push({ que, ...datos }) }
      return {
        listFactors: async () => { const f = M().factores; return { data: { all: f.map((x) => ({ factor_type: 'totp', ...x })), totp: f.filter((x) => x.status === 'verified') }, error: null } },
        getAuthenticatorAssuranceLevel: async () => ({ data: { currentLevel: M().nivel, nextLevel: M().factores.some((x) => x.status === 'verified') ? 'aal2' : 'aal1' }, error: null }),
        enroll: async (d) => { apunta('mfa.enroll', d); const f = { id: `factor-${M().factores.length + 1}`, status: 'unverified' }; M().factores.push(f); return { data: { id: f.id, totp: { qr_code: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>', secret: 'JBSWY3DPEHPK3PXP' } }, error: null } },
        challenge: async ({ factorId }) => { apunta('mfa.challenge', { factorId }); return { data: { id: `reto-${factorId}` }, error: null } },
        verify: async ({ factorId, code }) => {
          apunta('mfa.verify', { factorId, code })
          if (code !== M().codigo) return { data: null, error: { message: 'Invalid TOTP code entered' } }
          const f = M().factores.find((x) => x.id === factorId); if (f) f.status = 'verified'
          M().nivel = 'aal2'; return { data: {}, error: null }
        },
        unenroll: async ({ factorId }) => { apunta('mfa.unenroll', { factorId }); M().factores = M().factores.filter((x) => x.id !== factorId); return { data: {}, error: null } },
      }
    })(),
    getUser: async () => ({ data: { user: sesion?.user || null } }),
    signOut: async (o = {}) => { AUTH.push({ que: 'signOut', ...o }); return { error: null } },
    resetPasswordForEmail: async (email, opciones) => { AUTH.push({ que: 'resetPasswordForEmail', email, ...opciones }); return { data: {}, error: null } },
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    // Crear cuenta, entrar y Google (1067, el alta de una tienda): se apuntan
    // en `window.__AUTH__` y contestan lo que diga `__FAKE_AUTH__` (por
    // defecto, cuenta creada sin sesión: hay que confirmar el correo).
    signUp: async (datos) => { AUTH.push({ que: 'signUp', ...datos }); const r = (typeof window !== 'undefined' && window.__FAKE_AUTH__?.signUp) || { data: { user: { id: 'nueva-1' }, session: null }, error: null }; return r },
    signInWithPassword: async (datos) => { AUTH.push({ que: 'signInWithPassword', email: datos.email, options: datos.options }); const r = (typeof window !== 'undefined' && window.__FAKE_AUTH__?.signInWithPassword) || { data: null, error: { message: 'Invalid login credentials' } }; return r },
    signInWithOAuth: async (datos) => { AUTH.push({ que: 'signInWithOAuth', ...datos }); return { data: null, error: null } },
  },
  // El cubo público: lo subido contesta con una dirección de la forma de
  // Supabase (885), que es lo que se guarda en `image_path` o en el logo.
  storage: {
    from: (cubo) => ({
      upload: async (ruta, fichero, opciones) => { SUBIDAS.push({ cubo, ruta, tipo: opciones?.contentType || fichero?.type || null, bytes: fichero?.size ?? null }); return { data: { path: ruta }, error: null } },
      getPublicUrl: (ruta) => ({ data: { publicUrl: `https://ejemplo.supabase.co/storage/v1/object/public/${cubo}/${ruta}` } }),
      // Un cubo PRIVADO (891) se lee por direcciones firmadas: la forma es
      // la de Supabase, con su `token`, para que una prueba pueda
      // interceptarlas por dominio.
      createSignedUrls: async (rutas, segundos) => ({
        data: (rutas || []).map((r) => ({ path: r, signedUrl: `https://ejemplo.supabase.co/storage/v1/object/sign/${cubo}/${r}?token=prueba&exp=${segundos}`, error: null })),
        error: null,
      }),
      // Lo que hay en una carpeta (1762): lo sembrado en `__FAKE_CUBO__` y lo subido, sin lo borrado.
      list: async (carpeta) => ({ data: [...new Set([...SUBIDAS.filter((x) => x.cubo === cubo).map((x) => x.ruta).reverse(), ...((typeof window !== 'undefined' && window.__FAKE_CUBO__?.[cubo]) || [])])].filter((r) => r.startsWith(`${carpeta}/`) && !BORRADAS.some((b) => b.cubo === cubo && b.ruta === r)).map((r) => ({ name: r.slice(carpeta.length + 1) })), error: null }),
      remove: async (rutas) => { BORRADAS.push(...(rutas || []).map((r) => ({ cubo, ruta: r }))); return { data: rutas, error: null } },
    }),
  },
  channel: () => ({ on: () => ({ subscribe: () => {} }), subscribe: () => {} }),
  removeChannel: () => {},
}

// Una cadena de consulta que, se encadene lo que se encadene, termina
// resolviendo a «esa columna no existe». Mismo truco que el de
// `__SIN_TABLAS__`, pero para una columna: una migración a medias deja
// la tabla en su sitio y le falta una columna generada — que es
// exactamente el estado del buscador del foro sin su SQL ejecutado.
function cadenaRota(tabla, col) {
  const err = { data: null, error: { code: '42703', message: `column ${tabla}.${col} does not exist` } }
  const nodo = { then: (res, rej) => Promise.resolve(err).then(res, rej) }
  // Se enumeran a mano en vez de con un Proxy: un Proxy que devuelve una
  // función para CUALQUIER propiedad hace que `resultado.error` y
  // `resultado.data` sean funciones —las dos ciertas— y el cliente ni
  // entra en su rama de error ni se queda sin datos: se queda colgado.
  for (const m of ['select', 'eq', 'neq', 'in', 'or', 'not', 'is', 'gt', 'gte', 'lt', 'lte',
                   'ilike', 'like', 'order', 'limit', 'range', 'filter', 'contains', 'overlaps']) {
    nodo[m] = () => nodo
  }
  nodo.maybeSingle = async () => err
  nodo.single = async () => err
  return nodo
}

// `search_norm` es una columna GENERADA en la base: el título del tema
// —o el cuerpo del mensaje sin etiquetas— en minúsculas y sin tildes
// (ver supabase-migration-buscar-foro.sql y plegarTexto en js/texto.js).
// Aquí se calcula al vuelo, igual que `name_search` de las cartas, para
// que una prueba del buscador no tenga que sembrar a mano una columna
// que en producción se rellena sola — y que por tanto nunca podría
// desincronizarse del título de verdad.
function valorGenerado(fila, col) {
  if (col !== 'search_norm') return ''
  const crudo = fila.title ?? String(fila.body_html ?? '').replace(/<[^>]*>/g, ' ')
  return String(crudo).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
}

// Para que una prueba pueda mirar el estado sin pasar por la API.
if (typeof window !== 'undefined') {
  window.__TABLAS__ = T
  window.__SUBIDAS__ = SUBIDAS
  window.__BORRADAS__ = BORRADAS
  window.__RPCS__ = RPCS
  window.__AUTH__ = AUTH
  window.__CONSULTAS__ = CONSULTAS
}
