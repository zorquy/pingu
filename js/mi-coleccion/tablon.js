// El tablón de cambios: quién encaja contigo (tanda 376).
//
// Pinta, y por eso su CSS va en `css/mi-coleccion.css` —la hoja de la
// página que lo carga— y no en `components.css`. Entra por un
// `import()` dinámico desde `js/mi-coleccion.js`: la pestaña de cambios
// no la abre casi nadie en su primera visita, y el barrido de la 299
// sigue los dinámicos desde la 307, así que esto está contado.
//
// Desde la 773 son los CRUCES: una tarjeta por persona con las dos mitades
// del trato (`cruzarPorPersona`, `cruceHtml`). Lo que das y lo que buscas
// tienen su vista propia en Deseos y cambios.
import { escapeHtml, getInitial, avatarStyle, profileUrl } from '../app.js'
import { icons } from '../icons.js'
import { idiomaDe, estadoDe, varianteDe } from '../cardmarket.js'
import { chapaDeVersionHtml } from './iconos-version.js'
import { rutaDeCarta } from '../carta-ruta.js'
import { cadenaDeEscaneo, atributosDeEscaneo } from '../escaneo-carta.js'
import { atributosDeRango } from '../rangos.js'
import { nombreDeCarta } from '../catalogo-series.js'
import { claveDeFila } from './cruces-nuevos.js'

const nombreDe = (c) => nombreDeCarta(c) || '—'
// El borrador del mensaje vive aparte (887): lo usa también el cruce del perfil.
import { senasDe, borradorDe, borradorDeCruce } from './borrador-cruce.js'
export { senasDe, borradorDe, borradorDeCruce }

// ── LOS CRUCES, POR PERSONA (tanda 773) ──
//
// Una tarjeta por persona con las DOS mitades del trato lado a lado: lo que
// te da (de tu lista) y lo que le das (de la suya). Antes eran dos tablones
// —«dan lo que buscas» y «buscan lo que das»— y la misma persona salía en
// los dos sin que se viera que era un cambio cerrado. Primero los cruces
// perfectos (los dos tenéis algo del otro), luego quien más cartas mueve.
// LO QUE YA ESTÁ EN UN TRATO NO SE OFRECE OTRA VEZ (1241, PINGU: «sale uno de
// los que está en curso… si está en curso, no debería salir»): de cada persona
// se quitan las cartas que ya van en un trato VIVO con ella (enviado o
// aceptado), las suyas de lo que te da y las tuyas de lo que le das. Quien se
// queda sin nada no sale. `tratos`: [{ de, para, estado, items: [{ quien,
// card_id, cantidad }] }].
export function sinLoDeTratosVivos(tiene = [], busca = [], tratos = [], yo = null) {
  const ya = new Set()
  // Y tus copias prometidas en cualquier trato vivo (la regla de la 1109): si
  // ya no te queda ninguna libre, tampoco se le ofrece a otra persona.
  const prometidas = new Map()
  for (const o of tratos || []) {
    if (o?.estado !== 'enviada' && o?.estado !== 'aceptada') continue
    const otro = o.de === yo ? o.para : o.de
    for (const it of o.items || []) {
      ya.add(`${otro}|${it.quien === yo ? 'mia' : 'suya'}|${it.card_id}`)
      if (it.quien === yo) prometidas.set(it.card_id, (prometidas.get(it.card_id) || 0) + (Number(it.cantidad) || 1))
    }
  }
  if (!ya.size) return [tiene, busca]
  return [
    tiene.filter((f) => !ya.has(`${f.user_id}|suya|${f.card_id}`)),
    busca.filter((f) => !ya.has(`${f.user_id}|mia|${f.card_id}`) && (prometidas.get(f.card_id) || 0) < (Number(f.cambio) || 1)),
  ]
}

export function cruzarPorPersona(tiene = [], busca = []) {
  const gente = new Map()
  const de = (f) => {
    if (!gente.has(f.user_id)) {
      gente.set(f.user_id, {
        user_id: f.user_id,
        username: f.username,
        display_name: f.display_name,
        avatar_url: f.avatar_url,
        is_admin: f.is_admin,
        is_moderator: f.is_moderator,
        teDa: [],
        leDas: [],
      })
    }
    return gente.get(f.user_id)
  }
  const una = (lista, f) => {
    // La misma carta en otra versión es otra cosa que te da (1047).
    if (!lista.some((x) => x.card_id === f.card_id && x.idioma === f.idioma && (x.variante || 'normal') === (f.variante || 'normal'))) lista.push(f)
  }
  for (const f of tiene) una(de(f).teDa, f)
  for (const f of busca) una(de(f).leDas, f)
  return [...gente.values()]
    .map((p) => ({ ...p, perfecto: p.teDa.length > 0 && p.leDas.length > 0 }))
    .sort((a, b) => Number(b.perfecto) - Number(a.perfecto) ||
      (b.teDa.length + b.leDas.length) - (a.teDa.length + a.leDas.length) ||
      String(a.username || '').localeCompare(String(b.username || ''), 'es'))
}


function tiraHtml(filas, cartas, max = 6) {
  return `<ul class="mc-cruce-tira">${filas.slice(0, max).map((f) => {
    const c = cartas.get(f.card_id)
    const escaneo = atributosDeEscaneo(cadenaDeEscaneo(c))
    const nombre = nombreDe(c)
    // La versión, a la vista (1047): la Holo de alguien no es la Normal que
    // buscas. Con la chapa de toda la web (1047c), también la Normal; en una
    // miniatura de 44 px, solo su redondel.
    const version = chapaDeVersionHtml(f.variante || 'normal', { nombre: false })
    return `<li><a class="mc-cruce-carta" href="${c ? escapeHtml(rutaDeCarta(c)) : '#'}"${c ? ` data-carta="${escapeHtml(c.id)}"` : ''} title="${escapeHtml(`${nombre} · ${senasDe(f)}`)}" aria-label="${escapeHtml(`${nombre} · ${senasDe(f)}`)}"><span class="mc-carta-sinfoto">${escapeHtml(nombre)}</span>${escaneo ? `<img ${escaneo} alt="" width="245" height="342" loading="lazy" />` : ''}${version}</a></li>`
  }).join('')}${filas.length > max ? `<li class="mc-cruce-mas">+${filas.length - max}</li>` : ''}</ul>`
}

// Las cartas de un lado con su NOMBRE, su número y lo que vale (1100, de
// «Cambios más claros»: «ver qué cartas son sin abrir nada»). Tres como
// mucho; las demás, «+N más».
function nombresHtml(filas, { cartas, valor, euros }, max = 3) {
  return `<ul class="mc-cruce-nombres">${filas.slice(0, max).map((f) => {
    const c = cartas.get(f.card_id)
    const escaneo = atributosDeEscaneo(cadenaDeEscaneo(c))
    const nombre = nombreDe(c)
    const v = valor(f)
    return `<li><a class="mc-cruce-carta" href="${c ? escapeHtml(rutaDeCarta(c)) : '#'}"${c ? ` data-carta="${escapeHtml(c.id)}"` : ''} aria-label="${escapeHtml(`${nombre} · ${senasDe(f)}`)}"><span class="mc-carta-sinfoto">${escapeHtml(nombre)}</span>${escaneo ? `<img ${escaneo} alt="" width="245" height="342" loading="lazy" />` : ''}${chapaDeVersionHtml(f.variante || 'normal', { nombre: false })}</a>
      <span class="mc-cruce-nombre"><b>${escapeHtml(nombre)}</b><small>${escapeHtml([c?.local_id ? `#${c.local_id}` : '', senasDe(f)].filter(Boolean).join(' · '))}</small></span>
      ${v ? `<span class="mc-cruce-precio">${escapeHtml(euros(v))}</span>` : ''}</li>`
  }).join('')}${filas.length > max ? `<li class="mc-cruce-mas-n">+${filas.length - max} más</li>` : ''}</ul>`
}

// Lo que se hace con cada grupo de cruces (1100): un cruce perfecto es un
// cambio; quien tiene lo que buscas, una compra; quien busca lo que das, una
// venta. La propuesta se abre en ese modo sola (`tipoDe`, 1099).
export const verboDe = (p, corto = false) => (p.perfecto
  ? (corto ? 'Proponer' : 'Proponer cambio')
  : p.teDa.length ? (corto ? 'Comprar' : 'Proponer compra') : (corto ? 'Vender' : 'Ofrecer en venta'))

// La balanza de un cruce (1042): qué parte del total pone cada lado y la
// frase que lo dice. Sin precio en ninguno de los dos lados no hay balanza
// (null): una barra a medias diría que valen lo mismo, y no se sabe.
export function balanzaDe(recibes, das, euros) {
  const total = (recibes || 0) + (das || 0)
  if (!total) return null
  const diferencia = (das || 0) - (recibes || 0)
  const pct = Math.round(((recibes || 0) / total) * 100)
  const texto = Math.abs(diferencia) < 1
    ? 'Valen lo mismo'
    : diferencia > 0 ? `Le das <b>${escapeHtml(euros(diferencia))}</b> más` : `Te da <b>${escapeHtml(euros(-diferencia))}</b> más`
  return { pct, texto, pista: Math.abs(diferencia) < 1 ? '' : 'Puedes compensarlo con dinero en la propuesta' }
}

const avatarDe = (p, nombre) => `<a class="mini-avatar" href="${escapeHtml(profileUrl(p))}" style="${avatarStyle(p)}" aria-label="${escapeHtml(nombre)}">${p.avatar_url ? '' : escapeHtml(getInitial(nombre))}</a>`
const iconosDe = (p, nombre) => `<button type="button" class="mc-cruce-ico mc-cambio-escribir" data-escribir="${escapeHtml(p.user_id)}" data-direccion="cruce" aria-label="Escribir a ${escapeHtml(nombre)}" title="Escribir">${icons.mail(18)}</button>
      <a class="mc-cruce-ico" href="${escapeHtml(profileUrl(p))}?ver=cambios" aria-label="Su perfil" title="Su perfil">${icons.user(18)}</a>`

// Las dos mitades y la balanza de un cruce: lo de dentro de la tarjeta
// grande, que es también lo que enseña una fila al desplegarla (1044).
// `valor(f)` es lo que vale una copia (o null): la página sabe de precios,
// este módulo no.
function ladosHtml(p, { cartas, valor, euros }) {
  const suma = (filas) => filas.reduce((a, f) => a + (valor(f) || 0), 0)
  const recibes = suma(p.teDa)
  const das = suma(p.leDas)
  const lado = (titulo, filas, total, vacio, modo) => `<div class="mc-cruce-lado" data-cruce-lado="${modo}">
      <p class="mc-cruce-titulo">${titulo}</p>
      ${filas.length ? nombresHtml(filas, { cartas, valor, euros }) : `<p class="subtext">${vacio}</p>`}
      <p class="mc-cruce-total">${filas.length} ${filas.length === 1 ? 'carta' : 'cartas'}${total ? ` · <b>≈ ${escapeHtml(euros(total))}</b>` : ''}</p>
    </div>`
  const b = balanzaDe(recibes, das, euros)
  return `<div class="mc-cruce-lados">
      ${lado('Te da', p.teDa, recibes, 'Nada de tu lista', 'da')}
      ${b
        ? `<div class="mc-cruce-balanza" role="img" aria-label="${escapeHtml(b.texto.replace(/<[^>]+>/g, ''))}">
            <span class="mc-balanza-barra"><i style="width:${b.pct}%"></i><i style="width:${100 - b.pct}%"></i></span>
            <p>${b.texto}</p>${b.pista ? `<small>${b.pista}</small>` : ''}
          </div>`
        : `<span class="mc-cruce-flecha" aria-hidden="true">${icons.refreshCw(18)}</span>`}
      ${lado('Le das', p.leDas, das, 'Nada de su lista', 'busca')}
    </div>`
}

// La tarjeta grande, con las dos mitades y la balanza en medio: el cruce
// PERFECTO (los dos tenéis algo del otro) y, desde la 1044, el primero de la
// lista sea cual sea.
export function cruceHtml(p, op) {
  const nombre = p.display_name || p.username || 'Alguien'
  return `<article class="mc-cruce${p.perfecto ? ' perfecto' : ''}" data-cruce="${escapeHtml(p.user_id)}">
    <header class="mc-cruce-cabeza">
      ${avatarDe(p, nombre)}
      <div class="mc-cruce-quien">
        <a href="${escapeHtml(profileUrl(p))}"${atributosDeRango(p)}>${escapeHtml(nombre)}</a>
        <p class="subtext">${p.perfecto ? 'Las dos listas encajan' : p.teDa.length ? 'Tiene lo que buscas' : 'Busca lo que das'}</p>
        <p class="mc-confianza" data-confianza="${escapeHtml(p.user_id)}" data-confianza-nuevo></p>
      </div>
      ${p.perfecto ? `<span class="mc-chapa-reciproco">${icons.refreshCw(14)}Cruce perfecto</span>` : ''}
    </header>
    ${ladosHtml(p, op)}
    <div class="mc-cruce-acciones">
      <button type="button" class="btn-primary mc-cambio-proponer" data-proponer="${escapeHtml(p.user_id)}">${icons.refreshCw(15)}${verboDe(p)}</button>
      ${iconosDe(p, nombre)}
    </div>
  </article>`
}

// Los demás (1042), en una fila: quién, qué mueve y cuánto vale, «Proponer»
// y escribir. Plegada (1044, PINGU: «si no, no lo ves hasta que le propones
// el cambio»): tocarla en cualquier sitio que no sea un botón o un enlace
// despliega debajo lo mismo que la tarjeta grande (`ladosHtml`). El que
// pliega y despliega es el botón de la flecha (`data-desplegar`), para el
// teclado y el lector; el resto de la fila le pasa el toque.
export function cruceFilaHtml(p, op) {
  const { cartas, valor, euros } = op
  const nombre = p.display_name || p.username || 'Alguien'
  const filas = p.perfecto ? [...p.teDa, ...p.leDas] : p.teDa.length ? p.teDa : p.leDas
  const total = (p.perfecto ? p.teDa : filas).reduce((a, f) => a + (valor(f) || 0), 0)
  const que = p.perfecto
    ? `Te da ${p.teDa.length} · le das ${p.leDas.length}`
    : p.teDa.length ? `Te da ${p.teDa.length} de tu lista` : `Busca ${p.leDas.length} de las tuyas`
  const id = `mcCruceDetalle-${String(p.user_id).replace(/[^\w-]/g, '')}`
  return `<article class="mc-cruce mc-cruce-fila${p.perfecto ? ' perfecto' : ''}" data-cruce="${escapeHtml(p.user_id)}">
    ${avatarDe(p, nombre)}
    <div class="mc-cruce-quien">
      <a href="${escapeHtml(profileUrl(p))}"${atributosDeRango(p)}>${escapeHtml(nombre)}</a>
      <p class="subtext">${que}${total ? ` · <b>≈ ${escapeHtml(euros(total))}</b>` : ''}</p>
      <p class="mc-confianza" data-confianza="${escapeHtml(p.user_id)}"></p>
    </div>
    <div class="mc-cruce-lado" data-cruce-lado="${p.teDa.length ? 'da' : 'busca'}">${tiraHtml(filas, cartas, 3)}</div>
    <div class="mc-cruce-acciones">
      <button type="button" class="btn-secondary mc-cambio-proponer" data-proponer="${escapeHtml(p.user_id)}">${verboDe(p, true)}</button>
      ${iconosDe(p, nombre)}
      <button type="button" class="mc-cruce-ico mc-cruce-desplegar" data-desplegar aria-expanded="false" aria-controls="${id}" aria-label="Ver el cruce con ${escapeHtml(nombre)}" title="Ver el cruce">${icons.chevronRight(18)}</button>
    </div>
    <div class="mc-cruce-detalle" id="${id}" hidden>${ladosHtml(p, op)}</div>
  </article>`
}

// LA TARJETA DE UNA PERSONA (1208, de «Lo de la portada en el resto de la
// web», PINGU: «el tema de cruces está muy anticuado»). Todas iguales, en
// rejilla: quién es y cuántas cartas encajan, en dos lados lo que te da y lo
// que le das (la foto, el nombre y el precio de cada carta, 1100) con la
// balanza en medio (1042), y abajo escribir, su perfil y proponer. Antes el primero iba en grande con los
// nombres y los demás plegados en filas (1044): había que desplegar para ver
// qué cartas eran.
export function cruceTarjetaHtml(p, op) {
  const nombre = p.display_name || p.username || 'Alguien'
  const encajan = p.teDa.length + p.leDas.length
  // `data-ancla`: a donde lleva el «Ver» de la franja de lo nuevo (1510).
  return `<article class="mc-cruce mc-cruce-t${p.perfecto ? ' perfecto' : ''}${p.nuevo ? ' es-nuevo' : ''}" data-cruce="${escapeHtml(p.user_id)}" data-ancla="cruce-${escapeHtml(p.user_id)}">
    <header class="mc-cruce-cabeza">
      ${avatarDe(p, nombre)}
      <div class="mc-cruce-quien">
        <a href="${escapeHtml(profileUrl(p))}"${atributosDeRango(p)}>${escapeHtml(nombre)}</a>${p.nuevo ? '<em class="mc-cruce-nuevo">Nuevo</em>' : ''}
        <p class="subtext">${p.perfecto ? 'Las dos listas encajan' : p.teDa.length ? 'Tiene lo que buscas' : 'Busca lo que das'}</p>
        <p class="mc-confianza" data-confianza="${escapeHtml(p.user_id)}"></p>
      </div>
      ${p.perfecto ? `<span class="mc-chapa-reciproco">${icons.refreshCw(14)}Cruce perfecto</span>` : ''}
      <span class="mc-cruce-encaje"><b>${encajan}</b><small>${encajan === 1 ? 'encaja' : 'encajan'}</small></span>
    </header>
    ${ladosEnFotosHtml(p, op)}
    <div class="mc-cruce-acciones">
      <button type="button" class="btn-secondary mc-cambio-escribir" data-escribir="${escapeHtml(p.user_id)}" data-direccion="cruce" aria-label="Escribir a ${escapeHtml(nombre)}">${icons.mail(16)}<span class="mc-cruce-msg-t">Mensaje</span></button>
      <button type="button" class="btn-primary mc-cambio-proponer" data-proponer="${escapeHtml(p.user_id)}">${icons.refreshCw(15)}${verboDe(p)}</button>
    </div>
  </article>`
}

// La tarjeta de Cruces como la maqueta (1213, PINGU: «la parte de cruces, a
// medio cambiar»): cada lado son las FOTOS de sus cartas (desde la 1222, UNA
// fila de tres casillas como mucho: tres cartas, o dos y «+N», para que todas
// las tarjetas midan lo mismo), con el precio de cada una en pequeño debajo; el nombre va en la
// etiqueta de la foto (se lee al pasar y con el lector), no escrito al lado.
// Debajo, una línea: «Unos 46 € por lado» si los dos lados se parecen, o la
// balanza fina de la 1042 con quién pone más.
function fotosHtml(filas, { cartas, valor, euros }, max = 4, { lado = '', nuevas = null } = {}) {
  return `<ul class="mc-cruce-fotos">${filas.slice(0, max).map((f) => {
    const nueva = Boolean(nuevas?.has(claveDeFila(lado, f)))
    const c = cartas.get(f.card_id)
    const escaneo = atributosDeEscaneo(cadenaDeEscaneo(c))
    const nombre = nombreDe(c)
    const v = valor(f)
    const etiqueta = [nombre, senasDe(f), v ? euros(v) : ''].filter(Boolean).join(' · ')
    return `<li><a class="mc-cruce-carta${nueva ? ' es-nueva' : ''}" href="${c ? escapeHtml(rutaDeCarta(c)) : '#'}"${c ? ` data-carta="${escapeHtml(c.id)}"` : ''} title="${escapeHtml(etiqueta)}" aria-label="${escapeHtml(nueva ? `${etiqueta} · nueva` : etiqueta)}"><span class="mc-carta-sinfoto">${escapeHtml(nombre)}</span>${escaneo ? `<img ${escaneo} alt="" width="245" height="342" loading="lazy" />` : ''}${chapaDeVersionHtml(f.variante || 'normal', { nombre: false })}${nueva ? '<i class="mc-carta-nueva" aria-hidden="true">Nueva</i>' : ''}</a>${v ? `<small class="mc-cruce-precio">${escapeHtml(euros(v))}</small>` : ''}</li>`
  }).join('')}${filas.length > max ? `<li class="mc-cruce-mas">+${filas.length - max}</li>` : ''}</ul>`
}

// «Unos 46 € por lado» cuando los dos lados se llevan menos de un 15 %; si
// no, null y manda la balanza. Puro.
export function porLado(recibes, das, euros) {
  if (!recibes || !das) return null
  const mayor = Math.max(recibes, das)
  if (Math.abs(recibes - das) / mayor >= 0.15) return null
  return `Unos ${euros(Math.round((recibes + das) / 2))} por lado`
}

function ladosEnFotosHtml(p, op) {
  const suma = (filas) => filas.reduce((a, f) => a + (op.valor(f) || 0), 0)
  const recibes = suma(p.teDa)
  const das = suma(p.leDas)
  const lado = (titulo, filas, total, vacio, modo) => `<div class="mc-cruce-lado" data-cruce-lado="${modo}">
      <p class="mc-cruce-titulo">${titulo}${filas.length ? ` <span>${filas.length}</span>` : ''}${total ? `<b>≈ ${escapeHtml(op.euros(total))}</b>` : ''}</p>
      ${filas.length ? fotosHtml(filas, op, filas.length > 3 ? 2 : 3, { lado: modo, nuevas: p.nuevas }) : `<p class="subtext mc-cruce-nada">${vacio}</p>`}
    </div>`
  const igual = porLado(recibes, das, op.euros)
  const b = igual ? null : balanzaDe(recibes, das, op.euros)
  const pie = igual
    ? `<p class="mc-cruce-porlado">${escapeHtml(igual)}</p>`
    : b
      ? `<div class="mc-cruce-balanza" role="img" aria-label="${escapeHtml(b.texto.replace(/<[^>]+>/g, ''))}"><span class="mc-balanza-barra"><i style="width:${b.pct}%"></i><i style="width:${100 - b.pct}%"></i></span><p>${b.texto}</p></div>`
      : ''
  return `<div class="mc-cruce-lados">
      ${lado('Te da', p.teDa, recibes, 'Nada de tu lista', 'da')}
      ${lado('Le das', p.leDas, das, 'Nada de su lista', 'busca')}
    </div>${pie}`
}

// Pliega o despliega una fila (1044). Devuelve si ha quedado abierta.
export function desplegarCruce(fila, abrir) {
  const boton = fila?.querySelector('[data-desplegar]')
  const detalle = fila?.querySelector('.mc-cruce-detalle')
  if (!boton || !detalle) return false
  const abierta = abrir ?? boton.getAttribute('aria-expanded') !== 'true'
  boton.setAttribute('aria-expanded', String(abierta))
  boton.setAttribute('title', abierta ? 'Plegar' : 'Ver el cruce')
  detalle.hidden = !abierta
  fila.classList.toggle('abierta', abierta)
  return abierta
}
