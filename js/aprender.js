import { ordenGuardado, guardarOrden } from './recordar.js'
import { supabase } from './supabase.js'
import { conVueltaAtrasDeTipo } from './articulos.js'
import { escapeHtml, getSession, tintClassForKey, categoryIconHtml } from './app.js'
import { vistaVigilada, claveDeVista } from './ultima-vista.js'
import { guideHasCourse } from './guia-contenido.js'
import { portadaDeGuia, artePokemonHtml } from './guia-portada.js'
import { icons } from './icons.js'
// El lápiz de «Escribir una guía» (1015, L10): en el móvil el botón es solo él.
for (const el of document.querySelectorAll('.ap-cab [data-icono]')) el.innerHTML = icons[el.dataset.icono]?.(16) || ''
import { filaDeGuia } from './guia-fila.js'
import { ponerCifrasDeCursos } from './cursos-cifras.js'
import { normalizeSearch } from './texto.js'
import { pokemonDelTema, porqueDelPokemon } from './temas-pokemon.js'
import { cursosDe, cifrasDeCursosPropias, seguirCursoHtml, mundosHtml, temaHtml, detalleHtml, teTocaDe, semanaHtml } from './aprender-cursos.js'
import { leerElegido, cursoDeLaSemana, diasQueQuedan } from './curso-semana.js'
import { cifrasDeCursos } from './cursos-cifras.js'
import { medallasPorCurso } from './medallero.js'

let temaDeLaUrl = null
try {
  temaDeLaUrl = new URLSearchParams(location.search).get('tema') || null
} catch {}
let busqueda = ''
// Lo que eliges fuera de un tema se recuerda (1756); dentro manda el orden del tema.
const suOrden = () => ordenGuardado('guias', 'recientes', ['recientes', 'utiles', 'cortas'])
let orden = suOrden()
let servidoDe = null

const movil = typeof matchMedia === 'function' ? matchMedia('(max-width: 640px)') : { matches: false, addEventListener() {} }

const estrecho = typeof matchMedia === 'function' ? matchMedia('(max-width: 599px)') : { matches: false, addEventListener() {} }
function ponerEscribir() {
  const boton = document.querySelector('.ap-escribir')
  const cabecera = document.querySelector('.ap-cab .banda-s-derecha') || document.querySelector('.ap-cab')
  if (!boton || !cabecera) return
  if (boton.parentElement !== cabecera) cabecera.append(boton)
}
estrecho.addEventListener?.('change', ponerEscribir)

let buscadorAbierto = false
function ponerBuscador() {
  const caja = document.querySelector('#categoriesList .ap-buscar, #apBuscarSitio .ap-buscar')
  const sitio = document.getElementById('apBuscarSitio')
  const lupa = document.getElementById('apLupa')
  const fila = document.querySelector('#categoriesList .ap-herramientas')
  if (!caja || !sitio || !lupa || !fila) return
  if (estrecho.matches) {
    if (caja.parentElement !== sitio) sitio.prepend(caja)
    if (!sitio.querySelector('.ap-buscar-cerrar')) {
      sitio.insertAdjacentHTML('beforeend', `<button type="button" class="btn-secondary ap-buscar-cerrar" aria-label="Cerrar el buscador">${icons.x(16)}</button>`)
    }
    const escrito = Boolean(caja.querySelector('input')?.value)
    sitio.hidden = !(buscadorAbierto || escrito)
    lupa.setAttribute('aria-expanded', String(!sitio.hidden))
  } else {
    if (caja.parentElement !== fila) fila.prepend(caja)
    sitio.hidden = true
  }
}
estrecho.addEventListener?.('change', ponerBuscador)
document.getElementById('apLupa')?.addEventListener('click', () => {
  buscadorAbierto = document.getElementById('apBuscarSitio')?.hidden ?? false
  ponerBuscador()
  if (buscadorAbierto) document.getElementById('apBuscar')?.focus()
})
document.getElementById('apBuscarSitio')?.addEventListener('click', (e) => {
  if (!e.target.closest('.ap-buscar-cerrar')) return
  const input = document.getElementById('apBuscar')
  if (input?.value) { input.value = ''; input.dispatchEvent(new Event('input')) }
  buscadorAbierto = false
  ponerBuscador()
  document.getElementById('apLupa')?.focus()
})

export function ordenConDestacada(visibles, seguidaId, buscando = false) {
  if (buscando || !seguidaId || visibles[0]?.id !== seguidaId || visibles.length < 2) return visibles
  const seguida = visibles[0]
  const otra = visibles.find((g) => g.id !== seguidaId && g.category_id === seguida.category_id) || visibles[1]
  return [otra, ...visibles.filter((g) => g !== otra)]
}

async function loadCategories(session) {
  const list = document.getElementById('categoriesList')
  const { data: categories } = await supabase.from('categories').select('*').order('order_pos')

  const COLUMNAS = 'id, slug, title, description, category_id, collection_id, collection_order, blocks, level, estimated_mins, cover_image, guide_rarity, published_at, view_count'
  const pedirGuias = (filtrar) => {
    const q = supabase.from('guides').select(COLUMNAS).not('published_at', 'is', null).order('published_at', { ascending: false })
    return filtrar ? q.eq('kind', 'guide') : q
  }
  const { data: publicadas, error } = await conVueltaAtrasDeTipo(() => pedirGuias(true), () => pedirGuias(false))
  const guias = publicadas || []

  if (error) {
    list.innerHTML = '<p class="empty-state">No se han podido cargar las guías. Vuelve a intentarlo en un momento.</p>'
    return
  }
  if (!guias.length) {
    list.innerHTML = `<p class="empty-state">Todavía no hay ninguna guía publicada.</p>`
    return
  }

  const progreso = {}
  if (session) {
    const { data: filas } = await supabase
      .from('user_progress')
      .select('guide_id, status, read_at, current_block, started_at')
      .eq('user_id', session.user.id)
    for (const f of filas || []) progreso[f.guide_id] = f
  }

  const porSlug = new Map((categories || []).map((c) => [c.slug, c]))
  const porId = new Map((categories || []).map((c) => [c.id, c]))
  const temaDeSlug = (slug) => (slug && porSlug.get(slug)) || null

  // Las dos vistas (1588): Guías y Cursos, con la misma carga. Desde la 1595 Cursos
  // tiene su dirección, /cursos (la misma página: netlify.toml la sirve con
  // aprender.html), y su entrada en el menú de Aprender, como Retos: PINGU no
  // quería una fila de pestañas encima. `?ver=cursos` sigue valiendo (enlaces viejos).
  // Dentro de Cursos, el tema va en `?tema=` y se cambia sin recargar.
  const vistas = { guias: (slug) => montarGuias(slug || null), cursos: (slug) => montarCursos(slug) }
  const irA = (ver, slug = null, { apuntar = true } = {}) => {
    if (apuntar) {
      const q = new URLSearchParams()
      if (slug) q.set('tema', slug)
      const url = `${ver === 'cursos' ? '/cursos' : '/aprender'}${q.toString() ? `?${q}` : ''}`
      try { history.pushState({ ver, tema: slug }, '', url) } catch {}
    }
    return ver === 'cursos' ? vistas.cursos(slug) : vistas.guias(slug)
  }
  window.addEventListener('popstate', () => {
    let q = null
    try { q = new URLSearchParams(location.search) } catch {}
    irA(vistaDeLaUrl(), q?.get('tema') || null, { apuntar: false })
  })

  // ── Guías ──
  function montarGuias(slugPedido = undefined) {
    // Las cifras de la banda (1211): de las guías ya cargadas, sin otra consulta.
    // Desde la 1588, solo de guías: los cursos tienen su pestaña.
    const leidas = guias.filter((g) => leida(g, progreso)).length
    ponerBanda('Aprender · Guías', session ? [[guias.length, guias.length === 1 ? 'guía' : 'guías'], [leidas, leidas === 1 ? 'leída' : 'leídas']] : [[guias.length, guias.length === 1 ? 'guía' : 'guías'], [(categories || []).length, 'temas']])
    let tema = temaDeSlug(slugPedido === undefined ? temaDeLaUrl : slugPedido)
    temaDeLaUrl = null
    if (tema) orden = 'orden'
    else if (orden === 'orden') orden = suOrden()

    list.innerHTML = `
    ${temasHtml(categories || [], guias, progreso, session)}
    <div class="ap-tema-linea" id="apTemaLinea" hidden></div>
    <div class="ap-herramientas">
      <label class="ap-buscar">${icons.search(16)}<input type="search" id="apBuscar" enterkeyhint="search" placeholder="Busca una guía" aria-label="Buscar guías" autocomplete="off" /></label>
      <div class="ap-orden" role="group" aria-label="Ordenar">
        ${[['orden', 'En orden'], ['recientes', 'Recientes'], ['utiles', 'Más útiles'], ['cortas', 'Cortas']].map(([k, t]) => `<button type="button" class="seg-btn" data-ap-orden="${k}" aria-pressed="${orden === k}"${k === 'orden' && !tema ? ' hidden' : ''}>${t}</button>`).join('')}
      </div>
    </div>
    <div class="ap-lista" id="apLista"></div>`
    const caja = { lista: list.querySelector('#apLista'), linea: list.querySelector('#apTemaLinea'), temas: list.querySelector('#apTemas') }
    ponerEscribir()
    ponerBuscador()
    document.getElementById('apLupa')?.removeAttribute('hidden')

    // El tema de cada guía, para la chapa-enlace de la tarjeta (866).
    const temaDe = new Map((categories || []).map((c) => [c.id, { nombre: c.name, slug: c.slug, emoji: c.emoji || '' }]))
    let grupos = null
    const pedirGrupos = async () => {
      if (grupos) return grupos
      try {
        const { data } = await supabase.from('guide_collections').select('id, title')
        grupos = new Map((data || []).map((x) => [x.id, x.title]))
      } catch { grupos = new Map() }
      return grupos
    }

    const pintarTemaElegido = () => {
      caja.temas?.classList.toggle('con-tema', Boolean(tema))
      for (const b of caja.temas?.querySelectorAll('.ap-baldosa') || []) {
        const es = Boolean(tema) && b.dataset.tema === tema.slug
        b.classList.toggle('on', es)
        if (es) b.setAttribute('aria-current', 'true')
        else b.removeAttribute('aria-current')
      }
      const suyas = tema ? guias.filter((g) => g.category_id === tema.id) : []
      const leidasDelTema = suyas.filter((g) => leida(g, progreso)).length
      caja.linea.hidden = !tema
      caja.linea.innerHTML = tema
        ? `<b class="ap-tema-linea-nombre">${escapeHtml(tema.name)}</b>
           ${tema.description ? `<span class="ap-tema-linea-desc">${escapeHtml(tema.description)}</span>` : ''}
           ${session ? `<span class="ap-tema-linea-leidas">${leidasDelTema} de ${suyas.length} ${suyas.length === 1 ? 'leída' : 'leídas'}</span>` : ''}
           <button type="button" class="btn-secondary ap-tema-quitar" data-ap-quitar>${icons.x(14)} Quitar</button>`
        : ''
      const chipOrden = list.querySelector('[data-ap-orden="orden"]')
      if (chipOrden) chipOrden.hidden = !tema
      const input = document.getElementById('apBuscar')
      if (input) {
        input.placeholder = tema ? `Busca en ${tema.name}` : 'Busca una guía'
        input.setAttribute('aria-label', tema ? `Buscar en ${tema.name}` : 'Buscar guías')
      }
      document.title = tema ? `${tema.name} · Aprender · PokeDoc` : 'Aprender — PokeDoc'
    }

    const pintar = async () => {
      if (!caja.lista.isConnected) return
      const q = normalizeSearch(busqueda)
      const filtradas = guias.filter((g) => {
        if (tema && g.category_id !== tema.id) return false
        return !q || normalizeSearch(`${g.title || ''} ${g.description || ''}`).includes(q)
      })
      const visibles = ordenar(filtradas)
      if (!visibles.length) {
        caja.lista.innerHTML = `<p class="empty-state">${q ? 'Ninguna guía habla de eso. Prueba con otra palabra.' : 'Todavía no hay guías en este tema.'}</p>`
        return
      }
      const pieza = (g) => (movil.matches ? filaDeGuia : portadaDeGuia)(g, { progreso, tema: temaDe.get(g.category_id) || null })
      const envolver = (html) => (movil.matches ? `<div class="ap-filas">${html}</div>` : `<div class="ap-portadas en-cascada">${html}</div>`)
      // «En orden» con grupos: cada grupo con su título encima (si hay dos o más).
      const ids = [...new Set(visibles.map((g) => g.collection_id).filter(Boolean))]
      if (tema && orden === 'orden' && !q && ids.length >= 2) {
        const nombres = await pedirGrupos()
        const bloques = []
        let actual = undefined
        for (const g of visibles) {
          const grupo = g.collection_id || null
          if (grupo !== actual) {
            actual = grupo
            bloques.push({ titulo: grupo ? nombres.get(grupo) || '' : 'Más guías', guias: [] })
          }
          bloques[bloques.length - 1].guias.push(g)
        }
        caja.lista.innerHTML = bloques.map((b) => `${b.titulo ? `<h2 class="ap-grupo">${escapeHtml(b.titulo)}</h2>` : ''}${envolver(b.guias.map(pieza).join(''))}`).join('')
        void ponerCifrasDeCursos(caja.lista)
        return
      }
      caja.lista.innerHTML = envolver(visibles.map(pieza).join(''))
      void ponerCifrasDeCursos(caja.lista)
    }

    const ordenar = (lista) => {
      if (orden === 'orden' && tema) {
        return [...lista].sort((a, b) => {
          const oa = a.collection_order ?? Infinity
          const ob = b.collection_order ?? Infinity
          return oa !== ob ? oa - ob : new Date(b.published_at || 0) - new Date(a.published_at || 0)
        })
      }
      if (orden === 'cortas') return [...lista].sort((a, b) => (a.estimated_mins || 99) - (b.estimated_mins || 99))
      if (orden === 'utiles' && servidoDe) return [...lista].sort((a, b) => (servidoDe[b.id] || 0) - (servidoDe[a.id] || 0))
      return lista
    }
    const marcarOrden = () => { for (const x of list.querySelectorAll('[data-ap-orden]')) x.setAttribute('aria-pressed', String(x.dataset.apOrden === orden)) }
    list.querySelector('.ap-orden').addEventListener('click', async (e) => {
      const b = e.target.closest('[data-ap-orden]')
      if (!b) return
      orden = b.dataset.apOrden
      if (orden !== 'orden') guardarOrden('guias', orden)
      marcarOrden()
      await pedirServido()
      pintar()
    })
    const pedirServido = async () => {
      if (orden === 'utiles' && !servidoDe) {
        try {
          const { servidoPorGuia } = await import('./guias-servido.js')
          servidoDe = (await servidoPorGuia(guias.map((g) => g.id))) || {}
        } catch { servidoDe = {} }
      }
    }
    if (orden === 'utiles') void pedirServido().then(() => pintar())

    // Elegir o quitar un tema: sin recargar, con la dirección al día.
    const ponerTema = (nuevo) => {
      tema = nuevo
      if (tema && orden === 'recientes') orden = 'orden'
      if (!tema && orden === 'orden') orden = suOrden()
      marcarOrden()
      const url = tema ? `/aprender?tema=${encodeURIComponent(tema.slug)}` : '/aprender'
      try { history.pushState({ ver: 'guias', tema: tema?.slug || null }, '', url) } catch {}
      pintarTemaElegido()
      pintar()
    }
    caja.temas?.addEventListener('click', (e) => {
      const b = e.target.closest('.ap-baldosa[data-tema]')
      if (!b || e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return
      e.preventDefault()
      const elegido = temaDeSlug(b.dataset.tema)
      ponerTema(tema && elegido && tema.id === elegido.id ? null : elegido)
    })
    caja.linea.addEventListener('click', (e) => {
      if (e.target.closest('[data-ap-quitar]')) ponerTema(null)
    })

    document.getElementById('apBuscar').addEventListener('input', (e) => {
      busqueda = e.target.value
      pintar()
    })
    pintarAlCambiar = pintar
    pintarTemaElegido()
    pintar()
  }
  let pintarAlCambiar = null
  movil.addEventListener?.('change', () => pintarAlCambiar?.())

  // ── Cursos (1588) ──
  let medallas = null
  let elegidoSemana = undefined
  async function montarCursos(slug) {
    pintarAlCambiar = null
    // Sin buscador: los cursos se encuentran por su tema.
    document.getElementById('apLupa')?.setAttribute('hidden', '')
    const sitio = document.getElementById('apBuscarSitio')
    if (sitio) sitio.hidden = true
    if (medallas === null) medallas = session ? await medallasPorCurso(session.user.id) : {}
    const cursos = cursosDe(guias, { progreso, medallas })
    ponerBanda('Aprender · Cursos', cifrasDeCursosPropias(cursos, Boolean(session)))
    if (!cursos.length) {
      list.innerHTML = '<p class="empty-state">Todavía no hay cursos. Llegan con las guías: cada curso pone a prueba lo que cuenta una.</p>'
      document.title = 'Cursos · Aprender · PokeDoc'
      return
    }
    const cat = temaDeSlug(slug)
    const suyos = cat ? cursos.filter((c) => c.g.category_id === cat.id) : []
    if (!cat || !suyos.length) {
      // El curso de la semana (1590), arriba: lo elegido en /admin o el turno.
      if (elegidoSemana === undefined) elegidoSemana = await leerElegido(supabase)
      const idSemana = cursoDeLaSemana(elegidoSemana, cursos.map((c) => ({ id: c.g.id, published_at: c.g.published_at })))
      const semana = cursos.find((c) => c.g.id === idSemana) || null
      const cifraSemana = semana ? (await cifrasDeCursos([semana.g.id])).get(semana.g.id) : null
      list.innerHTML = `${semanaHtml(semana, semana ? porId.get(semana.g.category_id) : null, { cifra: cifraSemana, dias: diasQueQuedan() })}
        ${session ? seguirCursoHtml(cursos, progreso, (id) => porId.get(id)) : ''}
        <h2 class="ac-sub">Elige un tema</h2>
        ${mundosHtml(categories || [], cursos, Boolean(session))}`
      list.querySelector('.ac-mundos')?.addEventListener('click', (e) => {
        const a = e.target.closest('[data-ac-tema]')
        if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return
        e.preventDefault()
        irA('cursos', a.dataset.acTema)
        scrollTo({ top: 0 })
      })
      document.title = 'Cursos · Aprender · PokeDoc'
      return
    }
    list.innerHTML = temaHtml(cat, cursos, Boolean(session))
    document.title = `${cat.name} · Cursos · PokeDoc`
    const detalle = list.querySelector('#acDetalle')
    const cifras = await cifrasDeCursos(suyos.map((c) => c.g.id))
    const elegir = (c) => {
      if (!c || !detalle?.isConnected) return
      detalle.innerHTML = detalleHtml(c, cat, cifras.get(c.g.id))
      for (const a of list.querySelectorAll('[data-ac-curso]')) a.classList.toggle('ac-elegido', a.dataset.acCurso === c.g.id)
    }
    elegir(teTocaDe(suyos) || suyos[0])
    list.querySelector('.ac-tema')?.addEventListener('click', (e) => {
      if (e.target.closest('[data-ac-volver]')) return irA('cursos', null)
      const a = e.target.closest('[data-ac-curso]')
      // En el PC, tocar un curso lo enseña al lado; en el móvil, se juega.
      if (!a || !anchoParaDetalle.matches || e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return
      e.preventDefault()
      elegir(suyos.find((c) => c.g.id === a.dataset.acCurso))
    })
  }

  // El enlace viejo (/aprender?ver=cursos) se queda en /cursos, la dirección de su
  // entrada del menú. Netlify ya lo manda allí; esto es por si llega de otro modo.
  if (location.pathname.startsWith('/aprender') && vistaDeLaUrl() === 'cursos') {
    const q = new URLSearchParams(location.search)
    q.delete('ver')
    try { history.replaceState(history.state, '', `/cursos${q.toString() ? `?${q}` : ''}`) } catch {}
  }
  if (vistaDeLaUrl() === 'cursos') await montarCursos(temaDeLaUrl)
  else montarGuias()
}

// Cursos es /cursos (1595) o, en los enlaces de antes, /aprender?ver=cursos.
function vistaDeLaUrl() {
  try {
    if (/^\/cursos\/?$/.test(location.pathname)) return 'cursos'
    return new URLSearchParams(location.search).get('ver') === 'cursos' ? 'cursos' : 'guias'
  } catch { return 'guias' }
}

const anchoParaDetalle = typeof matchMedia === 'function' ? matchMedia('(min-width: 1024px)') : { matches: false }

// La banda de arriba: la ceja y las cifras de la vista que se ve.
function ponerBanda(ceja, cifras) {
  const c = document.querySelector('.ap-cab .banda-s-ceja')
  if (c) c.textContent = ceja
  const caja = document.getElementById('apCifras')
  if (caja) caja.innerHTML = cifras.map(([n, txt]) => `<span class="banda-s-cifra"><b>${escapeHtml(String(n))}</b><small>${escapeHtml(txt)}</small></span>`).join('')
}

const leida = (g, progreso) => Boolean(progreso[g.id]?.read_at) || progreso[g.id]?.status === 'completed'

const NOMBRES_CORTOS = {
  'comprar, vender & mercado': 'Comprar y vender',
  '¿es real o fake?': '¿Real o fake?',
  'historia & curiosidades': 'Historia',
  'mazos & estrategia': 'Mazos y estrategia',
}
export const nombreCortoDeTema = (nombre) => NOMBRES_CORTOS[String(nombre || '').trim().toLowerCase()] || nombre

function temasHtml(categorias, guias, progreso, session) {
  const n = (x, uno, varios) => `${x} ${x === 1 ? uno : varios}`
  const baldosas = categorias.map((c) => {
    const suyas = guias.filter((g) => g.category_id === c.id)
    if (!suyas.length) return ''
    const cursos = suyas.filter((g) => guideHasCourse(g)).length
    const leidas = suyas.filter((g) => leida(g, progreso)).length
    const sub = `${n(suyas.length, 'guía', 'guías')}${cursos ? ` · ${n(cursos, 'curso', 'cursos')}` : ''}`
    const dex = pokemonDelTema(c)
    const porque = dex ? porqueDelPokemon(dex) : null
    const corto = nombreCortoDeTema(c.name)
    return `<a class="ap-baldosa ap-tema-${tintClassForKey(c.id)}" href="/aprender?tema=${encodeURIComponent(c.slug)}" data-tema="${escapeHtml(c.slug)}" aria-label="${escapeHtml(`${c.name}: ${sub}${session ? `, ${leidas} leídas` : ''}`)}">
      <span class="ap-baldosa-quitar" aria-hidden="true">${icons.x(12)}</span>
      <span class="ap-baldosa-texto">
        <span class="ap-baldosa-nombre"${corto !== c.name ? ` data-corto="${escapeHtml(corto)}"` : ''}><span class="ap-nombre-largo">${escapeHtml(c.name)}</span></span>
        <span class="ap-baldosa-sub">${escapeHtml(sub)}</span>
        ${porque ? `<span class="ap-baldosa-porque">${escapeHtml(`${porque.nombre}: ${porque.porque}`)}</span>` : ''}
        ${session ? `<span class="ap-baldosa-barra" aria-hidden="true"><i style="width:${Math.round((leidas / suyas.length) * 100)}%"></i></span>` : ''}
      </span>
      ${dex ? artePokemonHtml(dex, 'ap-baldosa-arte') : `<span class="ap-baldosa-icono ${tintClassForKey(c.id)}">${categoryIconHtml(c, 22)}</span>`}
    </a>`
  }).join('')
  if (!baldosas) return ''
  return `<nav class="ap-baldosas en-cascada" id="apTemas" aria-label="Temas">${baldosas}</nav>`
}

async function init() {
  const session = await getSession()
  // Lo de la última vez, ya (984): la lista de categorías con tu progreso.
  vistaVigilada(claveDeVista('aprender', session?.user?.id), ['categoriesList'])
  await loadCategories(session)
}

init()
