// El curso como juego (tanda 1586, «Cursos por temas», PINGU eligió lo recomendado):
// la portada del curso, la escena de dos columnas del PC, la franja de abajo al
// responder y el siguiente curso del tema. Solo en modo «curso»: el reto diario y el
// repaso siguen como estaban.
import { escapeHtml } from './app.js'
import { icons } from './icons.js'
import { artePokemonHtml } from './arte-pokemon.js'
import { pokemonDelTema } from './temas-pokemon.js'
import { MEDALLAS, esPractica } from './curso-juego.js'
import { guideHasCourse } from './guia-contenido.js'

// Los bloques que van en dos columnas en el PC: lo que se lee y las preguntas de
// elegir. Los que se juegan con el tablero entero (unir, ordenar, tocar zonas, las
// cartas…) necesitan todo el ancho. Lo jugable lo dice `esPractica`, no una copia
// de la lista (la guarda de la 548).
const DE_LEER = new Set(['hook', 'concept', 'warning', 'tip', 'example'])
const DE_TABLERO = new Set(['match', 'order', 'cartaquiz', 'zonas', 'intruso', 'desliza', 'memoria', 'diferencias', 'clasifica', 'checklist'])
const conEscenaElTipo = (b) => DE_LEER.has(b?.type) || (esPractica(b) && !DE_TABLERO.has(b.type))

// Lo que se ve a la izquierda: la imagen del bloque, la portada de la guía o el
// Pokémon de su tema (el de Aprender, `pokemonDelTema`). Sin nada, sin columna.
export function visualHtml(block, guide) {
  if (block?.image_url) return `<img class="curso-vis-img" src="${escapeHtml(block.image_url)}" alt="" onerror="this.remove()">`
  if (guide?.cover_image) return `<img class="curso-vis-img curso-vis-portada" src="${escapeHtml(guide.cover_image)}" alt="" onerror="this.remove()">`
  const dex = guide?.categories ? pokemonDelTema(guide.categories) : null
  return dex ? artePokemonHtml(dex, 'curso-vis-arte') : ''
}

export function conEscena(block, html, { guide, modo }) {
  if (modo !== 'curso' || !conEscenaElTipo(block)) return html
  const vis = visualHtml(block, guide)
  if (!vis) return html
  return `<div class="curso-escena${block.type === 'hook' ? ' curso-escena-portada' : ''}">
    <div class="curso-vis" aria-hidden="true">${vis}</div>
    <div class="curso-col">${html}</div>
  </div>`
}

const NOMBRE_NIVEL = { beginner: 'Básico', intermediate: 'Intermedio', advanced: 'Avanzado' }

// La portada: el gancho de siempre, con lo que te llevas antes de empezar.
export function portadaHtml(b, { guide, preguntas, hayGuia }) {
  const tema = guide?.categories?.name || ''
  const chips = [
    preguntas ? `${preguntas} ${preguntas === 1 ? 'pregunta' : 'preguntas'}` : '',
    guide?.estimated_mins ? `${guide.estimated_mins} min` : '',
    NOMBRE_NIVEL[guide?.level] || '',
  ].filter(Boolean)
  const pct = (m) => Math.round(MEDALLAS[m].minimo * 100)
  return `
    <div class="block block-hook curso-portada">
      ${tema ? `<span class="curso-portada-tema">${escapeHtml(tema)}</span>` : ''}
      <h1 class="block-headline curso-portada-titulo">${escapeHtml(guide?.title || b.headline || '')}</h1>
      ${b.headline && b.headline !== guide?.title ? `<p class="block-subtext curso-portada-gancho">${escapeHtml(b.headline)}</p>` : ''}
      ${chips.length ? `<div class="curso-chips">${chips.map((c) => `<span>${escapeHtml(c)}</span>`).join('')}</div>` : ''}
      <div class="curso-medallas" aria-label="Medallas que puedes sacar">
        <span class="m-bronce"><i></i><b>Bronce</b>${pct('bronce')} %</span>
        <span class="m-plata"><i></i><b>Plata</b>${pct('plata')} %</span>
        <span class="m-oro"><i></i><b>Oro</b>todas</span>
      </div>
      <p class="curso-portada-gente" data-curso-cifra="${escapeHtml(guide?.id || '')}"></p>
      ${hayGuia && guide?.slug ? `<a class="curso-portada-guia" href="/guia/${encodeURIComponent(guide.slug)}">${icons.bookOpen(14)} Sale de la guía «${escapeHtml(guide.title)}»</a>` : ''}
    </div>`
}

// La franja de abajo al responder: verde o roja, con la mascota y el porqué.
export function franjaHtml(acierto, { titulo, texto }) {
  return `<img class="curso-franja-masc" src="/assets/images/mascota.webp" alt="" width="56" height="56">
    <span class="curso-franja-texto"><b>${escapeHtml(titulo || (acierto ? '¡Eso es!' : '¡Casi!'))}</b>${texto ? `<span>${escapeHtml(texto)}</span>` : ''}</span>`
}

// El siguiente curso del mismo tema: el primero que no has hecho, por nivel
// (Básico, Intermedio, Avanzado) y por fecha, como el camino de la pestaña Cursos.
const ORDEN = { beginner: 0, intermediate: 1, advanced: 2 }
export async function siguienteDelTema(supabase, guide, session) {
  if (!guide?.category_id) return null
  const { data } = await supabase.from('guides').select('id, slug, title, level, published_at, blocks, cover_image').eq('category_id', guide.category_id).not('published_at', 'is', null).neq('id', guide.id)
  const cursos = (data || []).filter((g) => guideHasCourse(g))
  if (!cursos.length) return null
  let hechos = new Set()
  if (session) {
    const { data: prog } = await supabase.from('user_progress').select('guide_id, status').eq('user_id', session.user.id).in('guide_id', cursos.map((g) => g.id))
    hechos = new Set((prog || []).filter((p) => p.status === 'completed').map((p) => p.guide_id))
  }
  const ordenados = cursos.sort((a, b) => (ORDEN[a.level] ?? 1) - (ORDEN[b.level] ?? 1) || String(a.published_at).localeCompare(String(b.published_at)))
  return ordenados.find((g) => !hechos.has(g.id)) || null
}

export function siguienteHtml(g) {
  if (!g) return ''
  return `<a class="curso-siguiente" href="/curso.html?slug=${encodeURIComponent(g.slug)}">
    ${g.cover_image ? `<img src="${escapeHtml(g.cover_image)}" alt="" loading="lazy">` : `<span class="curso-siguiente-ico" aria-hidden="true">${icons.graduationCap(22)}</span>`}
    <span><small>Siguiente del tema</small><b>${escapeHtml(g.title)}</b></span>${icons.chevronRight(18)}
  </a>`
}
