// Únete como creador (/creadores/unete, tanda 1587). La página es estática;
// aquí va lo vivo: las caras de quien ya está, los iconos y la solicitud.
// La solicitud va a `collab_applications` con el rol 'creador' (la tabla de
// Colabora, sin SQL nuevo); lo suyo viaja en `experiencia` (creador-solicitud.js).
import { supabase } from './supabase.js'
import { avatarStyle, getInitial, getProfile, getSession, profileUrl } from './app.js'
import { escapeHtml } from './html.js'
import { icons } from './icons.js'
import { showToast } from './toast.js'
import { REDES, TEMAS, nombreDeCuenta, ENLACE_DE_POST } from './perfil-redes.js'
import { textoDeSolicitud } from './creador-solicitud.js'

const $ = (id) => document.getElementById(id)
const AQUI = '/creadores/unete#solicitud'
const nombre = (p) => p?.display_name || p?.username || 'Alguien'
const cara = (p) => `<span class="cu-cara" style="${avatarStyle(p)}">${p.avatar_url ? '' : escapeHtml(getInitial(nombre(p)))}</span>`

function ponerIconos(raiz = document) {
  for (const s of raiz.querySelectorAll('[data-ico]')) s.innerHTML = icons[s.dataset.ico]?.(s.closest('.cu-ico') ? 22 : 15) || ''
}

// «Ya están PINGU, Deckmasters, HoloBros y 3 más»: las caras de verdad, para
// que se vea que hay gente. Sin creadores (o sin red) la línea no sale.
async function pintarCaras() {
  const caja = $('cuCaras')
  const { data, error } = await supabase.from('user_profiles').select('id, username, display_name, avatar_url, is_banned').eq('is_creator', true).limit(40)
  const gente = (data || []).filter((p) => !p.is_banned)
  if (error || !gente.length || !caja) return
  // Primero los que tienen foto: quedan mejor en el abanico de caras.
  gente.sort((a, b) => Number(Boolean(b.avatar_url)) - Number(Boolean(a.avatar_url)))
  const nombres = gente.slice(0, 3).map(nombre)
  const resto = gente.length - nombres.length
  const lista = resto > 0 ? `${nombres.join(', ')} y ${resto} más` : nombres.length > 1 ? `${nombres.slice(0, -1).join(', ')} y ${nombres.at(-1)}` : nombres[0]
  caja.innerHTML = `<span class="cu-caras-fotos">${gente.slice(0, 5).map(cara).join('')}</span><span>Ya ${gente.length === 1 ? 'está' : 'están'} ${escapeHtml(lista)}</span>`
  caja.hidden = false
}

function pintarFormulario(perfil) {
  $('cuYo').innerHTML = `${cara(perfil)}<span><b>${escapeHtml(nombre(perfil))}</b><small>${perfil.username ? `@${escapeHtml(perfil.username)} · ` : ''}ya has entrado</small></span>`
  // Lo que ya tenga puesto en su perfil, ya relleno: no se lo hacemos repetir.
  $('cuRedes').innerHTML = REDES.map(
    (r) => `<label class="cu-red" data-red="${r.col}">${icons[r.icono](16)}<input type="text" name="${r.col}" maxlength="80" autocomplete="off" placeholder="${escapeHtml(r.nombre)}: @tucuenta o el enlace" value="${escapeHtml(perfil[r.col] || '')}" aria-label="${escapeHtml(r.nombre)}" /></label>`
  ).join('')
  const suyos = new Set(perfil.creador_temas || [])
  $('cuTemas').innerHTML = TEMAS.map(
    (t) => `<label class="cu-chip"><input type="checkbox" value="${t.id}"${suyos.has(t.id) ? ' checked' : ''} /><span>${escapeHtml(t.nombre)}</span></label>`
  ).join('')
}

// Lo que ha escrito, ya entendido; o un mensaje de qué arreglar.
export function leerFormulario(raiz = document) {
  const redes = {}
  let mal = null
  for (const r of REDES) {
    const campo = raiz.querySelector(`.cu-red[data-red="${r.col}"]`)
    const cuenta = nombreDeCuenta(r, campo?.querySelector('input')?.value)
    campo?.classList.toggle('mal', cuenta === null)
    if (cuenta === null) mal ||= `Esa cuenta de ${r.nombre} no la entendemos: pon solo tu @ o el enlace a tu perfil.`
    else if (cuenta) redes[r.col] = cuenta
  }
  if (mal) return { mal }
  if (!Object.keys(redes).length) return { mal: 'Pon al menos una de tus redes: es lo que miramos para darte el check.' }
  const temas = [...raiz.querySelectorAll('#cuTemas input:checked')].map((i) => i.value)
  const post = String(raiz.querySelector('#cuPost')?.value || '').trim()
  if (post && !ENLACE_DE_POST.test(post)) return { mal: 'El post tiene que ser un enlace de Instagram, TikTok, YouTube o X.' }
  if (!raiz.querySelector('#cuAcepto')?.checked) return { mal: 'Marca que has leído lo que os pedimos.' }
  const nota = String(raiz.querySelector('#cuNota')?.value || '').trim()
  return { redes, temas, post, nota }
}

async function enviar(userId) {
  const leido = leerFormulario()
  if (leido.mal) {
    showToast(leido.mal)
    return
  }
  const boton = $('cuEnviar')
  boton.disabled = true
  const { error } = await supabase.from('collab_applications').insert({
    user_id: userId,
    roles: ['creador'],
    // La tabla pide un tiempo al mes (es de Colabora); a un creador no se le
    // pregunta: sigue haciendo lo suyo.
    horas: 'media',
    experiencia: textoDeSolicitud(leido),
    muestra: leido.nota || null,
  })
  boton.disabled = false
  if (error) {
    if (/duplicate key|una_viva/i.test(error.message || '')) {
      $('cuForm').hidden = true
      $('cuYaEsta').hidden = false
      return
    }
    showToast('No se ha podido enviar: ' + (error.message || 'prueba en un rato.'))
    return
  }
  $('cuForm').hidden = true
  $('cuGracias').hidden = false
  $('cuGracias').scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
}

async function pintarSolicitud() {
  const session = await getSession()
  if (!session?.user) {
    $('cuEntrarBtn').href = `/auth.html?volver=${encodeURIComponent(AQUI)}`
    $('cuEntrar').hidden = false
    return
  }
  const perfil = (await getProfile(session.user.id)) || { id: session.user.id }
  if (perfil.is_creator) {
    $('cuMiPerfil').href = profileUrl(perfil)
    $('cuYaEres').hidden = false
    return
  }
  const { data: mias } = await supabase.from('collab_applications').select('id').eq('user_id', session.user.id).in('status', ['nueva', 'hablando']).limit(1)
  if (mias?.length) {
    $('cuYaEsta').hidden = false
    return
  }
  pintarFormulario(perfil)
  $('cuForm').hidden = false
  $('cuForm').addEventListener('submit', (e) => {
    e.preventDefault()
    enviar(session.user.id).catch(() => showToast('No se ha podido enviar. Inténtalo en un rato.'))
  })
}

if (typeof document !== 'undefined' && $('cuForm')) {
  ponerIconos()
  void pintarCaras().catch(() => {})
  void pintarSolicitud().catch(() => {})
}
