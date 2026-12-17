// Vista previa de los enlaces al compartirlos (Open Graph).
//
// EL PROBLEMA: WhatsApp, Twitter, Discord y Telegram NO ejecutan
// JavaScript. Cuando alguien pega https://pokedoc.es/guia.html?slug=x, su
// robot descarga el HTML tal cual sale del servidor y lee las etiquetas
// del <head>. Como el título y la descripción de una guía los pone
// js/guia.js DESPUÉS, en el navegador, el robot solo veía "Guía —
// PokeDoc" y la descripción genérica: todas las guías del sitio se veían
// exactamente igual al compartirlas.
//
// LA SOLUCIÓN: esta Edge Function se ejecuta en el servidor, antes de
// entregar la página. Pide a Supabase los datos de la guía (o del perfil,
// o de la categoría) y reescribe el bloque de etiquetas sociales del
// <head>. El robot y la persona reciben el mismo documento; la persona
// además ejecuta el JS de siempre, que no cambia.
//
// POR QUÉ AQUÍ Y NO EN UN PASO DE COMPILACIÓN: el sitio es HTML/CSS/JS a
// pelo, sin build. Generar una página por guía obligaría a montar uno y a
// redesplegar cada vez que alguien publica algo. Esto se resuelve en la
// petición y no añade ninguna pieza al proyecto.
//
// REGLA DE ORO: esto NO puede tumbar el sitio. Si Supabase tarda, falla o
// devuelve algo raro, se sirve la página tal cual venía. Peor vista
// previa, nunca página en blanco.

// El molde de la ficha de una carta se IMPORTA, no se copia (tanda 324).
//
// Se puede porque `js/carta-nucleo.js` no toca el DOM y lo único que
// importa es `js/html.js`, que es escapado puro. Es justo lo contrario
// del caso de `IDIOMA_POR_MERCADO`, que sí es una copia vigilada porque
// su original vive en un fichero que importa `./supabase.js`.
//
// Y así el cuerpo de una carta NO tiene dos mitades que puedan
// separarse, que es el problema conocido del texto de un artículo.
import {
  candidatosDeRuta,
  mereceIndexarse,
  nucleoDeCarta,
  rutaDeCarta,
  subtituloDeCarta,
  urlDeImagen,
  urlDeLogo,
  clavesDeJuego,
  unirJuego,
  hayDatosDeJuego,
  cabeceraDeColeccion,
  coleccionMereceIndexarse,
  filtroDeColeccion,
  idDeRutaDeColeccion,
  rejillaDeCartas,
  rutaDeColeccion,
} from '../../js/carta-nucleo.js'
import { mercadoDeRuta, elegirCartaDeRuta } from '../../js/carta-ruta.js'
import { esDelTCG, padreDeColeccion, prefijoDeColeccion, nombreDeCarta, logosDePago } from '../../js/catalogo-series.js'
import { nivelDeXp } from '../../js/niveles.js'
import { TIPOS as TIPOS_DE_EVENTO, fechaLarga, entradasDe, desdePrecio, siglasDe } from '../../js/eventos-puro.js'
import { numeroDelDia } from '../../js/reto-compartir.js'
import { rutaDeArticulo } from '../../js/articulos.js'
import { portadaDeArticuloHtml, franjaReservadaHtml, importanteHtml } from '../../js/articulo-cabecera.js'
import { RETOS } from '../../js/retos-xp.js'

const SUPABASE_URL = 'https://zqamujmfavwrsqlgbead.supabase.co'
// La clave publicable, la misma que ya viaja en js/supabase.js y que
// cualquiera puede leer desde el navegador. Aquí solo se leen filas
// públicas, así que no hace falta (ni debe usarse) la clave secreta.
const SUPABASE_KEY = 'sb_publishable_ohfCPNNVCoqcVBainTbDlg_04mJliQZ'

const SITIO = 'https://pokedoc.es'
const IMAGEN_POR_DEFECTO = `${SITIO}/assets/images/og-default.png`
const CUENTA_X = '@pokedoc_es'

// Si Supabase no contesta en este tiempo, se sirve la página sin
// personalizar. Un robot de WhatsApp que espera se rinde y no enseña
// nada; una persona que espera se va.
const TIEMPO_MAXIMO_MS = 2500

// ── Utilidades puras (se exportan para poder probarlas sin servidor) ──

export function escaparAtributo(valor) {
  return String(valor ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

// Las redes cortan las descripciones largas por donde les parece. Mejor
// cortar aquí, y por un espacio, para no dejar una palabra partida.
export function recortar(texto, maximo = 180) {
  const limpio = String(texto ?? '').replace(/\s+/g, ' ').trim()
  if (limpio.length <= maximo) return limpio
  const trozo = limpio.slice(0, maximo)
  const espacio = trozo.lastIndexOf(' ')
  return `${(espacio > maximo * 0.6 ? trozo.slice(0, espacio) : trozo).trimEnd()}…`
}

// Una imagen subida a Supabase Storage ya viene con URL absoluta; una
// ruta del propio sitio (/assets/...) hay que completarla, porque las
// redes no resuelven rutas relativas.
export function urlAbsoluta(url) {
  const v = String(url ?? '').trim()
  if (!v) return ''
  if (/^https?:\/\//i.test(v)) return v
  return `${SITIO}${v.startsWith('/') ? '' : '/'}${v}`
}

// La primera foto del cuerpo de un artículo (880): un bloque `image` o
// la primera `<img>` de un bloque de texto rico. Para la tarjeta de X de
// una noticia sin portada: la foto de la carta revelada es mejor tarjeta
// que el logo de PokeDoc, que no dice de qué va la noticia.
export function primeraImagenDe(bloques) {
  if (!Array.isArray(bloques)) return ''
  for (const b of bloques) {
    if (b?.type === 'image' && b.url && /^(https?:\/\/|\/)/i.test(b.url)) return urlAbsoluta(b.url)
    if (b?.type === 'richtext' && b.html) {
      const m = String(b.html).match(/<img\b[^>]*\ssrc=["']([^"']+)["']/i)
      if (m && /^(https?:\/\/|\/)/i.test(m[1])) return urlAbsoluta(m[1].replace(/&amp;/g, '&'))
    }
  }
  return ''
}

// La imagen de la tarjeta de una guía o noticia: la portada; sin ella, la
// primera foto del cuerpo; sin ninguna, la del sitio.
// Desde la 1157 una noticia lleva su tarjeta del enlace (`og_image`, la
// apaisada del marco de redes, 1200×630), que va delante de todo.
export function imagenDeArticulo(guia) {
  return urlAbsoluta(guia?.og_image) || urlAbsoluta(guia?.cover_image) || primeraImagenDe(guia?.reference_blocks) || IMAGEN_POR_DEFECTO
}

// ── Datos estructurados (schema.org) ──
//
// Lo mismo que el Open Graph pero para BUSCADORES en vez de para redes
// sociales: le dice a Google que esto es un artículo, de qué fecha, de quién
// y dónde está dentro del sitio. Es lo que hace que una guía pueda salir con
// su título, su fecha y sus migas de pan en los resultados, en vez de como
// una URL suelta.
//
// Va aquí, en el servidor, y no en el JavaScript de la página: el robot que
// indexa lee el HTML que sale del servidor.
//
// El `<` se escapa a \u003c en TODO el JSON. Es la única forma de que un
// título que contenga "</script>" no cierre la etiqueta y se convierta en
// HTML dentro de la página.
export function bloqueDatos(datos) {
  if (!datos) return ''
  const json = JSON.stringify(datos).replace(/</g, '\\u003c')
  return `  <script type="application/ld+json">${json}<\/script>`
}

// Las migas de pan: Inicio › Categoría › esto. Google las enseña debajo del
// título del resultado en vez de la dirección en crudo.
export function migas(pasos) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: pasos.map((paso, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: paso.nombre,
      item: paso.url,
    })),
  }
}

export function bloqueMeta(meta) {
  const e = escaparAtributo
  const cuadrada = meta.imagenCuadrada === true
  const lineas = [
    '<!-- meta-social:inicio -->',
    `<link rel="canonical" href="${e(meta.url)}" />`,
    `<meta property="og:url" content="${e(meta.url)}" />`,
    '<meta property="og:site_name" content="PokeDoc" />',
    `<meta property="og:type" content="${e(meta.tipo || 'website')}" />`,
    '<meta property="og:locale" content="es_ES" />',
    `<meta property="og:title" content="${e(meta.titulo)}" />`,
    `<meta property="og:description" content="${e(meta.descripcion)}" />`,
    `<meta property="og:image" content="${e(meta.imagen)}" />`,
  ]
  // Las medidas solo se declaran cuando se conocen de verdad (la imagen
  // por defecto). Mentir aquí hace que la red reserve un hueco que luego
  // no encaja.
  if (!cuadrada && (meta.imagen === IMAGEN_POR_DEFECTO || meta.imagenAncha === true)) {
    lineas.push('<meta property="og:image:width" content="1200" />', '<meta property="og:image:height" content="630" />')
  }
  lineas.push(
    `<meta name="twitter:card" content="${cuadrada ? 'summary' : 'summary_large_image'}" />`,
    // La cuenta de PokeDoc en X (902): con ella X atribuye la tarjeta a
    // la cuenta. Está también en el HTML de cada página, por si el edge
    // no corre; aquí porque este bloque sustituye al de la página.
    `<meta name="twitter:site" content="${CUENTA_X}" />`,
    `<meta name="twitter:title" content="${e(meta.titulo)}" />`,
    `<meta name="twitter:description" content="${e(meta.descripcion)}" />`,
    `<meta name="twitter:image" content="${e(meta.imagen)}" />`
  )
  const salida = lineas.map((l) => `  ${l}`).join('\n')
  const datos = bloqueDatos(meta.datos)
  return `${salida}${datos ? `\n${datos}` : ''}\n  <!-- meta-social:fin -->`
}

// Sustituye el bloque que ya trae la página. También cambia <title> y la
// meta description "de verdad", que son las que usan Google y la pestaña
// del navegador (js/guia.js sigue poniendo el título después, pero para
// entonces el robot ya se ha ido).
export function inyectarMeta(html, meta) {
  let salida = html.replace(
    /<title>[\s\S]*?<\/title>/i,
    `<title>${escaparAtributo(meta.titulo)}</title>`
  )
  salida = salida.replace(
    /<meta name="description" content="[\s\S]*?"\s*\/?>/i,
    `<meta name="description" content="${escaparAtributo(meta.descripcion)}" />`
  )

  const bloque = bloqueMeta(meta)
  const marcadores = /[ \t]*<!-- meta-social:inicio -->[\s\S]*?<!-- meta-social:fin -->/
  if (marcadores.test(salida)) salida = salida.replace(marcadores, bloque)
  // Si algún día una página se queda sin marcadores, se añade igualmente
  // en vez de servirla sin nada.
  else salida = salida.replace(/<\/head>/i, `${bloque}\n</head>`)

  // `noindex` para lo que todavía no merece estar en Google (tanda
  // 324). Miles de páginas casi vacías hunden el dominio ENTERO, no
  // solo esas páginas, así que una ficha sin engordar se sirve igual
  // para quien llega, pero no se ofrece.
  //
  // `follow` a propósito: que no se indexe no quiere decir que sus
  // enlaces no valgan. La colección a la que apunta sí se indexa.
  if (meta.robots) {
    salida = salida.replace(
      /<\/head>/i,
      `  <meta name="robots" content="${escaparAtributo(meta.robots)}" />\n</head>`
    )
  }

  salida = inyectarNucleo(inyectarCuerpo(salida, meta.cuerpo), meta.nucleo)
  return inyectarColeccion(salida, meta.coleccionCabecera, meta.coleccionCartas)
}

// El texto del artículo, dentro del <article> que hoy llega vacío.
//
// Se sustituye SOLO entre marcadores: no se toca ninguna otra parte del
// documento, y una página sin marcadores sale exactamente como venía.
// Nada de esto puede tumbar el sitio — es la regla de este fichero.
export function inyectarCuerpo(html, cuerpo) {
  if (!cuerpo) return html
  const marcadores = /<!-- articulo:inicio -->[\s\S]*?<!-- articulo:fin -->/
  if (!marcadores.test(html)) return html
  return html.replace(marcadores, `<!-- articulo:inicio -->${cuerpo}<!-- articulo:fin -->`)
}

// El núcleo de la ficha de una carta (tanda 324).
//
// Igual que `inyectarCuerpo` pero con sus propios marcadores, y con una
// diferencia importante: además marca la caja con `data-servidor="1"`.
// Eso es lo que mira js/carta.js para NO repintar lo que ya está.
//
// Sin esa marca habría dos mitades pintando lo mismo con un relevo en
// medio —que es lo que hace saltar la página en los artículos—. Con
// ella, el molde es uno y el cliente solo añade lo que falta.
// La colección tiene DOS huecos (la cabecera y la rejilla) porque son
// dos cajas distintas de la página. La marca de «ya está pintado» va en
// la cabecera, que es la que mira js/coleccion.js; la rejilla no la
// necesita porque el cliente CUENTA las que hay y sigue por ahí — que
// además es lo que le dice por dónde pedir las siguientes.
export function inyectarColeccion(html, cabecera, cartas) {
  let salida = html
  if (cabecera) {
    const m = /<!-- coleccion:inicio -->[\s\S]*?<!-- coleccion:fin -->/
    if (m.test(salida)) {
      salida = salida
        .replace(m, `<!-- coleccion:inicio -->${cabecera}<!-- coleccion:fin -->`)
        .replace('<div id="coleccionCabecera"', '<div id="coleccionCabecera" data-servidor="1"')
    }
  }
  if (cartas) {
    const m = /<!-- coleccion-cartas:inicio -->[\s\S]*?<!-- coleccion-cartas:fin -->/
    if (m.test(salida)) {
      salida = salida.replace(m, `<!-- coleccion-cartas:inicio -->${cartas}<!-- coleccion-cartas:fin -->`)
    }
  }
  return salida
}

export function inyectarNucleo(html, nucleo) {
  if (!nucleo) return html
  const marcadores = /<!-- carta:inicio -->[\s\S]*?<!-- carta:fin -->/
  if (!marcadores.test(html)) return html
  return html
    .replace(marcadores, `<!-- carta:inicio -->${nucleo}<!-- carta:fin -->`)
    .replace('<article id="cartaNucleo"', '<article id="cartaNucleo" data-servidor="1"')
}

// ════════════════════════════════════════════════════════════════════
// El CUERPO del artículo, servido desde el servidor (tanda 270)
// ════════════════════════════════════════════════════════════════════
//
// EL PROBLEMA. `guia.html` llega vacío: el texto lo pinta js/guia.js en
// el navegador, después de preguntarle a Supabase. Google ejecuta
// JavaScript, sí, pero lo mete en una SEGUNDA COLA que puede tardar de
// horas a días. Para una guía eterna da igual. Para una noticia, donde
// toda la ventaja es llegar el primero en español, es la diferencia
// entre existir y no existir.
//
// Y no solo Google: cualquier robot que no ejecuta JS —muchos
// buscadores pequeños, agregadores, lectores de accesibilidad, la vista
// «sin conexión» de algunos navegadores— veía una página en blanco.
//
// LA SOLUCIÓN. Esta función ya se descarga el artículo para hacer las
// etiquetas sociales. Pintar además el texto dentro del <article> es el
// MISMO viaje: no cuesta ni una consulta más.
//
// Lo que se inyecta lo pisa js/guia.js en cuanto carga, con la versión
// completa (índice, botones, valoraciones).
//
// OJO con lo que decía aquí antes: «a una persona esto no le cambia
// nada». Sí le cambia — es LO PRIMERO QUE VE, y durante todo el viaje a
// Supabase. Por eso el cuerpo sale con los mismos envoltorios que usa
// guia.js (ver cuerpoDeArticulo): si no, el primer pintado es un texto
// sin formato que después pega un salto.

// Qué se deja pasar. Es la misma lista que usa el saneador del editor al
// GUARDAR (js/richtext-format.js), o sea que esto no recorta nada de lo
// que se puede escribir: es una segunda vuelta sobre algo ya limpio.
const ETIQUETAS_BUENAS = new Set([
  'p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'strike', 'del',
  'h2', 'h3', 'ul', 'ol', 'li', 'a', 'img', 'blockquote',
  'span', 'div', 'figure', 'figcaption', 'details', 'summary',
  'table', 'thead', 'tbody', 'tr', 'th', 'td', 'hr', 'code', 'pre',
])

// Lo que se tira ENTERO, con su contenido dentro. `script` y `style` son
// los obvios; los demás son las formas de meter algo que se ejecuta o que
// carga de fuera.
const ETIQUETAS_MALAS = /<(script|style|iframe|object|embed|svg|math|form|template|noscript|link|meta|base)\b[\s\S]*?(?:<\/\1\s*>|$)/gi

// El repaso del servidor.
//
// Lo que llega ya pasó por DOMPurify al guardarse, con una lista blanca
// que NO incluye script ni los manejadores de eventos: por construcción
// está limpio. Esto es la segunda cerradura, y hace falta porque aquí no
// hay DOMPurify —esto corre en el borde, sin navegador— y porque un
// <img onerror> inyectado se ejecutaría al PARSEAR la página, antes de
// que el JavaScript de la guía tuviera tiempo de sustituirlo.
//
// Es a propósito una lista blanca y no una lista de cosas prohibidas: lo
// que no se reconoce, fuera.
export function limpiarParaElServidor(html) {
  let limpio = String(html ?? '')
    // Los comentarios pueden esconder etiquetas a medio cerrar.
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(ETIQUETAS_MALAS, '')

  limpio = limpio.replace(/<\/?([a-zA-Z][a-zA-Z0-9-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g, (entera, etiqueta, atributos) => {
    const nombre = etiqueta.toLowerCase()
    if (!ETIQUETAS_BUENAS.has(nombre)) return ''
    if (entera.startsWith('</')) return `</${nombre}>`

    // Los atributos, uno a uno y con lista blanca. Aquí es donde se caen
    // los `onerror`, `onload` y compañía: no están en la lista.
    const buenos = []
    const re = /([a-zA-Z][a-zA-Z0-9:-]*)\s*=\s*("([^"]*)"|'([^']*)'|([^\s"'>]+))/g
    let m
    while ((m = re.exec(atributos)) !== null) {
      const clave = m[1].toLowerCase()
      const valor = m[3] ?? m[4] ?? m[5] ?? ''
      if (!['href', 'src', 'alt', 'title', 'class', 'colspan', 'rowspan', 'data-cols', 'open', 'loading', 'decoding'].includes(clave)) continue
      // Una dirección solo puede apuntar a la web o a este sitio. Se cae
      // `javascript:`, y también `data:`, que sirve para colar un
      // documento entero dentro de un enlace.
      if ((clave === 'href' || clave === 'src') && !/^(https?:\/\/|\/|#|mailto:)/i.test(valor.trim())) continue
      buenos.push(`${clave}="${escaparAtributo(valor)}"`)
    }
    return `<${nombre}${buenos.length ? ' ' + buenos.join(' ') : ''}>`
  })

  return limpio
}

// De los bloques guardados al HTML del artículo.
//
// `richtext` es el formato de ahora: un solo bloque con el artículo
// entero. Los demás son de guías escritas con el editor de bloques viejo
// y se siguen pintando — es la misma traducción que hace
// js/block-editor.js en el navegador, para que el robot y la persona
// lean lo mismo.
export function cuerpoDeBloques(bloques) {
  if (!Array.isArray(bloques)) return ''
  const texto = (t) => escaparAtributo(t ?? '').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
  return bloques
    .map((b) => {
      switch (b?.type) {
        case 'richtext':
          return limpiarParaElServidor(b.html || '')
        case 'heading':
          return `<h2>${texto(b.text)}</h2>`
        case 'paragraph':
          return `<p>${texto(b.text)}</p>`
        case 'image':
          return b.url && /^(https?:\/\/|\/)/i.test(b.url)
            ? `<img src="${escaparAtributo(b.url)}" alt="${escaparAtributo(b.caption || '')}">`
            : ''
        case 'list':
          return `<ul>${(b.items || []).map((i) => `<li>${texto(i)}</li>`).join('')}</ul>`
        case 'highlight':
          return `<div class="block-highlight">${texto(b.text)}</div>`
        default:
          return ''
      }
    })
    .join('')
}

// Un tope de tamaño. Un artículo enorme haría crecer la respuesta de cada
// visita, y para que un buscador entienda de qué va una página no hace
// falta el texto entero: con los primeros 60 KB va sobrado, y el
// JavaScript pinta el resto en cuanto carga.
const CUERPO_MAXIMO = 60000

export function cuerpoDeArticulo({ titulo, entradilla, bloques, guia = null, esNoticia = false }) {
  const dentro = cuerpoDeBloques(bloques)
  if (!dentro) return ''
  // Se corta por el final de una etiqueta, no por donde caiga: partir un
  // `<p class="` por la mitad deja al navegador adivinando.
  let recortado = dentro
  if (dentro.length > CUERPO_MAXIMO) {
    const trozo = dentro.slice(0, CUERPO_MAXIMO)
    const cierre = trozo.lastIndexOf('>')
    recortado = cierre > 0 ? trozo.slice(0, cierre + 1) : trozo
  }
  // ── Con los MISMOS envoltorios que usa js/guia.js (tanda 309) ──
  //
  // Antes esto salía suelto dentro de `<article>`: un `<h1>`, la
  // entradilla y los bloques a pelo. Y toda la tipografía del artículo
  // —interlineado, márgenes, viñetas de las listas, ancho de línea—
  // cuelga de `.article-body`. O sea que el primer pintado salía SIN
  // FORMATO: el texto amontonado y las listas sin viñetas. Luego llegaba
  // el JavaScript, sustituía `#articleMain` entero y todo daba un salto.
  //
  // El comentario de aquí arriba decía que «a una persona esto no le
  // cambia nada». Sí le cambiaba, y era lo primero que veía. Lo cazó
  // PINGU: «primero carga el texto sin formato y de repente ¡pum!».
  //
  // Con los envoltorios puestos, el primer pintado YA es el bueno y el
  // relevo del cliente no se nota. Si estas clases cambian en guia.js,
  // tienen que cambiar aquí: las dos mitades pintan lo mismo.
  //
  // Desde la 1283 lo de arriba es LA PORTADA (js/articulo-cabecera.js, la
  // misma función que usa guia.js) y el hueco de la franja de la firma, que
  // pinta el navegador: así el texto no baja cuando llega el JavaScript.
  const fila = { ...(guia || {}), title: titulo, description: entradilla, kind: esNoticia ? 'news' : 'guide' }
  return (
    '<div class="gh-arriba">' +
    portadaDeArticuloHtml(fila, { tema: guia?.categories || null }) +
    franjaReservadaHtml() +
    importanteHtml(fila) +
    '</div>' +
    `<div class="article-body">${recortado}</div>`
  )
}

// ── Consulta a Supabase ──

// Una consulta que pide una columna que quizá TODAVÍA NO EXISTE.
//
// Las migraciones las ejecuta una persona a mano, después de desplegar.
// Pedir aquí una columna que no está devuelve 400, `pedir` devuelve null
// y la página se queda SIN etiquetas sociales — el sitio entero, no solo
// la noticia. Así que se pide con la columna y, si falla, sin ella.
//
// Cuesta una consulta de más solo en ese hueco, y solo cuando la primera
// falla. Cuando la migración lleve tiempo puesta, esto se quita.
async function pedirConVueltaAtras(rutaNueva, rutaVieja) {
  const conColumna = await pedir(rutaNueva)
  if (conColumna) return conColumna
  return pedir(rutaVieja)
}

// Lo mismo pero devolviendo la LISTA entera. `pedir` se queda con la
// primera fila, que es lo que quieren casi todas las de este fichero;
// la rejilla de una colección quiere todas.
async function pedirVarias(ruta) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${ruta}`, {
    headers: { apikey: SUPABASE_KEY, authorization: `Bearer ${SUPABASE_KEY}`, accept: 'application/json' },
    signal: AbortSignal.timeout(TIEMPO_MAXIMO_MS),
  })
  if (!res.ok) return []
  const filas = await res.json()
  return Array.isArray(filas) ? filas : []
}

async function pedir(ruta) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${ruta}`, {
    headers: { apikey: SUPABASE_KEY, authorization: `Bearer ${SUPABASE_KEY}`, accept: 'application/json' },
    signal: AbortSignal.timeout(TIEMPO_MAXIMO_MS),
  })
  if (!res.ok) return null
  const filas = await res.json()
  return Array.isArray(filas) && filas.length ? filas[0] : null
}

// Contar sin traerse las filas: PostgREST devuelve el total en la
// cabecera content-range cuando se le pide `count=exact`, y con HEAD no
// viaja ni un byte de cuerpo. Se usa para las plazas ocupadas de un
// torneo, que es un número y no una lista.
async function contar(ruta) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${ruta}`, {
    method: 'HEAD',
    headers: {
      apikey: SUPABASE_KEY,
      authorization: `Bearer ${SUPABASE_KEY}`,
      prefer: 'count=exact',
    },
    signal: AbortSignal.timeout(TIEMPO_MAXIMO_MS),
  })
  if (!res.ok) return null
  // La cabecera viene como «0-23/24»; lo que interesa es lo de después
  // de la barra. Un «*» significa que no lo sabe.
  const total = (res.headers.get('content-range') || '').split('/')[1]
  return /^\d+$/.test(total) ? Number(total) : null
}

// UNA dirección por página (tanda 906). Search Console tenía la guía de
// pull rates tres veces —/guia/x, /guia/x?slug=x y /guia.html?slug=x—,
// otra con el `fbclid` de Facebook pegado, y /sobre y /sobre.html: la
// canónica copiaba la query entera, así que cada variante se declaraba
// canónica de sí misma y Google repartía la fuerza entre las copias. Ahora
// se queda solo con los parámetros que ELIGEN el contenido de la página y
// sin el `.html`, que Netlify sirve igual.
// `catalogo` desde la 986: una carta japonesa es OTRA página que la
// occidental con el mismo id.
const PARAMETROS_CANONICOS = ['tema', 'slug', 'reto', 'catalogo']
export function urlCanonica(url) {
  // Se reconstruye a partir del dominio bueno: si alguien llega por el
  // subdominio de Netlify, la canónica tiene que seguir apuntando a
  // pokedoc.es.
  const ruta = url.pathname.replace(/\/index\.html$/, '/').replace(/\.html$/, '')
  const quedan = new URLSearchParams()
  for (const k of PARAMETROS_CANONICOS) if (url.searchParams.has(k)) quedan.set(k, url.searchParams.get(k))
  const q = quedan.toString()
  return `${SITIO}${ruta || '/'}${q ? `?${q}` : ''}`
}

async function metaDeGuia(url, esCurso, esNoticia = false) {
  // Una noticia llega por /noticias/<slug>, no por ?slug=. Lo reescribe
  // Netlify a guia.html DESPUÉS de esto, así que aquí la dirección todavía
  // es la que ha pedido el robot.
  // Desde la tanda 353 las guías también llegan por ruta limpia
  // (/guia/<slug>), así que se miran las dos y se cae a la query, que es
  // por donde entran los enlaces viejos antes de que el 301 los mueva.
  const enRuta = url.pathname.match(/^\/(?:noticias|guia)\/([^/?#]+)/)
  const slug = enRuta ? decodeURIComponent(enRuta[1]) : url.searchParams.get('slug')
  if (!slug) return null
  // Las columnas que se piden están todas comprobadas: si se cuela una que
  // no existe, PostgREST devuelve 400, `pedir` devuelve null y la página se
  // quedaría SIN etiquetas sociales. Antes de añadir una aquí, hay que
  // verla en la base.
  const base = `guides?slug=eq.${encodeURIComponent(slug)}&published_at=not.is.null&select=`
  // `categories(*)` y no los dos campos (1283): la portada usa su Pokémon
  // (`pokemon`, de la 1226), que con la columna sin crear no se puede nombrar.
  const columnas = 'title,slug,description,cover_image,search_content,published_at,author_id,level,guide_rarity,reference_blocks,categories(*)'
  // `og_image` (1157, la tarjeta del enlace con el marco) se pide primero;
  // sin la migración, la consulta de siempre.
  const guia = (await pedir(`${base}${columnas},updated_at,og_image&limit=1`)) || (await pedirConVueltaAtras(
    `${base}${columnas},updated_at&limit=1`,
    `${base}${columnas}&limit=1`
  ))
  if (!guia?.title) return null

  const descripcion =
    recortar(guia.description) ||
    recortar(guia.search_content) ||
    (esNoticia ? 'Noticia de Pokémon TCG en español.' : 'Guía de la comunidad de PokeDoc sobre Pokémon TCG.')

  const imagen = imagenDeArticulo(guia)
  // A una noticia se puede llegar por dos direcciones (la limpia y la de
  // guía, desde un enlace viejo o desde la búsqueda). La canónica es
  // SIEMPRE la limpia: si no, Google ve dos páginas con el mismo texto y
  // reparte entre las dos lo que debería ir a una.
  const canonica = esNoticia || !esCurso ? `${SITIO}${rutaDeArticulo(esNoticia ? 'news' : 'guide', slug)}` : urlCanonica(url)
  const categoria = guia.categories

  const camino = [{ nombre: 'Inicio', url: `${SITIO}/` }]
  if (esNoticia) {
    camino.push({ nombre: 'Noticias', url: `${SITIO}/noticias` })
  } else if (categoria?.name && categoria?.slug) {
    camino.push({ nombre: categoria.name, url: `${SITIO}/aprender?tema=${encodeURIComponent(categoria.slug)}` })
  }
  camino.push({ nombre: guia.title, url: canonica })

  return {
    url: canonica,
    tipo: 'article',
    // El texto del artículo, para que esté en el HTML sin tener que
    // ejecutar JavaScript. En un curso no: ahí el artículo de referencia
    // puede estar bajo llave, y lo que se juega es otra cosa.
    cuerpo: esCurso ? '' : cuerpoDeArticulo({ titulo: guia.title, entradilla: guia.description, bloques: guia.reference_blocks, guia, esNoticia }),
    titulo: esCurso ? `Curso: ${guia.title} — PokeDoc` : `${guia.title} — PokeDoc`,
    descripcion: esCurso ? `Curso interactivo paso a paso. ${descripcion}` : descripcion,
    imagen,
    imagenAncha: !!guia.og_image && imagen === urlAbsoluta(guia.og_image),
    // Sin la tarjeta que dibuja el editor (1157), la del servidor (1201).
    tarjeta: {
      seccion: esNoticia ? 'inicio' : 'aprender',
      chapa: esNoticia ? 'Noticia' : esCurso ? 'Curso' : 'Guía',
      titulo: guia.title,
      entradilla: recortar(guia.description, 140),
      linea: esNoticia ? 'Noticias de Pokémon TCG en español' : categoria?.name || 'Guías de Pokémon TCG en español',
      enlace: esNoticia ? 'pokedoc.es/noticias' : 'pokedoc.es/aprender',
      pieza: guia.cover_image ? { tipo: 'portada', src: urlAbsoluta(guia.cover_image) } : null,
    },
    datos: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          // Un curso es otra cosa que un artículo, y una noticia otra: es
          // `NewsArticle` lo que hace que Google la trate como noticia
          // (fecha visible en el resultado, opción de Google News) y no
          // como una página más que se escribió un día.
          '@type': esCurso ? 'Course' : esNoticia ? 'NewsArticle' : 'Article',
          '@id': canonica,
          mainEntityOfPage: canonica,
          headline: guia.title,
          name: guia.title,
          description: descripcion,
          image: imagen,
          inLanguage: 'es-ES',
          ...(guia.published_at ? { datePublished: guia.published_at } : {}),
          // `dateModified` importa sobre todo en una noticia: una
          // revelación de cartas se corrige y se amplía durante el día, y
          // esto es lo que dice que lo de ahora no es lo de esta mañana.
          // Solo si de verdad se tocó DESPUÉS de publicarla — si no, una
          // fecha de modificación igual a la de publicación es ruido.
          ...(guia.updated_at && guia.updated_at > guia.published_at
            ? { dateModified: guia.updated_at }
            : {}),
          // Sin autor concreto, la guía es de la casa. El autor de verdad se
          // añadiría con otra consulta, y no vale la pena hacer esperar al
          // robot por un campo opcional.
          author: { '@type': 'Organization', name: 'PokeDoc', url: SITIO },
          publisher: { '@type': 'Organization', name: 'PokeDoc', url: SITIO },
          ...(esCurso
            ? {
                provider: { '@type': 'Organization', name: 'PokeDoc', url: SITIO },
                // Google pide decir cómo se imparte; si no, se ignora la ficha.
                hasCourseInstance: {
                  '@type': 'CourseInstance',
                  courseMode: 'online',
                  courseWorkload: 'PT10M',
                },
                offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR', category: 'Free' },
              }
            : {}),
        },
        migas(camino),
      ],
    },
  }
}

async function metaDeCategoria(url) {
  const slug = url.searchParams.get('tema') || url.searchParams.get('slug')
  if (!slug) return null
  const cat = await pedir(`categories?slug=eq.${encodeURIComponent(slug)}&select=name,description&limit=1`)
  if (!cat?.name) return null
  const canonica = urlCanonica(url)
  const descripcion = recortar(cat.description) || `Guías y cursos de Pokémon TCG sobre ${cat.name}, en PokeDoc.`
  return {
    url: canonica,
    titulo: `${cat.name} — PokeDoc`,
    descripcion,
    imagen: IMAGEN_POR_DEFECTO,
    tarjeta: { seccion: 'aprender', chapa: 'Aprender', titulo: cat.name, entradilla: descripcion, linea: 'Guías y cursos de Pokémon TCG', enlace: 'pokedoc.es/aprender' },
    datos: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'CollectionPage',
          '@id': canonica,
          name: `${cat.name} — PokeDoc`,
          description: descripcion,
          inLanguage: 'es-ES',
          isPartOf: { '@type': 'WebSite', name: 'PokeDoc', url: SITIO },
        },
        migas([
          { nombre: 'Inicio', url: `${SITIO}/` },
          { nombre: 'Aprender', url: `${SITIO}/aprender` },
          { nombre: cat.name, url: canonica },
        ]),
      ],
    },
  }
}

async function metaDePerfil(url) {
  // El nombre puede venir por la URL bonita (/usuario/pepe) o por el
  // parámetro (/usuario.html?u=pepe), según en qué orden aplique Netlify
  // la reescritura. Se aceptan los dos.
  // El escaparate de una tienda vive en /tiendas/<usuario> (1243).
  const enRuta = url.pathname.match(/^\/(?:usuario|tiendas)\/([^/?#]+)/)
  const nombre = enRuta ? decodeURIComponent(enRuta[1]) : url.searchParams.get('u')
  if (!nombre) return null
  const perfil = await pedir(
    `user_profiles?username=eq.${encodeURIComponent(nombre)}&select=username,display_name,bio,avatar_url,total_xp,tipo&limit=1`
  )
  if (!perfil?.username) return null

  const visible = perfil.display_name || perfil.username
  const avatar = urlAbsoluta(perfil.avatar_url)
  const tienda = perfil.tipo === 'tienda'
  const camino = `${tienda ? 'tiendas' : 'usuario'}/${encodeURIComponent(perfil.username)}`
  const canonica = `${SITIO}/${camino}`
  return {
    url: canonica,
    datos: {
      '@context': 'https://schema.org',
      '@type': 'ProfilePage',
      '@id': canonica,
      inLanguage: 'es-ES',
      mainEntity: {
        '@type': 'Person',
        name: visible,
        alternateName: perfil.username,
        url: canonica,
        ...(avatar ? { image: avatar } : {}),
        ...(perfil.bio ? { description: recortar(perfil.bio) } : {}),
      },
    },
    tipo: 'profile',
    titulo: `${visible} — PokeDoc`,
    descripcion:
      recortar(perfil.bio) || (tienda ? `${visible} en PokeDoc: su escaparate, sus cartas y dónde está.` : `Perfil de ${visible} en PokeDoc: sus guías, sus logros y su muro.`),
    imagen: avatar || IMAGEN_POR_DEFECTO,
    // Un avatar es cuadrado: pedirle a Twitter una tarjeta panorámica con
    // una foto cuadrada la deja recortada por arriba y por abajo. (Con la
    // tarjeta del enlace de la 1201, el avatar va DENTRO de la tarjeta.)
    imagenCuadrada: !!avatar,
    tarjeta: {
      seccion: 'comunidad',
      chapa: tienda ? 'Tienda' : 'Perfil',
      titulo: `*${visible}*`,
      entradilla: tienda ? `Tienda · @${perfil.username}` : `${nivelDeXp(perfil.total_xp).level} · @${perfil.username}`,
      linea: recortar(perfil.bio, 90),
      enlace: `pokedoc.es/${tienda ? 'tiendas' : 'usuario'}/${perfil.username}`,
      pieza: { tipo: 'avatar', src: avatar, inicial: visible.trim().charAt(0).toUpperCase() },
    },
  }
}

// El cuerpo de un mensaje del foro es HTML. Para una descripción hace
// falta el texto pelado, y con los espacios en su sitio: quitar las
// etiquetas a secas pega la última palabra de un párrafo con la primera
// del siguiente.
export function textoDeHtml(html) {
  return String(html ?? '')
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    // Numéricas (&#233; o &#xE9;): el editor las produce en algunos casos
    // al pegar desde Word. Las nombradas raras se dejan como están; no
    // vale la pena arrastrar una tabla de entidades hasta el borde.
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    // El & va el ÚLTIMO: si se resolviera antes, un "&amp;lt;" acabaría
    // convertido en "<" y se colaría una etiqueta que no estaba.
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    // Las etiquetas se sustituyen por un espacio (arriba), así que un
    // «<strong>jugar</strong>.» deja «jugar .». Ese espacio delante del
    // signo se quita aquí, que es lo único que hay que deshacer del
    // apaño: sale en la vista previa de cualquier mensaje con negrita
    // antes de un punto.
    .replace(/ +([,.;:!?%)\]}»…])/g, '$1')
    .replace(/([(\[{«¿¡]) +/g, '$1')
    .trim()
}

// Los nombres de unos autores (para la QAPage): username o el nombre.
async function nombresDeAutores(ids) {
  const limpios = [...new Set(ids.filter((x) => x && /^[0-9a-f-]{36}$/i.test(x)))]
  if (!limpios.length) return {}
  const filas = await pedirVarias(`user_profiles?id=in.(${limpios.join(',')})&select=id,username,display_name`)
  return Object.fromEntries((filas || []).map((p) => [p.id, p.display_name || p.username || 'Alguien de PokeDoc']))
}

// QAPage (1319): la pregunta (el primer mensaje) y la respuesta marcada.
export function qaDeTema({ tema, primero, util, nombres, canonica, respuestas }) {
  const persona = (id) => ({ '@type': 'Person', name: nombres[id] || 'Alguien de PokeDoc' })
  return {
    '@type': 'QAPage',
    '@id': canonica,
    mainEntity: {
      '@type': 'Question',
      name: tema.title,
      text: recortar(textoDeHtml(primero?.body_html), 600) || tema.title,
      answerCount: Math.max(1, respuestas),
      dateCreated: tema.created_at,
      author: persona(primero?.author_id),
      acceptedAnswer: {
        '@type': 'Answer',
        text: recortar(textoDeHtml(util.body_html), 1200),
        dateCreated: util.created_at,
        url: `${canonica}#mensaje-${tema.solved_post_id}`,
        author: persona(util.author_id),
      },
    },
  }
}

async function metaDeTema(url) {
  const enRuta = url.pathname.match(/^\/tema\/([^/?#]+)/)
  const id = enRuta ? decodeURIComponent(enRuta[1]) : url.searchParams.get('t')
  // Es un uuid: si llega cualquier otra cosa, ni se pregunta.
  if (!id || !/^[0-9a-f-]{36}$/i.test(id)) return null

  // Las dos consultas a la vez: son independientes y así el robot espera
  // una vez y no dos.
  const [tema, primero] = await Promise.all([
    pedir(`forum_threads?id=eq.${encodeURIComponent(id)}&select=title,prefix,post_count,solved_post_id,created_at&limit=1`),
    pedir(`forum_posts?thread_id=eq.${encodeURIComponent(id)}&order=created_at.asc&select=body_html,author_id&limit=1`),
  ])
  if (!tema?.title) return null
  // Una duda resuelta (1319, P4) es una PREGUNTA con su respuesta aceptada:
  // Google la puede enseñar en sus resultados (QAPage).
  const util = tema.solved_post_id && /^[0-9a-f-]{36}$/i.test(tema.solved_post_id)
    ? await pedir(`forum_posts?id=eq.${tema.solved_post_id}&select=body_html,author_id,created_at&limit=1`)
    : null
  const nombres = util ? await nombresDeAutores([primero?.author_id, util.author_id]) : {}

  const respuestas = Math.max(0, (tema.post_count || 1) - 1)
  const descripcion =
    recortar(textoDeHtml(primero?.body_html)) ||
    `Un tema del foro de PokeDoc${respuestas ? ` con ${respuestas} ${respuestas === 1 ? 'respuesta' : 'respuestas'}` : ''}.`

  const canonica = `${SITIO}/tema/${encodeURIComponent(id)}`
  return {
    url: canonica,
    tipo: 'article',
    titulo: `${tema.prefix ? `[${tema.prefix}] ` : ''}${tema.title} — Foro de PokeDoc`,
    descripcion,
    imagen: IMAGEN_POR_DEFECTO,
    tarjeta: {
      seccion: 'comunidad',
      chapa: 'Foro',
      titulo: `${tema.prefix ? `*[${tema.prefix}]* ` : ''}${tema.title}`,
      entradilla: primero?.body_html ? `«${recortar(textoDeHtml(primero.body_html), 130)}»` : '',
      linea: 'Léelo y responde en PokeDoc',
      enlace: 'pokedoc.es/foro',
      pieza: respuestas ? { tipo: 'cifras', cifras: [{ n: String(respuestas), t: respuestas === 1 ? 'respuesta' : 'respuestas' }] } : null,
    },
    datos: {
      '@context': 'https://schema.org',
      '@graph': [
        util ? qaDeTema({ tema, primero, util, nombres, canonica, respuestas }) : {
          // El tipo propio de un hilo de foro. Google lo distingue de un
          // artículo y lo enseña con el número de respuestas.
          '@type': 'DiscussionForumPosting',
          '@id': canonica,
          mainEntityOfPage: canonica,
          headline: tema.title,
          text: descripcion,
          inLanguage: 'es-ES',
          interactionStatistic: {
            '@type': 'InteractionCounter',
            interactionType: 'https://schema.org/ReplyAction',
            userInteractionCount: respuestas,
          },
        },
        migas([
          { nombre: 'Inicio', url: `${SITIO}/` },
          { nombre: 'Foro', url: `${SITIO}/foro` },
          { nombre: tema.title, url: canonica },
        ]),
      ],
    },
  }
}

async function metaDeForo(url) {
  const enRuta = url.pathname.match(/^\/foro\/([^/?#]+)/)
  const slug = enRuta ? decodeURIComponent(enRuta[1]) : url.searchParams.get('f')
  // Sin slug es el índice del foro, que ya trae sus etiquetas escritas a
  // mano en foro.html.
  if (!slug) return null

  const foro = await pedir(
    `forum_boards?slug=eq.${encodeURIComponent(slug)}&is_hidden=is.false&select=name,description&limit=1`
  )
  if (!foro?.name) return null

  const canonica = `${SITIO}/foro/${encodeURIComponent(slug)}`
  const descripcion = recortar(foro.description) || `${foro.name}, en el foro de PokeDoc sobre Pokémon TCG.`
  return {
    url: canonica,
    titulo: `${foro.name} — Foro de PokeDoc`,
    descripcion,
    imagen: IMAGEN_POR_DEFECTO,
    tarjeta: { seccion: 'comunidad', chapa: 'Foro', titulo: foro.name, entradilla: descripcion, linea: 'El foro de Pokémon TCG en español', enlace: 'pokedoc.es/foro' },
    datos: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'CollectionPage',
          '@id': canonica,
          name: `${foro.name} — Foro de PokeDoc`,
          description: descripcion,
          inLanguage: 'es-ES',
          isPartOf: { '@type': 'WebSite', name: 'PokeDoc', url: SITIO },
        },
        migas([
          { nombre: 'Inicio', url: `${SITIO}/` },
          { nombre: 'Foro', url: `${SITIO}/foro` },
          { nombre: foro.name, url: canonica },
        ]),
      ],
    },
  }
}

// ── Torneos ──
//
// OJO CON LO QUE ESTO PUEDE Y NO PUEDE ENSEÑAR: aquí se usa la clave
// publicable, así que lo que devuelva Supabase es exactamente lo que ve
// cualquiera sin sesión. Mientras los torneos estén cerrados por la RLS
// de solo-admins, la consulta vuelve VACÍA y la página se sirve sin
// personalizar — que es justo lo que queremos hasta el lanzamiento.
// No hay que acordarse de quitar nada el día que se abra: se enciende
// solo cuando la base lo permita.
//
// Y por eso mismo, de la ficha solo se pide lo que es cartel: nombre,
// cuándo, estructura y cuántas plazas quedan. Ni un nombre de inscrito,
// ni un usuario de TCG Live.

// El estado en cristiano. Un borrador ni se anuncia.
const ESTADO_TORNEO = {
  registration_open: 'Inscripciones abiertas',
  registration_closed: 'Inscripciones cerradas',
  in_progress: 'En juego',
  finished: 'Terminado',
  cancelled: 'Cancelado',
}

// «sáb, 6 sept · 18:00». En hora de Madrid a propósito: el robot corre
// en el borde, que puede estar en cualquier parte del mundo, y la hora
// del torneo es la de aquí.
function fechaTorneo(iso) {
  if (!iso) return ''
  try {
    return new Date(iso).toLocaleString('es-ES', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Europe/Madrid',
    })
  } catch {
    return ''
  }
}

// La misma frase que textoFormato() de js/torneos/comun.js. Está
// duplicada a propósito y no importada: esto corre en el borde, sin el
// grafo de módulos de la web. Si allí cambia el vocabulario, aquí
// también.
function formatoTorneo(t) {
  const corte = t.top_cut_size ? ` + top ${t.top_cut_size} BO${t.top_cut_bo ?? 3}` : ''
  const base =
    t.format === 'league'
      ? `liga de ${t.swiss_rounds} jornadas BO${t.swiss_bo ?? 1}`
      : `${t.swiss_rounds} rondas suizas BO${t.swiss_bo ?? 1}`
  return `${base}${corte}`
}

async function metaDeTorneo(url) {
  const slug = url.searchParams.get('slug')
  if (!slug) return null

  const torneo = await pedir(
    `tournaments?slug=eq.${encodeURIComponent(slug)}&status=neq.draft` +
      `&select=id,name,slug,description,start_at,status,format,max_players,` +
      `swiss_rounds,swiss_bo,top_cut_size,top_cut_bo,round_time_minutes&limit=1`
  )
  if (!torneo?.name) return null

  // Las plazas ocupadas van en una segunda petición porque son un
  // recuento de otra tabla. Si falla, la frase se queda sin ellas: una
  // vista previa a medias es mejor que ninguna.
  const ocupadas = await contar(
    `tournament_registrations?tournament_id=eq.${encodeURIComponent(torneo.id)}&status=eq.active&select=id`
  )

  const cuando = fechaTorneo(torneo.start_at)
  // max_players a null es aforo SIN LÍMITE (tanda 228 de IBAI), no «cero
  // plazas»: entonces lo que dice algo es cuánta gente hay ya apuntada.
  const plazas =
    torneo.max_players == null
      ? ocupadas === null
        ? 'sin límite de plazas'
        : `${ocupadas} inscritos · sin límite`
      : ocupadas === null
        ? `${torneo.max_players} plazas`
        : `${ocupadas}/${torneo.max_players} plazas`
  const trozos = [cuando, formatoTorneo(torneo), plazas].filter(Boolean)

  // La descripción que escribió el organizador manda; si no hay, se
  // fabrica una con los datos, que es lo que de verdad hace clicar.
  const suya = recortar(textoDeHtml(torneo.description))
  const descripcion = suya || `${trozos.join(' · ')}. Torneo de Pokémon TCG en PokeDoc.`

  const estado = ESTADO_TORNEO[torneo.status] || ''
  const canonica = `${SITIO}/torneo?slug=${encodeURIComponent(torneo.slug)}`

  return {
    url: canonica,
    tipo: 'article',
    titulo: `${torneo.name}${estado ? ` — ${estado}` : ''} · Torneos de PokeDoc`,
    descripcion,
    imagen: IMAGEN_POR_DEFECTO,
    tarjeta: {
      seccion: 'jugar',
      chapa: estado || 'Torneo',
      titulo: torneo.name,
      entradilla: [cuando, formatoTorneo(torneo)].filter(Boolean).join(' · '),
      linea: torneo.status === 'registration_open' ? 'Inscríbete en PokeDoc' : 'Síguelo en PokeDoc',
      enlace: 'pokedoc.es/torneos',
      pieza: {
        tipo: 'cifras',
        cifras: [
          ocupadas !== null ? { n: String(ocupadas), t: ocupadas === 1 ? 'jugador' : 'jugadores' } : null,
          torneo.swiss_rounds ? { n: String(torneo.swiss_rounds), t: torneo.format === 'league' ? 'jornadas' : 'rondas' } : null,
        ].filter(Boolean),
      },
    },
    datos: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Event',
          '@id': canonica,
          name: torneo.name,
          description: descripcion,
          startDate: torneo.start_at || undefined,
          inLanguage: 'es-ES',
          eventAttendanceMode: 'https://schema.org/OnlineEventAttendanceMode',
          eventStatus:
            torneo.status === 'cancelled'
              ? 'https://schema.org/EventCancelled'
              : 'https://schema.org/EventScheduled',
          // El torneo se juega en Pokémon TCG Live; el sitio es solo
          // donde se organiza.
          location: { '@type': 'VirtualLocation', url: canonica },
          organizer: { '@type': 'Organization', name: 'PokeDoc', url: SITIO },
          isAccessibleForFree: true,
          maximumAttendeeCapacity: torneo.max_players || undefined,
        },
        migas([
          { nombre: 'Inicio', url: `${SITIO}/` },
          { nombre: 'Torneos', url: `${SITIO}/torneos` },
          { nombre: torneo.name, url: canonica },
        ]),
      ],
    },
  }
}

// ════════════════════════════════════════════════════════════════════
// La ficha de una carta (tanda 324)
// ════════════════════════════════════════════════════════════════════
//
// Esta es la única de este fichero donde el cuerpo importa MÁS que las
// etiquetas: una ficha de carta se comparte poco y se busca mucho. Por
// eso pinta el núcleo entero en el servidor y por eso decide aquí si la
// página merece salir en Google.
// image_tcggo y serie_id (1601): sin ellas la cadena de la foto se quedaba solo con
// pokemontcg.io, que para las cartas que no tiene da un dorso, y así salía el Drampa
// del McDonald's 2024. Son las mismas que usa la foto en el cliente (COLUMNAS_FICHA).
const COLUMNAS_CARTA =
  'id,market,set_id,local_id,name,name_es,name_key,name_en,image_path,image_scrydex,image_tcggo,category,rarity,rarity_en,types,hp,illustrator,' +
  'stage,evolve_from,retreat,attacks,abilities,weaknesses,resistances,' +
  'trainer_type,energy_type,suffix,description,regulation_mark,detalle_at,' +
  'tcg_sets(id,name,name_en,serie_id,serie_name_en,release_date,card_count_official,card_count_total,tcg_online_code)'

// Lo que `nucleoDeCarta` necesita para decir si una carta se puede
// jugar: las marcas legales de la temporada y si hay una reimpresión
// legal. Es lo mismo que hace `legalidadDeCarta` en
// `js/carta-legalidad.js` — pero aquel importa el cliente de Supabase y
// aquí no hay cliente, solo `pedir`. Lo que NO se duplica es la
// DECISIÓN, que está en `legalidadEstandar` y se importa.
//
// Si algo falla se devuelve null, que es «no se sabe»: la chapa no sale
// y la página va igual. Es la regla de oro de este fichero.
// Las marcas de la temporada cambian una vez al año, así que se guardan
// mientras viva este isolate: cada ficha las pedía otra vez.
let marcasDelBorde
async function legalidadDeCartaEnElBorde(carta) {
  if (marcasDelBorde === undefined) {
    const ajuste = await pedir(`site_settings?key=eq.torneos_reglas&select=value&limit=1`)
    marcasDelBorde = ajuste?.value?.marcas_legales ?? null
  }
  const marcas = marcasDelBorde
  if (!Array.isArray(marcas) || !marcas.length) return null
  const marca = String(carta?.regulation_mark || '')
  if (marca && marcas.includes(marca)) return { marcas, reimpresion: false }
  // La regla de la reimpresión, la MISMA que js/carta-legalidad.js (tanda
  // 800): por el inglés, por la clave y por el traducido, y cuentan las
  // reimpresiones con letra legal y las SIN letra de una colección nueva
  // (las de TCGGO no traen letra). Antes solo miraba `name` con letra, y la
  // Ultra Ball vieja salía «fuera del reglamento» teniendo reimpresión.
  const valor = (v) => `"${encodeURIComponent(String(v).replace(/"/g, '\\"'))}"`
  const columnas = [['name', carta?.name], ['name_key', carta?.name_key], ['name_es', carta?.name_es]].filter(([, v]) => v)
  if (!columnas.length) return { marcas, reimpresion: false }
  const alguna = `or=(${columnas.map(([c, v]) => `${c}.eq.${valor(v)}`).join(',')})`
  const conLetra = await pedir(
    `tcg_cards?market=eq.WEST&${alguna}` +
      `&regulation_mark=in.(${marcas.map((m) => `"${encodeURIComponent(m)}"`).join(',')})&select=id&limit=1`
  )
  if (conLetra) return { marcas, reimpresion: true }
  const corte = await corteSinLetra(marcas)
  const sinLetra = corte
    ? await pedir(`tcg_cards?market=eq.WEST&${alguna}&regulation_mark=is.null&select=id,tcg_sets!inner(release_date)&tcg_sets.release_date=gte.${encodeURIComponent(corte)}&limit=1`)
    : null
  return { marcas, reimpresion: Boolean(sinLetra) }
}

// Desde qué fecha una carta SIN letra cuenta como legal (633): la salida de
// la colección más vieja con alguna carta de la marca legal más vieja. Una
// vez por isolate, como las marcas; si no se sabe, null (no se cuenta).
let corteDelBorde
async function corteSinLetra(marcas) {
  if (corteDelBorde !== undefined) return corteDelBorde
  const vieja = [...marcas].sort()[0]
  const filas = await pedirVarias(`tcg_cards?market=eq.WEST&regulation_mark=eq.${encodeURIComponent(vieja)}&select=set_id&limit=2000`)
  const ids = [...new Set(filas.map((f) => f.set_id).filter(Boolean))]
  const set = ids.length
    ? await pedir(`tcg_sets?market=eq.WEST&id=in.(${ids.map((i) => `"${encodeURIComponent(i)}"`).join(',')})&release_date=not.is.null&select=release_date&order=release_date.asc&limit=1`)
    : null
  corteDelBorde = set?.release_date || null
  return corteDelBorde
}

async function metaDeCarta(url) {
  // Los candidatos van en un solo `in.(…)`: el nombre de la carta lleva
  // guiones y no se sabe dónde acaba, así que probarlos de uno en uno
  // serían hasta tres viajes con 2,5 segundos para toda la página.
  const candidatos = candidatosDeRuta(url.pathname)
  const porQuery = url.searchParams.get('id')
  const buscar = porQuery ? [porQuery] : candidatos
  if (!buscar.length) return null

  const lista = buscar.map((c) => `"${encodeURIComponent(c)}"`).join(',')
  // De cualquier catálogo (986): una japonesa daba «no encontrada». La que
  // pide `?catalogo=`, o la occidental, o la que haya.
  const carta = elegirCartaDeRuta(await pedirVarias(`tcg_cards?id=in.(${lista})&select=${COLUMNAS_CARTA}&limit=10`), mercadoDeRuta(url.search))
  if (!carta) return null

  const set = carta.tcg_sets || null

  // Los datos de juego, en una segunda consulta (tanda 325). No se
  // puede embeber: `tcg_card_play` se agrupa por NOMBRE y no tiene
  // clave ajena a la carta, a propósito — a quien pregunta «¿se juega
  // Ceruledge ex?» le da igual de qué reimpresión sea la copia.
  //
  // Si la tabla todavía no existe (la migración la ejecuta un humano),
  // `pedir` devuelve null y el bloque no sale. La página va igual: es la
  // regla de oro de este fichero.
  //
  // Y a la vez, si la carta se puede jugar hoy (tanda 335). Lo pinta el
  // borde y no el cliente porque la chapa va DENTRO del núcleo: si
  // llegara después habría que repintar la ficha entera para meterla,
  // que es justo lo que se arregló en la 331.
  //
  // Las dos van juntas: no dependen la una de la otra, y en serie serían
  // dos viajes más en el camino de cada ficha.
  const [play, legalidad] = await Promise.all([
    pedir(
      `tcg_card_play?name_key=in.(${clavesDeJuego(carta).map((k) => `"${encodeURIComponent(k)}"`).join(',')})` +
        '&select=decks,total_copies,tournaments,archetypes&limit=4'
    ),
    legalidadDeCartaEnElBorde(carta),
  ])

  // La canónica se construye con el nombre de la carta, no con lo que
  // venía escrito: quien llegue por una dirección con el nombre mal
  // puesto no genera una página duplicada.
  const canonica = `${SITIO}${rutaDeCarta(carta)}`
  const sub = subtituloDeCarta(carta)
  const donde = set?.name ? ` de ${set.name}` : ''

  return {
    url: canonica,
    tipo: 'article',
    titulo: `${nombreDeCarta(carta)}${carta.local_id ? ` ${carta.local_id}` : ''}${donde} — PokeDoc`,
    descripcion: recortar(
      [
        sub,
        set?.name ? `Colección: ${set.name}.` : '',
        // Si se juega, eso es lo primero que quiere saber quien ve el
        // enlace — por delante de la rareza y del ilustrador.
        hayDatosDeJuego(play) ? `La llevan ${play.decks} mazos en los torneos de PokeDoc.` : '',
        'Ataques, habilidad y datos de la carta, en español.',
      ]
        .filter(Boolean)
        .join(' · ')
    ),
    // El escaneo de la carta ES la vista previa. Y va como `summary`
    // (cuadrada) y no como tarjeta ancha: una carta es más alta que
    // ancha y en el formato grande saldría recortada por arriba y por
    // abajo, que es justo donde está el nombre y donde el número.
    imagen: urlDeImagen(carta.image_path, 'high') || IMAGEN_POR_DEFECTO,
    imagenCuadrada: true,
    // La tarjeta del enlace (1201) lleva la carta dentro, girada en su
    // marco: así no se recorta y dice qué es.
    tarjeta: urlDeImagen(carta.image_path, 'high') ? {
      seccion: 'coleccion',
      chapa: 'Carta',
      titulo: nombreDeCarta(carta),
      entradilla: [set?.name, carta.local_id, sub].filter(Boolean).join(' · '),
      linea: hayDatosDeJuego(play) ? `La llevan ${play.decks} mazos en los torneos de PokeDoc` : 'Su precio por idioma y quién la tiene',
      enlace: 'pokedoc.es/cartas',
      pieza: { tipo: 'carta', src: urlDeImagen(carta.image_path, 'high') },
    } : null,
    robots: mereceIndexarse(carta, play) ? null : 'noindex,follow',
    nucleo: nucleoDeCarta(carta, set, play, legalidad),
    datos: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Product',
          name: nombreDeCarta(carta),
          image: urlDeImagen(carta.image_path, 'high') || undefined,
          description: sub || undefined,
          sku: carta.id,
          category: 'Pokémon TCG',
          brand: { '@type': 'Brand', name: 'Pokémon' },
          isPartOf: set?.name ? { '@type': 'CreativeWork', name: set.name } : undefined,
        },
        migas([
          { nombre: 'Inicio', url: `${SITIO}/` },
          { nombre: 'Cartas', url: `${SITIO}/cartas` },
          ...(set?.name ? [{ nombre: set.name, url: `${SITIO}${rutaDeColeccion(set)}` }] : []),
          { nombre: carta.name, url: canonica },
        ]),
      ],
    },
  }
}

// ── La colección entera ──
//
// Esta SÍ se indexa: son doscientas cartas con su número, su nombre y
// su imagen, y es la puerta por la que se llega a las fichas. La ficha
// suelta es la que tiene que ganarse el sitio.
//
// Las 60 primeras cartas salen en el documento. Son las que caben en
// pantalla y son, sobre todo, SESENTA ENLACES INTERNOS que un robot
// recorre sin ejecutar JavaScript. Las demás las pide el cliente.
const CARTAS_EN_EL_DOCUMENTO = 60

async function metaDeColeccion(url) {
  const clave = idDeRutaDeColeccion(url.pathname) || url.searchParams.get('set')
  if (!clave) return null

  // La dirección puede traer el código de TCG Live (`pbl`) o el
  // identificador de TCGdex (`me05`), que es lo que decían los enlaces
  // de antes de la tanda 346 — y los que ya indexó Google. El filtro
  // sale del mismo sitio que el del navegador para que los dos
  // resuelvan igual.
  let set = await pedir(
    `tcg_sets?or=(${encodeURIComponent(filtroDeColeccion(clave))})&market=eq.WEST` +
      '&select=id,name,serie_id,serie_name,logo_path,logo_scrydex,logo_tcggo,symbol_scrydex,release_date,card_count_official,card_count_total,tcg_online_code&limit=1'
  )
  // Pokémon TCG Pocket es otro juego: su colección no tiene página aquí.
  if (!set || !esDelTCG(set)) return null

  // Un set que es parte de otro no tiene página propia: la canónica es
  // la del padre, y quien llegue aquí tiene que ver la del padre — si no,
  // habría dos direcciones enseñando media colección cada una.
  const padre = padreDeColeccion(set.id)
  if (padre) {
    const suyo = await pedir(
      `tcg_sets?id=eq.${encodeURIComponent(padre)}&market=eq.WEST` +
        '&select=id,name,serie_id,serie_name,logo_path,logo_scrydex,logo_tcggo,symbol_scrydex,release_date,card_count_official,card_count_total,tcg_online_code&limit=1'
    )
    if (suyo) set = suyo
  }

  // Y el 30 aniversario se lleva las cartas de sus dos mitades.
  const prefijo = prefijoDeColeccion(set.id)
  const deQuien = prefijo
    ? `set_id=like.${encodeURIComponent(prefijo)}*`
    : `set_id=eq.${encodeURIComponent(set.id)}`
  const cartas = await pedirVarias(
    `tcg_cards?${deQuien}&market=eq.WEST` +
      `&select=id,name,name_es,name_en,local_id,image_path&order=${prefijo ? 'set_id.asc,' : ''}local_id.asc` +
      `&limit=${CARTAS_EN_EL_DOCUMENTO}`
  )

  const canonica = `${SITIO}${rutaDeColeccion(set)}`
  const total = set.card_count_official || set.card_count_total
  return {
    url: canonica,
    tipo: 'website',
    titulo: `${set.name} — todas las cartas — PokeDoc`,
    descripcion: recortar(
      `Las ${total || ''} cartas de ${set.name}`.replace('  ', ' ') +
        `${set.serie_name ? ` (${set.serie_name})` : ''}: número, rareza, ataques e ilustración de cada una, en español.`
    ),
    imagen: urlDeImagen(cartas[0]?.image_path, 'high') || IMAGEN_POR_DEFECTO,
    imagenCuadrada: true,
    tarjeta: {
      seccion: 'coleccion',
      chapa: 'Expansión',
      titulo: set.name,
      entradilla: [total ? `${total} cartas` : '', set.serie_name, set.release_date ? set.release_date.slice(0, 4) : ''].filter(Boolean).join(' · '),
      linea: 'Todas sus cartas, con su precio',
      enlace: 'pokedoc.es/cartas',
      pieza: { tipo: 'logo', src: logosDePago(set)[0] || urlDeLogo(set.logo_path) || null, iniciales: set.tcg_online_code || '' },
    },
    robots: coleccionMereceIndexarse(set, cartas.length) ? null : 'noindex,follow',
    coleccionCabecera: cabeceraDeColeccion(set, cartas.length),
    coleccionCartas: rejillaDeCartas(cartas),
    datos: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'CollectionPage',
          name: set.name,
          url: canonica,
          isPartOf: set.serie_name ? { '@type': 'CreativeWorkSeries', name: set.serie_name } : undefined,
          datePublished: set.release_date || undefined,
        },
        migas([
          { nombre: 'Inicio', url: `${SITIO}/` },
          { nombre: 'Cartas', url: `${SITIO}/cartas` },
          { nombre: set.name, url: canonica },
        ]),
      ],
    },
  }
}

// Una repetición compartida (tanda 480): /repeticiones?r=<id>. Quien pega
// el enlace en WhatsApp ve quién juega contra quién, no la vista previa
// genérica. Se pide el RESUMEN (sin el registro, que son 10 o 20 KB) y
// solo de las compartidas: el robot no tiene sesión, y una guardada sin
// compartir no tiene por qué contar nada. Y en `noindex`: una partida
// suelta no es una página para Google (tanda 322: miles de páginas casi
// iguales hunden el dominio).
async function metaDeRepeticion(url) {
  const id = url.searchParams.get('r')
  if (!id || !/^[0-9a-f]{6,20}$/i.test(id)) return null
  const r = await pedir(`rpc/repeticiones_resumen?p_id=${encodeURIComponent(id)}`)
  if (!r) return null
  const quienes = r.jugador_a && r.jugador_b ? `${r.jugador_a} contra ${r.jugador_b}` : null
  const titulo = r.titulo && r.titulo !== quienes ? `${r.titulo}${quienes ? ` (${quienes})` : ''}` : quienes || r.titulo || 'Una partida'
  const turnos = Number.isInteger(r.turnos) ? `${r.turnos} ${r.turnos === 1 ? 'turno' : 'turnos'} de ` : ''
  return {
    url: `${SITIO}/repeticiones?r=${encodeURIComponent(id)}`,
    titulo: `${titulo} — Repetición en PokeDoc`,
    descripcion: recortar(`${turnos}JCC Pokémon Live, jugada a jugada: ábrela y se reproduce sola, con cada ataque, los KO y los premios.`),
    imagen: IMAGEN_POR_DEFECTO,
    robots: 'noindex,follow',
  }
}

// Las tarjetas de los retos (tanda 872). Un enlace a /retos o a uno
// de los seis juegos sale en WhatsApp o en X con SU tarjeta —el nombre del
// reto, qué es en una frase y el número de hoy— en vez de la genérica del
// sitio. El número es el común de todos (870) y se calcula aquí, en el
// borde: la imagen es FIJA (assets/social/reto-<juego>.png, 1200×630) y el
// título lleva el día. Sin consulta a la base: no hay nada que preguntar.
const RUTA_DE_RETO = {
  '/carta-del-dia': 'carta', '/mas-caro': 'caro', '/quien-es': 'silueta', '/ordena-precio': 'ordena', '/que-expansion': 'expansion', '/parejas': 'parejas',
}

export function metaDeReto(url, hoy = new Date().toISOString().slice(0, 10)) {
  const ruta = url.pathname.replace(/\.html$/, '')
  const n = numeroDelDia(hoy)
  if (ruta === '/retos') {
    return {
      url: `${SITIO}/retos`,
      titulo: `Los retos diarios de PokeDoc · #${n}`,
      descripcion: recortar('Seis juegos al día, los mismos para todo el mundo: ¿Qué carta es?, ¿Más caro o más barato?, ¿Quién es ese Pokémon?, Ordena por precio, ¿De qué expansión es? y Parejas. Juega, comparte y vuelve mañana.'),
      imagen: `${SITIO}/assets/social/reto-retos.png`,
      imagenAncha: true,
    }
  }
  const juego = RUTA_DE_RETO[ruta]
  const r = juego ? RETOS.find((x) => x.juego === juego) : null
  if (!r) return null
  return {
    url: `${SITIO}${r.ruta}`,
    titulo: `${r.titulo} · PokeDoc #${n}`,
    descripcion: recortar(`${r.texto} El mismo reto para todo el mundo: juega y comparte tu resultado.`),
    imagen: `${SITIO}/assets/social/reto-${juego}.png`,
    imagenAncha: true,
  }
}

// Un evento de la agenda (1201): /eventos/<slug>. Hasta ahora salía con la
// tarjeta genérica de /eventos; PINGU: «cuando compartas un evento quiero
// que se cree una tarjeta». La ficha la da `evento_ficha` (la misma de la
// web), que devuelve un objeto y no una lista.
async function pedirObjeto(ruta) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${ruta}`, {
    headers: { apikey: SUPABASE_KEY, authorization: `Bearer ${SUPABASE_KEY}`, accept: 'application/json' },
    signal: AbortSignal.timeout(TIEMPO_MAXIMO_MS),
  })
  if (!res.ok) return null
  const v = await res.json()
  return v && typeof v === 'object' && !Array.isArray(v) ? v : null
}

async function metaDeEvento(url) {
  const enRuta = url.pathname.match(/^\/eventos\/([a-z0-9-]+)\/?$/)
  const slug = enRuta ? enRuta[1] : url.searchParams.get('e')
  if (!slug || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return null
  const e = await pedirObjeto(`rpc/evento_ficha?p_slug=${encodeURIComponent(slug)}`)
  if (!e?.nombre) return null

  const tipo = TIPOS_DE_EVENTO[e.tipo] || 'Evento'
  const cuando = fechaLarga(e)
  const donde = [e.sitio, e.ciudad].filter(Boolean).join(', ')
  const precio = desdePrecio(entradasDe(e))
  const van = Number(e.van) || 0
  const canonica = `${SITIO}/eventos/${slug}`
  const descripcion = recortar(textoDeHtml(e.descripcion)) || recortar(`${tipo} de Pokémon TCG${cuando ? `: ${cuando}` : ''}${donde ? `, en ${donde}` : ''}. Mira quién de PokeDoc va.`)
  return {
    url: canonica,
    tipo: 'article',
    titulo: `${e.nombre}${cuando ? ` — ${cuando.split(' · ')[0]}` : ''} · Eventos de PokeDoc`,
    descripcion,
    imagen: IMAGEN_POR_DEFECTO,
    tarjeta: {
      seccion: 'comunidad',
      chapa: tipo,
      titulo: e.nombre,
      entradilla: [cuando.replace(' – ', '–'), donde].filter(Boolean).join(' · '),
      linea: [van ? `${van} ${van === 1 ? 'va' : 'van'} de PokeDoc` : 'Mira quién de PokeDoc va', precio ? `entradas: ${precio.toLowerCase()}` : ''].filter(Boolean).join(' · '),
      enlace: 'pokedoc.es/eventos',
      pieza: { tipo: 'logo', src: urlAbsoluta(e.logo_url) || null, color: e.color || null, iniciales: siglasDe(e), cuadrado: true },
    },
    datos: {
      '@context': 'https://schema.org',
      '@type': 'Event',
      '@id': canonica,
      name: e.nombre,
      url: canonica,
      startDate: e.empieza,
      ...(e.termina ? { endDate: e.termina } : {}),
      eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
      eventStatus: 'https://schema.org/EventScheduled',
      ...(donde || e.direccion ? { location: { '@type': 'Place', name: e.sitio || e.ciudad || e.nombre, address: [e.direccion, e.ciudad, e.provincia].filter(Boolean).join(', ') } } : {}),
      ...(e.logo_url ? { image: urlAbsoluta(e.logo_url) } : {}),
      description: descripcion,
      inLanguage: 'es-ES',
    },
  }
}

// La ficha de un torneo del meta (1422): /meta/torneo/<id>. Con su tarjeta
// (el nombre, el día, los jugadores y el campeón con su mazo). No se indexa
// (lo dice la página): miles de torneos online casi iguales.
async function metaDeTorneoMeta(url) {
  const m = url.pathname.match(/^\/meta\/torneo\/([^/?#]+)\/?$/)
  let id = ''
  try { id = m ? decodeURIComponent(m[1]) : url.searchParams.get('t') || '' } catch { return null }
  if (!id || id.length > 120) return null
  const t = await pedir(`meta_torneos?id=eq.${encodeURIComponent(id)}&select=id,nombre,fecha,jugadores,fuente,tipo&limit=1`)
  if (!t?.nombre) return null
  const campeon = await pedir(`meta_resultados?torneo_id=eq.${encodeURIComponent(id)}&puesto=eq.1&select=arquetipo,nombre_jugador&limit=1`)
  const arq = campeon?.arquetipo ? await pedir(`meta_arquetipos?id=eq.${encodeURIComponent(campeon.arquetipo)}&select=nombre&limit=1`) : null
  const fecha = new Date(t.fecha)
  const dia = Number.isNaN(fecha.getTime()) ? '' : fecha.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
  const jug = Number(t.jugadores) || 0
  const chapa = t.fuente === 'oficial' ? t.tipo || 'Oficial' : t.fuente === 'pokedoc' ? 'PokeDoc' : 'Online'
  const mazo = arq?.nombre || campeon?.arquetipo || ''
  const quien = campeon?.nombre_jugador || ''
  const canonica = `${SITIO}/meta/torneo/${encodeURIComponent(id)}`
  return {
    url: canonica,
    titulo: `${t.nombre} · Torneos del meta · PokeDoc`,
    descripcion: recortar(`${t.nombre}${dia ? `, ${dia}` : ''}: ${jug} jugadores.${mazo ? ` Ganó ${mazo}${quien ? ` (${quien})` : ''}.` : ''} El Top 8, lo que se jugó y las listas.`),
    imagen: IMAGEN_POR_DEFECTO,
    tarjeta: {
      seccion: 'jugar',
      chapa,
      titulo: t.nombre,
      entradilla: [dia, `${jug} jugadores`].filter(Boolean).join(' · '),
      linea: mazo ? `Campeón: ${mazo}${quien ? ` · ${quien}` : ''}` : 'El Top 8 y lo que se jugó',
      enlace: 'pokedoc.es/meta',
      pieza: { tipo: 'mascota' },
    },
  }
}

// La dirección de la tarjeta del enlace de una página (1201): la dibuja la
// función `tarjeta` con lo que hay en `meta.tarjeta`, que vuelve a calcular
// desde la misma dirección. La `v` es la huella de lo que se dibuja: si
// cambia el título o la foto, cambia la dirección, y ni la CDN ni WhatsApp
// enseñan la vieja.
export function huella(texto) {
  let h = 2166136261
  for (let i = 0; i < texto.length; i++) h = Math.imul(h ^ texto.charCodeAt(i), 16777619)
  return (h >>> 0).toString(36)
}

export function urlDeTarjeta(meta) {
  const u = new URL(meta.url)
  const q = new URLSearchParams(u.search)
  q.set('v', huella(JSON.stringify(meta.tarjeta)))
  return `${SITIO}/tarjeta${u.pathname.replace(/\/$/, '') || '/inicio'}.png?${q}`
}

// Con tarjeta, la imagen del enlace ES la tarjeta (ancha, 1200×630), salvo
// que la página traiga una dibujada a mano (la de una noticia, 1157).
export function conTarjeta(meta) {
  if (!meta?.tarjeta || meta.imagenAncha) return meta
  return { ...meta, imagen: urlDeTarjeta(meta), imagenAncha: true, imagenCuadrada: false }
}

async function metaDeRuta(url) {
  const ruta = url.pathname
  // Los retos van ANTES que la ficha de carta: '/carta-del-dia' empieza
  // por '/carta' y la guarda de abajo mira el final, pero mejor no fiarse.
  if (/^\/(retos|carta-del-dia|mas-caro|quien-es|ordena-precio|que-expansion|parejas)(\.html)?$/.test(ruta)) return metaDeReto(url)
  // Antes que /guia: una noticia se sirve DESDE guia.html, pero se pide
  // por /noticias/<slug> y es lo que hay que mirar.
  // Con cuidado, que es la trampa de siempre: '/cartas' (el índice)
  // también empieza por '/carta'. Aquí se pide la ficha y solo la ficha.
  if (/^\/carta(\.html)?$/.test(ruta) || ruta.startsWith('/carta/')) return metaDeCarta(url)
  if (/^\/coleccion(\.html)?$/.test(ruta) || ruta.startsWith('/coleccion/')) return metaDeColeccion(url)
  if (ruta.startsWith('/noticias/')) return metaDeGuia(url, false, true)
  if (ruta.startsWith('/guia')) return metaDeGuia(url, false)  // /guia, /guia.html y /guia/<slug>
  if (ruta.startsWith('/curso')) return metaDeGuia(url, true)
  if (ruta.startsWith('/categoria')) return metaDeCategoria(url)
  // El tema vive en /aprender?tema=… desde la 863 (/categoria redirige).
  if (/^\/aprender(\.html)?$/.test(ruta) && url.searchParams.get('tema')) return metaDeCategoria(url)
  if (ruta.startsWith('/usuario') || ruta.startsWith('/tiendas/')) return metaDePerfil(url)
  if (ruta.startsWith('/tema')) return metaDeTema(url)
  if (ruta.startsWith('/foro')) return metaDeForo(url)
  // Con cuidado: '/torneos' (la lista) también empieza por '/torneo'.
  if (/^\/torneo(\.html)?$/.test(ruta)) return metaDeTorneo(url)
  if (/^\/repeticiones(\.html)?$/.test(ruta)) return metaDeRepeticion(url)
  if (ruta.startsWith('/eventos/')) return metaDeEvento(url)
  if (ruta.startsWith('/meta/torneo/')) return metaDeTorneoMeta(url)
  return null
}

// Lo que se inyecta en la página, con la tarjeta del enlace puesta. Lo usa
// también la función `tarjeta` (sin `conTarjeta`) para saber qué dibujar.
export async function calcularMeta(url) {
  return conTarjeta(await metaDeRuta(url))
}
export { metaDeRuta }

// Una tienda vive en /tiendas/<usuario> y una persona en /usuario/<usuario>
// (1243): la otra dirección manda a la buena con un 301, conservando la
// consulta (el `?utm_source=qr` de los QR impresos, `?carta=`). Solo con la
// dirección bonita: lo que llega como usuario.html?u= lo arregla la página.
export function destinoDePerfil(url, tipo) {
  const m = url.pathname.match(/^\/(usuario|tiendas)\/([^/?#]+)\/?$/)
  if (!m || !tipo) return null
  const quiere = tipo === 'tienda' ? 'tiendas' : 'usuario'
  return m[1] === quiere ? null : `${url.origin}/${quiere}/${m[2]}${url.search}`
}

async function redireccionDePerfil(url) {
  const m = url.pathname.match(/^\/(usuario|tiendas)\/([^/?#]+)\/?$/)
  if (!m) return null
  const perfil = await pedir(`user_profiles?username=eq.${encodeURIComponent(decodeURIComponent(m[2]))}&select=tipo&limit=1`)
  return destinoDePerfil(url, perfil ? perfil.tipo || 'persona' : null)
}

export default async (request, context) => {
  try {
    const destino = await redireccionDePerfil(new URL(request.url))
    if (destino) return Response.redirect(destino, 301)
  } catch {
    // Sin respuesta de la base, la página se sirve donde se pidió: el perfil
    // se ve igual en las dos direcciones.
  }
  const respuesta = await context.next()

  // Solo se toca HTML. Cualquier otra cosa (un 404, una redirección, un
  // recurso) sale intacta.
  const tipo = respuesta.headers.get('content-type') || ''
  if (!respuesta.ok || !tipo.includes('text/html')) return respuesta

  let meta = null
  try {
    meta = await calcularMeta(new URL(request.url))
  } catch (e) {
    // Timeout, red caída, JSON roto... da igual: la página se sirve igual.
    console.warn('meta-social: no se han podido leer los datos', e?.message || e)
  }
  if (!meta) return respuesta

  const html = await respuesta.text()

  // Se copian las cabeceras originales quitando las que hablan del cuerpo
  // que acabamos de cambiar: el HTML ya no mide lo mismo, y anunciar un
  // content-length que no cuadra corta la respuesta a medias.
  const cabeceras = new Headers(respuesta.headers)
  cabeceras.delete('content-length')
  cabeceras.delete('content-encoding')

  return new Response(inyectarMeta(html, meta), { status: respuesta.status, headers: cabeceras })
}

// Se registran tanto las rutas con .html (las que enlaza la web) como la
// URL bonita de los perfiles.
//
// No se declara `cache`, a propósito: por defecto la respuesta no se
// guarda en el borde. Cachearla ahorraría una consulta a Supabase, pero
// dejaría vistas previas viejas rondando después de editar una guía, y
// eso es justo lo que veníamos a arreglar.
export const config = {
  path: [
    '/coleccion/*',
    '/coleccion.html',
    '/coleccion',
    '/carta/*',
    '/carta.html',
    '/carta',
    '/noticias/*',
    '/guia.html',
    '/guia/*',
    '/curso.html',
    '/categoria.html',
    '/aprender.html',
    '/aprender',
    '/usuario.html',
    '/usuario/*',
    // El escaparate de una tienda (1243), y su redirección desde /usuario/.
    '/tiendas/*',
    '/tema.html',
    '/tema/*',
    '/foro.html',
    '/foro/*',
    '/torneo.html',
    // Y las direcciones SIN .html, que es como las escribe media web
    // (/guia?slug=... sale de las tarjetas de guía) y como las deja Netlify
    // al servir un fichero por su nombre limpio. Faltaban: quien compartía
    // una guía por su dirección limpia enseñaba la vista previa genérica, y
    // Google veía la página sin datos estructurados.
    '/guia',
    '/curso',
    '/categoria',
    '/usuario',
    '/tema',
    '/foro',
    // La ficha de un torneo: /torneo?slug=… es como la enlazan las
    // tarjetas y como se comparte por WhatsApp.
    '/torneo',
    // Una repetición compartida, por su enlace corto (tanda 480).
    '/repeticiones',
    '/repeticiones.html',
    // Los retos diarios (872): cada uno con su tarjeta y el número de hoy.
    '/retos',
    '/retos.html',
    '/carta-del-dia',
    '/carta-del-dia.html',
    '/mas-caro',
    '/mas-caro.html',
    '/quien-es',
    '/quien-es.html',
    '/ordena-precio',
    '/ordena-precio.html',
    '/que-expansion',
    '/que-expansion.html',
    '/parejas',
    '/parejas.html',
    // La ficha de un evento (1201), con su tarjeta.
    '/eventos/*',
    // La ficha de un torneo del meta (1422), con su tarjeta.
    '/meta/torneo/*',
  ],
}
