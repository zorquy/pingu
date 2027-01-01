import { escapeHtml } from './html.js'
import { hojaInyectada } from './hoja.js'
import { seccionDeAviso } from './numeros-seccion.js'

const POR_TIPO = new Set(['new_follower'])
// Cada post quitado va suelto (1602): juntos, el segundo perdería su porqué.
const SUELTOS = new Set(['creador_post_quitado', 'album_foto_quitada'])

// El cuerpo del aviso de un post quitado (1602): el porqué y, en la línea de abajo, la
// nota del equipo, que se pinta como cita. Lo usa también la vista previa del equipo.
export function cuerpoDeQuitadoHtml(body) {
  const [texto, ...nota] = String(body || '').split('\n')
  const cita = nota.join(' ').trim()
  return `${escapeHtml(texto)}${cita ? `<span class="av-cita">${escapeHtml(cita)} — Equipo PokeDoc</span>` : ''}`
}

const TITULOS = {
  guide_comment: (n) => `${n} comentarios nuevos en tu guía`,
  comment_reply: (n) => `${n} respuestas a tu comentario`,
  guide_rating: (n) => `${n} valoraciones nuevas en tu guía`,
  guide_helpful: (n, link) => (/^\/noticias\//.test(link || '') ? `A ${n} personas les ha gustado tu noticia` : `A ${n} personas les ha servido tu guía`),
  guide_suggestion: (n) => `${n} correcciones sugeridas en tu guía`,
  forum_reply: (n) => `${n} mensajes nuevos para ti en este tema`,
  forum_mention: (n) => `Te han mencionado ${n} veces en este tema`,
  forum_reaction: (n) => `${n} reacciones a tu mensaje`,
  new_follower: (n) => `Te siguen ${n} personas nuevas`,
  trade_match: (n) => `${n} personas dan cartas que buscas`,
  trade_match_seguido: (n) => `${n} personas que sigues dan cartas que buscas`,
  trade_busca: (n) => `${n} personas buscan cartas que das`,
  torneo_partida: (n) => `${n} avisos de tu partida`,
}

const tituloDeUno = (g) =>
  g.tipo === 'guide_helpful' && /^\/noticias\//.test(g.link || '') && /servido tu guía/.test(g.titulos[0] || '') ? 'A alguien le ha gustado tu noticia' : g.titulos[0]

const sinAncla = (link) => String(link || '').split('#')[0]

const DIA = 86_400_000
const medianoche = (t) => {
  const d = new Date(t)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']
export function tramoDe(iso, ahora = Date.now(), { meses = false } = {}) {
  const hoy = medianoche(ahora)
  const t = new Date(iso).getTime()
  if (t >= hoy) return 'Hoy'
  if (t >= hoy - DIA) return 'Ayer'
  if (t >= hoy - 6 * DIA) return 'Esta semana'
  if (!meses) return 'Antes'
  const d = new Date(t)
  return d.getFullYear() === new Date(ahora).getFullYear() ? MESES[d.getMonth()] : `${MESES[d.getMonth()]} de ${d.getFullYear()}`
}

export const TRAMOS = ['Hoy', 'Ayer', 'Esta semana', 'Antes']

export function agruparAvisos(lista, ahora = Date.now(), { porTramo = false, meses = false } = {}) {
  const grupos = new Map()
  for (const a of lista || []) {
    const base = SUELTOS.has(a.type) ? `${a.type}|${a.id}` : POR_TIPO.has(a.type) ? a.type : `${a.type}|${a.type === 'forum_reaction' ? a.link || '' : sinAncla(a.link)}`
    const clave = porTramo ? `${tramoDe(a.created_at, ahora, { meses })}|${base}` : base
    const g = grupos.get(clave)
    if (g) {
      g.ids.push(a.id)
      g.titulos.push(a.title)
      if (a.link) g.link = a.link
      if (!a.read_at) g.leido = false
      continue
    }
    grupos.set(clave, { ids: [a.id], tipo: a.type, link: a.link || null, titulos: [a.title], cuerpo: a.body || null, fecha: a.created_at, leido: Boolean(a.read_at) })
  }
  const salida = new Map(TRAMOS.map((tramo) => [tramo, { tramo, grupos: [] }]))
  for (const g of grupos.values()) {
    const n = g.ids.length
    const juntoPorTipo = POR_TIPO.has(g.tipo) && n > 1
    const titulo = n === 1 ? tituloDeUno(g) : TITULOS[g.tipo]?.(n, g.link) || `${g.titulos[0]} (y ${n - 1} más)`
    const link = juntoPorTipo ? '/perfil.html' : g.link
    const tramo = tramoDe(g.fecha, ahora, { meses })
    if (!salida.has(tramo)) salida.set(tramo, { tramo, grupos: [] })
    salida.get(tramo).grupos.push({ ids: g.ids, tipo: g.tipo, link, titulo, cuerpo: juntoPorTipo ? null : g.cuerpo, fecha: g.fecha, n, leido: g.leido })
  }
  return [...salida.values()].filter((t) => t.grupos.length)
}

function timeAgo(iso) {
  const diffMs = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diffMs / 60000)
  if (mins < 1) return 'ahora mismo'
  if (mins < 60) return `hace ${mins} min`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `hace ${hours} h`
  const days = Math.floor(hours / 24)
  if (days < 7) return `hace ${days} d`
  return new Date(iso).toLocaleDateString('es-ES')
}

const LLAVE_DE_SECCION = { Comunidad: 'comunidad', Jugar: 'jugar', 'Colección': 'cartas', Mensajes: 'mensajes' }
const etiquetaDeSeccion = (tipo) => {
  const s = seccionDeAviso(tipo)
  return s ? ` <span class="nav-bell-seccion" data-seccion="${LLAVE_DE_SECCION[s]}">${escapeHtml(s)}</span>` : ''
}

// Una fila es un GRUPO: al pulsarla se marcan leídos todos los suyos.
function filaDeGrupo(g) {
  return `
    <a class="nav-bell-item${g.leido ? '' : ' unread'}" href="${escapeHtml(g.link || '#')}" data-notif-id="${escapeHtml(g.ids[0])}" data-notif-ids="${escapeHtml(g.ids.join(','))}" data-tipo="${escapeHtml(g.tipo || '')}" data-n="${g.n}">
      <span class="nav-bell-item-title">${escapeHtml(g.titulo)}${g.n > 1 ? ` <span class="nav-bell-cuenta">${g.n}</span>` : ''}${etiquetaDeSeccion(g.tipo)}</span>
      ${g.cuerpo ? `<span class="nav-bell-item-body">${g.tipo === 'creador_post_quitado' ? cuerpoDeQuitadoHtml(g.cuerpo) : escapeHtml(g.cuerpo)}</span>` : ''}
      <span class="nav-bell-item-date">${timeAgo(g.fecha)}</span>
    </a>`
}

export function bloquesDeAvisos(lista) {
  const paraTi = (lista || []).filter((a) => !seccionDeAviso(a?.type))
  const enSecciones = (lista || []).filter((a) => seccionDeAviso(a?.type))
  return { paraTi, enSecciones }
}

export const tramosHtml = (lista, opciones = {}) =>
  agruparAvisos(lista, Date.now(), opciones)
    .map((t) => `<p class="nav-bell-tramo">${escapeHtml(t.tramo)}</p>${t.grupos.map(filaDeGrupo).join('')}`)
    .join('')

export function listaDeAvisos(lista) {
  if (!lista?.length) return `<p class="empty-state" style="padding:16px;">Estás al día. No tienes avisos sin leer.</p>`
  hojaInyectada('css/avisos.css')
  const { paraTi, enSecciones } = bloquesDeAvisos(lista)
  if (!paraTi.length || !enSecciones.length) return tramosHtml(lista)
  return `<p class="nav-bell-bloque">Para ti</p>${tramosHtml(paraTi)}<p class="nav-bell-bloque">En tus secciones</p>${tramosHtml(enSecciones)}`
}
