import { supabase, vueltaConError } from './supabase.js'
import { icons } from './icons.js'
import { contentIconHtml } from './content-icon.js'

export { escapeHtml } from './html.js'
import { escapeHtml, urlParaCss } from './html.js'
export { getInitial, avatarColorForKey, avatarStyle } from './avatar.js'
import { getInitial, avatarColorForKey, avatarStyle } from './avatar.js'
import { puedeAbrirTienda, tiendaRecordada, recordarTienda } from './tienda-puertas.js'

const TINT_COUNT = 5
// Instalar (1317): lo que el navegador ofrece al llegar se guarda para el buen momento (instalar.js).
if (typeof window !== 'undefined') window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); window.__pdInstalar = e })
// Dentro de la app de Android o iPhone (1616): solo ahí baja app-nativa.js.
if (typeof window !== 'undefined' && window.Capacitor?.isNativePlatform?.()) import('./app-nativa.js').then((m) => m.montarApp()).catch(() => {})

function tintIndexForKey(key) {
  const str = String(key ?? '')
  let hash = 0
  for (let i = 0; i < str.length; i++) hash = (hash * 31 + str.charCodeAt(i)) >>> 0
  return hash % TINT_COUNT
}

export function tintClassForKey(key) {
  return `icon-tint-${tintIndexForKey(key)}`
}

import { arteDe } from './arte-de.js'
export { arteDe }

const ARTES_DE_BANNER = ['--arte-azul', '--arte-verde', '--arte-ambar', '--arte-cian', '--arte-morado', '--arte-rosa']
export function bannerPorDefecto(perfil) {
  return `var(${ARTES_DE_BANNER[arteDe(perfil?.id || perfil?.username) - 1] || '--arte-rosa'})`
}

export function borderRarityClass(rarity) {
  return `border-rarity-${rarity || 'bronze'}`
}

export function applyAvatarTo(el, profile, inicial = '') {
  if (!el) return
  const foto = urlParaCss(profile?.avatar_url)
  if (foto) {
    el.style.backgroundImage = `url('${foto}')`
    el.style.backgroundColor = 'transparent'
    el.textContent = ''
    return
  }
  el.style.backgroundImage = 'none'
  el.style.backgroundColor = avatarColorForKey(profile?.id || profile?.username || '')
  el.textContent = inicial
}

export function cardMediaHtml(imageUrl, emoji) {
  const imagen = urlParaCss(imageUrl)
  if (!imagen) return ''
  return `<div class="card-media" style="background-image:url('${imagen}')"><span class="card-media-badge">${contentIconHtml(emoji, 16, 'bookOpen')}</span></div>`
}

export function categoryIconHtml(category, size = 24) {
  if (category?.icon_image) {
    return `<img loading="lazy" src="${category.icon_image.replace(/'/g, '%27')}" alt="" class="category-icon-img" style="width:${size}px; height:${size}px;" />`
  }
  return contentIconHtml(category?.emoji, size, 'bookOpen')
}

export function achievementIconHtml(achievement, size = 24) {
  if (achievement?.icon_url) {
    return `<img loading="lazy" src="${achievement.icon_url.replace(/'/g, '%27')}" alt="" class="category-icon-img" style="width:${size}px; height:${size}px;" />`
  }
  return contentIconHtml(achievement?.emoji, size, 'trophy')
}

const CONFETTI_COLORS = ['var(--navy)', 'var(--indigo)', 'var(--warning)', 'var(--success)', 'var(--pink)', 'var(--ice-dark)']
let confettiStyleInjected = false

// `colores` (784, MV4): el set completo lo tira con los colores de su logo.
export function burstConfetti(count = 28, colores = CONFETTI_COLORS) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  if (!confettiStyleInjected) {
    const style = document.createElement('style')
    style.textContent = `
      .confetti-piece {
        position: fixed;
        top: -12px;
        width: 8px;
        height: 14px;
        border-radius: 2px;
        pointer-events: none;
        z-index: 400;
        animation-name: confettiFall;
        animation-timing-function: linear;
        animation-fill-mode: forwards;
      }
      @keyframes confettiFall {
        to { transform: translateY(105vh) rotate(600deg); opacity: 0.3; }
      }
    `
    document.head.appendChild(style)
    confettiStyleInjected = true
  }

  for (let i = 0; i < count; i++) {
    const piece = document.createElement('div')
    piece.className = 'confetti-piece'
    piece.style.left = `${Math.random() * 100}vw`
    piece.style.background = colores[i % colores.length]
    const duration = 2.2 + Math.random() * 1.2
    const delay = Math.random() * 0.3
    piece.style.animationDuration = `${duration}s`
    piece.style.animationDelay = `${delay}s`
    document.body.appendChild(piece)
    setTimeout(() => piece.remove(), (duration + delay) * 1000 + 150)
  }
}

export function slugify(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 80)
}

export function profileUrl(p) {
  if (!p?.username) return `/usuario.html?id=${p?.id}`
  return `/${p.tipo === 'tienda' ? 'tiendas' : 'usuario'}/${encodeURIComponent(p.username)}`
}

export function profileParamsFromLocation() {
  const params = new URLSearchParams(window.location.search)
  // /evento/<usuario> (1029) es la misma ficha, abierta por Cambios y con el cruce.
  const pathMatch = window.location.pathname.match(/\/(?:usuario|evento|tiendas|s)\/([^/?#]+)/)
  return {
    username: pathMatch ? decodeURIComponent(pathMatch[1]) : params.get('u'),
    id: params.get('id'),
  }
}

export async function uniqueUsername(base, excludeUserId) {
  const clean = slugify(base) || 'user'
  // sin rango: el nombre es para ARMAR la dirección, no para pintarlo.
  let query = supabase.from('user_profiles').select('username').ilike('username', `${clean}%`)
  if (excludeUserId) query = query.neq('id', excludeUserId)
  const { data } = await query
  const taken = new Set((data || []).map((r) => (r.username || '').toLowerCase()))
  if (!taken.has(clean)) return clean
  let i = 2
  while (taken.has(`${clean}-${i}`)) i++
  return `${clean}-${i}`
}

export async function getSession() {
  const { data: { session } } = await supabase.auth.getSession()
  return session
}

const perfilesPedidos = new Map()
const perfilesSinRespuesta = new Set()
export const perfilSinRespuesta = (userId) => perfilesSinRespuesta.has(userId)
export function getProfile(userId, { fresco = false } = {}) {
  // `fresco`: justo después de guardarlo, lo de antes ya no vale.
  if (fresco) perfilesPedidos.delete(userId)
  if (!perfilesPedidos.has(userId)) {
    const pedido = supabase
      .from('user_profiles')
      .select('*')
      .eq('id', userId)
      .single()
      .then(({ data, error }) => {
        // Sin respuesta (sin red, un fallo) no es «no tiene perfil» (1318).
        if (error && error.code !== 'PGRST116') perfilesSinRespuesta.add(userId)
        else perfilesSinRespuesta.delete(userId)
        return data
      })
    perfilesPedidos.set(userId, pedido)
    pedido.then((d) => { if (!d) perfilesPedidos.delete(userId) }, () => perfilesPedidos.delete(userId))
  }
  return perfilesPedidos.get(userId).then((d) => (d ? { ...d } : d))
}

const MAX_IMAGE_MB = 5

export const TIPOS_DE_FOTO = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif', 'image/avif', 'image/heic', 'image/heif']

export function validateImageFile(file, maxMB = MAX_IMAGE_MB) {
  if (!TIPOS_DE_FOTO.includes(String(file.type || '').toLowerCase())) {
    throw new Error('Ese archivo no es una foto (vale JPG, PNG, WebP o GIF).')
  }
  if (file.size > maxMB * 1024 * 1024) {
    throw new Error(`La imagen pesa demasiado (máximo ${maxMB} MB).`)
  }
}

export function passwordStrengthError(password) {
  if (password.length < 8) return 'La contraseña debe tener al menos 8 caracteres, con mayúsculas, minúsculas, números y símbolos.'
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password) || !/[^A-Za-z0-9]/.test(password)) {
    return 'La contraseña debe tener mayúsculas, minúsculas, números y símbolos.'
  }
  return null
}

export async function uploadProfileImage(userId, file, kind) {
  validateImageFile(file)
  file = await convertirImagenRara(file)
  const ext = extensionDeImagen(file)
  const tipo = ['avatar', 'banner', 'torneo', 'torneo-sinfondo', 'torneo-banner'].includes(kind) ? kind : 'imagen'
  const path = `${userId}/${tipo}-${Date.now()}.${ext}`
  const { error } = await supabase.storage.from('avatars').upload(path, file, { upsert: true })
  if (error) throw error
  const { data } = supabase.storage.from('avatars').getPublicUrl(path)
  return data.publicUrl
}

const EXTENSION_POR_TIPO = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'image/svg+xml': 'svg',
  'image/bmp': 'bmp',
}

export function extensionDeImagen(file) {
  const porTipo = EXTENSION_POR_TIPO[String(file?.type || '').toLowerCase()]
  if (porTipo) return porTipo
  const delNombre = String(file?.name || '').split('.').pop()?.toLowerCase()
  return /^[a-z0-9]{2,5}$/.test(delNombre || '') ? delNombre : 'png'
}

const FORMATOS_A_CONVERTIR = ['image/avif', 'image/webp', 'image/heic', 'image/heif']

export function hayQueConvertir(tipo) {
  return FORMATOS_A_CONVERTIR.includes(String(tipo || '').toLowerCase())
}

function tieneTransparencia(bitmap) {
  const lado = 128
  const escala = Math.min(1, lado / Math.max(bitmap.width, bitmap.height))
  const lienzo = document.createElement('canvas')
  lienzo.width = Math.max(1, Math.round(bitmap.width * escala))
  lienzo.height = Math.max(1, Math.round(bitmap.height * escala))
  const pincel = lienzo.getContext('2d', { willReadFrequently: true })
  pincel.drawImage(bitmap, 0, 0, lienzo.width, lienzo.height)
  const { data } = pincel.getImageData(0, 0, lienzo.width, lienzo.height)
  for (let i = 3; i < data.length; i += 4) if (data[i] < 255) return true
  return false
}

export async function convertirImagenRara(file) {
  if (!hayQueConvertir(file?.type)) return file
  if (typeof createImageBitmap !== 'function' || typeof document === 'undefined') return file

  let bitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    return file
  }
  try {
    const salida = tieneTransparencia(bitmap) ? 'image/png' : 'image/jpeg'
    const lienzo = document.createElement('canvas')
    lienzo.width = bitmap.width
    lienzo.height = bitmap.height
    lienzo.getContext('2d').drawImage(bitmap, 0, 0)
    const blob = await new Promise((listo) => lienzo.toBlob(listo, salida, 0.9))
    if (!blob) return file
    const nombre = `${String(file.name || 'imagen').replace(/\.[^.]+$/, '')}.${salida === 'image/png' ? 'png' : 'jpg'}`
    return new File([blob], nombre, { type: salida })
  } catch {
    return file
  } finally {
    bitmap.close?.()
  }
}

export async function uploadGuideImage(userId, file) {
  validateImageFile(file)
  file = await convertirImagenRara(file)
  const ext = extensionDeImagen(file)
  const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
  const { error } = await supabase.storage
    .from('guide-images')
    .upload(path, file, { contentType: file.type || 'image/png', upsert: false })
  if (error) throw error
  const { data } = supabase.storage.from('guide-images').getPublicUrl(path)
  return data.publicUrl
}

export function avatarFromSession(session) {
  const meta = session?.user?.user_metadata || {}
  const url = meta.avatar_url || meta.picture
  return typeof url === 'string' && /^https:\/\//.test(url) ? url : null
}

export function suggestedNameFromSession(session) {
  const meta = session?.user?.user_metadata || {}
  const fromProvider = meta.full_name || meta.name || meta.preferred_username || meta.given_name
  if (fromProvider) return String(fromProvider).trim()
  const email = session?.user?.email || ''
  return email ? email.split('@')[0] : ''
}

export async function requireAuth() {
  const session = await getSession()
  if (!session) {
    // De vuelta adonde ibas al entrar (1010: «Escribir una guía» sin cuenta).
    window.location.href = `/auth.html?volver=${encodeURIComponent(location.pathname + location.search)}`
    return null
  }
  return session
}

export async function signOut() {
  await supabase.auth.signOut()
  recordarTienda(null)
  // Lo pintado la última vez (894) es de quien se va.
  await import('./ultima-vista.js').then((m) => m.olvidarVistas()).catch(() => {})
  // Y la copia de tu colección para cuando no hay red (1318).
  await import('./mi-coleccion/sin-red.js').then((m) => { m.olvidarQuienSoy(); return m.olvidarCopias() }).catch(() => {})
  window.location.href = '/'
}

async function renderNavUser(session) {
  const el = document.getElementById('nav-user')
  if (!el) return

  document.querySelectorAll('.nav-jugar').forEach((e) => e.classList.remove('hidden'))

  if (!session) {
    el.innerHTML = `<a href="/auth.html" class="btn-primary">Entrar</a>`
    return
  }

  let profile = await getProfile(session.user.id)

  const fotoProveedor = avatarFromSession(session)
  if (fotoProveedor && profile && !profile.avatar_url) {
    const { error } = await supabase.from('user_profiles').update({ avatar_url: fotoProveedor }).eq('id', session.user.id)
    if (!error) profile = { ...profile, avatar_url: fotoProveedor }
  }

  const name = profile?.display_name || profile?.username || session.user.email
  const estiloAvatar = avatarStyle(profile)

  if (profile?.tipo !== 'tienda') {
    import('./torneos/aviso-torneo.js')
      .then((m) => m.montarAvisoTorneo(session))
      .catch(() => {})
  }

  el.innerHTML = `
    <div class="nav-user-wrap" id="navUserWrap">
      <button type="button" class="nav-user-avatar" id="navUserBtn" style="${estiloAvatar}" aria-label="Tu cuenta" title="${escapeHtml(name)}">${profile?.avatar_url ? '' : getInitial(name)}</button>
      <div class="nav-user-dropdown hidden" id="navUserDropdown"></div>
    </div>`

  const wrap = document.getElementById('navUserWrap')
  const dropdown = document.getElementById('navUserDropdown')
  let loaded = false

  async function loadDropdown() {
    const [m, g] = await Promise.all([import('./menu-tu.js'), import('./gamification.js').catch(() => null)])
    m.pintarMenuTu(dropdown, { profile, name, estiloAvatar, inicial: profile?.avatar_url ? '' : getInitial(name), nivel: g?.calculateLevel(profile?.total_xp), signOut })
  }

  document.getElementById('navUserBtn').addEventListener('click', async () => {
    const willShow = dropdown.classList.contains('hidden')
    dropdown.classList.toggle('hidden', !willShow)
    if (willShow && !loaded) {
      loaded = true
      await loadDropdown()
    }
  })
  document.addEventListener('click', (e) => {
    if (!wrap.contains(e.target)) dropdown.classList.add('hidden')
  })
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') dropdown.classList.add('hidden')
  })
}

function initScrollShadow() {
  const navbar = document.getElementById('navbar')
  if (!navbar) return
  const onScroll = () => {
    if (window.scrollY > 20) {
      navbar.classList.add('scrolled')
    } else {
      navbar.classList.remove('scrolled')
    }
  }
  window.addEventListener('scroll', onScroll)
  onScroll()
}

function initMobileMenu() {
  const toggle = document.getElementById('navToggle')
  const menu = document.getElementById('navMobileMenu')
  if (!toggle || !menu) return
  const menuA = (abrir) => toggle.setAttribute('aria-expanded', menu.classList.toggle('open', abrir))
  toggle.addEventListener('click', () => menuA(!menu.classList.contains('open')))
  document.addEventListener(
    'click',
    (e) => {
      if (menu.classList.contains('open') && !menu.contains(e.target) && !toggle.contains(e.target)) {
        e.preventDefault()
        e.stopPropagation()
        menuA(false)
      }
    },
    true
  )
  const cerrar = () => document.querySelectorAll('.nav-grupo-btn').forEach((b) => b.setAttribute('aria-expanded', 'false'))
  document.querySelectorAll('.nav-grupo-btn').forEach((b) =>
    b.addEventListener('click', (e) => {
      e.stopPropagation()
      const abrir = b.getAttribute('aria-expanded') !== 'true'
      cerrar()
      b.setAttribute('aria-expanded', abrir)
    })
  )
  document.addEventListener('click', cerrar)
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      cerrar()
      menuA(false)
    }
  })
}

const claveDeRuta = (x) =>
  (x || '')
    .split(/[?#]/)[0]
    .replace(/^\/+|\/+$/g, '')
    .replace(/\.html$/, '')
    .toLowerCase() || 'index'

const APARTADO_DE = {
  tema: 'foro',
  guia: 'aprender',
  curso: 'aprender',
  categoria: 'aprender',
  usuario: 'usuarios',
  torneo: 'torneos',
  carta: 'mi-coleccion',
  cartas: 'mi-coleccion',
  coleccion: 'mi-coleccion',
}

function markActiveLink() {
  // El PRIMER trozo, no el último: /noticias/una-noticia es Noticias.
  const primero = claveDeRuta(window.location.pathname.split('/').filter(Boolean)[0] || '')
  const actual = APARTADO_DE[primero] || primero
  document.querySelectorAll('.nav-links a, .nav-menu-mobile a').forEach((a) => {
    if (claveDeRuta(a.getAttribute('href')) === actual) a.classList.add('active')
  })
  // En el cajón del móvil, el apartado donde estás viene ya abierto.
  document.querySelector('.nav-menu-grupo a.active')?.parentElement.setAttribute('open', '')
}

function montarFeedbackEnElPie() {
  const pie = document.querySelector('.footer-links')
  if (!pie || document.getElementById('pieFeedbackBtn')) return
  pie.insertAdjacentHTML(
    'beforeend',
    // Sin « · » delante (1486): la fila de abajo separa con hueco, no con puntos.
    '<button type="button" class="pie-enlace" id="pieFeedbackBtn">Enviar feedback</button>'
  )
  document.getElementById('pieFeedbackBtn').addEventListener('click', async () => {
    const { openFeedbackModal } = await import('./feedback.js')
    openFeedbackModal()
  })
}

export async function initNavbar() {
  import('./error-log.js').then(({ initErrorLogging }) => initErrorLogging()).catch(() => {})
  // Un registro que falló vuelve aquí con el motivo detrás (1360): a Entrar, que lo explica.
  if (vueltaConError && !document.getElementById('stepLogin') && !/reset-password/.test(location.pathname)) {
    import('./auth-vuelta.js').then((m) => m.mandarAEntrar(vueltaConError)).catch(() => {})
  }
  // Quien acaba de borrar su cuenta (1612) llega a la portada con este aviso.
  if (/[?&]cuenta=borrada\b/.test(location.search)) {
    history.replaceState(null, '', location.pathname)
    import('./toast.js').then((m) => m.showToast('Tu cuenta se ha borrado. ¡Gracias por haber estado en PokeDoc!', 'success')).catch(() => {})
  }
  const conBarra = !!document.getElementById('navbar')
  const marca = tiendaRecordada()
  if (marca && conBarra && !puedeAbrirTienda(location.pathname, location.search, marca)) {
    location.replace('/tienda')
    return null
  }
  initScrollShadow()
  initMobileMenu()
  markActiveLink()
  // La píldora que se desliza en los controles de pastillas (784, MV5).
  import('./pildora.js').then(({ vigilarPildoras }) => vigilarPildoras()).catch(() => {})
  const session = await getSession()
  let deTienda = false
  if (!session && marca) recordarTienda(null)
  // La marca de la cabecera esconde las barras de una persona hasta saberlo (1089b).
  if (!session) document.documentElement.classList.remove('pd-tienda')
  try { const m = localStorage.getItem('pd-moneda'); if (m && m !== 'EUR') import('./moneda-cambio.js').then((x) => x.alDia()).catch(() => {}) } catch {}
  if (session) {
    montarFeedbackEnElPie()
    // Lo que apuntó sin cuenta en este navegador (1328), a su cuenta.
    try { if (localStorage.getItem('pd-coleccion-local')) import('./coleccion-local-subir.js').then((m) => m.subirAlEntrar(session.user.id)).catch(() => {}) } catch {}
    const profile = await getProfile(session.user.id)
    if (profile?.is_banned) {
      await supabase.auth.signOut()
      window.location.href = '/auth.html?banned=1'
      return session
    }
    const hasNavbar = !!document.getElementById('nav-user')
    const hasName = !!(profile?.display_name || profile?.username)
    if (hasNavbar && !perfilSinRespuesta(session.user.id) && (!hasName || profile?.onboarding_completed === false)) {
      window.location.href = '/onboarding.html'
      return session
    }

    deTienda = profile?.tipo === 'tienda'
    recordarTienda(deTienda ? profile : null)
    document.documentElement.classList.toggle('pd-tienda', deTienda)
    if (deTienda && conBarra && !puedeAbrirTienda(location.pathname, location.search, { u: profile.username, id: profile.id })) {
      location.replace('/tienda')
      return session
    }

    if (!deTienda) {
      import('./gamification.js')
        .then(({ checkDailyStreak }) => checkDailyStreak(session.user.id))
        .then((racha) => pintarRachaEnNavbar(racha))
        .catch(() => {})
    }
  }
  import('./page-views.js').then(({ logPageView }) => logPageView(session)).catch(() => {})
  // La velocidad de verdad (SCHEMA 821): una visita de cada cuatro.
  import('./vitales.js').then((m) => m.medirVitales()).catch(() => {})
  import('./en-linea.js').then(({ latidoEnLinea }) => latidoEnLinea()).catch(() => {})
  // El check de creador junto a cada nombre enlazado (1559).
  import('./marca-creador.js').then((m) => m.vigilarCreadores()).catch(() => {})
  renderNavUser(session).catch(() => {})
  // La app en las tiendas (1741): solo si generar-tiendas.mjs lo ha encendido.
  if (document.getElementById('navApp')) import('./tira-app.js').then((m) => m.montarAvisosDeLaApp()).catch(() => {})
  if (deTienda && conBarra) {
    import('./tienda-marco.js').then((m) => m.montarMarcoDeTienda()).catch(() => {})
  } else if (document.getElementById('navbar') && window.matchMedia?.('(max-width: 900px)').matches) {
    import('./barra-movil.js').then((m) => m.montarBarraMovil({ conSesion: !!session })).catch(() => {})
  } else if (document.getElementById('navbar') && window.matchMedia?.('(min-width: 1400px) and (pointer: fine)').matches) {
    // Y la lateral del ordenador (SCHEMA 739), igual: solo quien la usa.
    import('./barra-lateral.js').then((m) => m.montarBarraLateral({ conSesion: !!session })).catch(() => {})
  }
  if (!deTienda && document.getElementById('navbar')) {
    const ancha = window.matchMedia?.('(min-width: 1400px) and (pointer: fine)')
    ancha?.addEventListener?.('change', () => {
      if (ancha.matches && !document.querySelector('.lat')) import('./barra-lateral.js').then((m) => m.montarBarraLateral({ conSesion: !!session })).catch(() => {})
    })
  }
  document.addEventListener('click', abrirCartaEnPopup)
  engancharMenuDeCarta()
  // Las fiestas (SCHEMA 1134, 1286 y 1287): solo si la cabecera ha dicho que toca.
  const { temporada, fiesta } = document.documentElement.dataset
  if (temporada || fiesta) import('./fiestas.js').then((m) => m.montarFiestas()).catch(() => {})
  // La bienvenida de la sección (SCHEMA 1239), la primera vez: se baja solo si toca.
  const sec = document.documentElement.dataset.seccion
  let vistaSec = true
  try { vistaSec = !!localStorage.getItem(`pd-bienvenida-${sec}`) && !location.search.includes('bienvenida=1') } catch {}
  if (sec && !deTienda && !vistaSec && !document.documentElement.hasAttribute('data-detalle')) import('./bienvenida-seccion.js').then((m) => m.montarBienvenida()).catch(() => {})
  // Las cifras de las bandas cuentan (SCHEMA 1214): solo donde hay banda.
  if (document.querySelector('link[href*="seccion.css"], .banda-s')) import('./cifras-cuentan.js').catch(() => {})
  // La barra de progreso al tocar un enlace (SCHEMA 892).
  import('./progreso.js').then((m) => m.montarProgreso()).catch(() => {})
  // Las filas de chips que no caben se desvanecen por donde siguen (SCHEMA 1359).
  import('./filas-deslizan.js').then((m) => m.vigilarFilas()).catch(() => {})
  // Los iconos de las pestañas de Mazos y Partidas (SCHEMA 1366).
  if (document.querySelector('[data-seg-icono]')) import('./pestanas-iconos.js').catch(() => {})
  // El icono de cada columna del pie y de cada escalón de las migas (1514).
  if (document.querySelector('.pie-titulo')) import('./pie-iconos.js').catch(() => {})
  if (document.querySelector('.breadcrumb a')) import('./migas.js').then((m) => m.vestirMigas()).catch(() => {})
  // Precarga al posar el dedo (SCHEMA 723).
  import('./precarga.js').then((m) => m.montarPrecarga()).catch(() => {})
  // El aviso de «sin conexión» (SCHEMA 745): se baja con red y se queda escuchando.
  // En la app lo dice la suya (1626), con de cuándo es lo que se ve.
  if (!window.Capacitor?.isNativePlatform?.()) import('./sin-conexion.js').then((m) => m.vigilarRed()).catch(() => {})

  const modulos = await Promise.all([
    deTienda ? null : import('./nav-search.js').catch(() => null),
    import('./theme.js').catch(() => null),
    session ? import('./nav-messages.js').catch(() => null) : null,
    session ? import('./notifications.js').catch(() => null) : null,
  ])
  const [busqueda, tema, mensajes, campana] = modulos

  const pintar = (fn) => {
    try {
      Promise.resolve(fn()).catch(() => {})
    } catch {}
  }
  pintar(() => busqueda?.renderNavSearch())
  pintar(() => tema?.renderThemeToggle())
  if (session) {
    pintar(() => mensajes?.renderNavMessages(session))
    pintar(() => campana?.renderNotificationBell(session))
  }

  import('./hovercard.js').then((m) => m.engancharTarjetasDeUsuario()).catch(() => {})
  import('./aviso-global.js').then((m) => m.pintarAvisoGlobal()).catch(() => {})
  import('./lightbox.js').then((m) => m.engancharLightbox()).catch(() => {})
  // En la app (1618) no hay worker: la web va dentro y lo nuevo lo baja app-nativa.js.
  if ('serviceWorker' in navigator && !window.Capacitor?.isNativePlatform?.()) navigator.serviceWorker.register('/sw.js').catch(() => {})
  try {
    montarVolverArriba()
    montarProgresoLectura()
  } catch {}
  return session
}

function montarProgresoLectura() {
  const barra = document.createElement('div')
  barra.className = 'progreso-lectura'
  barra.setAttribute('aria-hidden', 'true')
  document.body.appendChild(barra)
  const pintar = () => {
    const total = document.documentElement.scrollHeight - window.innerHeight
    if (total < window.innerHeight * 1.5) {
      barra.style.transform = 'scaleX(0)'
      return
    }
    const parte = Math.min(1, Math.max(0, window.scrollY / total))
    barra.style.transform = `scaleX(${parte})`
  }
  window.addEventListener('scroll', pintar, { passive: true })
  window.addEventListener('resize', pintar, { passive: true })
  pintar()
}

function pintarRachaEnNavbar(racha) {
  if (!racha || racha < 1) return
  const barra = document.querySelector('.nav-right')
  if (!barra || document.getElementById('navRacha')) return
  const dias = racha === 1 ? '1 día seguido' : `${racha} días seguidos`
  const chip = document.createElement('a')
  chip.id = 'navRacha'
  chip.className = 'nav-racha'
  chip.href = '/perfil.html'
  chip.title = `Racha diaria: llevas ${dias} entrando. Entra mañana para no perderla.`
  chip.setAttribute('aria-label', `Racha diaria: ${dias}`)
  chip.innerHTML = `${icons.flame(15)}<span>${racha}</span>`
  if (racha >= 3) chip.classList.add('viva')
  try {
    const vista = Number(localStorage.getItem('pd-racha-vista'))
    if (Number.isFinite(vista) && vista > 0 && racha > vista) chip.classList.add('renovada')
    localStorage.setItem('pd-racha-vista', String(racha))
  } catch { /* sin memoria, sin destello */ }
  barra.prepend(chip)
}

function montarVolverArriba() {
  const btn = document.createElement('button')
  btn.type = 'button'
  btn.className = 'volver-arriba hidden'
  btn.setAttribute('aria-label', 'Volver arriba')
  btn.textContent = '↑'
  btn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }))
  document.body.appendChild(btn)
  let visible = false
  window.addEventListener(
    'scroll',
    () => {
      const debe = window.scrollY > 600
      if (debe === visible) return
      visible = debe
      btn.classList.toggle('hidden', !visible)
    },
    { passive: true }
  )
}

// Se ejecuta en cuanto se importa este módulo en cualquier página.
initNavbar()

function enlaceDeCarta(nodo) {
  const a = nodo?.closest?.('a[href]')
  if (!a || typeof window.pokedocAbrirCarta === 'function') return null
  const url = new URL(a.href, location.href)
  if (url.origin !== location.origin) return null
  return /^\/carta\//.test(url.pathname) || (/^\/cartas(\.html)?$/.test(url.pathname) && url.searchParams.has('carta')) ? a : null
}
function engancharMenuDeCarta() {
  let reloj = null
  let desde = null
  let tragarClic = false
  const abrir = (a, p, porDedo) => {
    tragarClic = porDedo
    if (porDedo) { navigator.vibrate?.(10); setTimeout(() => { tragarClic = false }, 600) }
    import('./carta-menu.js').then((m) => m.abrirMenuDeCarta(a, p)).catch(() => {})
  }
  const parar = () => { clearTimeout(reloj); reloj = null }
  document.addEventListener('touchstart', (e) => {
    const a = e.touches.length === 1 ? enlaceDeCarta(e.target) : null
    if (!a) return
    a.style.webkitTouchCallout = 'none'
    desde = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() }
    parar()
    reloj = setTimeout(() => { reloj = null; abrir(a, {}, true) }, 550)
  }, { passive: true })
  document.addEventListener('touchmove', (e) => { if (reloj && Math.hypot(e.touches[0].clientX - desde.x, e.touches[0].clientY - desde.y) > 10) parar() }, { passive: true })
  document.addEventListener('touchend', parar, { passive: true })
  document.addEventListener('touchcancel', parar, { passive: true })
  // El botón derecho en el PC; en Android, mantener pulsado también lo lanza.
  document.addEventListener('contextmenu', (e) => {
    const a = enlaceDeCarta(e.target)
    if (!a) return
    e.preventDefault()
    const porDedo = Boolean(desde && Date.now() - desde.t < 1500)
    if (porDedo && !reloj) return
    parar()
    abrir(a, { x: e.clientX, y: e.clientY }, porDedo)
  })
  document.addEventListener('click', (e) => { if (tragarClic && enlaceDeCarta(e.target)) { tragarClic = false; e.preventDefault(); e.stopImmediatePropagation() } }, true)
}

function abrirCartaEnPopup(e) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
  const a = e.target.closest?.('a[href]')
  if (!a || a.hasAttribute('data-ficha-completa') || a.hasAttribute('download') || (a.target && a.target !== '_self')) return
  const url = new URL(a.href, location.href)
  if (url.origin !== location.origin || /^\/carta(\/|\.html|$)/.test(location.pathname)) return
  if (!/^\/carta\//.test(url.pathname) && !(/^\/cartas(\.html)?$/.test(url.pathname) && url.searchParams.has('carta'))) return
  // En la app (1639) una carta es una pantalla que se pone encima: el pop-up era otra ficha
  // distinta. El enlace sigue su camino y lo recoge el marco.
  if (document.documentElement.classList.contains('en-app') && !window.pokedocAbrirCarta) return
  // 1613: lo de la lupa (`?ver=buscar`) también se abre aquí en su pop-up, sin irse a
  // Cartas › Buscar (PINGU: «mejor que siempre salga el pop-up para no cambiar de página»).
  e.preventDefault()
  import('./ficha-rapida.js')
    .then((m) => m.abrirCartaDeEnlace(url))
    .then((ok) => { if (!ok) location.href = a.href })
    .catch(() => { location.href = a.href })
}

function vigilarMascotas() {
  let sin = false
  try { sin = localStorage.getItem('pd-mascota') === 'no' } catch {}
  document.documentElement.toggleAttribute('data-sin-mascota', sin)
  if (sin || !document.body) return
  let pendiente = 0
  const mirar = () => {
    pendiente = 0
    if (document.querySelector('[data-mascota]:not([data-montada])')) import('./mascota.js').then((m) => m.montarMascotas()).catch(() => {})
  }
  mirar()
  new MutationObserver(() => { if (!pendiente) pendiente = requestAnimationFrame(mirar) }).observe(document.body, { childList: true, subtree: true })
}
vigilarMascotas()
