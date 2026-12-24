import { escapeHtml } from '../app.js'
import { rutaDeCarta } from '../carta-ruta.js'
import { cadenaDeEscaneo, atributosDeEscaneo } from '../escaneo-carta.js'
import { rarezaDeCarta } from '../carta-traducciones.js'
import { padreDeColeccion, registrarEpisodios, nombreDeSet, eraDeSet } from '../catalogo-series.js'
import { euros, valorDeLinea, idiomaDe, precioDeFila, valorDe } from '../cardmarket.js'
import { cabeceraDeVistaHtml, engancharVolver } from './movimientos.js'
import { icons, icon } from '../icons.js'
import { botonOcultarHtml } from './valor-oculto.js'
import * as datos from './datos.js'
import { diapoHtml, tiraHtml } from './diapos.js'
import { balanceDeCompra } from './balance.js'
import { porcentaje } from './progreso-set.js'
import { ponerHtml } from '../pintar-sin-tirar.js'

const $ = (id) => document.getElementById(id)

// Lo compartido con mi-coleccion.js llega aquí (ver `ctxPanel` allí).
let ctx = null
export function montar(c) {
  ctx = c
}

let quiereImportar = new URLSearchParams(location.search).get('importar') === '1'

let graficaDibujada = false
const SIN_ENTRADA = 'mc-sin-entrada'

export function pintarResumenPanel() {
  const caja = $('mcResumenPanel')
  if (!caja) return
  if (!ctx.panelFiable && caja.dataset.ultimaVista) return
  const yaSeVeia = !!caja.querySelector('.mc-cartera')
  delete caja.dataset.ultimaVista
  const [ls, clave, busca] = ctx.pTodo()
  if (!ls.length) {
    ponerHtml(caja, `<section class="mc-vacio">
      <span class="mc-vacio-icono" aria-hidden="true">${icons.cards(40)}</span>
      <h2 class="mc-vacio-titulo">Tu colección está vacía</h2>
      <p class="mc-vacio-texto">Apunta tus cartas y aquí verás cuántas tienes, cuánto valen y qué te falta de cada expansión.</p>
      <div class="mc-vacio-acciones">
        <a class="btn-primary" href="/mi-coleccion?ver=buscar">Buscar y añadir una carta</a>
        <button type="button" class="btn-secondary mc-importar-abrir">Importar un CSV</button>
      </div>
    </section>`)
    return
  }
  const valiosasTira = ctx.masValiosas(DE_VISTAZO, ls, clave, busca)

  ponerHtml(caja, `
    <!-- LA GRÁFICA, A LA VISTA (tanda 416). La 410 la metió detrás de
         «Ver todas las estadísticas» para que el panel no fuera tan
         largo, y PINGU: «¿y dónde está el gráfico de precios? No
         existe». Tenía razón: es la ÚNICA cifra que cambia sola, y es la
         que se viene a mirar. Escondida detrás de un botón, no existe.
         Lo que sigue detrás del botón es lo demás, que son listas. -->
    <!-- LA CARTERA (748, la C1 de su maqueta). La cifra grande sale YA,
         de lo que hay en memoria; la gráfica llega después a un hueco que
         mide lo mismo que ella, así que nada salta. Las tres fichas y lo
         que más se mueve van debajo, como en cualquier app de cartera. -->
    <section class="mc-cartera" id="mcValorCaja">
      <h2 class="mc-cartera-etiqueta">Lo que vale ${ctx.esMia ? 'tu' : 'esta'} colección ${botonOcultarHtml()}</h2>
      <p class="mc-cartera-cifra">${escapeHtml(ctx.eurosConMiles(ctx.valorDeAhora()))}</p>
      ${abanicoDeCartera(valiosasTira)}
      ${ctx.fichasDeCartera()}
      ${ctx.esMia ? '<div class="mc-cartera-reparto hidden" id="mcCarteraReparto"></div>' : ''}
      <div class="mc-cartera-grafica" id="mcCarteraGrafica" aria-busy="true">
        <p class="mc-valor-cambio igual"><span class="skeleton mc-cartera-esq-cambio"></span></p>
        <div class="skeleton mc-cartera-esq-lienzo"></div>
        <div class="mc-valor-rangos" aria-hidden="true">${'<span class="skeleton mc-cartera-esq-rango"></span>'.repeat(5)}</div>
      </div>
    </section>
    ${vistazoDeValiosas(valiosasTira)}
`, { clasesFijas: [SIN_ENTRADA] })
  if (ctx.esMia && ctx.sesion) void ctx.pintarRepartoProductos()
  // La cifra cuenta desde la de la última vez (783, MV2).
  const cifraPanel = document.querySelector('#mcValorCaja .mc-cartera-cifra')
  if (yaSeVeia) caja.querySelector('.mc-cartera')?.classList.add(SIN_ENTRADA)
  if (ctx.esMia && cifraPanel && !yaSeVeia) import('../contar.js').then(({ contarCifra, calcularCifra }) => {
    contarCifra(cifraPanel, 'valor', ctx.valorDeAhora(), ctx.eurosConMiles)
    // Las cuentas pequeñas de debajo también se calculan (1217).
    for (const b of document.querySelectorAll('#mcValorCaja .mc-cartera-sub b')) calcularCifra(b, b.textContent)
  }).catch(() => {})

  // Las estadísticas van en «Más» (1176): el hueco de antes queda vacío.
  const mas = $('mcMasEstadisticas')
  if (mas) mas.innerHTML = ''
  pintarValorEnElTiempo()
}

export async function pintarEstadisticas() {
  const panel = $('mcPanelEstadisticas')
  if (!panel || !ctx.esMia) return
  const [ls, clave, busca] = ctx.pTodo()
  if (!ls.length) {
    panel.innerHTML = `${cabeceraDeVistaHtml('Estadísticas')}<p class="empty-state">Todavía no has añadido ninguna carta.</p>`
    engancharVolver(panel, ctx)
    return
  }
  const doy = loQueDas(busca)
  const dasCopias = doy.reduce((n, d) => n + d.das, 0)
  const valiosas = ctx.masValiosas(3, ls, clave, busca)
  const porRareza = ctx.repartoPor((c) => rarezaDeCarta(c), ls, clave, busca)
  // En la app, otra cara para las mismas cuentas (1651).
  if (document.documentElement.classList.contains('en-app')) {
    const app = await import('../app-cifras.js')
    panel.innerHTML = cabeceraDeVistaHtml('Estadísticas') + app.estadisticasHtml({
      balance: balanceDeCompra(ctx.lineasTodo?.length ? ctx.lineasTodo : ls, (l) => valorDeLinea(l, ctx.precioDe(l))),
      valiosas, rarezas: porRareza, idiomas: repartoPorIdioma(ls, clave), das: { copias: dasCopias, cartas: doy }, nombreDe: ctx.nombreDe, euros,
    })
    engancharVolver(panel, ctx)
    const sets = await ctx.cargarSetsDeTodos().catch(() => null)
    if (sets && $('mcEstEra')) $('mcEstEra').innerHTML = app.erasHtml(ctx.repartoPor((c) => eraDeCarta(c, sets), ls, clave, busca))
    return
  }
  panel.innerHTML = `${cabeceraDeVistaHtml('Estadísticas')}
    <div class="mc-estadisticas" id="mcEstadisticas">
      <div class="mc-diapos">
      ${
        valiosas.length
          ? diapoHtml('Las que más valen', `<ul class="mc-diapo-lista">${valiosas
              .map((v) => `<li><span>${escapeHtml(ctx.nombreDe(v.carta))}</span><strong>${escapeHtml(euros(v.valor))}</strong></li>`)
              .join('')}</ul>`)
          : ''
      }
      ${diapoDelBalance()}
      ${diapoHtml('Lo que das', `
        <p class="mc-diapo-cifra">${dasCopias.toLocaleString('es-ES', { useGrouping: 'always' })}</p>
        <p class="mc-diapo-pie">${dasCopias === 1 ? 'copia para cambio' : 'copias para cambio'}${doy.length ? `, de ${doy.length} ${doy.length === 1 ? 'carta' : 'cartas'}` : ''}</p>
        ${
          doy.length
            ? `<ul class="mc-diapo-lista">${doy
                .slice(0, 3)
                .map((d) => `<li><span>${escapeHtml(ctx.nombreDe(d.carta))}</span><strong>×${d.das}</strong></li>`)
                .join('')}</ul>`
            : '<p class="subtext">Todavía no das ninguna.</p>'
        }`)}
      ${diapoHtml('Por rareza', porRareza.length
        ? ctx.barrasHtml(porRareza.slice(0, 5))
        : '<p class="subtext">Tus cartas todavía no tienen rareza guardada.</p>')}
      </div>
      <div class="mc-resumen-rejilla">
        <section class="mc-resumen-caja">
          <h3>Lo que das</h3>
          ${
            doy.length
              ? `<p class="subtext">Das <strong>${dasCopias}</strong> ${dasCopias === 1 ? 'copia' : 'copias'} de ${doy.length} ${doy.length === 1 ? 'carta' : 'cartas'}. ${doy.length === 1 ? 'Sale' : 'Salen'} en el Mercado con tu nombre.</p>
                 <ul class="mc-lista-cartas">${doy.slice(0, 12).map((d) => ctx.filaDeCartaHtml(d.carta, `<strong>das ${d.das}</strong>`)).join('')}</ul>
                 <p><button type="button" class="link-btn" data-ir-a="cambios">Las que doy →</button></p>`
              : '<p class="subtext">Todavía no das ninguna. Lo que te sobra lo decides tú: marca una copia para cambio y di cuántas das.</p>'
          }
        </section>
        <section class="mc-resumen-caja">
          <h3>Lo más valioso</h3>
          ${
            ctx.masValiosas(10, ls, clave, busca).length
              ? `<ul class="mc-lista-cartas">${ctx.masValiosas(10, ls, clave, busca).map((v) => ctx.filaDeCartaHtml(v.carta, `<strong>${euros(v.valor)}</strong>`)).join('')}</ul>
                 <p class="subtext">Por lo que vale UNA copia, no la línea entera.</p>`
              : '<p class="subtext">Todavía no sabemos el precio de ninguna de tus cartas.</p>'
          }
        </section>
        <section class="mc-resumen-caja">
          <h3>Por colección</h3>
          ${ctx.barrasHtml(ctx.repartoPor((c) => nombreDeSet(c?.tcg_sets), ls, clave, busca).slice(0, 10)) || '<p class="subtext">—</p>'}
        </section>
        <section class="mc-resumen-caja">
          <h3>Por rareza</h3>
          ${ctx.barrasHtml(porRareza.slice(0, 10)) || '<p class="subtext">Tus cartas todavía no tienen rareza guardada.</p>'}
        </section>
        <section class="mc-resumen-caja" id="mcEstIdioma">
          <h3>Por idioma</h3>
          ${ctx.barrasHtml(repartoPorIdioma(ls, clave)) || '<p class="subtext">—</p>'}
        </section>
        <section class="mc-resumen-caja" id="mcEstEra">
          <h3>Por era</h3>
          <p class="subtext">Un momento…</p>
        </section>
      </div>
    </div>`
  engancharVolver(panel, ctx)
  // La era llega con las expansiones, que son una consulta (813: de la CDN).
  try {
    const sets = await ctx.cargarSetsDeTodos()
    const caja = $('mcEstEra')
    if (!caja || ctx.pestania !== 'estadisticas') return
    const porEra = ctx.repartoPor((c) => eraDeCarta(c, sets), ls, clave, busca).slice(0, 10)
    caja.innerHTML = `<h3>Por era</h3>${ctx.barrasHtml(porEra) || '<p class="subtext">Tus cartas todavía no tienen era: la estantería no ha llegado.</p>'}`
  } catch {
    const caja = $('mcEstEra')
    if (caja) caja.innerHTML = '<h3>Por era</h3><p class="subtext">No se ha podido leer la estantería.</p>'
  }
}

function loQueDas(busca) {
  const por = new Map()
  for (const l of ctx.loQueDoy()) {
    const c = busca(l)
    if (!c) continue
    const d = por.get(c.id) || { carta: c, das: 0 }
    d.das += Number(l.cambio) || 0
    por.set(c.id, d)
  }
  return [...por.values()].sort((a, b) => b.das - a.das)
}

export function repartoPorIdioma(ls, clave) {
  const vistas = new Map()
  for (const l of ls || []) {
    const k = `${l.idioma || 'es'}|${clave(l)}`
    if (!vistas.has(k)) vistas.set(k, l.idioma || 'es')
  }
  const cuenta = new Map()
  for (const idioma of vistas.values()) cuenta.set(idioma, (cuenta.get(idioma) || 0) + 1)
  return [...cuenta.entries()].sort((a, b) => b[1] - a[1]).map(([id, n]) => [idiomaDe(id)?.nombre || id, n])
}

function eraDeCarta(c, sets) {
  if (!c) return ''
  const m = c.market || 'WEST'
  const s = (sets || []).find((x) => x.id === c.set_id && (x.market || 'WEST') === m) || c.tcg_sets
  return eraDeSet(s) || s?.serie_id || ''
}

function diapoDelBalance() {
  const b = balanceDeCompra(ctx.lineasTodo.length ? ctx.lineasTodo : ctx.lineas, (l) => valorDeLinea(l, ctx.precioDe(l)))
  if (!b.hayBalance) {
    return diapoHtml('Lo que te costó', `
      <p class="subtext">Apunta lo que pagaste por una carta —al editarla, «Lo que pagaste»— y aquí te decimos si vas ganando.</p>`)
  }
  const dif = Math.round(b.diferencia * 100) / 100
  // «en las 1 carta» no lo escribe nadie: con una se dice de otra manera.
  const cuantas = b.copias === 1
    ? 'la única carta en la que apuntaste lo que pagaste'
    : `las ${b.copias.toLocaleString('es-ES', { useGrouping: 'always' })} cartas en las que apuntaste lo que pagaste`
  const clase = dif === 0 ? '' : dif > 0 ? ' mc-gana' : ' mc-pierde'
  const signo = dif === 0 ? '' : dif > 0 ? '+' : '−'
  return diapoHtml('Lo que te costó', `
    <p class="mc-diapo-cifra${clase}">${signo}${escapeHtml(euros(Math.abs(dif)))}</p>
    <p class="mc-diapo-pie">${dif === 0 ? 'ni ganas ni pierdes, ' : ''}en ${escapeHtml(cuantas)}</p>
    <dl class="mc-diapo-datos">
      <div><dt>Pagaste</dt><dd>${escapeHtml(euros(b.pagado))}</dd></div>
      <div><dt>Valen</dt><dd>${escapeHtml(euros(b.valor))}</dd></div>
    </dl>
    ${
      b.sinValorar
        ? `<p class="subtext">${b.sinValorar} ${b.sinValorar === 1 ? 'carta más tiene' : 'cartas más tienen'} precio de compra pero todavía no de mercado, así que ${b.sinValorar === 1 ? 'no entra' : 'no entran'} en la cuenta.</p>`
        : ''
    }`)
}

const DE_VISTAZO = 8

const ICONO_DE_BLOQUE = { Movimientos: 'trendingUp', Ranking: 'trophy', 'Últimas añadidas': 'clock', Expansiones: 'layers', Álbumes: 'folder' }

function vistazoHtml(titulo, pestana, dentro, rotulo = 'Ver todas') {
  const ico = ICONO_DE_BLOQUE[titulo] && icons[ICONO_DE_BLOQUE[titulo]] ? `<span class="cab-bloque-ico" aria-hidden="true">${icons[ICONO_DE_BLOQUE[titulo]](16)}</span>` : ''
  return `<section class="mc-vistazo">
    <div class="mc-vistazo-cabecera">
      <h2 class="mc-subtitulo">${ico}${escapeHtml(titulo)}</h2>
      <button type="button" class="link-btn ver-todo" data-ir-a="${escapeHtml(pestana)}">${escapeHtml(rotulo)} <span class="ver-todo-flecha" aria-hidden="true">→</span></button>
    </div>
    ${dentro}
  </section>`
}

function abanicoDeCartera(valiosas) {
  const fotos = valiosas.map((v) => (v.carta ? atributosDeEscaneo(cadenaDeEscaneo(v.carta)) : '')).filter(Boolean).slice(0, 3)
  if (fotos.length < 3) return ''
  return `<span class="mc-cartera-abanico" aria-hidden="true">${fotos.map((f) => `<span><img ${f} alt="" width="245" height="342" loading="lazy" /></span>`).join('')}</span>`
}

function vistazoDeValiosas(valiosas) {
  if (!valiosas.length) return ''
  const cuerpo = valiosas.map((v) => {
    const c = v.carta
    const escaneo = c ? atributosDeEscaneo(cadenaDeEscaneo(c)) : ''
    const nombre = ctx.nombreDe(c)
    return `<span class="mc-vistazo-ficha mc-valiosa"><a class="mc-vistazo-carta" href="${escapeHtml(c ? rutaDeCarta(c) : '#')}"${c ? ` data-carta="${escapeHtml(c.id)}"` : ''} aria-label="${escapeHtml(`${nombre}: ${euros(v.valor)}`)}">${
      escaneo ? `<img ${escaneo} alt="" width="245" height="342" loading="lazy" />`
        : `<span class="mc-carta-sinfoto">${escapeHtml(nombre)}</span>`
    }</a><b>${escapeHtml(euros(v.valor))}</b><small>${escapeHtml(nombre)}</small></span>`
  }).join('')
  return vistazoHtml('Ranking', 'ranking', `<div class="mc-vistazo-cartas mc-valiosas">${cuerpo}</div>`)
    .replace('<section class="mc-vistazo">', '<section class="mc-vistazo" id="mcValiosas">')
}

export function cuandoDe(iso, ahora = Date.now()) {
  if (!iso) return ''
  const t = new Date(iso).getTime()
  if (!Number.isFinite(t)) return ''
  const medianoche = (ms) => { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime() }
  const dias = Math.round((medianoche(ahora) - medianoche(t)) / 86_400_000)
  if (dias <= 0) return 'hoy'
  if (dias === 1) return 'ayer'
  if (dias < 30) return `hace ${dias} días`
  const d = new Date(t)
  return d.getFullYear() === new Date(ahora).getFullYear()
    ? d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })
    : d.toLocaleDateString('es-ES', { month: 'short', year: 'numeric' })
}

function vistazoDeCartas() {
  const [ls, , busca] = ctx.pTodo()
  const ultimas = [...ls]
    .sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')))
    .slice(0, DE_VISTAZO)
  if (!ultimas.length) {
    return vistazoHtml('Últimas añadidas', 'anadidas', '<p class="empty-state">Todavía no has añadido ninguna carta.</p>')
  }
  const cuerpo = ultimas.map((l) => {
    const c = busca(l)
    const escaneo = atributosDeEscaneo(cadenaDeEscaneo(c))
    const nombre = ctx.nombreDe(c)
    return `<span class="mc-vistazo-ficha"><a class="mc-vistazo-carta" href="${escapeHtml(c ? rutaDeCarta(c) : '#')}"${c ? ` data-carta="${escapeHtml(c.id)}"` : ''} aria-label="${escapeHtml(`${nombre}, ${cuandoDe(l.created_at)}`)}">${
      escaneo ? `<img ${escaneo} alt="" width="245" height="342" loading="lazy" />`
        : `<span class="mc-carta-sinfoto">${escapeHtml(nombre)}</span>`
    }</a><b>${escapeHtml(cuandoDe(l.created_at))}</b><small>${escapeHtml(nombre)}</small></span>`
  }).join('')
  return vistazoHtml('Últimas añadidas', 'anadidas', `<div class="mc-vistazo-cartas">${cuerpo}</div>`).replace('<section class="mc-vistazo">', '<section class="mc-vistazo" id="mcUltimas">')
}

function vistazoDeSets(sets) {
  const lineasBase = ctx.lineasTodo.length ? ctx.lineasTodo : ctx.lineas
  const busca = ctx.lineasTodo.length ? ctx.cartaDeLineaTodo : ctx.cartaDeLinea
  const porSet = new Map()
  for (const l of lineasBase) {
    const c = busca(l)
    if (!c?.set_id || !(Number(l.cantidad) > 0)) continue
    const m = c.market || l.market || ctx.mercado
    const k = `${m}|${padreDeColeccion(c.set_id) || c.set_id}`
    if (!porSet.has(k)) porSet.set(k, new Set())
    porSet.get(k).add(l.card_id)
  }
  const conAlgo = [...porSet.entries()]
    .map(([k, ids]) => {
      const [m, id] = k.split('|')
      const s = (sets || []).find((x) => x.id === id && (x.market || 'WEST') === m)
      return s ? { set: s, tengo: ids.size } : null
    })
    .filter((x) => x && x.tengo > 0)
    .sort((a, b) => {
      const fa = Date.parse(a.set?.release_date || '')
      const fb = Date.parse(b.set?.release_date || '')
      if (Number.isFinite(fa) && Number.isFinite(fb)) return fb - fa
      if (Number.isFinite(fa)) return -1
      if (Number.isFinite(fb)) return 1
      return b.tengo - a.tengo
    })
    .slice(0, 4)
  if (!conAlgo.length) {
    return vistazoHtml('Expansiones', 'album', '<p class="empty-state">Cuando añadas cartas, aquí verás por dónde vas en cada colección.</p>')
  }
  return vistazoHtml('Expansiones', 'album', `<div class="mc-set-filas">${conAlgo.map((x) => ctx.filaDeSetHtml(x.set, x.tengo)).join('')}</div>`).replace('<section class="mc-vistazo">', '<section class="mc-vistazo" id="mcVistazoSets">')
}

const ICONO_DESCARGAR = (size) => icon('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line>', size)

function vistazoDeAcciones() {
  const hay = ctx.lineasTodo.length || ctx.lineas.length
  const loseta = (id, dibujo, texto, extra = '') => `<button type="button" class="mc-accion-loseta" id="${id}"${extra}><span class="mc-accion-icono" aria-hidden="true">${dibujo}</span><span>${texto}</span></button>`
  return `<section class="mc-vistazo mc-vistazo-imagen mc-vistazo-importar" id="mcMas">
      <div class="mc-vistazo-cabecera">
        <h2 class="mc-subtitulo">Más</h2>
      </div>
      <div class="mc-acciones-rejilla">
        ${hay ? loseta('mcVerCartas', icons.cards(18), 'Todas tus cartas', ' data-ir-a="cartas"') : ''}
        ${hay ? loseta('mcVerTodo', icons.barChart(18), 'Estadísticas', ' data-ir-a="estadisticas"') : ''}
        ${hay ? loseta('mcVerColores', icons.palette(18), 'Tus colores', ' data-ir-a="colores"') : ''}
        ${hay ? loseta('mcVerIlustradores', icons.edit(18), 'Tus ilustradores', ' data-ir-a="ilustradores"') : ''}
        ${hay ? loseta('mcImagenCrear', icons.image(18), 'Imagen') : ''}
        ${ctx.esMia && ctx.escanerDelMovil ? loseta('mcEscanerMovil', icons.scan(18), 'Escanear con el móvil') : ''}
        ${loseta('mcImportarAbrir', icons.upload(18), 'Importar CSV')}
        ${loseta('mcExportar', ICONO_DESCARGAR(18), 'Exportar CSV', hay ? '' : ' disabled')}
        ${hay ? loseta('mcInforme', ICONO_DESCARGAR(18), 'Informe PDF') : ''}
        <a class="mc-accion-loseta" id="mcModoEvento" href="/evento"><span class="mc-accion-icono" aria-hidden="true">${icons.scan(18)}</span><span>Modo evento</span></a>
      </div>
    </section>`
}

function fichaDeTiraHtml({ carta, dato, cambio = '', nombre, clase = '', etiqueta = '' }) {
  const escaneo = carta ? atributosDeEscaneo(cadenaDeEscaneo(carta)) : ''
  return `<span class="mc-vistazo-ficha${clase ? ` ${clase}` : ''}"><a class="mc-vistazo-carta" href="${escapeHtml(carta ? rutaDeCarta(carta) : '#')}"${carta ? ` data-carta="${escapeHtml(carta.id)}"` : ''} aria-label="${escapeHtml(etiqueta || nombre)}">${
    escaneo ? `<img ${escaneo} alt="" width="245" height="342" loading="lazy" />`
      : `<span class="mc-carta-sinfoto">${escapeHtml(nombre)}</span>`
  }</a><b>${dato}</b>${cambio ? `<em class="mc-ficha-cambio">${cambio}</em>` : ''}<small>${escapeHtml(nombre)}</small></span>`
}

let vistazosVersion = 0
let logrosMirados = false
async function mirarLogrosDeColeccion() {
  if (logrosMirados || !ctx.sesion?.user?.id || !ctx.lineas.length || ctx.modoCatalogo) return
  logrosMirados = true
  const sets = await ctx.cargarSetsDeTodos().catch(() => [])
  const porId = new Map((sets || []).filter((x) => (x.market || 'WEST') === ctx.mercado).map((x) => [x.id, x]))
  const { statsDeColeccion, comprobarLogrosDeColeccion } = await import('../logros-coleccion.js')
  // Las especies que tienes (para las regiones) y tus cambios hechos (798).
  const { especiesDeLaCarta } = await import('./pokedex.js')
  const especies = new Set()
  for (const id of new Set(ctx.lineas.map((l) => l.card_id))) for (const n of especiesDeLaCarta(ctx.cartas.get(id)) || []) especies.add(Number(n))
  // Tus tratos hechos y si ya eres «Muy de fiar» (1224).
  const ch = await import('../cambios-hechos.js').catch(() => null)
  const rep = ch ? await ch.reputacionDe(ctx.sesion.user.id).catch(() => null) : null
  const cambiosHechos = Number(rep?.hechos) || 0
  const muyDeFiar = ch && rep ? ch.nivelDe(rep) === 'muy' : false
  const stats = statsDeColeccion({
    especies,
    cambiosHechos,
    muyDeFiar,
    lineas: ctx.lineas,
    cartaDe: (id) => ctx.cartas.get(id),
    cuantasPorSet: ctx.cuantasPorSet(),
    totalDeSet: (id) => ctx.totalDe(porId.get(id)),
    unidad: (l) => { const v = valorDeLinea(l, ctx.precioDe(l)); return v ? v / (Number(l.cantidad) || 1) : 0 },
  })
  await comprobarLogrosDeColeccion(ctx.sesion.user.id, stats).catch(() => {})
}

export async function pintarVistazos() {
  // Con unos segundos de margen: los precios llegan después de las líneas.
  if (!logrosMirados) setTimeout(() => void mirarLogrosDeColeccion(), 4000)
  const caja = $('mcVistazos')
  if (!caja || !ctx.esMia) return
  // Lo de la última vez (894) se queda hasta que la colección esté cargada.
  if (!ctx.panelFiable && caja.dataset.ultimaVista) return
  const habia = new Set([...caja.children].map((c) => c.id.replace(/Esq$/, '')).filter(Boolean))
  if (habia.size) {
    const marcar = (n) => { if (n.id && habia.has(n.id.replace(/Esq$/, ''))) n.classList.add(SIN_ENTRADA) }
    const obs = new MutationObserver((ms) => { for (const m of ms) m.addedNodes.forEach(marcar) })
    obs.observe(caja, { childList: true })
    setTimeout(() => obs.disconnect(), 8000)
  }
  delete caja.dataset.ultimaVista
  const version = ++vistazosVersion
  const vacia = !ctx.pTodo()[0].length
  const setsYa = $('mcVistazoSets')?.outerHTML || (vacia ? '' : `<section class="mc-vistazo" id="mcVistazoSetsEsq"><div class="mc-vistazo-cabecera"><h2 class="mc-subtitulo">Expansiones</h2></div>${ctx.esqueletoDeSets(2)}</section>`)
  const albumesYa = $('mcVistazoAlbumes')?.outerHTML || ''
  ponerHtml(caja, vistazoDeCartas() + setsYa + albumesYa, { clasesFijas: [SIN_ENTRADA] })
  void pintarMovidas(version)
  const [sets] = await Promise.all([ctx.cargarSetsDeTodos().catch(() => null), ctx.cargarValoresDeSets({ todos: true })])
  if (ctx.pestania !== 'resumen') return
  if (version !== vistazosVersion) return
  registrarEpisodios(sets || [])
  const masSitio = $('mcMasSitio')
  if (masSitio) {
    const privacidad = $('mcCompartir')
    if (privacidad && masSitio.contains(privacidad)) $('mcPanelResumen')?.append(privacidad)
    masSitio.innerHTML = vistazoDeAcciones()
    const rejilla = masSitio.querySelector('#mcMas .mc-acciones-rejilla')
    if (privacidad && rejilla) rejilla.append(privacidad)
  }
  if (quiereImportar) {
    // Desde la bienvenida (581): «¿ya la tienes en otra app? Impórtala».
    quiereImportar = false
    setTimeout(() => $('mcImportarAbrir')?.click(), 0)
  }
  const albumes = ctx.carpetasLista.length
    ? vistazoHtml('Álbumes', 'carpetas', ctx.carpetas.rejillaHtml(ctx.carpetas.arbolDeCarpetas(ctx.carpetasLista), ctx.carpetasResumen))
      .replace('<section class="mc-vistazo">', '<section class="mc-vistazo" id="mcVistazoAlbumes">')
    : ''
  ponerHtml(caja, vistazoDeCartas() + vistazoDeSets(sets) + albumes, { clasesFijas: [SIN_ENTRADA] })
  ctx.guardarPanel()
}

const TOPE_MOVIDAS = 600
let movidasHtml = ''
export function ordenarAlertas(alertas, precioDe) {
  return (alertas || []).map((a) => {
    const hoy = precioDe(a)
    const umbral = Number(a.umbral)
    const falta = hoy === null ? null : a.tipo === 'baja' ? hoy - umbral : umbral - hoy
    return { ...a, hoy, umbral, falta, cerca: falta !== null && falta <= Math.max(0.5, umbral * 0.1) }
  }).sort((x, y) => (x.falta === null) - (y.falta === null) || (x.falta ?? 0) - (y.falta ?? 0))
}

// ── TU MES (1173, P7) ──
let mesDatos = null
export async function compartirMes() {
  if (!mesDatos) return
  const m = await import('../mes-imagen.js')
  return m.compartirMes(mesDatos)
}

async function pintarMovidas(version) {
  if (!ctx.esMia || !$('mcMovidasSitio')) return
  let sitio = $('mcMovidasSitio')
  try {
    const [ls, , busca] = ctx.pTodo()
    const conPrecio = ls
      .map((l) => ({ l, v: valorDeLinea(l, ctx.precioDe(l)) || 0 }))
      .filter((x) => x.v > 0)
      .sort((a, b) => b.v - a.v)
      .slice(0, TOPE_MOVIDAS)
      .map((x) => x.l)
    if (!conPrecio.length) return
    if (!movidasHtml && !sitio.querySelector('#mcMovidas')) {
      sitio.innerHTML = vistazoHtml('Movimientos', 'movimientos', `<div class="mc-vistazo-cartas">${'<span class="mc-vistazo-ficha"><span class="mc-vistazo-carta skeleton"></span><b><i class="skeleton mc-esq-txt">00,00 €</i></b><em class="mc-ficha-cambio"><i class="skeleton mc-esq-txt">+0 %</i></em><small><i class="skeleton mc-esq-txt">Cargando</i></small></span>'.repeat(DE_VISTAZO)}</div>`)
        .replace('<section class="mc-vistazo">', '<section class="mc-vistazo mc-movidas-esq" aria-hidden="true" inert>')
    }
    const desde = new Date(Date.now() - 8 * 86_400_000).toISOString().slice(0, 10)
    const [filas, movidas] = await Promise.all([
      datos.historicoDeExtremos(conPrecio.map((l) => l.card_id), desde),
      import('./movidas.js'),
    ])
    sitio = $('mcMovidasSitio')
    if (ctx.pestania !== 'resumen' || !sitio || version !== vistazosVersion) return
    const todas = movidas.movidasDe(conPrecio, filas, busca)
    const { suben, bajan } = movidas.extremos(todas, DE_VISTAZO)
    const masMovidas = [...suben, ...bajan]
      .sort((a, b) => Math.abs(b.pct ?? 0) - Math.abs(a.pct ?? 0) || Math.abs(b.cambio) - Math.abs(a.cambio))
      .slice(0, DE_VISTAZO)
    if (!masMovidas.length) { sitio.innerHTML = movidasHtml = ''; return }
    const ficha = (m) => {
      const c = m.carta
      const signo = m.cambio > 0 ? '+' : '−'
      const pct = m.pct === null ? `${signo}${euros(Math.abs(m.cambio))}` : `${signo}${Math.abs(Math.round(m.pct))} %`
      return fichaDeTiraHtml({
        carta: c, nombre: ctx.nombreDe(c), clase: m.cambio > 0 ? 'sube' : 'baja',
        dato: escapeHtml(euros(m.ahora)), cambio: escapeHtml(pct),
        etiqueta: `${ctx.nombreDe(c)}: ${pct} esta semana, de ${euros(m.antes)} a ${euros(m.ahora)}`,
      })
    }
    // En la app, Inicio enseña las que más suben (1632): se le dejan aquí, que ya
    // están calculadas, en vez de pedir tu colección entera otra vez.
    if (document.documentElement.classList.contains('en-app') && ctx.esMia && ctx.sesion) {
      try { localStorage.setItem('pd-app-suben', JSON.stringify({ de: ctx.sesion.user.id, en: Date.now(), cartas: suben.filter((m) => m.pct > 0).slice(0, 6).map((m) => ({ pct: Math.round(m.pct), ficha: fichaDeTiraHtml({ carta: m.carta, nombre: ctx.nombreDe(m.carta), clase: 'sube', dato: '', cambio: '', etiqueta: '' }) })) })) } catch {}
    }
    // Y «Ver todas» abre MOVIMIENTOS (1171), la lista entera por periodo.
    movidasHtml = vistazoHtml('Movimientos', 'movimientos', `<div class="mc-vistazo-cartas mc-movidas-tira">${masMovidas.map(ficha).join('')}</div>`)
      .replace('<section class="mc-vistazo">', '<section class="mc-vistazo" id="mcMovidas">')
    ponerHtml(sitio, movidasHtml, { clasesFijas: [SIN_ENTRADA] })
  } catch {
    // Sin histórico (o sin red), el hueco se va y el Panel sigue.
    const s = $('mcMovidasSitio')
    if (s) s.innerHTML = movidasHtml = ''
  }
  ctx.guardarPanel()
}

let rangoDelValor = '1M'
try {
  const guardado = localStorage.getItem('mc-valor-rango')
  if (guardado) rangoDelValor = guardado
} catch {
  // En una ventana privada `localStorage` LANZA, no devuelve null.
}

function cambioDelMes() {
  if (!ctx.historico) return null
  const { resumenDeValor, diasDelRango } = ctx.historico.grafica
  const todo = resumenDeValor(ctx.historico.filas, { ahora: ctx.valorDeAhora() })
  if (!todo.bastante) return null
  const mes = resumenDeValor(diasDelRango(todo.dias, '1M'))
  if (!mes.bastante) return null
  return { cambio: mes.cambio, pct: mes.pct, desde: mes.primero.dia }
}

function textoDelCambio(c) {
  if (!c) return ''
  const signo = c.cambio > 0 ? '+' : c.cambio < 0 ? '−' : ''
  const pct = typeof c.pct === 'number' && Number.isFinite(c.pct) ? ` (${signo}${Math.abs(c.pct).toFixed(1).replace('.', ',')} %)` : ''
  return `${signo}${euros(Math.abs(c.cambio))}${pct} este mes`
}

export function pintarCambioDelMes() {
  const sitio = $('mcCifraCambio')
  const c = cambioDelMes()
  if (ctx.resumenHero) ctx.resumenHero.cambioMes = c ? textoDelCambio(c) : null
  if (!sitio) return
  sitio.textContent = textoDelCambio(c)
  sitio.classList.toggle('hidden', !c)
  sitio.classList.toggle('sube', !!c && c.cambio > 0)
  sitio.classList.toggle('baja', !!c && c.cambio < 0)
}

export async function pintarValorEnElTiempo() {
  const caja = $('mcValorCaja')
  if (!caja) return
  try {
    if (!ctx.historico) {
      const [grafica, filas] = await Promise.all([
        import('./grafica-valor.js'),
        datos.valorHistorico(ctx.dueno.id),
      ])
      ctx.historico = { grafica, filas }
    }
    const sitio = $('mcCarteraGrafica')
    if (!sitio) return
    const graficaHtml = ctx.historico.grafica.carteraHtml(ctx.historico.filas, { ahora: ctx.valorDeAhora(), rango: rangoDelValor, nombre: ctx.esMia ? 'tu colección' : 'esta colección' })
    if (sitio.__html !== graficaHtml || !sitio.querySelector('.mc-valor-lienzo')) {
      sitio.innerHTML = graficaHtml
      sitio.__html = graficaHtml
    }
    sitio.removeAttribute('aria-busy')
    if (!graficaDibujada) sitio.querySelector('.mc-valor-lienzo')?.setAttribute('data-dibujando', '')
    graficaDibujada = true
    engancharRangosDelValor()
    // Y la lectura al pasar el dedo (653), sobre el lienzo recién pintado.
    ctx.historico.grafica.engancharLectura(sitio.querySelector('.mc-valor-lienzo'), document.documentElement.classList.contains('en-app') ? leerEnLaCifra : null)
    if (ctx.esMia) ctx.ponerLeyendaDeProductos?.()
    pintarCambioDelMes()
  } catch {
    $('mcCarteraGrafica')?.remove()
    if (ctx.esMia) ctx.ponerLeyendaDeProductos?.()
  }
}

// En la app, al pasar el dedo por la línea la cifra grande dice lo que valía ese día (1639).
let cifraDeAhora = null
function leerEnLaCifra(valor, dia) {
  const cifra = document.querySelector('#mcValorCaja .mc-cartera-cifra')
  const frase = document.querySelector('#mcCarteraGrafica .mc-valor-cambio')
  if (!cifra || !frase || document.documentElement.classList.contains('mc-valor-oculto')) return
  if (valor === null) {
    if (cifraDeAhora) { cifra.innerHTML = cifraDeAhora.cifra; frase.innerHTML = cifraDeAhora.frase }
    cifraDeAhora = null
    $('mcValorCaja').classList.remove('app-leyendo')
    return
  }
  cifraDeAhora ||= { cifra: cifra.innerHTML, frase: frase.innerHTML, dia: null }
  if (cifraDeAhora.dia && cifraDeAhora.dia !== dia) navigator.vibrate?.(3)
  cifraDeAhora.dia = dia
  $('mcValorCaja').classList.add('app-leyendo')
  cifra.textContent = ctx.eurosConMiles(valor)
  frase.textContent = ctx.historico.grafica.fechaCorta(dia)
}

function engancharRangosDelValor() {
  const caja = $('mcValorCaja')
  if (!caja || caja.dataset.enganchada) return
  caja.dataset.enganchada = '1'
  caja.addEventListener('click', (e2) => {
    const b2 = e2.target.closest('[data-rango]')
    if (!b2 || b2.disabled) return
    rangoDelValor = b2.dataset.rango
    try { localStorage.setItem('mc-valor-rango', rangoDelValor) } catch {}
    void pintarValorEnElTiempo()
  })
}
