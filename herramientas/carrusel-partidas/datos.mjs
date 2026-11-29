// Capturas REALES de Mis partidas en un móvil (390×844), para el carrusel.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
const S = '/tmp/claude-0/-home-user/b9afdd5d-e7a3-5d00-bfc6-d85d45049058/scratchpad/carrusel-partidas'
const E = await import('/home/user/pingu/js/estadisticas-partidas.js')
const hoy = E.hoyLocal(); const hace = (d) => E.sumarDias(hoy, -d)
// Arquetipos de la temporada de ahora (tras la rotación de 2026; nombres de Limitless, tanda 1460).
const MIOS = [['d:dragapult ex|dusknoir', 'Dragapult Dusknoir'], ['d:mega lucario ex', 'Mega Lucario ex'], ['d:alakazam|dusknoir', 'Alakazam Dusknoir']]
const RIVALES = [['d:raging bolt ex|teal mask ogerpon ex', 'Raging Bolt Ogerpon'], ["d:cynthia's garchomp ex", "Cynthia's Garchomp ex"], ['d:mega absol ex', 'Mega Absol Box'], ['d:dragapult ex|dusknoir', 'Dragapult Dusknoir'], ["d:n's zoroark ex", "N's Zoroark"], ['d:mega lopunny ex', 'Mega Lopunny ex'], ["d:marnie's grimmsnarl ex|froslass", 'Grimmsnarl Froslass']]
// 30 partidas en cuatro semanas, sin azar (siempre las mismas).
const RES = 'wwlwlwwdwlwwlwwlwwwlwlwwlwwdlw'
const PARTIDAS = Array.from({ length: 30 }, (_, i) => {
  const [mk, mn] = MIOS[i % 7 < 4 ? 0 : i % 7 < 6 ? 1 : 2]
  const [rk, rn] = RIVALES[(i * 3) % RIVALES.length]
  const r = { w: 'win', l: 'loss', d: 'draw' }[RES[i]]
  return { id: `p${i}`, user_id: 'user-1', mi_mazo: mk, mi_mazo_nombre: mn, rival_mazo: rk, rival_mazo_nombre: rn, resultado: r, jugada_el: hace(Math.floor(i * 0.9)), donde: i % 3 ? 'TCG Live' : 'En persona', created_at: new Date(Date.now() - i * 0.9 * 864e5).toISOString() }
})
const RIV = [['d:raging bolt ex|teal mask ogerpon ex', 'Raging Bolt Ogerpon', 'win'], ["d:cynthia's garchomp ex", "Cynthia's Garchomp ex", 'win'], ['d:mega absol ex', 'Mega Absol Box', 'loss'], ["d:n's zoroark ex", "N's Zoroark", 'win']]
const RONDAS = RIV.map(([k, n, r], i) => ({ id: `r${i}`, user_id: 'user-1', torneo_id: 'lt1', mi_mazo: 'd:dragapult ex|dusknoir', mi_mazo_nombre: 'Dragapult Dusknoir', rival_mazo: k, rival_mazo_nombre: n, resultado: r, jugada_el: hace(1), donde: 'Torneo local', created_at: new Date(Date.now() - 864e5 + i * 6e5).toISOString() }))
const TORNEOS = [{ id: 'lt1', user_id: 'user-1', nombre: 'Copa de la tienda', donde: 'Cartas Bilbao', mi_mazo: 'd:dragapult ex|dusknoir', mi_mazo_nombre: 'Dragapult Dusknoir', jugado_el: hace(1), cerrado_el: hace(1), puesto: 2, jugadores: 16 }]


// Los números del carrusel, con las MISMAS cuentas que la pestaña Estadísticas.
const N = (p) => ({ mio: p.mi_mazo, mioNombre: p.mi_mazo_nombre, rival: p.rival_mazo, rivalNombre: p.rival_mazo_nombre, resultado: p.resultado, fecha: p.jugada_el, creada: p.created_at })
const todas = [...PARTIDAS, ...RONDAS].map(N)
const datos = {
  cuenta: E.cuenta(todas),
  rachas: E.rachas(todas),
  rivales: E.porGrupo(todas, (p) => p.rival, (p) => p.rivalNombre),
  mios: E.porGrupo(todas, (p) => p.mio, (p) => p.mioNombre),
  torneo: { ...E.cuenta(RONDAS.map(N)), puesto: 2, jugadores: 16 },
}
writeFileSync(`${S}/arte/datos.json`, JSON.stringify(datos, null, 1))
console.log(JSON.stringify(datos))
