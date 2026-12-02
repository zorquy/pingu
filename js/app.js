import { supabase, vueltaConError } from './supabase.js'
import { icons } from './icons.js'
import { contentIconHtml } from './content-icon.js'

// Vive en html.js para romper el ciclo con content-icon.js. Se reexporta
// para que los ficheros que ya lo importaban de aquí sigan igual.
export { escapeHtml } from './html.js'
import { escapeHtml, urlParaCss } from './html.js'
// El color y la inicial de cada avatar viven en avatar.js (1351), sin nada
// del navegador: así los usan también los módulos puros que se prueban en Node.
export { getInitial, avatarColorForKey, avatarStyle } from './avatar.js'
import { getInitial, avatarColorForKey, avatarStyle } from './avatar.js'
import { puedeAbrirTienda, tiendaRecordada, recordarTienda } from './tienda-puertas.js'


const TINT_COUNT = 5
// Instalar (1317): lo que el navegador ofrece al llegar se guarda para el buen momento (instalar.js).
if (typeof window !== 'undefined') window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); window.__pdInstalar = e })

function tintIndexForKey(key) {
  const str = String(key ?? '')
  let hash = 0
  for (let i = 0; i < str.length; i++) hash = (hash * 31 + str.charCodeAt(i)) >>> 0
  return hash % TINT_COUNT
}

export function tintClassForKey(key) {
  return `icon-tint-${tintIndexForKey(key)}`
}

// El degradado de una portada sin imagen: vive en js/arte-de.js (puro, 1283)
// y se sigue pidiendo aquí. Se IMPORTA además de reexportarse: lo usa
// `bannerPorDefecto` (la 624: un reexport no crea el nombre).
import { arteDe } from './arte-de.js'
export { arteDe }

// El banner de un perfil sin foto (789, PA12): uno de los seis colores de
// arte, el mismo siempre para la misma persona. Antes todos llevaban el rosa
// y dos perfiles sin foto eran iguales.
const ARTES_DE_BANNER = ['--arte-azul', '--arte-verde', '--arte-ambar', '--arte-cian', '--arte-morado', '--arte-rosa']
export function bannerPorDefecto(perfil) {
  return `var(${ARTES_DE_BANNER[arteDe(perfil?.id || perfil?.username) - 1] || '--arte-rosa'})`
}

export function borderRarityClass(rarity) {
  return `border-rarity-${rarity || 'bronze'}`
}

// Una guía puede tener solo documentación (para leer) o además un curso
// (los bloques interactivos de curso.html). Solo las que tienen curso
// cuentan para las barras de progreso: si no, una categoría con 1 curso
// y 2 guías de lectura decía "1 de 3 cursos completados" y la barra no
// llegaba nunca al final.


// La misma decisión que avatarStyle, pero aplicada sobre un elemento que
// ya está en el DOM (los avatares grandes del perfil se pintan así, no
// con una plantilla). Existe para que no haya dos sitios decidiendo
// "¿foto o color?": ese reparto a mano fue justo lo que dejó tres
// ficheros pintando el azul por defecto.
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

// Contenido para el cuadradito de icono de una categoría (.category-icon,
// .emoji-big...): si tiene un dibujo propio (icon_image, subido a mano
// desde el admin) se muestra ese en vez del emoji — el emoji se queda
// como alternativa automática para las categorías que todavía no tengan
// icono personalizado. `size` controla tanto el tamaño de fuente del
// emoji como el ancho/alto del dibujo, para que el peso visual sea
// parecido elijas lo que elijas.
export function categoryIconHtml(category, size = 24) {
  if (category?.icon_image) {
    return `<img loading="lazy" src="${category.icon_image.replace(/'/g, '%27')}" alt="" class="category-icon-img" style="width:${size}px; height:${size}px;" />`
  }
  return contentIconHtml(category?.emoji, size, 'bookOpen')
}

// Igual que categoryIconHtml pero para logros: achievement_definitions ya
// tenía la columna icon_url desde hace tiempo (y el admin ya dejaba
// rellenarla), pero nada en el sitio la usaba todavía — solo se pintaba
// el emoji siempre. El dibujo tiene prioridad si existe; si no, el emoji.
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

// Una tienda vive en /tiendas/<usuario> (1243): su escaparate cuelga de la agenda.
// Quien no pida `tipo` (COLUMNAS_RANGO lo trae) cae en /usuario/, y el servidor
// la manda a /tiendas/ con un 301.
export function profileUrl(p) {
  if (!p?.username) return `/usuario.html?id=${p?.id}`
  return `/${p.tipo === 'tienda' ? 'tiendas' : 'usuario'}/${encodeURIComponent(p.username)}`
}

// El redirect de netlify.toml reescribe /usuario/<nombre> a
// /usuario.html?u=<nombre> en el servidor sin tocar la URL del navegador,
// así que el username no aparece en window.location.search — hay que
// sacarlo de la ruta. Se mantiene ?u=/?id= como alternativa por si se
// entra directo a usuario.html (o en local, donde no hay redirects).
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

// Una vez por página (983): la barra, el arranque, la racha y la pantalla lo
// pedían cada uno, y el de la pantalla esperaba al de la barra. Cada quien
// recibe su copia; lo que no llega no se guarda.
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

// Solo fotos (1305): un SVG también es «image/», pero puede llevar código, y
// los cubos de fotos ya solo admiten estos tipos.
export const TIPOS_DE_FOTO = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif', 'image/avif', 'image/heic', 'image/heif']

export function validateImageFile(file, maxMB = MAX_IMAGE_MB) {
  if (!TIPOS_DE_FOTO.includes(String(file.type || '').toLowerCase())) {
    throw new Error('Ese archivo no es una foto (vale JPG, PNG, WebP o GIF).')
  }
  if (file.size > maxMB * 1024 * 1024) {
    throw new Error(`La imagen pesa demasiado (máximo ${maxMB} MB).`)
  }
}

// Debe coincidir con la política de contraseñas configurada en Supabase
// (Authentication → Providers → Email → Password requirements): mínimo 8
// caracteres, con mayúsculas, minúsculas, números y símbolos. Comprobarlo
// aquí antes de llamar a Supabase evita un viaje de ida y vuelta solo para
// que lo rechace, y deja mostrar un único mensaje claro en español en vez
// del mensaje en inglés que devuelve la API.
export function passwordStrengthError(password) {
  if (password.length < 8) return 'La contraseña debe tener al menos 8 caracteres, con mayúsculas, minúsculas, números y símbolos.'
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password) || !/[^A-Za-z0-9]/.test(password)) {
    return 'La contraseña debe tener mayúsculas, minúsculas, números y símbolos.'
  }
  return null
}

export async function uploadProfileImage(userId, file, kind) {
  validateImageFile(file)
  // Un HEIC del iPhone, a JPG antes de subir (1305): el cubo ya solo admite
  // los formatos que se ven en todos los navegadores.
  file = await convertirImagenRara(file)
  // La extensión, del TIPO y no del nombre que puso cada uno (804): el
  // nombre llegaba entero a la dirección pública de la foto.
  const ext = extensionDeImagen(file)
  const tipo = ['avatar', 'banner', 'torneo', 'torneo-sinfondo', 'torneo-banner'].includes(kind) ? kind : 'imagen'
  const path = `${userId}/${tipo}-${Date.now()}.${ext}`
  const { error } = await supabase.storage.from('avatars').upload(path, file, { upsert: true })
  if (error) throw error
  const { data } = supabase.storage.from('avatars').getPublicUrl(path)
  return data.publicUrl
}

// La extensión sale del TIPO del fichero, no de su nombre.
//
// Una imagen PEGADA no tiene nombre de verdad: el navegador la deja como
// «image.png», «blob» o directamente sin nada. Con `file.name` se sacaban
// perlas como `1757…-a1b2c3.blob`, y ahí Supabase la guarda con un tipo
// que no es de imagen: la subida «va bien» y luego el navegador no la
// pinta, o se la descarga en vez de enseñarla.
//
// El tipo MIME sí viene siempre —`validateImageFile` acaba de comprobar
// que empieza por `image/`—, así que es de donde hay que sacarla.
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
  // Un tipo que no conocemos: se prueba con el nombre, y solo si lo que
  // saca parece una extensión de verdad (letras y números, corta).
  const delNombre = String(file?.name || '').split('.').pop()?.toLowerCase()
  return /^[a-z0-9]{2,5}$/.test(delNombre || '') ? delNombre : 'png'
}

// ── Los formatos que se ven en el navegador pero no fuera de él ──
//
// El 2026-09-11 una portada subida como AVIF llegó a Telegram y la
// rechazó: «IMAGE_PROCESS_FAILED». AVIF y WebP son imágenes perfectamente
// válidas —las sirve media web y cualquier navegador moderno las pinta—,
// pero fuera del navegador hay mucho que no las entiende: Telegram no las
// acepta como foto, y varios lectores de RSS y rastreadores de vista
// previa tampoco.
//
// Y pasa sin querer: quien copia una imagen de una web moderna copia un
// AVIF sin saberlo, porque en pantalla se ve igual.
//
// Así que se convierten AL SUBIR, que es el único momento en el que hay
// un navegador delante capaz de descodificarlas. Después ya no: en el
// servidor haría falta una librería de imagen, y aquí no entran
// dependencias nuevas.
const FORMATOS_A_CONVERTIR = ['image/avif', 'image/webp', 'image/heic', 'image/heif']

export function hayQueConvertir(tipo) {
  return FORMATOS_A_CONVERTIR.includes(String(tipo || '').toLowerCase())
}

// ¿Tiene zonas transparentes?
//
// Se mira sobre una copia PEQUEÑA: al encoger, una zona transparente tiñe
// de transparencia a sus vecinas, así que es MÁS fácil de detectar que
// mirando píxel a píxel — y cuesta lo mismo sea cual sea el tamaño de la
// imagen. Equivocarse hacia el «sí» solo cuesta unos KB (sale PNG en vez
// de JPEG); equivocarse hacia el «no» le pone un fondo negro a un logo.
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

// Devuelve el fichero convertido, o el MISMO fichero si no hace falta o
// si el navegador no puede con él. Nunca tira: una conversión que falla
// no puede impedir subir una imagen.
export async function convertirImagenRara(file) {
  if (!hayQueConvertir(file?.type)) return file
  if (typeof createImageBitmap !== 'function' || typeof document === 'undefined') return file

  let bitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    // El navegador no sabe descodificarlo. Se sube tal cual: mejor una
    // imagen que Telegram no quiera que ninguna imagen.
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

// Google manda el nombre de la cuenta en user_metadata al iniciar sesión,
// pero nada lo estaba leyendo: por eso quien entraba con Google se quedaba
// sin display_name y salía como "Usuario" por toda la web. Esto solo se
// usa como sugerencia para rellenar el onboarding — el nombre definitivo
// lo elige la persona.
// Foto de perfil que trae el proveedor al entrar con Google. Viene en
// `user_metadata` con dos nombres distintos según el proveedor, así que
// se miran los dos.
//
// Solo se usa si la persona NO tiene ya una foto propia: quien se haya
// subido la suya no debe verla sustituida por la de Google al volver a
// entrar.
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

  // «Jugar» sale para TODO el mundo, con y sin sesión, como las demás
  // secciones (pedido de Ibai, 2026-09-02): los torneos son el
  // escaparate, y a quien quiera apuntarse sin cuenta la ficha ya lo
  // manda al registro. El enlace nace oculto en el HTML y se desvela
  // aquí, no en el HTML, para poder volver a cerrarlo con una línea.
  document.querySelectorAll('.nav-jugar').forEach((e) => e.classList.remove('hidden'))

  if (!session) {
    el.innerHTML = `<a href="/auth.html" class="btn-primary">Entrar</a>`
    return
  }

  let profile = await getProfile(session.user.id)

  // Quien entra con Google trae su foto en la sesión. Se guarda la
  // primera vez que se ve, y solo si no tiene ya una propia — así las
  // cuentas de Google que se registraron ANTES de esto también la cogen,
  // no solo las nuevas. Si falla, no pasa nada: la navbar sigue.
  const fotoProveedor = avatarFromSession(session)
  if (fotoProveedor && profile && !profile.avatar_url) {
    const { error } = await supabase.from('user_profiles').update({ avatar_url: fotoProveedor }).eq('id', session.user.id)
    if (!error) profile = { ...profile, avatar_url: fotoProveedor }
  }

  const name = profile?.display_name || profile?.username || session.user.email
  const estiloAvatar = avatarStyle(profile)

  // El aviso de torneo EN JUEGO va en su propio módulo y en diferido:
  // la portada no puede pagar ese peso por algo que la mayoría de las
  // visitas no necesita (presupuesto de 170 KB). Solo con sesión: sin
  // cuenta no hay torneo tuyo del que avisar.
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

  // El menú es la hoja «Tú» de su maqueta (748): su dibujo, su hoja y la
  // gamificación (el nombre del nivel) entran por `import()` al tocarlo.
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
  // El cajón del móvil (tanda 359): la X lo cierra, y también Escape o
  // tocar el velo — ese toque se come para no pulsar la página de debajo.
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
  // Los desplegables de la barra (tanda 356): el ratón los abre con CSS;
  // esto es para el dedo. Uno abierto cierra los demás.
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

// Qué apartado del menú se marca (tanda 309): se compara por CLAVE —sin
// barras, sin `.html`, sin parámetros—, no por el texto del enlace (la
// historia, en SCHEMA.md).
const claveDeRuta = (x) =>
  (x || '')
    .split(/[?#]/)[0]
    .replace(/^\/+|\/+$/g, '')
    .replace(/\.html$/, '')
    .toLowerCase() || 'index'

// Y a qué apartado pertenece cada pantalla. Leer un tema es estar en el
// foro, y leer una guía es estar en Aprender: marcarlo es lo que
// convierte el menú en un mapa en vez de en cinco enlaces.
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

// «Enviar feedback» vive AQUÍ desde la tanda 309, y no en el desplegable
// del perfil: ese menú se abre de paso, para ir a tu perfil o cerrar
// sesión, y ocho cosas eran demasiadas. Contarnos algo no es una prisa —
// es lo que haces al terminar de leer, que es cuando estás mirando el
// pie.
//
// Se engancha desde el JavaScript y no se escribe en las 26 páginas: es
// una línea en un sitio en vez de veintiséis que se desincronizan. Y
// solo con sesión, porque el formulario la necesita.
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
  // Todos los import() dinámicos de aquí llevan .catch(): si uno falla
  // (red inestable, o un bloqueador que se carga el fichero), lo que
  // toca es que ese trozo no funcione y ya, no que reviente el resto de
  // la navbar ni que se llene el registro de errores. Un módulo que no
  // carga dispara los DOS manejadores globales (error y
  // unhandledrejection), así que cada fallo se registraba por duplicado.
  import('./error-log.js').then(({ initErrorLogging }) => initErrorLogging()).catch(() => {})
  // Un registro que falló vuelve aquí con el motivo detrás (1360): a Entrar, que lo explica.
  if (vueltaConError && !document.getElementById('stepLogin') && !/reset-password/.test(location.pathname)) {
    import('./auth-vuelta.js').then((m) => m.mandarAEntrar(vueltaConError)).catch(() => {})
  }
  // Una cuenta de tienda solo tiene su panel (1071): con la marca de la
  // última vez se va a /tienda antes de esperar a la sesión.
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
  // Precios en tu moneda (1330): el cambio del día, una vez al día y solo si
  // elegiste otra que no sea el euro.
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
    // Quien entra con Google nunca pasaba por el onboarding (el redirect
    // de OAuth va directo a index.html y se salta la comprobación que sí
    // hace el login con contraseña), así que se quedaba sin nombre. Aquí
    // se le manda a elegirlo.
    //
    // La condición mira si NO HAY NOMBRE, en vez de fiarse solo de
    // onboarding_completed: hay cuentas antiguas con esa columna a null
    // que sí tienen nombre, y no hay que molestarlas.
    //
    // El `#nav-user` es lo que decide dónde se aplica esto. No basta con
    // que onboarding.html no pinte navbar: esta función se ejecuta al
    // IMPORTAR este módulo, y onboarding.js lo importa para usar
    // requireAuth — sin esta comprobación, el onboarding se redirigía a
    // sí mismo en bucle. auth.html y reset-password.html quedan fuera por
    // el mismo motivo.
    const hasNavbar = !!document.getElementById('nav-user')
    const hasName = !!(profile?.display_name || profile?.username)
    // Solo si se SABE cómo es el perfil: sin respuesta (sin cobertura) no se
    // manda a nadie a elegir nombre (1318).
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

    // No se espera a que termine — en el 99% de las cargas de página no
    // hace nada (ya se contó hoy), así que no debería frenar el resto de
    // la navbar. Cuando conteste, la racha del día se cuelga en la barra.
    // Una tienda no juega los retos: sin racha.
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
  // El latido de "usuarios en línea" (js/en-linea.js). Igual que la
  // visita: sin esperar, y si falla no toca nada.
  import('./en-linea.js').then(({ latidoEnLinea }) => latidoEnLinea()).catch(() => {})
  renderNavUser(session).catch(() => {})
  // La barra inferior del móvil (704): solo en pantallas de móvil, con
  // `import()` para que el escritorio no la descargue (presupuesto de
  // la portada). Si el ancho cambia después, el CSS la esconde solo.
  // Una tienda lleva las suyas, con su lupa (1071).
  if (deTienda && conBarra) {
    import('./tienda-marco.js').then((m) => m.montarMarcoDeTienda()).catch(() => {})
  } else if (document.getElementById('navbar') && window.matchMedia?.('(max-width: 900px)').matches) {
    import('./barra-movil.js').then((m) => m.montarBarraMovil({ conSesion: !!session })).catch(() => {})
  } else if (document.getElementById('navbar') && window.matchMedia?.('(min-width: 1400px) and (pointer: fine)').matches) {
    // Y la lateral del ordenador (SCHEMA 739), igual: solo quien la usa.
    import('./barra-lateral.js').then((m) => m.montarBarraLateral({ conSesion: !!session })).catch(() => {})
  }
  // Abierta con la ventana estrecha y ensanchada después (1340): el CSS ya le
  // guarda el hueco a la lateral y esconde los enlaces de arriba, así que si no
  // se monta en ese momento queda una columna vacía y sin menú (con un torneo
  // en juego, encima, la hamburguesa vieja). Se monta al cruzar el ancho.
  if (!deTienda && document.getElementById('navbar')) {
    const ancha = window.matchMedia?.('(min-width: 1400px) and (pointer: fine)')
    ancha?.addEventListener?.('change', () => {
      if (ancha.matches && !document.querySelector('.lat')) import('./barra-lateral.js').then((m) => m.montarBarraLateral({ conSesion: !!session })).catch(() => {})
    })
  }
  // Una carta se abre en el pop-up y no en otra página (SCHEMA 1043). Va
  // ANTES que la barra de progreso: si el clic se queda aquí, no navega.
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
  import('./sin-conexion.js').then((m) => m.vigilarRed()).catch(() => {})

  // Los iconos de la barra: se DESCARGAN a la vez y se PINTAN en orden.
  //
  // Antes iban con un `await` cada uno, encadenados: hasta que no bajaba
  // y se ejecutaba el módulo de la lupa no empezaba a pedirse el del
  // tema, y así hasta la campana. Por eso aparecían de izquierda a
  // derecha, uno detrás de otro, y la campana siempre la última: eran
  // cuatro viajes en fila en vez de cuatro a la vez.
  //
  // No vale con lanzarlos todos y ya: cada módulo se mete solo en la
  // barra al terminar, así que el orden de los iconos sería el orden en
  // que acaben de bajar — distinto en cada carga. Por eso se espera a
  // tenerlos todos y se pinta en el orden de siempre.
  const modulos = await Promise.all([
    deTienda ? null : import('./nav-search.js').catch(() => null),
    import('./theme.js').catch(() => null),
    session ? import('./nav-messages.js').catch(() => null) : null,
    session ? import('./notifications.js').catch(() => null) : null,
  ])
  const [busqueda, tema, mensajes, campana] = modulos

  // Cada icono se pinta aislado: que falle uno no puede dejar la barra a
  // medias. El `catch` tiene que cubrir también los fallos ASÍNCRONOS —
  // estas funciones son `async`, y un try/catch normal no atrapa una
  // promesa rechazada, se convierte en un error suelto de la página.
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

  // Las piezas globales que no corren prisa y no pueden tumbar nada: la
  // tarjetita al posar el ratón sobre un nombre, la franja de aviso del
  // admin y el botón de volver arriba.
  import('./hovercard.js').then((m) => m.engancharTarjetasDeUsuario()).catch(() => {})
  import('./aviso-global.js').then((m) => m.pintarAvisoGlobal()).catch(() => {})
  import('./lightbox.js').then((m) => m.engancharLightbox()).catch(() => {})
  // El service worker de los avisos push se (re)registra en cada carga:
  // así el navegador comprueba si hay una versión nueva de sw.js. No
  // cachea nada, así que registrarlo no cambia cómo se sirve la web.
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {})
  try {
    montarVolverArriba()
    montarProgresoLectura()
  } catch {}
  return session
}

// La barra finísima de progreso de lectura, pegada al borde de arriba.
// Solo asoma en páginas largas (una guía, un hilo con chicha): en una
// pantalla y media no dice nada que no diga la propia página.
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

// La llamita de la racha diaria, a la vista en la barra — antes solo se
// descubría abriendo el menú de la cuenta. Se PREPONE a .nav-right y no
// se cuelga junto al avatar a propósito: la lupa, el tema, los mensajes
// y la campana se insertan ahí de forma asíncrona, así que "antes del
// avatar" sería un sitio distinto en cada carga; el primer hueco de la
// derecha es siempre el mismo.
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
  // La llama crece con los días (783, MV10): quieta hasta 2, viva desde 3,
  // y un destello el día que la renuevas (la racha sube desde la última vista).
  if (racha >= 3) chip.classList.add('viva')
  try {
    const vista = Number(localStorage.getItem('pd-racha-vista'))
    if (Number.isFinite(vista) && vista > 0 && racha > vista) chip.classList.add('renovada')
    localStorage.setItem('pd-racha-vista', String(racha))
  } catch { /* sin memoria, sin destello */ }
  barra.prepend(chip)
}

// El botón flotante de "volver arriba" de los hilos y guías largos.
// Aparece pasadas unas pantallas de scroll; antes solo estorbaría.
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

// Un clic en un enlace a una carta (`/carta/…` o `/cartas?…&carta=`) abre
// su pop-up (js/ficha-rapida.js) en vez de irse (1043). Con Ctrl, Cmd o la
// rueda, lo de siempre: otra pestaña. «Ver ficha completa» lleva
// `data-ficha-completa`, y en /carta (ya es la ficha) no se toca nada.
// MANTENER PULSADA UNA CARTA (1506): el dedo quieto medio segundo (o el botón
// derecho) en un enlace a una carta saca su menú (js/carta-menu.js, que se baja
// entonces). Fuera de Mi colección y /cartas, donde mantener es seleccionar.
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
  // Con el dedo, el toque que lo suelta no abre también la carta (y si no
  // llega ninguno, a los 600 ms se olvida); con el ratón no hay nada que tragar.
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
  // Lo que se busca con la lupa va a Cartas › Buscar y abre allí el pop-up
  // de siempre (998). Sin esto, fuera de Mi colección y /cartas salía la
  // ficha rápida (1388, PINGU: «sale este pop-up raro… que saliese el pop-up
  // de siempre»). Donde ya hay ese pop-up, se abre ahí sin irse.
  if (url.searchParams.get('ver') === 'buscar' && typeof window.pokedocAbrirCarta !== 'function') return
  e.preventDefault()
  import('./ficha-rapida.js')
    .then((m) => m.abrirCartaDeEnlace(url))
    .then((ok) => { if (!ok) location.href = a.href })
    .catch(() => { location.href = a.href })
}

// La mascota 3D (1389): si en la página hay un hueco `[data-mascota]` (el de
// Inicio, un vacío, el 404…), se baja js/mascota.js y lo monta; si no hay
// ninguno, no se baja nada. Lo que se pinta después (una lista vacía) se
// mira una vez por fotograma. «Sin mascota» (Ajustes) la quita de todas.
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
