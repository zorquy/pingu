// LA ENTRADA DE LA APP (tanda 1635; PINGU, 2026-12-22: «una entrada de app, no de web»).
// La primera vez que se abre sin cuenta, tres cartas y un botón: escanear la tuya. La
// cuenta se pide DESPUÉS, cuando ya hay algo que guardar. Vive en el marco (js/app-marco.js),
// encima de las pantallas, que siguen cargando debajo: al irse, Inicio ya está.
//
// Lo que se apunta sin cuenta va a la colección de este móvil (coleccion-local.js) y al
// entrar sube solo (coleccion-local-subir.js).
import { icons } from './icons.js'
import { escapeHtml } from './html.js'

const VISTA = 'pd-app-entrada'
const hayCuenta = (win) => { try { return Object.keys(win.localStorage).some((k) => /^sb-.*-auth-token$/.test(k)) } catch { return true } }
const leer = (win, k) => { try { return win.localStorage.getItem(k) } catch { return '1' } }

// Solo la primera vez, sin cuenta y sin nada apuntado. Quien abre la app desde un enlace
// o un atajo va a lo que ha pedido.
export function tocaLaEntrada(win = window) {
  return !leer(win, VISTA) && !hayCuenta(win) && !leer(win, 'pd-coleccion-local')
}

const GOOGLE = '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M22.6 12.2c0-.8-.1-1.5-.2-2.2H12v4.3h5.9a5 5 0 0 1-2.2 3.3v2.8h3.6c2.1-2 3.3-4.8 3.3-8.2z"/><path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.8c-1 .7-2.3 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.8A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.8 14.1a6.6 6.6 0 0 1 0-4.2V7.1H2.1a11 11 0 0 0 0 9.8l3.7-2.8z"/><path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.6l3.2-3.2A11 11 0 0 0 2.1 7.1l3.7 2.8C6.7 7.3 9.1 5.4 12 5.4z"/></svg>'

const abanico = (fotos) => `<div class="en-abanico" aria-hidden="true">${fotos.map((f) => `<img src="${escapeHtml(f)}" alt="" width="245" height="342">`).join('')}</div>`
const DE_CASA = ['swsh7-215', 'sv03-223', 'sv035-199'].map((x) => `/assets/app/entrada/${x}.webp`)

function capa(win, clase, html) {
  win.document.querySelector('.en')?.remove()
  const d = win.document.createElement('section')
  d.className = `en ${clase}`
  d.setAttribute('role', 'dialog')
  d.setAttribute('aria-modal', 'true')
  d.innerHTML = html
  win.document.body.append(d)
  d.querySelector('h1, h2')?.focus?.()
  return d
}
export function irse(d) {
  if (!d || d.classList.contains('en-se-va')) return
  d.classList.add('en-se-va')
  setTimeout(() => d.remove(), 320)
}

export function montarEntrada(marco, win = window) {
  if (!tocaLaEntrada(win)) return false
  const d = capa(win, 'en-primera', `${abanico(DE_CASA)}
    <div class="en-abajo">
      <h1 tabindex="-1">Tus cartas,<br>con lo que valen</h1>
      <p>Enfoca una y PokeDoc te dice cuál es y su precio de hoy.</p>
      <button type="button" class="en-boton en-oro" data-en="escanear">${icons.scan(22)}Escanear mi primera carta</button>
      <button type="button" class="en-llano" data-en="cuenta">Ya tengo cuenta</button>
      <button type="button" class="en-llano en-flojo" data-en="mirar">Solo mirar</button>
    </div>`)
  d.addEventListener('click', (e) => {
    const que = e.target.closest('[data-en]')?.dataset.en
    if (!que) return
    try { win.localStorage.setItem(VISTA, '1') } catch {}
    if (que === 'escanear') { marco.pedidoDeEscaner = { primera: true }; marco.abrir('/cartas?escanear=1') }
    if (que === 'cuenta') marco.abrir('/auth.html')
    irse(d)
  })
  return true
}

// «GUARDA TUS CARTAS»: al salir del escáner sin cuenta. `cartas`: [{ foto }], las que se
// acaban de apuntar. Quien dice «Ahora no» las sigue teniendo en este móvil.
export function pedirCuentaParaGuardar(marco, { cartas = [], cuantas = cartas.length } = {}, win = window) {
  if (hayCuenta(win) || !cuantas) return false
  const fotos = cartas.map((c) => c.foto).filter(Boolean).slice(0, 3)
  const d = capa(win, 'en-guardar', `${fotos.length ? abanico(fotos) : ''}
    <div class="en-abajo">
      <h2 tabindex="-1">Guarda ${cuantas === 1 ? 'tu carta' : `tus ${cuantas} cartas`}</h2>
      <p>Con una cuenta ${cuantas === 1 ? 'la' : 'las'} ves en el móvil y en el ordenador, y no se ${cuantas === 1 ? 'pierde' : 'pierden'}.</p>
      <label class="en-edad"><input type="checkbox"><span>Tengo 14 años o más y he leído la <a href="/privacidad" data-en="privacidad">Privacidad</a></span></label>
      <p class="en-falta" role="alert" hidden>Marca la casilla para seguir.</p>
      <button type="button" class="en-boton en-blanco" data-en="google">${GOOGLE}Continuar con Google</button>
      <button type="button" class="en-boton en-gris" data-en="email">${icons.mail(20)}Con mi email</button>
      <button type="button" class="en-llano" data-en="no">Ahora no</button>
    </div>`)
  const casilla = d.querySelector('.en-edad input')
  casilla.addEventListener('change', () => { d.querySelector('.en-falta').hidden = true })
  d.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-en]')
    const que = b?.dataset.en
    if (!que) return
    e.preventDefault()
    if (que === 'privacidad') { irse(d); return marco.abrir('/privacidad') }
    if (que === 'no') return irse(d)
    // El email va a la pantalla de registro, que ya pide la casilla.
    if (que === 'email') { irse(d); return marco.abrir('/auth.html?registro=1') }
    if (!casilla.checked) { d.querySelector('.en-falta').hidden = false; return casilla.focus() }
    b.disabled = true
    const [{ supabase }, { entrarConGoogleEnLaApp }] = await Promise.all([import('./supabase.js'), import('./app-nativa.js')])
    const { error } = await entrarConGoogleEnLaApp(supabase, { volver: '/mi-coleccion', win })
    b.disabled = false
    if (error) { const f = d.querySelector('.en-falta'); f.textContent = 'No se ha podido abrir Google. Prueba otra vez.'; f.hidden = false }
  })
  // Al volver de Google con la sesión puesta, sobra.
  const mirar = (e) => { if (e.key && /^sb-.*-auth-token$/.test(e.key) && e.newValue) { irse(d); win.removeEventListener('storage', mirar) } }
  win.addEventListener('storage', mirar)
  win.document.addEventListener('pd-con-sesion', () => irse(d), { once: true })
  return true
}
