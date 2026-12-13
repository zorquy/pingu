import { POKEMON_POR_DEX, POKEMON_APLASTADOS, FORMAS_TCG, OBJETOS_TCG, urlDeSprite, dexDeCarta, spriteDeObjeto, spriteDeCarta, respaldoDeSprite, atributosDeRespaldo } from './sprites-pokemon.js'
import { searchCards, cardImageUrl } from '../tcgdex.js'

function escapeHtml(texto) {
  return String(texto ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[c])
}

const aplastar = (t) =>
  String(t || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
export function opcionDeArquetipo(a) {
  if (!a?.id || !a?.nombre) return null
  const sprites = (a.iconos || []).map((i) => (i?.nombre ? spriteDeCarta(i.nombre) : null)).filter(Boolean).slice(0, 2)
  return { tipo: 'arquetipo', valor: `a:${a.id}`, nombre: a.nombre, sprite: sprites[0] || null, sprites }
}
// El Pokémon principal de un arquetipo, como opción suelta (1571): con un mazo
// en el primer campo, elegir algo en el segundo no lo borra, lo deja en su
// Pokémon y le suma el segundo (RySTCGs en el foro: «si escoges algo de la
// segunda opción te quita completamente la primera»).
const SUFIJO_TCG = /\s+(ex|EX|GX|V|VMAX|VSTAR|BREAK|LV\.X)$/
export const baseDeCarta = (nombre) => String(nombre || '').trim().replace(SUFIJO_TCG, '').trim()
export function especieDeArquetipo(a) {
  const icono = (a?.iconos || []).find((i) => i?.nombre)
  const base = baseDeCarta(icono?.nombre || a?.nombre)
  if (!base) return null
  return { tipo: 'pokemon', valor: `d:${base.toLowerCase()}`, nombre: base, sprite: spriteDeCarta(icono?.nombre || base) || null }
}
// El arquetipo que forman uno o dos nombres sueltos, si hay uno (1571): Dragapult
// y Dusknoir son el «Dragapult Dusknoir» del catálogo, y así agrupan con los de
// los torneos. Con uno solo, el que se llama como él.
export function arquetipoDePareja(nombres, catalogo = []) {
  const quiero = nombres.map((n) => aplastar(baseDeCarta(n))).filter(Boolean)
  if (!quiero.length) return null
  const activos = (catalogo || []).filter((a) => a?.id && a?.nombre && a.activo !== false)
  if (quiero.length === 1) return activos.find((a) => aplastar(a.nombre) === quiero[0]) || null
  const clave = [...quiero].sort().join('|')
  return activos.find((a) => {
    const iconos = (a.iconos || []).map((i) => aplastar(baseDeCarta(i?.nombre))).filter(Boolean)
    return iconos.length === 2 && [...iconos].sort().join('|') === clave
  }) || null
}

function opcionesDeArquetipos(q, catalogo) {
  const fuera = []
  for (const a of catalogo || []) {
    if (a?.activo === false) continue
    const opcion = opcionDeArquetipo(a)
    if (!opcion) continue
    const plano = aplastar(a.nombre)
    if (plano.includes(q)) fuera.push({ ...opcion, empieza: plano.startsWith(q) })
  }
  return fuera
}

export function buscarOpciones(texto, catalogo = [], limite = 40) {
  const q = String(texto || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
  if (!q) return []

  const opciones = []

  for (let i = 0; i < POKEMON_POR_DEX.length; i++) {
    const plano = POKEMON_APLASTADOS[i]
    if (!plano.includes(q)) continue
    opciones.push({
      tipo: 'pokemon',
      valor: `d:${POKEMON_POR_DEX[i].toLowerCase()}`,
      nombre: POKEMON_POR_DEX[i],
      sprite: urlDeSprite(i + 1),
      empieza: plano.startsWith(q),
    })
  }

  for (const f of FORMAS_TCG) {
    const plano = f.nombre.toLowerCase().replace(/[^a-z0-9]/g, '')
    const enEspanol = f.alias
      ? String(f.nombre)
          .normalize('NFD')
          .replace(/[̀-ͯ]/g, '')
          .toLowerCase()
          .replace(/[^a-z0-9]/g, '')
      : plano
    if (!enEspanol.includes(q)) continue
    const visible = f.alias ? FORMAS_TCG.find((x) => !x.alias && x.dex === f.dex) : f
    if (!visible) continue
    if (opciones.some((o) => o.nombre === visible.nombre)) continue
    opciones.push({
      tipo: 'pokemon',
      valor: `d:${visible.nombre.toLowerCase()}`,
      nombre: visible.nombre,
      sprite: urlDeSprite(visible.dex),
      empieza: enEspanol.startsWith(q),
    })
  }

  const resto = q.startsWith('mega') ? q.slice(4) : ''
  if (resto.length >= 2) {
    const yaCuradas = new Set(
      FORMAS_TCG.filter((f) => f.base && String(f.nombre).startsWith('Mega ')).map((f) => f.base)
    )
    for (let i = 0; i < POKEMON_POR_DEX.length; i++) {
      if (yaCuradas.has(i + 1)) continue
      if (!POKEMON_APLASTADOS[i].includes(resto)) continue
      const nombre = `Mega ${POKEMON_POR_DEX[i]}`
      // Llamarla es lo que la REGISTRA: sin esto el sprite saldría null.
      const dex = dexDeCarta(nombre)
      if (!dex) continue
      opciones.push({
        tipo: 'pokemon',
        valor: `d:${nombre.toLowerCase()}`,
        nombre,
        sprite: urlDeSprite(dex),
        empieza: POKEMON_APLASTADOS[i].startsWith(resto),
      })
    }
  }

  for (const o of OBJETOS_TCG) {
    const plano = String(o.nombre)
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
    if (!plano.includes(q)) continue
    const visible = o.alias ? OBJETOS_TCG.find((x) => !x.alias && x.sprite === o.sprite) : o
    if (!visible || opciones.some((x) => x.nombre === visible.nombre)) continue
    opciones.push({
      tipo: 'carta',
      valor: `d:${visible.nombre.toLowerCase()}`,
      nombre: visible.nombre,
      sprite: visible.sprite,
      empieza: plano.startsWith(q),
    })
  }

  const arquetipos = opcionesDeArquetipos(q, catalogo)
  const suyos = new Set(arquetipos.map((a) => a.nombre.toLowerCase()))
  const todas = [...arquetipos, ...opciones.filter((o) => !suyos.has(o.nombre.toLowerCase()))]

  todas.sort(
    (a, b) =>
      Number(b.empieza) - Number(a.empieza) ||
      Number(b.tipo === 'arquetipo') - Number(a.tipo === 'arquetipo') ||
      a.nombre.localeCompare(b.nombre)
  )
  return todas.slice(0, limite)
}

export async function buscarCartas(texto, limite = 10) {
  const q = String(texto || '').trim()
  if (q.length < 3) return [] // con menos de tres letras devuelve media base
  let cartas = []
  try {
    ;({ cartas } = await searchCards(q, { limite: 40 }))
  } catch {
    return []
  }

  const vistos = new Set()
  const salida = []
  for (const c of cartas) {
    if (dexDeCarta(c.name)) continue
    const clave = String(c.name).toLowerCase()
    // La misma carta está impresa en varios sets: una vez basta.
    if (vistos.has(clave)) continue
    vistos.add(clave)
    const deObjeto = spriteDeObjeto(c.name)
    salida.push({
      tipo: 'carta',
      valor: `d:${clave}`,
      nombre: c.name,
      sprite: deObjeto || cardImageUrl(c.image_path, 'low'),
      esCarta: !deObjeto,
    })
    if (salida.length >= limite) break
  }
  return salida
}

export function montarSelectorMazo(contenedor, { catalogo = [], marcador = 'Elige un Pokémon…', alElegir } = {}) {
  let elegido = null
  let abierto = false
  let resaltado = 0
  let opciones = []

  contenedor.classList.add('selector-mazo')
  contenedor.innerHTML = `
    <div class="selector-mazo-campo">
      <span class="selector-mazo-marco selector-mazo-sprite hidden"><img loading="lazy" alt="" /></span>
      <span class="selector-mazo-marco selector-mazo-sprite2 hidden"><img loading="lazy" alt="" /></span>
      <input type="text" class="selector-mazo-texto" placeholder="${escapeHtml(marcador)}" autocomplete="off"
             role="combobox" aria-expanded="false" aria-autocomplete="list" />
      <button type="button" class="selector-mazo-limpiar hidden" aria-label="Quitar">×</button>
    </div>
    <ul class="selector-mazo-lista hidden" role="listbox"></ul>`

  const campo = contenedor.querySelector('.selector-mazo-texto')
  const lista = contenedor.querySelector('.selector-mazo-lista')
  const sprite = contenedor.querySelector('.selector-mazo-sprite')
  const spriteImg = sprite.querySelector('img')
  // El segundo Pokémon de un arquetipo del catálogo (1461).
  const sprite2 = contenedor.querySelector('.selector-mazo-sprite2')
  const sprite2Img = sprite2.querySelector('img')
  const limpiar = contenedor.querySelector('.selector-mazo-limpiar')

  spriteImg.addEventListener('error', () => {
    const respaldo = respaldoDeSprite(spriteImg.src)
    if (respaldo && spriteImg.src !== respaldo) spriteImg.src = respaldo
    else sprite.classList.add('hidden')
  })
  sprite2Img.addEventListener('error', () => {
    const respaldo = respaldoDeSprite(sprite2Img.src)
    if (respaldo && sprite2Img.src !== respaldo) sprite2Img.src = respaldo
    else sprite2.classList.add('hidden')
  })
  // Los sprites del campo para una opción (o ninguno).
  function pintarCampo(o) {
    sprite.classList.toggle('hidden', !o?.sprite)
    sprite.classList.toggle('es-carta', Boolean(o?.esCarta))
    if (o?.sprite) spriteImg.src = o.sprite
    const segundo = o?.sprites?.[1] || null
    sprite2.classList.toggle('hidden', !segundo)
    if (segundo) sprite2Img.src = segundo
  }

  function cerrar() {
    abierto = false
    lista.classList.add('hidden')
    campo.setAttribute('aria-expanded', 'false')
  }

  function pintarLista() {
    lista.innerHTML = opciones
      .map(
        (o, i) => `
      <li class="selector-mazo-opcion ${i === resaltado ? 'resaltada' : ''}" role="option"
          aria-selected="${i === resaltado}" data-i="${i}">
        ${
          o.sprites?.length > 1
            ? `<span class="selector-mazo-pareja">${o.sprites.map((u) => `<img src="${escapeHtml(u)}" alt="" loading="lazy"${atributosDeRespaldo(u)} />`).join('')}</span>`
            : o.sprite
            ? o.esCarta
              ? `<span class="selector-mazo-marco es-carta"><img src="${escapeHtml(o.sprite)}" alt="" loading="lazy" /></span>`
              : `<img src="${escapeHtml(o.sprite)}" alt="" loading="lazy"${atributosDeRespaldo(o.sprite)} />`
            : '<span class="selector-mazo-hueco"></span>'
        }
        <span>${escapeHtml(o.nombre)}</span>${o.tipo === 'arquetipo' ? '<small class="selector-mazo-etiqueta">Mazo</small>' : ''}
      </li>`
      )
      .join('')
    lista.classList.toggle('hidden', !opciones.length)
    abierto = opciones.length > 0
    campo.setAttribute('aria-expanded', String(abierto))
  }

  function elegir(o) {
    elegido = o
    campo.value = o ? o.nombre : ''
    pintarCampo(o)
    limpiar.classList.toggle('hidden', !o)
    cerrar()
    alElegir?.(o)
  }

  let busqueda = 0

  campo.addEventListener('input', () => {
    if (elegido) {
      elegido = null
      pintarCampo(null)
      limpiar.classList.add('hidden')
      alElegir?.(null)
    }
    const mia = ++busqueda
    const texto = campo.value
    opciones = buscarOpciones(texto, catalogo)
    resaltado = 0
    pintarLista()

    buscarCartas(texto).then((cartas) => {
      if (mia !== busqueda || !cartas.length) return
      const yaEstan = new Set(opciones.map((o) => o.nombre.toLowerCase()))
      const nuevas = cartas.filter((c) => !yaEstan.has(c.nombre.toLowerCase()))
      if (!nuevas.length) return
      opciones = [...opciones, ...nuevas]
      pintarLista()
    })
  })

  campo.addEventListener('keydown', (e) => {
    if (!abierto) return
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      resaltado = (resaltado + (e.key === 'ArrowDown' ? 1 : -1) + opciones.length) % opciones.length
      pintarLista()
      lista.children[resaltado]?.scrollIntoView({ block: 'nearest' })
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (opciones[resaltado]) elegir(opciones[resaltado])
    } else if (e.key === 'Escape') {
      cerrar()
    }
  })

  lista.addEventListener('mousedown', (e) => {
    const li = e.target.closest('[data-i]')
    if (!li) return
    e.preventDefault()
    elegir(opciones[Number(li.dataset.i)])
  })

  campo.addEventListener('blur', () => setTimeout(cerrar, 120))
  limpiar.addEventListener('click', () => {
    elegir(null)
    campo.focus()
  })

  return {
    valor: () => elegido,
    limpiar: () => elegir(null),
    poner: (opcion) => {
      elegido = opcion || null
      campo.value = elegido ? elegido.nombre : ''
      pintarCampo(elegido)
      limpiar.classList.toggle('hidden', !elegido)
      cerrar()
    },
  }
}
