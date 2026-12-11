import { milesXp, nivelDeXp, NIVELES } from './niveles.js'
import { icons } from './icons.js'
import { escapeHtml } from './html.js'
import { avatarStyle, getInitial, profileUrl } from './app.js'
import { abrirPestania } from './perfil-pestanias.js'

// «En PokeDoc desde marzo de 2026», de la fecha de alta; sin fecha, nada.
export function desdeTexto(iso) {
  const d = iso ? new Date(iso) : null
  if (!d || Number.isNaN(d.getTime())) return ''
  return `En PokeDoc desde ${d.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })}`
}

// El nivel de una XP con lo que pinta el perfil (1555): su nombre, color e
// icono (los de niveles.js), cuánto lleva hacia el siguiente y la frase.
export function nivelDePerfil(xp = 0) {
  const total = Number(xp) || 0
  const n = nivelDeXp(total)
  const sig = NIVELES[NIVELES.indexOf(n) + 1]
  const pct = sig ? Math.max(4, Math.min(100, Math.round(((total - n.min) / (sig.min - n.min)) * 100))) : 100
  const frase = sig ? `${n.level} · ${milesXp(total)} XP · ${milesXp(sig.min - total)} para ${sig.level}` : `${n.level} · ${milesXp(total)} XP · nivel máximo`
  return { ...n, pct, frase }
}

// La línea de debajo del nombre (1555): «@pingu · ★ Experto · 🔥 12 días».
// La fecha de alta va en el `title` del @ (sin fila propia).
export function arrobaHtml(username, creado, { xp = null, racha = 0 } = {}) {
  const desde = desdeTexto(creado)
  const partes = [username ? `<span${desde ? ` title="${escapeHtml(desde)}"` : ''}>@${escapeHtml(username)}</span>` : '']
  if (xp !== null) {
    const n = nivelDePerfil(xp)
    partes.push(`<span class="perfil-nivel-nombre" style="--nivel:${n.color}">${(icons[n.icono] || icons.star)(14)}${escapeHtml(n.level)}</span>`)
  }
  const dias = Number(racha) || 0
  if (dias > 0) partes.push(`<span class="perfil-racha-linea">${icons.flame(14)}${dias.toLocaleString('es-ES')} ${dias === 1 ? 'día' : 'días'}</span>`)
  const hay = partes.filter(Boolean)
  return hay.length ? `<p class="perfil-arroba">${hay.join('<span aria-hidden="true"> · </span>')}</p>` : ''
}

// El nivel en el avatar (1555, PINGU: «el icono de cada nivel con su color
// según el nivel que seas, en vez de un número»): el anillo de su color se
// llena hacia el siguiente y el icono va en la esquina; tocarlo abre la escalera.
export function pintarFranja({ xp = 0 } = {}) {
  const n = nivelDePerfil(xp)
  const envoltorio = document.getElementById('heroAvatarWrap')
  if (envoltorio) {
    envoltorio.classList.add('con-nivel')
    envoltorio.classList.toggle('nivel-especial', Boolean(n.especial))
    envoltorio.style.setProperty('--nivel', n.color)
    envoltorio.style.setProperty('--nivel-pct', `${n.pct}%`)
  }
  const btn = document.getElementById('btnLevelInfo')
  if (btn) {
    btn.innerHTML = (icons[n.icono] || icons.star)(18)
    btn.title = n.frase
    btn.setAttribute('aria-label', `Nivel: ${n.frase}`)
    btn.hidden = false
  }
}

// Los logros, cuando se saben, en su celda de la fila de cifras (1555). Tocarlos abre su pestaña.
export function ponerLogrosEnFranja(ganados, total) {
  const celda = document.getElementById('franjaLogros')
  if (!celda) return
  const n = Number(ganados || 0)
  celda.innerHTML = `<b>${n.toLocaleString('es-ES')}</b><small>${n === 1 ? 'logro' : 'logros'}</small>`
  celda.title = total ? `${n.toLocaleString('es-ES')} de ${Number(total).toLocaleString('es-ES')} logros` : ''
  celda.hidden = false
  celda.onclick = () => {
    abrirPestania('logros')
    document.getElementById('profileTabs')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
}

export function medalleroHtml(medallas) {
  const cuenta = { oro: 0, plata: 0, bronce: 0 }
  for (const m of Object.values(medallas || {})) if (m in cuenta) cuenta[m]++
  const jugados = cuenta.oro + cuenta.plata + cuenta.bronce
  if (!jugados) return ''
  const texto = `${cuenta.oro} ${cuenta.oro === 1 ? 'oro' : 'oros'}, ${cuenta.plata} ${cuenta.plata === 1 ? 'plata' : 'platas'} y ${cuenta.bronce} ${cuenta.bronce === 1 ? 'bronce' : 'bronces'} en ${jugados} ${jugados === 1 ? 'curso' : 'cursos'}`
  return `<a class="medallero" href="/aprender" aria-label="Medallero de los cursos: ${texto}">
    <span class="medallero-titulo">${icons.trophy(14)}</span>
    <span class="medalla-chip medalla-oro">${cuenta.oro}</span>
    <span class="medalla-chip medalla-plata">${cuenta.plata}</span>
    <span class="medalla-chip medalla-bronce">${cuenta.bronce}</span>
    <span class="medallero-restante">en ${jugados} ${jugados === 1 ? 'curso' : 'cursos'}</span>
  </a>`
}

export function pintarSocial({ seguidores = [], siguiendo = 0, conocidos = new Set() } = {}) {
  const $ = (id) => document.getElementById(id)
  const n = seguidores.length
  const nombre = (p) => p.display_name || p.username || 'Alguien'
  const orden = [...seguidores.filter((p) => conocidos.has(p.id)), ...seguidores.filter((p) => !conocidos.has(p.id))]
  if ($('followersCount')) $('followersCount').textContent = n.toLocaleString('es-ES')
  if ($('followingCount')) $('followingCount').textContent = Number(siguiendo || 0).toLocaleString('es-ES')
  if ($('seguidoresRotulo')) $('seguidoresRotulo').textContent = n === 1 ? 'seguidor' : 'seguidores'
  const caras = $('seguidoresCaras')
  if (caras) caras.innerHTML = orden.slice(0, 3).map((p) => `<span class="mini-avatar" style="${avatarStyle(p)}">${p.avatar_url ? '' : escapeHtml(getInitial(nombre(p)))}</span>`).join('')
  const suyos = orden.filter((p) => conocidos.has(p.id)).slice(0, 2).map((p) => `<b>${escapeHtml(nombre(p))}</b>`)
  if ($('seguidoresConocidos')) $('seguidoresConocidos').innerHTML = suyos.length ? `, entre ellos ${suyos.join(' y ')}` : ''
  const tarjeta = $('perfilSeguidores')
  if (tarjeta) {
    tarjeta.hidden = !n
    tarjeta.innerHTML = n
      ? `<header class="ps-cab"><h2>Seguidores</h2><button type="button" class="ps-ver" data-ps-ver>${n === 1 ? 'Ver' : `Ver los ${n.toLocaleString('es-ES')}`} ${icons.chevronRight(14)}</button></header>
        <div class="ps-caras">${orden.slice(0, 12).map((p) => `<a class="mini-avatar" href="${escapeHtml(profileUrl(p))}" title="${escapeHtml(nombre(p))}" aria-label="${escapeHtml(nombre(p))}" style="${avatarStyle(p)}">${p.avatar_url ? '' : escapeHtml(getInitial(nombre(p)))}</a>`).join('')}</div>
        ${suyos.length ? `<p class="ps-pie">Entre ellos ${suyos.join(' y ')}</p>` : ''}`
      : ''
    tarjeta.querySelector('[data-ps-ver]')?.addEventListener('click', () => $('btnShowFollowers')?.click())
  }
}

// Las redes de la persona (1556): en el PC al final de la fila de cifras, en el
// móvil al lado del nombre. Es UN elemento y se mueve según el ancho.
const PC = '(min-width: 1000px)'
let redesAtentas = false
export function colocarRedes() {
  const todas = [...document.querySelectorAll('.perfil-redes')]
  const redes = todas.at(-1)
  for (const vieja of todas.slice(0, -1)) vieja.remove()
  if (!redes) return
  const destino = matchMedia(PC).matches ? document.getElementById('perfilCifras') : document.querySelector('#heroInfo .perfil-nombre')
  if (destino && redes.parentElement !== destino) destino.appendChild(redes)
  if (!redesAtentas) {
    redesAtentas = true
    matchMedia(PC).addEventListener?.('change', colocarRedes)
  }
}

// En un creador, la segunda cifra es «con PokeDoc» en vez de torneos (1556).
export function ponerCifraCreador(n) {
  const fila = document.getElementById('perfilCifras')
  if (!fila) return
  if (typeof n === 'number') fila.dataset.conPokedoc = String(n)
  const cuenta = Number(fila.dataset.conPokedoc)
  const celda = fila.querySelector('[data-cifra="torneos"]')
  if (!celda || !Number.isFinite(cuenta) || fila.dataset.conPokedoc === undefined) return
  celda.dataset.cifra = 'conpokedoc'
  celda.dataset.ver = 'conpokedoc'
  celda.innerHTML = `<b>${cuenta.toLocaleString('es-ES')}</b><small>con PokeDoc</small>`
}
