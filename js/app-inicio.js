// INICIO EN LA APP (1632; rehecho en la 1640): pantalla y media. Lo que vale tu colección, lo
// de hoy en tarjetas con dibujo, las que más suben y tres temas del foro. Lo demás de la
// portada (guías, actividad, noticias) tiene su sección a un toque.
import { getSession } from './app.js'
import { artePokemonHtml } from './arte-pokemon.js'
import { escapeHtml } from './html.js'

// Un Pokémon para cada cosa: se reconoce la tarjeta sin leerla.
const DEX = { '/retos': 65, '/torneo': 448, '/torneos': 448, '/lanzamientos': 1007, '/foro': 441, '/tema': 441, '/noticias': 479, '/evento': 133, '/eventos': 133 }
export const dexDe = (ruta) => DEX[String(ruta || '').replace(/\.html$/, '').replace(/^(\/[a-z]+).*/, '$1')] || 25

export async function montarInicio(win) {
  const doc = win.document
  const yo = (await getSession().catch(() => null))?.user?.id
  if (!yo) return
  doc.documentElement.classList.add('app-inicio')

  const suben = () => {
    let d = null
    try { d = JSON.parse(win.localStorage.getItem('pd-app-suben') || 'null') } catch {}
    const rejilla = doc.querySelector('.hoy-rejilla')
    if (!rejilla || !d || d.de !== yo || !d.cartas?.length || Date.now() - d.en > 8 * 864e5) return
    let s = doc.querySelector('.app-suben-caja')
    if (!s) {
      s = doc.createElement('section')
      s.className = 'app-suben-caja'
      s.innerHTML = '<div class="pb-cab"><h2>Suben esta semana</h2><a class="ver-todo" href="/mi-coleccion?ver=movimientos">Ver todas</a></div><div class="app-suben"></div>'
      rejilla.after(s)
    }
    const t = s.querySelector('.app-suben')
    if (t.dataset.en === String(d.en)) return
    t.dataset.en = d.en
    // La ficha la escribió el Panel de este mismo móvil (panel.js), ya escapada.
    t.innerHTML = d.cartas.map((c) => c.ficha).join('')
    t.querySelectorAll('.mc-vistazo-ficha').forEach((f, i) => { f.querySelector('b').textContent = `+${Number(d.cartas[i].pct) || 0} %` })
  }

  // La noticia de los dos últimos días, si la hay, es una tarjeta más.
  const noticia = () => {
    const rejilla = doc.querySelector('.hoy-rejilla')
    const a = doc.querySelector('#noticiaPortada a[href*="/noticia"]')
    if (!rejilla || !a || rejilla.querySelector('.app-hoy-noticia')) return
    const caja = doc.getElementById('noticiaPortada')
    const cuando = caja.querySelector('time')?.dateTime
    const reciente = cuando ? Date.now() - Date.parse(cuando) < 2 * 864e5 : /hace \d+ (?:min|h|hora)|ahora|ayer/i.test(caja.textContent)
    const titulo = (caja.querySelector('h2 a, h3, .pb-not-titulo, .noticia-titulo, b, strong') || a).textContent.trim()
    if (!reciente || !titulo) return
    rejilla.insertAdjacentHTML('beforeend', `<a class="hoy-ficha app-hoy-noticia hoy-sec-noticias" href="${escapeHtml(a.getAttribute('href'))}" data-dex="/noticias"><b>${escapeHtml(titulo)}</b><span>Noticia</span></a>`)
  }

  const vestir = () => {
    noticia()
    suben()
    const rejilla = doc.querySelector('.hoy-rejilla')
    if (!rejilla) return
    const fichas = [...rejilla.querySelectorAll(':scope > .hoy-ficha')]
    if (!fichas.length) return
    if (!rejilla.querySelector('.app-hoy-titulo')) fichas[0].insertAdjacentHTML('beforebegin', '<h2 class="app-hoy-titulo">Para hoy</h2>')
    let tira = rejilla.querySelector('.app-hoy-tira')
    if (!tira) { tira = doc.createElement('div'); tira.className = 'app-hoy-tira'; rejilla.querySelector('.app-hoy-titulo').after(tira) }
    // Un repintado de hoy.js deja fichas nuevas fuera: las de antes se van.
    tira.replaceChildren(...fichas.sort((a, b) => a.classList.contains('hoy-hecho') - b.classList.contains('hoy-hecho')))
    for (const f of fichas) if (!f.querySelector('.app-hoy-arte')) f.insertAdjacentHTML('afterbegin', artePokemonHtml(dexDe(f.dataset.dex || f.getAttribute('href')), 'app-hoy-arte'))
  }
  win.addEventListener('storage', (e) => { if (e.key === 'pd-app-suben') suben() })
  let toca = false
  const ob = new win.MutationObserver(() => {
    if (toca) return
    toca = true
    win.requestAnimationFrame(() => { toca = false; vestir() })
  })
  for (const id of ['bienvenidaSeccion', 'noticiaPortada']) if (doc.getElementById(id)) ob.observe(doc.getElementById(id), { childList: true, subtree: true })
  vestir()
}
