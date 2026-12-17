// LA HOJA DE COMPARTIR (871; por redes desde la 988), una para toda la web.
//
// PINGU (988): «quitaría la opción de texto y pondría dos: Instagram o X; en
// Instagram, que sea una story o un post; y que puedas compartirlo o
// descargarlo». Así que dos pestañas —Instagram y X— y, en Instagram, dos
// formas: Historia (1080×1920, la pantalla entera) y Publicación (1080×1350,
// lo más alto que el muro enseña sin recortar). En X, la apaisada (1200×630)
// y «Publicar en X» con el texto. Debajo, «Compartir…» (la hoja del sistema;
// sin ella, se descarga) y «Descargar».
//
//   abrirHojaCompartir({ titulo, texto, imagen, nombre, x })
//     texto:  lo que acompaña a la imagen y lo que se escribe en X (con sus
//             emojis, la norma de la 568)
//     imagen: (formato) => canvas | Promise<canvas>, con formato 'historia'
//             (la vertical de 1080×1350) o 'apaisada'. La historia de
//             1080×1920 la monta ESTA hoja con la vertical encima de su
//             propio fondo, así ninguna pantalla tiene que dibujar tres
//             formas. Sin `imagen`, solo el texto (Compartir y Copiar).
//     nombre: el del fichero, sin extensión («mi-dia-77»)
//     historiaPropia: la pantalla dibuja también la historia de 1080×1920
//             (`imagen('larga')`), en vez de la vertical sobre ella misma
//             difuminada (997, PINGU: «se ve que es la publicación y por
//             detrás otra más grande»)
//     x:      { texto, url } (880): lo que se escribe en X; sin él, `texto`
//     opciones: (1070) lo que se puede elegir del DIBUJO, además de la red y
//             la forma: { disenos: [{ id, nombre }], fondos: [{ id, nombre,
//             muestra }], puesto: true si hay un puesto que enseñar o no,
//             recordar: clave de localStorage para lo último elegido }. La
//             pantalla recibe lo elegido como segundo argumento de `imagen`
//             (`{ diseno, fondo, puesto }`), y `texto` puede ser una función
//             de eso mismo (el puesto sale también en el texto).
//             interruptores: (1518) [{ id, texto, icono, alCambiar }], botones
//             que se encienden y se apagan (los euros de tu año, tu enlace
//             público). Empiezan APAGADOS (o como dice `inicial`, lo que ya
//             está así fuera de la hoja) y no se recuerdan: lo que enseña
//             algo tuyo se enciende a propósito cada vez. Llegan en lo
//             elegido (`eleccion[id]`); `alCambiar(valor)` puede devolver
//             false para que el botón se quede como estaba (si falla lo de
//             guardar el enlace, no se enciende).
//
// Es un <dialog>: desde abajo en el móvil, centrado en el PC. Entra por
// `import()` y mete su hoja: la portada no paga nada.
import { escapeHtml } from './html.js'
import { hojaInyectada } from './hoja.js'
import { icon, icons } from './icons.js'
import { showToast } from './toast.js'
import { prepararMarco } from './redes-marco.js'
import { matrizQR } from './qr.js'
import { compartidoDeNombre, enlaceDeImagen } from './invitar-puro.js'

// Dos iconos que solo se ven aquí: dibujados aquí y no en icons.js, que lo
// baja la portada (la 452).
const iconoInstagram = (s) => icon('<rect x="2" y="2" width="20" height="20" rx="5"></rect><circle cx="12" cy="12" r="4"></circle><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"></line>', s)
const iconoDescargar = (s) => icon('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line>', s)

// Las formas que se pueden mandar: de qué red son, qué dibujo piden a la
// pantalla y cómo se llama el fichero.
export const FORMAS = {
  // «Enviar» (1598, PINGU: «la opción principal debería ser compartir en WhatsApp…
  // que luego tú elijas la aplicación»): la apaisada, que en un chat se ve entera.
  enviar: { red: 'enviar', nombre: 'Enviar', pide: 'apaisada', sufijo: '', medida: 'Apaisada · se ve entera en un chat' },
  historia: { red: 'instagram', nombre: 'Historia', pide: 'historia', sufijo: '-historia', medida: '1080 × 1920 · vertical, para una historia' },
  publicacion: { red: 'instagram', nombre: 'Publicación', pide: 'historia', sufijo: '', medida: '1080 × 1350 · para el muro, sin recortes' },
  apaisada: { red: 'x', nombre: 'Para X', pide: 'apaisada', sufijo: '-x', medida: '1200 × 630 · apaisada, como la tarjeta de X' },
}
export const ALTO_HISTORIA = 1920

// La historia de verdad: la vertical (1080×1350) en medio de un lienzo de
// 1080×1920 cuyo fondo es ella misma, ampliada y desenfocada. Así no hay
// bandas de color de otra cosa y vale para cualquier dibujo.
// `invita` (1327, G1): { corto, qr } de quien comparte. Va en la franja de
// abajo, la del fondo desenfocado, que en una historia está libre siempre: una
// píldora blanca con el QR a /r/<tú>/<qué> y tu dirección corta.
// Encoger a 1/32 en dos pasos y ampliar en dos con suavizado: un desenfoque de ~32 px que no
// depende de `ctx.filter` (que Safari ignora en el lienzo).
export function desenfocado(ctx, imagen, { x, y, w, h }, doc = document) {
  const paso = (fuente, ancho, alto) => {
    const c = doc.createElement('canvas')
    c.width = Math.max(1, Math.round(ancho))
    c.height = Math.max(1, Math.round(alto))
    const k = c.getContext('2d')
    k.imageSmoothingEnabled = true
    k.imageSmoothingQuality = 'high'
    k.drawImage(fuente, 0, 0, c.width, c.height)
    return c
  }
  // Bajar y volver a subir por un paso intermedio: de golpe, se ven los cuadros.
  const medio = paso(imagen, w / 8, h / 8)
  const chico = paso(medio, w / 32, h / 32)
  const suave = paso(paso(chico, w / 16, h / 16), w / 6, h / 6)
  ctx.save()
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(suave, x, y, w, h)
  ctx.restore()
}

export function historiaDe(vertical, doc = document, invita = null) {
  const W = vertical.width || 1080
  const H = Math.round((W * ALTO_HISTORIA) / 1080)
  const lienzo = doc.createElement('canvas')
  lienzo.width = W
  lienzo.height = H
  const ctx = lienzo.getContext('2d')
  const escala = Math.max(W / vertical.width, H / vertical.height)
  const fw = vertical.width * escala
  const fh = vertical.height * escala
  // El fondo desenfocado SIN `ctx.filter` (1578): Safari en el iPhone no lo aplica y
  // dejaba el fondo nítido, otra copia de la imagen detrás de la imagen (PINGU: «las
  // imágenes se suelen generar mal para stories»). Se encoge mucho y se vuelve a
  // ampliar con suavizado, que desenfoca igual en todos, y se oscurece encima.
  desenfocado(ctx, vertical, { x: (W - fw) / 2, y: (H - fh) / 2, w: fw, h: fh }, doc)
  ctx.fillStyle = 'rgba(0, 0, 0, 0.32)'
  ctx.fillRect(0, 0, W, H)
  // La vertical, a lo ancho y con un margen pequeño, centrada.
  const m = Math.round(W * 0.04)
  const w = W - m * 2
  const h = Math.round((vertical.height * w) / vertical.width)
  const x = m
  const y = Math.round((H - h) / 2)
  ctx.save()
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)'
  ctx.shadowBlur = 40
  ctx.shadowOffsetY = 12
  ctx.beginPath()
  ctx.roundRect?.(x, y, w, h, 32)
  if (!ctx.roundRect) ctx.rect(x, y, w, h)
  ctx.fillStyle = '#000'
  ctx.fill()
  ctx.restore()
  ctx.save()
  ctx.beginPath()
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, 32)
  else ctx.rect(x, y, w, h)
  ctx.clip()
  ctx.drawImage(vertical, x, y, w, h)
  ctx.restore()
  if (invita?.qr && invita?.corto) estamparInvitacion(ctx, { W, H, abajo: y + h, invita })
  return lienzo
}

export function estamparInvitacion(ctx, { W, H, abajo, invita }) {
  const hueco = H - abajo
  const alto = Math.min(176, Math.round(hueco * 0.62))
  if (alto < 96) return
  const lado = alto - 32
  ctx.save()
  ctx.font = `700 ${Math.round(alto * 0.25)}px Outfit, Inter, sans-serif`
  const anchoTexto = Math.max(ctx.measureText(invita.corto).width, 260)
  const ancho = Math.min(W - 80, lado + 48 + anchoTexto + 40)
  const x = Math.round((W - ancho) / 2)
  const y = Math.round(abajo + (hueco - alto) / 2)
  ctx.shadowColor = 'rgba(0, 0, 0, 0.35)'
  ctx.shadowBlur = 24
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  if (ctx.roundRect) ctx.roundRect(x, y, ancho, alto, alto / 2.4)
  else ctx.rect(x, y, ancho, alto)
  ctx.fill()
  ctx.shadowColor = 'transparent'
  // El QR, con dos módulos de margen blanco (la píldora ya es blanca).
  const m = matrizQR(invita.qr)
  const mod = lado / (m.length + 2)
  const qx = x + 24
  const qy = y + 16
  ctx.fillStyle = '#0d1b2a'
  m.forEach((fila, j) => fila.forEach((v, i) => { if (v) ctx.fillRect(qx + (i + 1) * mod, qy + (j + 1) * mod, Math.ceil(mod), Math.ceil(mod)) }))
  const tx = qx + lado + 24
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#52717f'
  ctx.font = `600 ${Math.round(alto * 0.16)}px Inter, sans-serif`
  ctx.fillText('Escanéalo y únete', tx, y + alto * 0.42)
  ctx.fillStyle = '#0d1b2a'
  ctx.font = `700 ${Math.round(alto * 0.25)}px Outfit, Inter, sans-serif`
  ctx.fillText(invita.corto, tx, y + alto * 0.76, x + ancho - tx - 24)
  ctx.restore()
}

// Quién invita con la imagen: tu dirección si tienes cuenta y usuario (una
// tienda no: no trae gente con /r/). Sin cuenta o sin red, nadie: la imagen
// sale como siempre.
async function invitacionDe(nombre) {
  try {
    const { getSession, getProfile } = await import('./app.js')
    const s = await getSession()
    if (!s?.user?.id) return null
    const p = await getProfile(s.user.id)
    if (!p?.username || p.tipo === 'tienda') return null
    return enlaceDeImagen(p.username, compartidoDeNombre(nombre))
  } catch { return null }
}

let dialogo = null

function asegurarDialogo() {
  if (dialogo) return dialogo
  dialogo = document.createElement('dialog')
  dialogo.className = 'ch-hoja'
  dialogo.setAttribute('aria-labelledby', 'chTitulo')
  document.body.appendChild(dialogo)
  dialogo.addEventListener('click', (e) => {
    // Tocar el velo (el propio <dialog>, fuera de su caja) cierra.
    if (e.target === dialogo) dialogo.close()
  })
  return dialogo
}

async function copiar(texto) {
  try {
    await navigator.clipboard.writeText(texto)
    showToast('Copiado. ¡Pégalo donde quieras presumir!', 'success')
    return true
  } catch {
    showToast('No se ha podido copiar.')
    return false
  }
}

// «Compartir…» con la imagen: la hoja del sistema si deja mandar ficheros
// (el móvil: Instagram, WhatsApp, X); si no (el PC), se descarga y se dice.
async function compartirImagen(lienzo, nombreFichero, texto) {
  const { comoBlob, descargarLienzo } = await import('./imagen-compartir.js')
  try {
    const fichero = new File([await comoBlob(lienzo)], nombreFichero, { type: 'image/png' })
    if (navigator.canShare?.({ files: [fichero] })) {
      await navigator.share({ files: [fichero], text: texto })
      return
    }
  } catch (err) {
    if (err?.name === 'AbortError') return
  }
  await descargarLienzo(lienzo, nombreFichero)
  showToast('Descargada. Súbela desde tu galería.', 'success')
}

// Lo elegido del dibujo (1070): lo recordado si sigue existiendo entre lo que
// se ofrece, y si no, lo primero. Puro, para probarlo en Node.
export function eleccionInicial(opciones = {}, recordada = null) {
  const ids = (lista) => (lista || []).map((o) => o.id)
  const de = (lista, valor) => (ids(lista).includes(valor) ? valor : ids(lista)[0] || null)
  return {
    diseno: de(opciones.disenos, recordada?.diseno),
    fondo: de(opciones.fondos, recordada?.fondo),
    puesto: Boolean(opciones.puesto) && recordada?.puesto !== false,
    ...Object.fromEntries((opciones.interruptores || []).map((o) => [o.id, Boolean(o.inicial)])),
  }
}

function leerEleccion(clave) {
  if (!clave) return null
  try {
    return JSON.parse(localStorage.getItem(clave) || 'null')
  } catch {
    return null
  }
}

function guardarEleccion(clave, eleccion) {
  if (!clave) return
  try {
    // El puesto se recuerda solo si se ofrecía: un torneo sin puesto no dice
    // nada de si lo quieres enseñar en el siguiente.
    const antes = leerEleccion(clave) || {}
    localStorage.setItem(clave, JSON.stringify({ ...antes, ...eleccion }))
  } catch {
    /* sin almacenamiento, la próxima vez se vuelve a elegir */
  }
}

// Qué manda «Enviar» de entrada (1598): lo tuyo (un reto, un logro, tu año…) con la
// imagen; una guía o una noticia (`enviar: 'enlace'`), solo el texto con su enlace,
// porque WhatsApp ya pinta la tarjeta de la página con su portada.
// En el ordenador, sin hoja del sistema que mande ficheros, abre WhatsApp Web con el texto.
export const enlaceDeWhatsApp = (texto) => `https://wa.me/?text=${encodeURIComponent(String(texto || ''))}`
function puedeMandarFicheros() {
  try { return Boolean(navigator.canShare?.({ files: [new File([new Uint8Array([0])], 'p.png', { type: 'image/png' })] })) } catch { return false }
}

export async function abrirHojaCompartir({ titulo = 'Compartir', texto = '', imagen = null, nombre = 'pokedoc', x = null, historiaPropia = false, opciones = null, invitar = true, enviar = 'imagen' } = {}) {
  await hojaInyectada('css/compartir-hoja.css')
  const d = asegurarDialogo()
  const conImagen = typeof imagen === 'function'
  let forma = 'enviar'
  let modo = enviar === 'enlace' ? 'enlace' : 'imagen'
  const lienzos = {}
  // Tu dirección para la historia (1327): se pide una vez, mientras se dibuja.
  const invitacion = typeof imagen === 'function' && invitar ? invitacionDe(nombre) : Promise.resolve(null)
  const { direccionDeX } = await import('./compartir-x.js')
  const op = conImagen && opciones ? opciones : {}
  const eleccion = eleccionInicial(op, leerEleccion(op.recordar))
  const disenos = op.disenos?.length > 1 ? op.disenos : null
  const fondos = op.fondos?.length > 1 ? op.fondos : null
  const interruptores = op.interruptores?.length ? op.interruptores : null
  const textoAhora = () => (typeof texto === 'function' ? texto(eleccion) : texto)
  // Lo que se escribe en X, tal cual sale en su cuadro: se enseña debajo de
  // la imagen en esa pestaña (la de texto ya no existe: 988).
  const textoX = () => (x?.texto ? `${x.texto}${x.url ? `\n\n${x.url}` : ''}` : textoAhora())
  const direccionX = () => direccionDeX(x?.texto ? x : { texto: textoAhora() })
  const red = () => FORMAS[forma].red

  d.innerHTML = `
    <div class="ch-caja">
      <span class="ch-tirador" aria-hidden="true"></span>
      <div class="ch-cabeza">
        <h2 class="ch-titulo" id="chTitulo">${escapeHtml(titulo)}</h2>
        <button type="button" class="ch-cerrar" data-ch-cerrar aria-label="Cerrar">${icons.xCircle(20)}</button>
      </div>
      ${conImagen ? `
      <div class="seg ch-pestanas" role="tablist" aria-label="Dónde compartir">
        <button type="button" class="seg-btn" role="tab" data-ch-red="enviar">${icons.send(16)} Enviar</button>
        <button type="button" class="seg-btn" role="tab" data-ch-red="instagram">${iconoInstagram(16)} Instagram</button>
        <button type="button" class="seg-btn" role="tab" data-ch-red="x" aria-label="X">${icons.xLogo(16)}</button>
      </div>
      <div class="seg ch-formas" id="chFormas" role="group" aria-label="Qué forma">
        <button type="button" class="seg-btn" data-ch-forma="historia">Historia</button>
        <button type="button" class="seg-btn" data-ch-forma="publicacion">Publicación</button>
      </div>
      <div class="seg ch-formas" id="chModo" role="group" aria-label="Qué se manda">
        <button type="button" class="seg-btn" data-ch-modo="imagen">${icons.image(16)} Con la imagen</button>
        <button type="button" class="seg-btn" data-ch-modo="enlace">${icons.link(16)} Solo el enlace</button>
      </div>` : ''}
      ${disenos ? `
      <div class="seg ch-disenos" role="group" aria-label="Diseño">
        ${disenos.map((o) => `<button type="button" class="seg-btn" data-ch-diseno="${escapeHtml(o.id)}">${escapeHtml(o.nombre)}</button>`).join('')}
      </div>` : ''}
      ${fondos || op.puesto || interruptores ? `
      <div class="ch-ajustes">
        ${fondos ? `<div class="seg ch-fondos" role="group" aria-label="Fondo">
          ${fondos.map((o) => `<button type="button" class="seg-btn" data-ch-fondo="${escapeHtml(o.id)}"><span class="ch-muestra" style="--muestra:${escapeHtml(o.muestra || 'transparent')}" aria-hidden="true"></span>${escapeHtml(o.nombre)}</button>`).join('')}
        </div>` : ''}
        ${op.puesto ? `<button type="button" class="btn-secondary ch-puesto" data-ch-puesto>${icons.medal(16)} Mi puesto</button>` : ''}
        ${(interruptores || []).map((o) => `<button type="button" class="btn-secondary ch-puesto" data-ch-interruptor="${escapeHtml(o.id)}" aria-pressed="false">${icons[o.icono]?.(16) || ''} ${escapeHtml(o.texto)}</button>`).join('')}
      </div>` : ''}
      <div class="ch-previa" id="chPrevia"></div>
      <p class="ch-nota" id="chNota"></p>
      ${conImagen ? `<pre class="ch-texto ch-texto-x" id="chTextoX" hidden>${escapeHtml(textoX())}</pre>` : ''}
      <div class="ch-acciones">
        ${conImagen ? `<button type="button" class="btn-primary ch-compartir ch-enviar" data-ch-enviar>${icons.send(16)} <span>Enviar…</span></button>
        <button type="button" class="btn-secondary ch-copiar" data-ch-copiar data-ch-solo-enviar>${icons.link(16)} Copiar</button>` : ''}
        <button type="button" class="btn-primary ch-compartir" data-ch-compartir>${icons.share(16)} Compartir…</button>
        ${conImagen
          ? `<button type="button" class="btn-secondary ch-descargar" data-ch-descargar>${iconoDescargar(16)} Descargar</button>
             <a class="btn-secondary ch-x" data-ch-x href="${escapeHtml(direccionX())}" target="_blank" rel="noopener" hidden>${icons.xLogo(16)} Publicar en X</a>`
          : `<button type="button" class="btn-secondary ch-copiar" data-ch-copiar>${icons.link(16)} Copiar</button>`}
      </div>
    </div>`

  const previa = d.querySelector('#chPrevia')
  const nota = d.querySelector('#chNota')

  // Un lienzo por forma Y por lo elegido: volver a un diseño ya visto no lo
  // dibuja otra vez.
  async function lienzoDe(f) {
    const clave = `${f}|${eleccion.diseno}|${eleccion.fondo}|${eleccion.puesto}|${(interruptores || []).map((o) => eleccion[o.id]).join()}`
    if (lienzos[clave]) return lienzos[clave]
    const pedido = { ...eleccion }
    // Las letras y el logo del marco antes del primer trazo (1156): un lienzo
    // con una fuente que no ha llegado pinta con otra y no avisa.
    await prepararMarco()
    if (f === 'historia' && historiaPropia) return (lienzos[clave] = await imagen('larga', { ...pedido, invita: await invitacion })) // con la invitación, por si la pinta (1327)
    const dibujo = await imagen(FORMAS[f].pide, pedido)
    lienzos[clave] = f === 'historia' ? historiaDe(dibujo, document, await invitacion) : dibujo
    return lienzos[clave]
  }
  const fichero = () => `${nombre}${FORMAS[forma].sufijo}.png`

  let turno = 0
  async function pintar() {
    if (!conImagen) {
      previa.innerHTML = `<pre class="ch-texto">${escapeHtml(textoAhora())}</pre>`
      nota.textContent = 'El texto, tal cual se pega en WhatsApp o en X.'
      return
    }
    const mio = ++turno
    for (const b of d.querySelectorAll('[data-ch-red]')) b.setAttribute('aria-pressed', String(b.dataset.chRed === red()))
    for (const b of d.querySelectorAll('[data-ch-forma]')) b.setAttribute('aria-pressed', String(b.dataset.chForma === forma))
    for (const b of d.querySelectorAll('[data-ch-diseno]')) b.setAttribute('aria-pressed', String(b.dataset.chDiseno === eleccion.diseno))
    for (const b of d.querySelectorAll('[data-ch-fondo]')) b.setAttribute('aria-pressed', String(b.dataset.chFondo === eleccion.fondo))
    d.querySelector('[data-ch-puesto]')?.setAttribute('aria-pressed', String(eleccion.puesto))
    for (const b of d.querySelectorAll('[data-ch-interruptor]')) b.setAttribute('aria-pressed', String(Boolean(eleccion[b.dataset.chInterruptor])))
    d.querySelector('#chFormas').hidden = red() !== 'instagram'
    // «Enviar»: con la imagen o solo el texto con el enlace; sus botones, y los de
    // Instagram y X, cada uno en su pestaña.
    const enEnviar = red() === 'enviar'
    d.querySelector('#chModo').hidden = !enEnviar
    for (const b of d.querySelectorAll('[data-ch-modo]')) b.setAttribute('aria-pressed', String(b.dataset.chModo === modo))
    d.querySelector('[data-ch-enviar]').hidden = !enEnviar
    d.querySelector('[data-ch-enviar] span').textContent = navigator.share && (modo === 'enlace' || puedeMandarFicheros()) ? 'Enviar…' : 'Enviar por WhatsApp'
    d.querySelector('[data-ch-solo-enviar]').hidden = !enEnviar
    d.querySelector('[data-ch-compartir]').hidden = enEnviar
    d.querySelector('[data-ch-descargar]').hidden = enEnviar && modo === 'enlace'
    d.querySelector('[data-ch-x]').hidden = red() !== 'x'
    d.querySelector('[data-ch-x]').href = direccionX()
    d.querySelector('#chTextoX').hidden = red() !== 'x'
    d.querySelector('#chTextoX').textContent = textoX()
    if (enEnviar && modo === 'enlace') {
      previa.innerHTML = `<pre class="ch-texto">${escapeHtml(textoAhora())}</pre>`
      nota.textContent = 'Se manda el texto con su enlace, y la app pinta la tarjeta de la página.'
      return
    }
    nota.textContent = FORMAS[forma].medida
    previa.innerHTML = `<p class="ch-cargando">Dibujando la imagen…</p>`
    try {
      const lienzo = await lienzoDe(forma)
      if (mio !== turno) return
      const img = document.createElement('img')
      img.alt = 'La imagen que se va a compartir'
      img.className = `ch-imagen ch-${forma}`
      img.src = lienzo.toDataURL('image/png')
      previa.replaceChildren(img)
    } catch {
      if (mio === turno) previa.innerHTML = `<p class="ch-cargando">No se ha podido dibujar la imagen.</p>`
    }
  }

  d.onclick = async (e) => {
    if (e.target === d) return
    const r = e.target.closest('[data-ch-red]')
    if (r) {
      forma = { x: 'apaisada', instagram: 'historia', enviar: 'enviar' }[r.dataset.chRed] || 'enviar'
      return pintar()
    }
    const mo = e.target.closest('[data-ch-modo]')
    if (mo) {
      modo = mo.dataset.chModo === 'enlace' ? 'enlace' : 'imagen'
      return pintar()
    }
    if (e.target.closest('[data-ch-enviar]')) return mandar()
    const f = e.target.closest('[data-ch-forma]')
    if (f) {
      forma = f.dataset.chForma
      return pintar()
    }
    // Lo del dibujo (1070): se cambia, se recuerda y se vuelve a pintar.
    const di = e.target.closest('[data-ch-diseno]')
    const fo = e.target.closest('[data-ch-fondo]')
    const pu = e.target.closest('[data-ch-puesto]')
    if (di || fo || pu) {
      if (di) eleccion.diseno = di.dataset.chDiseno
      if (fo) eleccion.fondo = fo.dataset.chFondo
      if (pu) eleccion.puesto = !eleccion.puesto
      guardarEleccion(op.recordar, op.puesto ? eleccion : { diseno: eleccion.diseno, fondo: eleccion.fondo })
      return pintar()
    }
    const it = e.target.closest('[data-ch-interruptor]')
    if (it) {
      const o = interruptores.find((x) => x.id === it.dataset.chInterruptor)
      const valor = !eleccion[o.id]
      it.disabled = true
      const ok = o.alCambiar ? await Promise.resolve(o.alCambiar(valor)).catch(() => false) : true
      it.disabled = false
      if (ok !== false) eleccion[o.id] = valor
      return pintar()
    }
    if (e.target.closest('[data-ch-cerrar]')) return d.close()
    if (e.target.closest('[data-ch-copiar]')) return copiar(textoAhora())
    if (e.target.closest('[data-ch-descargar]')) {
      const { descargarLienzo } = await import('./imagen-compartir.js')
      return descargarLienzo(await lienzoDe(forma), fichero())
    }
    if (e.target.closest('[data-ch-compartir]')) {
      if (conImagen) return compartirImagen(await lienzoDe(forma), fichero(), textoAhora())
      try {
        if (navigator.share) return await navigator.share({ text: textoAhora() })
      } catch (err) {
        if (err?.name === 'AbortError') return
      }
      return copiar(textoAhora())
    }
  }

  // «Enviar»: la hoja del sistema (WhatsApp, Telegram, Mensajes…) con la imagen y el
  // texto, o solo con el texto; sin ella (el ordenador), WhatsApp Web con el texto.
  async function mandar() {
    const t = textoAhora()
    try {
      if (modo === 'imagen' && puedeMandarFicheros()) {
        const { comoBlob } = await import('./imagen-compartir.js')
        const archivo = new File([await comoBlob(await lienzoDe('enviar'))], fichero(), { type: 'image/png' })
        return await navigator.share({ files: [archivo], text: t })
      }
      if (navigator.share && (modo === 'enlace' || !conImagen)) return await navigator.share({ text: t })
    } catch (err) {
      if (err?.name === 'AbortError') return
    }
    window.open(enlaceDeWhatsApp(t), '_blank', 'noopener')
  }

  pintar()
  if (!d.open) d.showModal()
  return d
}
