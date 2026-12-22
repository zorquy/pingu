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
import { senasHtml } from '../senas-copia.js'
export { senasDe, borradorDe, borradorDeCruce }

export function sinLoDeTratosVivos(tiene = [], busca = [], tratos = [], yo = null) {
  const ya = new Set()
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
    const version = chapaDeVersionHtml(f.variante || 'normal', { nombre: false })
    return `<li><a class="mc-cruce-carta" href="${c ? escapeHtml(rutaDeCarta(c)) : '#'}"${c ? ` data-carta="${escapeHtml(c.id)}"` : ''} title="${escapeHtml(`${nombre} · ${senasDe(f)}`)}" aria-label="${escapeHtml(`${nombre} · ${senasDe(f)}`)}"><span class="mc-carta-sinfoto">${escapeHtml(nombre)}</span>${escaneo ? `<img ${escaneo} alt="" width="245" height="342" loading="lazy" />` : ''}${version}</a></li>`
  }).join('')}${filas.length > max ? `<li class="mc-cruce-mas">+${filas.length - max}</li>` : ''}</ul>`
}

function nombresHtml(filas, { cartas, valor, euros }, max = 3) {
  return `<ul class="mc-cruce-nombres">${filas.slice(0, max).map((f) => {
    const c = cartas.get(f.card_id)
    const escaneo = atributosDeEscaneo(cadenaDeEscaneo(c))
    const nombre = nombreDe(c)
    const v = valor(f)
    return `<li><a class="mc-cruce-carta" href="${c ? escapeHtml(rutaDeCarta(c)) : '#'}"${c ? ` data-carta="${escapeHtml(c.id)}"` : ''} aria-label="${escapeHtml(`${nombre} · ${senasDe(f)}`)}"><span class="mc-carta-sinfoto">${escapeHtml(nombre)}</span>${escaneo ? `<img ${escaneo} alt="" width="245" height="342" loading="lazy" />` : ''}${chapaDeVersionHtml(f.variante || 'normal', { nombre: false })}</a>
      <span class="mc-cruce-nombre"><b>${escapeHtml(nombre)}</b><small>${c?.local_id ? `${escapeHtml(`#${c.local_id}`)} ` : ''}${senasHtml(f)}</small></span>
      ${v ? `<span class="mc-cruce-precio">${escapeHtml(euros(v))}</span>` : ''}</li>`
  }).join('')}${filas.length > max ? `<li class="mc-cruce-mas-n">+${filas.length - max} más</li>` : ''}</ul>`
}

// Qué es cada cruce (1548): una chapa lo dice, y con ella el verbo y el filtro.
export const tipoDeCruce = (p) => (p.perfecto ? 'cambio' : p.teDa.length ? 'compra' : 'venta')
export const TIPOS_DE_CRUCE = {
  cambio: { chapa: 'Cambiáis', filtro: 'Cambiáis', icono: 'arrowLeftRight' },
  venta: { chapa: 'Te compra', filtro: 'Te compran', icono: 'tag' },
  compra: { chapa: 'Te vende', filtro: 'Te venden', icono: 'store' },
}
export const chapaDeCruceHtml = (tipo) => `<span class="mc-cruce-tipo" data-tipo="${tipo}">${icons[TIPOS_DE_CRUCE[tipo].icono](14)}${TIPOS_DE_CRUCE[tipo].chapa}</span>`

export const verboDe = (p, corto = false) => {
  const tipo = tipoDeCruce(p)
  if (tipo === 'cambio') return corto ? 'Proponer' : 'Proponer cambio'
  const varias = (tipo === 'compra' ? p.teDa : p.leDas).length > 1
  if (tipo === 'compra') return corto ? 'Comprar' : varias ? 'Comprárselas' : 'Comprársela'
  return corto ? 'Vender' : varias ? 'Vendérselas' : 'Vendérsela'
}

// Solo si hay algo en los dos lados (1548): en una venta, «Le das 25 € más» era lo que te pagaría.
export function balanzaDe(recibes, das, euros) {
  if (!recibes || !das) return null
  const total = recibes + das
  const diferencia = das - recibes
  const pct = Math.round((recibes / total) * 100)
  const texto = Math.abs(diferencia) < 1
    ? 'Valen lo mismo'
    : diferencia > 0 ? `Tus cartas valen <b>${escapeHtml(euros(diferencia))}</b> más` : `Las suyas valen <b>${escapeHtml(euros(-diferencia))}</b> más`
  return { pct, texto, pista: Math.abs(diferencia) < 1 ? '' : 'Puedes compensarlo con dinero en la propuesta' }
}

const avatarDe = (p, nombre) => `<a class="mini-avatar" href="${escapeHtml(profileUrl(p))}" style="${avatarStyle(p)}" aria-label="${escapeHtml(nombre)}">${p.avatar_url ? '' : escapeHtml(getInitial(nombre))}</a>`
const iconosDe = (p, nombre) => `<button type="button" class="mc-cruce-ico mc-cambio-escribir" data-escribir="${escapeHtml(p.user_id)}" data-direccion="cruce" aria-label="Escribir a ${escapeHtml(nombre)}" title="Escribir">${icons.mail(18)}</button>
      <a class="mc-cruce-ico" href="${escapeHtml(profileUrl(p))}?ver=cambios" aria-label="Su perfil" title="Su perfil">${icons.user(18)}</a>`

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

export function cruceTarjetaHtml(p, op) {
  const nombre = p.display_name || p.username || 'Alguien'
  const tipo = tipoDeCruce(p)
  const que = tipo === 'cambio' ? 'Las dos listas encajan'
    : tipo === 'compra' ? (p.teDa.length === 1 ? 'Tiene una que buscas' : `Tiene ${p.teDa.length} que buscas`)
      : p.leDas.length === 1 ? 'Busca tu carta' : `Busca ${p.leDas.length} de las tuyas`
  // `data-ancla`: a donde lleva el «Ver» de la franja de lo nuevo (1510).
  return `<article class="mc-cruce mc-cruce-t${p.perfecto ? ' perfecto' : ''}${p.nuevo ? ' es-nuevo' : ''}" data-cruce="${escapeHtml(p.user_id)}" data-tipo="${tipo}" data-ancla="cruce-${escapeHtml(p.user_id)}">
    <header class="mc-cruce-cabeza" data-frase="${escapeHtml(fraseDeCruce(p, op))}">
      ${avatarDe(p, nombre)}
      <div class="mc-cruce-quien">
        <a href="${escapeHtml(profileUrl(p))}"${atributosDeRango(p)}>${escapeHtml(nombre)}</a>${p.nuevo ? '<em class="mc-cruce-nuevo">Nuevo</em>' : ''}
        <p class="subtext">${que}</p>
        <p class="mc-confianza" data-confianza="${escapeHtml(p.user_id)}"></p>
      </div>
      ${chapaDeCruceHtml(tipo)}
    </header>
    ${tipo === 'cambio' ? ladosEnFotosHtml(p, op) : soloHtml(p, op, tipo)}
    <div class="mc-cruce-acciones">
      <button type="button" class="btn-secondary mc-cambio-escribir" data-escribir="${escapeHtml(p.user_id)}" data-direccion="cruce" aria-label="Escribir a ${escapeHtml(nombre)}" title="Escribir">${icons.messageSquare(18)}</button>
      <button type="button" class="btn-primary mc-cambio-proponer" data-proponer="${escapeHtml(p.user_id)}">${icons[TIPOS_DE_CRUCE[tipo].icono](15)}${verboDe(p)}</button>
    </div>
  </article>`
}

// Venta o compra (1548): sus cartas y lo que se pagaría, sin un lado vacío al lado.
function soloHtml(p, op, tipo) {
  const filas = tipo === 'compra' ? p.teDa : p.leDas
  const modo = tipo === 'compra' ? 'da' : 'busca'
  const total = filas.reduce((a, f) => a + (op.valor(f) || 0), 0)
  return `<div class="mc-cruce-lado mc-cruce-solo" data-cruce-lado="${modo}">
      ${fotosHtml(filas, op, filas.length > 4 ? 3 : 4, { lado: modo, nuevas: p.nuevas })}
      <p class="mc-cruce-cifra">${total ? `<b>≈ ${escapeHtml(op.euros(total))}</b><small>${tipo === 'compra' ? 'le pagarías' : 'te pagaría'}</small>` : '<b>Sin precio</b><small>lo ponéis vosotros</small>'}</p>
    </div>`
}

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

export function porLado(recibes, das, euros) {
  if (!recibes || !das) return null
  const mayor = Math.max(recibes, das)
  if (Math.abs(recibes - das) / mayor >= 0.15) return null
  return `Unos ${euros(Math.round((recibes + das) / 2))} por lado`
}

// Lo mismo en tres palabras, para la app (1645): quien mira la lista quiere saber si sale
// ganando, y la suma ya está debajo de cada lado.
export function fraseDeCruce(p, { valor, euros }) {
  const suma = (filas) => filas.reduce((a, f) => a + (valor(f) || 0), 0)
  const recibes = suma(p.teDa)
  const das = suma(p.leDas)
  const tipo = tipoDeCruce(p)
  if (tipo === 'compra') return recibes ? `Pagas ${euros(recibes)}` : 'Te vende'
  if (tipo === 'venta') return das ? `Te paga ${euros(das)}` : 'Te compra'
  if (!recibes || !das) return 'Os cruzáis'
  if (porLado(recibes, das, euros)) return 'Os cuadra justo'
  return recibes > das ? `Ganas ${euros(recibes - das)}` : `Pones ${euros(das - recibes)} más`
}

function ladosEnFotosHtml(p, op) {
  const suma = (filas) => filas.reduce((a, f) => a + (op.valor(f) || 0), 0)
  const recibes = suma(p.teDa)
  const das = suma(p.leDas)
  const lado = (titulo, filas, total, vacio, modo) => `<div class="mc-cruce-lado" data-cruce-lado="${modo}">
      <p class="mc-cruce-titulo">${titulo}${filas.length ? ` <span>${filas.length}</span>` : ''}${total ? `<b>≈ ${escapeHtml(op.euros(total))}</b>` : ''}</p>
      ${filas.length ? fotosHtml(filas, op, filas.length > 3 ? 2 : 3, { lado: modo, nuevas: p.nuevas }) : `<p class="subtext mc-cruce-nada">${vacio}</p>`}
    </div>`
  // Una frase, sin barra (1548): «Tus cartas valen 23 € más» se lee; la barra no decía cuál.
  const igual = porLado(recibes, das, op.euros)
  const b = balanzaDe(recibes, das, op.euros)
  const pie = igual
    ? `<div class="mc-cruce-balanza mc-cruce-iguales"><p class="mc-cruce-porlado">Casi igual: ${escapeHtml(igual.toLowerCase())}</p></div>`
    : b
      ? `<div class="mc-cruce-balanza"><p>${b.texto}</p></div>`
      : ''
  return `<div class="mc-cruce-lados">
      ${lado('Te da', p.teDa, recibes, 'Nada de tu lista', 'da')}
      <span class="mc-cruce-flechas" aria-hidden="true">${icons.arrowLeftRight(18)}</span>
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
