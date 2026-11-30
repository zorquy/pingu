import { escapeHtml } from './app.js'
import { listConversations } from './messages.js'
import { resumenDeUltimo } from './mensajes-puro.js'
import { icons } from './icons.js'
import { anotarEnPestania } from './pestania.js'
import { esqueletoFilas } from './html.js'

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

// `session` la deja `renderNavMessages` (891): el resumen necesita saber si
// el último mensaje es tuyo («Tú: …»).
let session = null
function conversationItemHtml(c) {
  const name = c.otherProfile?.display_name || c.otherProfile?.username || 'Usuario'
  const snippet = c.lastMessage ? resumenDeUltimo(c.lastMessage, c.lastMessage.sender_id === session?.user?.id).texto.slice(0, 60) : ''
  return `
    <a class="nav-bell-item${c.unread ? ' unread' : ''}" href="/mensajes.html?c=${c.conversationId}">
      <span class="nav-bell-item-title">${escapeHtml(name)}</span>
      ${snippet ? `<span class="nav-bell-item-body">${escapeHtml(snippet)}</span>` : ''}
      ${c.lastMessage ? `<span class="nav-bell-item-date">${timeAgo(c.lastMessage.created_at)}</span>` : ''}
    </a>`
}

export async function renderNavMessages(sesion) {
  session = sesion
  const navRight = document.querySelector('.nav-right')
  const navUser = document.getElementById('nav-user')
  if (!navRight || !navUser || document.getElementById('navMsg')) return

  const wrap = document.createElement('div')
  wrap.className = 'nav-bell-wrap'
  wrap.id = 'navMsg'
  wrap.innerHTML = `
    <button type="button" class="nav-bell-btn" id="navMsgBtn" aria-label="Mensajes">
      ${icons.mail(19)}<span class="nav-bell-badge hidden" id="navMsgBadge">0</span>
    </button>
    <div class="nav-bell-dropdown hidden" id="navMsgDropdown">
      <div class="nav-bell-header">
        <strong>Conversaciones</strong>
        <a href="/mensajes.html">Ver todo…</a>
      </div>
      <div id="navMsgList">${esqueletoFilas(3)}</div>
      <div class="nav-bell-header" style="border-top:1px solid var(--border); border-bottom:none;">
        <a href="/mensajes.html?new=1" style="display:flex; align-items:center; gap:6px;">${icons.edit(14)} Iniciar una nueva conversación</a>
      </div>
    </div>`
  navRight.insertBefore(wrap, navUser)

  async function loadConversations() {
    return listConversations(session.user.id)
  }

  function updateBadge(list) {
    const unreadCount = list.filter((c) => c.unread).length
    const badge = document.getElementById('navMsgBadge')
    badge.textContent = unreadCount > 9 ? '9+' : String(unreadCount)
    badge.classList.toggle('hidden', unreadCount === 0)
    // Y el mismo número, al título de la pestaña: se ve sin estar aquí.
    anotarEnPestania('mensajes', unreadCount)
    window.dispatchEvent(new Event('pd-avisos'))
  }

  async function refresh() {
    const list = await loadConversations()
    updateBadge(list)
    const listEl = document.getElementById('navMsgList')
    const recent = list.slice(0, 8)
    listEl.innerHTML =
      recent.length === 0
        ? `<p class="empty-state" style="padding:16px;">No hay conversaciones recientes.</p>`
        : recent.map(conversationItemHtml).join('')
  }

  document.getElementById('navMsgBtn').addEventListener('click', async () => {
    const dropdown = document.getElementById('navMsgDropdown')
    const willShow = dropdown.classList.contains('hidden')
    dropdown.classList.toggle('hidden', !willShow)
    if (willShow) await refresh()
  })
  document.addEventListener('click', (e) => {
    if (!wrap.contains(e.target)) document.getElementById('navMsgDropdown')?.classList.add('hidden')
  })
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') document.getElementById('navMsgDropdown')?.classList.add('hidden')
  })

  let vistas = await loadConversations()
  updateBadge(vistas)
  // EL AVISO QUE BAJA (1503): quien te escribe desde Mensajes da un toque a tu
  // buzón (`buzon-<tú>`), y aquí se piden tus conversaciones a la base: si hay
  // un mensaje nuevo que no es tuyo y no tienes esa conversación abierta, baja
  // el aviso. Lo que se enseña sale de la base, nunca del toque.
  const yo = session.user.id
  let espera = null
  import('./vivo.js').then(({ difundir }) => difundir({
    tema: `buzon-${yo}`,
    evento: 'nuevo',
    alRecibir: () => {
      if (espera) return
      espera = setTimeout(async () => {
        espera = null
        const antes = new Map(vistas.map((c) => [c.conversationId, c.lastMessage?.id]))
        vistas = await loadConversations()
        updateBadge(vistas)
        const nueva = vistas.find((c) => c.unread && c.lastMessage && c.lastMessage.sender_id !== yo && antes.get(c.conversationId) !== c.lastMessage.id)
        const abierta = /^\/mensajes/.test(location.pathname) && new URLSearchParams(location.search).get('c') === String(nueva?.conversationId)
        if (!nueva || abierta) return
        const quien = nueva.otherProfile?.display_name || nueva.otherProfile?.username || 'Alguien'
        import('./aviso-baja.js')
          .then((m) => m.bajarAviso({ type: 'private_message', title: `${quien} te ha escrito`, body: resumenDeUltimo(nueva.lastMessage, false).texto.slice(0, 90), link: `/mensajes?c=${nueva.conversationId}` }))
          .catch(() => {})
      }, 600)
    },
  })).catch(() => {})
}
