// EL FORO EN LA APP SE ABRE POR LO RECIENTE (tanda 1633; PINGU eligió «lo reciente, con las
// salas al lado»). La web sigue abriendo por las salas. foro.js llama a esto al acabar de
// pintar su índice; aquí solo se añade la lista de temas y las cuatro vistas de arriba.
import { supabase } from './supabase.js'
import { escapeHtml } from './html.js'
import { haceCuanto, perfilesPorId, nombreDe, urlTema, firmaPokedoc, PERFIL_POKEDOC } from './foro-comun.js'
import { avatarSpan } from './foro-conversaciones.js'
import { estaSinLeer } from './foro-lecturas.js'
import { esqueletoFilas } from './html.js'

const VISTAS = [['', 'Recientes'], ['salas', 'Salas'], ['sigo', 'Siguiendo'], ['sin', 'Sin respuesta']]
const TOPE = 25

// Los temas de una vista, los últimos primero. Las salas que no se ven no salen.
export async function pedirTemas(vista, { foros, uid }) {
  let q = supabase.from('forum_threads').select('*').in('board_id', foros.map((f) => f.id)).order('last_post_at', { ascending: false }).limit(TOPE)
  if (vista === 'sin') q = q.eq('post_count', 1)
  if (vista === 'sigo') {
    const { data } = await supabase.from('forum_subscriptions').select('thread_id').eq('user_id', uid).limit(1000)
    if (!data?.length) return []
    q = q.in('id', data.map((x) => x.thread_id))
  }
  const { data, error } = await q
  if (error) throw error
  return data || []
}

export function filaHtml(t, { quien, sala, nuevo }) {
  const respuestas = Math.max(0, (t.post_count || 1) - 1)
  return `<a class="app-fila${nuevo ? ' app-fila-nueva' : ''}" href="${urlTema(t.id)}${nuevo ? '?nuevo=1' : ''}">
    ${avatarSpan(quien, 44)}
    <span class="app-fila-texto"><b>${nuevo ? '<span class="sr-only">Sin leer: </span>' : ''}${escapeHtml(t.title)}</b><small>${escapeHtml(nombreDe(quien))}${sala ? ` · ${escapeHtml(sala)}` : ''}</small></span>
    <span class="app-fila-lado"><time datetime="${escapeHtml(t.last_post_at || '')}">${escapeHtml(haceCuanto(t.last_post_at).replace(/^hace /, ''))}</time>${respuestas ? `<em aria-label="${respuestas} ${respuestas === 1 ? 'respuesta' : 'respuestas'}">${respuestas}</em>` : ''}</span></a>`
}

export function montarForoDeLaApp({ foros, sesion, marcasDe }) {
  const sitio = document.querySelector('.foro-columnas')
  if (!sitio) return
  const raiz = document.documentElement
  let caja = document.getElementById('appForo')
  if (!caja) {
    caja = document.createElement('section')
    caja.id = 'appForo'
    caja.innerHTML = `<div class="app-vistas" role="group" aria-label="Qué ver">${VISTAS.filter(([v]) => sesion || v !== 'sigo').map(([v, t]) => `<button type="button" class="chip-filtro" data-vista="${v}">${t}</button>`).join('')}</div><div id="appForoLista" aria-live="polite">${esqueletoFilas(7)}</div>`
    sitio.before(caja)
    caja.addEventListener('click', (e) => {
      const b = e.target.closest('[data-vista]')
      if (!b) return
      try { sessionStorage.setItem('pd-app-foro', b.dataset.vista) } catch {}
      ver(b.dataset.vista)
    })
  }
  const lista = document.getElementById('appForoLista')
  const salaDe = new Map(foros.map((f) => [f.id, f.name]))
  let turno = 0
  async function ver(vista) {
    const mio = ++turno
    caja.querySelectorAll('[data-vista]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.vista === vista)))
    raiz.classList.toggle('app-foro-salas', vista === 'salas')
    lista.hidden = vista === 'salas'
    if (vista === 'salas') return
    if (lista.dataset.de !== vista) lista.innerHTML = esqueletoFilas(7)
    lista.dataset.de = vista
    try {
      const temas = await pedirTemas(vista, { foros, uid: sesion?.user?.id })
      const quienDe = (t) => t.last_post_author_id || t.author_id
      const [perfiles, marcas] = await Promise.all([perfilesPorId(temas.map(quienDe)), marcasDe(temas.map((t) => t.id))])
      if (mio !== turno) return
      lista.innerHTML = temas.map((t) => filaHtml(t, { quien: firmaPokedoc(t, quienDe(t)) ? PERFIL_POKEDOC : perfiles[quienDe(t)], sala: salaDe.get(t.board_id), nuevo: estaSinLeer(t, marcas) })).join('')
        || `<p class="empty-state">${vista === 'sigo' ? 'Aún no sigues ningún tema. En un tema, toca «Seguir».' : 'No hay ninguno ahora mismo.'}</p>`
    } catch {
      if (mio === turno) lista.innerHTML = '<p class="empty-state">No se han podido cargar los temas. Tira hacia abajo para probar otra vez.</p>'
    }
  }
  let guardada = ''
  try { guardada = sessionStorage.getItem('pd-app-foro') || '' } catch {}
  ver(VISTAS.some(([v]) => v === guardada) && (sesion || guardada !== 'sigo') ? guardada : '')
}
