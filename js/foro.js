import { supabase } from './supabase.js'
import { COLUMNAS_RANGO } from './rangos.js'
import { getSession, escapeHtml } from './app.js'
import { icons } from './icons.js'
import { migasHtml } from './migas.js'
import { iconoDeSala } from './foro-salas.js'
import { paginacionHtml } from './paginacion.js'
import { showToast } from './toast.js'
import {
  haceCuanto,
  fechaLarga,
  perfilesPorId,
  avatarHtml,
  enlacePerfil,
  nombreDe,
  etiquetaHtml,
  ETIQUETAS,
  urlForo,
  urlTema,
  foroDeLaRuta,
  rolEnElEquipo,
  faltaElForo,
  PERFIL_POKEDOC,
  firmaPokedoc,
} from './foro-comun.js'
import { casillaHtml, botonMenuHtml, engancharModeracion } from './foro-moderar.js'
import { montarAvisosDelForo } from './foro-avisos.js'
import { marcasDeLectura, estaSinLeer, marcarTodoLeido, sinLeerPorForo } from './foro-lecturas.js'
import { sinMigracion } from './sin-migracion.js'
import { claveDeVista, pintarUltimaVista, guardarVista, tomarPartes, vistaAlDia } from './ultima-vista.js'
import { plegarTexto } from './texto.js'
import { ultimosPorTema, avatarSpan } from './foro-conversaciones.js'
import { respuestas, temasConLoUltimo } from './foro-vivo.js'
import { misBloqueados } from './bloqueos.js'
import { A_CAMBIOS, AVISO_VENTA, hablaDeVenderFuera } from './foro-cierre.js'
import { formularioEncuestaHtml, engancharFormularioEncuesta, leerFormularioEncuesta, crearEncuesta } from './encuesta.js'

const PAGINA = 20

const params = new URLSearchParams(window.location.search)
const slugForo = foroDeLaRuta()
const paginaActual = Math.max(1, Number(params.get('p') || 1))
const VISTAS = ['', 'sin', 'resueltas', 'sigo', 'mios']
const vistaTemas = VISTAS.includes(params.get('v') || '') ? params.get('v') || '' : ''
const consulta = (params.get('q') || '').trim()
const etiquetaFiltro = (params.get('et') || '').trim()

const principal = document.getElementById('foroPrincipal')
const lateral = document.getElementById('foroLateral')
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-gente-mas]')
  if (!b) return
  const resto = b.parentElement?.querySelector('.foro-gente-resto')
  if (resto) resto.hidden = false
  const restan = Number(b.dataset.restan || 0)
  if (restan > 0) b.replaceWith(document.createTextNode(`y ${restan} más`))
  else b.remove()
})
const migas = document.getElementById('foroMigas')
const acciones = document.getElementById('foroAcciones')

let sesion = null
let soyStaff = false
let soyAdmin = false
let marcas = null
let nuevosPorForo = {}
// Los foros cuyo último mensaje lo firma PokeDoc (1198, `pokedoc` de foro_resumen).
let pokedocEn = new Set()
// Lo de arriba, cuando ha llegado (983): el índice pide lo suyo sin esperarlo.
let lecturas = Promise.resolve()

function sinActivar() {
  import('./no-encontrado.js').then((m) => m.pintarSinRespuesta(principal, 'el foro')).catch(() => {})
  lateral.innerHTML = ''
}

function ultimoHtml({ titulo, url, fecha, perfil }) {
  if (!fecha) return `<div class="foro-ultimo foro-ultimo-vacio"><span class="subtext">Sin mensajes todavía</span></div>`
  return `
    <div class="foro-ultimo">
      ${avatarHtml(perfil, 28)}
      <div class="foro-ultimo-texto">
        <a class="foro-ultimo-titulo" href="${url}">${escapeHtml(titulo || 'Ver tema')}</a>
        <span class="subtext" title="${escapeHtml(fechaLarga(fecha))}">${escapeHtml(haceCuanto(fecha))} · ${enlacePerfil(perfil)}</span>
      </div>
    </div>`
}

function botonMarcarTodoHtml(hayAlgoSinLeer) {
  if (!sesion || !hayAlgoSinLeer) return ''
  return `<button type="button" class="foro-btn-leido" id="btnMarcarLeido" aria-label="Marcar todo como leído">${icons.checkCircle(15)} <span class="foro-largo">Marcar todo como leído</span><span class="foro-corto" aria-hidden="true">Leído</span></button>`
}

function chapaNuevosHtml(nuevos) {
  if (!nuevos) return ''
  return `<span class="foro-chapa foro-chapa-nuevos">${nuevos} nuevo${nuevos === 1 ? '' : 's'}</span>`
}

function engancharMarcarTodo() {
  document.getElementById('btnMarcarLeido')?.addEventListener('click', async (e) => {
    const boton = e.currentTarget
    boton.remove()
    for (const el of document.querySelectorAll('.foro-punto-nuevo, .foro-chapa-nuevos')) el.remove()
    for (const f of document.querySelectorAll('.foro-fila-nueva')) f.classList.replace('foro-fila-nueva', 'foro-fila-leida')
    for (const t of document.querySelectorAll('.foro-tema-nuevo')) t.classList.replace('foro-tema-nuevo', 'foro-tema-leido')
    for (const a of document.querySelectorAll('.foro-subforo-nuevo')) a.classList.remove('foro-subforo-nuevo')
    const ok = await marcarTodoLeido(sesion.user.id)
    if (ok) return
    showToast('No se ha podido marcar como leído.')
    setTimeout(() => window.location.reload(), 900)
  })
}

const ULTIMOS = 5

async function marcasDeTemas(ids) {
  const vacio = { porTema: {}, todoHasta: null, hayDatos: false, mio: sesion?.user?.id || null }
  if (!sesion || !ids.length) return vacio
  try {
    const [lecturas, perfil] = await Promise.all([
      supabase.from('forum_thread_reads').select('thread_id, last_read_at').eq('user_id', sesion.user.id).in('thread_id', ids),
      supabase.from('user_profiles').select('forum_read_all_at').eq('id', sesion.user.id).maybeSingle(),
    ])
    if (lecturas.error) return vacio
    return { porTema: Object.fromEntries((lecturas.data || []).map((f) => [f.thread_id, f.last_read_at])), todoHasta: perfil.data?.forum_read_all_at || null, hayDatos: true, mio: sesion.user.id }
  } catch {
    return vacio
  }
}

// «Lo último» (1096), con lo que se ha dicho desde la 1736: en el móvil va lo primero, porque el
// índice solo enseñaba categorías y para saber de qué se hablaba había que entrar en cada una.
async function loUltimo(idsForosVisibles = null, foros = []) {
  let temas
  try {
    temas = await temasConLoUltimo(supabase, { foros: idsForosVisibles, limite: ULTIMOS, bloqueados: sesion ? await misBloqueados(sesion.user.id).catch(() => null) : null })
  } catch (e) {
    console.warn('loUltimo', e?.message || e)
    return { ultimo: '' }
  }
  if (!temas.length) return { ultimo: '' }
  const [perfiles, leido] = await Promise.all([perfilesPorId(temas.flatMap((t) => [t.dicho.autor, t.author_id])), marcasDeTemas(temas.map((t) => t.id))])
  const nombreForo = Object.fromEntries(foros.map((f) => [f.id, f.name]))
  const fila = (t) => {
    const nuevo = estaSinLeer(t, leido)
    const quien = firmaPokedoc(t, t.dicho.autor) ? PERFIL_POKEDOC : perfiles[t.dicho.autor] || perfiles[t.author_id]
    return `<li><a class="foro-lou-fila${nuevo ? ' foro-lou-nuevo' : ''}" href="${urlTema(t.id)}${nuevo ? '?nuevo=1' : ''}">
        ${avatarSpan(quien, 36)}
        <span class="foro-lou-texto">
          <b class="foro-lou-titulo">${nuevo ? '<span class="foro-conv-punto" aria-hidden="true"></span><span class="sr-only">Sin leer: </span>' : ''}${escapeHtml(t.title)}</b>
          <span class="foro-lou-dice"><strong>${escapeHtml(nombreDe(quien))}:</strong> ${escapeHtml(t.dicho.dice || 'ha escrito aquí')}</span>
          <small>${nombreForo[t.board_id] ? `<span class="foro-lou-foro">${escapeHtml(nombreForo[t.board_id])}</span> · ` : ''}${respuestas(t) ? `${respuestas(t)} resp. · ` : ''}${escapeHtml(haceCuanto(t.last_post_at).replace(/^hace /, ''))}</small>
        </span>
        ${t.dicho.foto ? `<img class="foro-lou-foto" src="${escapeHtml(t.dicho.foto)}" alt="" loading="lazy" decoding="async" onerror="this.remove()">` : ''}
      </a></li>`
  }
  return { ultimo: `<section class="foro-panel foro-lou" aria-labelledby="foroLouTitulo">
        <h3 id="foroLouTitulo"><span class="tramo-ico" aria-hidden="true">${icons.clock(16)}</span>Lo último</h3>
        <ol class="foro-lou-lista">${temas.map(fila).join('')}</ol>
      </section>` }
}

async function resumenDelForo() {
  const { data, error } = await supabase.rpc('foro_resumen')
  if (error) {
    if (!sinMigracion(error)) console.warn('foro_resumen', error.message || error)
    return null
  }
  return data || null
}

async function pintarIndice() {
  const lateralLista = panelDeNumerosHtml().catch(() => '')
  let secciones, foros, perfiles, calientes
  const resumen = await resumenDelForo()
  if (resumen) {
    secciones = resumen.secciones || []
    foros = (resumen.foros || []).filter((f) => !f.is_hidden)
    perfiles = resumen.perfiles || {}
    pokedocEn = new Set(resumen.pokedoc || [])
    if (sesion) {
      nuevosPorForo = resumen.nuevos || {}
      // Las marcas tema a tema no hacen falta aquí: las cuentas ya vienen.
      marcas = { porTema: {}, todoHasta: null, hayDatos: Boolean(resumen.marcas), mio: sesion.user.id }
      soyStaff = Boolean(resumen.rol?.staff)
      soyAdmin = Boolean(resumen.rol?.admin)
    }
    calientes = await loUltimo(foros.map((f) => f.id), foros)
  } else {
    if (sesion) lecturas = cargarLecturas()
    const [seccionesRes, forosRes] = await Promise.all([
      supabase.from('forum_sections').select('*').order('position'),
      supabase.from('forum_boards_resumen').select('*').order('position'),
    ])

    if (faltaElForo(seccionesRes.error) || faltaElForo(forosRes.error)) return sinActivar()

    secciones = seccionesRes.data || []
    foros = (forosRes.data || []).filter((f) => !f.is_hidden)
    ;[perfiles, calientes] = await Promise.all([perfilesPorId(foros.map((f) => f.last_post_author_id)), loUltimo(foros.map((f) => f.id), foros), lecturas])
  }

  const hijosDe = (id) => foros.filter((f) => f.parent_id === id).sort((a, b) => a.position - b.position)

  const nuevosDe = (f) =>
    (nuevosPorForo[f.id] || 0) + hijosDe(f.id).reduce((t, s) => t + (nuevosPorForo[s.id] || 0), 0)

  const tonoDe = new Map(foros.filter((f) => !f.parent_id).map((f, i) => [f.id, i % 5]))

  const filaForo = (f) => {
    const subforos = hijosDe(f.id)
    const nuevos = nuevosDe(f)
    const temas = f.thread_count || 0
    return `
    <div class="foro-fila ${nuevos ? 'foro-fila-nueva' : marcas?.hayDatos ? 'foro-fila-leida' : ''}" data-tono="${tonoDe.get(f.id) ?? 0}" data-foro="${escapeHtml(String(f.id))}">
      <div class="foro-fila-icono" aria-hidden="true">${
        nuevos ? `<span class="foro-punto-nuevo" title="Con mensajes nuevos"></span>` : ''
      }${icons[iconoDeSala(f)](18)}</div>
      <div class="foro-fila-cuerpo">
        <h3>
          <a href="${urlForo(f.slug)}">${escapeHtml(f.name)}</a>
          ${chapaNuevosHtml(nuevos)}
        </h3>
        ${f.description ? `<p class="subtext">${escapeHtml(f.description)}</p>` : ''}
        <p class="foro-fila-resumen">${temas ? `${temas} ${temas === 1 ? 'tema' : 'temas'}${f.last_post_at ? ` · ${escapeHtml(haceCuanto(f.last_post_at))}` : ''}` : 'Sé el primero'}</p>
        ${
          subforos.length
            ? `<p class="foro-subforos">${subforos
                .map(
                  (s) =>
                    `<a class="${nuevosPorForo[s.id] ? 'foro-subforo-nuevo' : ''}" href="${urlForo(s.slug)}" data-foro="${escapeHtml(String(s.id))}">${
                      nuevosPorForo[s.id] ? `<span class="foro-punto-nuevo"></span>` : ''
                    }${icons.messageSquare(12)} ${escapeHtml(s.name)}</a>`
                )
                .join('')}</p>`
            : ''
        }
      </div>
      <div class="foro-fila-numeros foro-fila-numeros-indice">
        <span><strong>${miles(f.thread_count || 0)}</strong><small>temas · ${miles(f.post_count || 0)}</small></span>
      </div>
      ${ultimoHtml({
        titulo: f.last_thread_title,
        url: f.last_thread_id ? urlTema(f.last_thread_id) : '#',
        fecha: f.last_post_at,
        perfil: perfiles[f.last_post_author_id] || (pokedocEn.has(f.id) ? PERFIL_POKEDOC : undefined),
      })}
    </div>`
  }

  const bloques = secciones
    .map((s) => {
      const suyos = foros.filter((f) => f.section_id === s.id && !f.parent_id).sort((a, b) => a.position - b.position)
      if (suyos.length === 0) return ''
      return `
      <section class="foro-seccion" data-seccion="${escapeHtml(String(s.id))}">
        <h2 class="foro-seccion-titulo">${escapeHtml(s.name)}</h2>
        ${suyos.map(filaForo).join('')}
      </section>`
    })
    .join('')

  ponerBandaDelForo(foros)

  principal.innerHTML = bloques
    || `<p class="empty-state">Todavía no hay ningún foro abierto. Se crean desde el panel de administración.</p>`
  // Lo que te espera (tus avisos del foro), en la tarjeta de su foro (1183).
  if (sesion) montarAvisosDelForo({ supabase, raiz: principal, foros })

  // El índice es una página de lista: sin migas (1163, T4); la lateral ya dice dónde estás.
  migas.innerHTML = ''
  document.body.classList.add('foro-en-indice')
  acciones.innerHTML = `${botonMarcarTodoHtml(foros.some((f) => nuevosPorForo[f.id]))}<button type="button" class="foro-lupa" id="foroLupa" aria-expanded="false" aria-controls="foroBuscador" aria-label="Buscar en el foro">${icons.search(18)}</button>`
  engancharMarcarTodo()
  document.getElementById('foroLupa')?.addEventListener('click', (e) => {
    const abierto = document.querySelector('.foro-cabecera')?.classList.toggle('foro-busca-abierta')
    e.currentTarget.setAttribute('aria-expanded', abierto ? 'true' : 'false')
    if (abierto) document.getElementById('foroBuscadorTexto')?.focus()
  })
  montarEscribir(foros)
  // En la app, por lo reciente (1633).
  if (document.documentElement.classList.contains('en-app')) import('./app-foro.js').then((m) => m.montarForoDeLaApp({ foros, sesion, marcasDe: marcasDeTemas })).catch(() => document.documentElement.classList.add('app-foro-salas'))
  // «Lo último» y los números, de una vez: el lateral no salta (981).
  // En el móvil va arriba (1736) y los números no se ven: sin esperarlos, sale con el índice.
  lateral.innerHTML = calientes.ultimo
  lateral.insertAdjacentHTML('beforeend', await lateralLista)
  const hoy = document.getElementById('foroNHoy')
  if (hoy && porAquiHoy !== null) hoy.textContent = miles(porAquiHoy)
  // Lo de ahora, guardado para la próxima vez (894).
  vistaAlDia()
  guardarVista(claveDeVista('foro', sesion?.user?.id), tomarPartes(['foroPrincipal', 'foroLateral']))
}

function montarEscribir(foros) {
  if (document.getElementById('foroEscribir')) return
  const sitio = document.getElementById('foroAcciones') || document.body
  const boton = document.createElement(sesion ? 'button' : 'a')
  boton.className = 'btn-primary foro-escribir'
  boton.id = 'foroEscribir'
  boton.setAttribute('aria-label', 'Abrir un tema')
  boton.innerHTML = `${icons.edit(16)}<span>Escribir<span class="cab-largo"> un tema</span></span>`
  if (!sesion) {
    boton.href = `/auth.html?volver=${encodeURIComponent('/foro.html')}`
    sitio.appendChild(boton)
    return
  }
  boton.type = 'button'
  const hoja = document.createElement('dialog')
  hoja.className = 'foro-elegir'
  hoja.setAttribute('aria-labelledby', 'foroElegirTitulo')
  hoja.innerHTML = `<div class="foro-elegir-cabeza"><h2 id="foroElegirTitulo">¿En qué foro?</h2><button type="button" class="foro-elegir-cerrar" aria-label="Cerrar">${icons.xCircle(20)}</button></div>
    <nav class="foro-elegir-lista">${foros.filter((f) => !f.is_locked && (!f.post_policy || f.post_policy === 'todos' || soyStaff)).map((f) => `<a href="${urlForo(f.slug)}?nuevo=1">${icons.messageSquare(18)}<span>${escapeHtml(f.name)}</span></a>`).join('')}</nav>`
  sitio.appendChild(boton)
  document.body.appendChild(hoja)
  boton.addEventListener('click', () => hoja.showModal())
  hoja.addEventListener('click', (e) => { if (e.target === hoja || e.target.closest('.foro-elegir-cerrar')) hoja.close() })
}

async function pintarLateral() {
  const numeros = await panelDeNumerosHtml()
  lateral.innerHTML = numeros
}

function filaNumero(etiqueta, valor) {
  return `<div class="foro-numero"><span>${escapeHtml(etiqueta)}</span><strong>${escapeHtml(String(valor))}</strong></div>`
}

async function contar(tabla) {
  try {
    const { count, error } = await supabase.from(tabla).select('id', { count: 'exact', head: true })
    return error ? null : count || 0
  } catch {
    return null
  }
}

export const TOPE_NOMBRES = 200
export const NOMBRES_A_LA_VISTA = 40

export function porAquiHoyHtml({ lista = [], total = 0 } = {}) {
  const coma = '<span aria-hidden="true">, </span>'
  const vista = lista.slice(0, NOMBRES_A_LA_VISTA).map((p) => enlacePerfil(p)).join(coma)
  const resto = lista.slice(NOMBRES_A_LA_VISTA).map((p) => coma + enlacePerfil(p)).join('')
  const mas = total - Math.min(lista.length, NOMBRES_A_LA_VISTA)
  const plegado = mas > 0
    ? `${coma}<button type="button" class="foro-gente-mas" data-gente-mas data-restan="${Math.max(0, total - lista.length)}">y ${mas} más</button>${resto ? `<span class="foro-gente-resto" hidden>${resto}</span>` : ''}`
    : ''
  return `<h3>Por aquí hoy <span class="foro-panel-cuenta">${total}</span></h3>
         <p class="foro-gente">${vista}${plegado}</p>`
}

let porAquiHoy = null

// «1.418», con el punto también en las de cuatro cifras (toLocaleString no lo pone).
const miles = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')

function ponerBandaDelForo(foros) {
  const cab = document.querySelector('.foro-cabecera')
  if (!cab) return
  cab.classList.add('banda-s', 'foro-banda')
  cab.style.removeProperty('padding-top')
  const texto = cab.firstElementChild
  const temas = foros.reduce((t, f) => t + (f.thread_count || 0), 0)
  const mensajes = foros.reduce((t, f) => t + (f.post_count || 0), 0)
  document.getElementById('foroTitulo').textContent = 'El foro'
  if (!texto.querySelector('.banda-s-ceja')) texto.insertAdjacentHTML('afterbegin', '<span class="banda-s-ceja">Comunidad · Foro</span>')
  texto.classList.add('banda-s-texto')
  texto.querySelector('.banda-s-cifras')?.remove()
  texto.insertAdjacentHTML(
    'beforeend',
    `<div class="banda-s-cifras foro-banda-cifras">
      <span class="banda-s-cifra"><b>${miles(temas)}</b><small>temas</small></span>
      <span class="banda-s-cifra"><b>${miles(mensajes)}</b><small>mensajes</small></span>
      <span class="banda-s-cifra"><b id="foroNHoy">${porAquiHoy === null ? '—' : miles(porAquiHoy)}</b><small>por aquí hoy</small></span>
    </div>`
  )
}

async function panelDeNumerosHtml() {
  const hoy = new Date().toISOString().slice(0, 10)

  const hoyMD = `${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}`
  const [temas, mensajes, miembros, nuevo, porAqui, cumplen] = await Promise.all([
    contar('forum_threads'),
    contar('forum_posts'),
    contar('user_profiles'),
    supabase
      .from('user_profiles')
      .select(`id, username, display_name, ${COLUMNAS_RANGO}`)
      .order('created_at', { ascending: false })
      .limit(1)
      .then(({ data, error }) => (error ? null : data?.[0] || null))
      .catch(() => null),
    supabase
      .from('user_profiles')
      .select(`id, username, display_name, hide_activity, ${COLUMNAS_RANGO}`, { count: 'exact' })
      .eq('last_active_date', hoy)
      .or('hide_activity.is.null,hide_activity.eq.false')
      .limit(TOPE_NOMBRES)
      .then(({ data, error, count }) => (error ? { lista: [], total: 0 } : { lista: data || [], total: count ?? (data || []).length }))
      .catch(() => ({ lista: [], total: 0 })),
    supabase
      .from('user_profiles')
      .select(`id, username, display_name, ${COLUMNAS_RANGO}`)
      .eq('birthday_md', hoyMD)
      .limit(10)
      .then(({ data, error }) => (error ? [] : data || []))
      .catch(() => []),
  ])

  const lineas = [
    temas === null ? '' : filaNumero('Temas', temas),
    mensajes === null ? '' : filaNumero('Mensajes', mensajes),
    miembros === null ? '' : filaNumero('Miembros', miembros),
    nuevo
      ? `<div class="foro-numero"><span>El último</span><strong>${enlacePerfil(nuevo)}</strong></div>`
      : '',
    cumplen.length
      ? `<div class="foro-numero foro-cumple"><span>${icons.cake(14)} Hoy cumple años</span><strong>${cumplen
          .map((p) => enlacePerfil(p))
          .join('<span aria-hidden="true">, </span>')}</strong></div>`
      : '',
  ]
    .filter(Boolean)
    .join('')

  porAquiHoy = porAqui.total
  const gente = porAqui.total ? `<div class="foro-panel">${porAquiHoyHtml(porAqui)}</div>` : ''

  const numeros = lineas ? `<div class="foro-panel"><h3>El foro en números</h3>${lineas}</div>` : ''
  return (await panelEnLineaHtml()) + gente + numeros
}

async function panelEnLineaHtml() {
  try {
    const { quienEstaEnLinea, VENTANA_MINUTOS } = await import('./en-linea.js')
    const enLinea = await quienEstaEnLinea()
    if (!enLinea || enLinea.total === 0) return ''

    const perfiles = await perfilesPorId(enLinea.miembros)
    const nombrados = enLinea.miembros.map((id) => perfiles[id]).filter((p) => p && !p.hide_activity)

    return `<div class="foro-panel" id="foroEnLinea">
      <h3>En línea ahora <span class="foro-panel-cuenta">${enLinea.total}</span></h3>
      ${nombrados.length ? `<p class="foro-gente">${nombrados.map((p) => enlacePerfil(p)).join('<span aria-hidden="true">, </span>')}</p>` : ''}
      <p class="subtext">Total: ${enLinea.total} (miembros: ${enLinea.miembros.length}, invitados: ${enLinea.invitados}) · últimos ${VENTANA_MINUTOS} min</p>
    </div>`
  } catch {
    return ''
  }
}

async function pintarForo() {
  const { data: foro, error } = await supabase.from('forum_boards_resumen').select('*').eq('slug', slugForo).maybeSingle()
  if (faltaElForo(error)) return sinActivar()
  if (!foro) {
    principal.innerHTML = `<p class="empty-state">Este foro no existe o ya no está.</p>`
    migas.innerHTML = migasHtml([{ texto: 'Inicio', url: '/' }, { texto: 'Foro', url: '/foro.html' }, { texto: 'No encontrado' }])
    return
  }

  // El nombre de la sala con su dibujo (1514), el mismo que en el índice.
  document.getElementById('foroTitulo').innerHTML = `<span class="tramo-ico" aria-hidden="true">${icons[iconoDeSala(foro)](16)}</span>${escapeHtml(foro.name)}`
  document.getElementById('foroSubtitulo').textContent = foro.description || ''
  document.title = `${foro.name} — Foro de PokeDoc`

  const [{ data: seccion }, { data: padre }] = await Promise.all([
    supabase.from('forum_sections').select('name').eq('id', foro.section_id).maybeSingle(),
    foro.parent_id
      ? supabase.from('forum_boards').select('name, slug').eq('id', foro.parent_id).maybeSingle()
      : Promise.resolve({ data: null }),
  ])

  migas.innerHTML = migasHtml(
    [
      { texto: 'Inicio', url: '/' },
      { texto: 'Foro', url: '/foro.html' },
      seccion ? { texto: seccion.name, url: '/foro.html', icono: 'layers' } : null,
      padre ? { texto: padre.name, url: urlForo(padre.slug), icono: iconoDeSala(padre) } : null,
      { texto: foro.name, icono: iconoDeSala(foro) },
    ].filter(Boolean)
  )

  const puedeEscribir = foro.post_policy === 'todos' || soyStaff
  const abrirTema = puedeEscribir
    ? `<button type="button" class="btn-primary" id="btnNuevoTema">${icons.edit(15)} Abrir un tema</button>`
    : `<span class="subtext">${icons.lock ? icons.lock(14) : ''} Solo el equipo abre temas aquí</span>`

  const hayNuevos = await pintarListaDeTemas(foro)
  acciones.innerHTML = botonMarcarTodoHtml(hayNuevos) + abrirTema
  await pintarLateral()

  document.getElementById('btnNuevoTema')?.addEventListener('click', () => abrirFormularioTema(foro))
  if (puedeEscribir && !sesion) {
    const b = document.getElementById('btnNuevoTema')
    if (b) b.addEventListener('click', (e) => { e.preventDefault(); location.href = `/auth.html?volver=${encodeURIComponent(location.pathname)}` })
  }
  // Desde el botón de escribir del índice (748): el formulario, ya abierto.
  if (new URLSearchParams(location.search).get('nuevo')) document.getElementById('btnNuevoTema')?.click()
  engancharMarcarTodo()
}

async function pintarListaDeTemas(foro) {
  const desde = (paginaActual - 1) * PAGINA
  const hasta = desde + PAGINA - 1

  let qCuenta = supabase.from('forum_threads').select('*', { count: 'exact', head: true }).eq('board_id', foro.id)
  let qTemas = supabase
    .from('forum_threads')
    .select('*')
    .eq('board_id', foro.id)
    .order('is_pinned', { ascending: false })
    .order('last_post_at', { ascending: false })
    .range(desde, hasta)
  if (etiquetaFiltro) {
    qCuenta = qCuenta.eq('prefix', etiquetaFiltro)
    qTemas = qTemas.eq('prefix', etiquetaFiltro)
  }
  const vista = sesion || !['sigo', 'mios'].includes(vistaTemas) ? vistaTemas : ''
  if (vista === 'sin') {
    qCuenta = qCuenta.eq('post_count', 1)
    qTemas = qTemas.eq('post_count', 1)
  } else if (vista === 'resueltas') {
    qCuenta = qCuenta.not('solved_post_id', 'is', null)
    qTemas = qTemas.not('solved_post_id', 'is', null)
  } else if (vista === 'mios') {
    qCuenta = qCuenta.eq('author_id', sesion.user.id)
    qTemas = qTemas.eq('author_id', sesion.user.id)
  } else if (vista === 'sigo') {
    // Los que sigues, de todos los foros: la RLS solo deja ver los tuyos.
    const { data: sigo } = await supabase.from('forum_subscriptions').select('thread_id').eq('user_id', sesion.user.id).limit(1000)
    const ids = (sigo || []).map((x) => x.thread_id)
    const filtro = ids.length ? ids : ['00000000-0000-0000-0000-000000000000']
    qCuenta = qCuenta.in('id', filtro)
    qTemas = qTemas.in('id', filtro)
  }
  const [{ data: subforos }, { count }, { data: temas }] = await Promise.all([
    supabase.from('forum_boards_resumen').select('*').eq('parent_id', foro.id).order('position'),
    qCuenta,
    qTemas,
  ])

  const lista = temas || []
  const perfiles = await perfilesPorId([
    ...lista.map((t) => t.author_id),
    ...lista.map((t) => t.last_post_author_id),
  ])
  const totalPaginas = Math.max(1, Math.ceil((count || 0) / PAGINA))

  const ultimos = lista.length
    ? await supabase
        .from('forum_posts')
        .select('thread_id, author_id, created_at')
        .in('thread_id', lista.map((t) => t.id))
        .order('created_at', { ascending: false })
        .limit(lista.length * 6)
        .then((r) => ultimosPorTema(r.data || []), () => new Map())
    : new Map()
  const faltan = [...ultimos.values()].map((p) => p.author_id).filter((id) => id && !perfiles[id])
  if (faltan.length) Object.assign(perfiles, await perfilesPorId(faltan))

  const filaTema = (t) => {
    const sinLeer = estaSinLeer(t, marcas)
    const leido = !sinLeer && marcas?.hayDatos
    const destino = sinLeer ? `${urlTema(t.id)}?nuevo=1` : urlTema(t.id)
    const ultimo = ultimos.get(t.id)
    const quien = perfiles[ultimo?.author_id || t.last_post_author_id] || perfiles[t.author_id] || (firmaPokedoc(t, ultimo?.author_id || t.last_post_author_id) ? PERFIL_POKEDOC : undefined)
    const respuestas = Math.max(0, (t.post_count || 1) - 1)
    return `
    <div class="foro-tema-fila foro-tema-conv ${t.is_pinned ? 'foro-tema-fijado' : ''} ${sinLeer ? 'foro-tema-nuevo' : ''} ${leido ? 'foro-tema-leido' : ''}" data-tema="${escapeHtml(String(t.id))}">
      ${soyStaff ? casillaHtml(t) : ''}
      ${avatarSpan(quien, 44)}
      <div class="foro-conv-cuerpo">
        <span class="foro-conv-arriba">
          ${t.is_pinned ? `<span class="foro-chapa">Fijado</span>` : ''}
          ${t.is_locked ? '<span class="foro-chapa foro-chapa-cerrado">Cerrado</span>' : ''}
          ${t.solved_post_id ? `<span class="foro-chapa foro-chapa-resuelto">${icons.checkCircle(12)} Resuelto</span>` : ''}
          ${
            // La etiqueta filtra la lista a los temas que la llevan.
            t.prefix
              ? `<a class="foro-etiqueta-enlace" href="${urlForo(foro.slug)}?et=${encodeURIComponent(t.prefix)}" title="Ver solo los temas con la etiqueta ${escapeHtml(t.prefix)}">${etiquetaHtml(t.prefix)}</a>`
              : ''
          }
          <time datetime="${escapeHtml(t.last_post_at || '')}" title="${escapeHtml(fechaLarga(t.last_post_at))}">${escapeHtml(haceCuanto(t.last_post_at))}</time>
        </span>
        <h3 class="foro-conv-titulo"><a href="${destino}">${escapeHtml(t.title)}</a></h3>
      </div>
      <span class="foro-conv-lado">
        ${sinLeer ? `<a class="foro-punto-nuevo foro-conv-punto" href="${destino}" aria-label="Ir al primer mensaje sin leer" tabindex="-1"></a>` : ''}
        <span class="foro-conv-resp" aria-label="${respuestas} ${respuestas === 1 ? 'respuesta' : 'respuestas'}">${icons.messageSquare(14)}${respuestas}</span>
      </span>
      ${soyStaff ? botonMenuHtml(t) : ''}
    </div>`
  }

  const subforosHtml = (subforos || []).length
    ? `<section class="foro-seccion">
         <h2 class="foro-seccion-titulo">Subforos</h2>
         ${(subforos || [])
           .map(
             (s) => `
         <div class="foro-fila ${nuevosPorForo[s.id] ? 'foro-fila-nueva' : marcas?.hayDatos ? 'foro-fila-leida' : ''}" data-foro="${escapeHtml(String(s.id))}">
           <div class="foro-fila-icono" aria-hidden="true">${
             nuevosPorForo[s.id] ? `<span class="foro-punto-nuevo" title="Con mensajes nuevos"></span>` : ''
           }${icons[iconoDeSala(s)](18)}</div>
           <div class="foro-fila-cuerpo">
             <h3><a href="${urlForo(s.slug)}">${escapeHtml(s.name)}</a> ${chapaNuevosHtml(nuevosPorForo[s.id])}</h3>
             ${s.description ? `<p class="subtext">${escapeHtml(s.description)}</p>` : ''}
           </div>
           <div class="foro-fila-numeros">
             <span><small>Temas</small><strong>${s.thread_count || 0}</strong></span>
             <span><small>Mensajes</small><strong>${s.post_count || 0}</strong></span>
           </div>
         </div>`
           )
           .join('')}
       </section>`
    : ''

  // La banda del filtro activo, con su salida bien a mano.
  const filtroHtml = etiquetaFiltro
    ? `<p class="foro-filtro-banda">Solo temas con la etiqueta ${etiquetaHtml(etiquetaFiltro)} —
         <a href="${urlForo(foro.slug)}">quitar el filtro</a></p>`
    : ''

  const enlaceVista = (v) => {
    const u = new URLSearchParams()
    if (etiquetaFiltro) u.set('et', etiquetaFiltro)
    if (v) u.set('v', v)
    const q = u.toString()
    return `${urlForo(foro.slug)}${q ? `?${q}` : ''}`
  }
  const vistas = [['', 'Recientes'], ['sin', 'Sin respuesta'], ['resueltas', 'Resueltas'], ...(sesion ? [['sigo', 'Siguiendo'], ['mios', 'Míos']] : [])]
  const vistasHtml = `<nav class="foro-vistas" aria-label="Qué temas ver">${vistas
    .map(([v, t]) => `<a class="chip-filtro${v === vista ? ' activa' : ''}" href="${enlaceVista(v)}"${v === vista ? ' aria-current="true"' : ''}>${t}</a>`)
    .join('')}</nav>`
  const vacioDeVista = {
    sin: 'Todos los temas de aquí tienen respuesta. ¡Bien!',
    resueltas: 'Aún no hay ninguna duda resuelta aquí. Quien pregunta marca la respuesta que le sirvió desde el «⋯» del mensaje.',
    sigo: 'No sigues ningún tema de este foro. Dale a «Seguir» dentro de uno y saldrá aquí.',
    mios: 'Todavía no has abierto ningún tema en este foro.',
  }

  principal.innerHTML = `
    ${subforosHtml}
    <div id="formularioTema"></div>
    ${vistasHtml}
    ${filtroHtml}
    ${paginacionHtml(paginaActual, totalPaginas, { arriba: true })}
    <section class="foro-seccion${soyStaff ? ' foro-lista-moderable' : ''}" id="foroTemas">
      ${
        lista.length === 0
          ? vacioDeVista[vista]
            ? `<p class="empty-state">${vacioDeVista[vista]}</p>`
            : etiquetaFiltro
            ? `<p class="empty-state">No hay ningún tema con esta etiqueta.</p>`
            : `<p class="empty-state">Aquí no hay ningún tema todavía. Si tienes una duda o algo que enseñar, ábrelo tú — alguien lo leerá.</p>`
          : lista.map(filaTema).join('')
      }
    </section>
    ${paginacionHtml(paginaActual, totalPaginas)}`

  document.querySelectorAll('[data-pagina]').forEach((b) =>
    b.addEventListener('click', () => {
      const url = new URL(window.location.href)
      url.searchParams.set('p', b.dataset.pagina)
      window.location.href = url.toString()
    })
  )

  if (soyStaff) engancharModeracion({ foro, temas: lista, soyAdmin })

  // Tus avisos del foro, en la fila de su tema y de su subforo (1183).
  if (sesion) montarAvisosDelForo({ supabase, raiz: principal, foros: subforos || [] })

  return lista.some((t) => estaSinLeer(t, marcas))
}

async function abrirFormularioTema(foro) {
  if (!sesion) {
    showToast('Entra con tu cuenta para abrir un tema.')
    return
  }
  const hueco = document.getElementById('formularioTema')
  if (hueco.dataset.abierto === '1') {
    hueco.innerHTML = ''
    hueco.dataset.abierto = ''
    return
  }
  hueco.dataset.abierto = '1'

  const [{ richTextToolbarHtml, initRichTextEditor }, { sanitizeRichText }] = await Promise.all([
    import('./richtext-editor.js'),
    import('./richtext-format.js'),
  ])
  const { uploadGuideImage } = await import('./app.js')

  hueco.innerHTML = `
    <form class="simple-card foro-form" id="temaForm">
      <h3>Abrir un tema en ${escapeHtml(foro.name)}</h3>
      <div class="foro-form-fila">
        <select id="temaEtiqueta" aria-label="Etiqueta">
          <option value="">Elige etiqueta…</option>
          ${ETIQUETAS.map((e) => `<option value="${escapeHtml(e)}">${escapeHtml(e)}</option>`).join('')}
        </select>
        <!-- Sin el atributo required a propósito: la validación la hace
             el submit con un aviso del sitio. El globo del navegador se
             sale del estilo de todo lo demás. -->
        <input type="text" id="temaTitulo" maxlength="140" placeholder="El título, claro y concreto" />
      </div>
      <div class="rte-wrap rte-compacta">
        <div class="rte-toolbar" id="temaBarra"></div>
        <div class="rte-surface" id="temaCuerpo"></div>
      </div>
      <div id="temaVenta" role="status"></div>
      ${formularioEncuestaHtml()}
      <div class="foro-form-acciones">
        <button type="submit" class="btn-primary" id="btnPublicarTema">Publicar</button>
        <button type="button" class="btn-secondary" id="btnCancelarTema">Cancelar</button>
      </div>
    </form>`

  engancharFormularioEncuesta(document)

  const claveBorrador = `pokedoc-borrador-tema-nuevo-${foro.id}`
  const borradorTema = {
    leer() {
      try {
        return JSON.parse(localStorage.getItem(claveBorrador)) || null
      } catch {
        return null
      }
    },
    guardar(titulo, html) {
      try {
        if (!titulo && !html.replace(/<[^>]*>/g, '').trim()) return this.borrar()
        localStorage.setItem(claveBorrador, JSON.stringify({ titulo, html }))
      } catch {}
    },
    borrar() {
      try {
        localStorage.removeItem(claveBorrador)
      } catch {}
    },
  }
  const guardado = borradorTema.leer()

  const campoTitulo = document.getElementById('temaTitulo')
  if (guardado?.titulo) campoTitulo.value = guardado.titulo
  // Una venta de fuera acaba cerrada (1734): se dice antes de publicar, con dónde sí se puede.
  const mirarVenta = () => {
    const caja = document.getElementById('temaVenta')
    const si = hablaDeVenderFuera(`${campoTitulo.value} ${cuerpoHtml}`)
    if (!caja || si === caja.childElementCount > 0) return
    caja.innerHTML = si ? `<div class="foro-venta">${icons.arrowLeftRight(24)}<span><strong>${AVISO_VENTA.titulo}</strong><span>${AVISO_VENTA.texto}</span></span><a class="btn-primary" href="${A_CAMBIOS}">${AVISO_VENTA.boton}</a></div>` : ''
  }
  campoTitulo.addEventListener('input', mirarVenta)
  campoTitulo.addEventListener('input', () => borradorTema.guardar(campoTitulo.value.trim(), cuerpoHtml))

  const barra = document.getElementById('temaBarra')
  barra.innerHTML = richTextToolbarHtml()
  const superficieTema = document.getElementById('temaCuerpo')
  let cuerpoHtml = guardado?.html || ''
  mirarVenta()
  initRichTextEditor({
    toolbarEl: barra,
    surfaceEl: superficieTema,
    initialHtml: guardado?.html || '',
    placeholder: 'Cuenta de qué va…',
    onChange: (html) => {
      cuerpoHtml = html
      mirarVenta()
      borradorTema.guardar(campoTitulo.value.trim(), html)
    },
    uploadImage: (file) => uploadGuideImage(sesion.user.id, file),
  })
  import('./mencion-autocompletar.js')
    .then((m) => m.engancharAutocompletarMenciones(superficieTema))
    .catch(() => {})

  document.getElementById('btnCancelarTema').addEventListener('click', () => {
    hueco.innerHTML = ''
    hueco.dataset.abierto = ''
  })

  let enviando = false
  document.getElementById('temaForm').addEventListener('submit', async (e) => {
    e.preventDefault()
    if (enviando) return

    const titulo = document.getElementById('temaTitulo').value.trim()
    const cuerpo = sanitizeRichText(cuerpoHtml || document.getElementById('temaCuerpo').innerHTML)
    if (!titulo) {
      showToast('Ponle un título al tema.')
      return
    }
    if (!document.getElementById('temaEtiqueta').value) {
      showToast('Elige una etiqueta: dice de qué va el tema.')
      return
    }
    if (cuerpo.replace(/<[^>]*>/g, '').trim().length < 10) {
      showToast('Escribe algo en el mensaje, aunque sea corto.')
      return
    }

    const { encuesta, error: errorEncuestaForm } = leerFormularioEncuesta(document)
    if (errorEncuestaForm) {
      showToast(errorEncuestaForm)
      return
    }

    enviando = true
    const boton = document.getElementById('btnPublicarTema')
    boton.disabled = true

    const { data: tema, error } = await supabase
      .from('forum_threads')
      .insert({
        board_id: foro.id,
        author_id: sesion.user.id,
        title: titulo,
        prefix: document.getElementById('temaEtiqueta').value || null,
      })
      .select('id')
      .single()

    if (error || !tema) {
      enviando = false
      boton.disabled = false
      showToast('No se ha podido abrir el tema: ' + (error?.message || 'inténtalo otra vez'))
      return
    }

    const { error: errorMensaje } = await supabase.from('forum_posts').insert({
      thread_id: tema.id,
      author_id: sesion.user.id,
      body_html: cuerpo,
    })

    if (errorMensaje) {
      await supabase.from('forum_threads').delete().eq('id', tema.id)
      enviando = false
      boton.disabled = false
      showToast('No se ha podido publicar: ' + errorMensaje.message)
      return
    }

    if (encuesta) {
      const errorEncuesta = await crearEncuesta(tema.id, encuesta)
      if (errorEncuesta) showToast('El tema se ha publicado, pero la encuesta no. Puedes preguntarlo en el mensaje.')
    }

    borradorTema.borrar()
    window.location.href = urlTema(tema.id)
  })
}

const MAX_RESULTADOS = 25

function trozoConLaPalabra(texto, aguja) {
  const plano = String(texto || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
  const donde = plegarTexto(plano).indexOf(aguja)
  if (donde === -1) return plano.slice(0, 160)
  const desde = Math.max(0, donde - 60)
  return (desde > 0 ? '…' : '') + plano.slice(desde, desde + 200) + (plano.length > desde + 200 ? '…' : '')
}

async function pintarBusqueda() {
  migas.innerHTML = migasHtml([
    { texto: 'Inicio', url: '/' },
    { texto: 'Foro', url: '/foro' },
    { texto: 'Buscar' },
  ])
  document.getElementById('foroTitulo').textContent = `Buscar: ${consulta}`
  document.getElementById('foroSubtitulo').textContent = 'En los títulos de los temas y en el texto de los mensajes.'
  acciones.innerHTML = ''
  lateral.innerHTML = ''

  const aguja = plegarTexto(consulta)
  const patron = `%${aguja}%`

  const [porTitulo, porMensaje] = await Promise.all([
    supabase
      .from('forum_threads')
      .select('id, title, prefix, last_post_at, post_count')
      .ilike('search_norm', patron)
      .order('last_post_at', { ascending: false })
      .limit(MAX_RESULTADOS),
    supabase
      .from('forum_posts')
      .select('id, thread_id, author_id, body_html, created_at')
      .ilike('search_norm', patron)
      .order('created_at', { ascending: false })
      .limit(MAX_RESULTADOS),
  ])

  if (faltaLaBusqueda(porTitulo.error) || faltaLaBusqueda(porMensaje.error)) {
    import('./no-encontrado.js').then((m) => m.pintarSinRespuesta(principal, 'el buscador del foro')).catch(() => {})
    return
  }

  const temas = porTitulo.data || []
  const mensajes = porMensaje.data || []
  const perfiles = await perfilesPorId(mensajes.map((m) => m.author_id))

  // Los temas de los mensajes encontrados, para poder poner su título.
  const idsTema = [...new Set(mensajes.map((m) => m.thread_id))]
  const temasDeMensajes = idsTema.length
    ? (await supabase.from('forum_threads').select('id, title').in('id', idsTema)).data || []
    : []
  const tituloDe = Object.fromEntries(temasDeMensajes.map((t) => [t.id, t.title]))

  if (!temas.length && !mensajes.length) {
    principal.innerHTML = `<p class="empty-state">No hay nada con “${escapeHtml(consulta)}”. Prueba con una palabra más corta.</p>`
    return
  }

  const bloqueTemas = temas.length
    ? `<section class="foro-seccion">
         <h2 class="foro-seccion-titulo">Temas (${temas.length})</h2>
         ${temas
           .map(
             (t) => `
           <div class="foro-fila foro-resultado">
             <div class="foro-fila-icono" aria-hidden="true">${icons.messageSquare(18)}</div>
             <div class="foro-fila-cuerpo">
               <h3>${etiquetaHtml(t.prefix)} <a href="${urlTema(t.id)}">${escapeHtml(t.title)}</a></h3>
               <p class="subtext">${Math.max(0, (t.post_count || 1) - 1)} respuestas · ${escapeHtml(haceCuanto(t.last_post_at))}</p>
             </div>
           </div>`
           )
           .join('')}
       </section>`
    : ''

  const bloqueMensajes = mensajes.length
    ? `<section class="foro-seccion">
         <h2 class="foro-seccion-titulo">Mensajes (${mensajes.length})</h2>
         ${mensajes
           .map(
             (m) => `
           <div class="foro-fila foro-resultado">
             <div class="foro-fila-icono" aria-hidden="true">${avatarHtml(perfiles[m.author_id], 26)}</div>
             <div class="foro-fila-cuerpo">
               <h3><a href="${urlTema(m.thread_id)}#mensaje-${m.id}">${escapeHtml(tituloDe[m.thread_id] || 'Ver el mensaje')}</a></h3>
               <p class="foro-resultado-trozo">${escapeHtml(trozoConLaPalabra(m.body_html, aguja))}</p>
               <p class="subtext">${escapeHtml(nombreDe(perfiles[m.author_id]))} · ${escapeHtml(haceCuanto(m.created_at))}</p>
             </div>
           </div>`
           )
           .join('')}
       </section>`
    : ''

  principal.innerHTML = bloqueTemas + bloqueMensajes
}

function faltaLaBusqueda(error) {
  return !!error && (error.code === '42703' || /search_norm/.test(error.message || ''))
}

function engancharBuscador() {
  const form = document.getElementById('foroBuscador')
  const campo = document.getElementById('foroBuscadorTexto')
  if (!form || !campo) return
  campo.value = consulta || ''
  form.addEventListener('submit', (e) => {
    e.preventDefault()
    const q = campo.value.trim()
    window.location.href = q ? `/foro?q=${encodeURIComponent(q)}` : '/foro'
  })
}

async function cargarLecturas() {
  let rol
  ;[rol, marcas] = await Promise.all([rolEnElEquipo(sesion), marcasDeLectura(sesion.user.id)])
  ;({ staff: soyStaff, admin: soyAdmin } = rol)
  nuevosPorForo = await sinLeerPorForo(marcas)
}

async function init() {
  sesion = await getSession()
  if (!consulta && !slugForo) {
    document.body.classList.add('foro-en-indice')
    pintarUltimaVista(claveDeVista('foro', sesion?.user?.id))
  }
  if (sesion && (consulta || slugForo)) lecturas = cargarLecturas()
  engancharBuscador()
  if (consulta) {
    await lecturas
    await pintarBusqueda()
  } else if (slugForo) {
    await lecturas
    await pintarForo()
  } else await pintarIndice()
}

init().catch(() => {
  principal.innerHTML = `<p class="empty-state">No se ha podido cargar el foro.</p>`
  lateral.querySelector('.foro-lou-hueco')?.remove()
})
