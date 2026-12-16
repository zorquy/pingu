// La pestaña Cursos de Aprender (tanda 1588, la C de «Cursos por temas»; PINGU
// eligió lo recomendado). Los cursos siguen unidos a su guía (un curso es el
// «ponte a prueba» de una guía), pero aquí tienen su sitio: «Sigue» con el que
// llevas a medias, los seis temas como mundos con su Pokémon, y dentro de un
// tema el camino por nivel. Sin rutas a mano: un curso nuevo cae solo en su
// tema y su nivel. Puro: lo pinta js/aprender.js con lo que ya ha cargado.
import { escapeHtml } from './html.js'
import { icons } from './icons.js'
import { esPractica } from './guia-contenido.js'
import { pokemonDelTema } from './temas-pokemon.js'
import { artePokemonHtml } from './arte-pokemon.js'
import { textoDeCompletados } from './cursos-cifras.js'

// El color de cada mundo, por su Pokémon (los seis de temas-pokemon.js); un
// tema con otro Pokémon o sin él lleva el acento de la sección.
const COLOR_DEL_POKEMON = { 172: '#2fb47c', 201: '#4f9fd6', 52: '#e4b44a', 142: '#c98a5a', 132: '#f06c9b', 65: '#9b7bff' }
export const colorDelTema = (c) => COLOR_DEL_POKEMON[pokemonDelTema(c)] || 'var(--acento)'

export const NIVELES = [['beginner', 'Básico'], ['intermediate', 'Intermedio'], ['advanced', 'Avanzado']]
const ORDEN_NIVEL = Object.fromEntries(NIVELES.map(([k], i) => [k, i]))
const PESO_MEDALLA = { oro: 3, plata: 2, bronce: 1 }
// «Nuevo» dura dos semanas desde que se publica (y se va al hacerlo).
const DIAS_DE_NUEVO = 14
const NOMBRES_CORTOS = {
  'comprar, vender & mercado': 'Comprar y vender',
  '¿es real o fake?': '¿Real o fake?',
  'historia & curiosidades': 'Historia',
  'mazos & estrategia': 'Mazos y estrategia',
}
const corto = (nombre) => NOMBRES_CORTOS[String(nombre || '').trim().toLowerCase()] || nombre || ''
const n = (x, uno, varios) => `${x} ${x === 1 ? uno : varios}`

// Cada curso con lo que hace falta para pintarlo, y el orden del camino: por
// nivel, y dentro de un nivel por su orden en la colección y luego por fecha
// (lo antiguo antes: se construye de lo básico a lo nuevo).
export function cursosDe(guias, { progreso = {}, medallas = {}, ahora = Date.now() } = {}) {
  return guias
    .filter((g) => Array.isArray(g.blocks) && g.blocks.some(esPractica))
    .map((g) => {
      const medalla = medallas[g.id] || null
      const hecho = Boolean(medalla) || progreso[g.id]?.status === 'completed'
      const publicado = Date.parse(g.published_at || '') || 0
      return {
        g,
        preguntas: g.blocks.filter(esPractica).length,
        mins: Number(g.estimated_mins) || null,
        nivel: ORDEN_NIVEL[g.level] !== undefined ? g.level : null,
        medalla,
        hecho,
        nuevo: !hecho && publicado > 0 && ahora - publicado < DIAS_DE_NUEVO * 864e5,
      }
    })
    .sort((a, b) => {
      const na = ORDEN_NIVEL[a.nivel] ?? 9
      const nb = ORDEN_NIVEL[b.nivel] ?? 9
      if (na !== nb) return na - nb
      const oa = a.g.collection_order ?? Infinity
      const ob = b.g.collection_order ?? Infinity
      if (oa !== ob) return oa - ob
      return (Date.parse(a.g.published_at || '') || 0) - (Date.parse(b.g.published_at || '') || 0)
    })
}

// Lo que dice la banda en Cursos: cuántos, cuántos hechos y cuántos oros.
export function cifrasDeCursosPropias(cursos, conSesion) {
  const hechos = cursos.filter((c) => c.hecho).length
  const oros = cursos.filter((c) => c.medalla === 'oro').length
  return conSesion
    ? [[cursos.length, cursos.length === 1 ? 'curso' : 'cursos'], [hechos, hechos === 1 ? 'hecho' : 'hechos'], [oros, oros === 1 ? 'oro' : 'oros']]
    : [[cursos.length, cursos.length === 1 ? 'curso' : 'cursos']]
}

const portadaDe = (g, cat) => (g.cover_image ? `<img src="${escapeHtml(g.cover_image)}" alt="" loading="lazy" decoding="async" />` : cat && pokemonDelTema(cat) ? artePokemonHtml(pokemonDelTema(cat), 'cu-arte') : '')

// «Sigue»: el curso que llevas a medias (el último que empezaste).
export function seguirCursoHtml(cursos, progreso, categoriaDe) {
  const empezados = cursos
    .map((c) => ({ c, p: progreso[c.g.id] }))
    .filter(({ c, p }) => p && !c.hecho && p.status !== 'completed' && (p.current_block || 0) > 0)
    .sort((a, b) => new Date(b.p.started_at || 0) - new Date(a.p.started_at || 0))
  if (!empezados.length) return ''
  const { c, p } = empezados[0]
  const total = c.g.blocks.length
  const vas = Math.min(p.current_block, total)
  const pct = total ? Math.round((vas / total) * 100) : 0
  const cat = categoriaDe(c.g.category_id)
  return `<a class="ac-seguir" href="/curso.html?slug=${encodeURIComponent(c.g.slug)}" style="--c:${colorDelTema(cat)}">
    <span class="ac-seguir-portada">${portadaDe(c.g, cat)}</span>
    <span class="ac-seguir-texto"><span class="ac-rotulo">Sigue donde lo dejaste</span><b>${escapeHtml(c.g.title)}</b>
      <small>${escapeHtml(corto(cat?.name))}${cat ? ' · ' : ''}vas por la pantalla ${vas} de ${total}</small>
      <span class="ac-barra" aria-hidden="true"><i style="width:${pct}%"></i></span></span>
    <span class="ac-boton">Seguir</span>
  </a>`
}

// Los temas como mundos: su Pokémon, su color, un aro con lo hecho, los oros y
// lo nuevo. Solo los temas que ya tienen algún curso.
export function mundosHtml(categorias, cursos, conSesion) {
  const piezas = categorias.map((cat) => {
    const suyos = cursos.filter((c) => c.g.category_id === cat.id)
    if (!suyos.length) return ''
    const hechos = suyos.filter((c) => c.hecho).length
    const oros = suyos.filter((c) => c.medalla === 'oro').length
    const nuevos = suyos.filter((c) => c.nuevo).length
    const dex = pokemonDelTema(cat)
    const pct = Math.round((hechos / suyos.length) * 100)
    const sub = conSesion ? `${n(suyos.length, 'curso', 'cursos')} · ${hechos} ${hechos === 1 ? 'hecho' : 'hechos'}` : n(suyos.length, 'curso', 'cursos')
    return `<a class="ac-mundo" href="/aprender?ver=cursos&tema=${encodeURIComponent(cat.slug)}" data-ac-tema="${escapeHtml(cat.slug)}" style="--c:${colorDelTema(cat)};--p:${pct}">
      <span class="ac-mundo-escena">${dex ? artePokemonHtml(dex, 'ac-mundo-arte') : ''}
        ${conSesion ? `<span class="ac-aro" aria-hidden="true"><b>${hechos}/${suyos.length}</b></span>` : ''}
        ${oros ? `<span class="ac-oros" title="${n(oros, 'oro', 'oros')}"><i class="ac-med oro" aria-hidden="true"></i>${oros}</span>` : ''}
        ${nuevos ? `<span class="ac-nuevo">${nuevos === 1 ? 'Nuevo' : `${nuevos} nuevos`}</span>` : ''}</span>
      <span class="ac-mundo-texto"><b>${escapeHtml(corto(cat.name))}</b><small>${escapeHtml(sub)}</small></span>
    </a>`
  }).join('')
  return piezas ? `<div class="ac-mundos en-cascada">${piezas}</div>` : ''
}

// El que «te toca» en un tema: el primero sin hacer, en el orden del camino.
export const teTocaDe = (suyos) => suyos.find((c) => !c.hecho) || null

function bolaHtml(c, i, toca) {
  if (c.medalla) return `<span class="ac-bola ac-${c.medalla}" aria-hidden="true">${icons.star(22)}</span>`
  if (toca) return `<span class="ac-bola ac-toca" aria-hidden="true">${icons.arrowRight(22)}</span>`
  if (c.hecho) return `<span class="ac-bola ac-hecho" aria-hidden="true">${icons.check(22)}</span>`
  return `<span class="ac-bola" aria-hidden="true">${i}</span>`
}
const NOMBRE_MEDALLA = { oro: 'Oro', plata: 'Plata', bronce: 'Bronce' }
function chipDe(c, toca) {
  if (c.medalla) return `<span class="ac-chip ac-chip-${c.medalla}">${NOMBRE_MEDALLA[c.medalla]}</span>`
  if (toca) return '<span class="ac-chip ac-chip-toca">Te toca</span>'
  if (c.nuevo) return '<span class="ac-chip ac-chip-nuevo">Nuevo</span>'
  if (c.hecho) return '<span class="ac-chip">Hecho</span>'
  return ''
}
const datosDe = (c) => [n(c.preguntas, 'pregunta', 'preguntas'), c.mins ? `${c.mins} min` : ''].filter(Boolean).join(' · ')

// Dentro de un tema: su cabecera y el camino por nivel; en el PC, al lado, la
// ficha del curso elegido (`detalleHtml`).
export function temaHtml(cat, cursos, conSesion) {
  const suyos = cursos.filter((c) => c.g.category_id === cat.id)
  const toca = teTocaDe(suyos)
  const hechos = suyos.filter((c) => c.hecho).length
  const oros = suyos.filter((c) => c.medalla === 'oro').length
  const dex = pokemonDelTema(cat)
  let i = 0
  let tramo = undefined
  const camino = suyos.map((c) => {
    const cabeza = c.nivel !== tramo ? `<li class="ac-tramo">${escapeHtml(NIVELES.find(([k]) => k === c.nivel)?.[1] || 'Más cursos')}</li>` : ''
    tramo = c.nivel
    i++
    const esToca = conSesion && c === toca
    return `${cabeza}<li><a class="ac-nivel${esToca ? ' ac-aqui' : ''}" href="/curso.html?slug=${encodeURIComponent(c.g.slug)}" data-ac-curso="${escapeHtml(c.g.id)}">
      ${bolaHtml(c, i, esToca)}<span class="ac-nivel-texto"><b>${escapeHtml(c.g.title)}</b><small>${escapeHtml(datosDe(c))}</small>${chipDe(c, esToca)}</span></a></li>`
  }).join('')
  return `<div class="ac-tema" style="--c:${colorDelTema(cat)}">
    <div class="ac-tema-izq">
      <section class="ac-tema-cab">
        <button type="button" class="ac-volver" data-ac-volver>${icons.chevronLeft(16)} Cursos</button>
        <h2>${escapeHtml(corto(cat.name))}</h2>
        <div class="ac-tema-cifras">
          <span><b>${conSesion ? `${hechos} de ${suyos.length}` : suyos.length}</b>${conSesion ? 'hechos' : suyos.length === 1 ? 'curso' : 'cursos'}</span>
          ${conSesion ? `<span><b>${oros}</b>${oros === 1 ? 'oro' : 'oros'}</span>` : ''}
        </div>
        ${dex ? artePokemonHtml(dex, 'ac-tema-arte') : ''}
      </section>
      <ol class="ac-camino">${camino}</ol>
    </div>
    <aside class="ac-detalle" id="acDetalle" aria-live="polite"></aside>
  </div>`
}

// La ficha de un curso (en el PC, al lado del camino): portada, lo que dura,
// las tres medallas, cuántos lo han hecho y los dos botones.
export function detalleHtml(c, cat, cifra) {
  if (!c) return ''
  // Sin cifras (sin la migración 1585 o sin red), nada: nunca un «sé el primero» que no es verdad.
  const gente = cifra ? textoDeCompletados(cifra) : ''
  return `<div class="ac-detalle-portada">${portadaDe(c.g, cat)}</div>
    <div class="ac-detalle-info">
      ${chipDe(c, false)}
      <h3>${escapeHtml(c.g.title)}</h3>
      <div class="ac-datos"><span>${escapeHtml(n(c.preguntas, 'pregunta', 'preguntas'))}</span>${c.mins ? `<span>${c.mins} min</span>` : ''}${c.nivel ? `<span>${escapeHtml(NIVELES.find(([k]) => k === c.nivel)[1])}</span>` : ''}</div>
      <div class="ac-medallas" aria-label="Medallas que puedes sacar">
        <span><i class="ac-med bronce"></i><b>Bronce</b>la mitad</span><span><i class="ac-med plata"></i><b>Plata</b>8 de cada 10</span><span><i class="ac-med oro"></i><b>Oro</b>todas</span>
      </div>
      ${gente ? `<p class="ac-gente">${icons.users(15)} ${escapeHtml(gente)}</p>` : ''}
      <div class="ac-detalle-botones">
        <a class="btn-secondary" href="/guia/${encodeURIComponent(c.g.slug)}">${icons.bookOpen(16)} Leer la guía</a>
        <a class="btn-primary" href="/curso.html?slug=${encodeURIComponent(c.g.slug)}">${c.medalla ? 'Jugar otra vez' : 'Jugar'}</a>
      </div>
    </div>`
}

// Para comparar la mejor medalla (la del perfil usa medallero.js).
export const pesoDeMedalla = (m) => PESO_MEDALLA[m] || 0

// El curso de la semana (1590): arriba de Cursos, con su portada, el ×2 y los
// días que le quedan. Si ya lo has hecho, dice tu medalla en vez de «Jugar».
export function semanaHtml(c, cat, { cifra = null, dias = 7 } = {}) {
  if (!c) return ''
  const gente = cifra ? textoDeCompletados(cifra) : ''
  const datos = [n(c.preguntas, 'pregunta', 'preguntas'), c.mins ? `${c.mins} min` : '', gente, dias === 1 ? 'queda 1 día' : `quedan ${dias} días`].filter(Boolean).join(' · ')
  return `<a class="ac-semana" href="/curso.html?slug=${encodeURIComponent(c.g.slug)}" style="--c:${colorDelTema(cat)}">
    <span class="ac-semana-texto"><span class="ac-semana-chapa">${icons.zap(14)} Curso de la semana · ×2 XP</span>
      <b>${escapeHtml(c.g.title)}</b><small>${escapeHtml(datos)}</small>
      <span class="ac-semana-boton">${c.medalla ? `Tu medalla: ${NOMBRE_MEDALLA[c.medalla]} · Jugar otra vez` : 'Jugar'}</span></span>
    <span class="ac-semana-portada">${portadaDe(c.g, cat)}</span>
  </a>`
}
