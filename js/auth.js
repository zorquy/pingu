import { supabase, vueltaConError } from './supabase.js'
import { uniqueUsername, passwordStrengthError, avatarStyle, getInitial } from './app.js'
import { escapeHtml } from './html.js'
import { showToast } from './toast.js'
import { friendlyAuthError } from './auth-errores.js'
import { llegadaDeCompartido } from './invitar-puro.js'
import { prepararTurnstile, conToken } from './turnstile.js'

const steps = {
  login: document.getElementById('stepLogin'),
  register: document.getElementById('stepRegister'),
  forgot: document.getElementById('stepForgot'),
}

function showStep(step) {
  Object.values(steps).forEach((el) => el?.classList.add('hidden'))
  steps[step]?.classList.remove('hidden')
}

if (new URLSearchParams(window.location.search).get('banned') === '1') {
  setError(steps.login, 'Esta cuenta ha sido suspendida. Si crees que es un error, contáctanos.')
}

if (new URLSearchParams(window.location.search).get('registro') === '1') {
  showStep('register')
}

if (vueltaConError || /[?&]vuelta=/.test(location.search)) {
  import('./auth-vuelta.js').then(({ vueltaDeEntrar, explicarVuelta }) => {
    const v = vueltaDeEntrar(vueltaConError, location.search)
    if (!v) return
    const t = `${v.codigo} ${v.error} ${v.texto}`.toLowerCase()
    const paso = /expired|invalid|already|exists/.test(t) ? 'login' : 'register'
    showStep(paso)
    const aviso = document.createElement('p')
    aviso.className = 'auth-vuelta'
    aviso.setAttribute('role', 'alert')
    aviso.textContent = explicarVuelta(v)
    steps[paso].querySelector('h2').after(aviso)
    const limpia = new URLSearchParams(location.search)
    limpia.delete('vuelta')
    history.replaceState(null, '', location.pathname + (limpia.size ? `?${limpia}` : ''))
    import('./error-log.js').then((m) => m.logClientError(`Vuelta de Supabase con fallo: ${[v.error, v.codigo, v.texto].filter(Boolean).join(' · ')}`)).catch(() => {})
  }).catch(() => {})
}

const padrinoDeLaDireccion = (() => {
  const p = new URLSearchParams(window.location.search).get('r')
  return p && /^[a-z0-9_-]{1,40}$/i.test(p) ? p : null
})()
try {
  if (padrinoDeLaDireccion) localStorage.setItem('pokedoc-referido', padrinoDeLaDireccion)
} catch {}

async function pintarPadrino(usuario) {
  showStep('register')
  const caja = document.getElementById('authPadrino')
  if (!caja) return
  try {
    const { data: p } = await supabase.from('user_profiles').select('id, username, display_name, avatar_url').eq('username', usuario).maybeSingle()
    if (!p) return
    const nombre = p.display_name || p.username
    caja.innerHTML = `<span class="auth-padrino-cara" style="${avatarStyle(p)}">${p.avatar_url ? '' : escapeHtml(getInitial(nombre))}</span>
      <p class="auth-padrino-t"><b>${escapeHtml(nombre)}</b> te invita a PokeDoc</p>
      <p class="auth-padrino-logro">Al crear tu cuenta, logro «Invitado de honor» · +25 XP</p>${compartidoHtml(p.username)}`
    caja.hidden = false
  } catch {}
}
function compartidoHtml(usuario) {
  const de = new URLSearchParams(window.location.search).get('de')
  const l = llegadaDeCompartido(usuario, de)
  if (!l) return ''
  return `<p class="auth-padrino-de">${escapeHtml(l.frase)}${l.reto ? ' · ¿Le ganas? Se juega sin cuenta.' : ''}</p>
      <a class="btn-secondary auth-padrino-ir" href="${escapeHtml(l.ruta)}">${escapeHtml(l.boton)}</a>`
}
if (padrinoDeLaDireccion) pintarPadrino(padrinoDeLaDireccion)

function setError(stepEl, message) {
  const errorEl = stepEl.querySelector('.auth-error')
  if (errorEl) errorEl.textContent = message || ''
}

function validEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

export function destinoTrasEntrar(bruto) {
  const v = String(bruto ?? '')
  if (!v.startsWith('/') || v.startsWith('//') || v.startsWith('/\\')) return '/'
  return v
}

async function afterAuth(userId) {
  const { data: profile } = await supabase
    .from('user_profiles')
    .select('username, onboarding_completed')
    .eq('id', userId)
    .single()

  if (profile?.onboarding_completed === false) {
    window.location.href = 'onboarding.html'
    return
  }
  const volver = new URLSearchParams(window.location.search).get('volver')
  if (!volver) {
    const { data: tipo } = await supabase.from('user_profiles').select('tipo').eq('id', userId).maybeSingle().then((r) => r, () => ({}))
    if (tipo?.tipo === 'tienda') {
      window.location.href = '/tienda'
      return
    }
  }
  window.location.href = destinoTrasEntrar(volver)
}

// El enlace del correo de confirmación va a la web de verdad. En la app del
// iPhone (1618) la página es capacitor://pokedoc.es, que fuera de la app no abre.
function origenPublico() {
  return window.location.protocol === 'capacitor:' ? 'https://pokedoc.es' : window.location.origin
}

async function signInWithGoogle(e) {
  const btn = e.currentTarget
  btn.disabled = true
  // En la app (1616) Google no deja entrar dentro: va por el navegador del sistema.
  const enApp = window.Capacitor?.isNativePlatform?.()
  const { error } = enApp ? await import('./app-nativa.js').then((m) => m.entrarConGoogleEnLaApp(supabase)) : await supabase.auth.signInWithOAuth({
    provider: 'google',
    // 1606: sin «select_account», Google entra solo con la última cuenta usada
    // (en la app instalada no hay forma de cambiarla) y quien tiene dos se queda atrapado.
    options: { redirectTo: `${window.location.origin}/index.html`, queryParams: { prompt: 'select_account' } },
  })
  btn.disabled = false
  if (error) {
    const stepEl = btn.closest('#stepLogin, #stepRegister')
    if (stepEl) setError(stepEl, friendlyAuthError(error))
    console.error('Google sign-in error:', error)
  }
}

document.getElementById('btnGoogleLogin')?.addEventListener('click', signInWithGoogle)
// Con Google también se pide la casilla de la edad (1312): la cuenta se crea igual.
const edadMarcada = () => document.getElementById('registerEdad')?.checked
const FALTA_EDAD = 'Para crear una cuenta tienes que tener 14 años o más. Marca la casilla de arriba.'
document.getElementById('btnGoogleRegister')?.addEventListener('click', (e) => {
  if (!edadMarcada()) {
    setError(steps.register, FALTA_EDAD)
    document.getElementById('registerEdad')?.focus()
    return
  }
  signInWithGoogle(e)
})

const humanos = {
  login: prepararTurnstile(supabase, document.getElementById('loginTurnstile')),
  register: prepararTurnstile(supabase, document.getElementById('registerTurnstile')),
  forgot: prepararTurnstile(supabase, document.getElementById('forgotTurnstile')),
}
async function tokenDe(paso) {
  const h = await humanos[paso]
  const t = await h.token()
  return { t, listo: () => h.reiniciar() }
}

// ── Navegación entre pasos ──
document.getElementById('btnGoToRegister')?.addEventListener('click', () => showStep('register'))
document.getElementById('btnGoToForgot')?.addEventListener('click', () => showStep('forgot'))
document.getElementById('btnGoToLogin1')?.addEventListener('click', () => showStep('login'))
document.getElementById('btnGoToLogin2')?.addEventListener('click', () => showStep('login'))

// ── Login ──
const btnLogin = document.getElementById('btnLogin')

const btnResendConfirmation = document.getElementById('btnResendConfirmation')

btnLogin?.addEventListener('click', async () => {
  const email = document.getElementById('loginEmail').value.trim()
  const password = document.getElementById('loginPassword').value
  setError(steps.login, '')
  btnResendConfirmation.classList.add('hidden')

  if (!validEmail(email) || !password) {
    setError(steps.login, 'Escribe tu email y contraseña.')
    return
  }

  btnLogin.disabled = true
  btnLogin.textContent = 'Entrando...'

  const humano = await tokenDe('login')
  const { data, error } = await supabase.auth.signInWithPassword({ email, password, options: conToken({}, humano.t) })
  humano.listo()

  btnLogin.disabled = false
  btnLogin.textContent = 'Entrar'

  if (error) {
    setError(steps.login, friendlyAuthError(error))
    if ((error.message || '').toLowerCase().includes('not confirmed')) {
      btnResendConfirmation.dataset.email = email
      btnResendConfirmation.classList.remove('hidden')
    }
    return
  }

  try {
    const { asegurarCodigo } = await import('./doble-factor.js')
    if (!(await asegurarCodigo(supabase, { titulo: 'Escribe tu código', texto: 'Tienes el doble factor puesto: abre tu app de códigos y escribe el de PokeDoc.' }))) {
      await supabase.auth.signOut()
      setError(steps.login, 'Sin el código no se puede entrar. Vuelve a probar cuando tengas tu app a mano.')
      return
    }
  } catch { /* sin el módulo, como antes */ }

  await ofrecerCancelarBorrado()
  await afterAuth(data.user.id)
})

btnResendConfirmation?.addEventListener('click', async () => {
  const email = btnResendConfirmation.dataset.email
  btnResendConfirmation.disabled = true
  const { error } = await supabase.auth.resend({
    type: 'signup',
    email,
    options: { emailRedirectTo: `${origenPublico()}/index.html` },
  })
  btnResendConfirmation.disabled = false
  showToast(error ? friendlyAuthError(error) : 'Te hemos reenviado el enlace de confirmación.', error ? 'error' : 'success')
})

async function ofrecerCancelarBorrado() {
  const { data, error } = await supabase.rpc('cuenta_borrado_pendiente')
  const r = !error && (Array.isArray(data) ? data[0] : data)
  if (!r?.borrar_at) return
  const cuando = new Date(r.borrar_at).toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })
  // La ventana tiene la forma de la del código (1307): su CSS va con ella.
  try { (await import('./doble-factor.js')).ponerCss() } catch { /* sin estilo, pero sale */ }
  await new Promise((listo) => {
    const d = document.createElement('dialog')
    d.className = 'df-dialogo'
    d.innerHTML = `<h2>Tu cuenta se borrará el ${escapeHtml(cuando)}</h2>
      <p>Lo pediste hace unos días. ¿Te quedas?</p>
      <div class="df-botones"><button type="button" class="btn-secondary" data-seguir>Seguir con el borrado</button><button type="button" class="btn-primary" data-cancelar>Cancelar el borrado</button></div>`
    document.body.append(d)
    const fin = () => { d.close(); d.remove(); listo() }
    d.querySelector('[data-seguir]').addEventListener('click', fin)
    d.querySelector('[data-cancelar]').addEventListener('click', async () => {
      const { error: e } = await supabase.rpc('cuenta_cancelar_borrado')
      showToast(e ? 'No se ha podido cancelar: ' + e.message : 'Cancelado. ¡Nos alegra que te quedes!', e ? 'error' : 'success')
      fin()
    })
    d.addEventListener('cancel', (e) => { e.preventDefault(); fin() })
    d.showModal()
  })
}

// ── Registro ──
const btnRegister = document.getElementById('btnRegister')

function showFakeRegisterSuccess() {
  setError(steps.register, '')
  steps.register.querySelector('h2').textContent = 'Revisa tu email'
  let aviso = steps.register.querySelector('.subtext')
  if (!aviso) {
    aviso = document.createElement('p')
    aviso.className = 'subtext'
    steps.register.querySelector('h2').after(aviso)
  }
  aviso.textContent = 'Te hemos enviado un enlace para confirmar tu cuenta. Ábrelo y luego inicia sesión.'
  for (const el of steps.register.querySelectorAll('.auth-ventajas, .auth-o')) el.classList.add('hidden')
  document.getElementById('registerName').closest('.form-group').classList.add('hidden')
  document.getElementById('registerEmail').closest('.form-group').classList.add('hidden')
  document.getElementById('registerPassword').closest('.form-group').classList.add('hidden')
  btnRegister.classList.add('hidden')
  document.getElementById('btnGoogleRegister').classList.add('hidden')
}

btnRegister?.addEventListener('click', async () => {
  const name = document.getElementById('registerName').value.trim()
  const email = document.getElementById('registerEmail').value.trim()
  const password = document.getElementById('registerPassword').value
  setError(steps.register, '')

  if (!edadMarcada()) {
    setError(steps.register, FALTA_EDAD)
    return
  }
  if (name.length < 2) {
    setError(steps.register, 'Escribe tu nombre.')
    return
  }
  if (!validEmail(email)) {
    setError(steps.register, 'Revisa que el email sea correcto.')
    return
  }
  const pwError = passwordStrengthError(password)
  if (pwError) {
    setError(steps.register, pwError)
    return
  }

  if (document.getElementById('registerWebsite')?.value) {
    showFakeRegisterSuccess()
    return
  }

  btnRegister.disabled = true
  btnRegister.textContent = 'Creando cuenta...'

  const humano = await tokenDe('register')
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: conToken({ emailRedirectTo: `${origenPublico()}/index.html`, data: { edad_14_aceptada: new Date().toISOString() } }, humano.t),
  })
  humano.listo()

  btnRegister.disabled = false
  btnRegister.textContent = 'Crear cuenta →'

  if (error) {
    console.error('Registro:', error.name, error.status, error.message)
    setError(steps.register, friendlyAuthError(error))
    return
  }

  if (!data.session) {
    showFakeRegisterSuccess()
    return
  }

  const username = await uniqueUsername(name, data.user.id)
  const { error: profileError } = await supabase.from('user_profiles').upsert({
    id: data.user.id,
    username,
    display_name: name,
    onboarding_completed: false,
  })

  if (profileError) {
    setError(steps.register, friendlyAuthError(profileError))
    return
  }

  window.location.href = 'onboarding.html'
})

// ── Recuperar contraseña ──
const btnSendReset = document.getElementById('btnSendReset')

btnSendReset?.addEventListener('click', async () => {
  const email = document.getElementById('forgotEmail').value.trim()
  setError(steps.forgot, '')

  if (!validEmail(email)) {
    setError(steps.forgot, 'Revisa que el email sea correcto.')
    return
  }

  btnSendReset.disabled = true
  btnSendReset.textContent = 'Enviando...'

  const humano = await tokenDe('forgot')
  const { error } = await supabase.auth.resetPasswordForEmail(email, conToken({
    redirectTo: `${window.location.origin}/reset-password.html`,
  }, humano.t))
  humano.listo()

  btnSendReset.disabled = false
  btnSendReset.textContent = 'Enviar enlace'

  if (error) {
    setError(steps.forgot, friendlyAuthError(error))
    return
  }

  document.getElementById('forgotSuccess').classList.remove('hidden')
})
