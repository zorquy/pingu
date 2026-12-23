// 1669: lo que faltaba de la web en la app: encuestas, retar, «A juego», Tu 2026 y las repeticiones.
import fs from 'fs'
const R = process.env.PD_RAIZ || '/home/user/pingu', A = R + '/app-movil/src/'
let mal = 0
const ok = (n, v, d = '') => { console.log(`${v ? '✅' : '❌'} ${n}${v ? '' : ' · ' + d}`); if (!v) mal++ }
const lee = (f) => fs.readFileSync(f, 'utf8')
const saca = (s, n) => { const i = s.indexOf(`function ${n}(`); const j = s.indexOf('\n}', i); return new Function(`return (${s.slice(i, j + 2)})`)() }
// Encuestas
const e = lee(A + 'piezas/Encuesta.js'), falla = new Function('MIN_OPCIONES', `return (${e.slice(e.indexOf('function falloDeEncuesta'), e.indexOf('\n}', e.indexOf('function falloDeEncuesta')) + 2)})`)(2)
ok('la encuesta pide pregunta, dos opciones y que no se repitan', falla({ pregunta: ' ', etiquetas: ['a', 'b'] }) && falla({ pregunta: 'x', etiquetas: ['a', ' '] }) && falla({ pregunta: 'x', etiquetas: ['A', 'a '] }) && falla({ pregunta: 'x', etiquetas: ['a', 'b', ''] }) === null && falla(null) === null)
ok('votar usa las mismas columnas que la web', ['option_id', 'user_id: yo', 'thread_id: tema', 'multiple: e.multiple'].every((x) => e.includes(x)))
// Retar: lo que la app escribe lo entiende la web, y al revés
const { enlaceDeReta, retaDeLaDireccion, duelo } = await import(R + '/js/reta-puro.js'), { RETOS } = await import(R + '/js/retos-xp.js')
const marcador = saca(lee(A + 'piezas/Duelo.js'), 'marcadorDe')
const casos = { carta: { acertada: true, intentos: [1, 2] }, caro: { respuestas: [true, true, false, true, true] }, silueta: { acertada: false, elegidos: [1, 2, 3] }, ordena: { acertada: true, intentos: [1] }, expansion: { tira: [true, false, true, true, false] }, parejas: { movimientos: 9 } }
const quiere = { carta: [2, '2/6'], caro: [4, '4/5'], silueta: [null, 'X/3'], ordena: [1, '1/3'], expansion: [3, '3/5'], parejas: [9, '9 mov.'] }
for (const [j, E] of Object.entries(casos)) { const m = marcador(j, E), r = RETOS.find((x) => x.juego === j); const v = retaDeLaDireccion(new URL(enlaceDeReta({ ruta: r.ruta, usuario: 'pingu', ...m, dia: '2026-12-23' })).search); ok(`retar en ${j}: ida y vuelta`, m.p === quiere[j][0] && m.cuenta === quiere[j][1] && v.p === m.p && v.cuenta === m.cuenta && duelo(j, m.p, v.p) === 'empate', JSON.stringify([m, v])) }
const en = lee(A + 'enlaces.js'); ok('el enlace de un reto, de Tu 2026 y de una repetición abren su pantalla', /RETOS\.find\(\(r\) => r\.ruta/.test(en) && /\['TuAnio'\]/.test(en) && /\['Repeticion', \{ id: p\[1\] \}\]/.test(en))
// Repeticiones: la partida de ejemplo entera
const { leerRegistro } = await import(R + '/js/repeticiones/registro.js'), { EJEMPLO } = await import(R + '/js/repeticiones/ejemplo.js'), { fotos, indiceDeTurnos } = await import(R + '/js/repeticiones/estado.js')
const l = leerRegistro(EJEMPLO), F = fotos(l), T = indiceDeTurnos(l), rep = lee(A + 'pantallas/Repeticion.js')
ok('cada jugada tiene lo que pinta la mesa', F.length > 100 && F.every((f) => f.orden.length === 2 && f.orden.every((n) => Array.isArray(f.jugadores[n].banca) && Array.isArray(f.jugadores[n].descarte) && Number.isFinite(f.jugadores[n].premios))), String(F.length))
ok('los turnos van en orden y el final dice quién gana', T.every((x, i) => !i || x.foto > T[i - 1].foto) && F.at(-1).fin.ganador)
ok('solo se guarda lo que uno pega, y se puede borrar', /nueva && l && !guardada/.test(rep) && /await borrar\(x\.id\)/.test(rep))
// Tu 2026
const { historias } = await import(R + '/js/tu-anio-puro.js'), ta = lee(A + 'pantallas/TuAnio.js')
const H = historias({ cartas: 5, masCara: {}, pokemon: { cartas: 3 }, energia: { letra: 'P' }, valor: { pct: 4 }, forma: {}, frente: {}, extra: { retos: 2, guias: 3 } })
ok('cada historia tiene su dibujo y su fondo', H.length === 10 && H.filter((h) => !['fuera', 'final'].includes(h.tipo)).every((h) => ta.includes(`h.tipo === '${h.tipo}'`)) && H.every((h) => ta.includes(h.fondo.startsWith('tipo-') ? `'${h.fondo}'` : `${h.fondo}: [`)), H.map((h) => h.tipo + h.fondo).join())
ok('el póster no enseña euros', !/euros\(/.test(ta.slice(ta.indexOf('function Poster'))))
ok('la tarjeta de Inicio sale solo cuando toca', /seVe\(fase\(\)\)/.test(lee(A + 'pantallas/Inicio.js')))
// A juego
const su = lee(A + 'piezas/Sugerir.js'); ok('«A juego» usa la nota de la web y no sugiere las que ya están en el álbum', /sugerir\(\{ candidatas, huellasDePagina: HP, vecinas, modo \}\)/.test(su) && /!dentro\.has\(c\.id\)/.test(su))
console.log(mal ? `${mal} MAL` : 'TODO BIEN'); process.exit(mal ? 1 : 0)
