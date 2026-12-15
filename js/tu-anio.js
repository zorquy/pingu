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

const voz = (r) => (r.ajeno
  ? { Tu: 'Su', tu: 'su', tus: 'sus', anadiste: 'añadió', Anadiste: 'Este año añadió', Eres: 'Es', eres: 'es', de: `de ${r.nombre}` }
  : { Tu: 'Tu', tu: 'tu', tus: 'tus', anadiste: 'añadiste', Anadiste: 'Este año añadiste', Eres: 'Eres', eres: 'eres', de: '' })

// ── Cada historia ──
const MOLDES = {
  portada: (r) => `<span class="ta-ante">${r.ajeno ? escapeHtml(`@${r.usuario}`) : 'Ya está aquí'}</span>
    <h1 class="ta-titulo">${r.ajeno ? `El ${r.anio} de ${escapeHtml(r.nombre)}` : `Tu ${r.anio}`}<br>en PokeDoc</h1>
    <p class="ta-suave">${r.ajeno ? 'Lo que ha coleccionado este año, contado en historias.' : 'Lo que has coleccionado, jugado y compartido este año. Solo tuyo.'}</p>
    ${r.portada?.length ? `<span class="ta-abanico" aria-hidden="true">${r.portada.map((c) => cartaHtml(c, '')).join('')}</span>` : ''}`,
  cartas: (r) => {
    const max = Math.max(...r.porMes, 1)
    return `<span class="ta-ante">${voz(r).Anadiste}</span>
    <b class="ta-enorme">${enteros(r.cartas)}</b>
    <h2 class="ta-sub">${r.cartas === 1 ? 'carta' : 'cartas'} a ${voz(r).tu} colección</h2>
    <span class="ta-meses" role="img" aria-label="Cartas por mes; el que más, ${nombreDeMes(r.mesTop)}">${r.porMes.map((n, m) => `<span class="${m === r.mesTop ? 'ta-mes-top' : ''}"><i style="height:${Math.round((n / max) * 100)}%"></i><small>${nombreDeMes(m).slice(0, 1).toUpperCase()}</small></span>`).join('')}</span>
    <span class="ta-chapa">${ico('flame', 16)} ${voz(r).Tu} mes: ${nombreDeMes(r.mesTop)}${r.setDelMes ? `, con ${escapeHtml(r.setDelMes)}` : ''}</span>`
  },
  cara: (r) => `<span class="ta-ante">${voz(r).Tu} carta más cara del año</span>
    ${cartaHtml(r.masCara.carta)}
    <h2 class="ta-sub">${escapeHtml(nombreDeCarta(r.masCara.carta))}</h2>
    ${r.masCara.carta.tcg_sets?.name ? `<p class="ta-suave">${escapeHtml(r.masCara.carta.tcg_sets.name)}</p>` : ''}
    ${r.masCara.precio ? `<b class="ta-grande ta-oro">${euros(r.masCara.precio)}</b>` : ''}
    ${r.masCara.fecha ? `<p class="ta-suave">La ${voz(r).anadiste} en ${nombreDeMes(new Date(r.masCara.fecha).getMonth())}.</p>` : ''}`,
  pokemon: (r) => `<span class="ta-ante">${voz(r).Tu} Pokémon del año</span>
    ${artePokemonHtml(r.pokemon.dex, 'ta-arte')}
    <h1 class="ta-titulo">${escapeHtml(r.pokemon.nombre)}</h1>
    <p><b class="ta-medio">${r.pokemon.cartas} cartas</b> <span class="ta-suave">de ${escapeHtml(r.pokemon.nombre)} este año.</span></p>`,
  energia: (r) => `<span class="ta-ante">${voz(r).Tu} energía</span>
    ${energiaHtml(r.energia.letra, 'ta-energia-grande')}
    <h1 class="ta-titulo">${voz(r).Eres} de tipo ${escapeHtml(r.energia.nombre)}</h1>
    <p class="ta-suave">El ${r.energia.pct} % de ${voz(r).tus} Pokémon del año son de ${escapeHtml(r.energia.nombre)}.${r.energia.siguientes.length ? ' Luego vienen:' : ''}</p>
    ${r.energia.siguientes.length ? `<span class="ta-tipos">${r.energia.siguientes.map((t) => `<span>${energiaHtml(t.letra, '')}${escapeHtml(t.nombre)} ${t.pct} %</span>`).join('')}</span>` : ''}`,
  valor: (r) => `<span class="ta-ante">${voz(r).Tu} colección valía</span>
    <p class="ta-tachado">${euros(r.valor.desde)} en ${nombreDeMes(Number(String(r.valor.desdeDia).slice(5, 7)) - 1)}</p>
    <b class="ta-grande">${euros(r.valor.hoy)}</b>
    <span class="ta-chapa">${ico(r.valor.pct >= 0 ? 'trendingUp' : 'arrowDown', 16)} ${r.valor.pct >= 0 ? '+' : '−'}${Math.abs(r.valor.pct)} % en el año</span>
    ${r.mesSubida !== null ? `<p class="ta-suave">El mayor salto, en ${nombreDeMes(r.mesSubida)}.</p>` : ''}`,
  forma: (r) => `<span class="ta-ante ta-centro">${voz(r).Tu} forma de coleccionar</span>
    <span class="ta-naipe">
      <span class="ta-sello">${ico(r.forma.icono, 48)}</span>
      <small>${voz(r).Eres}</small>
      <b>${escapeHtml(r.forma.nombre)}</b>
      <span>${escapeHtml(r.forma.frase)}</span>
      ${r.forma.rasgos.length ? `<ul>${r.forma.rasgos.map((t) => `<li>${ico('sparkles', 14)}${escapeHtml(t)}</li>`).join('')}</ul>` : ''}
    </span>`,
  frente: (r) => {
    const f = r.frente
    const lineas = [
      f.pokemon ? `<span>${artePokemonHtml(f.pokemon.dex, 'ta-frente-arte')}<b>${escapeHtml(f.pokemon.nombre)}</b><small>${f.mismoPokemon ? 'el de PokeDoc… ¡y el tuyo!' : 'el Pokémon de PokeDoc'}</small></span>` : '',
      f.energia ? `<span>${energiaHtml(f.energia.letra, 'ta-frente-energia')}<b>${escapeHtml(f.energia.nombre)}</b><small>${f.mismaEnergia ? 'la energía de PokeDoc… ¡y la tuya!' : 'la energía de PokeDoc'}</small></span>` : '',
    ].filter(Boolean).join('')
    return `<span class="ta-ante">Tú frente a PokeDoc</span>
    ${f.top
    ? `<b class="ta-enorme">Top ${f.top} %</b><h2 class="ta-sub">de quien más cartas ha añadido este año</h2>`
    : `<b class="ta-enorme">${enteros(f.coleccionistas)}</b><h2 class="ta-sub">coleccionistas este año</h2>${f.mediana ? `<p class="ta-suave">La mitad añadió ${enteros(f.mediana)} cartas o menos; tú, ${enteros(r.cartas)}.</p>` : ''}`}
    ${lineas ? `<span class="ta-cifras ta-frente">${lineas}</span>` : ''}`
  },
  fuera: (r) => `<span class="ta-ante">Y fuera de la colección</span>
    <h2 class="ta-sub">Un año de jugar y aprender</h2>
    <span class="ta-cifras">${cifrasDeFuera(r.extra).map((c) => `<span>${ico(c.icono, 22)}<b>${escapeHtml(String(c.n))}</b><small>${escapeHtml(c.texto)}</small></span>`).join('')}</span>`,
  final: (r) => `<span class="ta-ante">${r.ajeno ? `El ${r.anio} de ${escapeHtml(r.nombre)}` : `Tu ${r.anio}`}, en una</span>
    <span class="ta-resumen">
      ${r.portada?.[0] ? cartaHtml(r.portada[0], '') : ''}
      <span>${resumenCorto(r).map(([n, t]) => `<span><b>${escapeHtml(n)}</b> ${escapeHtml(t)}</span>`).join('')}</span>
    </span>
    <span class="ta-botones">
      ${r.ajeno ? yElTuyoHtml(r) : `<button type="button" class="ta-boton" data-ta-compartir>${ico('share', 20)} Compartir mi ${r.anio}</button>`}
      <button type="button" class="ta-boton ta-boton-sec" data-ta-otra-vez>${ico('refreshCw', 18)} Verlo otra vez</button>
    </span>`,
}

function yElTuyoHtml(r) {
  return r.conCuenta
    ? `<a class="ta-boton" href="/tu-2026?ver=1">${ico('sparkles', 20)} Ver mi ${r.anio}</a>`
    : `<a class="ta-boton" href="/auth.html?registro=1&amp;volver=%2Ftu-2026">${ico('sparkles', 20)} Crear mi cuenta y ver mi ${r.anio}</a>`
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
    if (e.target.closest('[data-ta-compartir]')) return import('./tu-anio-compartir.js').then((m) => m.compartirTuAnio(r)).catch(() => {})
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

// ── «El 2026 de PokeDoc» (1519): para todo el mundo, debajo de la entrada ──
export function pokedocHtml(p) {
  if (!p) return ''
  const max = Math.max(...p.meses, 1)
  const cifras = [
    // Quienes AÑADIERON cartas este año, no todas las cuentas (1577).
    { icono: 'users', n: enteros(p.coleccionistas), t: 'coleccionistas añadieron cartas' },
    { icono: 'cards', n: enteros(p.cartas), t: 'cartas añadidas' },
    p.expansion ? { icono: 'layers', n: p.expansion.nombre, t: 'la expansión del año' } : null,
    p.mesTop !== null ? { icono: 'calendar', n: nombreDeMes(p.mesTop), t: 'el mes más fuerte' } : null,
  ].filter(Boolean)
  return `<h2 class="ta-pd-titulo">El ${p.anio} de PokeDoc</h2>
    <p class="ta-pd-sub">Lo que hemos coleccionado entre todos este año.</p>
    <div class="ta-pd-rejilla">
      ${p.pokemon[0] ? `<div class="ta-pd-losa ta-pd-pokemon">${artePokemonHtml(p.pokemon[0].dex, 'ta-pd-arte')}<span><small>El Pokémon del año</small><b>${escapeHtml(p.pokemon[0].nombre)}</b><small>${enteros(p.pokemon[0].cartas)} cartas</small></span></div>` : ''}
      ${p.energia ? `<div class="ta-pd-losa ta-pd-energia">${energiaHtml(p.energia.letra, 'ta-pd-tipo')}<span><small>La energía del año</small><b>${escapeHtml(p.energia.nombre)}</b>${p.energia.pct ? `<small>el ${p.energia.pct} % de las cartas</small>` : ''}</span></div>` : ''}
      ${p.carta ? `<div class="ta-pd-losa ta-pd-carta">${cartaHtml(p.carta, 'ta-pd-escaneo')}<span><small>La carta que más se añadió</small><b>${escapeHtml(nombreDeCarta(p.carta))}</b><small>${enteros(p.carta.cartas)} copias</small></span></div>` : ''}
    </div>
    <ul class="ta-pd-cifras">${cifras.map((c) => `<li>${ico(c.icono, 20)}<b>${escapeHtml(String(c.n))}</b><small>${escapeHtml(c.t)}</small></li>`).join('')}</ul>
    ${p.meses.some((n) => n > 0) ? `<span class="ta-meses ta-pd-meses" role="img" aria-label="Cartas añadidas por mes; el que más, ${nombreDeMes(p.mesTop)}">${p.meses.map((n, m) => `<span class="${m === p.mesTop ? 'ta-mes-top' : ''}"><i style="height:${Math.round((n / max) * 100)}%"></i><small>${nombreDeMes(m).slice(0, 1).toUpperCase()}</small></span>`).join('')}</span>` : ''}`
}

async function montarPokedoc({ doc }) {
  const caja = doc.getElementById('taPokedoc')
  if (!caja) return
  const [{ comunidadDe }, { elAnioDePokedoc }] = await Promise.all([import('./tu-anio-publico.js'), import('./tu-anio-puro.js')])
  const p = elAnioDePokedoc(await comunidadDe().catch(() => null))
  if (!p) return
  // La carta del año llega de la pasada nocturna solo con `image_path`; si su foto vive en
  // TCGGO o Scrydex se quedaba en el dorso (1577). Se trae la carta entera del catálogo.
  if (p.carta?.id) {
    const datos = await import('./mi-coleccion/datos.js').catch(() => null)
    const mapa = await datos?.cartasPorClaves([{ card_id: p.carta.id, market: p.carta.market }]).catch(() => null)
    const entera = mapa?.get(datos.claveDeCarta(p.carta.id, p.carta.market))
    if (entera) p.carta = { ...entera, cartas: p.carta.cartas }
  }
  caja.innerHTML = pokedocHtml(p)
  caja.hidden = false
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
  if (estado === 'error') {
    return `<span class="ta-ante">Tu ${ANIO}</span><h1 class="ta-titulo">No hemos podido calcular tu año</h1>
      <p class="ta-suave">Suele ser la conexión. Prueba otra vez en un momento; si sigue, avísanos con este detalle:</p>
      ${r?.mensaje ? `<p class="ta-suave ta-detalle">${escapeHtml(r.mensaje).slice(0, 220)}</p>` : ''}
      <span class="ta-botones"><button type="button" class="ta-boton" data-ta-reintentar>Reintentar</button></span>`
  }
  if (estado === 'vacio') {
    return `<span class="ta-ante">Tu ${ANIO}</span><h1 class="ta-titulo">Aún no hay cartas este año</h1>
      <p class="ta-suave">Apunta las tuyas en Mi colección y vuelve: tu año se calcula cada vez que lo abres.</p>
      <span class="ta-botones"><a class="ta-boton" href="/mi-coleccion?ver=buscar">Apuntar cartas</a></span>`
  }
  if (estado === 'no-publico') {
    return `<span class="ta-ante">Tu ${ANIO} en PokeDoc</span><h1 class="ta-titulo">Este año no es público</h1>
      <p class="ta-suave">Quien lo compartió lo ha guardado para sí (o la dirección no es esa). El tuyo sí puedes verlo.</p>
      <span class="ta-botones"><a class="ta-boton" href="/tu-2026">Ver mi ${ANIO}</a></span>`
  }
  if (estado === 'ajeno') {
    return `<span class="ta-ante">@${escapeHtml(r.usuario)}</span><h1 class="ta-titulo">El ${r.anio} de ${escapeHtml(r.nombre)}<br>en PokeDoc</h1>
      <p class="ta-suave">${resumenCorto(r).map(([n, t]) => `<b>${escapeHtml(n)}</b> ${escapeHtml(t)}`).join(' · ')}</p>
      ${r.portada?.length ? `<span class="ta-abanico" aria-hidden="true">${r.portada.map((c) => cartaHtml(c, '')).join('')}</span>` : ''}
      <span class="ta-botones"><button type="button" class="ta-boton" data-ta-ver>${ico('sparkles', 20)} Ver su ${r.anio}</button>${yElTuyoHtml(r).replace('class="ta-boton"', 'class="ta-boton ta-boton-sec"')}</span>`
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
  // «El 2026 de PokeDoc», para todo el mundo y por su lado (1519).
  montarPokedoc({ doc }).catch(() => {})
  const s = await getSession().catch(() => null)
  // El enlace público de alguien (1518): /tu-2026/<usuario>.
  const ajeno = /^\/tu-2026\/([^/?#]+)/.exec(win.location.pathname)?.[1]
  if (ajeno) {
    pinta('cargando')
    const { leerTuAnioPublico } = await import('./tu-anio-publico.js')
    const de = await leerTuAnioPublico(decodeURIComponent(ajeno)).catch(() => null)
    if (!de) return pinta('no-publico')
    const r = { ...de.r, conCuenta: Boolean(s) }
    doc.title = `El ${r.anio} de ${r.nombre} en PokeDoc`
    pinta('ajeno', r)
    caja.addEventListener('click', (e) => { if (e.target.closest('[data-ta-ver]')) abrirHistorias(r, { doc, win }) })
    return r
  }
  if (!s) return pinta('sin-cuenta')
  pinta('cargando')
  // Un fallo NO es «aún no hay cartas» (1577: PINGU, con miles, vio «Aún no hay cartas
  // este año»): se dice, se apunta en el registro de errores y se puede reintentar.
  let r = null
  try {
    r = await datosDeTuAnio()
  } catch (e) {
    const log = await import('./error-log.js').catch(() => null)
    if (log?.recargarSiDesajuste(e)) return null
    log?.logClientError(`Tu ${ANIO}: ${e?.message || e}`, e?.stack || '')
    pinta('error', { mensaje: e?.message || String(e || '') })
    caja.addEventListener('click', (ev) => { if (ev.target.closest('[data-ta-reintentar]')) win.location.reload() })
    return null
  }
  if (!r || (!r.cartas && !r.forma)) return pinta('vacio')
  pinta('listo', r)
  caja.addEventListener('click', (e) => { if (e.target.closest('[data-ta-ver]')) abrirHistorias(r, { doc, win }) })
  // Desde la tarjeta de Inicio (`?ver=1`) se abre sola.
  if (/[?&]ver=1/.test(win.location.search)) abrirHistorias(r, { doc, win })
  return r
}

if (typeof document !== 'undefined' && document.getElementById('taEntrada')) montarTuAnio()
