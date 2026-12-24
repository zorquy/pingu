import fs from 'fs'
const aqui = new URL('.', import.meta.url).pathname
const L = JSON.parse(fs.readFileSync(aqui + 'pr.json')), G = JSON.parse(fs.readFileSync(aqui + 'gente.json')), H = JSON.parse(fs.readFileSync(aqui + 'hilos.json'))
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
  user_profiles: (u) => (deId(u, 'id') === `eq.${yo}` ? [perfil] : null),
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
// Lo que hace falta para las pantallas de la propuesta: cruces, tratos y álbumes de ejemplo.
const gen = (p, c, x = {}) => ({ user_id: p.id, username: p.username, display_name: p.display_name, avatar_url: p.avatar_url, is_admin: false, is_moderator: false, card_id: c.card_id, idioma: 'es', estado: 'NM', variante: 'normal', gradeo: null, cambio: 1, prioridad: 0, reciproco: false, ...x })
const W = L.filter((_, i) => i % 21 === 2).slice(0, 12), D = C.filter((x) => x.cambio > 0)
RPC.intercambios_quien_tiene = () => [gen(G[1], W[1]), gen(G[1], W[4]), gen(G[2], W[2]), gen(G[2], W[6]), gen(G[2], W[8]), gen(G[4], W[7]), gen(G[4], W[9]), gen(G[5], W[7]), gen(G[5], W[3]), gen(G[7] || G[3], W[10])]
RPC.intercambios_quien_busca = () => D.length ? [gen(G[1], D[0]), gen(G[1], D[1 % D.length]), gen(G[2], D[2 % D.length]), gen(G[3], D[0]), gen(G[3], D[3 % D.length]), gen(G[6] || G[3], D[1 % D.length])] : []
PRIVADO.trade_offers = () => [
  { id: 'o1', de: G[2].id, para: yo, estado: 'aceptada', version: 1, dinero: 12, dinero_paga: 'de', dinero_como: 'bizum', envio: 'correo', envio_tipo: 'certificado', aceptada_at: hace(30), enviado_de_at: hace(5), enviado_para_at: null, pagado_de_at: hace(20), pagado_para_at: null, seguimiento_de: null, seguimiento_para: null, recibido_de_at: null, recibido_para_at: null, created_at: hace(50), updated_at: hace(5) },
  { id: 'o2', de: G[4].id, para: yo, estado: 'enviada', version: 1, dinero: 0, dinero_paga: null, envio: 'mano', envio_tipo: 'mano', aceptada_at: null, enviado_de_at: null, enviado_para_at: null, pagado_de_at: null, pagado_para_at: null, created_at: hace(3), updated_at: hace(3) }]
const it = (o, q, c, p) => ({ id: `${o}${c}`, oferta: o, quien: q, card_id: c, market: 'WEST', idioma: 'es', estado: 'NM', variante: 'normal', cantidad: 1, precio: p })
PRIVADO.trade_offer_items = () => [it('o1', G[2].id, W[0].card_id, 38), it('o1', G[2].id, W[5].card_id, 14), it('o1', yo, L[40].card_id, 64), it('o2', G[4].id, W[3].card_id, 21), it('o2', yo, L[70].card_id, 12), it('o2', yo, L[90].card_id, 9)]
const alb = (id, nombre, tapa, r, i, n) => ({ id, user_id: yo, nombre, tapa, rejilla: r, tipo: 'binder', cartas: L.slice(i, i + n).map((c) => ({ id: c.card_id })), updated_at: hace(i), created_at: hace(i) })
PRIVADO.user_albums = () => [alb('a1', 'Mis favoritas', 'morado', '3x3', 0, 27), alb('a2', 'Solo Charizard', 'rojo', '3x3', 30, 18), alb('a3', 'Para el card show', 'verde', '4x4', 60, 41), alb('a4', 'Ilustraciones', 'amarillo', '2x2', 120, 24)]
PRIVADO.user_collection = (u) => (deId(u, 'user_id').includes('eq.') && !deId(u, 'user_id').includes(yo) ? null : C)
Object.assign(perfil, { bio: 'De Kanto. Colecciono ilustraciones y cambio repetidas.', banner_color: '#7d5bd0', streak_shields: 2, quiz_correct_count: 41 })
const linea = (c, i, u) => ({ id: `${u}-${i}`, card_id: c.card_id, market: 'WEST', idioma: i % 3 ? 'es' : 'en', estado: 'NM', variante: 'normal', gradeo: null, cantidad: 1, libres: 1 })
RPC.cambio_lo_que_da = (b) => (b?.p_user === yo ? [...D, ...C.slice(0, 8)].map((c, i) => ({ ...linea(c, i, 'm'), id: c.id })) : [W[1], W[4], ...L.slice(44, 60)].map((c, i) => linea(c, i, 's')))
{ const de = PRIVADO.user_decks; PRIVADO.user_decks = (u) => { const L = de(u), k = deId(u, 'id'); return k.startsWith('eq.') ? L.filter((x) => `eq.${x.id}` === k) : L } }
PRIVADO.user_showcase = (u) => (deId(u, 'user_id').includes(yo) ? L.slice(0, 4).map((c, i) => ({ user_id: yo, posicion: i + 1, card_id: c.card_id, market: 'WEST' })) : null)
// ── Un torneo de 16 en cada momento ──
{
  const N = ['Misty', 'Brock', 'Gary', 'Erika', 'Lance', 'Sabrina', 'Koga', 'Blaine', 'Giovanni', 'Lorelei', 'Bruno', 'Agatha', 'Red', 'Leaf', 'Ethan']
  const id = (i) => i === 0 ? yo : `22222222-2222-4222-8222-${String(i).padStart(12, '0')}`
  const PER = [perfil, ...N.map((n, i) => ({ id: id(i + 1), username: n.toLowerCase(), display_name: n, avatar_url: G[i]?.avatar_url || null }))]
  const base = { id: 't0', name: 'Copa de Kanto', start_at: hace(-20), status: 'registration_open', max_players: 16, format: 'standard', modalidad: 'online', swiss_rounds: 4, round_time_minutes: 50, checkin_minutes: 0, swiss_bo: 3, top_cut_bo: 3, top_cut_size: 4, pairing_seed: 'semilla', admin_id: id(1), podium: null, champion_id: null, inscripcion: 'pedir', decklist_visibility: 'al_terminar', banner_url: null, lugar: null }
  const { foto, emparejar, siembra, podioDe } = await import('./reglas-torneo.mjs')
  const arma = (slug, x, { cerradas = 0, viva, top, mio = 'win' } = {}) => {
    const T = { ...base, id: `t-${slug}`, slug, ...x }, I = PER.map((p, i) => ({ id: `${slug}-i${i}`, tournament_id: T.id, user_id: p.id, status: 'active', tcg_live_username: `${p.username}TCG`, registered_at: hace(100 - i), dropped_at: null, dropped_after_round_id: null, participation_confirmed_at: i % 5 === 4 || i === 0 ? null : hace(1), entrada_at: i % 3 === 1 ? hace(0.4) : null }))
    const d = { T, I, R: [], P: [], S: [], Rep: [] }; const H = []
    const ronda = (n, fase, mesas, cerrada) => { const r = { id: `${slug}-r${n}`, tournament_id: T.id, round_number: n, phase: fase, status: cerrada ? 'finished' : 'active', started_at: hace(0.52), ends_at: fase === 'swiss' ? hace(-0.31) : null }; d.R.push(r); mesas.forEach((p, k) => { const m = { id: `${r.id}-m${k + 1}`, round_id: r.id, table_number: k + 1, player_a_id: p.playerAId, player_b_id: p.playerBId, status: 'active', is_bye: false, check_in_a_at: hace(0.5), check_in_b_at: hace(0.5), finished_at: null, bracket_position: p.bracketPosition ?? null }; d.P.push(m); H.push({ player_low_id: [p.playerAId, p.playerBId].sort()[0], player_high_id: [p.playerAId, p.playerBId].sort()[1] }); const mia = [m.player_a_id, m.player_b_id].includes(yo); if (cerrada || (viva && !mia && k % 2)) { const res = mia ? ((mio === 'win') === (m.player_a_id === yo) ? 'a_wins' : 'b_wins') : (k * 7 + n) % 5 === 0 ? 'draw' : (k + n) % 3 ? 'a_wins' : 'b_wins'; const g = fase !== 'swiss' && res === 'draw' ? 'a_wins' : res; Object.assign(m, { status: 'finished', finished_at: hace(0.3 - n / 100) }); d.S.push({ match_id: m.id, result: g, winner_id: g === 'a_wins' ? m.player_a_id : g === 'b_wins' ? m.player_b_id : null }) } }) }
    for (let n = 1; n <= cerradas; n++) ronda(n, 'swiss', emparejar(d, n, H).mesas, true)
    if (viva) ronda(cerradas + 1, 'swiss', emparejar(d, cerradas + 1, H).mesas, false)
    if (top) { ronda(5, 'top_cut', siembra(d), true); const gan = d.P.filter((m) => m.round_id === `${slug}-r5`).map((m) => d.S.find((s) => s.match_id === m.id).winner_id); ronda(6, 'top_cut', [{ bracketPosition: 1, playerAId: gan[0], playerBId: gan[1] }], true); d.T.podium = podioDe(d); d.T.champion_id = d.T.podium[0] }
    return d
  }
  const viva = (slug, x = {}, o = {}) => arma(slug, { status: 'in_progress', ...x }, { cerradas: 2, viva: true, ...o })
  const TODO = {}
  const pon = (d) => { TODO[d.T.slug] = d; return d }
  pon(arma('k-antes', { start_at: hace(-1.4) })); pon(arma('k-puerta', { modalidad: 'presencial', lugar: 'Hotel Occidental', name: 'Copa de Kanto en vivo', admin_id: yo }))
  pon(viva('k-juega')); const e = pon(viva('k-espera')); const mm = e.P.find((m) => m.status === 'active' && [m.player_a_id, m.player_b_id].includes(yo)); mm.status = 'awaiting_confirmation'; e.Rep.push({ match_id: mm.id, reporter_id: yo, result: 'win', game_number: 1 })
  const f = pon(viva('k-entre')); const fm = f.P.find((m) => m.status === 'active' && [m.player_a_id, m.player_b_id].includes(yo)); fm.status = 'finished'; f.S.push({ match_id: fm.id, result: fm.player_a_id === yo ? 'a_wins' : 'b_wins', winner_id: yo })
  const j = pon(viva('k-juez', { admin_id: yo })); const J = j.P.filter((m) => m.status === 'active' && ![m.player_a_id, m.player_b_id].includes(yo)); J[0].status = 'disputed'; j.Rep.push({ match_id: J[0].id, reporter_id: J[0].player_a_id, result: 'win', game_number: 1 }, { match_id: J[0].id, reporter_id: J[0].player_b_id, result: 'win', game_number: 1 })
  j.C = [{ id: 'c1', tournament_id: j.T.id, match_id: (J[1] || J[0]).id, created_by: (J[1] || J[0]).player_a_id, status: 'open', motivo: 'reglas', detalle: '¿Puede evolucionar el turno que entra?', created_at: hace(0.03), assigned_judge_id: null }]
  pon(arma('k-fin', { status: 'finished' }, { cerradas: 4, top: true }))
  const deT = (u) => Object.values(TODO).find((d) => (u.searchParams.get('tournament_id') || '').includes(`eq.${d.T.id}`))
  PRIVADO.tournaments = (u) => { const s = (u.searchParams.get('slug') || '').replace('eq.', ''); return TODO[s] ? [TODO[s].T] : null }
  RPC.torneo_ciclo = (b) => { const d = Object.values(TODO).find((x) => x.T.id === b.p_torneo); return d ? { rondas: d.R, mesas: d.P, resultados: d.S, reportes: d.Rep, bajas: [] } : null }
  PRIVADO.tournament_registrations = (u) => { const d = deT(u); return d ? d.I : null }
  PRIVADO.judge_applications = () => []; PRIVADO.judge_calls = (u) => deT(u)?.C || []; PRIVADO.tournament_decklists = (u) => { const d = deT(u); return d && d.T.slug !== 'k-antes' ? d.I.slice(0, 9).map((i) => ({ user_id: i.user_id, raw_text: '4 Pikachu', parsed_cards: {}, locked_at: null })) : [] }
  PRIVADO.match_messages = (u, r) => r?.method?.() === 'POST' ? [] : [{ id: 'q1', sender_id: id(1), message: '¡Suerte!', sent_at: hace(0.4) }, { id: 'q2', sender_id: yo, message: 'Igualmente, a disfrutar', sent_at: hace(0.39) }, { id: 'q3', sender_id: 'juez', message: 'Queda la última partida, os doy tres turnos', sent_at: hace(0.1) }]
  const deAntes = PRIVADO.user_profiles
  PRIVADO.user_profiles = (u) => { const k = u.searchParams.get('id') || ''; if (k.startsWith('in.') && k.includes('22222222-2222-4222')) return PER.filter((p) => k.includes(p.id)); return deAntes(u) }
}
const ESTILOS_ALB = [{ acabado: 'holo', hojas: 'grises', cierre: 'cremallera' }, { acabado: 'piel', hojas: 'negras', cierre: 'goma' }, { acabado: 'lona', hojas: 'grises', cierre: 'cremallera', ventana: 'no' }, { acabado: 'mate', hojas: 'blancas', cierre: 'ninguno' }]
const albAntes = PRIVADO.user_albums; PRIVADO.user_albums = (...a) => albAntes(...a).map((x, i) => ({ ...x, estilo: ESTILOS_ALB[i], portada: null }))
PRIVADO.replays = () => [{ id: 'r1', titulo: 'Rojo contra Azul', jugador_a: 'Rojo', jugador_b: 'Azul', ganador: 'Rojo', turnos: 13, compartida: false, publica: false, created_at: '2026-12-20T10:00:00Z', mazo_a: null, mazo_b: null }]
// En la app y en la web, el álbum pedido por su id (la web pide un solo objeto).
{ const antes = PRIVADO.user_albums; PRIVADO.user_albums = (u, r) => { const L = antes(u, r).map((x) => ({ is_public: false, tipo: 'binder', paginas: 3, ...x })), m = /[?&]id=eq\.([a-z0-9]+)/.exec(decodeURIComponent(u.search)); return m ? L.filter((x) => x.id === m[1]) : L } }
{ const s = new Set(process.env.BLOQ ? [process.env.BLOQ] : []); PRIVADO.user_blocks = (u, r) => { const m = r?.method?.(); if (m === 'POST') s.add(JSON.parse(r.postData()).bloqueado); if (m === 'DELETE') s.delete((/bloqueado=eq\.([\w-]+)/.exec(u.search) || [])[1]); return [...s].map((x) => ({ bloqueado: x })) } }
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
