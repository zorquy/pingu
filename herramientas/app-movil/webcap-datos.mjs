import fs from 'fs'
const aqui = new URL('.', import.meta.url).pathname
const L = JSON.parse(fs.readFileSync(aqui + 'pr.json')), G = JSON.parse(fs.readFileSync(aqui + 'gente.json'))
const yo = '11111111-1111-4111-8111-111111111111'
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
const user = { id: yo, aud: 'authenticated', role: 'authenticated', email: 'ash@ejemplo.es', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' }
export const SESION = { access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: yo, exp: 4e9, role: 'authenticated' })}.x`, refresh_token: 'x', token_type: 'bearer', expires_in: 1e8, expires_at: 4e9, user }
const hace = (h) => new Date(Date.now() - h * 36e5).toISOString()
const C = L.filter((_, i) => i % 9 === 4).slice(0, 38).map((c, i) => ({ id: `l${i}`, user_id: yo, card_id: c.card_id, market: 'WEST', idioma: i % 3 ? 'es' : 'en', estado: 'NM', variante: 'normal', cantidad: i % 7 === 2 ? 3 : 1, gradeo: null, valor_manual: null, precio_compra: null, notas: null, cambio: i % 6 === 1 ? 1 : 0, created_at: hace(i * 9), updated_at: hace(i * 9) }))
const val = Array.from({ length: 200 }, (_, i) => ({ dia: new Date(Date.now() - (199 - i) * 864e5).toISOString().slice(0, 10), valor: Math.round(1500 + i * 5.4 + Math.sin(i / 9) * 130 + Math.sin(i / 2.3) * 35), copias: 312, distintas: 247, sin_precio: 4 }))
const perfil = { id: yo, username: 'ash', display_name: 'Ash', total_xp: 7420, current_streak: 12, achievements: ['primer-paso', 'coleccionista', 'en-racha', 'coleccion_100'], avatar_url: null, is_admin: false, tipo: 'persona', bio: '', is_banned: false }
const deId = (u, c) => u.searchParams.get(c) || ''
const mazos = [['Dragapult ex', 'dragapult-ex'], ['Gardevoir ex', 'gardevoir-ex'], ['Mega Excadrill', 'mega-excadrill-ex']]
const riv = [['dragapult-ex', 'Dragapult'], ['mega-excadrill-ex', 'Mega Excadrill'], ['basic-box-m', 'Kangaskhan'], ['charizard-ex', 'Charizard'], ['gholdengo-ex', 'Gholdengo'], ['raging-bolt-ex', 'Raging Bolt']]
const partidas = Array.from({ length: 34 }, (_, i) => ({ id: `p${i}`, user_id: yo, mi_mazo: mazos[i % 5 ? 0 : 1][1], mi_mazo_nombre: mazos[i % 5 ? 0 : 1][0], rival_mazo: riv[(i * 5) % 6][0], rival_mazo_nombre: riv[(i * 5) % 6][1], resultado: ['win', 'win', 'loss', 'win', 'loss', 'draw', 'win'][(i * 3) % 7], jugada_el: hace(i * 15).slice(0, 10), created_at: hace(i * 15), tipo: 'normal', user_deck_id: i % 5 ? 'd1' : 'd2' }))
const conv = ['c1', 'c2', 'c3', 'c4']
const msj = [['c1', 0, '¡Hola! ¿Sigues dando el Charizard?', 3], ['c1', 1, 'Sí, está en Near Mint', 2.6], ['c1', 0, 'Genial. Te lo cambio por el Umbreon y 12 €, ¿te cuadra?', 2.4], ['c1', 1, 'Me cuadra. ¿Quedamos en el card show?', 1], ['c1', 0, 'Perfecto, allí nos vemos', 0.2], ['c2', 0, 'Ya te lo he enviado, te paso el seguimiento', 5], ['c3', 1, 'Gracias por la guía, me ha venido genial', 28], ['c4', 0, '¿Tienes alguna de Aura Seeker?', 52]].map(([c, m, body, h], i) => ({ id: `m${i}`, conversation_id: c, sender_id: m ? yo : G[conv.indexOf(c)].id, body, adjuntos: [], created_at: hace(h), deleted_at: null, reply_to_id: null }))
export const PRIVADO = {
  user_profiles: (u) => (deId(u, 'id') === `eq.${yo}` ? [process.env.NUEVA ? { ...perfil, username: null, display_name: null, onboarding_completed: false } : perfil] : null), // NUEVA=1: una cuenta recién creada (1699)
  user_collection: () => C, user_collection_value: () => val,
  user_wants: (u) => deId(u, 'user_id').includes(yo) ? L.filter((_, i) => i % 21 === 2).slice(0, 12).map((c, i) => ({ id: `w${i}`, user_id: yo, card_id: c.card_id, idioma: null, prioridad: 0, notas: null, created_at: hace(i) })) : null,
  user_progress: () => [], course_attempts: () => [], retos_resultados: () => [{ juego: 'silueta', xp: 30, aciertos: 1, total: 1 }, { juego: 'caro', xp: 24, aciertos: 4, total: 5 }],
  user_decks: () => mazos.map(([name], i) => ({ id: `d${i + 1}`, user_id: yo, name, format: 'standard', cards: L.slice(i * 20, i * 20 + 16).map((c, k) => ({ id: c.card_id, n: k < 12 ? 4 : 3 })), cover_card: L[i * 20].card_id, is_public: false, updated_at: hace(i * 40) })),
  match_log: () => partidas, forum_subscriptions: () => [], forum_thread_reads: () => [], user_follows: () => [],
  conversation_participants: (u) => { const s = u.searchParams; if (deId(u, 'user_id').startsWith('neq')) { const L2 = conv.map((c, i) => ({ conversation_id: c, user_id: G[i].id, last_read_at: hace(0.5) })); const k = deId(u, 'conversation_id'); return k.startsWith('eq.') ? L2.filter((x) => k === `eq.${x.conversation_id}`) : L2 } return conv.map((c) => ({ conversation_id: c, user_id: yo, last_read_at: c === 'c1' ? hace(1) : hace(0.1) })) },
  private_messages: (u) => { const k = deId(u, 'conversation_id'); const M = k.startsWith('eq.') ? msj.filter((m) => k === `eq.${m.conversation_id}`) : [...msj].reverse(); return u.searchParams.get('sender_id') ? M.filter((m) => m.sender_id !== yo) : M },
  user_notifications: () => [['forum_reply', `${G[1].display_name || G[1].username} ha contestado a tu tema`, '«Yo las guardo en fundas dobles y nunca he tenido problemas»', 0.4, null], ['price_alert', 'Tu Umbreon ex ha subido', 'Vale 34 € más que la semana pasada', 6, null], ['trade_offer', 'Tienes una propuesta de cambio', `${G[0].display_name || G[0].username} te da 2 cartas por 1`, 20, hace(19)], ['achievement', 'Logro nuevo: 100 cartas', 'Tu colección ya tiene 100 cartas', 46, hace(40)], ['evento', 'Mañana es el card show', 'Castellón Card Show, a las 10:00', 70, hace(60)]].map(([type, title, body, h, read_at], i) => ({ id: `n${i}`, type, title, body, link: '/foro', created_at: hace(h), read_at })),
}
export const RPC = { retos_mis_numeros: () => ({ racha: 12, hoy: {} }) }
// 1680: lo que faltaba de la web.
{ const c = L[40], antes = PRIVADO.private_messages
  const extra = [{ id: 'x1', conversation_id: 'c1', sender_id: G[0].id, body: 'Es esta', adjuntos: [{ tipo: 'carta', de: 'coleccion', card_id: c.card_id, market: 'WEST', nombre: 'La que te decía', idioma: 'es', estado: 'NM', variante: 'normal', precio: 64 }], created_at: hace(0.15), deleted_at: null, edited_at: null }, { id: 'x2', conversation_id: 'c1', sender_id: yo, body: 'Te la compro', adjuntos: [{ tipo: 'oferta_tienda', oferta: 'of1', evento: 'oferta_contraoferta' }], created_at: hace(0.1), deleted_at: null, edited_at: null }]
  PRIVADO.private_messages = (u) => { const M = antes(u); return /eq\.c1/.test(u.searchParams.get('conversation_id') || '') ? [...M, ...extra] : M }
  RPC.tienda_oferta_ver = () => ({ id: 'of1', soy: 'comprador', estado: 'abierta', turno: 'comprador', precio: 58, precio_tienda: 64, unidades: 1, envio: 'correo', envio_precio: 5.4, pago: 'bizum', card_id: c.card_id, market: 'WEST', idioma: 'es', estado_carta: 'NM', variante: 'normal', gradeo: null, tienda: { id: G[0].id, nombre: 'Ruta 1' }, comprador: { id: yo, nombre: 'Tú' }, pasos: [{ quien: 'comprador', que: 'ofrece', precio: 50, at: hace(1) }, { quien: 'tienda', que: 'contraoferta', precio: 58, at: hace(0.2) }] })
  PRIVADO.private_message_reactions = () => [{ message_id: 'x1', user_id: yo, kind: 'love' }, { message_id: 'm1', user_id: G[0].id, kind: 'like' }]
  PRIVADO.match_log_torneos = () => [{ id: 'tt1', user_id: yo, nombre: 'Copa de la tienda', jugado_el: '2026-12-19', puesto: 3, jugadores: 24, mi_mazo: 'charizard-ex', mi_mazo_nombre: 'Charizard ex' }]
  { const a2 = PRIVADO.match_log; PRIVADO.match_log = (...x) => a2(...x).map((y, i) => (i < 5 ? { ...y, torneo_id: 'tt1' } : y)) }
  PRIVADO.user_want_lists = () => [{ id: 'wl1', nombre: 'Para el máster set', color: '#e0a526', created_at: hace(3) }, { id: 'wl2', nombre: 'Regalos', color: '#6d4aa8', created_at: hace(2) }]
  PRIVADO.user_want_list_items = () => L.filter((_, i) => i % 21 === 2).slice(0, 5).map((x) => ({ list_id: 'wl1', card_id: x.card_id, market: 'WEST' }))
  PRIVADO.guide_comments = () => [{ id: 'gc1', guide_id: 'g', author_id: G[1].id, body: 'Muy clara, por fin entiendo lo de las rarezas.', created_at: hace(20), reply_to_id: null }, { id: 'gc2', guide_id: 'g', author_id: yo, body: '¡Me alegro!', created_at: hace(10), reply_to_id: 'gc1' }]
}
// Un tema con un mensaje tuyo y otro ajeno, y un post de creador colgado.
PRIVADO.forum_threads = (u) => (/eq\.mio-tema/.test(u.search) ? [{ id: 'mio-tema', title: '¿Fundas dobles o simples?', author_id: yo, board_id: 'b', is_pinned: false, is_locked: false, post_count: 2 }] : null)
PRIVADO.forum_posts = (u) => (/eq\.mio-tema/.test(u.search) ? [{ id: 'fp1', author_id: yo, body_html: '<p>Yo uso dobles &amp; no fallan.<br>¿Y tú?</p>', created_at: hace(5) }, { id: 'fp2', author_id: G[1].id, body_html: '<p>Simples, y al álbum.</p>', created_at: hace(3) }] : null)
if (process.env.CREADOR) Object.assign(perfil, { is_creator: true, is_admin: true })

// VACIA=1: una cuenta sin una sola carta (para «Ya tenía cuenta», que solo quita una vacía).
if (process.env.VACIA) for (const t of ['user_collection', 'user_wants']) PRIVADO[t] = () => []
