// INICIO EN LA APP (1632; rehecho en la 1640, la 1643 y la 1658): lo que vale tu colección, lo
// de hoy en fichas, las noticias, las que más suben y seis temas del foro. Lo demás de la
// portada (guías, actividad) tiene su sección a un toque.
import { getSession } from './app.js'
import { escapeHtml } from './html.js'
import { icons } from './icons.js'
import { ANIO } from './tu-anio-fecha.js'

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

  // LAS NOTICIAS (1658), en carrusel con su foto: la grande de la portada y las siguientes.
  const noticias = () => {
    const rejilla = doc.querySelector('.hoy-rejilla')
    const L = []
    const primera = doc.querySelector('#noticiaPortada > .pb-noticia')
    if (primera) L.push({ href: primera.getAttribute('href'), titulo: primera.querySelector('strong')?.textContent, cuando: primera.querySelector('.pb-chip')?.textContent.split('·').pop(), img: primera.querySelector('img')?.getAttribute('src'), arte: primera.className.match(/arte-\d+/)?.[0] })
    for (const a of doc.querySelectorAll('#masNoticias .pb-masnot-item')) L.push({ href: a.getAttribute('href'), titulo: a.querySelector('b')?.textContent, cuando: a.querySelector('small')?.textContent, img: a.querySelector('img')?.getAttribute('src'), arte: a.querySelector('.pb-masnot-foto')?.className.match(/arte-\d+/)?.[0] })
    const buenas = L.filter((n) => n.titulo && n.href).slice(0, 6)
    if (!rejilla || !buenas.length) return
    let s = doc.querySelector('.app-noticias')
    if (!s) {
      s = doc.createElement('section')
      s.className = 'app-noticias'
      s.innerHTML = '<div class="pb-cab"><h2>Noticias</h2><a class="ver-todo" href="/noticias">Ver todas</a></div><div class="app-noticias-tira"></div>'
      rejilla.after(s)
    }
    const html = buenas.map((n) => `<a class="app-noticia" href="${escapeHtml(n.href)}"><span class="app-noticia-foto ${escapeHtml(n.arte || 'arte-1')}">${n.img ? `<img src="${escapeHtml(n.img)}" alt="" loading="lazy" decoding="async" onerror="this.remove()">` : ''}</span><b>${escapeHtml(n.titulo.trim())}</b><small>${escapeHtml((n.cuando || '').trim())}</small></a>`).join('')
    const t = s.lastElementChild
    if (t.dataset.html !== html) { t.dataset.html = html; t.innerHTML = html }
  }

  // «Lo más hablado» trae cuatro temas; aquí caben seis (1658, PINGU: «muestra solo 3 temas»).
  let pedidos = null
  const masTemas = () => {
    const ul = doc.querySelector('#foroVivo .pb-foro-cuatro')
    if (!ul || ul.children.length >= 6) return
    const ids = [...ul.querySelectorAll('a')].map((a) => a.getAttribute('href').split('/').pop())
    pedidos ||= (async () => {
      const [{ supabase }, { perfilesPorId }, { foroHtml }] = await Promise.all([import('./supabase.js'), import('./foro-comun.js'), import('./portada-bloques.js')])
      const { data: salas } = await supabase.from('forum_boards').select('id, name, is_hidden')
      const ven = (salas || []).filter((f) => !f.is_hidden)
      const { data } = await supabase.from('forum_threads').select('id, title, prefix, post_count, last_post_at, created_at, author_id, last_post_author_id, board_id').in('board_id', ven.map((f) => f.id)).order('last_post_at', { ascending: false }).limit(10)
      const temas = (data || []).filter((t) => !ids.includes(String(t.id))).slice(0, 2)
      if (!temas.length) return []
      const perfiles = await perfilesPorId(temas.map((t) => t.last_post_author_id || t.author_id))
      const d = doc.createElement('div')
      d.innerHTML = foroHtml({ temas, perfiles, foros: Object.fromEntries(ven.map((f) => [f.id, f.name])), sesion: true, tope: 2 })
      return [...d.querySelectorAll('li')]
    })().catch(() => [])
    void pedidos.then((L) => { const u = doc.querySelector('#foroVivo .pb-foro-cuatro'); if (u && u.children.length < 6) u.append(...L.map((x) => x.cloneNode(true)).slice(0, 6 - u.children.length)) })
  }

  // Lo de estos días (1657): el Adviento y «Tu 2026», dos fichas más de «Para hoy». Arriba del
  // todo, las dos tiras de la web se pisaban y empujaban fuera lo de cada día.
  const fiestas = (caja) => {
    const tira = doc.querySelector('#adviento .adv-tira-toque')
    const anio = doc.querySelector('#tuAnio .tat')
    let f = caja.querySelector('.app-fiestas')
    if (!tira && !anio) return f?.remove()
    if (!f) {
      f = doc.createElement('div')
      f.className = 'app-fiestas'
      f.addEventListener('click', (e) => {
        if (!e.target.closest('.app-fiesta-adviento')) return
        ;(doc.querySelector('#adviento [data-adv-abrir]') || doc.querySelector('#adviento [data-adv-ver]'))?.click()
      })
    }
    if (f.parentElement !== caja) caja.append(f)
    const abrir = doc.querySelector('#adviento [data-adv-abrir]')?.dataset.advAbrir
    const html = [
      tira ? `<button type="button" class="app-fiesta app-fiesta-adviento"><b>${abrir ? 'Casilla de hoy' : 'Hoy, abierta'}</b><span>Adviento</span><i aria-hidden="true">${abrir ? Number(abrir) : icons.gift(28)}</i></button>` : '',
      anio ? `<a class="app-fiesta app-fiesta-anio" href="${escapeHtml(anio.getAttribute('href'))}"><b>Tu ${ANIO}</b><span>Ver mi año</span><i aria-hidden="true">${[...anio.querySelectorAll('.tat-cartas img')].slice(0, 2).map((x) => `<img src="${escapeHtml(x.src)}" alt="" onerror="this.remove()">`).join('')}</i></a>` : '',
    ].join('')
    if (f.dataset.html !== html) { f.dataset.html = html; f.innerHTML = html }
  }

  const vestir = () => {
    suben()
    noticias()
    masTemas()
    const rejilla = doc.querySelector('.hoy-rejilla')
    if (!rejilla) return
    const fichas = [...rejilla.querySelectorAll(':scope > .hoy-ficha')]
    if (!fichas.length) { const c = rejilla.querySelector('.app-hoy'); if (c) fiestas(c); return }
    if (!rejilla.querySelector('.app-hoy-titulo')) fichas[0].insertAdjacentHTML('beforebegin', '<h2 class="app-hoy-titulo">Para hoy</h2>')
    let caja = rejilla.querySelector('.app-hoy')
    if (!caja) { caja = doc.createElement('div'); caja.className = 'app-hoy'; rejilla.querySelector('.app-hoy-titulo').after(caja) }
    // Un repintado de hoy.js deja fichas nuevas fuera: las de antes se van. Los retos, los
    // primeros mientras quede alguno (el CSS los baja al acabarlos).
    caja.replaceChildren(...fichas.sort((x, y) => y.classList.contains('hoy-retos') - x.classList.contains('hoy-retos')))
    fiestas(caja)
    for (const f of fichas) {
      const set = Boolean(f.querySelector('.hoy-ficha-logo'))
      f.classList.toggle('app-hoy-set', set)
      // «Delta Reign, 3 ene»: lo enseña la hoja de «Tú» (1648).
      const nombre = f.querySelector('.hoy-ficha-logo')?.textContent.trim() || f.querySelector('.hoy-ficha-logo img')?.alt
      if (set && nombre) try { win.localStorage.setItem('pd-app-set', `${nombre}, ${f.querySelector('b').textContent.replace(/^Sale (el )?/, '').trim()}`) } catch {}
    }
  }
  win.addEventListener('storage', (e) => { if (e.key === 'pd-app-suben') suben() })
  let toca = false
  const ob = new win.MutationObserver(() => {
    if (toca) return
    toca = true
    win.requestAnimationFrame(() => { toca = false; vestir() })
  })
  for (const id of ['bienvenidaSeccion', 'noticiaPortada', 'masNoticias', 'foroVivo', 'tuAnio']) if (doc.getElementById(id)) ob.observe(doc.getElementById(id), { childList: true, subtree: true })
  vestir()
}
