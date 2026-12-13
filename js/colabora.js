import { supabase } from './supabase.js'
import { getSession } from './app.js'
import { showToast } from './toast.js'
import { escapeHtml } from './html.js'
import { icons } from './icons.js'

const $ = (id) => document.getElementById(id)

const PUESTOS = [
  // 1573 (PINGU, «Creadores, segunda vuelta»): «Únete» de /creadores llega aquí
  // con `?quiere=creador`, y la solicitud dice que es un creador y sus redes.
  ['creador', 'Soy creador de contenido'],
  ['noticias', 'Escribir noticias'],
  ['guias', 'Escribir guías'],
  ['torneos', 'Organizar torneos'],
  ['foro', 'Echar una mano en el foro'],
  ['redes', 'Diseño y redes'],
  ['otra', 'Otra cosa'],
]

function pintarRoles() {
  const caja = $('colaboraRoles')
  if (!caja) return
  caja.innerHTML = PUESTOS.map(
    ([valor, texto]) =>
      `<label class="colabora-opcion"><input type="checkbox" value="${valor}" /> <span>${texto}</span></label>`
  ).join('')
}

function rolesElegidos() {
  return [...document.querySelectorAll('#colaboraRoles input:checked')].map((i) => i.value)
}

function ver(id, visible) {
  $(id)?.classList.toggle('hidden', !visible)
}

const URL_COLABORA = '/colabora'
// Las fichas se marcan tocándolas (1542): cada una marca su casilla del formulario, y abajo sale «Seguir con N».
function pintarElegidos() {
  const elegidos = new Set(rolesElegidos())
  for (const b of document.querySelectorAll('[data-apuntar]')) {
    const si = elegidos.has(b.dataset.apuntar)
    b.setAttribute('aria-pressed', String(si))
    b.textContent = si ? 'Apuntado' : b.dataset.apuntar === 'otra' ? 'Cuéntanos' : 'Apuntarme'
    b.closest('.colabora-puesto')?.classList.toggle('elegido', si)
  }
  // Un creador deja sus redes (y no tiene que escribirnos cinco líneas).
  $('colaboraRedesCampo')?.classList.toggle('hidden', !elegidos.has('creador'))
  const n = elegidos.size
  const seguir = $('colaboraSeguir')
  if (seguir) {
    seguir.hidden = !n
    seguir.querySelector('button').textContent = n === 1 ? 'Seguir con 1' : `Seguir con ${n}`
  }
}
function irAlFormulario() {
  const form = $('colaboraForm')
  form?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })
  form?.querySelector('select, input, textarea')?.focus({ preventScroll: true })
}
function apuntar(valor) {
  const casilla = document.querySelector(`#colaboraRoles input[value="${CSS.escape(valor)}"]`)
  const form = $('colaboraForm')
  if (casilla && form && !form.classList.contains('hidden')) {
    casilla.checked = !casilla.checked
    pintarElegidos()
    return
  }
  const destino = ['colaboraEntrar', 'colaboraYaEsta'].map($).find((x) => x && !x.classList.contains('hidden')) || $('colaboraFormTitulo')
  destino?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  const btn = $('colaboraEntrarBtn')
  if (btn && !$('colaboraEntrar')?.classList.contains('hidden')) btn.href = `/auth.html?volver=${encodeURIComponent(`${URL_COLABORA}?quiere=${valor}#colaboraFormTitulo`)}`
}

async function pintarSinRespuesta() {
  const caja = $('colaboraSinRespuesta')
  if (!caja) return
  const desde = new Date(Date.now() - 30 * 864e5).toISOString()
  const { data, error } = await supabase
    .from('forum_threads')
    .select('id, title')
    .lte('post_count', 1)
    .gte('created_at', desde)
    .order('created_at', { ascending: false })
    .limit(3)
  if (error || !data?.length) return
  caja.innerHTML = `<p class="colabora-vivo">${data.length === 1 ? 'Un tema espera respuesta' : 'Estos temas esperan respuesta'}:</p>
    <ul>${data.map((t) => `<li><a href="/tema/${encodeURIComponent(t.id)}">${escapeHtml(t.title)}</a></li>`).join('')}</ul>`
  caja.hidden = false
}

async function arrancar() {
  pintarRoles()
  for (const i of document.querySelectorAll('.colabora-ico[data-ico]')) i.innerHTML = icons[i.dataset.ico]?.(20) || ''
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-apuntar]')
    if (b) apuntar(b.dataset.apuntar)
    if (e.target.closest('[data-colabora-seguir]')) irAlFormulario()
  })
  $('colaboraRoles')?.addEventListener('change', pintarElegidos)
  void pintarSinRespuesta().catch(() => {})

  const session = await getSession()
  if (!session?.user) {
    const btn = $('colaboraEntrarBtn')
    if (btn) btn.href = `/auth.html?volver=${encodeURIComponent(URL_COLABORA)}`
    // Crear un torneo pide cuenta: al registro, y de vuelta al formulario.
    const crear = $('colaboraCrearTorneo')
    if (crear) crear.href = `/auth.html?registro=1&volver=${encodeURIComponent('/torneos.html?crear=1')}`
    ver('colaboraEntrar', true)
    return
  }

  const { data: mias } = await supabase
    .from('collab_applications')
    .select('id,status')
    .eq('user_id', session.user.id)
    .in('status', ['nueva', 'hablando'])
    .limit(1)
  if (mias?.length) {
    ver('colaboraYaEsta', true)
    return
  }

  ver('colaboraForm', true)
  // Lo que se eligió antes de entrar (`?quiere=`), ya marcado.
  const quiere = new URLSearchParams(location.search).get('quiere')
  if (quiere) document.querySelector(`#colaboraRoles input[value="${CSS.escape(quiere)}"]`)?.click()
  pintarElegidos()
  $('colaboraForm').addEventListener('submit', (e) => {
    e.preventDefault()
    enviar(session.user.id).catch(() => showToast('No se ha podido enviar. Inténtalo en un rato.'))
  })
}

async function enviar(userId) {
  const roles = rolesElegidos()
  const muestra = $('colaboraMuestra').value.trim()

  if (!roles.length) {
    showToast('Marca al menos una cosa que te gustaría llevar.')
    return
  }
  // La base admite hasta seis (`collab_applications_largos_check`).
  if (roles.length > 6) {
    showToast('Marca como mucho seis.')
    return
  }
  const creador = roles.includes('creador')
  const redes = ($('colaboraRedes')?.value || '').trim()
  if (creador && redes.length < 4) {
    showToast('Pega el enlace de al menos una de tus redes: es lo que miramos para darte el check.')
    $('colaboraRedes')?.focus()
    return
  }
  const soloCreador = creador && roles.length === 1
  if (!soloCreador && muestra.length < 40) {
    showToast('Escríbenos unas líneas tuyas: es lo que más nos dice de ti.')
    return
  }

  const boton = $('colaboraEnviar')
  boton.disabled = true
  const { error } = await supabase.from('collab_applications').insert({
    user_id: userId,
    roles,
    horas: $('colaboraHoras').value,
    experiencia: [creador ? `Redes: ${redes}` : '', $('colaboraExperiencia').value.trim()].filter(Boolean).join(' · ').slice(0, 600) || null,
    por_que: $('colaboraPorQue').value.trim() || null,
    muestra: muestra || null,
  })
  boton.disabled = false

  if (error) {
    if (/duplicate key|una_viva/i.test(error.message || '')) {
      ver('colaboraForm', false)
      ver('colaboraYaEsta', true)
      return
    }
    showToast(
      /collab_applications/.test(error.message || '')
        ? 'Esto todavía no está listo del todo. Escríbenos por el foro mientras tanto.'
        : 'No se ha podido enviar: ' + error.message
    )
    return
  }

  ver('colaboraForm', false)
  ver('colaboraGracias', true)
}

arrancar().catch(() => {})
