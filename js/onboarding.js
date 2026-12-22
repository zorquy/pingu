import { supabase } from './supabase.js'
import { requireAuth, uniqueUsername, suggestedNameFromSession } from './app.js'
import { icons } from './icons.js'

const $ = (id) => document.getElementById(id)
const elegido = new Set()

try {
  const tienda = localStorage.getItem('pd-alta-tienda')
  if (tienda && /^[0-9a-f-]{36}$/i.test(tienda)) location.replace(`/alta-tienda?i=${tienda}`)
} catch {}

const ORDEN = ['coleccionar', 'jugar', 'aprender']

function goToStep(n) {
  document.querySelectorAll('.onb-step').forEach((s) => s.classList.remove('active'))
  $(`onbStep${n}`).classList.add('active')
  document.querySelectorAll('.onb-paso').forEach((p) => {
    const suyo = Number(p.dataset.paso)
    p.classList.toggle('activo', suyo === n)
    p.classList.toggle('hecho', suyo < n)
  })
  $('onbStep1').classList.toggle('active', n === 1)
}

function ordenarAcciones() {
  const caja = $('onbAcciones')
  const primera = ORDEN.find((o) => elegido.has(o)) || ORDEN[0]
  const botones = [...caja.querySelectorAll('.onb-accion')]
  botones.sort((a, b) => (a.dataset.para === primera ? -1 : b.dataset.para === primera ? 1 : 0))
  for (const b of botones) {
    b.classList.toggle('recomendada', b.dataset.para === primera)
    caja.appendChild(b)
  }
}

async function guardarPerfil(session, name) {
  const username = await uniqueUsername(name, session.user.id)
  const { error } = await supabase.from('user_profiles').upsert({
    id: session.user.id,
    username,
    display_name: name,
    interests: [...elegido],
    recommended_path: null,
    onboarding_completed: true,
  })
  if (error) throw error
  await apuntarPadrino(session)
}

async function apuntarPadrino(session) {
  let padrino = null
  try {
    padrino = localStorage.getItem('pokedoc-referido')
  } catch {}
  if (!padrino) return
  try {
    localStorage.removeItem('pokedoc-referido')
    const { data: quien } = await supabase
      .from('user_profiles')
      .select('id')
      .ilike('username', padrino)
      .neq('id', session.user.id)
      .maybeSingle()
    if (!quien?.id) return
    // Quién te invitó es privado desde la 1306: se pone por su función.
    const { ponerPadrino } = await import('./perfil-privado.js')
    if (await ponerPadrino(supabase, session.user.id, quien.id)) {
      const { checkAchievements } = await import('./gamification.js')
      await checkAchievements(session.user.id).catch(() => {})
    }
  } catch {
    // Sin migración de referidos, o sin red: el registro sigue igual.
  }
}

async function init() {
  for (const el of document.querySelectorAll('[data-icono]')) el.innerHTML = icons[el.dataset.icono]?.(20) || ''
  const session = await requireAuth()
  if (!session) return

  const { data: profile } = await supabase.from('user_profiles').select('display_name, username').eq('id', session.user.id).maybeSingle()
  const nameInput = $('onbNameInput')
  nameInput.value = profile?.display_name || profile?.username || suggestedNameFromSession(session)

  $('btnStep1Next').addEventListener('click', () => goToStep(2))
  // En la app (1656) la bienvenida ya fue la de la entrada: se empieza por tu nombre.
  if (document.documentElement.classList.contains('en-app')) {
    goToStep(2)
    for (const id of ['btnStep2Next', 'btnStep3Next']) $(id).textContent = 'Siguiente'
    document.querySelector('.onb-luego').textContent = 'Ahora no'
  }

  const btn2 = $('btnStep2Next')
  btn2.disabled = nameInput.value.trim().length < 2
  nameInput.addEventListener('input', () => {
    btn2.disabled = nameInput.value.trim().length < 2
  })
  btn2.addEventListener('click', () => goToStep(3))

  $('onbQue').addEventListener('click', (e) => {
    const b = e.target.closest('.onb-option-card')
    if (!b) return
    const v = b.dataset.value
    if (elegido.has(v)) elegido.delete(v)
    else elegido.add(v)
    b.setAttribute('aria-pressed', String(elegido.has(v)))
    $('btnStep3Next').disabled = elegido.size === 0
  })
  $('btnStep3Next').addEventListener('click', () => {
    ordenarAcciones()
    goToStep(4)
  })

  // Cualquier salida guarda el perfil y se va adonde diga el botón.
  let saliendo = false
  $('onbStep4').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-ir]')
    if (!b || saliendo) return
    saliendo = true
    for (const x of $('onbStep4').querySelectorAll('[data-ir]')) x.disabled = true
    try {
      await guardarPerfil(session, nameInput.value.trim())
      window.location.href = b.dataset.ir
    } catch {
      const { showToast } = await import('./toast.js')
      showToast('No hemos podido guardar tu perfil. Inténtalo otra vez.')
      saliendo = false
      for (const x of $('onbStep4').querySelectorAll('[data-ir]')) x.disabled = false
    }
  })
}

init()
