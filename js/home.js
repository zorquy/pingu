import { supabase } from './supabase.js'
import { conVueltaAtrasDeTipo } from './articulos.js'
import { escapeHtml, getSession, getProfile, avatarStyle, getInitial } from './app.js'
import { icons } from './icons.js'
import { montarPrimerosPasos } from './primeros-pasos.js'
import { vistaVigilada, leerVista, claveDeVista } from './ultima-vista.js'
import { hojaInyectada } from './hoja.js'
import { ponerHtml } from './pintar-sin-tirar.js'

async function loadHeroGuideCount() {
  const el = document.getElementById('heroStatGuides')
  if (!el) return
  const contar = (filtrar) => {
    let q = supabase.from('guides').select('*', { count: 'exact', head: true }).not('published_at', 'is', null)
    return filtrar ? q.eq('kind', 'guide') : q
  }
  const { count } = await conVueltaAtrasDeTipo(() => contar(true), () => contar(false))
  el.textContent = count || 0
}

async function cargarNumerosComunidad() {
  const elMiembros = document.getElementById('heroStatMiembros')
  const elCartas = document.getElementById('heroStatCartas')
  if (!elMiembros && !elCartas) return
  try {
    const [{ count: miembros }, { count: cartas }] = await Promise.all([
      supabase.from('user_profiles').select('id', { count: 'exact', head: true }),
      supabase.from('tcg_cards').select('id', { count: 'exact', head: true }).eq('market', 'WEST'),
    ])
    if (elMiembros && miembros != null) elMiembros.textContent = miembros
    if (elCartas && cartas != null) elCartas.textContent = cartas.toLocaleString('es-ES', { useGrouping: 'always' })
  } catch {}
}

try { if (localStorage.getItem('pokedoc-valor-oculto') === '1') document.documentElement.classList.add('mc-valor-oculto') } catch {}

const ASSETS_CARTAS = 'https://assets.tcgdex.net'

async function cartasDelHeroe() {
  const marcos = document.querySelectorAll('.card-stack .tcg-card')
  if (!marcos.length) return
  try {
    const { data: sets } = await supabase
      .from('tcg_sets')
      .select('id')
      .eq('market', 'WEST')
      .not('release_date', 'is', null)
      .not('tcg_online_code', 'is', null)
      .order('release_date', { ascending: false })
      .limit(1)
    const set = (sets || [])[0]
    if (!set) return

    const { data: cartas } = await supabase
      .from('tcg_cards')
      .select('image_path')
      .eq('market', 'WEST')
      .eq('set_id', set.id)
      .not('image_path', 'is', null)
      .order('local_id')
      .limit(marcos.length)
    const fotos = (cartas || []).map((c) => (c.image_path ? `${ASSETS_CARTAS}/en/${c.image_path}/low.webp` : null)).filter(Boolean)
    if (!fotos.length) return

    marcos.forEach((marco, i) => {
      const url = fotos[i % fotos.length]
      if (!url || marco.querySelector('img')) return
      const img = document.createElement('img')
      img.className = 'tcg-card-foto'
      img.loading = 'lazy'
      img.decoding = 'async'
      img.alt = ''
      // Si la imagen no llega, se quita y queda el rectángulo de siempre.
      img.addEventListener('error', () => img.remove())
      img.src = url
      marco.appendChild(img)
    })
  } catch {}
}

function recogerSeccion(id) {
  const s = document.getElementById(id)
  if (!s) return
  s.style.display = 'none'
  s.classList.add('seccion-recogida')
}

async function cargarTorneoPortada() {
  const seccion = document.getElementById('torneoPortadaSeccion')
  const hueco = document.getElementById('torneoPortada')
  if (!seccion || !hueco) return
  try {
    const { data } = await supabase
      .from('tournaments')
      .select('id, slug, name, start_at, max_players')
      .eq('status', 'registration_open')
      .gte('start_at', new Date().toISOString())
      .order('start_at', { ascending: true })
      .limit(1)
    const torneo = (data || [])[0]
    if (!torneo) return recogerSeccion('torneoPortadaSeccion')

    let plazas = ''
    if (torneo.max_players != null) {
      const { count } = await supabase
        .from('tournament_registrations')
        .select('id', { count: 'exact', head: true })
        .eq('tournament_id', torneo.id)
        .eq('status', 'active')
      const libres = Math.max(0, torneo.max_players - (count ?? 0))
      plazas = libres === 0 ? ' · sin plazas libres' : libres === 1 ? ' · queda 1 plaza' : ` · quedan ${libres} plazas`
    }

    const dia = new Date(torneo.start_at)
    const MESES = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC']
    hueco.innerHTML = `
      <a class="portada-torneo" href="/torneo?slug=${encodeURIComponent(torneo.slug)}">
        <span class="portada-torneo-fecha">
          <b>${dia.getDate()}</b>
          <span>${MESES[dia.getMonth()]}</span>
        </span>
        <span class="portada-torneo-cuerpo">
          <strong>${escapeHtml(torneo.name)}</strong>
          <small>${escapeHtml(cuandoSeJuega(torneo.start_at))}${escapeHtml(plazas)}</small>
        </span>
        <span class="portada-torneo-boton">Apuntarme</span>
      </a>`
    seccion.style.display = ''
  } catch {
    recogerSeccion('torneoPortadaSeccion')
  }
}

// El próximo evento (1192), al lado del torneo: el módulo entra por import().
function cargarEventoPortada() {
  const seccion = document.getElementById('eventoPortadaSeccion')
  const hueco = document.getElementById('eventoPortada')
  if (!seccion || !hueco) return null
  const recoger = () => recogerSeccion('eventoPortadaSeccion')
  return import('./evento-portada.js').then((m) => m.pintarEventoPortada(seccion, hueco, recoger)).catch(recoger)
}

function cuandoSeJuega(iso) {
  const cuando = new Date(iso)
  if (Number.isNaN(cuando.getTime())) return 'Próximamente'
  const hora = cuando.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
  const dia = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
  const dias = Math.round((dia(cuando) - dia(new Date())) / 86400_000)
  if (dias <= 0) return `Hoy a las ${hora}`
  if (dias === 1) return `Mañana a las ${hora}`
  if (dias < 7) return `El ${cuando.toLocaleDateString('es-ES', { weekday: 'long' })} a las ${hora}`
  return cuando.toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })
}

async function cargarBienvenida(session) {
  if (!session) return document.documentElement.classList.remove('con-sesion')
  const seccion = document.getElementById('bienvenidaSeccion')
  const hueco = document.getElementById('bienvenida')
  if (!seccion || !hueco) return
  // Lo de hoy se baja ya, mientras llega el perfil (983).
  const hoyMod = import('./hoy.js')
  hoyMod.catch(() => {})
  try {
    const profile = await getProfile(session.user.id)
    if (!profile) {
      document.documentElement.classList.remove('con-sesion')
      return pintarHeroe()
    }

    const nombre = profile.display_name || profile.username || ''
    // En el PC la racha ya va en la barra de arriba (780, LO6): aquí, solo en el móvil.
    const racha = profile.current_streak || 0
    const escudos = profile.streak_shields || 0
    let salvada = 0
    try {
      salvada = Number(sessionStorage.getItem('pokedoc-racha-protegida')) || 0
      if (salvada) sessionStorage.removeItem('pokedoc-racha-protegida')
    } catch {}

    const h = new Date().getHours()
    const abanicoPrevio = hueco.querySelector('#bandaCartas')?.innerHTML || ''
    hueco.innerHTML = `
      <div class="bienvenida-texto">
        <small>${new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })}</small>
        <strong>${h >= 6 && h < 14 ? 'Buenos días' : h >= 14 && h < 21 ? 'Buenas tardes' : 'Buenas noches'}${nombre ? `, ${escapeHtml(nombre)}` : ''}</strong>
      </div>
      <div class="bienvenida-chips">
        ${racha > 0 && matchMedia('(max-width: 900px)').matches ? `<span class="bienvenida-chip" title="Días seguidos">${icons.flame(16)} ${racha}</span>` : ''}
        ${escudos > 0 ? `<span class="bienvenida-chip bienvenida-escudo" title="Protectores de racha: cada día que no entras se gasta uno solo y la racha sigue">${icons.shield(14)} ${escudos}</span>` : ''}
        ${salvada ? `<span class="bienvenida-chip bienvenida-salvada">${icons.shield(14)} ${salvada > 1 ? `Tus ${salvada} protectores salvaron la racha` : 'Tu protector salvó la racha'}</span>` : ''}
      </div>
      <div class="banda-abanico"><span class="banda-mascota mascota-3d" data-mascota="saludar" data-saludo-del-dia data-sin-globo></span><div class="banda-cartas" id="bandaCartas">${abanicoPrevio}</div></div>`
    import('./escaparate.js').then(({ pintarAbanico }) => pintarAbanico(document.getElementById('bandaCartas'))).catch(() => {})
    document.querySelector('.hero')?.style.setProperty('display', 'none')
    document.body.classList.add('portada-compacta')
    document.documentElement.classList.add('con-sesion')
    seccion.style.display = ''
    // Lo de hoy, debajo del saludo (SCHEMA 744).
    hoyMod.then((m) => m.montarHoy(session)).catch(() => {})
  } catch {}
}

function setupModals() {
  document.getElementById('btnWhatIsPokeDoc')?.addEventListener('click', () => {
    document.getElementById('whatIsModal').classList.remove('hidden')
  })
  document.getElementById('whatIsModalClose')?.addEventListener('click', () => {
    document.getElementById('whatIsModal').classList.add('hidden')
  })
  document.getElementById('whatIsModal')?.addEventListener('click', (e) => {
    if (e.target.id === 'whatIsModal') e.target.classList.add('hidden')
  })
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') document.getElementById('whatIsModal')?.classList.add('hidden')
  })
}

function pintarPortadaGuardada(session) {
  const clave = claveDeVista('portada', session.user.id)
  const seccion = document.getElementById('bienvenidaSeccion')
  if (seccion && !document.getElementById('hoyPortada')) {
    const caja = document.createElement('div')
    caja.className = 'hoy'
    caja.id = 'hoyPortada'
    caja.dataset.uv = ''
    caja.setAttribute('aria-label', 'Hoy')
    if (leerVista(clave)?.partes?.hoyPortada) {
      caja.style.visibility = 'hidden'
      hojaInyectada('css/hoy.css').then(() => caja.style.removeProperty('visibility'))
    }
    const banda = seccion.querySelector('.banda') || seccion
    banda.appendChild(caja)
  }
  vistaVigilada(clave, ['bienvenida', 'hoyPortada', 'foroVivo', 'aprende', 'torneoPortada', 'eventoPortada', 'lanzamientoPortada', 'noticiaPortada', 'retoTarjetas', 'clasificacion'])
}

const pintarHeroe = () => Promise.all([loadHeroGuideCount(), cargarNumerosComunidad(), cartasDelHeroe()])

async function init() {
  setupModals()
  if (document.documentElement.hasAttribute('data-adviento')) import('./adviento.js').then((m) => m.montarAdviento()).catch(() => {})
  // «Tu 2026 en PokeDoc» (1517): arriba del todo, del 15 de diciembre al 15 de enero.
  if (document.documentElement.hasAttribute('data-tu-anio')) import('./tu-anio-tarjeta.js').then((m) => m.montarTarjeta()).catch(() => {})
  const session = await getSession()
  if (session) pintarPortadaGuardada(session)

  if (!session) {
    document.getElementById('signupBanner').style.display = 'block'
    for (const hueco of document.querySelectorAll('.hero-mascota, .banner-mascota')) hueco.dataset.mascota = 'saludar'
    import('./mascota.js').then((m) => m.montarMascotas()).catch(() => {})
    import('./escaparate.js').then(({ pintarEscaparate }) => pintarEscaparate()).catch(() => {})
  }

  await Promise.all([
    session ? null : pintarHeroe(),
    cargarTorneoPortada(),
    cargarEventoPortada(),
    cargarBienvenida(session),
    montarPrimerosPasos(document.getElementById('primerosPasos'), session),
  ])
}

init()

function puntosHtml(aciertos, total) {
  let html = ''
  for (let i = 0; i < total; i++) html += `<span class="reto-punto${i < aciertos ? ' acertado' : ''}"></span>`
  return `<span class="reto-puntos" aria-hidden="true">${html}</span>`
}

function heroeReto({ rotulo, titular, sub, puntos, boton, repaso, hecho }) {
  return `
  <div class="reto-hoy${hecho ? ' reto-hoy-hecha' : ''}">
    <span class="reto-hoy-rotulo">${icons.flame(16)} ${rotulo}</span>
    <strong class="reto-hoy-titular">${titular}</strong>
    ${puntos}
    <small class="reto-hoy-sub">${sub}</small>
    ${boton || ''}
    ${repaso || ''}
  </div>`
}

async function cargarReto() {
  const seccion = document.getElementById('retoSeccion')
  if (!seccion) return

  const session = await getSession()

  if (!session) {
    // Los seis retos (989: el cuestionario de cinco preguntas ya no está).
    ponerHtml(document.getElementById('retoTarjetas'), heroeReto({
      rotulo: 'Retos de hoy',
      titular: 'Seis retos al día',
      puntos: puntosHtml(0, 6),
      sub: 'Juégalos ya, sin cuenta. Para guardar tu racha y entrar en la liga, crea la tuya al acabar.',
      boton: '<a class="btn-primary reto-hoy-boton" href="/retos">Jugar el de hoy →</a>',
    }))
    seccion.style.display = ''
    return
  }

  // A la vez que lo demás (no retrasa los retos): ver `semana`, más abajo.
  const semanaP = import('./curso-semana.js').then(async (m) => {
    const v = await m.leerElegido(supabase)
    return m.elegidoDeLaSemana(v, m.lunesDe()) && v.slug ? v : null
  }).catch(() => null)
  const [retos, { cuantasParaRepasar }, hoyMod] = await Promise.all([import('./portada-retos.js'), import('./curso-datos.js'), import('./hoy.js').catch(() => null)])
  const datos = hoyMod ? await hoyMod.datosDeHoy(session.user.id) : null
  const [estado, porRepasar, comunidad] = await Promise.all([
    retos.estadoDeHoy(session.user.id, datos ? datos.retos ?? null : undefined),
    datos ? Number(datos.repaso) || 0 : cuantasParaRepasar(session.user.id).catch(() => 0),
    datos ? datos.comunidad || null : retos.comunidadDeHoy().catch(() => null),
  ])
  // El curso de la semana (1590), al lado del repaso: solo el elegido en /admin
  // (el turno sale en Aprender, que ya tiene la lista de cursos; aquí costaría
  // bajarla entera).
  const semana = await semanaP
  const repaso =
    (porRepasar > 0
      ? `<a class="reto-hoy-repaso tr-repaso" href="/curso.html?reto=repaso">
           ${icons.refreshCw(15)} ${porRepasar} ${porRepasar === 1 ? 'pregunta' : 'preguntas'} por repasar
         </a>`
      : '') +
    (semana
      ? `<a class="reto-hoy-repaso tr-repaso" href="/curso.html?slug=${encodeURIComponent(semana.slug)}">
           ${icons.zap(15)} Curso de la semana: ${escapeHtml(semana.title || 'juégalo')} · ×2 XP
         </a>`
      : '')
  if (!estado) {
    ponerHtml(document.getElementById('retoTarjetas'), heroeReto({
      rotulo: 'Retos de hoy',
      titular: 'Seis retos al día',
      puntos: '',
      sub: 'Cartas, precios, siluetas y parejas. Cada uno suma XP.',
      boton: '<a class="btn-primary reto-hoy-boton" href="/retos">Ver los retos →</a>',
      repaso,
    }))
  } else {
    await retos.hoja
    ponerHtml(document.getElementById('retoTarjetas'), retos.bloqueRetosHtml(estado, comunidad, repaso, (p) => {
      const nombre = p?.display_name || p?.username || '?'
      return `<span class="tr-cara" style="${avatarStyle(p)}" title="${escapeHtml(nombre)}">${p?.avatar_url ? '' : escapeHtml(getInitial(nombre))}</span>`
    }))
  }
  seccion.style.display = ''
}
cargarReto().catch(() => recogerSeccion('retoSeccion'))

async function cargarLanzamiento() {
  const seccion = document.getElementById('lanzamientoSeccion')
  const hueco = document.getElementById('lanzamientoPortada')
  if (!seccion || !hueco) return
  if (await getSession().catch(() => null)) return recogerSeccion('lanzamientoSeccion')
  try {
    const hoy = new Date().toISOString().slice(0, 10)
    const [{ data: sets }, { data }] = await Promise.all([
      supabase.from('tcg_sets').select('name,name_en,release_date,logo_tcggo,logo_scrydex,oculto,tcggo_id').eq('market', 'WEST').neq('serie_id', 'tcgp').gte('release_date', hoy).order('release_date').limit(5),
      supabase.from('site_settings').select('value').eq('key', 'lanzamientos').maybeSingle(),
    ])
    const delCatalogo = (sets || []).filter((s) => (!s.oculto || s.tcggo_id) && s.release_date).map((s) => ({ nombre: s.name || s.name_en, fecha: String(s.release_date).slice(0, 10), imagen: s.logo_scrydex || s.logo_tcggo || '' }))
    const proximo = [...delCatalogo, ...(data?.value?.sets || [])]
      .filter((s) => s && s.nombre && /^\d{4}-\d{2}-\d{2}$/.test(s.fecha || '') && s.fecha >= hoy)
      .sort((a, b) => (a.fecha < b.fecha ? -1 : 1))[0]
    if (!proximo) return recogerSeccion('lanzamientoSeccion')
    const dias = Math.round((Date.parse(`${proximo.fecha}T00:00:00Z`) - Date.parse(`${hoy}T00:00:00Z`)) / 86400_000)
    const cuenta = dias === 0 ? '¡Sale hoy!' : dias === 1 ? 'Sale mañana' : `Faltan ${dias} días`
    hueco.innerHTML = `
      ${
        proximo.imagen
          ? `<img loading="lazy" class="lanzamiento-portada-logo" src="${escapeHtml(proximo.imagen)}" alt="${escapeHtml(proximo.nombre)}" decoding="async" referrerpolicy="no-referrer" onerror="this.replaceWith(this.alt)" />`
          : `<span class="lanzamiento-portada-icono">${icons.calendar(18)}</span>`
      }
      <span class="lanzamiento-portada-texto">
        ${proximo.imagen ? '' : `<strong>${escapeHtml(proximo.nombre)}</strong>`}
        <span class="subtext">${cuenta} · ver el calendario</span>
      </span>
      <span class="reto-flecha">→</span>`
    seccion.style.display = ''
  } catch {
    recogerSeccion('lanzamientoSeccion')
  }
}
cargarLanzamiento().catch(() => recogerSeccion('lanzamientoSeccion'))

document.addEventListener('click', (e) => {
  const a = e.target.closest?.('a[href]')
  const desde = a?.closest('.hoy-retos') ? 'portada-retos-arriba' : a?.closest('#retoTarjetas') ? 'portada-retos-abajo' : ''
  if (!desde) return
  try { sessionStorage.setItem('pd-desde', desde) } catch {}
})

getSession()
  .then((s) => import('./portada-bloques.js').then((m) => m.montarPortada(s)))
  .catch(() => ['foroVivoSeccion', 'recientesSeccion', 'noticiaPortadaSeccion'].forEach(recogerSeccion))
