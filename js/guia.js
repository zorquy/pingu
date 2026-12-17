import { supabase } from './supabase.js'
import { rutaDeArticulo, fechaLarga, fechaMaquina, slugDeArticuloEnLaUrl, conVueltaAtrasDeTipo } from './articulos.js'
import { escapeHtml, getInitial, getSession, getProfile, profileUrl, avatarStyle } from './app.js'
import { guideHasCourse } from './guia-contenido.js'
import { renderReferenceBlocksHtml } from './bloques-lectura.js'
import { hydrateDecks } from './cards-block.js'
import { hydrateVideos } from './video-youtube.js'
import { initGuideForum } from './guide-forum.js'
import { markGuideRead, READ_XP } from './gamification.js'
import { showToast } from './toast.js'
import { icons } from './icons.js'
import { MOSTRAR_PLANES } from './planes.js'
import { montarBotonHelpful } from './guide-helpful.js'
import { compartirHtml } from './compartir.js'
import { contributorBadgeHtml } from './contributor-badge.js'
import { montarSugerencia, creditosHtml } from './guide-suggestions.js'
import { laVeLaGente, estadoDeGuia } from './guia-estado.js'
import { atributosDeRango, COLUMNAS_RANGO } from './rangos.js'
import { portadaDeArticuloHtml, importanteHtml, minutosQueQuedan, numerarApartados, indiceHtml } from './articulo-cabecera.js'
import { apuntarVisto } from './vistos.js'
import { cifrasDeCursos, textoDeCompletados, textoDeLecturas } from './cursos-cifras.js'

const slug = slugDeArticuloEnLaUrl()

const pintarGuardada = (btn, guardada) => {
  btn.innerHTML = guardada ? icons.bookmark(16, true) : icons.bookmark(16)
  btn.setAttribute('aria-label', guardada ? 'Guardada · quitar de guardados' : 'Guardar')
}
async function toggleSave(session, guideId, btn) {
  const estaba = btn.getAttribute('aria-label') !== 'Guardar'
  pintarGuardada(btn, !estaba)
  if (!estaba) import('./efectos.js').then(({ latir }) => latir(btn)).catch(() => {})
  // Los guardados son privados desde la 1306: se leen y se escriben por su sitio.
  const { cambiarGuardada } = await import('./perfil-privado.js')
  const { error } = await cambiarGuardada(supabase, session.user.id, guideId, !estaba)
  if (error) {
    pintarGuardada(btn, estaba)
    showToast('No se ha podido guardar. Vuelve a intentarlo.')
  }
}

const MIN_READ_SECONDS = 15

function setupReadTracking(session, guide, esNoticia = false) {
  if (!session) return
  const sentinel = document.getElementById('articleEndSentinel')
  if (!sentinel || typeof IntersectionObserver === 'undefined') return

  const openedAt = Date.now()
  let done = false
  let timer = null

  async function marcar() {
    if (done) return
    done = true
    observer.disconnect()
    if (timer) clearTimeout(timer)
    try {
      const esNueva = await markGuideRead(session.user.id, guide.id)
      if (esNueva) showToast(`${esNoticia ? 'Noticia leída' : 'Guía leída'} · +${READ_XP} XP`, 'success')
    } catch {
    }
  }

  const llegar = () => {
    if (done || timer) return
    const falta = MIN_READ_SECONDS * 1000 - (Date.now() - openedAt)
    if (falta <= 0) { marcar(); return }
    timer = setTimeout(marcar, falta)
  }
  const alcanzado = (rect) => rect.top < (window.innerHeight || document.documentElement.clientHeight)
  const observer = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting || alcanzado(e.boundingClientRect))) llegar()
  })
  observer.observe(sentinel)
  const alDesplazar = () => {
    if (done || timer) { window.removeEventListener('scroll', alDesplazar); return }
    if (alcanzado(sentinel.getBoundingClientRect())) llegar()
  }
  window.addEventListener('scroll', alDesplazar, { passive: true })
}

async function pintarMasDelTema(guide, esNoticia) {
  const caja = document.getElementById('guiaMasDelTema')
  if (!caja) return
  const COLS = 'id, slug, title, description, kind, level, estimated_mins, blocks, cover_image, published_at, category_id'
  const pedir = (filtrar) => {
    let q = supabase.from('guides').select(COLS).neq('id', guide.id).not('published_at', 'is', null).order('published_at', { ascending: false }).limit(3)
    if (esNoticia) return q.eq('kind', 'news')
    q = q.eq('category_id', guide.category_id)
    return filtrar ? q.eq('kind', 'guide') : q
  }
  const { data } = esNoticia ? await pedir(true) : await conVueltaAtrasDeTipo(() => pedir(true), () => pedir(false))
  if (!data?.length) return
  const { portadaDeGuia } = await import('./guia-portada.js')
  const tema = guide.categories || {}
  const nombre = tema.name || tema.slug || 'este tema'
  const temaDe = esNoticia ? { nombre: 'Noticia', slug: 'noticias' } : { nombre, slug: tema.slug }
  caja.innerHTML = `
    <div class="guia-mas-tema-cab">
      <h2 class="guia-mas-tema-titulo">${esNoticia ? 'Más noticias' : `Sigue leyendo en ${escapeHtml(nombre)}`}</h2>
      ${esNoticia ? '<a class="link-btn guia-mas-tema-todo" href="/noticias">Todas →</a>' : tema.slug ? `<a class="link-btn guia-mas-tema-todo" href="/aprender?tema=${encodeURIComponent(tema.slug)}">Todo el tema →</a>` : ''}
    </div>
    <div class="guia-mas-tema-lista">${data.map((g) => portadaDeGuia(g, { tema: temaDe })).join('')}</div>`
  caja.classList.remove('hidden')
}

function autorFinalHtml(author, nombre, estiloAvatar, comoCreador = false) {
  return `
    <a class="mini-avatar gf-avatar" href="${profileUrl(author)}" style="${estiloAvatar}" aria-hidden="true" tabindex="-1">${author.avatar_url ? '' : getInitial(nombre)}</a>
    <div class="gf-autor-texto">
      <span class="gf-autor-quien">${comoCreador ? 'Noticia de' : 'Escrita por'}</span>
      <a class="gf-autor-nombre" href="${profileUrl(author)}"${atributosDeRango(author)}>${escapeHtml(nombre)}</a>${comoCreador ? '<span class="guia-chapa-redaccion guia-chapa-creador">Creador de contenido</span>' : author.is_writer ? '<span class="guia-chapa-redaccion">Redacción</span>' : ''}
      <span class="gf-autor-cuenta" id="guiaAutorCuenta"></span>
    </div>
    <div class="gf-autor-botones">
      <button type="button" class="btn-primary gf-seguir hidden" id="guiaSeguir">Seguir</button>
      <a class="btn-secondary" href="${profileUrl(author)}?ver=guides">Ver sus guías</a>
    </div>`
}

async function montarAutorFinal(author, session) {
  const cuenta = document.getElementById('guiaAutorCuenta')
  const boton = document.getElementById('guiaSeguir')
  if (!cuenta || !boton) return
  const { count } = await supabase.from('guides').select('id', { count: 'exact', head: true }).eq('author_id', author.id).eq('kind', 'guide').not('published_at', 'is', null)
  if (count) cuenta.textContent = `${count} ${count === 1 ? 'guía publicada' : 'guías publicadas'} en PokeDoc`
  if (session?.user.id === author.id) return
  if (!session) {
    boton.classList.remove('hidden')
    boton.addEventListener('click', () => { window.location.href = `/auth.html?volver=${encodeURIComponent(location.pathname)}` })
    return
  }
  const { data } = await supabase.from('user_follows').select('follower_id').eq('follower_id', session.user.id).eq('following_id', author.id).maybeSingle()
  let sigo = !!data
  const pintar = () => {
    boton.classList.toggle('btn-primary', !sigo)
    boton.classList.toggle('btn-secondary', sigo)
    boton.textContent = sigo ? 'Siguiendo' : 'Seguir'
  }
  pintar()
  boton.classList.remove('hidden')
  // Cambia ya, confirma después y deshace si falla (896, R6).
  boton.addEventListener('click', async () => {
    sigo = !sigo
    pintar()
    const { error } = sigo
      ? await supabase.from('user_follows').insert({ follower_id: session.user.id, following_id: author.id })
      : await supabase.from('user_follows').delete().eq('follower_id', session.user.id).eq('following_id', author.id)
    if (error) { sigo = !sigo; pintar(); showToast('No se ha podido. Vuelve a intentarlo.') }
  })
}

async function init() {
  const main = document.getElementById('articleMain')

  const loPintoElServidor = () => !!main.querySelector('h1')
  const noEncontrada = () => {
    if (loPintoElServidor()) return
    import('./no-encontrado.js').then((m) => { if (!loPintoElServidor()) m.pintarNoEncontrado(main, { tipo: location.pathname.startsWith('/noticias/') ? 'noticia' : 'guia', trozo: slug }) }).catch(() => { if (!loPintoElServidor()) main.innerHTML = `<p class="empty-state">Guía no encontrada.</p>` })
  }

  if (!slug) {
    noEncontrada()
    return
  }

  const { data: guide, error } = await supabase
    .from('guides')
    .select('*, categories(*)')
    .eq('slug', slug)
    .single()

  if (error && error.code !== 'PGRST116') {
    if (!loPintoElServidor()) import('./no-encontrado.js').then((m) => { if (!loPintoElServidor()) m.pintarSinRespuesta(main, 'la guía') }).catch(() => {})
    return
  }
  if (!guide) {
    noEncontrada()
    return
  }

  const esNoticia = guide.kind === 'news'

  if (esNoticia) {
    const buena = rutaDeArticulo('news', guide.slug)
    if (window.location.pathname + window.location.search !== buena) {
      history.replaceState(null, '', buena)
    }
    let canonica = document.querySelector('link[rel="canonical"]')
    if (!canonica) {
      canonica = document.createElement('link')
      canonica.rel = 'canonical'
      document.head.appendChild(canonica)
    }
    canonica.href = `https://pokedoc.es${buena}`
  }

  document.title = `${guide.title} — PokeDoc`
  apuntarVisto({ tipo: 'guia', id: guide.id, titulo: guide.title, href: location.pathname, noticia: guide.kind === 'news' })
  // La lectura la suma la base (1596): el update de antes nunca salía (sin esperar,
  // supabase-js no manda la consulta) y la RLS no deja tocar la guía a quien no es
  // su autor. Sin la migración, falla y no pasa nada.
  supabase.rpc('sumar_lectura_de_guia', { p_guia: guide.id }).then(() => {}, () => {})

  let author = null
  // Una noticia firma PokeDoc, salvo la que su autor firma como creador (1561).
  const firmaCreador = esNoticia && guide.firma === 'creador'
  if (guide.author_id && (!esNoticia || firmaCreador)) {
    const pedir = (extra) => supabase
      .from('user_profiles')
      .select(`id, display_name, username, avatar_url, ${COLUMNAS_RANGO}${extra}`)
      .eq('id', guide.author_id)
      .single()
    let { data, error: e } = await pedir(', is_writer')
    if (e && /is_writer|column/i.test(e.message || '')) ({ data } = await pedir(''))
    author = data
  }
  const authorName = author ? author.display_name || author.username || 'un colaborador' : 'PokeDoc'
  const authorAvatarStyle = avatarStyle(author)
  const authorBadge = author ? await contributorBadgeHtml(author.id) : ''
  const creditos = await creditosHtml(guide.id).catch(() => '')
  const opHeaderHtml = `
    <div class="guide-author">
      ${
        author
          ? `<a class="mini-avatar" href="${profileUrl(author)}" style="width:36px; height:36px; font-size:14px; ${authorAvatarStyle}">${author.avatar_url ? '' : getInitial(authorName)}</a>`
          : `<span class="mini-avatar" style="width:36px; height:36px; background-color:var(--navy); color:var(--white); display:flex; align-items:center; justify-content:center;">${esNoticia ? icons.newspaper(18) : icons.shield(18)}</span>`
      }
      <div>
        <span class="subtext" style="margin:0; display:block;">${
          author ? (guide.review_status === 'pending' ? 'Escrita por' : 'Publicada por') : esNoticia ? 'Noticia de' : 'Guía oficial de'
        }</span>
        ${author ? `<a href="${profileUrl(author)}"${atributosDeRango(author, 'font-weight:700; color:var(--navy)')}>${escapeHtml(authorName)}</a>${firmaCreador ? '<span class="guia-chapa-redaccion guia-chapa-creador" title="La firma como creador de contenido">Creador</span>' : author.is_writer ? '<span class="guia-chapa-redaccion" title="Redacción de PokeDoc">Redacción</span>' : ''}${authorBadge}` : `<strong>${escapeHtml(authorName)}</strong>`}
      </div>
    </div>`

  const session = await getSession()
  const profile = session ? await getProfile(session.user.id) : null
  const esMia = !!(session && guide.author_id && guide.author_id === session.user.id)
  const mostrarPro = MOSTRAR_PLANES && guide.has_pro_content
  const proContent = mostrarPro
    ? (await supabase.from('guide_pro_content').select('*').eq('guide_id', guide.id).maybeSingle()).data
    : null

  const hasContent = Array.isArray(guide.reference_blocks) && guide.reference_blocks.length > 0
  const hayCurso = guideHasCourse(guide)

  const headings = []
  const bodyHtml = hasContent
    ? renderReferenceBlocksHtml(guide.reference_blocks, headings)
    : guideHasCourse(guide) ? '' : '<p class="subtext">Esta guía todavía no tiene contenido de referencia.</p>'

  const palabras = hasContent ? bodyHtml.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length : 0
  const minutosLectura = hasContent ? Math.max(1, Math.round(palabras / 200)) : guide.estimated_mins || 5

  const proBodyHtml = mostrarPro
    ? proContent
      ? renderReferenceBlocksHtml(proContent.blocks)
      : `
      <div class="empty-state pro-paywall">
        <span style="display:flex; justify-content:center;">${icons.star(32)}</span>
        <p style="margin-top: 8px;">Este contenido es exclusivo para usuarios Pro: ejemplos, consejos y trucos avanzados aparte de la documentación gratuita.</p>
        ${session ? '' : `<a href="/auth.html" class="btn-primary" style="margin-top:12px;">Inicia sesión</a>`}
      </div>`
    : ''

  const apartados = numerarApartados(headings).filter((h) => h.n).length
  const indiceMovil = headings.length >= 2
    ? `<details class="gi-movil">
        <summary>${icons.listOrdered(16)}<span>${apartados} ${apartados === 1 ? 'apartado' : 'apartados'}</span><span class="gi-barra" aria-hidden="true"><i></i></span><span class="gi-queda-corto">${minutosLectura} min</span></summary>
        <ol class="gi-lista">${indiceHtml(headings)}</ol>
      </details>`
    : ''
  main.innerHTML = `
    <div class="gh-arriba">
      ${
        !laVeLaGente(guide)
          ? `<p class="subtext guia-aviso-borrador">${icons.clock(14)} <span>Vista previa · <strong>${escapeHtml(
              estadoDeGuia(guide).texto
            )}</strong> — esto no lo ve nadie más que tú y el equipo. No sale en la web ni en los buscadores.</span>${
              esMia
                ? `<a class="btn-secondary guia-seguir-editando" href="/editor-guia.html?id=${encodeURIComponent(guide.id)}">${icons.edit(14)} Seguir editando</a>`
                : ''
            }</p>`
          : ''
      }
      ${
        guide.review_status === 'pending'
          ? `<p class="subtext guia-aviso-pendiente">${icons.clock(14)} <span>Guía de la comunidad pendiente de revisión — todavía no la ha comprobado el equipo de PokeDoc.</span>${
              esMia
                ? `<a class="btn-secondary guia-seguir-editando" href="/editor-guia.html?id=${encodeURIComponent(guide.id)}">${icons.edit(14)} Seguir editando</a>`
                : ''
            }</p>`
          : ''
      }
      ${portadaDeArticuloHtml(guide, { tema: guide.categories })}
      <div class="gh-franja">
        ${opHeaderHtml}
        <div class="gh-datos">
          ${
            esNoticia
              ? `<time class="time-tag gh-dato" datetime="${escapeHtml(fechaMaquina(guide.published_at))}">${escapeHtml(fechaLarga(guide.published_at))}</time>`
              : ''
          }
          <span class="gh-dato" title="Tiempo de lectura estimado">${icons.clock(14)} ${minutosLectura} min</span>
          ${!esNoticia && textoDeLecturas(guide.view_count) ? `<span class="gh-dato" title="Veces que se ha abierto esta guía">${icons.eye(14)} ${textoDeLecturas(guide.view_count)}</span>` : ''}
          ${apartados >= 2 ? `<span class="gh-dato">${icons.listOrdered(14)} ${apartados} apartados</span>` : ''}
          ${MOSTRAR_PLANES && !esNoticia ? `<span class="badge ${guide.is_pro ? 'badge-pro' : 'badge-free'}">${guide.is_pro ? 'Pro' : 'Gratis'}</span>` : ''}
        </div>
        <div class="guia-acciones">
          <button class="btn-secondary guia-accion-icono" id="btnSave" aria-label="Guardar">${icons.bookmark(16)}</button>
          ${
            compartirHtml('btnCompartir', { clase: 'btn-secondary guia-accion-icono', texto: '' })
          }
          ${
            esMia && guide.review_status === 'approved'
              ? `<a class="btn-secondary guia-editar-mia" href="/editor-guia.html?id=${encodeURIComponent(guide.id)}">${icons.edit(14)} Editar</a>`
              : ''
          }
        </div>
      </div>
      ${creditos}
      ${importanteHtml(guide)}
      ${indiceMovil}
    </div>
    ${
      hayCurso
        ? `
    <div class="guia-cta-curso">
      <div>
        <h2>Esta guía tiene curso</h2>
        <p class="subtext">Preguntas, racha y medalla · ${guide.estimated_mins || 5} min<span class="guia-cta-cifra" data-curso-cifra="${escapeHtml(guide.id)}"></span></p>
      </div>
      <a class="btn-primary guia-ir-al-curso" href="/curso.html?slug=${encodeURIComponent(guide.slug)}">${icons.zap(15)} Hacer el curso</a>
    </div>`
        : ''
    }
    ${
      mostrarPro
        ? `
    <div class="tabs" id="articleTabs">
      <button class="tab-btn active" data-atab="docu">${icons.bookOpen(15)} Básico</button>
      <button class="tab-btn" data-atab="pro">${icons.star(15)} Guía Pro</button>
    </div>
    <div class="tab-panel active" id="atab-docu"><div class="article-body">${bodyHtml}</div></div>
    <div class="tab-panel" id="atab-pro"><div class="article-body">${proBodyHtml}</div></div>`
        : `<div class="article-body">${bodyHtml}</div>`
    }
    <div id="articleEndSentinel" aria-hidden="true"></div>
    <div class="gf">
      ${
        author && (!esNoticia || firmaCreador) ? `<div class="gf-autor" id="guiaAutor">${autorFinalHtml(author, authorName, authorAvatarStyle, firmaCreador)}</div>` : ''
      }
      <div class="gf-servido">
        <div id="guideHelpful"></div>
        <div id="guideSuggestion"></div>
      </div>
    </div>
    ${tambienEnHtml(guide)}
    <div class="guia-mas-tema hidden" id="guiaMasDelTema"></div>
    <div id="guideWriteInvite"></div>
    <section class="guide-forum">
      <h2 class="section-title">${icons.messageSquare(18)} Comentarios</h2>
      <div id="forumContainer"></div>
    </section>`

  if (window.matchMedia?.('(max-width: 900px)').matches) {
    import('./barra-pegada.js').then((m) => {
      const cuerpo = main.querySelector('.article-body')
      m.montarBarraPegada({
        cabecera: main.querySelector('.article-header'),
        titulo: guide.title,
        volverHref: esNoticia ? '/noticias' : guide.categories?.slug ? `/aprender?tema=${encodeURIComponent(guide.categories.slug)}` : '/aprender',
        volverTexto: esNoticia ? 'Volver a Noticias' : 'Volver a las guías',
        cifra: () => (cuerpo ? m.loQueQueda(minutosLectura, m.fraccionDe(cuerpo)) : ''),
        progreso: cuerpo,
        // El índice (1139, G1): en el móvil no se ve el de al lado.
        indice: headings,
      })
    }).catch(() => {})
  }

  // El glosario (792, NU11): la primera vez que sale un término, subrayado.
  import('./glosario.js').then((m) => { const vistos = new Set(); main.querySelectorAll('.article-body').forEach((c) => m.subrayarGlosario(c, vistos)) }).catch(() => {})

  document.getElementById('articleTabs')?.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.getElementById('articleTabs').querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'))
      document.querySelectorAll('.tab-panel[id^="atab-"]').forEach((p) => p.classList.remove('active'))
      btn.classList.add('active')
      document.getElementById(`atab-${btn.dataset.atab}`).classList.add('active')
    })
  })

  hydrateDecks(main).catch(() => {})
  hydrateVideos(main)
  import('./spoilers.js').then((m) => m.engancharSpoilers(main)).catch(() => {})
  // Los enlaces internos pegados a pelo se convierten en tarjetitas.
  import('./enlaces-internos.js').then((m) => m.enriquecerEnlacesInternos(main)).catch(() => {})

  montarBotonHelpful(document.getElementById('guideHelpful'), guide, session).catch(() => {})

  montarSugerencia(document.getElementById('guideSuggestion'), guide, session).catch(() => {})

  if (esNoticia || guide.category_id) void pintarMasDelTema(guide, esNoticia)
  if (author && !esNoticia) montarAutorFinal(author, session).catch(() => {})

  const invitacion = document.getElementById('guideWriteInvite')
  if (invitacion && session && !esNoticia) {
    invitacion.innerHTML = `
      <p class="write-invite">
        ${icons.edit(14)} ¿Sabes algo que no está en PokeDoc?
        <a href="/editor-guia.html">Escribe tu propia guía</a> — no hace falta
        terminarla de una sentada, se guarda sola.
      </p>`
  }

  if (headings.length > 0) {
    document.getElementById('articleSidebar').innerHTML = `
      <div class="gi-caja">
        <h4>En esta ${esNoticia ? 'noticia' : 'guía'}</h4>
        <div class="gi-barra" aria-hidden="true"><i></i></div>
        <ol class="gi-lista">${indiceHtml(headings)}</ol>
        <p class="gi-queda" id="giQueda">${minutosLectura} min de lectura</p>
      </div>`

    const cuerpo = main.querySelector('.article-body')
    const pasos = [...document.querySelectorAll('#articleSidebar .gi-paso, .gi-movil .gi-paso')]
    const barras = [...document.querySelectorAll('.gi-barra i')]
    const queda = document.getElementById('giQueda')
    const quedaCorto = main.querySelector('.gi-queda-corto')
    const titulos = headings.map((h) => document.getElementById(h.id))
    const marcarSeccion = () => {
      let actual = 0
      titulos.forEach((t, i) => {
        if (t && t.getBoundingClientRect().top <= 140) actual = i
      })
      pasos.forEach((a) => {
        const i = Number(a.dataset.i)
        a.classList.toggle('activo', i === actual)
        a.classList.toggle('hecho', i < actual)
      })
      if (!cuerpo) return
      const r = cuerpo.getBoundingClientRect()
      const fraccion = r.height > 0 ? (window.innerHeight * 0.6 - r.top) / r.height : 0
      const pct = Math.round(Math.min(1, Math.max(0, fraccion)) * 100)
      barras.forEach((b) => { b.style.width = `${pct}%` })
      const min = minutosQueQuedan(minutosLectura, fraccion)
      const texto = pct <= 0 ? `${minutosLectura} min de lectura` : min > 0 ? `Te quedan unos ${min} min` : 'Ya casi está'
      if (queda) queda.textContent = texto
      if (quedaCorto) quedaCorto.textContent = pct <= 0 ? `${minutosLectura} min` : min > 0 ? `${min} min` : 'Listo'
    }
    window.addEventListener('scroll', marcarSeccion, { passive: true })
    marcarSeccion()
  }

  const btnSave = document.getElementById('btnSave')
  if (!session) {
    btnSave.addEventListener('click', () => (window.location.href = 'auth.html'))
  } else {
    btnSave.addEventListener('click', () => toggleSave(session, guide.id, btnSave))
    // Si está guardada llega aparte (privado, 1306): sin esperarlo para pintar.
    import('./perfil-privado.js')
      .then(({ leerPrivado }) => leerPrivado(supabase, session.user.id))
      .then((p) => { if ((p.saved_guides || []).includes(guide.id) && btnSave.getAttribute('aria-label') === 'Guardar') pintarGuardada(btnSave, true) })
      .catch(() => {})
  }

  if (esNoticia) {
    document.getElementById('btnCompartir')?.addEventListener('click', async () => {
      const { compartirNoticia } = await import('./noticia-compartir.js')
      compartirNoticia(guide)
    })
  } else {
    document.getElementById('btnCompartir')?.addEventListener('click', async () => {
      const [{ piezaDeGuia }, { compartirPieza }] = await Promise.all([import('./redes-textos.js'), import('./redes-compartir.js')])
      compartirPieza(piezaDeGuia(guide), { titulo: 'Compartir la guía' })
    })
  }

  setupReadTracking(session, guide, esNoticia)
  // Cuántos han hecho su curso (1585): llega después y se pone en la línea del recuadro.
  if (hayCurso) {
    cifrasDeCursos([guide.id]).then((m) => {
      const c = m.get(guide.id)
      const hueco = document.querySelector(`[data-curso-cifra="${CSS.escape(guide.id)}"]`)
      if (c && hueco) hueco.textContent = ` · ${textoDeCompletados(c)}`
    })
  }

  initGuideForum({
    containerEl: document.getElementById('forumContainer'),
    guideId: guide.id,
    currentSession: session,
    isAdmin: !!profile?.is_admin,
    guideAuthorId: guide.author_id,
    guideTitle: guide.title,
    guideSlug: guide.slug,
    esNoticia,
  })
}

init()

function tambienEnHtml(guide) {
  const url = guide?.tambien_en_url
  if (!url || !/^https:\/\/[^\s"'<>`]+$/.test(url)) return ''
  let sitio = guide.tambien_en_nombre
  if (!sitio) { try { sitio = new URL(url).hostname.replace(/^www\./, '') } catch { return '' } }
  return `<a class="guia-tambien" href="${escapeHtml(url)}" target="_blank" rel="noopener">
    <span class="guia-tambien-logo" aria-hidden="true">${escapeHtml(sitio.slice(0, 2).toUpperCase())}</span>
    <span class="guia-tambien-texto"><b>También en ${escapeHtml(sitio)}</b><small>El artículo en la web de su autor</small></span>
    <span class="guia-tambien-ir">Leer allí ${icons.arrowRight(14)}</span>
  </a>`
}
