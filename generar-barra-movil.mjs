// La barra de abajo del móvil, ESCRITA en cada página (tanda 753, A4).
//
// Hasta la 752 la montaba js/barra-movil.js cuando ya había sesión, así
// que cada página se pintaba sin barra y la barra llegaba después: un
// parpadeo en cada cambio de página, y sin transición posible (la página
// nueva no la tiene cuando el navegador hace la foto). Ahora va en el HTML,
// como el pie, con la sección de la página ya marcada; el JavaScript solo
// la remata (el destino de Cartas con cuenta, los oyentes) — no la crea.
//
// No se escribe a mano en 37 páginas: este guion la saca de las mismas
// funciones que usa la web (js/barra-movil.js) y de la barra de arriba de
// cada página, y la pone entre sus dos marcas. Una prueba comprueba que lo
// que hay en el repo es lo que sale de aquí. Si cambias la barra de arriba
// o las secciones:
//
//     node generar-barra-movil.mjs && node generar-cartas.mjs
//
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { claveDePagina, cubrePagina, seccionActual, destinoDe, seccionesDe, ICONOS } from './js/barra-movil.js'
import { icons } from './js/icons.js'

const RAIZ = dirname(fileURLToPath(import.meta.url))
export const INICIO = '<!-- barra-movil: la escribe generar-barra-movil.mjs -->'
export const FIN = '<!-- /barra-movil -->'

// Las secciones de la barra de arriba de una página, como
// `seccionesDeLaBarra` pero leyendo el HTML.
export function seccionesDelHtml(html) {
  const grupos = [...html.matchAll(/<div class="nav-grupo[^"]*">\s*<button[^>]*class="nav-grupo-btn"[^>]*>([^<]+)<\/button>\s*<div class="nav-sub">([\s\S]*?)<\/div>/g)].map((m) => ({
    nombre: m[1].trim(),
    enlaces: [...m[2].matchAll(/<a href="([^"]+)"[^>]*>([^<]+)<\/a>/g)].map((a) => ({ href: a[1], texto: a[2].trim() })),
  }))
  // Los enlaces sueltos de la barra: los de primer nivel de .nav-links,
  // fuera de los desplegables.
  const barra = (html.match(/<div class="nav-links"[^>]*>([\s\S]*?)<div class="nav-right"/) || [])[1] || ''
  const sinGrupos = barra.replace(/<div class="nav-grupo[\s\S]*?<\/div>\s*<\/div>/g, '')
  const sueltos = [...sinGrupos.matchAll(/<a href="([^"]+)"[^>]*>([^<]+)<\/a>/g)].map((a) => ({ href: a[1], texto: a[2].trim() }))
  return seccionesDe(grupos, sueltos)
}

// El HTML de la barra: lo mismo que pintaba el JavaScript, sin cuenta (el
// destino de Cartas con cuenta lo cambia js/barra-movil.js al llegar).
export function barraHtml(html, fichero) {
  const secciones = seccionesDelHtml(html)
  const actual = seccionActual(secciones, claveDePagina(`/${fichero}`))
  return `<nav class="bm" aria-label="Secciones">${secciones.map((s) => `<a href="${destinoDe(s, false)}"${s.nombre === actual ? ' aria-current="page"' : ''}>${icons[ICONOS[s.nombre]]?.(24) || ''}<span>${s.nombre}</span></a>`).join('')}</nav>`
}

// LA SECCIÓN, EN <html> (1018): `data-seccion="aprender"`, para que el CSS
// pinte la barra, la burbuja, la lateral y el botón principal con su color
// (`--acento` en style.css) desde el primer pintado, sin JavaScript.
export function seccionDe(html, fichero) {
  const secciones = seccionesDelHtml(html)
  const actual = seccionActual(secciones, claveDePagina(`/${fichero}`))
  return actual ? SLUG_DE_SECCION[actual] || actual.toLowerCase() : null
}
// «Colección» (1036) conserva la llave de antes: los colores de style.css y
// las pruebas de contraste cuelgan de `cartas`.
export const SLUG_DE_SECCION = { 'Colección': 'cartas' }
// Y SI ES UNA PÁGINA DE DETALLE (1019): de una sección pero fuera de su
// lista (una guía, un tema, un torneo, un perfil ajeno…), `data-detalle`:
// en el móvil lleva la cabecera de app (volver + de dónde + compartir) y
// no pinta sus migas, y eso tiene que estar decidido ANTES del primer
// pintado, o las migas se esconderían con la página ya en pantalla (981).
export function esDetalle(html, fichero) {
  const secciones = seccionesDelHtml(html)
  const clave = claveDePagina(`/${fichero}`)
  const actual = seccionActual(secciones, clave)
  if (!actual || clave === 'index') return false
  const seccion = secciones.find((s) => s.nombre === actual)
  return !seccion.enlaces.some((e) => cubrePagina(e.href, clave))
}
export function conSeccion(html, fichero) {
  const seccion = seccionDe(html, fichero)
  const detalle = esDetalle(html, fichero)
  return html.replace(/<html([^>]*?)(\s+data-seccion="[^"]*")?(\s+data-detalle)?>/, (m, attrs) => `<html${attrs}${seccion ? ` data-seccion="${seccion}"` : ''}${detalle ? ' data-detalle' : ''}>`)
}

// La pone justo detrás de la barra de arriba (o sustituye la que hubiera).
export function conBarra(html, fichero) {
  const bloque = `${INICIO}\n  ${barraHtml(html, fichero)}\n  ${FIN}`
  if (html.includes(INICIO)) return html.replace(new RegExp(`${INICIO}[\\s\\S]*?${FIN}`), bloque)
  const desde = html.indexOf('id="navbar"')
  if (desde < 0) return html
  // El cierre de la barra de arriba, contando las <nav> de dentro.
  const re = /<\/?nav\b/g
  re.lastIndex = html.lastIndexOf('<nav', desde)
  let nivel = 0
  let m
  while ((m = re.exec(html))) {
    nivel += m[0] === '<nav' ? 1 : -1
    if (nivel === 0) {
      const fin = html.indexOf('>', m.index) + 1
      return `${html.slice(0, fin)}\n  ${bloque}${html.slice(fin)}`
    }
  }
  throw new Error(`${fichero}: no encuentro el cierre de la barra de arriba`)
}

// LA HOJA DEL MÓVIL, EN LA CABECERA (tanda 981). Hasta aquí la inyectaba
// js/barra-movil.js (704), y llegaba DESPUÉS del primer pintado: las
// cabeceras de una línea, la burbuja y los márgenes del móvil se aplicaban
// con la página ya en pantalla y todo bajaba de golpe (medido: un salto en
// /glosario, /retos, /mazos, /torneos… en cada carga). Con `media`, el
// ordenador no la espera para pintar: la baja sin prisa, detrás de todo.
export const HOJA_MOVIL = '<link rel="stylesheet" href="/css/movil.css" media="(max-width: 900px)">'
export function conHojaMovil(html) {
  if (html.includes('href="/css/movil.css"')) return html
  return html.replace('</head>', `  ${HOJA_MOVIL}\n</head>`)
}

// Y LA CLASE DEL MÓVIL, antes del primer pintado (981): con ella la página
// se pinta ya con el hueco y la barra del móvil, en vez de subir 64 px cuando
// llega js/barra-movil.js. DETRÁS de la etiqueta `viewport`: antes de ella
// `matchMedia` cree que la pantalla mide 980 px y no casa nunca.
// Y DESDE LA 1023, EL TIPO DE LA TRANSICIÓN ENTRE PÁGINAS (A4): en
// `pagereveal` —que llega antes del primer pintado, antes que cualquier
// módulo— una página de detalle entra «adelante» (desliza desde la derecha)
// y una vuelta atrás (`navigation.activation.navigationType === 'traverse'`)
// sale «atras»; lo demás, el fundido de siempre. Los navegadores sin tipos
// de transición no entran en el `if` y se quedan con el fundido.
// Y LA MARCA DE TIENDA (1089b): con `pd-tienda` (js/tienda-puertas.js), las
// barras de una persona no se enseñan mientras llegan las de la tienda.
// Y LA APP (1617): dentro de la app de Android o iPhone (el agente lleva
// «PokeDocApp/», capacitor.config.json; o ya está `window.Capacitor`), la
// marca `en-app`, el sistema en `data-app` y la hoja del modo app con
// document.write, que la hace bloquear el pintado: así no se ve la web ni
// un instante. En el navegador no se pide nada. Con ella va js/app-temprano.js
// (1626), que tiene que correr antes que cualquier módulo.
// Y EN UN ANDROID, SIN «DE BORDE A BORDE» (1671): `viewport-fit=cover` es para la
// muesca del iPhone. En Android le pide a Chrome que pinte la página debajo de las
// barras del sistema, y hay móviles que lo hacen y encima dicen que esas barras
// miden 0: la cabecera sale cortada y la barra de abajo, bajo los botones (Erik).
// Se quita aquí, antes de pintar; la app no entra, que mide sus barras ella.
// Y CÓMO SE LLEGA, EN LA APP (1624): app-nativa.js apunta en `pd-app-paso` si se
// ha tocado una sección de la barra (`pestania`: sin deslizar), si se vuelve con
// el gesto del iPhone (`borde`: ya lo ha animado el sistema, sin repetirlo) o si
// se vuelve a la lista de la sección (`atras`). Se lee en `pagereveal` y no al
// cargar porque una página que sale de la caché del navegador no se carga.
export const CLASE_MOVIL = "<script>(function(){var u=navigator.userAgent,c=window.Capacitor,h=document.documentElement;if(/PokeDocApp\\//.test(u)||(c&&c.isNativePlatform&&c.isNativePlatform())){h.classList.add('en-app');h.dataset.app=(c&&c.getPlatform?c.getPlatform()==='ios':/iPhone|iPad|iPod/.test(u))?'ios':'android';document.write('\\x3clink rel=\"stylesheet\" href=\"/css/app-nativa.css\">\\x3cscript src=\"/js/app-temprano.js\">\\x3c/script>')}else if(/Android/.test(u)){var m=document.querySelector('meta[name=viewport]');if(m)m.content='width=device-width, initial-scale=1.0'}})();if(window.matchMedia('(max-width: 900px)').matches)document.documentElement.classList.add('con-barra-movil');try{localStorage.getItem('pd-tienda')&&document.documentElement.classList.add('pd-tienda')}catch(e){}addEventListener('pagereveal',function(e){var v=e.viewTransition,t=v&&v.types,d=document.documentElement,p='';if(d.classList.contains('en-app'))try{p=sessionStorage.getItem('pd-app-paso')||'';sessionStorage.removeItem('pd-app-paso');d.dataset.paso=p}catch(x){}if(v&&p==='borde'){v.skipTransition();return}if(!t||p==='pestania')return;var a=window.navigation&&navigation.activation;if(p==='atras'||a&&a.navigationType==='traverse')t.add('atras');else if(document.documentElement.hasAttribute('data-detalle'))t.add('adelante')})</script>"
const CLASE_MOVIL_VIEJA = /<script>(?:\(function\(\)\{var u=navigator.*?\}\)\(\);)?if\(window\.matchMedia\('\(max-width: 900px\)'\)\.matches\)document\.documentElement\.classList\.add\('con-barra-movil'\)[^<]*<\/script>/
export function conClaseMovil(html) {
  if (html.includes(CLASE_MOVIL)) return html
  if (CLASE_MOVIL_VIEJA.test(html)) return html.replace(CLASE_MOVIL_VIEJA, () => CLASE_MOVIL)
  return html.replace(/(\n(\s*)<meta name="viewport"[^>]*>)/, (m, linea, sangria) => `${linea}\n${sangria}${CLASE_MOVIL}`)
}

// cartas.html sale de mi-coleccion.html (generar-cartas.mjs): no se toca aquí.
export const PAGINAS = () => readdirSync(RAIZ).filter((f) => f.endsWith('.html') && f !== 'cartas.html')

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let n = 0
  for (const f of PAGINAS()) {
    const ruta = join(RAIZ, f)
    const antes = readFileSync(ruta, 'utf8')
    if (!antes.includes('id="navbar"')) continue
    const despues = conSeccion(conClaseMovil(conHojaMovil(conBarra(antes, f))), f)
    if (despues !== antes) { writeFileSync(ruta, despues); n++ }
  }
  console.log(`barra de abajo al día en ${n} páginas`)
}
