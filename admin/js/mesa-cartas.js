// ── La mesa de cartas de una colección (tanda 1748) ──
//
// PINGU: «quiero mejorar todo el panel de colecciones… intenta simplificármelo
// mucho más, pónmelo visual». Había cinco botones (Versiones de todas, Una
// versión a varias, Fotos de todas, Pegar lista, Nueva carta), cada uno con su
// formulario, y quitar una versión no se podía desde la carta. Ahora es UNA
// tabla: las cartas en filas, las versiones en columnas de iconos que se
// encienden y se apagan, y todo se guarda de una vez.
//
// Nada llega a la base hasta «Guardar» (`catalogo_guardar_mesa`: o entra todo,
// o nada), y hasta entonces todo se deshace. La ficha con los ataques, el id de
// Cardmarket y las demás cosas sueltas sigue siendo la de `catalogo-cartas.js`.
import { supabase } from '../../js/supabase.js'
import { escapeHtml as esc } from '../../js/html.js'
import { icon, icons } from '../../js/icons.js'
import { showToast } from '../../js/toast.js'
import { avisarALaWeb } from './avisar-web.js'
import { cadenaDeEscaneo, atributosDeEscaneo } from '../../js/escaneo-carta.js'
import { iconoDeVersion } from '../../js/mi-coleccion/iconos-version.js'
import { pegarVersiones, varianteDeEtiqueta } from '../../js/mi-coleccion/variantes.js'
import { rarezaEs } from '../../js/rarezas-nombres.js'
import { casarFicheros, urlDePatron } from './fotos-lote-puro.js'
import { leerLista, USOS } from './mesa-lector.js'
import {
  VERSIONES, TIPOS, CLASES_DE_ENTRENADOR, cartaDeFila, cartaDeLeida, claveNueva, enJapones, enOccidental, eraGemela, faltaTipo, idDeColeccion, juntar, nombreDe, personasEn,
  nombresParaPedir, planDeGuardar, porNumero, porPreguntar, problemas, rellenar, siguienteNumero, sinDestino,
} from './mesa-puro.js'

export const LETRA_DE_TIPO = { Grass: 'G', Fire: 'R', Water: 'W', Lightning: 'L', Psychic: 'P', Fighting: 'F', Darkness: 'D', Metal: 'M', Fairy: 'Y', Dragon: 'N', Colorless: 'C' }
const TIPO_ES = { Grass: 'Planta', Fire: 'Fuego', Water: 'Agua', Lightning: 'Rayo', Psychic: 'Psíquica', Fighting: 'Lucha', Darkness: 'Oscura', Metal: 'Metal', Fairy: 'Hada', Dragon: 'Dragón', Colorless: 'Incolora' }
const CLASE_ES = { Item: 'Objeto', Supporter: 'Partidario', Stadium: 'Estadio', Tool: 'Herramienta' }
const USO_ES = { numero: 'Número', nombre: 'Nombre', ingles: 'Otro nombre', tipo: 'Tipo', rareza: 'Rareza', cantidad: 'Cantidad (no se usa)', nada: 'No se usa' }
const RAREZAS = ['Common', 'Uncommon', 'Rare', 'Rare Holo', 'Double rare', 'Ultra Rare', 'Illustration rare', 'Special illustration rare', 'Hyper rare', 'Promo']
export const FALTA_LA_1748 = 'Falta ejecutar supabase-migration-1748-mesa-de-cartas.sql en el SQL Editor: hasta entonces se puede mirar, pero no guardar.'
const NOMBRE_CATALOGO = { WEST: 'occidental', JP: 'japonés' }
const otroCatalogo = (m) => (m === 'JP' ? 'WEST' : 'JP')
const esSinFuncion = (e) => /PGRST202|42883/.test(String(e?.code || '')) || /could not find the function/i.test(String(e?.message || ''))
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`

export const tipoHtml = (c, lado = 26) => {
  if (c.cat === 'Trainer') return `<span class="m-clase m-clase-${esc(c.clase || 'Item')}">${esc(CLASE_ES[c.clase] || 'Entrenador')}</span>`
  if (c.cat === 'Energy') return '<span class="m-clase m-clase-Energy">Energía</span>'
  const los = c.tipos.filter((t) => LETRA_DE_TIPO[t])
  return los.length ? los.map((t) => `<img src="/assets/energias-redondas/${LETRA_DE_TIPO[t]}.svg" width="${lado}" height="${lado}" alt="${TIPO_ES[t]}">`).join('') : '<span class="m-falta">Elegir</span>'
}

const DESHACER = '<path d="M4 9h11a5 5 0 0 1 0 10H9M4 9l4-4M4 9l4 4"></path>'
let abierta = null // la mesa que está a la vista

export function cerrarMesa() { abierta?.cerrar(); abierta = null }

// `ctx`: { caja, set, mercado, nueva, ids (los que ya hay), eras (html de las
// opciones), hoja, alSalir, alGuardar }
export async function abrirMesa(ctx) {
  cerrarMesa()
  const mesa = crearMesa(ctx)
  abierta = mesa
  await mesa.cargar()
  return mesa
}

// `alCatalogo(m)` cambia de catálogo toda la pantalla y devuelve lo de ese:
// { ids, eras, set }. `mudar`: se abre ya preguntando a qué catálogo pasa.
function crearMesa({ caja, set: fila, mercado, nueva = false, ids = new Set(), eras = '', hoja, alSalir, alGuardar, alCatalogo, era = '', mudar = false }) {
  const set = {
    nueva, id: fila?.id || '', name: nueva ? '' : fila.name || '', en: '', fecha: String(fila?.release_date || '').slice(0, 10), codigo: '', era: '',
    origen: fila?.origen || null, cuenta: fila?.card_count_total ?? null, idAMano: false,
  }
  const rotulo = () => fila?.name_en || fila?.name || 'Nueva colección'
  const st = {
    cartas: [], vista: 'lista', abierta: null, marcadas: new Set(), ultima: null, leido: null, pegando: nueva, alta: false, columnas: [], poniendoColumna: false,
    filtro: '', texto: '', historia: [], sinBase: false, ocupado: '', salir: false, cargando: true, mudar: null,
  }
  caja.hidden = false
  caja.innerHTML = '<div class="mesa"><p class="m-nada">Cargando las cartas…</p></div>'
  const raiz = caja.firstElementChild
  const control = new AbortController()
  const oye = (que, f, donde = raiz) => donde.addEventListener(que, f, { signal: control.signal })
  const $ = (sel) => raiz.querySelector(sel)
  const carta = (k) => st.cartas.find((c) => c.k === k)
  const vivas = () => st.cartas.filter((c) => !c.borrar)

  // ── Leer ──
  async function leerTodo(tabla, filtro) {
    const filas = []
    for (let desde = 0; ; desde += 1000) {
      const { data, error } = await filtro(supabase.from(tabla).select('*')).range(desde, desde + 999)
      if (error) throw error
      filas.push(...(data || []))
      if ((data || []).length < 1000) return filas
    }
  }
  async function cargar() {
    if (!set.nueva) {
      try {
        const deEste = (q) => q.eq('set_id', set.id).eq('market', mercado)
        const [cartas, versiones, quien] = await Promise.all([
          leerTodo('tcg_cards', (q) => deEste(q).order('id')), leerTodo('tcg_card_versions', (q) => deEste(q).order('tcggo_id')),
          supabase.rpc('catalogo_mesa', { p_set: set.id, p_market: mercado }),
        ])
        if (quien.error && !esSinFuncion(quien.error)) throw quien.error
        st.sinBase = Boolean(quien.error)
        pegarVersiones([], versiones)
        const deCarta = (lista, id) => lista.filter((x) => x.card_id === id)
        const apuntadas = new Set(quien.data?.apuntadas || [])
        st.cartas = cartas.map((f) => cartaDeFila(f, deCarta(versiones, f.id), set.fecha, deCarta(quien.data?.copias || [], f.id), apuntadas.has(f.id))).sort(porNumero)
      } catch (e) {
        raiz.innerHTML = `<p class="m-nada">No se han podido leer las cartas: ${esc(String(e?.message || e).slice(0, 160))}</p><p class="m-nada"><button type="button" class="m-b" data-salir>Volver</button></p>`
        return
      }
      st.pegando = !st.cartas.length
    } else {
      // Que se sepa ANTES de montar una colección entera.
      const { error } = await supabase.rpc('catalogo_mesa', { p_set: '', p_market: mercado })
      st.sinBase = Boolean(error && esSinFuncion(error))
    }
    st.cargando = false
    bases.clear()
    for (const c of st.cartas) bases.set(c.k, { fila: c.fila, versiones: c.versiones })
    puesto.clear()
    st.historia = []; st.marcadas.clear(); st.leido = null
    raiz.innerHTML = '<header id="mCab"></header><div id="mAlta1"></div><div id="mAvisos"></div><div id="mPegarCaja"></div><div id="mLeido"></div><div class="m-cuerpo"><div class="m-izq"><div id="mFiltros"></div><div id="mCartas"></div></div><div id="mPanel"></div></div><div id="mBarra"></div>'
    pintar()
    if (st.pegando) enfocarPegar()
    if (mudar) { mudar = false; await preguntarMudar() }
  }

  // ── Deshacer ──
  //
  // Una foto de las cartas por paso, sin lo que no cambia (la fila del catálogo
  // con sus ataques): con 300 cartas serían megas en cada clic.
  const bases = new Map()
  const copia = () => JSON.stringify(st.cartas, (k, v) => (k === 'fila' || k === 'versiones' ? undefined : v))
  const volverA = (texto) => { st.cartas = JSON.parse(texto).map((c) => ({ ...c, ...bases.get(c.k) })) }
  function hacer(texto, f) {
    const antes = copia()
    f()
    if (copia() !== antes) apuntar(texto, antes)
    pintar()
  }
  function apuntar(texto, antes) { st.historia.push([texto, antes]); if (st.historia.length > 60) st.historia.shift(); }

  // ── Columnas de versión ──
  //
  // Normal, Holo y Reverse, siempre; 1.ª edición y Unlimited, donde existen; y
  // las demás (Poké Ball, Cosmos…) si las llevan varias cartas o se añaden.
  function columnas() {
    const cuenta = new Map()
    for (const c of vivas()) for (const v of c.v) cuenta.set(v, (cuenta.get(v) || 0) + 1)
    const antigua = !set.fecha || set.fecha < '2017'
    const fijas = VERSIONES.map(([id]) => id).filter((id) => ['normal', 'holo', 'reverse'].includes(id) || cuenta.get(id) || (antigua && id !== 'shadowless'))
    const minimo = Math.max(2, Math.ceil(vivas().length / 10))
    const otras = [...cuenta].filter(([id, n]) => n >= minimo && !fijas.includes(id) && !st.columnas.includes(id)).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([id]) => id)
    return [...fijas, ...otras, ...st.columnas]
  }
  const etqDe = (id) => vivas().find((c) => c.etq[id])?.etq[id] || st.nuevas?.[id] || null
  const llamar = (id) => nombreDe(id, { etq: { [id]: etqDe(id) } })
  function encender(c, id) { if (!c.v.includes(id)) c.v.push(id); if (!c.etq[id] && etqDe(id)) c.etq[id] = etqDe(id); delete c.mov[id] }
  const apagar = (c, id) => { c.v = c.v.filter((x) => x !== id) }

  // ── Pintar ──
  //
  // Solo se cambia lo que de verdad cambia: con 300 cartas, repintarlo todo en
  // cada clic hacía parpadear las fotos y perdía el foco del teclado.
  const puesto = new Map()
  function poner(id, html) { if (puesto.get(id) !== html) { puesto.set(id, html); const n = $(`#${id}`); if (n) n.innerHTML = html } }
  const foto = (c, grande = false) => {
    if (c.img) return `<img src="${esc(c.img)}" alt="">`
    const e = c.fila ? atributosDeEscaneo(cadenaDeEscaneo(c.fila, null, grande ? 'high' : undefined)) : ''
    return e ? `<img ${e} alt="" loading="lazy">` : `<span class="m-sinfoto">${icons.image(18)}</span>`
  }
  const titular = (c) => (mercado === 'JP' ? c.en || c.name : c.name || c.en) || 'Sin nombre'
  const debajo = (c) => (mercado === 'JP' ? (c.name !== c.en ? c.name : '') : c.es && c.es !== c.name ? c.es : '')
  const boton = (c, id) => `<button type="button" class="m-v" data-v="${esc(id)}" data-k="${c.k}" aria-pressed="${c.v.includes(id)}" aria-label="${esc(`${llamar(id)} en ${titular(c)}`)}" title="${esc(llamar(id))}">${iconoDeVersion(id, 18)}</button>`

  function visibles() {
    const t = st.texto.toLowerCase()
    const f = st.filtro
    return st.cartas.filter((c) => (!t || [c.n, c.name, c.en, c.es, c.id].some((x) => String(x || '').toLowerCase().includes(t)))
      && (!f || (f === 'tipo' ? faltaTipo(c) : f === 'rareza' ? !c.rareza : f === 'foto' ? sinFoto(c) : `r:${c.rareza}` === f)))
  }
  const sinFoto = (c) => !c.img && !(c.fila && cadenaDeEscaneo(c.fila).length)

  function cabecera() {
    const n = st.historia.length
    const fallos = problemas(st.cartas, set)
    const hay = n > 0 || (set.nueva && st.cartas.length)
    return `<button type="button" class="m-x" data-salir aria-label="Volver a Colecciones" title="Volver a Colecciones">${icons.chevronLeft(20)}</button>
      <div class="m-tit"><h2>${esc(set.nueva ? set.en || set.name || 'Nueva colección' : rotulo())}</h2><small>${mercado === 'JP' ? 'Japonés' : 'Occidental'}${!set.nueva && set.origen === 'mano' ? ` <button type="button" class="m-mudar" data-mudar aria-expanded="${Boolean(st.mudar)}">Pasar al ${NOMBRE_CATALOGO[otroCatalogo(mercado)]}</button>` : ''}${set.fecha ? ` · ${set.fecha.slice(0, 4)}` : ''} · ${plural(vivas().length, 'carta', 'cartas')}${st.ocupado ? ` · <b>${esc(st.ocupado)}</b>` : ''}</small></div>
      <div class="m-vista" role="group" aria-label="Cómo verlas"><button type="button" data-vista="lista" aria-pressed="${st.vista === 'lista'}">${icons.listOrdered(18)}Lista</button><button type="button" data-vista="fotos" aria-pressed="${st.vista === 'fotos'}">${icons.image(18)}Fotos</button></div>
      <button type="button" class="m-b" data-pegar aria-expanded="${st.pegando}">Pegar lista</button>
      ${set.nueva ? '' : '<button type="button" class="m-b" data-colores title="El color de cada ilustración, para «Tus colores»">Colores</button><button type="button" class="m-b" data-productos>Productos</button>'}
      <button type="button" class="m-b" data-deshacer${n ? '' : ' disabled'} title="${n ? esc(`Deshacer: ${st.historia[n - 1][0]}`) : 'Nada que deshacer'}">${icon(DESHACER, 18)}Deshacer</button>
      <button type="button" class="m-b m-si" data-guardar${hay && !st.sinBase && !st.ocupado ? '' : ' disabled'}${fallos.length && hay ? ' aria-describedby="mFallos"' : ''}>${set.nueva ? 'Crear colección' : 'Guardar'}</button>`
  }
  const datosDelSet = () => !set.nueva ? '' : `<section class="m-datos">
      <div class="m-catalogo" role="group" aria-labelledby="mCatalogoQue"><span id="mCatalogoQue">¿De qué catálogo es?</span><span class="m-vista">${['WEST', 'JP'].map((m) => `<button type="button" data-catalogo="${m}" aria-pressed="${m === mercado}">${m === 'JP' ? 'Japonés' : 'Occidental'}</button>`).join('')}</span></div>
      <label class="m-ancha">Nombre${mercado === 'JP' ? ' (japonés, si lo tienes)' : ''}<input id="mNombre" value="${esc(set.name)}" autocomplete="off"></label>
      <label class="m-ancha">Nombre occidental<input id="mEn" value="${esc(set.en)}" autocomplete="off"></label>
      <label>Salió el<input id="mFecha" type="date" value="${esc(set.fecha)}"></label>
      <label>Era<select id="mEra">${eras}</select></label>
      <label>Código<input id="mCodigo" value="${esc(set.codigo)}" autocomplete="off"></label>
      <label>Identificador<input id="mId" value="${esc(set.id)}" autocomplete="off" title="Será su dirección en la web. Se pone solo con el nombre."></label></section>`

  function avisos() {
    const trozos = []
    if (st.sinBase) trozos.push(`<div class="m-tira m-tira-mal" role="alert">${esc(FALTA_LA_1748)}</div>`)
    if (st.salir) trozos.push(`<div class="m-tira m-tira-mal" role="alert"><b>Tienes cambios sin guardar.</b> <button type="button" class="m-b" data-seguir>Seguir aquí</button><button type="button" class="m-b" data-salir-ya>Salir sin guardar</button></div>`)
    if (st.mudar) {
      const a = NOMBRE_CATALOGO[otroCatalogo(mercado)], gente = st.cartas.filter((c) => c.apuntada).length
      trozos.push(`<div class="m-tira m-tira-ojo" id="mMudar" role="group" aria-label="Pasar al catálogo ${a}"><span><b>${st.cartas.length ? `Sus ${plural(st.cartas.length, 'carta', 'cartas')} pasan` : 'Pasa'} al catálogo ${a}, con sus fotos y versiones.</b></span>
        ${gente ? `<span>${gente === 1 ? 'Alguien tiene apuntada 1 de ellas: también pasa' : `Alguien tiene apuntadas ${gente} de ellas: también pasan`}, y en otro idioma ${mercado === 'JP' ? 'que no sea japonés quedarán en inglés' : 'quedarán en japonés'}.</span>` : ''}
        <label>Era<select id="mMudarEra"><option value="">Sin era</option>${st.mudar.eras.map((x) => `<option value="${esc(x.id)}"${x.id === st.mudar.era ? ' selected' : ''}>${esc(x.nombre || x.id)}</option>`).join('')}</select></label>
        <button type="button" class="m-b m-si" data-mudar-ya>Pasarla al ${a}</button><button type="button" class="m-b" data-mudar-no>Cancelar</button></div>`)
    }
    // Las copias de una versión quitada: se pregunta por versión, no carta a carta.
    const por = new Map()
    for (const c of st.cartas) for (const v of sinDestino(c)) por.set(v, (por.get(v) || []).concat([c]))
    for (const [v, cs] of por) {
      const gente = cs.reduce((n, c) => n + personasEn(c, v), 0)
      const a = [...new Set(cs.flatMap((c) => c.v))]
      trozos.push(`<div class="m-tira m-tira-ojo" data-huerfanas="${esc(v)}"><span>${iconoDeVersion(v, 18)}<b>${cs.length === 1 ? `${esc(cs[0].n)} · ${esc(titular(cs[0]))} en ${esc(llamar(v))}: la ${gente === 1 ? 'tiene 1 persona' : `tienen ${gente} personas`}.` : `Has quitado ${esc(llamar(v))} de ${cs.length} cartas que alguien tiene.`}</b></span>
        ${a.length ? `<label>Sus copias pasan a<select>${a.map((x) => `<option value="${esc(x)}">${esc(llamar(x))}</option>`).join('')}</select></label><button type="button" class="m-b m-si" data-pasar="${esc(v)}">Pasarlas</button>` : '<span>Enciende otra versión para poder pasarlas.</span>'}
        <button type="button" class="m-b" data-dejar="${esc(v)}">Dejarla como estaba</button></div>`)
    }
    const fallos = problemas(st.cartas, set)
    if (fallos.length && st.intentado) trozos.push(`<div class="m-tira m-tira-mal" id="mFallos" role="alert"><b>Antes de guardar:</b> ${fallos.map((f) => esc(f.texto)).join(' · ')}</div>`)
    return trozos.join('')
  }

  const pegar = () => !st.pegando ? '' : `<section class="m-pegar"><label for="mTexto"><b>Pega aquí la tabla</b><span>Cópiala con todas sus columnas de Bulbapedia o de donde sea. Con el nombre basta: si no trae número, se ponen por orden.</span></label>
      <textarea id="mTexto" rows="5" spellcheck="false" placeholder="001/014   Magnemite   Lightning   2×"></textarea>
      <div class="m-pegar-pie"><button type="button" class="m-b m-si" data-leer>Leer la lista</button><label class="m-b">Leer una captura<input type="file" id="mCaptura" accept="image/*" class="m-oculto"></label>
      <label class="m-idioma">Captura en<select id="mIdioma"><option value="en">inglés</option><option value="es">español</option><option value="ja">japonés</option></select></label><span id="mPegarEstado" role="status"></span></div></section>`

  function leido() {
    const L = st.leido
    if (!L) return ''
    const solos = vivas().filter((c) => c.solo).length
    return `<section class="m-leido"><div><b>${plural(L.cartas.length, 'carta leída', 'cartas leídas')}</b>${L.sinNumero ? ' · sin número, puestas por orden' : ''}${solos ? ` · ${plural(solos, 'tipo puesto', 'tipos puestos')} por el catálogo` : ''}${L.otras?.length ? ` · <b class="m-falta">${plural(L.otras.length, 'número ya es', 'números ya son')} de otra carta (${esc(L.otras.slice(0, 4).join(', '))}): no se ${L.otras.length === 1 ? 'toca' : 'tocan'}</b>` : ''}</div>
      ${L.usos ? `<div class="m-usos">${L.usos.map((u, i) => `<label class="${/nada|cantidad/.test(u) ? 'no' : ''}"><span>${esc((L.muestra[i] || 'vacía').slice(0, 18))}</span><select data-uso="${i}" aria-label="Qué es la columna ${i + 1}">${USOS.map((k) => `<option value="${k}"${k === u ? ' selected' : ''}>${USO_ES[k]}</option>`).join('')}</select></label>`).join('')}</div>` : ''}
      ${L.aparte.length ? `<div class="m-aparte">Fuera, sin número: ${L.aparte.map((x) => esc(x.name)).join(', ')} <button type="button" data-meter>Meterlas también</button></div>` : ''}
      ${L.raras.length ? `<details class="m-aparte"><summary>${plural(L.raras.length, 'línea no la he entendido', 'líneas no las he entendido')}</summary>${L.raras.slice(0, 30).map((r) => `<div>${esc(r.texto.slice(0, 90))} — ${esc(r.motivo)}</div>`).join('')}</details>` : ''}
      <button type="button" class="m-x" data-cerrar-leido aria-label="Cerrar">${icons.x(18)}</button></section>`
  }

  function filtros() {
    if (st.cartas.length < 8) return ''
    const V = vivas()
    const con = (f) => V.filter(f).length
    const rarezas = [...new Set(V.map((c) => c.rareza).filter(Boolean))]
    const op = (v, r, n) => (n ? `<option value="${esc(v)}"${st.filtro === v ? ' selected' : ''}>${esc(r)} (${n})</option>` : '')
    return `<div class="m-filtros"><input type="search" id="mBuscar" placeholder="Número o nombre" aria-label="Buscar una carta" value="${esc(st.texto)}"><select id="mFiltro" aria-label="Qué cartas ver"><option value="">Todas (${V.length})</option>${op('tipo', 'Sin tipo', con(faltaTipo))}${op('foto', 'Sin foto', con(sinFoto))}${op('rareza', 'Sin rareza', con((c) => !c.rareza))}${rarezas.map((r) => op(`r:${r}`, rarezaEs(r), con((c) => c.rareza === r))).join('')}</select></div>`
  }

  const rarezasHtml = (c) => { const hay = [...new Set([...RAREZAS, ...st.cartas.map((x) => x.rareza)])].filter(Boolean); return `<option value="">Sin rareza</option>${hay.map((r) => `<option value="${esc(r)}"${r === c.rareza ? ' selected' : ''}>${esc(rarezaEs(r))}</option>`).join('')}` }
  function filaHtml(c, cols, malas) {
    const extra = c.v.filter((v) => !cols.includes(v))
    return `<td class="m-ck"><input type="checkbox" data-marcar="${c.k}"${st.marcadas.has(c.k) ? ' checked' : ''} aria-label="Marcar ${esc(titular(c))}"></td><td class="m-f">${foto(c)}</td><td class="m-n">${esc(c.n)}</td>
      <td class="m-cn"><b>${esc(titular(c))}</b><small>${c.borrar ? 'Se borra al guardar' : malas.has(c.k) ? '<span class="m-falta">Revisa esta</span>' : esc(debajo(c))}</small></td>
      <td><button type="button" class="m-t${c.solo ? ' solo' : ''}" data-tipo="${c.k}" title="${c.solo ? 'Lo ha puesto el catálogo' : 'Cambiar el tipo'}" aria-label="Tipo de ${esc(titular(c))}">${tipoHtml(c)}</button></td>
      <td class="m-cr"><select class="m-r${c.rareza ? '' : ' vacia'}" data-rareza="${c.k}" aria-label="Rareza de ${esc(titular(c))}">${rarezasHtml(c)}</select></td>
      ${cols.map((v) => `<td class="m-cv">${boton(c, v)}</td>`).join('')}<td class="m-mas">${extra.slice(0, 4).map((v) => `<span class="m-extra" title="${esc(llamar(v))}">${iconoDeVersion(v, 16)}</span>`).join('')}${extra.length > 4 ? `<small>+${extra.length - 4}</small>` : ''}<button type="button" data-abrir="${c.k}" aria-label="Abrir ${esc(titular(c))}">${icons.chevronRight(18)}</button></td>`
  }
  function cartasHtml(malas) {
    const ver = visibles()
    const cols = columnas()
    const cab = cols.map((v) => { const n = ver.filter((c) => !c.borrar && c.v.includes(v)).length; const todas = n && n === ver.filter((c) => !c.borrar).length
      return `<th class="m-cv"><button type="button" data-todas="${esc(v)}" aria-pressed="${todas ? 'true' : n ? 'mixed' : 'false'}" title="${todas ? 'Quitar' : 'Poner'} ${esc(llamar(v))} ${todas ? 'de' : 'a'} ${ver.length === st.cartas.length ? 'todas' : 'las que se ven'}">${iconoDeVersion(v, 18)}<span>${esc(llamar(v))}</span><small>${n || '–'}</small></button></th>` }).join('')
    const marcadas = ver.length && ver.every((c) => st.marcadas.has(c.k))
    const cabeza = `<tr><th class="m-ck"><input type="checkbox" data-marcar-todas aria-label="Marcar las que se ven"${marcadas ? ' checked' : ''}></th><th></th><th>Nº</th><th class="m-cn">Carta</th><th>Tipo</th><th class="m-cr">Rareza</th>${cab}<th class="m-mas"><button type="button" data-columna title="Añadir otra versión: Cosmos Holo, Prerelease…" aria-label="Añadir otra versión">${icons.plus(18)}</button></th></tr>`
    const filas = ver.map((c) => [c.k, `${st.abierta === c.k ? 'abierta ' : ''}${st.marcadas.has(c.k) ? 'marcada ' : ''}${c.borrar ? 'borrada ' : ''}${malas.has(c.k) ? 'mala' : ''}`.trim(), filaHtml(c, cols, malas)])
    return { cabeza, filas, cuerpo: `lista|${cols.join()}|${ver.map((c) => c.k).join()}` }
  }
  const altaHtml = () => st.alta ? `<div class="m-alta"><input id="mAltaN" value="${esc(siguienteNumero(vivas()))}" aria-label="Número" class="m-alta-n"><input id="mAlta" autocomplete="off" placeholder="Nombre de la carta" aria-label="Nombre de la carta nueva"><div class="m-sug" id="mSug"></div><button type="button" class="m-x" data-alta-no aria-label="Cancelar">${icons.x(18)}</button></div>` : `<button type="button" class="m-nueva" data-nueva>${icons.plus(18)}Añadir una carta</button>`

  function pintarCartas(malas) {
    const zona = $('#mCartas')
    if (!st.cartas.length && !st.alta) { puesto.set('mCartas', 'vacia'); zona.innerHTML = `<p class="m-nada">Aún no hay cartas. Pega la lista arriba, o <button type="button" class="m-enlace" data-nueva>añádelas una a una</button>.</p>`; return }
    if (st.vista === 'fotos') {
      const cols = columnas()
      const html = `${fotosHtml()}<div class="m-rejilla">${visibles().map((c) => `<article class="${st.abierta === c.k ? 'abierta' : ''}${c.borrar ? ' borrada' : ''}"><button type="button" class="m-gf" data-abrir="${c.k}" data-suelta="${c.k}" aria-label="Abrir ${esc(titular(c))}">${foto(c, true)}</button><div class="m-gt"><b>${esc(c.n)}</b> ${esc(titular(c))}</div><div class="m-gv">${cols.map((v) => boton(c, v)).join('')}</div></article>`).join('')}</div>`
      return poner('mCartas', html)
    }
    const { cabeza, filas, cuerpo } = cartasHtml(malas)
    if (puesto.get('mCartas') !== cuerpo) {
      const t = zona.querySelector('.m-tabla')
      const [x, y] = [t?.scrollLeft || 0, t?.scrollTop || 0]
      zona.innerHTML = `<div class="m-tabla"><table><thead></thead><tbody>${filas.map(([k, cl]) => `<tr data-fila="${k}" data-id="${esc(carta(k)?.id || '')}" class="${cl}"></tr>`).join('')}</tbody></table>${filas.length ? '' : '<p class="m-nada">Ninguna carta coincide.</p>'}<div id="mAltaCaja"></div></div>`
      for (const id of [...puesto.keys()]) if (id.startsWith('f:') || id === 'mAltaCaja' || id === 'cab') puesto.delete(id)
      puesto.set('mCartas', cuerpo)
      zona.querySelector('.m-tabla').scrollTo(x, y)
    }
    if (puesto.get('cab') !== cabeza) { puesto.set('cab', cabeza); zona.querySelector('thead').innerHTML = cabeza; const m = zona.querySelector('[data-marcar-todas]'); m.indeterminate = !m.checked && st.marcadas.size > 0 }
    const trs = new Map([...zona.querySelectorAll('[data-fila]')].map((tr) => [tr.dataset.fila, tr]))
    for (const [k, cl, html] of filas) { const tr = trs.get(k); if (tr.className !== cl) tr.className = cl; if (puesto.get(`f:${k}`) !== html) { puesto.set(`f:${k}`, html); tr.innerHTML = html } }
    poner('mAltaCaja', altaHtml())
  }

  const fotosHtml = () => `<div class="m-soltar" id="mSoltar">${icons.image(24)}<div><b>Suelta aquí todas las fotos de golpe</b><span>Cada una va a su carta por el número del fichero: 7.jpg, 007.png, dialga-7.webp. También puedes soltar una encima de su carta.</span></div><label class="m-b">Elegirlas<input type="file" id="mFich" multiple accept="image/*" class="m-oculto"></label>
      <details><summary>Desde una dirección con el número dentro</summary><p>Pega la dirección de la foto de una carta y cambia su número por <code>{n}</code> (o <code>{n3}</code> si va con ceros, «004»). Solo se quedan las que cargan, y las que ya tienen foto no se tocan.</p><div class="m-patron"><input type="url" id="mPatron" placeholder="https://…/{n}.png" aria-label="Dirección con el número"><button type="button" class="m-b" data-patron>Probar</button></div></details></div>`

  function panel(malas) {
    const c = carta(st.abierta)
    if (!c) return ''
    const cols = columnas()
    const faltan = [...new Set([...cols, 'primera', 'unlimited'])].filter((v) => !c.v.includes(v))
    const tipo = (t) => `<button type="button" data-pon-tipo="${t}" aria-pressed="${c.cat === 'Pokemon' && c.tipos.includes(t)}" aria-label="${TIPO_ES[t]}" title="${TIPO_ES[t]}"><img src="/assets/energias-redondas/${LETRA_DE_TIPO[t]}.svg" width="28" height="28" alt=""></button>`
    const huerfanas = sinDestino(c)
    return `<aside class="m-panel" aria-label="${esc(titular(c))}"><div class="m-pc"><b>${esc(c.n)} · ${esc(titular(c))}</b><button type="button" class="m-x" data-abrir="${c.k}" aria-label="Cerrar">${icons.x(18)}</button></div>
      <div class="m-pa"><div class="m-pf" data-suelta="${c.k}">${foto(c, true)}<label class="m-enlace">${sinFoto(c) ? 'Poner foto' : 'Cambiar foto'}<input type="file" accept="image/*" data-foto-de="${c.k}" class="m-oculto"></label></div>
      <div><label>Número<input data-campo="n" value="${esc(c.n)}"></label><label>${mercado === 'JP' ? 'Nombre japonés' : 'Nombre'}<input data-campo="name" value="${esc(c.name)}"></label>${mercado === 'JP' || c.en !== c.name ? `<label>Nombre inglés<input data-campo="en" value="${esc(c.en)}"></label>` : ''}</div></div>
      <h4>Tipo</h4><div class="m-tipos">${TIPOS.map(tipo).join('')}${CLASES_DE_ENTRENADOR.map((k) => `<button type="button" data-pon-clase="${k}" aria-pressed="${c.cat === 'Trainer' && c.clase === k}"><span class="m-clase m-clase-${k}">${CLASE_ES[k]}</span></button>`).join('')}<button type="button" data-pon-clase="Energy" aria-pressed="${c.cat === 'Energy'}"><span class="m-clase m-clase-Energy">Energía</span></button></div>
      <h4>Sus versiones</h4><ul class="m-vers">${c.v.map((v) => { const k = personasEn(c, v); return `<li>${iconoDeVersion(v, 20)}<span><b>${esc(llamar(v))}</b>${k ? `<small>${k === 1 ? 'La tiene 1 persona' : `La tienen ${k} personas`}</small>` : ''}</span><button type="button" class="m-quitar" data-quitar="${esc(v)}" aria-label="Quitar ${esc(llamar(v))}">${icons.trash(16)}Quitar</button></li>` }).join('') || '<li class="m-vacio">Sin versiones no se puede añadir a una colección. Enciende al menos una.</li>'}</ul>
      ${huerfanas.length ? '<p class="m-falta">Arriba te pregunto a dónde pasan las copias de quien la tiene.</p>' : ''}
      <h4>Añadir</h4><div class="m-anadir">${faltan.map((v) => `<button type="button" data-poner="${esc(v)}">${iconoDeVersion(v, 16)}${esc(llamar(v))}</button>`).join('')}<button type="button" data-columna="${c.k}">${icons.plus(16)}Otra</button></div>
      <div class="m-pp">${c.nueva ? '' : `<button type="button" class="m-b" data-ficha="${c.k}">Ficha completa</button>`}<button type="button" class="m-b m-rojo" data-borrar-una="${c.k}">${c.borrar ? 'No borrarla' : 'Borrar la carta'}</button></div>
      ${c.nueva ? '' : '<p class="m-pista">En la ficha completa están los ataques, Cardmarket y la foto de cada versión.</p>'}</aside>`
  }
  const columnaHtml = () => !st.poniendoColumna ? '' : `<form class="m-otra" id="mOtra"><b>Otra versión</b><label>Nombre<input id="mOtraNombre" list="mOtras" autocomplete="off" placeholder="Cosmos Holo, Prerelease, Staff…" required></label><datalist id="mOtras">${['Cosmos Holo', 'Cracked Ice Holo', 'Prerelease', 'Staff', 'Poké Ball', 'Master Ball', 'Shadowless', 'Metal', 'Pokémon Day', 'Jumbo'].map((x) => `<option value="${x}">`).join('')}</datalist>
      <label>Qué es<select id="mOtraClase"><option value="impresion">Una impresión más (cuenta para el set maestro)</option><option value="sello">Un sello: prerelease, staff… (no cuenta)</option><option value="adicional">Algo aparte: metálica, jumbo… (no cuenta)</option></select></label>
      <label>Salió en (opcional)<input id="mOtraSalio" autocomplete="off"></label><div><button class="m-b m-si">${st.poniendoColumna === true ? 'Añadir la columna' : 'Ponérsela'}</button><button type="button" class="m-b" data-columna-no>Cancelar</button></div></form>`

  function barra() {
    const M = vivas().filter((c) => st.marcadas.has(c.k))
    const B = st.cartas.filter((c) => st.marcadas.has(c.k))
    if (!B.length) return ''
    return `<div class="m-barra" role="region" aria-label="Cartas marcadas"><b>${plural(B.length, 'marcada', 'marcadas')}</b>${columnas().map((v) => { const n = M.filter((c) => c.v.includes(v)).length; return `<button type="button" data-lote="${esc(v)}" aria-pressed="${n && n === M.length ? 'true' : n ? 'mixed' : 'false'}">${iconoDeVersion(v, 16)}${esc(llamar(v))}</button>` }).join('')}
      <select id="mLoteT" aria-label="Tipo de las marcadas"><option value="">Tipo…</option>${TIPOS.map((t) => `<option value="${t}">${TIPO_ES[t]}</option>`).join('')}${[...CLASES_DE_ENTRENADOR, 'Energy'].map((k) => `<option value="${k}">${CLASE_ES[k] || 'Energía'}</option>`).join('')}</select>
      <select id="mLoteR" aria-label="Rareza de las marcadas"><option value="">Rareza…</option>${RAREZAS.map((r) => `<option value="${r}">${esc(rarezaEs(r))}</option>`).join('')}<option value="-">Sin rareza</option></select>
      <button type="button" data-borrar>${icons.trash(16)}Borrar</button><button type="button" class="m-x" data-desmarcar aria-label="Quitar las marcas">${icons.x(18)}</button></div>`
  }

  function pintar() {
    if (st.cargando) return
    // El foco del teclado, donde estaba: se busca por lo que hace el botón.
    const a = document.activeElement
    const foco = raiz.contains(a) ? (a.id ? `#${a.id}` : [...a.attributes].filter((x) => x.name.startsWith('data-')).map((x) => `[${x.name}="${CSS.escape(x.value)}"]`).join('')) : ''
    const malas = new Set(st.intentado ? problemas(st.cartas, set).flatMap((p) => [...p.cartas]) : st.cartas.filter((c) => sinDestino(c).length).map((c) => c.k))
    raiz.classList.toggle('con-panel', Boolean(carta(st.abierta)))
    poner('mCab', cabecera())
    poner('mAlta1', datosDelSet() ? puesto.get('mAlta1') || datosDelSet() : '')
    poner('mAvisos', avisos() + columnaHtml())
    poner('mPegarCaja', pegar())
    poner('mLeido', leido())
    if (a?.id !== 'mBuscar') poner('mFiltros', filtros())
    pintarCartas(malas)
    poner('mPanel', panel(malas))
    poner('mBarra', barra())
    if (foco && !raiz.contains(document.activeElement)) $(foco)?.focus({ preventScroll: true })
  }
  const enfocarPegar = () => $('#mTexto')?.focus({ preventScroll: true })

  // ── Lo leído ──
  function recibirLista(dato, usos = null) {
    const r = leerLista({ ...dato, usos })
    if (!r.cartas.length && !r.aparte.length) { showToast('No he encontrado cartas en lo que has pegado.', 'error'); return }
    // Cambiar una columna vuelve a leer desde ANTES de pegar, no encima.
    const antes = usos && st.leido ? st.leido.antes : copia()
    if (usos && st.leido) volverA(antes)
    let otras = []
    hacer('pegar la lista', () => { const j = juntar(st.cartas, r.cartas, mercado, r.sinNumero); st.cartas = j.cartas; otras = j.otras })
    st.leido = { ...r, dato, antes, otras }
    st.pegando = false
    if (set.nueva && r.titulo && !set.name) { set.name = r.titulo; if (mercado === 'JP') set.en = r.titulo; renombrar() }
    pintar()
    void preguntarAlCatalogo()
  }
  function renombrar() {
    if (!set.idAMano) set.id = idDeColeccion(set.en || set.name, mercado, ids)
    for (const [id, v] of [['mNombre', set.name], ['mEn', set.en], ['mId', set.id]]) { const n = $(`#${id}`); if (n && n !== document.activeElement) n.value = v }
  }
  // Tipo, Pokédex y nombre japonés, de lo que el catálogo ya tiene.
  async function preguntarAlCatalogo() {
    const nombres = porPreguntar(st.cartas, mercado).slice(0, 1000)
    if (!nombres.length || st.sinBase) return
    const { data, error } = await supabase.rpc('catalogo_conoce', { p_nombres: nombres, p_fecha: set.fecha || null })
    if (control.signal.aborted) return
    if (error) { if (!esSinFuncion(error)) showToast(`El catálogo no ha contestado: ${error.message.slice(0, 100)}`, 'error'); return }
    // No es un paso más que deshacer: va con lo que se acaba de pegar.
    const pedidos = new Set(nombres)
    st.cartas = st.cartas.map((c) => (pedidos.has(c.en || c.name) ? rellenar(c, data, mercado) : c))
    pintar()
  }

  // ── De un catálogo al otro (1749) ──
  async function preguntarMudar() {
    if (pendiente()) return showToast('Guarda antes los cambios de la tabla (o deshazlos).', 'error')
    const { data, error } = await supabase.from('tcg_eras').select('id,nombre,orden').eq('market', otroCatalogo(mercado)).order('orden')
    if (control.signal.aborted) return
    if (error) return showToast(`No se han podido leer las eras: ${error.message.slice(0, 100)}`, 'error')
    st.mudar = { eras: data || [], era: eraGemela(era, data || []) }
    pintar()
    $('#mMudar')?.scrollIntoView({ block: 'nearest' })
  }
  async function mudarYa() {
    if (st.ocupado) return
    if (pendiente()) return showToast('Guarda antes los cambios de la tabla (o deshazlos).', 'error')
    const destino = otroCatalogo(mercado)
    ocupar(`Pasándola al ${NOMBRE_CATALOGO[destino]}…`)
    const { error } = await supabase.rpc('catalogo_cambiar_de_catalogo', { p_set: set.id, p_market: mercado, p_destino: destino, p_serie: st.mudar?.era || null })
    if (error) {
      st.ocupado = ''; pintar()
      return showToast(esSinFuncion(error) ? 'Falta ejecutar supabase-migration-1749-cambiar-de-catalogo.sql en el SQL Editor.' : `No se ha movido nada: ${error.message.slice(0, 160)}`, 'error')
    }
    avisarALaWeb()
    showToast(`«${rotulo()}» ya está en el catálogo ${NOMBRE_CATALOGO[destino]}`, 'success')
    mercado = destino
    const alli = await alCatalogo?.(destino, set.id)
    if (control.signal.aborted) return
    if (alli) { ids = alli.ids; eras = alli.eras; era = alli.era; fila = alli.set || fila }
    Object.assign(st, { ocupado: '', mudar: null, abierta: null })
    await cargar()
    // Se crearon con el nombre occidental: el japonés, si el catálogo lo sabe,
    // se propone en la tabla y se guarda (o se deshace) como otro cambio.
    if (mercado === 'JP' && !control.signal.aborted && await ponerNombresJaponeses()) showToast('He puesto los nombres en japonés que conoce el catálogo: repásalos y dale a Guardar.')
  }
  async function ponerNombresJaponeses() {
    const nombres = nombresParaPedir(st.cartas).slice(0, 1000)
    if (!nombres.length || st.sinBase) return false
    const { data, error } = await supabase.rpc('catalogo_conoce', { p_nombres: nombres, p_fecha: set.fecha || null })
    if (error || control.signal.aborted) return false
    const antes = st.historia.length
    hacer('poner los nombres en japonés', () => { st.cartas = st.cartas.map((c) => enJapones(c, data)) })
    return st.historia.length > antes
  }
  // En una que aún no se ha creado no hay nada que mover: se cambia y ya.
  async function elegirCatalogo(m) {
    if (m === mercado || st.ocupado) return
    ocupar('Cambiando de catálogo…')
    const eraAntes = $('#mEra')?.selectedOptions[0]?.textContent || ''
    const alli = await alCatalogo?.(m)
    if (control.signal.aborted) return
    mercado = m
    if (alli) { ids = alli.ids; eras = alli.eras }
    set.era = eraGemela(set.era && eraAntes, alli?.lista || [])
    st.ocupado = ''
    st.historia = []
    st.cartas = st.cartas.map((c) => (m === 'JP' ? c : enOccidental(c)))
    if (m === 'WEST' && set.en) set.name = set.en
    else if (m === 'JP' && !set.en) set.en = set.name
    renombrar()
    puesto.delete('mAlta1')
    pintar()
    if ($('#mEra')) $('#mEra').value = set.era
    $(`[data-catalogo="${m}"]`)?.focus()
    if (m === 'JP') void preguntarAlCatalogo()
  }

  // ── Una carta nueva, con lo que el catálogo conoce ──
  let turno = 0
  async function sugerir(q) {
    const mio = ++turno
    const zona = $('#mSug')
    if (!zona) return
    const crear = q ? `<button type="button" data-elegir="${esc(q)}">${icons.plus(16)}<b>Crear «${esc(q)}»</b></button>` : ''
    if (q.length < 2) { zona.innerHTML = crear; return }
    const patron = `%${q.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9ぁ-ヿ㐀-鿿]+/g, '%')}%`
    const { data } = await supabase.from('tcg_cards').select('name,name_en,types,category,trainer_type,market').ilike(/[ぁ-ヿ㐀-鿿]/.test(q) ? 'name' : 'name_search', patron).limit(60)
    if (mio !== turno || !$('#mSug')) return
    const vistos = new Map()
    for (const x of data || []) { const n = x.name_en || x.name; const y = vistos.get(n); if (!y || (!y.jp && x.market === 'JP')) vistos.set(n, { n, jp: x.market === 'JP' ? x.name : y?.jp || '', cat: x.category || y?.cat, tipos: x.types?.length ? x.types : y?.tipos || [], clase: x.trainer_type || y?.clase }) }
    const l = [...vistos.values()].sort((a, b) => a.n.length - b.n.length || a.n.localeCompare(b.n)).slice(0, 5)
    $('#mSug').innerHTML = l.map((x) => `<button type="button" data-elegir="${esc(x.n)}">${tipoHtml(x, 22)}<b>${esc(x.n)}</b>${x.jp && mercado === 'JP' ? `<small>${esc(x.jp)}</small>` : ''}</button>`).join('') + (l.some((x) => x.n.toLowerCase() === q.toLowerCase()) ? '' : crear)
  }
  function anadir(nombre) {
    const n = $('#mAltaN')?.value.trim() || siguienteNumero(vivas())
    hacer('añadir una carta', () => { st.cartas.push({ ...cartaDeLeida({ n, name: nombre, types: [] }, mercado), k: claveNueva() }); st.cartas.sort(porNumero) })
    puesto.delete('mAltaCaja'); pintar()
    $('#mAlta')?.focus()
    void preguntarAlCatalogo()
  }

  // ── Las fotos ──
  async function soltarFotos(fs, k = null) {
    const { fotoLocal } = await import('./mesa-fotos.js')
    const buenos = [...fs].filter((f) => f.type?.startsWith('image/'))
    if (!buenos.length) return showToast('Eso no son imágenes.', 'error')
    if (k) return hacer('poner una foto', () => { carta(k).img = fotoLocal(buenos[0]) })
    const casadas = casarFicheros(buenos.map((f) => f.name), vivas().map((c) => ({ id: c.id || c.k, local_id: c.n, k: c.k })))
    let n = 0
    hacer('poner fotos', () => casadas.forEach((x, i) => { if (!x.motivo) { carta(x.carta.k).img = fotoLocal(buenos[i]); n++ } }))
    const mal = casadas.filter((x) => x.motivo)
    showToast(mal.length ? `${n} de ${buenos.length} fotos en su carta. Sin sitio: ${mal.slice(0, 3).map((x) => `${x.nombre} (${x.motivo})`).join(', ')}` : `${plural(n, 'foto puesta', 'fotos puestas')} en su carta`, mal.length ? 'error' : 'success')
  }
  async function probarDireccion() {
    const patron = $('#mPatron').value.trim()
    const cuales = vivas().filter(sinFoto)
    if (!urlDePatron(patron, { id: 'x', local_id: '1' }, set.id)) return showToast('La dirección empieza por https:// y lleva {n} donde va el número.', 'error')
    if (!cuales.length) return showToast('Todas tienen ya foto.')
    const { probarPatron } = await import('./mesa-fotos.js')
    ocupar('Probando fotos…')
    const buenas = await probarPatron(patron, cuales, set.id, (a, b) => ocupar(`Probando fotos: ${a} de ${b}`))
    st.ocupado = ''
    hacer('poner fotos', () => { for (const [k, url] of buenas) carta(k).img = url })
    showToast(`${buenas.size} de ${cuales.length} fotos encontradas`, buenas.size ? 'success' : 'error')
  }
  const ocupar = (t) => { st.ocupado = t; if (!control.signal.aborted) poner('mCab', cabecera()) }

  // ── Guardar ──
  async function guardar() {
    if (st.ocupado) return
    st.intentado = true
    if (problemas(st.cartas, set).length) { pintar(); $('#mAvisos').scrollIntoView({ block: 'nearest' }); return }
    try {
      ocupar('Guardando…')
      const { subirFotos, esLocal } = await import('./mesa-fotos.js')
      const locales = st.cartas.filter((c) => !c.borrar && esLocal(c.img)).map((c) => c.img)
      if (locales.length) { const subidas = await subirFotos(locales, (a, b) => ocupar(`Subiendo fotos: ${a} de ${b}`)); for (const c of st.cartas) if (subidas.has(c.img)) c.img = subidas.get(c.img) }
      const { datos, cuantas } = planDeGuardar({ set, cartas: st.cartas })
      if (!cuantas && !datos.set) { st.ocupado = ''; st.historia = []; pintar(); return showToast('No hay nada que guardar.') }
      ocupar('Guardando…')
      const { data, error } = await supabase.rpc('catalogo_guardar_mesa', { p_set: set.id, p_market: mercado, p_datos: datos })
      if (error) throw esSinFuncion(error) ? new Error(FALTA_LA_1748) : error
      const eraNueva = set.nueva
      const hecho = [data.nuevas && plural(data.nuevas, 'carta nueva', 'cartas nuevas'), data.cambiadas && plural(data.cambiadas, 'cambiada', 'cambiadas'), data.borradas && plural(data.borradas, 'borrada', 'borradas')].filter(Boolean).join(' · ')
      showToast(eraNueva ? `Colección creada con ${plural(data.nuevas, 'carta', 'cartas')}` : `Guardado: ${hecho || 'la colección'}`, 'success')
      avisarALaWeb()
      const queSet = (await alGuardar?.(set.id)) || fila
      if (control.signal.aborted) return
      fila = queSet
      Object.assign(set, { nueva: false, fecha: String(fila?.release_date || set.fecha || '').slice(0, 10), origen: fila?.origen || set.origen, cuenta: fila?.card_count_total ?? set.cuenta })
      Object.assign(st, { ocupado: '', intentado: false, abierta: null, columnas: [], alta: false })
      await cargar()
    } catch (e) {
      st.ocupado = ''
      pintar()
      showToast(`No se ha guardado nada: ${String(e?.message || e).slice(0, 160)}`, 'error')
    }
  }
  const pendiente = () => st.historia.length > 0
  function salir(ya = false) {
    if (st.ocupado) return
    if (!ya && pendiente()) { st.salir = true; pintar(); $('#mAvisos').scrollIntoView({ block: 'nearest' }); return }
    cerrarMesa()
    alSalir?.(set.nueva ? null : set.id)
  }

  // ── Escuchar ──
  const TAPA = '#mCartas select, #mCartas input, #mCartas label, #mCartas summary'
  oye('click', (e) => {
    const b = e.target.closest('button, input[type="checkbox"]')
    if (!b) { const f = e.target.closest('[data-fila]'); if (f && !e.target.closest(TAPA)) abrirCarta(st.abierta === f.dataset.fila ? null : f.dataset.fila); return }
    const d = b.dataset, c = carta(st.abierta)
    if ('salir' in d) return salir()
    if ('salirYa' in d) return salir(true)
    if ('seguir' in d) { st.salir = false; return pintar() }
    if (st.cargando) return
    if (b.classList.contains('m-v')) { if (saltar) return; const x = carta(d.k); return hacer(`${x.v.includes(d.v) ? 'quitar' : 'poner'} ${llamar(d.v)}`, () => (x.v.includes(d.v) ? apagar(x, d.v) : encender(x, d.v))) }
    if (d.todas || d.lote) {
      const v = d.todas || d.lote
      const L = (d.todas ? visibles() : st.cartas.filter((x) => st.marcadas.has(x.k))).filter((x) => !x.borrar)
      const S = L.length && L.every((x) => x.v.includes(v))
      return hacer(`${S ? 'quitar' : 'poner'} ${llamar(v)} en ${L.length}`, () => L.forEach((x) => (S ? apagar(x, v) : encender(x, v))))
    }
    if ('marcarTodas' in d) { for (const x of visibles()) b.checked ? st.marcadas.add(x.k) : st.marcadas.delete(x.k); return pintar() }
    if (d.marcar) {
      const l = visibles().map((x) => x.k), i = l.indexOf(d.marcar), j = l.indexOf(st.ultima)
      const van = e.shiftKey && j >= 0 ? l.slice(Math.min(i, j), Math.max(i, j) + 1) : [d.marcar]
      for (const k of van) b.checked ? st.marcadas.add(k) : st.marcadas.delete(k)
      st.ultima = d.marcar
      return pintar()
    }
    if ('desmarcar' in d) { st.marcadas.clear(); return pintar() }
    if ('borrar' in d) return borrar(st.cartas.filter((x) => st.marcadas.has(x.k)))
    if (d.borrarUna) { const x = carta(d.borrarUna); return x.borrar ? hacer('no borrar la carta', () => { x.borrar = false }) : borrar([x]) }
    if (d.abrir || d.tipo) { const k = d.abrir || d.tipo; return abrirCarta(st.abierta === k && d.abrir ? null : k) }
    if (d.catalogo) return void elegirCatalogo(d.catalogo)
    if ('mudar' in d) { if (!st.mudar) return void preguntarMudar(); st.mudar = null; return pintar() }
    if ('mudarNo' in d) { st.mudar = null; return pintar() }
    if ('mudarYa' in d) return void mudarYa()
    if (d.vista) { st.vista = d.vista; puesto.delete('mCartas'); return pintar() }
    if ('pegar' in d) { st.pegando = !st.pegando; pintar(); return enfocarPegar() }
    if ('leer' in d) { const t = $('#mTexto').value; return t.trim() ? recibirLista({ texto: t }) : enfocarPegar() }
    if ('cerrarLeido' in d) { st.leido = null; return pintar() }
    if ('meter' in d) { const van = st.leido.aparte; st.leido.aparte = []; hacer('meter las energías', () => { for (const x of van) st.cartas.push(cartaDeLeida({ ...x, n: siguienteNumero(vivas()) }, mercado)) }); return void preguntarAlCatalogo() }
    if ('deshacer' in d) { const u = st.historia.pop(); if (u) volverA(u[1]); if (u?.[0] === 'pegar la lista') st.leido = null; if (!carta(st.abierta)) st.abierta = null; return pintar() }
    if ('guardar' in d) return void guardar()
    if ('nueva' in d) { st.alta = true; st.filtro = ''; st.texto = ''; if (st.vista !== 'lista') st.vista = 'lista'; puesto.delete('mCartas'); pintar(); return $('#mAlta')?.focus() }
    if ('altaNo' in d) { st.alta = false; return pintar() }
    if (d.elegir) return anadir(d.elegir)
    if ('columna' in d) { st.poniendoColumna = d.columna || true; pintar(); $('#mOtraNombre').focus(); return }
    if ('columnaNo' in d) { st.poniendoColumna = false; return pintar() }
    if (d.pasar) { const a = b.parentElement.querySelector('select').value; const v = d.pasar; return hacer(`pasar las copias a ${llamar(a)}`, () => { for (const x of st.cartas) if (sinDestino(x).includes(v) && x.v.includes(a)) x.mov[v] = a }) }
    if (d.dejar) return hacer(`dejar ${llamar(d.dejar)}`, () => { for (const x of st.cartas) if (sinDestino(x).includes(d.dejar)) encender(x, d.dejar) })
    if ('patron' in d) return void probarDireccion()
    if ('productos' in d) return aparte(() => document.dispatchEvent(new CustomEvent('pd:productos', { detail: { set: set.id, mercado } })))
    if ('colores' in d) return aparte(async () => { const { abrirColoresDeSet } = await import('./colores-set.js'); await abrirColoresDeSet({ set: fila, mercado, cartas: st.cartas.filter((x) => x.fila).map((x) => x.fila), hoja, volver: () => hoja.cerrar() }) })
    if (d.ficha) return aparte(() => fichaDe(carta(d.ficha)))
    if (!c) return
    if (d.ponTipo) return hacer('cambiar el tipo', () => ponerTipo(c, d.ponTipo, e.shiftKey))
    if (d.ponClase) return hacer('cambiar el tipo', () => ponerTipo(c, d.ponClase))
    if (d.quitar) return hacer(`quitar ${llamar(d.quitar)}`, () => apagar(c, d.quitar))
    if (d.poner) return hacer(`poner ${llamar(d.poner)}`, () => encender(c, d.poner))
  })
  function ponerTipo(c, t, otro = false) {
    c.solo = false
    if (t === 'Energy') Object.assign(c, { cat: 'Energy', clase: null })
    else if (CLASES_DE_ENTRENADOR.includes(t)) Object.assign(c, { cat: 'Trainer', clase: t, tipos: [], energia: null })
    // Con Mayúsculas, un segundo tipo (los de dos energías).
    else Object.assign(c, { cat: c.cat === 'Energy' ? 'Energy' : 'Pokemon', clase: null, tipos: otro && !c.tipos.includes(t) ? [...c.tipos, t].slice(-2) : [t] })
  }
  // Borrar: las nuevas se van; las que ya están se tachan y se van al guardar. La
  // que alguien tiene necesita decir a qué carta pasan sus copias: es la ficha.
  function borrar(lista) {
    const conGente = lista.filter((x) => x.apuntada)
    const van = lista.filter((x) => !x.apuntada)
    if (van.length) hacer(`borrar ${plural(van.length, 'carta', 'cartas')}`, () => { for (const x of van) x.borrar = true; st.cartas = st.cartas.filter((x) => !(x.nueva && x.borrar)); st.marcadas.clear(); if (!carta(st.abierta)) st.abierta = null })
    if (conGente.length === 1) return aparte(() => fichaDe(conGente[0], true))
    if (conGente.length) showToast(`${conGente.length} las tiene alguien: bórralas una a una, para elegir a qué carta pasan sus copias.`, 'error')
  }
  // En el móvil la carta sale encima de la tabla: hay que llevarte a ella.
  function abrirCarta(k) {
    st.abierta = k
    pintar()
    if (k && matchMedia('(max-width: 900px)').matches) $('.m-panel')?.scrollIntoView({ block: 'start' })
  }
  // Lo que se abre en la hoja de al lado guarda por su cuenta: con cambios aquí
  // sin guardar, al volver se perderían.
  function aparte(f) {
    if (pendiente()) return showToast('Guarda antes los cambios de la tabla (o deshazlos).', 'error')
    void f()
  }
  async function fichaDe(c, borrando = false) {
    const { abrirFichaDeCarta } = await import('./catalogo-cartas.js')
    await abrirFichaDeCarta({ set: fila, mercado, cartas: st.cartas.filter((x) => x.fila).map((x) => x.fila), id: c.id, borrando, hoja, volver: async (cambiado) => { hoja.cerrar(); if (cambiado) { st.abierta = null; await cargar() } } })
  }

  oye('submit', (e) => {
    e.preventDefault()
    if (e.target.id !== 'mOtra') return
    const etiqueta = $('#mOtraNombre').value.trim().slice(0, 60)
    const id = varianteDeEtiqueta(etiqueta)
    const una = st.poniendoColumna !== true ? carta(st.poniendoColumna) : null
    st.nuevas = { ...st.nuevas, [id]: { etiqueta, clase: $('#mOtraClase').value, salio_en: $('#mOtraSalio').value.trim() || null } }
    if (!columnas().includes(id) && !una) st.columnas.push(id)
    st.poniendoColumna = false
    if (una) hacer(`poner ${etiqueta}`, () => encender(una, id))
    else pintar()
  })
  let espera = 0
  oye('input', (e) => {
    const { id, value } = e.target
    if (id === 'mAlta') { clearTimeout(espera); espera = setTimeout(() => sugerir(value.trim()), 180) }
    if (id === 'mBuscar') { st.texto = value.trim(); pintar() }
    const de = { mNombre: 'name', mEn: 'en', mFecha: 'fecha', mCodigo: 'codigo' }[id]
    if (de) { set[de] = value; renombrar(); poner('mCab', cabecera()); if (id === 'mFecha' && value.length === 10) pintar() }
    if (id === 'mId') { set.id = value.trim().toLowerCase(); set.idAMano = Boolean(set.id) }
  })
  oye('keydown', (e) => {
    if (e.target.id === 'mAlta' && e.key === 'Enter') { e.preventDefault(); const v = e.target.value.trim(); const l = [...raiz.querySelectorAll('#mSug [data-elegir]')]; if (v) anadir((l.find((x) => x.dataset.elegir.toLowerCase() === v.toLowerCase()))?.dataset.elegir || v) }
    if (e.key === 'Escape' && st.alta && e.target.closest('.m-alta')) { st.alta = false; pintar() }
  })
  oye('change', (e) => {
    const t = e.target, d = t.dataset, c = carta(st.abierta)
    if (d.rareza) return hacer('cambiar la rareza', () => { carta(d.rareza).rareza = t.value })
    if (t.id === 'mLoteR' && t.value) return hacer('cambiar la rareza', () => { for (const x of st.cartas) if (st.marcadas.has(x.k)) x.rareza = t.value === '-' ? '' : t.value; puesto.delete('mBarra') })
    if (t.id === 'mLoteT' && t.value) return hacer('cambiar el tipo', () => { for (const x of st.cartas) if (st.marcadas.has(x.k)) ponerTipo(x, t.value); puesto.delete('mBarra') })
    if (d.uso) { const u = [...st.leido.usos]; u.forEach((x, i) => { if (x === t.value && !/nada|cantidad/.test(x)) u[i] = 'nada' }); u[Number(d.uso)] = t.value; return recibirLista(st.leido.dato, u) }
    if (d.campo && c) return hacer('cambiar la carta', () => { const v = t.value.trim(); if (d.campo === 'name' && mercado !== 'JP' && c.en === c.name) c.en = v; c[d.campo] = v; if (d.campo === 'n') st.cartas.sort(porNumero) })
    if (t.id === 'mFiltro') { st.filtro = t.value; return pintar() }
    if (t.id === 'mMudarEra') { st.mudar.era = t.value; return }
    if (t.id === 'mEra') { set.era = t.value; return }
    if (t.id === 'mFich') return void soltarFotos(t.files)
    if (d.fotoDe) return void soltarFotos(t.files, d.fotoDe)
    if (t.id === 'mCaptura') return void captura(t.files?.[0])
  })
  async function captura(f) {
    if (!f) return
    const estado = $('#mPegarEstado')
    estado.textContent = 'Leyendo la captura…'
    try {
      const { leerCaptura } = await import('./mesa-fotos.js')
      const texto = await leerCaptura(f, $('#mIdioma')?.value || 'en')
      const zona = $('#mTexto')
      if (!zona) return
      // Una captura se lee con erratas: antes de entrar, se ve.
      zona.value = [zona.value.trim(), texto].filter(Boolean).join('\n')
      estado.textContent = 'Leída. Repásala y dale a «Leer la lista».'
    } catch (e) { estado.textContent = ''; showToast(String(e?.message || e).slice(0, 200), 'error') }
  }
  oye('paste', (e) => {
    if (e.target.id !== 'mTexto') return
    const f = [...(e.clipboardData?.files || [])].find((x) => /^image\//.test(x.type))
    if (f) { e.preventDefault(); return void captura(f) }
    const html = e.clipboardData.getData('text/html'), texto = e.clipboardData.getData('text/plain')
    // Una tabla o varias líneas se leen al pegar; una palabra suelta, no.
    if (e.target.value.trim() || (!/<tr[\s>]/i.test(html) && !/\n/.test(texto.trim()))) return
    e.preventDefault()
    recibirLista({ html, texto })
  })

  // Arrastrar por una columna enciende o apaga las que toque, de una.
  let pinta = null, saltar = false
  const pasar = (b) => {
    const x = carta(b.dataset.k)
    if (!x || x.borrar || b.dataset.v !== pinta.v || x.v.includes(pinta.v) === pinta.pon) return
    pinta.pon ? encender(x, pinta.v) : apagar(x, pinta.v)
    pinta.n++
    b.setAttribute('aria-pressed', String(pinta.pon))
  }
  oye('pointerdown', (e) => {
    const b = e.target.closest('.m-v')
    if (!b || e.pointerType === 'touch' || e.button) return
    e.preventDefault()
    b.focus({ preventScroll: true })
    pinta = { v: b.dataset.v, pon: !carta(b.dataset.k).v.includes(b.dataset.v), antes: copia(), n: 0 }
    pasar(b)
  })
  oye('pointerover', (e) => { const b = pinta && e.target.closest?.('.m-v'); if (b) pasar(b) })
  oye('pointerup', () => {
    if (!pinta) return
    const p = pinta
    pinta = null
    if (p.n) apuntar(`${p.pon ? 'poner' : 'quitar'} ${llamar(p.v)}${p.n > 1 ? ` en ${p.n}` : ''}`, p.antes)
    saltar = true
    setTimeout(() => { saltar = false }, 0)
    pintar()
  }, window)
  oye('dragover', (e) => { if (e.target.closest('#mSoltar, [data-suelta]')) e.preventDefault() })
  oye('drop', (e) => {
    const una = e.target.closest('[data-suelta]')
    if (!una && !e.target.closest('#mSoltar')) return
    e.preventDefault()
    void soltarFotos(e.dataTransfer?.files || [], una && e.dataTransfer.files.length === 1 ? una.dataset.suelta : null)
  })
  oye('beforeunload', (e) => { if (pendiente()) e.preventDefault() }, window)

  return { cargar, st, set, cerrar() { control.abort(); caja.innerHTML = ''; caja.hidden = true } }
}
