// Capturas REALES de Mis partidas en un móvil (390×844), para el carrusel.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
const S = '/tmp/claude-0/-home-user/b9afdd5d-e7a3-5d00-bfc6-d85d45049058/scratchpad/carrusel-partidas'
const E = await import('/home/user/pingu/js/estadisticas-partidas.js')
const hoy = E.hoyLocal(); const hace = (d) => E.sumarDias(hoy, -d)
const MIOS = [['d:dragapult ex', 'Dragapult ex'], ['d:gardevoir ex', 'Gardevoir ex'], ['d:charizard ex|pidgeot ex', 'Charizard Pidgeot']]
const RIVALES = [['d:raging bolt ex', 'Raging Bolt ex'], ['d:gholdengo ex', 'Gholdengo ex'], ['d:charizard ex|pidgeot ex', 'Charizard Pidgeot'], ['d:dragapult ex', 'Dragapult ex'], ['d:lugia vstar', 'Lugia VSTAR'], ['d:gardevoir ex', 'Gardevoir ex'], ['d:terapagos ex', 'Terapagos ex']]
// 30 partidas en cuatro semanas, sin azar (siempre las mismas).
const RES = 'wwlwlwwdwlwwlwwlwwwlwlwwlwwdlw'
const PARTIDAS = Array.from({ length: 30 }, (_, i) => {
  const [mk, mn] = MIOS[i % 7 < 4 ? 0 : i % 7 < 6 ? 1 : 2]
  const [rk, rn] = RIVALES[(i * 3) % RIVALES.length]
  const r = { w: 'win', l: 'loss', d: 'draw' }[RES[i]]
  return { id: `p${i}`, user_id: 'user-1', mi_mazo: mk, mi_mazo_nombre: mn, rival_mazo: rk, rival_mazo_nombre: rn, resultado: r, jugada_el: hace(Math.floor(i * 0.9)), donde: i % 3 ? 'TCG Live' : 'En persona', created_at: new Date(Date.now() - i * 0.9 * 864e5).toISOString() }
})
const RIV = [['d:raging bolt ex', 'Raging Bolt ex', 'win'], ['d:gholdengo ex', 'Gholdengo ex', 'win'], ['d:charizard ex|pidgeot ex', 'Charizard Pidgeot', 'loss'], ['d:terapagos ex', 'Terapagos ex', 'win']]
const RONDAS = RIV.map(([k, n, r], i) => ({ id: `r${i}`, user_id: 'user-1', torneo_id: 'lt1', mi_mazo: 'd:dragapult ex', mi_mazo_nombre: 'Dragapult ex', rival_mazo: k, rival_mazo_nombre: n, resultado: r, jugada_el: hace(1), donde: 'Torneo local', created_at: new Date(Date.now() - 864e5 + i * 6e5).toISOString() }))
const TORNEOS = [{ id: 'lt1', user_id: 'user-1', nombre: 'Copa de la tienda', donde: 'Cartas Bilbao', mi_mazo: 'd:dragapult ex', mi_mazo_nombre: 'Dragapult ex', jugado_el: hace(1), cerrado_el: hace(1), puesto: 2, jugadores: 16 }]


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
