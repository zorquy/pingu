// 1664 (APK 4): el torneo por dentro. Se juega entero, de la ronda 1 al podio, con las reglas de la app.
import fs from 'fs'
import { pathToFileURL } from 'url'
const R = process.env.PD_RAIZ || '/home/user/pingu', A = R + '/app-movil/src/'
let mal = 0
const ok = (n, v, d = '') => { console.log(`${v ? '✅' : '❌'} ${n}${v ? '' : ' · ' + d}`); if (!v) mal++ }
const lee = (f) => fs.readFileSync(f, 'utf8')
const tmp = fs.mkdtempSync('/tmp/reglas-'); fs.writeFileSync(tmp + '/r.mjs', lee(A + 'datos/torneo-reglas.js').replaceAll("'../../../js/", `'${R}/js/`)); const X = await import(pathToFileURL(tmp + '/r.mjs').href)
const juega = (n, corte) => {
  const d = { T: { status: 'registration_open', format: 'standard', swiss_rounds: 4, top_cut_size: corte, pairing_seed: 's' + n, swiss_bo: 1, top_cut_bo: 3, checkin_minutes: 0 }, I: Array.from({ length: n }, (_, i) => ({ user_id: `u${String(i).padStart(3, '0')}`, status: 'active' })), R: [], P: [], S: [], Rep: [] }
  const H = [], pasos = []; let repes = 0, sueltos = 0
  for (let k = 0; k < 40; k++) {
    const p = X.pasoDeQuienLleva(d); pasos.push(p.que); if (!p.que) break
    const r = X.rondaViva(d)
    if (p.que === 'emparejar') { d.T.status = 'in_progress'; if (d.R.length === 2) d.I[3].status = 'dropped', d.I[3].dropped_after_round_id = 'r2'; const e = X.emparejar(d, p.n, H); d.R.push({ id: `r${p.n}`, round_number: p.n, phase: 'swiss', status: 'pending' }); e.mesas.forEach((m) => { const [a, b] = [m.playerAId, m.playerBId].sort(); if (H.some((h) => h.player_low_id === a && h.player_high_id === b)) repes++; H.push({ player_low_id: a, player_high_id: b }); d.P.push({ id: `r${p.n}m${m.tableNumber}`, round_id: `r${p.n}`, table_number: m.tableNumber, player_a_id: m.playerAId, player_b_id: m.playerBId, status: 'pending' }) }); if (e.libre) d.P.push({ id: `r${p.n}b`, round_id: `r${p.n}`, table_number: 99, player_a_id: e.libre, player_b_id: null, status: 'bye' }); sueltos += e.sueltos.length }
    else if (p.que === 'empezar') { r.status = 'active'; d.P.filter((m) => m.round_id === r.id && m.status === 'pending').forEach((m) => { m.status = 'active' }) }
    else if (p.que === 'cerrar') {
      const V = d.P.filter((m) => m.round_id === r.id && m.status === 'active')
      if (V.length) { if (!p.falta) return { error: 'deja cerrar con mesas vivas' }; V.forEach((m) => { m.status = 'finished'; const a = m.player_a_id < m.player_b_id; d.S.push({ match_id: m.id, result: a ? 'a_wins' : 'b_wins', winner_id: a ? m.player_a_id : m.player_b_id }) }); continue }
      r.status = 'finished'
      if (r.phase === 'swiss' && r.round_number < 4) continue
      const poner = (L) => { const i = `r${d.R.length + 1}`; d.R.push({ id: i, round_number: d.R.length + 1, phase: 'top_cut', status: 'pending' }); L.forEach((q) => d.P.push({ id: `${i}m${q.bracketPosition}`, round_id: i, table_number: q.bracketPosition, bracket_position: q.bracketPosition, player_a_id: q.playerAId, player_b_id: q.playerBId, status: q.isBye ? 'bye' : 'pending' })) }
      if (r.phase === 'swiss') { const s = corte && X.siembra(d); s ? poner(s) : (d.T.status = 'finished') } else { const s = X.siguienteDelCuadro(d, r); s.finished ? (d.T.status = 'finished') : poner(s.pairings) }
    }
  }
  return { d, pasos, repes, sueltos }
}
for (const [n, c] of [[16, 4], [17, 8], [9, 0], [33, 8]]) {
  const { d, pasos, repes, sueltos, error } = juega(n, c)
  const porRonda = !error && d.R.filter((r) => r.phase === 'swiss').every((r) => { const L = d.P.filter((m) => m.round_id === r.id).flatMap((m) => [m.player_a_id, m.player_b_id]).filter(Boolean); return new Set(L).size === L.length && L.length + (r.round_number > 2 ? 1 : 0) === n })
  ok(`${n} jugadores${c ? `, top ${c}` : ''}: se juega entero y cada uno se sienta una vez por ronda`, !error && d.T.status === 'finished' && porRonda && !sueltos, error || JSON.stringify(pasos))
  ok('  …sin repetir rival, y quien se retira no vuelve a salir', repes === 0 && !d.P.some((m) => ['r3', 'r4', 'r5'].includes(m.round_id) && [m.player_a_id, m.player_b_id].includes('u003')), String(repes))
  ok('  …gana quien siempre gana, y el podio son cuatro distintos', X.podioDe(d)[0] === 'u000' && new Set(X.podioDe(d)).size === 4, X.podioDe(d).join())
}
// Tu mesa al mejor de tres: el marcador desde tu lado, y lo que falta por decir.
const T3 = { T: { swiss_bo: 3, checkin_minutes: 5 }, R: [], P: [], S: [], Rep: [{ match_id: 'm', reporter_id: 'a', result: 'win', game_number: 1 }, { match_id: 'm', reporter_id: 'b', result: 'loss', game_number: 1 }] }
const ya = new Date().toISOString(), r = { id: 'r', phase: 'swiss', status: 'active', started_at: ya }, m = { id: 'm', player_a_id: 'a', player_b_id: 'b', status: 'active', check_in_a_at: ya, check_in_b_at: null }
ok('quien ya ha dicho «¡Estoy!» juega; quien no, lo ve', X.tuMesa(T3, r, m, 'a').fase === 'juega' && X.tuMesa(T3, r, m, 'b').fase === 'estoy')
ok('el marcador se cuenta desde tu lado', X.tuMesa(T3, r, { ...m, check_in_b_at: ya }, 'b').marcador.join('-') === '0-1' && X.tuMesa(T3, r, m, 'a').juego === 2)
T3.Rep.push({ match_id: 'm', reporter_id: 'a', result: 'draw', game_number: 2 })
ok('al decirlo tú, falta tu rival; y él ve lo que has dicho', X.tuMesa(T3, r, m, 'a').fase === 'espera' && X.tuMesa(T3, r, { ...m, check_in_b_at: ya }, 'b').rivalDice === 'draw')
ok('las ligas se emparejan en la web', X.pasoDeQuienLleva({ T: { format: 'league' }, I: [], R: [], P: [] }).que === null)
// Las funciones de la base que llama la app.
const t = lee(A + 'datos/torneo.js'), sql = lee(R + '/supabase-esquema-actual.sql'), f = [...new Set([...t.matchAll(/'(torneos?_\w+)'/g)].map((x) => x[1]))]
ok(`las ${f.length} funciones existen con esos parámetros`, f.every((x) => { const def = new RegExp(`FUNCTION public\\.${x}\\(([^)]*)\\)`).exec(sql)?.[1]; const usa = [...t.matchAll(new RegExp(`'${x}', \\{([^}]*)\\}`, 'g'))].flatMap((y) => [...y[1].matchAll(/(p_\w+):/g)].map((z) => z[1])); return def != null && usa.every((y) => def.includes(y)) }), f.join())
ok('la entrada que enseña la app la lee la puerta', /pokedoc-entrada:\$\{T\.id\}:\$\{yo\}/.test(lee(A + 'pantallas/TorneoJugar.js')) && (await import(R + '/js/torneos/puerta-puro.js')).leerEntrada('pokedoc-entrada:x:y', 'x').usuario === 'y')
ok('en la mesa la pantalla no se apaga', /useKeepAwake\(\)/.test(lee(A + 'pantallas/TorneoJugar.js')))
console.log(mal ? `❌ ${mal} MAL` : 'TODO BIEN'); process.exit(mal ? 1 : 0)
