// AJUSTES, EN LA APP (tanda 1635): como los del móvil. Tú arriba, los apartados en grupos
// con su icono de color y lo que tienes puesto a la derecha, y lo que solo existe en la app
// (el icono, el candado). Los apartados y lo que hacen son los de js/ajustes.js.
import { icons } from './icons.js'
import { escapeHtml } from './html.js'
import { showToast } from './toast.js'
import { avatarStyle, getInitial, signOut } from './app.js'
import { KOFI, DIBUJOS } from './barra-lateral.js'
import { sePuede, pedir } from './app-cerrojo.js'

const marco = () => { try { return window.parent.PokeDocMarco || null } catch { return null } }
const pd = () => window.Capacitor?.Plugins?.PokeDoc

// Avisos (1655): qué lleva cada sección, en una frase, con su icono.
export const DE_QUE_AVISA = {
  __proto__: null,
  mensajes: ['mail', 'rosa', 'Te escriben o te nombran'], foro: ['messageSquare', 'morado', 'Te responden o te citan'], guias: ['bookOpen', 'verde', 'Comentan la tuya o se publica'],
  gente: ['users', 'azul', 'Te siguen, y lo nuevo de quien sigues'], torneos: ['trophy', 'naranja', 'Tu ronda y tu mesa'],
  tuyo: ['trendingUp', 'verde', 'Suben, bajan, te faltan pocas y tus retos'],
  cambios: ['arrowLeftRight', 'oro', 'Alguien da una que buscas'], pokedoc: ['sparkles', 'rojo', 'Novedades y tus logros'],
}
// La pantalla de Avisos: primero por dónde y luego de qué.
export function vestirAvisos(panel) {
  panel.classList.add('aja-avisos')
  panel.querySelector('h2').textContent = '¿Dónde te avisamos?'
  const seg = panel.querySelector('.aj-canales')
  if (!panel.querySelector('.aja-deque')) seg.insertAdjacentHTML('afterend', '<h3 class="aja-deque">¿De qué?</h3>')
  const movil = seg.querySelector('[data-canal="push"] svg')
  if (movil && !movil.dataset.movil) movil.outerHTML = '<svg data-movil="1" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="2" width="12" height="20" rx="3"/><path d="M11 18h2"/></svg>'
  const frase = panel.querySelector('.aja-deque')
  const canal = seg.querySelector('[aria-pressed="true"]')?.dataset.canal
  frase.hidden = canal === 'push'
  for (const g of panel.querySelectorAll('.aj-grupo')) {
    const b = g.querySelector('.aj-grupo-abrir')
    const [icono, color, que] = DE_QUE_AVISA[b.dataset.abrir] || ['bell', 'gris', '']
    if (b.querySelector('.aja-ico')) continue
    b.insertAdjacentHTML('afterbegin', `<i class="aja-ico aja-${color}">${(icons[icono] || icons.bell)(18)}</i>`)
    if (que) b.querySelector('small').dataset.que = que
  }
}
// ENVÍO Y PAGOS (1660): tres filas con lo que hay puesto, y cada una se abre al tocarla. Los
// formularios son los de siempre (ajustes.js); aquí se enseñan de uno en uno.
const PAGOS = [
  { id: 'direccion', icono: 'package', color: 'naranja', nombre: 'Dirección', sin: 'Para que te manden cartas', campo: '[data-dir="calle"]' },
  { id: 'bizum', icono: 'smartphone', color: 'verde', nombre: 'Bizum', sin: 'Para cobrar en España', campo: '[data-cobro-ajuste="bizum"]' },
  { id: 'paypal', icono: 'mail', color: 'azul', nombre: 'PayPal', sin: 'Para cobrar desde fuera', campo: '[data-cobro-ajuste="paypal"]' },
]
export const taparTelefono = (t) => { const n = String(t).replace(/\D/g, ''); return n.length >= 6 ? `${n.slice(0, 3)} ··· ·${n.slice(-2)}` : String(t) }
export function vestirEnvio(panel) {
  const dir = panel.querySelector('#ajDireccion')
  const cobro = panel.querySelector('#ajCobro')
  if (!dir || !cobro) return
  panel.classList.add('aja-envio')
  panel.querySelector('h2').insertAdjacentHTML('afterend', '<p class="aja-envio-que">Sale ya puesto al cerrar un trato. Solo lo ve quien te manda cartas o te paga.</p><div class="aja-envio-filas"></div>')
  const filas = panel.querySelector('.aja-envio-filas')
  const v = (s) => panel.querySelector(s)?.value.trim() || ''
  // Lo guardado, no lo que se está escribiendo.
  const guardado = {}
  const leer = () => {
    if (panel.querySelector('#ajDirForm')) guardado.direccion = v('[data-dir="calle"]') ? [`${v('[data-dir="nombre"]')} · ${v('[data-dir="calle"]')}`, `${v('[data-dir="cp"]')} ${v('[data-dir="ciudad"]')}`.trim()] : null
    if (panel.querySelector('#ajCobroForm')) { guardado.bizum = v('[data-cobro-ajuste="bizum"]') ? [taparTelefono(v('[data-cobro-ajuste="bizum"]'))] : null; guardado.paypal = v('[data-cobro-ajuste="paypal"]') ? [v('[data-cobro-ajuste="paypal"]')] : null }
  }
  const pintar = () => {
    const abierta = panel.dataset.abre || ''
    filas.innerHTML = PAGOS.map((p) => {
      const g = guardado[p.id]
      return `<button type="button" class="aja-envio-fila" data-pago="${p.id}" aria-expanded="${abierta === p.id}"><i class="aja-ico aja-${p.color}">${(icons[p.icono] || icons.mail)(20)}</i><span><b>${p.nombre}</b>${(g || [p.sin]).map((t) => `<small>${escapeHtml(t)}</small>`).join('')}</span><em>${abierta === p.id ? 'Cerrar' : g ? 'Cambiar' : 'Añadir'}</em></button>`
    }).join('')
    // El formulario, justo debajo de la fila que lo abre.
    for (const [id, caja] of [['direccion', dir], [abierta === 'paypal' ? 'paypal' : 'bizum', cobro]]) {
      const si = abierta === id
      caja.hidden = !si
      if (si) { filas.querySelector(`[data-pago="${id}"]`).after(caja); caja.dataset.solo = id } else if (caja.parentElement === filas) filas.after(caja)
    }
  }
  filas.addEventListener('click', (e) => {
    const b = e.target.closest('[data-pago]')
    if (!b) return
    panel.dataset.abre = panel.dataset.abre === b.dataset.pago ? '' : b.dataset.pago
    pintar()
    const p = PAGOS.find((x) => x.id === panel.dataset.abre)
    if (p) panel.querySelector(p.campo)?.focus({ preventScroll: true })
  })
  // Al guardar, la fila dice lo nuevo y se cierra. (La dirección repinta su formulario; el cobro, no.)
  const alGuardar = () => { panel.dataset.abre = ''; leer(); pintar() }
  let puesta = null
  new MutationObserver(() => {
    const f = panel.querySelector('#ajDirForm')
    if (!f || f === puesta) return
    const otra = Boolean(puesta)
    puesta = f
    if (otra) alGuardar(); else { leer(); pintar() }
  }).observe(dir, { childList: true })
  new MutationObserver(() => { leer(); pintar() }).observe(cobro, { childList: true })
  panel.addEventListener('pd-cobro-guardado', alGuardar)
  pintar()
}
export const GRUPOS = [
  { filas: [['avisos', 'rojo'], ['privacidad', 'azul'], ['seguridad', 'verde']] },
  { nombre: 'Esta app', filas: [['apariencia', 'morado'], ['icono', 'oro'], ['candado', 'gris']] },
  { nombre: 'Lo tuyo', filas: [['direccion', 'naranja'], ['datos', 'azul'], ['calendario', 'rojo']] },
  { filas: [['invitar', 'rosa'], ['apoyar', 'naranja'], ['acerca', 'gris']] },
]
export const ICONOS = [['pokedoc', 'PokeDoc'], ['fuego', 'Fuego'], ['agua', 'Agua'], ['planta', 'Planta'], ['rayo', 'Rayo'], ['psiquico', 'Psíquico'], ['lucha', 'Lucha'], ['oscura', 'Oscura'], ['metal', 'Metal']]
const nombreDeIcono = (id) => ICONOS.find(([x]) => x === id)?.[1] || 'PokeDoc'

let iconoPuesto = null
const tema = () => { let t = ''; try { t = localStorage.getItem('pokedoc-theme') || '' } catch {} return t === 'dark' ? 'Oscuro' : t === 'light' ? 'Claro' : 'El del móvil' }

export function pintarGrupos(lista, { apartados, perfil }) {
  const de = (id) => apartados.find((a) => a.id === id)
  const nombre = perfil?.display_name || perfil?.username || 'Tu cuenta'
  const valor = { apariencia: tema(), icono: nombreDeIcono(iconoPuesto), privacidad: perfil?.coleccion_publica === false ? 'Colección privada' : '' }
  const fila = ([id, color]) => {
    if (id === 'candado') return `<label class="aja-fila" id="ajaCandado" hidden><i class="aja-ico aja-${color}">${icons.lock(18)}</i><span>Pedir la huella<small>Para ver lo que vale tu colección</small></span><input type="checkbox" role="switch"></label>`
    if (id === 'apoyar') return `<a class="aja-fila" href="${KOFI}" target="_blank" rel="noopener"><i class="aja-ico aja-${color}">${DIBUJOS.taza(18)}</i><span>Apoyar PokeDoc</span></a>`
    const a = de(id)
    if (!a) return ''
    return `<a class="aja-fila" href="/ajustes?ver=${id}" data-ver="${id}"><i class="aja-ico aja-${color}">${icons[a.icono]?.(18) || ''}</i><span>${escapeHtml(a.nombre)}</span>${valor[id] ? `<em data-valor="${id}">${escapeHtml(valor[id])}</em>` : `<em data-valor="${id}"></em>`}${icons.chevronRight(17)}</a>`
  }
  lista.innerHTML = `
    <a class="aja-tu" href="/ajustes?ver=cuenta" data-ver="cuenta"><span class="aja-cara" style="${avatarStyle(perfil || {})}">${perfil?.avatar_url ? '' : escapeHtml(getInitial(nombre))}</span><span><b>${escapeHtml(nombre)}</b><small>Correo, contraseña y cumpleaños</small></span>${icons.chevronRight(17)}</a>
    ${GRUPOS.map((g) => `${g.nombre ? `<h2 class="aja-grupo-nombre">${g.nombre}</h2>` : ''}<div class="aja-grupo">${g.filas.map(fila).join('')}</div>`).join('')}
    <div class="aja-grupo"><button type="button" class="aja-fila aja-salir">Cerrar sesión</button></div>
    <a class="aja-borrar" href="/ajustes?ver=borrar" data-ver="borrar">Borrar mi cuenta</a>`
  lista.querySelector('.aja-salir').addEventListener('click', () => void signOut())
  if (!iconoPuesto) void pd()?.icono?.().then((r) => {
    iconoPuesto = r?.nombre || 'pokedoc'
    const e = lista.querySelector('[data-valor="icono"]')
    if (e) e.textContent = nombreDeIcono(iconoPuesto)
  }).catch(() => {})
  void montarCandado(lista.querySelector('#ajaCandado'))
}

async function montarCandado(fila) {
  const c = marco()?.cerrojo
  if (!fila || !c?.poner || !(await sePuede())) return
  const sw = fila.querySelector('input')
  sw.checked = c.puesto
  fila.hidden = false
  sw.addEventListener('change', async () => {
    const quiere = sw.checked
    // Poner y quitar: las dos piden el dedo, o quien coja el móvil lo quitaría.
    if (!(await pedir(quiere ? 'Poner el candado' : 'Quitar el candado'))) { sw.checked = !quiere; return }
    c.poner(quiere)
    showToast(quiere ? 'Puesto. Se te pedirá al abrir la app.' : 'Quitado.', 'success')
  })
}

export async function montarIcono(panel) {
  panel.innerHTML = `<h2>Icono de la app</h2><p>Elige el de tu tipo de energía.</p>
    <div class="aja-iconos" role="group" aria-label="Icono de la app">${ICONOS.map(([id, n]) => `<button type="button" data-icono="${id}" aria-pressed="false"><img src="/assets/app/iconos/${id}.webp" alt="" width="84" height="84"><span>${n}</span></button>`).join('')}</div>
    <p class="aj-nota" id="ajaIconoNota" role="status"></p>`
  const marcar = () => panel.querySelectorAll('[data-icono]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.icono === iconoPuesto)))
  iconoPuesto = (await pd()?.icono?.().catch(() => null))?.nombre || 'pokedoc'
  marcar()
  panel.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-icono]')
    if (!b || b.dataset.icono === iconoPuesto) return
    const antes = iconoPuesto
    iconoPuesto = b.dataset.icono
    marcar()
    try {
      await pd().ponerIcono({ nombre: iconoPuesto })
      panel.querySelector('#ajaIconoNota').textContent = document.documentElement.dataset.app === 'android' ? 'Puesto. En la pantalla de inicio puede tardar unos segundos en cambiar.' : ''
    } catch {
      iconoPuesto = antes
      marcar()
      showToast('No se ha podido cambiar el icono.', 'error')
    }
  })
}

export async function montarAcerca(panel) {
  const m = await import('./ajustes-instalar.js')
  const enlace = (href, t) => `<a class="aja-fila" href="${href}"><span>${t}</span>${icons.chevronRight(17)}</a>`
  panel.innerHTML = `${m.instalarHtml()}
    <div class="aja-grupo">${enlace('/novedades', 'Novedades')}${enlace('/sobre', 'Qué es PokeDoc')}${enlace('/colabora', 'Colabora con nosotros')}</div>
    <div class="aja-grupo">${enlace('/privacidad', 'Privacidad')}${enlace('/terminos', 'Términos')}</div>`
  m.montarInstalarEnAjustes(panel)
}

export async function montarRecordatorios(caja, uid) {
  const m = await import('./app-recordatorios.js')
  await m.pintarRecordatorios(caja, uid)
}
