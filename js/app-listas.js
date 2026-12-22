// GENTE, MAZOS, PARTIDAS Y TORNEOS EN LA APP (tanda 1647): lo primero, lo que importa (con
// quién cambiar, el mazo que más juegas, cómo te va, tu próximo torneo) y lo demás en filas.
// Se visten los nodos que ya pinta cada página; solo Gente trae algo suyo.
import { icons } from './icons.js'
import { escapeHtml } from './html.js'
import { avatarStyle, getInitial, getSession, profileUrl } from './app.js'
import { vigilar, poner, nombrarPantalla } from './app-vistas.js'

// ── GENTE ── Con quién te cruzas: lo que da de tu lista y lo que busca de lo tuyo. Es la misma
// cuenta que Cruces, así que las dos pantallas dicen lo mismo. Puro, para las pruebas.
export function personasQueCruzan(tienen, buscan, yo) {
  const de = new Map()
  const apuntar = (f, lado) => {
    if (!f?.user_id || f.user_id === yo) return
    const p = de.get(f.user_id) || { id: f.user_id, username: f.username, display_name: f.display_name, avatar_url: f.avatar_url, da: new Set(), busca: new Set() }
    p[lado].add(f.card_id)
    de.set(f.user_id, p)
  }
  for (const f of tienen || []) apuntar(f, 'da')
  for (const f of buscan || []) apuntar(f, 'busca')
  return [...de.values()]
    .map((p) => ({ ...p, da: [...p.da], busca: [...p.busca] }))
    // Quien da y busca, primero: ahí hay un cambio y no solo una venta.
    .sort((a, b) => Boolean(b.da.length && b.busca.length) - Boolean(a.da.length && a.busca.length) || b.da.length + b.busca.length - a.da.length - a.busca.length)
}
export function fraseDePersona({ da, busca }) {
  if (da.length && busca.length) return `Da ${da.length} que buscas · busca ${busca.length} de las tuyas`
  return da.length ? `Da ${da.length} que buscas` : `Busca ${busca.length} de las tuyas`
}
const persona = (p, frase, clase = '') => {
  const nombre = p.display_name || p.username || 'Alguien'
  return `<div class="com-persona" data-user-id="${escapeHtml(p.id)}">
    <a class="com-persona-cara" href="${escapeHtml(profileUrl(p))}" style="${avatarStyle(p)}" aria-label="${escapeHtml(nombre)}">${p.avatar_url ? '' : escapeHtml(getInitial(nombre))}</a>
    <div class="com-persona-cuerpo"><a class="com-persona-nombre" href="${escapeHtml(profileUrl(p))}">${escapeHtml(nombre)}</a><span class="com-persona-hizo ${clase}">${escapeHtml(frase)}</span></div></div>`
}
async function cartasDe(caja, personas) {
  const [{ cartasPorClaves, claveDeCarta }, { cadenaDeEscaneo, atributosDeEscaneo }] = await Promise.all([import('./mi-coleccion/datos.js'), import('./escaneo-carta.js')])
  const claves = personas.flatMap((p) => [...p.da, ...p.busca].slice(0, 3).map((id) => ({ card_id: id, market: 'WEST' })))
  const mapa = await cartasPorClaves(claves).catch(() => null)
  if (!mapa) return
  for (const p of personas) {
    const fila = caja.querySelector(`[data-user-id="${CSS.escape(p.id)}"]`)
    const fotos = [...p.da, ...p.busca].slice(0, 3).map((id) => atributosDeEscaneo(cadenaDeEscaneo(mapa.get(claveDeCarta(id, 'WEST'))))).filter(Boolean)
    if (fila && fotos.length) fila.insertAdjacentHTML('beforeend', `<span class="com-persona-vitrina" aria-hidden="true">${fotos.map((f) => `<img ${f} alt="" width="42" height="58" loading="lazy">`).join('')}</span>`)
  }
}
export async function montarGente(win) {
  const doc = win.document
  const raiz = doc.documentElement
  const panel = doc.getElementById('ctab-users')
  const fichas = doc.getElementById('communityTabs')
  if (!panel || !fichas) return
  raiz.classList.add('app-gente')
  // El nivel, en el aro de la foto: el color que lleva su chapa.
  vigilar(win, doc.getElementById('userDirectoryGrid'), () => {
    for (const f of doc.querySelectorAll('.com-persona:not([data-aro])')) {
      const c = f.querySelector('.nivel-chapa')?.style.getPropertyValue('--chapa')
      if (c) { f.dataset.aro = ''; f.style.setProperty('--aro', c); f.querySelector('.com-persona-cara').title = f.querySelector('.nivel-chapa').textContent.trim() }
    }
  })
  const yo = (await getSession().catch(() => null))?.user?.id
  if (!yo) return
  const caja = doc.createElement('div')
  caja.className = 'app-gente-lista'
  caja.hidden = true
  doc.getElementById('userDirectoryGrid').before(caja)
  const todos = fichas.querySelector('[data-ctab="users"]')
  const nuevas = { cruza: 'Os cruzáis', sigo: 'Sigues' }
  const boton = (que) => { const b = doc.createElement('button'); b.type = 'button'; b.className = 'com-chip'; b.dataset.appGente = que; b.textContent = nuevas[que]; return b }
  const cruza = boton('cruza')
  const sigo = boton('sigo')
  todos.before(cruza)
  todos.after(sigo)
  const listas = {}
  let elegida = false
  let pendiente = '' // tocada antes de que llegara
  const ver = (que) => {
    if (que && !listas[que]) { pendiente = que; return }
    pendiente = ''
    if (que && !todos.classList.contains('active')) todos.click()
    poner(raiz, 'app-gente-propia', Boolean(que))
    caja.hidden = !que
    if (que) caja.replaceChildren(listas[que])
    for (const b of [cruza, sigo]) { poner(b, 'active', b.dataset.appGente === que); b.setAttribute('aria-pressed', String(b.dataset.appGente === que)) }
    poner(todos, 'app-apagada', Boolean(que))
  }
  for (const b of [cruza, sigo]) b.addEventListener('click', () => { elegida = true; ver(b.dataset.appGente) })
  fichas.addEventListener('click', (e) => { const b = e.target.closest('[data-ctab]'); if (b && e.isTrusted) { elegida = true; ver('') } })
  doc.getElementById('userSearchInput')?.addEventListener('input', () => { elegida = true; ver('') })
  const lista = (html) => { const d = doc.createElement('div'); d.className = 'user-directory-grid'; d.innerHTML = html; return d }
  const { quienTiene, quienBusca } = await import('./mi-coleccion/cambios.js')
  const [tienen, buscan, sigue] = await Promise.all([
    quienTiene().catch(() => []), quienBusca().catch(() => []),
    import('./supabase.js').then(({ supabase }) => supabase.from('user_follows').select('following_id').eq('follower_id', yo).limit(200).then(async ({ data }) => {
      const ids = (data || []).map((f) => f.following_id)
      if (!ids.length) return []
      return (await supabase.from('profiles').select('id,username,display_name,avatar_url,total_xp').in('id', ids)).data || []
    })).catch(() => []),
  ])
  const personas = personasQueCruzan(tienen, buscan, yo)
  const nada = (h, t, href, boton) => `<div class="app-nada"><b>${h}</b><p>${t}</p><a class="btn-primary" href="${href}">${boton}</a></div>`
  listas.cruza = lista(personas.map((p) => persona(p, fraseDePersona(p), 'app-si')).join('') || nada('Todavía nadie se cruza contigo', 'Marca las cartas que buscas y las que das, y aquí saldrá con quién cambiar.', '/mi-coleccion?ver=mercado', 'Ir a Cambios'))
  if (personas.length) {
    void cartasDe(listas.cruza, personas).catch(() => {})
  }
  listas.sigo = lista(nada('Aún no sigues a nadie', 'Entra en el perfil de alguien y toca «Seguir».', '/usuarios', 'Ver a todos'))
  if (sigue.length) {
    const { calculateLevel } = await import('./gamification.js')
    listas.sigo = lista(sigue.map((p) => persona(p, calculateLevel(p.total_xp || 0))).join(''))
    void import('./gente-vitrinas.js').then((m) => m.pintarVitrinasDeGente(listas.sigo)).catch(() => {})
  }
  // Se abre por los cruces, si los hay y nadie ha pedido otra cosa.
  if (pendiente) return ver(pendiente)
  if (personas.length && !elegida && !win.location.search && !win.location.hash && todos.classList.contains('active')) ver('cruza')
}

// ── MAZOS ── El primero (el que más juegas) lleva sus cartas de verdad en abanico.
export function montarMazos(win) {
  const doc = win.document
  doc.documentElement.classList.add('app-mazos')
  vigilar(win, doc.getElementById('mzLista'), () => {
    doc.querySelectorAll('#mzLista > .cm-mazo-tarjeta').forEach((t, i) => {
      poner(t, 'app-primero', i === 0)
      const nada = t.querySelector('.app-abanico')
      if (nada) return
      let fotos = []
      try { fotos = JSON.parse(t.dataset.fotos || '[]') } catch {}
      const s = doc.createElement('span')
      s.className = 'app-abanico'
      for (const cadena of fotos.slice(0, 3)) {
        const im = doc.createElement('img')
        im.alt = ''
        const resto = [...cadena]
        im.addEventListener('error', () => { if (resto.length) im.src = resto.shift(); else im.remove() })
        im.src = resto.shift()
        s.append(im)
      }
      t.querySelector('.cm-mazo-portada').append(s)
      const b = t.querySelector('.cm-mazo-probar')
      if (b) b.title = 'Probar una mano'
    })
  })
}

// ── PARTIDAS ── El porcentaje, las diez últimas y una sola lista de rivales. Las otras vistas
// (torneos, sueltas, estadísticas) son filas que se abren como pantalla suya.
const VISTAS = { torneos: ['Torneos', 'trophy', 'Los que has jugado, con sus rondas'], sueltas: ['Todas las partidas', 'gamepad', 'Una a una, con filtros'], stats: ['Estadísticas', 'barChart', 'Cruces, mazos y gráficas'] }
export function montarPartidas(win) {
  const doc = win.document
  const raiz = doc.documentElement
  raiz.classList.add('app-partidas')
  // Lo apunta js/app-temprano.js: la página quita `ver=torneos` de su dirección al abrirse.
  const sola = VISTAS[raiz.dataset.parte] ? raiz.dataset.parte : ''
  if (sola) {
    raiz.classList.add('app-partidas-parte')
    nombrarPantalla(win, VISTAS[sola][0])
    return
  }
  const caja = doc.getElementById('vista-resumen')
  if (!caja) return
  // Sin empates, no se cuentan.
  vigilar(win, doc.getElementById('partidasResumenJuego') || caja, () => { const e = caja.querySelector('.pr-e'); if (e) poner(e, 'app-cero', e.querySelector('b')?.textContent.trim() === '0') })
  const filas = doc.createElement('nav')
  filas.className = 'app-partes'
  filas.setAttribute('aria-label', 'Más de tus partidas')
  const fila = (href, [n, ic, d]) => `<a class="app-parte" data-parte="jugar" href="${href}"><span class="app-parte-ico" aria-hidden="true">${icons[ic]?.(24) || ''}</span><span><b>${n}</b><small>${d}</small></span>${icons.chevronRight(20)}</a>`
  filas.innerHTML = Object.entries(VISTAS).map(([k, v]) => fila(`/mis-partidas?ver=${k}&amp;parte=1`, v)).join('') + fila('/repeticiones', ['Repeticiones', 'eye', 'Vuelve a ver tus partidas'])
  caja.append(filas)
  // «Ver las 12» abre la misma pantalla que la fila, no otra pestaña.
  caja.addEventListener('click', (e) => {
    const b = e.target.closest('[data-pr-ver]')
    if (!b || !VISTAS[b.dataset.prVer]) return
    e.preventDefault()
    e.stopImmediatePropagation()
    win.location.assign(`/mis-partidas?ver=${b.dataset.prVer}&parte=1`)
  }, true)
}

// ── TORNEOS ── Tu próximo en grande y una agenda. Con uno en juego, se ven las tres vistas.
export function montarTorneos(win) {
  const doc = win.document
  const raiz = doc.documentElement
  raiz.classList.add('app-torneos')
  vigilar(win, doc.getElementById('listaTorneos'), () => {
    const seg = doc.getElementById('torneosSeg')
    if (!seg) return
    const vivo = Number(seg.querySelector('[data-vista-lista="vivo"] .tseg-n')?.textContent) || 0
    const enProximos = seg.querySelector('[data-vista-lista="proximos"]')?.classList.contains('activa')
    poner(raiz, 'app-ver-vistas', vivo > 0 || !enProximos)
    poner(seg.querySelector('[data-vista-lista="vivo"]'), 'con-vivo', vivo > 0)
  })
}

// ── GUÍAS ── (1658) Los temas, en cuadraditos de color con su icono (PINGU: «con los cuadraditos
// yo creo que está guay»). Eran pestañas que se deslizaban y la mitad no se veía.
const TEMAS = [
  [/primer|empez/i, 'compass', '#1f8a5d', '#0f5a44'], [/mazo|estrateg|compet/i, 'layers', '#7b55d8', '#45259a'], [/identific/i, 'search', '#2f83c9', '#14507f'],
  [/compr|vend|mercado/i, 'coins', '#b9770c', '#6e4204'], [/real|fake|fals/i, 'eye', '#c93a45', '#7d1e28'], [/histor|curios/i, 'bookOpen', '#0c857c', '#064d49'], [/colecc/i, 'cards', '#b45309', '#6b2f06'],
]
export const caraDeTema = (nombre) => { const t = TEMAS.find(([r]) => r.test(nombre)); return t ? { icono: t[1], a: t[2], b: t[3] } : { icono: 'bookOpen', a: '#2f6f9f', b: '#173f5f' } }
export function montarGuias(win) {
  const doc = win.document
  const lista = doc.getElementById('categoriesList')
  if (!lista) return
  vigilar(win, lista, () => {
    for (const a of lista.querySelectorAll('.ap-baldosa:not([data-cara])')) {
      const c = caraDeTema(a.querySelector('.ap-baldosa-nombre')?.textContent || '')
      a.dataset.cara = c.icono
      a.style.setProperty('--a', c.a)
      a.style.setProperty('--b', c.b)
      a.insertAdjacentHTML('afterbegin', `<span class="app-tema-ico" aria-hidden="true">${icons[c.icono]?.(26) || icons.bookOpen(26)}</span>`)
    }
    // Lo de Gente que era de guías (1658): las que ha escrito la gente, y pedir una.
    if (lista.querySelector('.ap-baldosa') && !doc.querySelector('.app-guias-gente')) {
      lista.insertAdjacentHTML('afterend', `<nav class="app-guias-gente" aria-label="Más guías"><a href="/usuarios?parte=1#guides">${icons.users(22)}<span><b>Quién las escribe</b><small>Las guías de cada persona</small></span></a><a href="/usuarios?parte=1#peticiones">${icons.helpCircle(22)}<span><b>Pide una guía</b><small>Vota las que faltan o propón la tuya</small></span></a></nav>`)
    }
  })
}
