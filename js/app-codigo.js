// TU CÓDIGO (tanda 1636, solo en la app): lo enseñas, te lo escanean con PokeDoc y sale en el
// momento qué os podéis cambiar. El QR es la dirección de tu perfil, así que con la cámara de
// cualquier móvil abre la web. Leer, lo lee el propio móvil (PokeDocPlugin.leerCodigo).
import { svgQR } from './qr.js'
import { icons } from './icons.js'
import { escapeHtml } from './html.js'
import { getSession, getProfile, avatarStyle, getInitial, profileUrl } from './app.js'
import { supabase } from './supabase.js'
import { atributosDeEscaneo, cadenaDeEscaneo } from './escaneo-carta.js'
import { nombreDeCarta } from './catalogo-series.js'
import { showToast } from './toast.js'

// Con la pantalla al máximo se lee a la primera (1656); al cerrar vuelve a como estaba.
export const brillo = (alto, win = window) => { try { void win.Capacitor?.Plugins?.PokeDoc?.brillo?.({ alto })?.catch?.(() => {}) } catch { /* un APK de antes */ } }
const pd = () => window.Capacitor?.Plugins?.PokeDoc
let d = null
let yo = null
let sesion = null
let camara = null

// De quién es un código. Pura: la dirección de un perfil, la de invitar o la de su colección.
export function usuarioDelCodigo(texto) {
  let u
  try { u = new URL(String(texto || '').trim()) } catch { return null }
  if (!/(^|\.)pokedoc\.es$/.test(u.hostname)) return null
  const n = u.pathname.match(/^\/(?:usuario|r)\/([^/]+)/)?.[1] || (/^\/(usuario|mi-coleccion|coleccion)(\.html)?$/.test(u.pathname) ? u.searchParams.get('u') : '')
  try { return n && /^[\w.-]{1,40}$/.test(decodeURIComponent(n)) ? decodeURIComponent(n) : null } catch { return null }
}

const cara = (p, clase = 'cod-cara') => `<span class="${clase}" style="${avatarStyle(p)}">${p.avatar_url ? '' : escapeHtml(getInitial(p.display_name || p.username))}</span>`

function pintarElMio() {
  const url = `https://pokedoc.es/usuario/${encodeURIComponent(yo.username)}`
  d.dataset.paso = 'mio'
  d.innerHTML = `<header><button type="button" class="cod-redondo" data-cod="cerrar" aria-label="Cerrar">${icons.x(21)}</button><button type="button" class="cod-redondo" data-cod="compartir" aria-label="Compartir tu perfil">${icons.share(20)}</button></header>
    <div class="cod-tarjeta">${cara(yo)}<h2>${escapeHtml(yo.display_name || yo.username)}</h2><p>@${escapeHtml(yo.username)}</p>
      <div class="cod-qr">${svgQR(url, { tam: 240 })}</div><p class="cod-cuentas" aria-live="polite"></p></div>
    <button type="button" class="cod-ancho" data-cod="escanear">${icons.scan(21)}Escanear el suyo</button>`
  void cuentas()
}
async function cuentas() {
  const n = (q) => q.then(({ count, error }) => (error ? null : count), () => null)
  const [da, busca] = await Promise.all([
    n(supabase.from('user_collection').select('id', { count: 'exact', head: true }).eq('user_id', yo.id).gt('cambio', 0)),
    n(supabase.from('user_wants').select('card_id', { count: 'exact', head: true }).eq('user_id', yo.id)),
  ])
  const c = d?.querySelector('.cod-cuentas')
  if (c && da != null && busca != null) c.innerHTML = `<span><b>${da}</b> para cambiar</span><span><b>${busca}</b> ${busca === 1 ? 'buscada' : 'buscadas'}</span>`
}

function apagar() {
  for (const t of camara?.getTracks?.() || []) t.stop()
  camara = null
}
async function escanear() {
  d.dataset.paso = 'camara'
  d.innerHTML = `<video playsinline muted></video><div class="cod-marco" aria-hidden="true"></div>
    <header><button type="button" class="cod-redondo" data-cod="mio" aria-label="Volver a tu código">${icons.chevronLeft(22)}</button><p class="cod-estado" role="status">Enfoca su código</p><span></span></header>`
  const v = d.querySelector('video')
  const estado = (t) => { const e = d.querySelector('.cod-estado'); if (e && e.textContent !== t) e.textContent = t }
  try {
    camara = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 1280 } }, audio: false })
  } catch { return estado('Sin permiso para la cámara. Dáselo a PokeDoc en los ajustes del móvil.') }
  if (!d.open || d.dataset.paso !== 'camara') return apagar()
  v.srcObject = camara
  await v.play().catch(() => null)
  const lienzo = document.createElement('canvas')
  const g = lienzo.getContext('2d')
  while (camara && d.open && d.dataset.paso === 'camara') {
    await new Promise((ok) => setTimeout(ok, 260))
    if (!v.videoWidth || document.hidden) continue
    const lado = Math.min(v.videoWidth, v.videoHeight)
    lienzo.width = lienzo.height = Math.min(900, lado)
    g.drawImage(v, (v.videoWidth - lado) / 2, (v.videoHeight - lado) / 2, lado, lado, 0, 0, lienzo.width, lienzo.width)
    const r = await pd().leerCodigo({ imagen: lienzo.toDataURL('image/jpeg', 0.8).split(',')[1] }).catch(() => null)
    if (!r?.texto || d.dataset.paso !== 'camara') continue
    const quien = usuarioDelCodigo(r.texto)
    if (!quien) { estado('Ese código no es de PokeDoc'); continue }
    if (quien.toLowerCase() === yo.username.toLowerCase()) { estado('Ese es el tuyo. Enfoca el de la otra persona'); continue }
    navigator.vibrate?.(20)
    apagar()
    return void cruzar(quien)
  }
}

const miniaturas = (filas, cartas) => {
  const vistas = new Set()
  const unicas = filas.filter((f) => !vistas.has(f.card_id) && vistas.add(f.card_id))
  return `<ul>${unicas.slice(0, 8).map((f) => { const c = cartas.get(f.card_id) || { id: f.card_id }; const e = c.set_id ? atributosDeEscaneo(cadenaDeEscaneo(c)) : ''; const n = escapeHtml(nombreDeCarta(c) || f.card_id); return `<li>${e ? `<img ${e} alt="${n}" width="245" height="342">` : n}</li>` }).join('')}${unicas.length > 8 ? `<li class="cod-mas">+${unicas.length - 8}</li>` : ''}</ul>`
}
async function cruzar(username) {
  d.dataset.paso = 'cruce'
  const volver = `<header><button type="button" class="cod-redondo" data-cod="escanear" aria-label="Escanear otro">${icons.chevronLeft(22)}</button></header>`
  d.innerHTML = `${volver}<h2>Mirando qué os cuadra…</h2><div class="cod-bloque cod-espera"></div><div class="cod-bloque cod-espera"></div>`
  try {
    const { data: otro } = await supabase.from('user_profiles').select('id, username, display_name, avatar_url').ilike('username', username.replace(/[%_\\]/g, '\\$&')).maybeSingle()
    if (!otro) { d.innerHTML = `${volver}<h2>Esa cuenta ya no existe</h2>`; return }
    const { datosDelCruce, proponerConElCruce } = await import('./cruce-persona.js')
    const datos = await datosDelCruce(otro)
    if (!d.open || d.dataset.paso !== 'cruce') return
    const distintas = (fs) => new Set(fs.map((f) => f.card_id)).size
    const [te, le] = [distintas(datos.teDa), distintas(datos.leDas)]
    const nombre = escapeHtml(otro.display_name || otro.username)
    d.innerHTML = `${volver}
      <div class="cod-quien">${cara(otro)}<div><h2>${te + le ? `Os cuadran ${te + le === 1 ? '1 carta' : `${te + le} cartas`}` : 'Hoy no os cuadra nada'}</h2><p>${te + le ? `Lo que buscáis ${nombre} y tú` : `Ni ${nombre} da algo que busques ni al revés`}</p></div></div>
      ${te ? `<section class="cod-bloque"><h3>Tiene y tú buscas <b>${te}</b></h3>${miniaturas(datos.teDa, datos.cartas)}</section>` : ''}
      ${le ? `<section class="cod-bloque"><h3>Tienes y busca <b>${le}</b></h3>${miniaturas(datos.leDas, datos.cartas)}</section>` : ''}
      <footer>${te + le ? '<button type="button" class="cod-ancho" data-cod="proponer">Proponer este cambio</button>' : ''}<a class="cod-llano" href="${escapeHtml(profileUrl(otro))}">Ver su perfil</a></footer>`
    d.querySelector('[data-cod="proponer"]')?.addEventListener('click', () => { d.close(); void proponerConElCruce(sesion, otro, datos) })
  } catch {
    d.innerHTML = `${volver}<h2>No se ha podido mirar</h2><p>Comprueba la conexión y escanéalo otra vez.</p>`
  }
}

export async function abrirMiCodigo() {
  sesion = await getSession()
  if (!sesion) return
  yo = await getProfile(sesion.user.id).catch(() => null)
  if (!yo?.username) return showToast('Ponte un nombre de usuario en tu perfil y tendrás tu código.')
  if (!d) {
    d = document.createElement('dialog')
    d.className = 'cod'
    d.setAttribute('aria-label', 'Tu código')
    d.setAttribute('data-sin-arrastre', '')
    d.tabIndex = -1
    d.addEventListener('close', () => { apagar(); brillo(false) })
    d.addEventListener('click', (e) => {
      const que = e.target.closest('[data-cod]')?.dataset.cod
      if (que === 'cerrar') d.close()
      if (que === 'mio') { apagar(); pintarElMio() }
      if (que === 'escanear') void escanear()
      if (que === 'compartir') void navigator.share?.({ title: 'Mi perfil de PokeDoc', url: `https://pokedoc.es/usuario/${encodeURIComponent(yo.username)}` }).catch(() => {})
    })
    document.body.append(d)
  }
  pintarElMio()
  if (!d.open) d.showModal()
  brillo(true)
  d.focus() // no a la ✕, que salía con su aro
}
