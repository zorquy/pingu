// «TU 2026 EN POKEDOC» — LA PÁGINA Y SUS HISTORIAS (tanda 1517). La entrada
// de /tu-2026 (tu-anio.html) y, al pulsar, las historias a pantalla completa
// en el móvil y como un teléfono en el centro en el PC (PINGU eligió la
// propuesta con capturas). Cada historia pasa sola a los seis segundos, menos
// la última y con «menos movimiento»; se toca a la derecha para avanzar y a
// la izquierda para volver, y en el PC con las flechas del teclado. Lo que
// cuenta lo calcula js/tu-anio-puro.js con lo de js/tu-anio-datos.js.
import { getSession, escapeHtml } from './app.js'
import { icons } from './icons.js'
import { cadenaDeEscaneo, atributosDeEscaneo } from './escaneo-carta.js'
import { artePokemonHtml } from './arte-pokemon.js'
import { fase, seVe, ANIO } from './tu-anio-fecha.js'
import { historias, cifrasDeFuera, resumenCorto, nombreDeMes, nombreDeCarta } from './tu-anio-puro.js'
import { datosDeTuAnio } from './tu-anio-datos.js'

const PASO_MS = 6000
const euros = (n) => `${Number(n || 0).toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`
const enteros = (n) => Number(n || 0).toLocaleString('es-ES', { maximumFractionDigits: 0 })
const ico = (n, t = 20) => icons[n]?.(t) || ''

function cartaHtml(c, clase = 'ta-carta') {
  if (!c) return ''
  const escaneo = atributosDeEscaneo(cadenaDeEscaneo(c, null, 'high'))
  return escaneo ? `<img class="${clase}" ${escaneo} alt="" width="245" height="342" decoding="async">` : ''
}
const energiaHtml = (letra, clase = 'ta-energia') => `<img class="${clase}" src="/assets/energias-redondas/${escapeHtml(letra)}.svg" alt="" width="40" height="40">`

// ── Cada historia ──
const MOLDES = {
  portada: (r) => `<span class="ta-ante">Ya está aquí</span>
    <h1 class="ta-titulo">Tu ${r.anio}<br>en PokeDoc</h1>
    <p class="ta-suave">Lo que has coleccionado, jugado y compartido este año. Solo tuyo.</p>
    ${r.portada?.length ? `<span class="ta-abanico" aria-hidden="true">${r.portada.map((c) => cartaHtml(c, '')).join('')}</span>` : ''}`,
  cartas: (r) => {
    const max = Math.max(...r.porMes, 1)
    return `<span class="ta-ante">Este año añadiste</span>
    <b class="ta-enorme">${enteros(r.cartas)}</b>
    <h2 class="ta-sub">${r.cartas === 1 ? 'carta a tu colección' : 'cartas a tu colección'}</h2>
    <span class="ta-meses" role="img" aria-label="Cartas por mes; el que más, ${nombreDeMes(r.mesTop)}">${r.porMes.map((n, m) => `<span class="${m === r.mesTop ? 'ta-mes-top' : ''}"><i style="height:${Math.round((n / max) * 100)}%"></i><small>${nombreDeMes(m).slice(0, 1).toUpperCase()}</small></span>`).join('')}</span>
    <span class="ta-chapa">${ico('flame', 16)} Tu mes: ${nombreDeMes(r.mesTop)}${r.setDelMes ? `, con ${escapeHtml(r.setDelMes)}` : ''}</span>`
  },
  cara: (r) => `<span class="ta-ante">Tu carta más cara del año</span>
    ${cartaHtml(r.masCara.carta)}
    <h2 class="ta-sub">${escapeHtml(nombreDeCarta(r.masCara.carta))}</h2>
    ${r.masCara.carta.tcg_sets?.name ? `<p class="ta-suave">${escapeHtml(r.masCara.carta.tcg_sets.name)}</p>` : ''}
    <b class="ta-grande ta-oro">${euros(r.masCara.precio)}</b>
    <p class="ta-suave">La añadiste en ${nombreDeMes(new Date(r.masCara.fecha).getMonth())}.</p>`,
  pokemon: (r) => `<span class="ta-ante">Tu Pokémon del año</span>
    ${artePokemonHtml(r.pokemon.dex, 'ta-arte')}
    <h1 class="ta-titulo">${escapeHtml(r.pokemon.nombre)}</h1>
    <p><b class="ta-medio">${r.pokemon.cartas} cartas</b> <span class="ta-suave">de ${escapeHtml(r.pokemon.nombre)} este año.</span></p>`,
  energia: (r) => `<span class="ta-ante">Tu energía</span>
    ${energiaHtml(r.energia.letra, 'ta-energia-grande')}
    <h1 class="ta-titulo">Eres de tipo ${escapeHtml(r.energia.nombre)}</h1>
    <p class="ta-suave">El ${r.energia.pct} % de tus Pokémon del año son de ${escapeHtml(r.energia.nombre)}.${r.energia.siguientes.length ? ' Luego vienen:' : ''}</p>
    ${r.energia.siguientes.length ? `<span class="ta-tipos">${r.energia.siguientes.map((t) => `<span>${energiaHtml(t.letra, '')}${escapeHtml(t.nombre)} ${t.pct} %</span>`).join('')}</span>` : ''}`,
  valor: (r) => `<span class="ta-ante">Tu colección valía</span>
    <p class="ta-tachado">${euros(r.valor.desde)} en ${nombreDeMes(Number(String(r.valor.desdeDia).slice(5, 7)) - 1)}</p>
    <b class="ta-grande">${euros(r.valor.hoy)}</b>
    <span class="ta-chapa">${ico(r.valor.pct >= 0 ? 'trendingUp' : 'arrowDown', 16)} ${r.valor.pct >= 0 ? '+' : '−'}${Math.abs(r.valor.pct)} % en el año</span>
    ${r.mesSubida !== null ? `<p class="ta-suave">El mayor salto, en ${nombreDeMes(r.mesSubida)}.</p>` : ''}`,
  forma: (r) => `<span class="ta-ante ta-centro">Tu forma de coleccionar</span>
    <span class="ta-naipe">
      <span class="ta-sello">${ico(r.forma.icono, 48)}</span>
      <small>Eres</small>
      <b>${escapeHtml(r.forma.nombre)}</b>
      <span>${escapeHtml(r.forma.frase)}</span>
      ${r.forma.rasgos.length ? `<ul>${r.forma.rasgos.map((t) => `<li>${ico('sparkles', 14)}${escapeHtml(t)}</li>`).join('')}</ul>` : ''}
    </span>`,
  fuera: (r) => `<span class="ta-ante">Y fuera de la colección</span>
    <h2 class="ta-sub">Un año de jugar y aprender</h2>
    <span class="ta-cifras">${cifrasDeFuera(r.extra).map((c) => `<span>${ico(c.icono, 22)}<b>${escapeHtml(String(c.n))}</b><small>${escapeHtml(c.texto)}</small></span>`).join('')}</span>`,
  final: (r) => `<span class="ta-ante">Tu ${r.anio}, en una</span>
    <span class="ta-resumen">
      ${r.portada?.[0] ? cartaHtml(r.portada[0], '') : ''}
      <span>${resumenCorto(r).map(([n, t]) => `<span><b>${escapeHtml(n)}</b> ${escapeHtml(t)}</span>`).join('')}</span>
    </span>
    <span class="ta-botones">
      <button type="button" class="ta-boton" data-ta-compartir hidden>${ico('share', 20)} Compartir mi ${r.anio}</button>
      <button type="button" class="ta-boton ta-boton-sec" data-ta-otra-vez>${ico('refreshCw', 18)} Verlo otra vez</button>
    </span>`,
}

function historiaHtml(h, r) {
  return `<div class="ta-cuerpo" data-tipo="${h.tipo}">${MOLDES[h.tipo](r)}</div>`
}

// ── Las historias, en su ventana ──
export function abrirHistorias(r, { doc = document, win = window } = {}) {
  const lista = historias(r)
  doc.body.insertAdjacentHTML('beforeend', `<dialog class="ta-historias" aria-label="Tu ${r.anio} en PokeDoc">
      <div class="ta-telefono">
        <div class="ta-barras" data-ta-barras></div>
        <div class="ta-cab"><span class="ta-logo" aria-hidden="true">P</span>Tu ${r.anio} en PokeDoc<button type="button" class="ta-x" data-ta-cerrar aria-label="Cerrar">${ico('x', 22)}</button></div>
        <div class="ta-historia" data-ta-historia aria-live="polite"></div>
        <button type="button" class="ta-zona ta-atras" data-ta-atras aria-label="Anterior"></button>
        <button type="button" class="ta-zona ta-alante" data-ta-alante aria-label="Siguiente"></button>
      </div>
      <button type="button" class="ta-flecha ta-flecha-atras" data-ta-atras aria-label="Anterior">${ico('chevronLeft', 26)}</button>
      <button type="button" class="ta-flecha ta-flecha-alante" data-ta-alante aria-label="Siguiente">${ico('chevronRight', 26)}</button>
    </dialog>`)
  const pop = doc.body.lastElementChild
  const quieto = win.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  let i = 0
  let reloj = null
  const pintar = () => {
    const h = lista[i]
    pop.dataset.fondo = h.fondo
    pop.querySelector('[data-ta-barras]').innerHTML = lista.map((_, n) => `<i class="${n < i ? 'ta-vista' : n === i ? 'ta-ahora' : ''}"${n === i && !quieto && n < lista.length - 1 ? ` style="--ta-paso:${PASO_MS}ms"` : ''}></i>`).join('')
    pop.querySelector('[data-ta-historia]').innerHTML = historiaHtml(h, r)
    for (const b of pop.querySelectorAll('[data-ta-alante]')) b.hidden = i >= lista.length - 1
    for (const b of pop.querySelectorAll('[data-ta-atras]')) b.hidden = i === 0
    win.clearTimeout(reloj)
    if (!quieto && i < lista.length - 1) reloj = win.setTimeout(() => { i++; pintar() }, PASO_MS)
    pop.dispatchEvent(new CustomEvent('ta-historia', { detail: { i, tipo: h.tipo } }))
  }
  const ir = (n) => { i = Math.max(0, Math.min(lista.length - 1, n)); pintar() }
  pop.addEventListener('click', (e) => {
    if (e.target.closest('[data-ta-cerrar]')) return pop.close()
    if (e.target.closest('[data-ta-otra-vez]')) return ir(0)
    if (e.target.closest('[data-ta-alante]')) return ir(i + 1)
    if (e.target.closest('[data-ta-atras]')) return ir(i - 1)
  })
  pop.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); ir(i + 1) }
    if (e.key === 'ArrowLeft') { e.preventDefault(); ir(i - 1) }
  })
  pop.addEventListener('close', () => { win.clearTimeout(reloj); pop.remove() })
  pop.showModal()
  pintar()
  return pop
}

// ── La entrada de /tu-2026 ──
function entradaHtml({ estado, r }) {
  if (estado === 'antes') {
    return `<span class="ta-ante">Muy pronto</span><h1 class="ta-titulo">Tu ${ANIO} en PokeDoc</h1>
      <p class="ta-suave">Llega el 15 de diciembre: tu año en cartas, en historias para compartir.</p>`
  }
  if (estado === 'sin-cuenta') {
    return `<span class="ta-ante">Ya está aquí</span><h1 class="ta-titulo">Tu ${ANIO} en PokeDoc</h1>
      <p class="ta-suave">Apunta tus cartas y mira tu año: tu Pokémon, tu energía, lo que vale tu colección y tu forma de coleccionar. Gratis.</p>
      <span class="ta-botones"><a class="ta-boton" href="/auth.html?registro=1&amp;volver=%2Ftu-2026">Crear mi cuenta</a><a class="ta-boton ta-boton-sec" href="/auth.html?volver=%2Ftu-2026">Ya tengo cuenta</a></span>`
  }
  if (estado === 'vacio') {
    return `<span class="ta-ante">Tu ${ANIO}</span><h1 class="ta-titulo">Aún no hay cartas este año</h1>
      <p class="ta-suave">Apunta las tuyas en Mi colección y vuelve: tu año se calcula cada vez que lo abres.</p>
      <span class="ta-botones"><a class="ta-boton" href="/mi-coleccion?ver=buscar">Apuntar cartas</a></span>`
  }
  if (estado === 'cargando') {
    return `<span class="ta-ante">Un momento</span><h1 class="ta-titulo">Juntando tu ${ANIO}…</h1><span class="ta-abanico ta-abanico-esq" aria-hidden="true"><i></i><i></i><i></i></span>`
  }
  return `<span class="ta-ante">Ya está aquí</span><h1 class="ta-titulo">Tu ${r.anio}<br>en PokeDoc</h1>
    <p class="ta-suave">${enteros(r.cartas)} ${r.cartas === 1 ? 'carta' : 'cartas'} este año${r.pokemon ? `, ${escapeHtml(r.pokemon.nombre)} como tu Pokémon` : ''} y tu forma de coleccionar.</p>
    ${r.portada?.length ? `<span class="ta-abanico" aria-hidden="true">${r.portada.map((c) => cartaHtml(c, '')).join('')}</span>` : ''}
    <span class="ta-botones"><button type="button" class="ta-boton" data-ta-ver>${ico('sparkles', 20)} Ver mi ${r.anio}</button></span>`
}

export async function montarTuAnio({ doc = document, win = window } = {}) {
  const caja = doc.getElementById('taEntrada')
  if (!caja) return
  const pinta = (estado, r = null) => { caja.dataset.estado = estado; caja.innerHTML = entradaHtml({ estado, r }) }
  // Antes del 15 se puede probar con `?probar=1` (PINGU y las pruebas).
  const probar = /[?&]probar=1/.test(win.location.search)
  if (!seVe(fase()) && fase() === 'antes' && !probar) return pinta('antes')
  const s = await getSession().catch(() => null)
  if (!s) return pinta('sin-cuenta')
  pinta('cargando')
  const r = await datosDeTuAnio().catch(() => null)
  if (!r || (!r.cartas && !r.forma)) return pinta('vacio')
  pinta('listo', r)
  caja.addEventListener('click', (e) => { if (e.target.closest('[data-ta-ver]')) abrirHistorias(r, { doc, win }) })
  // Desde la tarjeta de Inicio (`?ver=1`) se abre sola.
  if (/[?&]ver=1/.test(win.location.search)) abrirHistorias(r, { doc, win })
  return r
}

if (typeof document !== 'undefined' && document.getElementById('taEntrada')) montarTuAnio()
