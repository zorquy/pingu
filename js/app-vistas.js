// PANTALLAS CON UNA COSA GRANDE (tanda 1645, solo en la app). Retos, Buscar y Cruces enseñan
// primero lo que toca: el reto siguiente, la carta que buscas, el cambio que os cuadra. Se
// visten los nodos que ya pinta cada página; aquí solo se ordenan y se les pone un nombre.
import { icons } from './icons.js'

const NUMEROS = ['', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis']
// Un vigía que mira una vez por fotograma, para no repetir con cada nodo que llega.
export function vigilar(win, nodo, hacer, opciones = { childList: true, subtree: true }) {
  if (!nodo) return
  let toca = false
  const ob = new win.MutationObserver(() => {
    if (toca) return
    toca = true
    win.requestAnimationFrame(() => { toca = false; hacer() })
  })
  ob.observe(nodo, opciones)
  hacer()
}
// El nombre de una parte en la barra de arriba, que puede montarse después que esto.
export function nombrarPantalla(win, nombre) {
  vigilar(win, win.document.querySelector('.nav-inner'), () => {
    const c = win.document.querySelector('.bm-cab-titulo')
    if (c && c.dataset.nombre !== nombre) { c.dataset.nombre = nombre; c.classList.add('app-nombrada') }
  })
}
export const poner = (el, c, si) => { if (el.classList.contains(c) !== si) el.classList.toggle(c, si) }

// ── RETOS ── El que toca, en grande; los demás, en lista; los hechos, abajo y apagados.
// `quedan`: cuántos faltan. Puro, para las pruebas.
export function fraseDeRetos(quedan, total = 6) {
  if (quedan <= 0) return '¡Los seis, hechos!'
  if (quedan >= total) return 'Seis retos para hoy'
  return quedan === 1 ? 'Te queda uno' : `Te quedan ${NUMEROS[quedan] || quedan}`
}
export function montarRetos(win) {
  const doc = win.document
  const lista = doc.getElementById('rtLista')
  const cab = doc.querySelector('.rt-cabecera')
  if (!lista || !cab) return
  doc.documentElement.classList.add('app-retos')
  const frase = doc.createElement('div')
  frase.className = 'app-rt-frase'
  frase.innerHTML = '<b></b><span></span>'
  cab.prepend(frase)
  const escribir = (el, t) => { if (el.textContent !== t) el.textContent = t }
  const vestir = () => {
    const todos = [...lista.querySelectorAll('.rt-reto')]
    // `.hecho` lo lleva el renglón del estado, no la ficha (js/retos.js).
    const hecho = (r) => Boolean(r.querySelector('.rt-reto-estado.hecho'))
    const quedan = todos.filter((r) => !hecho(r))
    // El que dejaste a medias va antes que uno sin tocar.
    const aMedias = quedan.find((r) => /^A medias/.test(r.querySelector('.rt-reto-estado')?.textContent || ''))
    const primero = aMedias || quedan[0]
    for (const r of todos) { poner(r, 'app-hecho', hecho(r)); poner(r, 'app-siguiente', r === primero) }
    if (primero) primero.dataset.boton = aMedias ? 'Seguir' : 'Jugar'
    escribir(frase.querySelector('b'), fraseDeRetos(quedan.length, todos.length))
    const n = (s) => Number(doc.querySelector(`#rtDia ${s} b`)?.textContent.replace(/\D/g, '')) || 0
    const racha = n('.rt-fuego')
    const trozos = [n('.rt-xp') ? `${n('.rt-xp')} XP hoy` : '', racha ? `${racha} ${racha === 1 ? 'día seguido' : 'días seguidos'}` : ''].filter(Boolean)
    escribir(frase.querySelector('span'), trozos.join(' · ') || (quedan.length ? 'Nuevos cada medianoche' : 'Mañana hay seis nuevos'))
  }
  vigilar(win, lista, vestir, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'], characterData: true })
  vigilar(win, doc.getElementById('rtDia'), vestir)
}

// ── BUSCAR ── La primera carta, en grande con su precio y «Añadir»; las demás, en una fila;
// lo que no son cartas, junto bajo «También».
export function montarBuscar(win) {
  const doc = win.document
  const caja = doc.getElementById('searchResults')
  if (!caja) return
  const vestir = () => {
    const cartas = [...caja.querySelectorAll('.bs-grupo')].find((g) => g.querySelector('.bs-mejor, .bs-rejilla'))
    const todo = Boolean(caja.querySelector('.bs-todo')) || Boolean(cartas)
    poner(caja, 'app-todo', todo && Boolean(caja.querySelector('.bs-grupo')) && !caja.querySelector('#bsVistos'))
    if (cartas && !caja.querySelector('.app-primera') && !cartas.querySelector('.bs-aviso')) {
      const a = cartas.querySelector('.bs-mejor') || cartas.querySelector('.bs-rejilla > .bs-baldosa')
      if (a) {
        a.classList.add('app-primera')
        const b = doc.createElement('button')
        b.type = 'button'
        b.className = 'app-primera-anadir'
        b.addEventListener('click', async () => {
          b.disabled = true
          const { abrirCartaDeEnlace } = await import('./ficha-rapida.js')
          const abierta = await abrirCartaDeEnlace(a.href, { luego: 'anadir' }).catch(() => false)
          b.disabled = false
          if (!abierta) win.location.assign(a.href)
        })
        const hueco = doc.createElement('div')
        hueco.className = 'app-primera-caja'
        // La foto pequeña de la fila se ve grande: la de buena calidad.
        const foto = a.querySelector('.bs-foto')
        if (foto?.src.endsWith('/low.webp')) foto.src = foto.src.replace('/low.webp', '/high.webp')
        // Nombre, dónde y precio, juntos al lado: la ficha y la fila los traen distintos.
        const datos = doc.createElement('span')
        datos.className = 'app-primera-datos'
        const [nombre, donde, precio] = ['.bs-baldosa-nombre, .bs-texto b', 'small', '.bs-precio'].map((s) => a.querySelector(s))
        const tit = doc.createElement('b')
        tit.textContent = nombre?.textContent || ''
        datos.append(...[tit, donde, precio].filter(Boolean))
        nombre?.remove()
        a.querySelector('.bs-texto')?.remove()
        a.append(datos)
        cartas.before(hueco)
        hueco.append(a, b)
        // «Lo más probable» se queda sin nada: fuera.
        if (!cartas.querySelector('a')) cartas.remove()
      }
    }
    // Lo que tienes lo dice la marca, que llega después.
    const caj = caja.querySelector('.app-primera-caja')
    if (caj) {
      const tengo = caj.querySelector('.mk-tengo, .mk-fila-tengo')
      const n = tengo ? Number(tengo.textContent.replace(/\D/g, '')) || 1 : 0
      const t = n ? `Tienes ${n} · Añadir` : 'Añadir'
      const b = caj.querySelector('.app-primera-anadir')
      if (b.textContent !== t) b.textContent = t
    }
    const otros = [...caja.querySelectorAll('.bs-grupo')].filter((g) => g !== cartas && g.querySelector('.bs-fila:not(.bs-cartas, .bs-japon)'))
    if (cartas && otros.length && !caja.querySelector('.app-tambien')) {
      otros[0].insertAdjacentHTML('beforebegin', '<p class="bs-seccion app-tambien" aria-hidden="true">También</p>')
    }
  }
  vigilar(win, caja, vestir)
}

// ── CRUCES ── La fila entera propone; el nombre lleva a su perfil y el sobre, a escribirle.
export function montarCruces(win) {
  const doc = win.document
  const panel = doc.getElementById('mcCambiosPanel')
  if (!panel) return
  panel.addEventListener('click', (e) => {
    const fila = e.target.closest('.mc-cruce-t')
    if (!fila || e.target.closest('button, .mc-cruce-cabeza a, input, label')) return
    const b = fila.querySelector('[data-proponer]')
    if (!b) return
    // En captura: si no, la foto abriría la ficha de la carta.
    e.preventDefault()
    e.stopPropagation()
    b.click()
  }, true)
  const flechas = () => {
    for (const s of panel.querySelectorAll('.mc-cruce-solo:not([data-app])')) {
      s.dataset.app = ''
      s.insertAdjacentHTML('beforeend', `<span class="app-cruce-ir" aria-hidden="true">${icons.chevronRight(20)}</span>`)
    }
  }
  vigilar(win, panel, flechas)
}

// ── EL PERFIL (1646) ── La persona en el centro y su colección debajo; Aprender, Jugar y
// Comunidad, en tres filas que se abren como pantalla propia (`?ver=…&parte=1`): así «atrás»
// vuelve al perfil, y no hay una fila de pestañas dentro de otra.
const PARTES = {
  coleccion: ['Colección', 'cards', [['cambios', 'para cambiar']]],
  aprender: ['Aprender', 'bookOpen', [['guides', 'guía', 'guías'], ['logros', 'logro', 'logros']]],
  jugar: ['Jugar', 'trophy', [['torneos', 'torneo', 'torneos']]],
  comunidad: ['Comunidad', 'messageSquare', [['conpokedoc', 'con PokeDoc'], ['foro', 'en el foro']]],
}
// «4 guías · 2 logros». Puro, para las pruebas.
export const resumenDeParte = (parte, cuentas) => PARTES[parte][2].map(([k, uno, varios]) => (Number(cuentas[k]) ? `${cuentas[k]} ${varios && Number(cuentas[k]) !== 1 ? varios : uno}` : '')).filter(Boolean).join(' · ')
export function montarPartesDelPerfil(win) {
  const doc = win.document
  const raiz = doc.documentElement
  const pest = doc.getElementById('profileTabs')
  const cuerpo = doc.querySelector('.perfil-cuerpo')
  if (!pest || !cuerpo) return
  const sola = PARTES[raiz.dataset.parte] ? raiz.dataset.parte : ''
  raiz.classList.add('app-perfil')
  if (sola) {
    raiz.classList.add('app-perfil-parte')
    raiz.classList.remove('app-flota')
    nombrarPantalla(win, PARTES[sola][0])
    return
  }
  const caja = doc.createElement('nav')
  caja.className = 'app-partes'
  caja.setAttribute('aria-label', 'Lo demás del perfil')
  cuerpo.after(caja)
  let antes = ''
  vigilar(win, pest, () => {
    const vistas = [...pest.querySelectorAll('[data-pgrupo]')].filter((b) => !b.hidden && !b.classList.contains('active')).map((b) => b.dataset.pgrupo)
    const cuentas = {}
    for (const b of pest.querySelectorAll('[data-ptab]')) cuentas[b.dataset.ptab] = b.hidden ? 0 : b.querySelector('.pest-cuenta')?.textContent || 0
    const html = vistas.map((g) => {
      const u = new URL(win.location.href)
      u.searchParams.set('ver', g)
      u.searchParams.set('parte', '1')
      const s = resumenDeParte(g, cuentas)
      return `<a class="app-parte" data-parte="${g}" href="${`${u.pathname}${u.search}`.replace(/&/g, '&amp;')}"><span class="app-parte-ico" aria-hidden="true">${icons[PARTES[g][1]]?.(24) || ''}</span><span><b>${PARTES[g][0]}</b>${s ? `<small>${s}</small>` : ''}</span>${icons.chevronRight(20)}</a>`
    }).join('')
    if (html !== antes) { antes = html; caja.innerHTML = html ? `<h2>${raiz.classList.contains('app-de-otro') ? 'Más de su perfil' : 'Lo tuyo'}</h2>${html}` : '' }
  }, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class'] })
}

// ── LANZAMIENTOS (1646) ── El logo del que viene, en grande sobre sus propios colores.
export function montarLanzamientos(win) {
  const doc = win.document
  doc.documentElement.classList.add('app-lanza')
  vigilar(win, doc.getElementById('proximoDestacado'), () => {
    const cartel = doc.querySelector('.lanz-cartel')
    const logo = cartel?.querySelector('.lanzamiento-logo-grande')
    if (!cartel || cartel.querySelector('.app-lanz-fondo')) return
    const f = doc.createElement('span')
    f.className = 'app-lanz-fondo'
    f.setAttribute('aria-hidden', 'true')
    if (logo?.src && !logo.hidden) { const i = doc.createElement('img'); i.alt = ''; i.referrerPolicy = 'no-referrer'; i.src = logo.src; i.addEventListener('error', () => i.remove()); f.append(i) }
    cartel.prepend(f)
  })
}

// ── UN TORNEO (1646) ── El día en grande, lo que te toca y cómo va la tabla sin cambiar de
// pestaña: las cuatro primeras filas y la tuya, copiadas de la clasificación de verdad.
export function montarTorneo(win) {
  const doc = win.document
  const raiz = doc.documentElement
  raiz.classList.add('app-torneo')
  const tabla = doc.getElementById('clasificacionContenido')
  const info = doc.getElementById('torneoInfoCaja')
  if (!tabla || !info) return
  vigilar(win, tabla, () => {
    const filas = [...tabla.querySelectorAll('tbody tr')].filter((t) => t.querySelector('.torneo-pos'))
    const mia = filas.findIndex((t) => t.classList.contains('torneo-fila-yo'))
    const cuales = [...filas.slice(0, 4), ...(mia > 3 ? [filas[mia]] : [])].map((t) => ({
      yo: t.classList.contains('torneo-fila-yo'),
      puesto: t.querySelector('.torneo-pos').textContent.trim(),
      nombre: (t.querySelector('[data-historial]') || t.children[1]).textContent.replace(/\s+/g, ' ').trim(),
      puntos: t.querySelector('td strong')?.textContent.trim() || '0',
      cara: t.querySelector('.mini-avatar'),
    }))
    let caja = doc.querySelector('.app-tabla')
    const firma = JSON.stringify(cuales.map(({ cara, ...x }) => x))
    if (caja?.dataset.firma === firma) return
    caja?.remove()
    if (!cuales.length) return
    caja = doc.createElement('section')
    caja.className = 'app-tabla'
    caja.dataset.firma = firma
    caja.innerHTML = `<button type="button">Clasificación${icons.chevronRight(18)}</button><ol></ol>`
    // Los textos, como texto: el nombre lo escribió una persona.
    for (const x of cuales) {
      const li = doc.createElement('li')
      if (x.yo) li.className = 'yo'
      const con = (etiqueta, texto) => { const e = doc.createElement(etiqueta); e.textContent = texto; return e }
      li.append(con('i', x.puesto), ...(x.cara ? [x.cara.cloneNode(true)] : []), con('b', x.nombre), con('span', `${x.puntos} pts`))
      caja.querySelector('ol').append(li)
    }
    caja.querySelector('button').addEventListener('click', () => doc.querySelector('[data-pestana="clasificacion"]')?.click())
    info.before(caja)
  })
}

// ── EL GLOSARIO (1652) ── La palabra de hoy en grande, las definiciones enteras y el abecedario
// al lado, que se recorre con el dedo. El buscador y los temas salen con la lupa de la barra.
export function montarGlosario(win) {
  const doc = win.document
  const raiz = doc.documentElement
  const lista = doc.getElementById('glosarioLista')
  if (!lista) return
  raiz.classList.add('app-glosario')
  const lupa = doc.createElement('button')
  lupa.type = 'button'
  lupa.id = 'glosarioLupa'
  lupa.className = 'app-mudado'
  lupa.addEventListener('click', () => {
    const campo = doc.getElementById('glosarioBuscar')
    if (raiz.classList.toggle('app-buscando')) { win.scrollTo(0, 0); campo?.focus() } else if (campo?.value) { campo.value = ''; campo.dispatchEvent(new win.Event('input', { bubbles: true })) }
  })
  doc.body.append(lupa)
  const letras = doc.createElement('nav')
  letras.className = 'app-letras'
  letras.setAttribute('aria-label', 'Por letra')
  doc.body.append(letras)
  const globo = doc.createElement('b')
  globo.className = 'app-letra-globo'
  globo.setAttribute('aria-hidden', 'true')
  globo.hidden = true
  doc.body.append(globo)
  let hay = ''
  vigilar(win, lista, () => {
    let antes = ''
    const son = []
    for (const d of lista.querySelectorAll('.glosario-termino')) {
      const primera = !d.hidden && d.dataset.letra !== antes
      poner(d, 'app-primera', primera)
      if (primera) son.push(d.dataset.letra)
      if (!d.hidden) antes = d.dataset.letra
    }
    if (son.join('') === hay) return
    hay = son.join('')
    letras.innerHTML = son.length > 3 ? son.map((l) => `<button type="button" data-l="${l}" aria-label="Ir a la ${l}">${l}</button>`).join('') : ''
  }, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] })
  let puesta = ''
  const ir = (l) => {
    if (!l || l === puesta) return
    puesta = l
    globo.textContent = l
    lista.querySelector(`.app-primera[data-letra="${l}"]`)?.scrollIntoView({ block: 'start', behavior: 'instant' })
    try { win.navigator.vibrate?.(8) } catch { /* sin vibración */ }
  }
  const debajo = (y) => { const b = [...letras.children]; if (!b.length) return ''; const r = letras.getBoundingClientRect(); return b[Math.max(0, Math.min(b.length - 1, Math.floor(((y - r.top) / r.height) * b.length)))].dataset.l }
  letras.addEventListener('click', (e) => { puesta = ''; ir(e.target.closest('[data-l]')?.dataset.l) })
  letras.addEventListener('pointerdown', (e) => { letras.setPointerCapture?.(e.pointerId); puesta = ''; globo.hidden = false; ir(debajo(e.clientY)) })
  letras.addEventListener('pointermove', (e) => { if (!globo.hidden) ir(debajo(e.clientY)) })
  for (const ev of ['pointerup', 'pointercancel']) letras.addEventListener(ev, () => { globo.hidden = true })
}
