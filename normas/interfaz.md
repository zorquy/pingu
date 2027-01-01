# Interfaz y CSS — normas de PokeDoc

> Capítulo de CLAUDE.md (tanda 1333, I4): CSS y sus escalas, el móvil, botones, pop-ups, barras generadas, service worker, accesibilidad y SEO. Se lee ENTERO antes
> de tocar esta área. Una norma nueva de esta área va aquí; si vale para
> toda la web, en CLAUDE.md.

- **Un nombre de clase COMPUESTO no lo ve ningún barrido** (tanda 498), y
  antes de mudar CSS hay que buscarlo A MANO. `js/medallero.js` escribe
  `class="medalla-chip medalla-${medalla}"`: de ahí se saca «medalla-chip»,
  pero **«medalla-oro» no existe en ninguna parte del código** —se arma en
  ejecución—, así que el barrido de `test-tanda-299.mjs` jura que es de
  /aprender y de nadie más. Y es falso: la pinta un ayudante compartido al
  que la PORTADA llega por `js/guide-card.js`, así que mudarla le habría
  quitado la chapa de medalla a las tarjetas de guía de la portada. Es el
  mismo susto que `.emoji-big` en la 491, y el patrón es siempre el mismo:
  **el barrido dice «esta clase es de una sola pantalla» y miente**. Desde
  la 498 el barrido apunta además el PREFIJO (`medalla-`) y perdona todo lo
  que empiece por él — marca de más, nunca de menos, que es lo que hace
  falta en una guarda: un falso negativo es CSS sin su hoja, un falso
  positivo solo es una clase que no se puede mudar. Pero la regla para
  quien muda es la de arriba: **greparla a mano en el JS**.
- **Un `return` que esconde tres finales distintos es un SILENCIO** (tanda
  510). `/cartas` tenía `if (error || !data?.length) return`, así que si la
  consulta fallaba la página se quedaba con el título «Colecciones» y un
  hueco debajo, sin un solo aviso — y es la página PÚBLICA del catálogo, la
  primera que ve quien llega de fuera. Son tres estados y cada uno dice una
  cosa distinta: **no se ha podido preguntar** (nuestro, se reintenta), **no
  hay nada** (raro, pero es una respuesta) y **hay pero el filtro no deja
  pasar ninguna** (un fallo del filtro). Juntarlos en un `return` convierte
  los tres en «la página está en blanco y no sabrás por qué».
- **Y la guarda de eso mira los NOMBRES, no los enlaces** (tanda 524, que
  es la misma lección por tercera vez). Un barrido recorre las páginas y los
  módulos, saca cada nombre entre comillas angulares de un texto de interfaz
  y exige que exista en otra pantalla. Encontró cuatro más: dos frases de
  Cambios mandando a la pestaña «Cartas» —fuera del menú desde la 447—,
  «Precio de compra» cuando el campo se llama «Lo que pagaste (€)», «la doy»
  cuando es «De esas, doy», y en /admin un «Contar mercados» que se rotula
  «Qué hay de cada mercado». Dos cosas que hacen que el barrido sirva:
  **un destino nombrado en un COMENTARIO no es un destino** (mi-coleccion.html
  explica en tres comentarios por qué «Cartas» salió del menú, y sin
  quitarlos el barrido da por bueno el fallo que busca), y **lo que no es un
  destino va declarado uno por uno** con su motivo — un ejemplo de aviso, un
  mazo de ejemplo, el veredicto de un informe.
- **Una frase que nombra una pestaña afirma que esa pestaña existe** (tanda
  510, y es la de la 447 con el tiempo en contra). El estado vacío de
  /mi-coleccion decía «añádelas desde “Añadir cartas”»… y esa pestaña **la
  borró la tanda 408**, que juntó los dos buscadores en uno. O sea que
  llevaba desde entonces mandando a la gente a un sitio que no existe, en
  la primera pantalla que ve quien se acaba de registrar. El texto no se
  rompe cuando su destino desaparece; un BOTÓN sí. Por eso los tres caminos
  son ahora botones que van: si el destino se borra, el botón se rompe y se
  ve. **Un camino escrito en prosa es un enlace que nadie comprueba.**
- **Los COMENTARIOS DE CSS los baja TODO EL MUNDO** (tanda 489). Aquí no
  hay build step, así que un bloque de veinte líneas explicando el porqué en
  `style.css` o en `components.css` son bytes de la portada — y la portada
  lleva 0,1 KB de margen desde la 436. Me lo comí entero con los comentarios
  de UNA tanda: 169,9 → **170,5**, y la prueba de la 299 lo cantó. El porqué
  largo va a `SCHEMA.md`, que no se descarga; en la hoja se queda un renglón
  que apunta allí. Y lo mismo vale para un TOKEN: `--nav-alto` en `:root`,
  una línea, costaba el último décimo — si solo lo usa una pantalla, el
  número va en su hoja (lo de siempre, pero también para los tokens).
  Y lo mismo con la hoja y el JS de una pantalla que pesa (1528): en Mi
  colección los comentarios eran más de la mitad de lo comprimido (CSS 98 → 53
  KB). Un porqué de varias líneas en esos ficheros va a SCHEMA con
  `herramientas/mudar-porques.mjs` (rama `pruebas`), que comprueba que el
  fichero queda igual para la máquina; en el fichero, una línea. Desde la 1532
  vale para TODO módulo que baje una página (sus `modulepreload`):
  `test-tanda-1532.mjs` los mira todos. Un aviso que tenga que leerse junto al
  código que protege (lo exige una prueba) se queda, declarado en su `QUEDAN`.
- **Una frase de la interfaz es una AFIRMACIÓN sobre lo que hace el
  código** (tanda 447). El estado vacío de /mi-coleccion → Buscar decía
  «busca por nombre, ilustrador o número» y ofrecía «Mitsuhiro Arita» y
  «Pikachu 25» como ejemplos que se pulsan; el buscador cruza contra
  `name_search`, que son los dos nombres y nada más, así que dos de las
  tres sugerencias daban CERO resultados. No salta ningún error: sale una
  pantalla vacía justo después de tocar lo que la web te ofrece. Si
  escribes un texto que promete algo, pruébalo — y si pones ejemplos que se
  pulsan, hay prueba que los pulsa todos.
- **Un botón que escribe en la base cambia YA, confirma después y deshace
  si falla** (tanda 896, R6): el patrón de «Seguir» un hilo, aplicado a
  marcar leído, guardar una guía, «La quiero», el check-in y meter en un
  álbum. No se apaga a esperar: se pinta como queda, y si la base dice que
  no, se vuelve (o se recarga, cuando el estado de verdad es la página
  entera) con su aviso. Un botón nuevo que escriba algo va así.
- **Las cabeceras de las páginas de LISTA en el móvil son una línea**
  (tanda 893, I1 de «Rápida y limpia»): la cabecera lleva `cab-lista`, el
  párrafo `cab-lema` y un trozo de texto que en el móvil sobra, `cab-largo`
  (las tres en `movil.css`, que solo baja el móvil; el PC no cambia). Una
  página de lista nueva lleva lo mismo, y su botón principal a la derecha
  del título, no debajo. Si un control tiene que cambiar de sitio según el
  ancho, se MUEVE el elemento de verdad (con sus manejadores), como el
  select del catálogo en /cartas o los botones de /mis-partidas; no se
  duplica. Y antes de nombrar una clase nueva, grepa el nombre en la hoja
  de esa página: `partidas-fila` ya era la fila de una partida —con su
  borde— y la fila de mandos la pisó sin un solo error (de ahí
  `partidas-mandos`).
- **Dentro de un torneo, la barra de abajo es la del torneo** (tanda 1352,
  PINGU aprobó «Torneos como app»): en el móvil las pestañas de la ficha
  (Hoy · Mesas · Tabla · Info) son la barra fija y la de la web (`.bm`) se
  esconde con `html.torneo-app`; se sale con la flecha de la cabecera de
  detalle. Es la ÚNICA página con su propia barra: otra no se añade sin que
  PINGU la pida. En el PC las mismas pestañas van en una columna estrecha
  (72 px, icono y nombre) porque desde 1.400 px la web lleva su menú lateral
  al lado y dos columnas de menú con nombre se comían la tabla. El elemento es
  uno y lo mueve `js/torneos/pestanas.js` según el ancho.
- **Lo que una página ESCRIBE al abrirse no puede pasar si Chrome solo la
  está preparando** (tanda 985): desde la 985 las listas de `PREPARABLES`
  (`js/precarga.js`) se preparan enteras al tocar su enlace, y una preparada
  que no se abre no debe contar una visita ni gastar nada. El freno está en el
  `fetch` del cliente de Supabase (`js/espera-prerender.js`: lo que no es GET
  espera a `prerenderingchange`); lo que escriba por otro camino (una función
  de Netlify por POST, una petición de pago como el histórico de TCGGO) no
  está cubierto, y su página no va en `PREPARABLES`.
- **Un enlace que navega enseña que navega en el mismo instante** (tanda
  892, R1 de la propuesta «Rápida y limpia»): `js/progreso.js` (por
  `import()` desde app.js) pone la barra de 3 px arriba y atenúa
  `.page-content` al hacer clic en un enlace de la casa que navega (en
  BURBUJA, para que `defaultPrevented` diga la verdad) o al enviar un
  formulario; `style.css` da a `a[class]`, `button` y `[role=button]` su
  `:active`. Un botón nuevo que hace algo SIN navegar (un `fetch`, una
  hoja) no lo cubre: lleva su propio estado de «haciendo» (896). Y para
  probar lo que pasa MIENTRAS llega una página hay que retrasarla con
  `route` y callar tres cosas que se la saltan: el Service Worker
  (`serviceWorkers: 'block'`), la precarga (`navigator.connection.saveData`)
  y el propio `click` de Playwright (`noWaitAfter`); con la navegación
  pendiente `evaluate` no contesta, así que lo apunta la página y lo manda
  con `exposeFunction`. Y `mouse.up` encima de un enlace es un clic.
- **Un valor TRADUCIDO no es una CLAVE de CSS** (tanda 889). La barra de
  /meta escribía `types[0]` de `tcg_cards` en `data-tipo`, y la hoja solo
  tiene regla para «Darkness»: el catálogo guarda «Oscura» (lo engordado en
  español desde la 330), `--tipo-energia` quedaba sin definir y el relleno
  salía TRANSPARENTE, sin error. Un `data-*` que elige una regla lleva el
  valor canónico (`canonizarCarta`) y pasa por la lista de los que tienen
  regla (`TIPOS_CON_BARRA`); lo que no está en la lista no se escribe.
- **Lo que solo baja el MÓVIL entra por `import()` y con su hoja
  inyectada** (tanda 704). La barra inferior (`js/barra-movil.js` +
  `css/movil.css`) se carga desde app.js solo si la pantalla es de móvil,
  y el módulo mete su `<link>`: el escritorio no descarga ni un byte, que
  es lo que mide el presupuesto de la portada. La prueba 299 reconoce el
  marcador `hojaInyectada('css/x.css')` para dar la hoja por cargada;
  si inyectas otra, usa esa función con el literal. Y la navegación del
  móvil son tres niveles: ABAJO la sección (fija, igual en todas las
  páginas), las páginas de la sección en una BURBUJA flotante encima de la
  barra (la de Mi colección, 452, para todas: icono y palabra,
  deslizable; se leen de los desplegables de la barra, no hay segunda
  lista; arriba no va NADA, PINGU: «demasiado espacio»; ni hamburguesa
  ni doble toque, PINGU los descartó), y dentro lo de cada página. La
  burbuja sale solo en las páginas de la lista de la sección, no en una
  ficha; en Mi colección las ajenas van al final de la suya. Una página de detalle dice de qué sección es en
  `SECCION_DE`. Y un enlace del menú puede cubrir varias páginas (1358):
  `HERMANAS` en `js/barra-movil.js` (Mazos = /meta, /mazos, /laboratorio); se
  pregunta con `cubrePagina`, nunca comparando la clave a mano.
- **Lo que el CSS reserva por ancho, el JS lo monta por ancho, no solo al
  cargar** (tanda 1340): la lateral tiene su hueco por `@media (min-width:
  1400px)` desde el primer pintado, y se montaba solo si la ventana ya era ancha
  al abrir. Abierta estrecha y ensanchada después: columna vacía, sin menú y,
  con un torneo en juego, la hamburguesa vieja. `app.js` escucha el `change` de
  la consulta y la monta. Una pieza nueva que dependa del ancho, igual.
- **Una página tiene UNA dirección para Google** (tanda 906). La canónica
  la arma `urlCanonica` (meta-social.js): sin `.html`, en pokedoc.es y solo
  con los parámetros que eligen el contenido (`PARAMETROS_CANONICOS`); la de
  un artículo es `rutaDeArticulo`. Una página fija nueva declara su
  canónica sin `.html` (lo vigila `test-tanda-906.mjs`), y lo que no debe
  salir en Google (entrar, buscar) va en `noindex,follow` y fuera del
  sitemap. Y antes de abrir miles de páginas a Google, mira en Search
  Console cuántas tiene «descubiertas sin indexar»: si la cola ya es
  larga, abrir más la alarga.
- **La imagen de un enlace la dibuja el servidor** (tanda 1201, PINGU: «para
  cualquier enlace… una imagen que tenga que ver con lo que compartes»):
  `meta-social.js` pone `meta.tarjeta` en cada página con datos y de og:image
  `/tarjeta/<ruta>.png?v=<huella>` (`urlDeTarjeta`); la función `tarjeta` la
  vuelve a calcular con `metaDeRuta` y la pinta (`netlify/lib/tarjeta-svg.mjs`,
  resvg + sharp). Una página nueva con datos pone `tarjeta` en su `metaDe*`;
  una fija, su entrada en `netlify/lib/tarjetas-fijas.mjs` y la dirección en su
  HTML. Y resvg-js en Node NO hace caso de `fontBuffers`: las letras van por
  `fontFiles` (escritas en `tmpdir()`), o sale todo en la letra del sistema.
- **Una página no salta al cargar** (tanda 981): se mide con
  `herramientas/medir-saltos.mjs` (rama `pruebas`; CLS en un iPhone, con sesión
  y la base lenta) y `test-tanda-981-pantalla.mjs` exige menos de 0,1 en 20
  páginas. Lo que hace falta: el contenido mide una pantalla (el pie fuera de
  la vista); lo que cambia el dibujo en el móvil está ANTES del primer
  pintado —la clase `con-barra-movil` la pone la cabecera, detrás del
  `viewport` (antes, `matchMedia` cree 980 px), y `css/movil.css` va en la
  cabecera con `media`—; esconder es `visibility`, no `display:none`, si lo
  de debajo se ve; y un bloque que se rellena después tiene su sitio
  reservado o se pinta entero de una vez. Una página nueva con barra pasa
  por `generar-barra-movil.mjs`, que le pone la hoja y la clase.
- **La barra de abajo del móvil se GENERA** (tanda 753): va escrita en las
  36 páginas con barra de arriba, entre `<!-- barra-movil … -->` y
  `<!-- /barra-movil -->`, para estar en el primer pintado y en la
  transición entre páginas (`@view-transition`, solo móvil y sin «menos
  movimiento», en `style.css`). No la edites a mano: si cambias la barra de
  arriba o las secciones, `node generar-barra-movil.mjs && node
  generar-cartas.mjs`; `test-tanda-753-pantalla.mjs` comprueba que el repo
  lleva lo que sale del generador. Y tras tocar los `import` fijos de una
  página (o crear una), `node generar-precargas.mjs` (1315: sus
  `modulepreload`, nunca lo de `import()`; lo vigila `test-tanda-1315`). `js/barra-movil.js` la remata (Cartas →
  Mi colección con cuenta), no la crea.
- **El foco se VE** (tanda 737): el anillo es `--shadow-ring` (2 px de
  `--navy`, macizo; antes era un 3 px al 16 % que sobre blanco no llegaba a
  1,5:1). Un campo con `outline: none` lleva ese anillo en su `:focus`, y
  si la caja de fuera hace de contorno (la de la lupa), el anillo va en la
  caja y el campo de dentro no lleva NINGUNO, o salen dos. Lo vigila
  `test-tanda-737-pantalla.mjs`, que recorre doce páginas con Tab.
- **Una dirección que escribe alguien se mete en `url(…)` SOLO con
  `urlParaCss`** (`js/html.js`, tanda 805). `avatar_url` lo escribe cada
  uno en su fila, y la web lo pintaba dentro de `style="…"` cambiando solo
  la comilla simple: una comilla doble ejecutaba código en su avatar en
  todas las páginas. Lo vigila `test-tanda-805.mjs`. Y una columna nueva de
  `user_profiles` que no deba escribirse uno mismo va en
  `perfil_guarda_columnas` (supabase-migration-seguridad-perfil.sql).
- **El service worker sirve FICHEROS y PÁGINAS desde dos cachés por
  GENERACIÓN** (tandas 897 y 982): un cambio visto en cualquiera no vacía
  nada; `renovar` llena por detrás la generación siguiente preguntando
  fichero a fichero (un 304 no baja nada) y cambia el puntero
  (`pokedoc-estado-1`) de una vez; cada pestaña sigue con la suya (`genDe`,
  por `clientId`/`resultingClientId`). Con ~20 despliegues al día, vaciarlo
  todo era bajarlo todo casi en cada visita. Si añades una caché de cosas de
  la web, o va por generaciones o no es de la web. Solo
  la dirección PELADA de una página se guarda (`esPaginaDeCache`): una
  página nueva que meta-social reescriba por su consulta, o que no deba
  abrirse al momento, va en `SIN_PAGINA`. Desde la 1311 no pregunta fichero a
  fichero: el despliegue escribe `huellas.txt`/`huellas.json`
  (`herramientas/generar-huellas.mjs`, nunca a mano ni en el repo) y lo que
  no casa con su huella no se guarda. Y **`route` de Playwright NO
  llega a lo que pide el worker**: un despliegue se simula escribiendo en
  el sitio servido (`PD_SITIO`) con la fecha del fichero adelantada
  (`utimesSync`), no con `fulfill`.
- **Un cambio de caché que no es de una vez MEZCLA despliegues** (tanda
  910): el service worker borraba llave a llave y una página abierta en
  ese rato bajaba módulos nuevos y viejos («Importing binding name
  'TOPE_CARTAS' is not found»). Desde la 982 el cambio es UNA escritura (el
  puntero de generación), una página que llega de la red durante una
  renovación ya es de la nueva, y lo que se escribe desde una generación
  pasada no se guarda (`test-tanda-982.mjs`). Y si aun así llega una
  mezcla, `js/error-log.js` recarga una vez (`tocaRecargar`); desde la 1386
  también cuando la mezcla se ve por un namespace (`icons.gift is not a
  function`, `datos.firmaDeLineas…`, `ctx.…`) o un módulo borrado llega como
  HTML («is not a valid JavaScript MIME type»). Y un `import()` que se ATRAPA en un `try` pasa
  el error por `recargarSiDesajuste` (1236b): si no, la pantalla pinta el
  «Importing binding name…» y la recarga no salta nunca. Un error de
  import en el panel justo después de un push es esto antes que un export
  que falta: `test-imports` lo distingue en un segundo.
- **Los botones son tres clases, y en pastilla** (tanda 917; pastilla de 44 px desde la 1225, PINGU: «los redondillos ocupan menos»): principal (`.btn-primary`),
  suave (`.btn-secondary`/`.btn-outline`: fondo `--ice`, borde transparente)
  e icono (círculo de 44 px). Un `.link-btn` suelto ya es un botón suave; en
  una frase (`p`, `.subtext`, `td`), un enlace. Un botón nuevo es de una de
  las tres: nada de bordes, subtítulos dentro ni enlaces subrayados sueltos.
  Y una regla global que alcanza media web va con `:where`, o les gana a las
  medidas de cada pantalla sin que nada avise.
- **La letra de los títulos, la marca y las cifras es Outfit; el cuerpo,
  los botones y las chapas, Inter** (tanda 1018, B2 de «PokeDoc como app»):
  `--font-display` y `--font-marca` en `style.css`, servidas desde
  `assets/fonts/` (variable, solo latín). Un título nuevo pide el token; un
  botón no pide letra (hereda). Fredoka ya no existe (1156): lo que se dibuja
  en un lienzo también va en Outfit. **Y cada sección tiene su color** (`--acento` /
  `--acento-texto`, por `data-seccion` en `<html>`, que escribe
  `generar-barra-movil.mjs`): la barra de abajo, la burbuja, la lateral y
  `.btn-primary` lo llevan solos. Un color nuevo va en los DOS temas con sus
  dos medidas de contraste (SCHEMA 1018) y `test-tanda-1018.mjs` lo mide.
  La burbuja flotante del móvil SE QUEDA (PINGU, 2026-10-26: «lo único que
  no me gusta es que me cambies la burbuja»): no la muevas arriba.
  En oscuro, el acento por defecto (Inicio, auth, ajustes) es `--navy`, el
  azul claro, con texto oscuro (1024, PINGU: el marino «parece
  deshabilitada»); y el cajón de Inicio en la lateral no repite la portada
  (`paginasDe`): la burbuja del móvil sí la lleva. La página activa dentro del
  cajón de la lateral también va en `--acento` (1025), no en `--navy`.
- **Las listas se parecen** (tanda 1359, «Igualar la web», PINGU: «me gusta
  como está la web, solo te hace falta igualarlo»): lo PUESTO (chip, pestaña,
  rango, segmento) va en `--acento` con `--acento-texto`, nunca en
  `--navy-solid` escrito a mano; una fila de chips que se desliza va en
  `FILAS` de `js/filas-deslizan.js` (se desvanece por donde sigue, nunca un
  chip cortado); los filtros de una lista larga en el móvil van pegados a 70 px
  y a 0 con `bm-escondidas` (movil.css, como `.glosario-mandos`); y en el PC el
  aire bajo la barra es el de `.page-content` (24 px): una página no se pone
  el suyo. Y una propuesta de interfaz se enseña con CAPTURAS REALES de la
  página con el cambio puesto, contando que no falte ningún mando (PINGU: «las
  capturas no son reales porque me estás quitando un montón de filtros»).
- **Una fila de pestañas que junta páginas lleva sus ICONOS** (tanda 1366,
  PINGU: «se pierden los iconos que tenía en la burbuja»): `.seg-iconos`
  (components.css), «como la burbuja»: en el móvil, iconos y la puesta con su
  nombre; en el PC, icono y nombre. Cada botón lleva `span.seg-ico` (el hueco
  de 18 px reservado desde el primer pintado: el dibujo llega después y no
  mueve nada) y `span.seg-txt`; fuera de Mi colección el dibujo es
  `data-seg-icono` con un nombre de js/icons.js, que pinta
  `js/pestanas-iconos.js`. Lo llevan Cartas, Mazos y Partidas; una fila nueva
  de ese tipo, igual, y con el icono que tenía en la burbuja.
- **Un enlace que se ESTIRA a toda su tarjeta (`::after` con `inset: 0`) no
  se encoge al pulsar** (tanda 1367, PINGU: «si clicas en el banner no hace
  nada»): `a[class]:active { transform: scale(.97) }` de style.css convierte al
  enlace en la caja de su `::after` en cuanto se aprieta, la zona pulsable se
  reduce al nombre y el clic que se suelta en la tarjeta cae fuera. Sin error y
  solo con el ratón de verdad (un `click()` de prueba no aprieta). El que estire
  su enlace le quita el `transform` en `:active` con un selector que pese más
  que `a[class]:active` (`.portada-evento .pe-nombre:active`), y su prueba
  pulsa la tarjeta lejos del nombre con `delay`.
- **En el móvil nada flota sobre el contenido salvo la barra y la burbuja**
  (tanda 1023, regla 1 de «PokeDoc como app»): un botón «siempre a mano»
  va en la cabecera o pegado bajo las pestañas, no fijo sobre las
  tarjetas (el rosa del foro y la barra de Guardar del constructor ya se
  fueron). Lo vigila `test-tanda-1023-pantalla.mjs`: 34 páginas con los
  fixtures de `pruebas/fixtures-app.mjs`, como mucho dos fijos abajo y
  nada pulsable tapado al final. Una página nueva de lista va en su
  lista. Y una página de detalle (fuera de la lista de su sección) lleva
  `data-detalle` del generador: cabecera de app (1019) y transición
  deslizante (1023) solas. **La única excepción es el Modo evento de Deseos
  y cambios** (1041, PINGU: «como teníamos antes lo de escribir en el
  foro»): una burbuja encima de la de Mi colección, con un hueco al final de
  la lista, y la prueba la nombra (`EXCEPCION`). Otra no se añade sin que
  PINGU la pida.
- **Un pop-up va CENTRADO, con tope de alto, y se desliza su cuerpo**
  (tanda 1045, PINGU: «los pop-ups me gustan que estén centrados»): en el PC
  `inset: 0; margin: auto` y `max-height` (nunca `none`: un `dialog` es
  `fit-content` y sin tope crece más que la pantalla, y entonces la rueda
  mueve la página de detrás); el cuerpo con `overflow-y: auto` y
  `overscroll-behavior: contain`, y la página quieta con
  `html:has(.x[open]) { overflow: hidden }`. En el móvil, hoja desde abajo.
  Un panel al lado que no tapa la rejilla (filtros, ficha de producto) no es
  un pop-up. Mira `.cp-dialogo` o `.ficha-rapida`.
- **La web va en una columna de 1.160 px, y solo las rejillas de cartas
  crecen** (tanda 1161, PINGU eligió lo recomendado): desde 1.800 px de
  ventana, `.mc-pagina` sube a 1.440 (6 → 8 cartas por fila) salvo con el
  Panel a la vista. Lo que se lee (portada, foro, guías, noticias, perfiles) se
  queda en su columna. Una pantalla nueva que sea una rejilla de cartas fuera de
  Mi colección lleva la misma regla.
- **Lo que mide la pantalla con el teclado va por `altoDeHilo`** (tanda 1604, la caja de
  escribir de Mensajes): con el teclado, la ventana visual y lo que hay DENTRO de ella
  (`rectTop - offsetTop`), nunca sumando `scrollY`, que es lo que iOS desplaza la página;
  sin teclado, también `100svh` (una sonda fija), porque iOS deja `innerHeight` corto un
  rato tras cerrarlo. Una pantalla nueva que se mida contra el teclado hace lo mismo.
- **El hueco de abajo es `var(--seguro-abajo)`, nunca `env(safe-area-inset-bottom)`
  a pelo** (tanda 1135): iOS a veces lo deja con el alto del teclado y la barra
  de abajo crecía hasta media pantalla con la burbuja flotando. El token lleva
  tope (48 px) y lo vigila `test-tanda-1135.mjs`.
- **Los tamaños de letra salen de la escala** (`--t-2xs`…`--t-3xl` en
  `:root`, tanda 305), nunca un número suelto — ni en las hojas ni en un
  `style="font-size:…"`. Si te hace falta uno que no está, casi siempre
  es que el sitio pide otro paso: mételo en `:root`. La única excepción
  es un avatar pintado a un tamaño concreto, donde la inicial crece con
  el diámetro del círculo y no con la escala.
- **El espaciado sale de la escala** (`--e-xs`…`--e-2xl` en `:root`,
  tanda 310) y **nunca es impar**: los 3, 5, 7 y 9 px eran «medio pasos»
  elegidos a ojo, igual que lo eran los tamaños de letra. Desde la 311 la
  regla tiene dos tramos: **hasta 32 px un número es un PASO** y tiene
  que ser uno de los seis (4, 8, 12, 16, 24, 32 — más 1 y 2 para un
  borde); **por encima ya no es un paso, es una MEDIDA** (el hueco de un
  avatar, el sitio de la flecha de un desplegable) y solo se le pide que
  siga en la retícula de 4.
- **El rojo de peligro sale de un token** (tanda 311) y hay TRES, porque
  no es lo mismo un rojo que se lee que un rojo que lleva texto encima:
  `--danger` para texto y bordes, `--danger-bg` para el fondo suave de un
  aviso, y `--danger-solid` para el rojo que va de FONDO con blanco
  encima. Este último **no se aclara en el tema oscuro a propósito**: si
  se aclarara, el blanco de encima se quedaría en 2,4 de contraste. Las
  únicas paletas con rojo a mano son las dos de IDENTIDAD —los `--rt-*`
  del editor y `COLORES_AVATAR`— y están declaradas como excepción en
  `test-tanda-311.mjs`.
- **El blanco que va ENCIMA de un color es `--blanco-fijo`, no
  `--white`** (tanda 315). `--white` es la SUPERFICIE de la página y en
  oscuro vale `#182430`: «ordenar» un `#fff` a `var(--white)` deja letra
  oscura sobre fondo azul y **no da error en ninguna parte**. Con él,
  `--danger-solid` y los tres azules sólidos (`--navy-solid`,
  `--navy-solid-dark`, `--navy-solid-light`) forman la familia de los que
  **no se redefinen en el tema oscuro a propósito**, porque llevan blanco
  encima. Los seis degradados de tarjeta son `--arte-*` y viven SOLO en
  `style.css` — estaban escritos dos veces, en `components.css` y en
  `torneos.css`.
- **Un token que existe no se pide con respaldo** (tandas 310 y 315): un
  `var(--x, valor)` existía porque `--x` no existía, y mientras los dos
  conviven dicen cosas distintas y gana el que nadie ha tocado. La
  excepción son los que pone el JavaScript en un `style=` (`--chapa`,
  `--galon`, `--i`), donde el respaldo ES el valor por defecto.
- **Lo que se pulsa mide 44 px** (tanda 312), y el tamaño se da con
  `min-width`/`min-height` — nunca engordando el `padding`, que cambiaría
  el dibujo. **El ANCHO solo se le pide a lo que es un icono y nada
  más**: un control con texto mide lo que mide su palabra y estirarlo
  sería un área invisible pisando al de al lado; a ese se le pide alto.
  La barra de arriba va para todo el mundo; los controles densos (chips,
  pestañas, el guardar de una tarjeta, los enlaces del pie) van tras
  `pointer: coarse`. Tres excepciones, declaradas en
  `test-tanda-312.mjs` y admitidas por la WCAG: un enlace EN LÍNEA dentro
  de una frase, un enlace que repite un destino que ya cubre una caja
  mayor, y una lista compacta que cumple la regla de separación.
- **Lo que se borra al terminar una animación necesita un temporizador
  detrás** (tanda 313). Con «menos movimiento» puesto la animación no
  corre, así que `animationend` NO SE DISPARA y el elemento no se borra
  nunca — le pasaba al globo de «+puntos» del curso, que se apilaba toda
  la partida. Lo mismo con la pestaña en segundo plano.
- **Todo lo que anima respeta `prefers-reduced-motion`** (tanda 313), sin
  excepciones: `test-tanda-313.mjs` recorre las hojas y por cada selector
  que anima busca quién lo apaga.
- **Toda imagen tiene su hueco reservado** antes de que llegue, por
  cualquiera de las tres vías: los atributos `width`+`height`, un
  `aspect-ratio`, o un alto fijo —suyo o del padre—. Para las que sube
  alguien y no se sabe cuánto miden, la proporción se guarda AL SUBIRLA
  (`image_ratio` en el JSON del bloque, tanda 313): inventarse una por
  defecto recortaría o deformaría lo que ya hay.
- **Las páginas `noindex` no necesitan `meta description`** y las
  indexables sí. Son cosas distintas: contar «páginas sin descripción»
  sin mirar el `robots` da un número que no significa nada.
- **Nada se pisa, ni con textos largos** (tanda 1233, PINGU: «pisotones entre
  objetos»): `test-tanda-1233-pantalla.mjs` alarga los textos y falla si dos
  cosas pintadas se montan o dos cajas con borde quedan pegadas. Una línea con
  `nowrap` lleva su salida (`ellipsis` o que pueda partirse), una caja que
  estira su lista no la aplasta (`min-height: 0` con filas de contenido) y lo
  que se monta A PROPÓSITO va con margen negativo o posicionado. Una página
  nueva de lista entra en sus `RUTAS`.
- **Una tarjeta se mide a SÍ MISMA, no a la ventana** (tanda 316). Con la
  ventana en 960 px la misma tarjeta de guía mide 264 px en la portada y
  432 en /aprender; con la ventana en 600, 552. «Pantalla más grande»
  puede significar «tarjeta más pequeña», así que un `@media` es la
  herramienta equivocada: lo que responde al ancho de su caja va con
  `container-type: inline-size` + `@container`.
- **Miles de páginas casi vacías hunden el dominio, no lo suben** (tanda
  322). Es contenido escaso generado en masa, y castiga al sitio entero y
  no solo a esas páginas. Antes de generar una página por fila de una
  tabla, contesta qué tiene esa página que no tenga la de al lado — y si
  la respuesta no existe todavía, esa página nace en `noindex`.
- **Un `display` suelto en un `<dialog>` lo deja A LA VISTA SIEMPRE**
  (tanda 473). Lo que esconde un diálogo cerrado es una regla del
  NAVEGADOR —`dialog:not([open]) { display: none }`—, así que un
  `display: flex` en el selector a secas la pisa y el panel no se cierra
  nunca. No da ningún error y en una captura puede no notarse. Va siempre
  en `[open]`, y lo prueba una comprobación de que al cerrar deja de
  verse — no de que el atributo `open` sea false, que sí lo era.
- **Un hijo de flex CEDE antes de desbordar** (tanda 320), y por eso una
  barra que no cabe no da ningún síntoma que cante: `.nav-logo` se
  encogía de 126 px a 44 y «PokeDoc» se amontonaba encima de su icono.
  `min-width` NO lo evita —ese es el mínimo de la caja, y lo que se pasa
  de rosca es el REPARTO—; lo evita `flex-shrink: 0`. Corolario: **un
  punto de corte elegido a ojo es una afirmación sobre un ancho que
  nadie ha medido**. Los tres de la barra de arriba estaban cortos (860
  donde hacían falta 1.074, y 479 donde hacían falta 599) y llevaban
  meses así. Mide el ancho que pide la barra; no mires la pantalla.
- **`text-overflow: ellipsis` no hace nada sobre un contenedor flex**
  (tanda 320): el texto necesita SU propia caja con `min-width: 0`. Sin
  ella el nombre se corta a hachazo («Pachanga de inauguraci») y parece
  un fallo en vez de un recorte.
- **Un dato opcional se recibe con el valor que NO afirma nada** (tanda
  319). La tarjeta de guía tomaba `progreso = {}` por defecto, así que
  la portada —que no se lo pasaba— pintaba la barra a cero y decía «Sin
  empezar» debajo de una guía leída entera. Hay TRES estados, no dos:
  `null` = no se sabe (no se pinta), `{}` = se sabe y no hay nada, y la
  fila = lo que ponga. Un defecto que convierte «no me lo han dado» en
  «me han dado cero» miente en la pantalla que no se lo pasa, y **no da
  error en ninguna parte**.
- **`auto-fit` no pliega una pista que alguien CRUZA** (tanda 316). En
  /torneos las pestañas de grupo iban con `grid-column: 1 / -1` dentro de
  la misma rejilla, así que las tres pistas contaban como ocupadas y
  cambiar `auto-fill` por `auto-fit` no hacía absolutamente nada. Lo que
  se reparte una fila necesita su propia caja.
- **Sacar CSS de `components.css` es mudar DEPENDENCIAS, no reglas**
  (tanda 316). El barrido de la 299 sigue los imports, así que una
  página «usa» una clase por importar el módulo que la pinta, aunque no
  la pinte nunca: `index.html` arrastraba las clases de `.guide-card`
  solo por importar `js/guide-card.js`, y `guia.html` llegaba al selector
  de emoji a través de `js/block-editor.js`. Si el CSS se va, el código
  que lo pinta se va con él. Y **una sección de CSS no es una unidad de
  mudanza**: `.link-btn` y `.foro-etiqueta` viajaron pegadas a la sección
  de al lado y dejaron sin estilo a media web.
- **El pie va en el HTML de las 22 páginas que lo tienen** (tanda 312),
  no montado desde JavaScript: esos enlaces tienen que estar aunque el JS
  no llegue, y son los que recorre Google. Si tocas el pie, tócalo en las
  22 — la prueba las cuenta. Desde la 1486 (PINGU: «hay demasiadas cosas… X e Instagram
  deberían ser… unos iconos») son 51, todos iguales: la marca con los iconos
  redondos de X e Instagram (con `aria-label`), las cuatro secciones del menú
  con cuatro enlaces cada una y abajo lo legal, en línea y sin puntos (los
  enlaces legales son texto corrido: si pasan a `flex` dejan de serlo y la
  prueba del dedo los mide). Un enlace nuevo entra en lugar de otro.
- **Un control que se pulsa no se pinta con `--text-dim`** (tanda 311).
  Ese gris da 2,35 y es para un metadato de refilón: una fecha, un «hace
  2 h». Un botón hay que poder leerlo — `--text-mid`. La excepción es un
  control DESACTIVADO, donde el gris apagado es justo el mensaje.
- **El panel de juego es el ESCENARIO, no el decorado** (tanda 1404, PINGU:
  «dale con lo recomendado»). De la 1390 a la 1403 Jugar fue llenándose de
  paneles violeta oscuro, cada uno con sus colores a mano (232 en
  `torneos.css`, más que en `style.css`), botones de recreativa con sombra 3D
  y brillos dorados; en el tema claro quedaban islas negras, y nadie lo vio
  porque todo se probó en oscuro. La regla: **oscuro solo para el momento de
  juego** —el cara a cara, la cabecera del torneo, «Tu combate», las
  pantallas que salen y se van (entrada, celebración, campeón) y las piezas
  que ya eran escenario (vitrina, mazo póster, Resumen de partidas)—; **lo de
  alrededor, con las tarjetas, botones y colores del tema** (espera, entre
  rondas, la sala, el cartel, avisos, chips, Victoria/Derrota). Sus colores
  son fichas: `--juego-*` y `--juego-panel` en `style.css`, el molde
  `.panel-juego` y su apartado en /admin → Guía de estilo. Un color nuevo de
  panel entra como ficha, no a mano; y **una pantalla nueva de Jugar se mira
  en los DOS temas antes del commit**. El verde que va de fondo con blanco
  encima es `--success-solid` (como `--danger-solid`): `--success` se aclara
  en oscuro y el blanco de encima dejaría de leerse.
- **Los bordes también tienen escala** (tanda 309): un CONTORNO es de
  `1px` o de `2px`, y nada más. Un lado suelto (`border-left: 3px`) es una
  barra de cita, no un contorno; y hay dos sitios donde un `border` dibuja
  una figura (la lupa del buscador, el canto de una carta) que van
  declarados como excepción en la prueba. Las tarjetas, todas a 1px.
- **La mascota es 3D y se pide con un hueco, nunca con una `<img>`** (tanda
  1389, PINGU: «prefiero que tarde más en cargar y que salga la mascota»).
  Una pantalla nueva con mascota escribe `<span class="… mascota-3d"
  data-mascota="<gesto>">` (los gestos, en `ANIM` de `js/mascota-modelo.js`;
  `data-vacio` para el buzón vacío, `data-sin-globo` si ya hay un bocadillo
  cerca) y `js/app.js` lo ve y baja `js/mascota.js`, que monta todos los
  huecos con UN motor (`js/vendor/three.min.js`, fuera del presupuesto de la
  portada). No se enseña el dibujo antes: solo si el 3D no puede. El hueco
  guarda el sitio del dibujo de antes (`aspect-ratio: 523/791`), así que su
  ancho lo pone la hoja de esa pantalla. Un momento suelto (sale y se va) es
  `mascotaMomento(ancla, gesto)`. «Sin mascota» y «Quieta» viven en
  `pd-mascota` (Ajustes › Apariencia) y «menos movimiento» cuenta como Quieta.
- **La mascota necesita aire arriba** (tanda 1396, PINGU: «se le corta el
  gorro… siempre»). El lienzo es cuadrado y la cámara de `arrancarMotor`
  (`js/mascota.js`) deja ~13 % libre sobre la gorra en reposo: los gestos la
  suben (saltar, saludar, lanzarla en «sorpresa») y sin ese aire se salía.
  Si se acerca la cámara o un gesto nuevo sube la gorra, se vuelve a medir con
  `test-tanda-1396-pantalla.mjs`. Lo que vuela (confeti, zetas, corazones)
  sí puede irse por arriba. Y un hueco nuevo no lleva `overflow: hidden` en
  sus padres: la prueba mira que nada recorte el lienzo.
- **Un «⋯» hecho con `<details>` se cierra solo** (tanda 1400, PINGU: «en
  editar, esta pestaña no se cierra y entorpece»). El navegador no cierra un
  `<details>` al pulsar lo de dentro: el del foro se quedaba encima del editor
  al pulsar Editar. Un menú así se cierra al elegir una opción, al tocar
  fuera, con Esc (y el foco vuelve al «⋯») y al abrir otro igual; en el foro
  lo hace `atarMenusDelForo` (`js/tema.js`), un solo escuchador en el
  documento. Un «⋯» nuevo hace lo mismo.
- **Para moverse, cada cosa con su dibujo** (tanda 1514, PINGU: «facilitar la
  navegación, que sea más visual añadiendo iconos»). Una fila de pestañas o
  chips que cambia de vista lleva su icono: `.seg-iconos` (1366) si el nombre
  puede esconderse en el móvil, `.seg-ico-chico` si no; desde el HTML con
  `data-seg-icono` (lo pinta `pestanas-iconos.js`) y desde JS con
  `icons[…](16)`. Un dato suelto (tema, nivel, minutos, curso, fecha) va con
  `datoHtml` (el nivel, con `barrasDeNivel`); el título de un tramo, con
  `.tramo-ico`; unas migas, con `migasHtml` o, si están en el HTML, las viste
  `vestirMigas`; una sala nueva del foro, en `SALAS` de `js/foro-salas.js` si
  ninguna palabra la casa. Antes de un dibujo nuevo, /admin → Guía de estilo,
  «Iconos para moverse». Y se mide a 360: una pestaña con icono que parta su
  nombre la parte en TODAS (torneos.css, la 1514).
- **Un hijo `flex: 1` dentro de algo de alto automático es CERO en Safari**
  (tanda 1520, con la captura del iPhone de PINGU: las hojas de los botones de
  filtro salían vacías). `flex: 1` es base 0 %: Chromium lo resuelve por el
  contenido y la prueba pasaba; Safari no. En una hoja o un desplegable que mide
  lo que su contenido (`height: auto`, `fit-content`), el cuerpo va en
  `flex: 0 1 auto` con `min-height: 0`; y para que una hoja modal mida lo suyo,
  se apoya en un borde (`top: auto; bottom: 0`), nunca `fit-content`.
- **Un menú dentro de una tarjeta que recorta no se ve** (tanda 1511, PINGU:
  «se abre hacia arriba, pero no se ve»). La fila `.tf` de /torneos lleva
  `overflow: hidden` para su banner, y el «⋯» salía cortado. Si una tarjeta
  recorta y lleva un desplegable, con él abierto deja de recortar
  (`:has(.x[open]) { overflow: visible; z-index }`, y lo que recortaba lleva
  sus propias esquinas). Un menú va hacia abajo y solo sube si abajo no cabe
  (lo decide quien lo abre al medir): arriba siempre se metía bajo la barra
  de filtros. `test-tanda-1511-pantalla.mjs` mira qué hay encima de cada
  esquina del menú.
- **Un momento que se celebra es una pantalla, y tiene UN molde**
  (tanda 1399, PINGU: «las pantallas que celebran… también me gusta»):
  `celebrarMomento` de `js/celebrar-momento.js` (la mascota, una insignia, la
  ceja, el título grande, dos cifras y «Seguir»), con su hoja
  `css/celebra.css`. Se pide por `import()` en el momento: ni el módulo ni la
  hoja van en la portada. Cada momento lleva su `llave` y sale UNA vez por
  navegador; lo que no debe tapar nada (la expansión completa, con el
  Deshacer debajo) va con `modal: false`. Subir de nivel, las rachas de 7, 30
  y 100 días y la expansión completa ya pasan por ahí; un momento nuevo
  también, no con otro toast ni otra caja.
- **Un color por TIPO de torneo, y el color dice «qué es», no «qué hacer»**
  (tanda 1462, PINGU: «cada pastilla como online, en persona… debería tener un
  color distintivo»): online azul, en persona verde, liga violeta, oficial oro,
  se repite rosa y en juego rojo que late. Son fichas de `style.css`
  (`--tipo-*`, en los DOS temas) y una sola pieza, `chapaTipoHtml` de
  `js/chapa-tipo.js` (`.chapa-tipo` en components.css, el color por
  `data-tipo-torneo`, que no es `data-tipo`: ese ya lo usan los avisos y
  /admin). Siempre con icono y texto: quien no distingue el verde del azul lee
  igual. Lo que se pulsa sigue siendo `--acento`. Un tipo nuevo entra en
  `TIPOS_DE_TORNEO` y en las dos fichas; no se pinta a mano.
- **La franja del teléfono va del color de la cabecera, y el arranque del
  iPhone se GENERA** (tanda 1502, PINGU eligió lo recomendado de «PokeDoc, más
  app en el móvil»). Cada página lleva DOS `theme-color` (blanco en claro,
  `#0b1219` en oscuro, con su `media`), y `seguirElTema` (js/barra-movil.js)
  los pone al tema elegido en la web y los sigue al cambiarlo: si cambias el
  fondo de `.navbar`, cambia `COLOR_DE_FRANJA` y las dos etiquetas. Una página
  nueva que se abra como app (`apple-mobile-web-app-capable`) pasa por `node
  herramientas/generar-arranque.mjs`, que pinta las imágenes de arranque (una
  por tamaño de iPhone, a 128 colores: a color verdadero eran 2,6 MB cada una)
  y escribe sus `<link>` entre `<!-- arranque -->` y `<!-- /arranque -->`; no
  se tocan a mano (lo vigila `test-tanda-1502-pantalla.mjs`). La sección puesta
  de la barra de abajo lleva su pastilla (`movil.css`), no solo su color.
- **En el iPhone instalado se vuelve con el dedo** (tanda 1530): desde el borde
  izquierdo, `js/volver-con-dedo.js` (solo con `navigator.standalone`). Lo que
  tenga su propio gesto de lado y no sea una fila que se desliza lleva
  `data-sin-volver`; y un gesto que mueva la página mide con el ancho de cuando
  EMPEZÓ, no con el de ahora (lo desplazado ensancha la vista).
- **En el iPhone instalado la página no se pellizca** (tanda 1545):
  `js/sin-zoom.js` cancela `gesturestart` y compañía y pone `html.sin-zoom`
  (`touch-action: pan-x pan-y`). Un pellizco propio (como las columnas de Mi
  colección) va por `touchmove` con `preventDefault`, nunca por los eventos de
  gesto; y en Safari se deja ampliar.
- **Toda hoja de abajo se cierra arrastrando** (tanda 1505, PINGU eligió lo
  recomendado de «Más app, segunda tanda»). Además de `HOJAS`,
  `js/hoja-arrastre.js` trata como hoja cualquier `dialog` abierto que en el
  móvil esté pegado abajo, a lo ancho y con aire arriba (`esHojaDeAbajo`): una
  hoja nueva no hay que apuntarla. La que no deba cerrarse así (pantalla
  entera, un momento que se celebra, el escáner) va en `NO_SE_ARRASTRAN` o
  lleva `data-sin-arrastre` en el propio diálogo.
- **Mantener el dedo en una sección de la barra de abajo saca sus atajos**
  (tanda 1507): `montarAtajosDeSeccion` (js/barra-movil.js, medio segundo
  quieto; el toque que suelta no navega) baja `js/atajos-barra.js`. Los
  atajos son `ATAJOS` por el nombre que se lee en la barra, y solo
  direcciones que existen (lo comprueba `test-tanda-1507-pantalla.mjs`); lo
  que pide cuenta lleva `cuenta: true` y sin ella no sale. Una sección nueva
  de la barra lleva sus atajos ahí.
- **Un aviso sale por ENCIMA de todo, también dentro de una hoja** (tanda
  1525b): `.toast-container` es un `popover` y cuelga del diálogo modal de
  arriba (el último), no del primero. Un `position: fixed` dentro de un
  diálogo que se desplaza lo recorta el iPhone por el borde del diálogo (y
  Chromium no, así que la prueba de siempre no lo ve). Lo que tenga que flotar
  sobre una hoja (un aviso, un globo) va en la capa de encima, no `fixed` a
  secas dentro de ella.
- **Se pinta una vez: lo que se repinta, sin tirar** (tanda 1525, PINGU: «el
  panel carga el gráfico y todas las cartas y después hace como otra carga»).
  Repintar con `innerHTML` tira y rehace (las fotos parpadean, una gráfica
  vuelve a su esqueleto): una zona que se repinta al llegar datos va con
  `ponerHtml` de `js/pintar-sin-tirar.js`, con sus oyentes por delegación (los
  nodos que se quedan los conservan); lo que se engancha a un nodo concreto
  (la lectura de la gráfica) se salta si el HTML es el mismo, sin `ponerHtml`.
  Un esqueleto mide lo MISMO que lo de verdad: las mismas piezas (cabecera con
  «Ver todas», líneas de texto transparentes con `.mc-esq-txt`) y en su sitio
  (una regla por id le gana a una por clase). Lo que el JS añade tarde (una
  clase de forma como `ficha-movil`, una barra, una línea de precio) va en la
  cabecera o con su hueco reservado desde el primer pintado; lo que depende de
  algo por saber (si tienes la carta) se esconde con `visibility` hasta
  saberlo. Se mide con `herramientas/medir-recargas.mjs` (rama `pruebas`:
  repintados, fotos otra vez y CLS, primera visita y vuelta).
  Y lo que llega tarde no empuja lo que ya se ve (1526): una tarjeta que sale
  o no según los datos (Cambios del perfil) no lleva `hidden` en el HTML, se
  esconde vacía por CSS (`:empty`) y entra en lo guardado de la página, así que
  al volver ya está; el esqueleto de algo que puede no existir (Expansiones con
  la colección vacía) no se pone, y el aviso de «no hay nada» va en el sitio del
  esqueleto que sustituye (el titular de /noticias), no debajo; y lo que el JS
  sabría por la dirección o por lo guardado (un mazo nuevo en el constructor)
  lo pone un `<script>` en el HTML. Una zona arreglada entra en `PAGINAS` de
  `test-tanda-1526-pantalla.mjs`, que mira CLS < 0,1 la primera vez y al volver
  y que esa zona no se tire al volver. Y lo que espera a que una zona se
  repinte escucha `pd-pintado`, no solo sus mutaciones: con `ponerHtml`, una zona
  que llega igual no muta (el punto de lo guardado no se apagaba, la 984).
- **Lo que se espera se dibuja, no se escribe** (tanda 1508): mientras llega
  algo, `esqueletoFilas(n)` de `js/html.js` (filas `.skeleton` de 44 px con
  su «Cargando» para el lector de pantalla), nunca un «Cargando…» suelto. Lo
  vigila `test-tanda-1508-pantalla.mjs`; un texto que luego cambia a otro
  aviso (el de Google Play en Ajustes) o un botón de «cargar más» no son
  esperas. Y el bloque de «menos movimiento» va en varias líneas, con su `}`
  solo al final: el barrido de la 313 no ve la versión de una línea.
- **Nada de `ctx.filter` en un lienzo** (tanda 1578): Safari (el iPhone) no lo
  aplica y no avisa. La historia de 1080×1920 (`historiaDe`) ponía de fondo la
  imagen ampliada con `blur()`, y en el iPhone salía NÍTIDA: otra copia
  recortada detrás de la imagen. Para desenfocar, `desenfocado()` de
  `js/compartir-hoja.js` (encoger y ampliar con suavizado); para oscurecer, un
  `fillRect` semitransparente encima. Lo vigila `test-tanda-1578-pantalla.mjs`,
  que apaga `filter` como Safari.

- **En el PC, lo que se juega se ve en grande** (tanda 1589, PINGU: «en el ordenador
  debería tener una interfaz más grande»). Un reto o un curso nuevo lleva su bloque
  `@media (min-width: 1100px)`: la imagen grande a la izquierda y las respuestas al lado;
  si se elige entre opciones, que respondan al 1, 2, 3… (`js/retos-teclas.js` en los
  retos; en los cursos, el `keydown` de curso.js). En el móvil, una columna.

- **La app de Android e iPhone es la web** (tanda 1616): `app-nativa/` (Capacitor) abre
  pokedoc.es tal cual, así que todo cambio de la web sale en la app sin tocarla. Lo que la web
  hace distinto SOLO dentro va en `js/app-nativa.js`, que app.js baja únicamente si hay
  `window.Capacitor`; los plugins se llaman por `window.Capacitor.Plugins.X`, sin importar nada
  (la web sigue sin compilar). Tres cosas que cuidar al tocar la web: (1) una hoja o pop-up nuevo
  tiene que cerrarse con el «atrás» de Android: que sea `<dialog>` o lleve `aria-modal="true"`
  y se cierre con Escape (o con un botón `[data-cerrar]` / `aria-label="Cerrar…"`); (2) Google
  NO deja entrar dentro de una vista web: todo `signInWithOAuth` nuevo pasa por
  `entrarConGoogleEnLaApp` cuando `enLaApp()`; (3) lo que solo sirve en el navegador (instalar,
  pasos de Safari) mira `estaInstalada`, que ya cuenta la app.
  Desde la 1617 la app tiene además su MODO APP: `css/app-nativa.css` (solo `html.en-app`) y
  la cabecera de cada página lo detecta ANTES de pintar (CLASE_MOVIL). Al tocar la web: (4) la
  barra de arriba, la de pestañas y la burbuja llevan `view-transition-name` en la app: no les
  pongas otro; (5) una descarga nueva (`<a download>` con blob) o un `navigator.share` ya van
  solos a la hoja del sistema en la app, no hace falta nada más; (6) un cambio en CLASE_MOVIL
  lleva `node generar-barra-movil.mjs` y `node generar-cartas.mjs`, y nada de `<` dentro del
  script (rompe `CLASE_MOVIL_VIEJA`): `\x3c`.
  Desde la 1618 la WEB VA DENTRO DE LA APP y se sirve como pokedoc.es: (7) una dirección nueva
  con nombre (/algo/:x) va en netlify.toml como siempre: la app la saca de ahí
  (rutas-netlify.mjs), no hay otra lista; (8) una función nueva que se pida por GET desde una
  <img> con ruta propia (como /sprite/) va también en `montarFotosEnIOS` de app-nativa.js, o en el
  iPhone no carga; (9) una carpeta nueva de assets que ninguna página use (imágenes para redes,
  correos) va a `FUERA` de empaquetar.mjs y a `NO_VA_DENTRO` de app-actualizar.js, o engorda la app.
  (10, tanda 1623) CADA PANTALLA ES UNA PÁGINA: lo que se monta en app-nativa.js corre en cada
  cambio de pantalla y muere al siguiente. Lo que sea «al abrir la app» se apunta en sessionStorage,
  y lo que tarde (una descarga) tiene que poder seguir en la pantalla de después.
  (11, 1624) En la app las barras no se esconden: solo la burbuja, con `app-bajando` (en la web,
  `bm-escondidas`). Un `<dialog>` nuevo sale solo con movimiento al cerrarlo; si se cierra con su
  propia animación, que no use `transition` en `transform`. (12, 1626) Lo que tenga que estar antes
  de la primera petición de la página va en `js/app-temprano.js`, no en app-nativa.js, que llega
  tarde.
  (13, 1628) EN LA APP CADA PANTALLA ES UN IFRAME que sigue vivo cuando no se ve (`js/app-marco.js`).
  Al escribir una página: (a) nada de `window.top` ni de contar con que «al irse se limpia»: si se
  toca un enlace, la página se queda; un botón que se apaga antes de un `location.href` se queda
  apagado al volver; (b) lo que se repite solo (temporizadores, sondeos) mira `document.hidden`; (c)
  lo que cuente una visita espera a `prerenderingchange`, como en Chrome (985); (d) los márgenes de
  la pantalla, con `var(--sa-top, env(safe-area-inset-top, 0px))`, que en un iframe `env` vale 0;
  (e) una rpc nueva que SOLO lee va a `LEEN` de app-temprano.js para que se vea al momento y sin
  conexión; una tabla que se escribe sola, a la lista de `ensucia`.
  (14, 1631) LAS PANTALLAS EN LA APP SON MÁS SENCILLAS QUE EN LA WEB (PINGU, 2026-12-22, con quince
  maquetas). Una barra con el nombre y dos botones como mucho; ni cejas, lemas ni cifras de banda;
  listas en filas, sin una caja por fila; crear, en el botón redondo; leer, escribir y jugar, a
  pantalla completa. Se hace SOLO con css/app-nativa.css y js/app-pantallas.js: la página no
  cambia. Al tocar una página: si le pones un botón de crear o de cabecera, apúntalo en `PANTALLAS`
  (el de la app PULSA el de la página, no repite lo que hace); una página nueva que se lea o se juegue
  entera va a `app-completa` (app-temprano.js); y si es tuya (Avisos, Ajustes), a `NOMBRES`.
  (15, 1635) UNA PÁGINA NUEVA LLEVA EN EL HEAD el guion que mira `PokeDocApp` (cópialo de index.html): sin él no
  sabe que está en la app, no tiene el puente al móvil y «atrás» no va. Faltaba en siete, y en /auth Google no
  dejaba entrar. Lo vigila la prueba 1635. (16) Lo que solo existe en el móvil (huella, icono, avisos, widgets,
  QR) se escribe en los dos lados —`PokeDocPlugin.java` y `.swift`, con el mismo nombre y la misma respuesta— y
  en js/app-*.js; si en uno no se puede aún, contesta vacío. (17, 1636) Un permiso (cámara, avisos) se pide al usar
  lo que lo necesita, nunca al abrir. Y una clase que nombra el manifiesto se comprueba a mano: compila
  aunque no exista.
  (18, 1638) LA REGLA DE LA APP. Un margen de 16 (`--m`), cinco letras (12, 14, 16, 20, 28; 42 solo la cifra
  grande) y nada en mayúsculas. Las letras, los radios y `--e-xl` de css/style.css se CAMBIAN en `html.en-app`:
  una pantalla nueva que use las variables ya sale bien, y una con píxeles a mano, no. Una fila que llega al borde
  se sale con `calc(-1 * var(--e-xl))`. Un texto se escribe bien en el HTML y es el CSS de la web quien lo pone en
  mayúsculas. El título de un bloque no lleva icono, y «Ver todas» es el «›» de su línea entera. La burbuja lleva
  ICONO Y NOMBRE debajo (PINGU, 1643: sin iconos «le quita facilidad de navegación»), cuatro partes como mucho; Inicio no lleva, y lo que no cabe se abre encima (`SIN_BURBUJA` en js/barra-movil.js).
  (19, 1638) Entre las partes de una sección se desliza (js/app-deslizar.js): lo que tenga su propio gesto de lado y
  no sea una fila que rueda lleva `data-sin-deslizar`.
  (20, 1639) UNA FICHA POR CARTA en la app: la hoja de Mi colección (js/app-ficha.js le MUDA los botones al pie y
  le trae los ataques y las otras versiones de js/carta-otras.js) y /carta, que se ven igual. Lo nuevo de una
  carta va en las dos. Fuera de Mi colección, tocar una carta la abre encima (`abrirCartaDeEnlace` contesta false).
  (21, 1640) INICIO EN LA APP es pantalla y media: la cifra, «Para hoy», las que suben y tres temas (js/app-inicio.js).
  Lo nuevo de la portada de la web NO sale solo ahí: o es una tarjeta de «Para hoy» (una `.hoy-ficha`) o se queda en su sección. (22, 1640) Una fila se desliza para hacer algo (js/app-filas.js) solo donde no
  hay partes entre las que deslizar.
  (23, 1641) En la app, Jugar tiene cuatro partes (Torneos, Meta, Mazos, Partidas): js/barra-movil.js cambia ahí
  `HERMANAS` y los enlaces. Una página que se elige con varias filas de botones lleva en la app una línea de menús
  (`.app-menus`, mira `montarMeta`): el menú PULSA el botón de la página.
  (24, 1642) UNA PANTALLA DE LA APP SE MIRA CUATRO VECES antes de darla por buena: oscuro, claro, con la letra del
  móvil a 21 px (nada se sale ni se toca) y vacía (un dibujo, una frase, un botón). Una foto que no llega se esconde
  sola (`app-sin-foto`): no hace falta un `onerror` para tapar el icono roto.
  (25, 1643) UN DIBUJO DICE DE QUÉ ES LA COSA, no adorna: PINGU quitó de «Para hoy» los Pokémon sueltos («bastante
  genérico»). El logo del set, la copa, el anillo de los retos; un Pokémon, solo si ES de lo que se habla. (26, 1643)
  UNA PARTE NUEVA NO SE VE LLEGAR: el marco deja la de antes hasta que la nueva está «llena» (`estaLlena`: sin
  `.skeleton` ni `aria-busy` a la vista en `main`). Una página que deje un esqueleto puesto para siempre tarda 1,8 s
  en salir: el esqueleto se quita también cuando no hay nada o falla.
  (27, 1644) ABRIR AL MOMENTO: la pantalla entra con lo de la fila tocada (js/app-previa.js) y la página la tapa al
  estar llena. Una lista nueva cuyo enlace lleve a guía, noticia, tema, persona o carta ya vale si el título va en
  `strong`, `h2`, `h3` o `b`; un tipo nuevo se apunta en `previaDe`. Si se mueve el título de esas páginas, se mueve
  también en css/app-marco.css: la prueba 1644 compara los dos sitios. /noticias/<slug> es la clave `noticia`, no
  `noticias`. (28) Un gesto nuevo lleva su pista en `PISTAS` (js/app-detalles.js), que sale una vez.
  (29, 1645) UNA COSA GRANDE Y LO DEMÁS EN LISTA: cada pantalla de la app enseña primero lo que toca (el reto siguiente, la
  carta que buscas), con su dibujo y su botón, y debajo filas. Lo ordena js/app-vistas.js sobre los nodos que ya pinta la
  página: un reto está hecho cuando `.rt-reto-estado` lleva `.hecho` (la ficha no lo lleva). En una fila de Cruces, tocar
  en cualquier sitio propone; una acción más va en un botón propio, que la fila respeta. La frase («Ganas 4 €») es
  `fraseDeCruce` (js/mi-coleccion/tablon.js) en `data-frase`, y solo la pinta el CSS de la app.
  (30, 1646) EL PERFIL EN LA APP NO TIENE PESTAÑAS: se ve una parte (Colección, o la que más tenga) y las otras son filas que
  abren `?ver=<parte>&parte=1` como pantalla propia, sin la cabecera de la persona. Un enlace a una parte sin `parte=1`
  sigue abriendo el perfil entero por ella. La vista previa de una persona (`.pv-persona`, css/app-marco.css) va centrada
  como la página: si se mueve una, se mueve la otra. La tabla del torneo en Resumen copia las filas de
  `#clasificacionContenido` (`.torneo-pos`, `[data-historial]`, el primer `strong`): si cambian, se mira `montarTorneo`.
  (31, 1647) UNA PARTE COMO PANTALLA SUYA: `&parte=1` la abre encima (js/app-marco.js `seccionDeLaRaiz`), con «‹» y sin
  burbuja: js/app-temprano.js pone `data-detalle` y `data-parte="<ver>"` antes del primer pintado, y el CSS esconde las
  pestañas por `[data-parte]`. El nombre lo pone `nombrarPantalla` (js/app-vistas.js). Gente abre por quien se cruza
  contigo, con la misma cuenta que Cruces (`quienTiene` y `quienBusca`). El abanico de un mazo sale de `data-fotos`
  (js/mazos.js). Una lista de la app no lleva una acción escondida: si algo se quita de la fila, sigue en sus tres puntos.
  (32, 1648) LO QUE SE HACE CON UNA CARTA va en `ACCIONES` (js/app-ficha.js): un icono que pulsa el botón de la página, en
  /carta y en la hoja a la vez; un enlace nuevo debajo del precio entra ahí y no como otro botón suelto. «Tú» enseña solo
  lo que no está en la barra de abajo (`menuDeLaApp`, js/menu-tu.js). En Novedades la app enseña el `titulo` de cada
  entrada y, en grande, la que lleve `captura` (`/assets/novedades/*.webp`, 618 px de ancho, menos de 70 KB): una por
  semana como mucho, y solo si se entiende de un vistazo.
  (33, 1649) ESCRIBIR EN LA APP ES UNA HOJA EN BLANCO: js/app-escribir.js MUDA los campos de editor-guia.html (con su id) a
  la hoja de «Publicar». Un campo nuevo del editor va dentro de `.editor-general-grid` y sale solo ahí; si va en otro
  sitio, en la app no se ve. (34) Una cifra que «se calcula» (js/contar.js) solo da vueltas en la app si ha cambiado desde
  la última vez. Tocar la sección en la que ya estás sube arriba y, desde arriba, abre su buscador (js/barra-movil.js).
  (35, 1650) EN LA APP SE TOCA, NO SE RELLENA: tu copia (js/app-tocar.js `montarCopia`) lleva un BORRADOR y no toca los
  campos de la página hasta «Listo», que los rellena y avisa UNA vez (dos `change` seguidos eran dos guardados cruzados).
  Un campo nuevo de `#mcEdCopiaCampos` entra en `CAMPOS` y en `pintar()`; si no, en la app no se ve. LOS FILTROS son
  tejas por CSS en `[data-hoja]`: un grupo nuevo con su `data-hoja` ya sale bien en las cuatro hojas. LA POKÉDEX apunta
  las sombras que has visto (`pd-dex-sombras`), no los que tienes: solo se enciende lo que antes era sombra.
  (36, 1651) LAS VISTAS DEL PANEL (Estadísticas, Movimientos, Ranking, Añadidas) son pantallas suyas en la app: una nueva
  entra en `VISTAS_DEL_PANEL` de js/mi-coleccion.js Y en la de js/app-pantallas.js (su nombre). El nombre de una pantalla
  se pone en `nombrar()`: puesto por fuera, el siguiente repintado lo borra.
  (37, 1652) TU MAZO, LA MESA Y EL GLOSARIO en la app son las mismas páginas con sus piezas mudadas (js/app-mazo.js,
  js/app-mano.js, `montarGlosario` en js/app-vistas.js): un botón nuevo del constructor va en uno de sus dos menús y sale
  solo en los tres puntos; uno nuevo de la mesa, en `.lab-barra-botones`. La mesa se abre sobre varias páginas: lo suyo se
  monta con `html.lab-abierto`, no por la página.
  (38, 1653) LA FICHA DE UNA CARTA CABE EN UNA PANTALLA (PINGU: «más visual, sin tanto texto ni tanto scroll»). Lo nuevo de
  una carta va plegado en «Más información», no debajo del precio. Una pestaña de arriba lleva SIEMPRE su icono: en la app se
  da de alta en `ICONOS` (js/app-pestanas.js) si la página no lo trae. (39, 1653) Un cristal (`backdrop-filter`) o un borroso
  grande lleva su versión en `html.app-ligera`: en un móvil flojo se repinta en cada cuadro.
  (40, 1654) UN ÁLBUM ABIERTO, en la app, es `&parte=1`: `abrir()` de albumes.js lo lleva solo; un enlace a un álbum desde
  otra página lo pone en la dirección. Un botón nuevo del álbum va en `#mcAlbMenu` (sale en «Más») o en `BOTONES` de
  js/app-album.js si merece estar en la barra. Lo que se cuenta arriba de Quiero y Doy sale de los `data-` de su rejilla.
  (41, 1655) VARIAS PREGUNTAS EN UNA PANTALLA, en la app: una pregunta nueva del creador de torneos se añade a `PREGUNTAS` Y a
  `PANTALLAS_APP` (la prueba avisa si falta en una). Una sección nueva de avisos lleva su icono y su frase en `DE_QUE_AVISA`
  (js/app-ajustes.js). En el tema nuevo, lo de abajo pulsa la barra del editor: no se copia lo que hace.
  (42, 1656) QUIEN ENSEÑA UN CÓDIGO PIDE EL BRILLO con `brillo(true)` (js/app-codigo.js) y lo suelta SIEMPRE: atado a que la
  pantalla se vea (IntersectionObserver), no a un botón, que en la app se sale de cinco maneras. Un método nuevo del plugin
  va en los DOS móviles y se llama con `?.`, que hay APK de antes. En css/app-marco.css, algo con `display` propio lleva su
  regla para `[hidden]`.
  (43, 1657) UN MÓDULO QUE VISTE UNA PANTALLA de app se pide con `trae(import(…))` en `montarPantalla`: el marco no la enseña
  hasta que están todos. Una pantalla con algo privado, a medio escribir o en marcha va en `SIN_FOTO` (js/app-foto.js). Con
  cuenta, `/cartas` es algo que se abre encima, nunca la sección. Lo que se prepara por detrás se mide con `pd-app-ligera`
  puesto y el procesador frenado: en un móvil justo, menos es más rápido.
  (44, 1658) UN MENÚ DE ARRIBA, en la app, son tres o cuatro opciones con el icono encima del nombre y a partes iguales: si no
  caben sin deslizar, sobra alguna o va en otra pantalla. Su contenedor se añade a la regla de `.app-vistas` y sus iconos a
  `ICONOS`. Un tema nuevo de Guías coge su color en `TEMAS` (js/app-listas.js) por una palabra de su nombre.
  (45, 1659) UNA CLASE CORTA (`.pt-cab`) la usan a veces dos pantallas distintas: esconder algo en la app se hace desde su
  contenedor, y se mira la otra. Lo de js/app-tratos.js viste; el precio, el orden y lo que se manda siguen en la web.
  (46, 1660) LAS CARTAS DE ADORNO salen de una consulta que se guarda en el móvil, nunca en cada pantalla. En un juego, lo que
  se toca no se mueve al contestar: la prueba mide la posición antes y después. Un formulario que la app muda de sitio sigue
  siendo el de la web; lo que necesite saber de él, que lo avise la web con un evento.

- **Una fila que se desliza (`overflow-x: auto`) con `.sr-only` dentro lleva `position: relative`**
  (tanda 1673). El texto oculto es absoluto: sin eso se escapa de la fila, ensancha la página y, en un
  Android, todo lo fijo (la barra de abajo, las hojas) se coloca al ancho de fuera y no se ve. Pasó en
  los perfiles. Se mira con `document.documentElement.scrollWidth`, no a ojo.
- **`viewport-fit=cover` es solo para el iPhone y la app** (tanda 1671): en un
  Android lo quita el script de arranque (`CLASE_MOVIL`, `generar-barra-movil.mjs`)
  antes de pintar. Con él, Chrome mete la web instalada debajo de la hora y de los
  botones, y hay móviles que dicen que esas barras miden 0. Una página nueva lleva
  ese script; no se arregla con huecos a mano.

## La app nativa (`app-movil/`, tanda 1661)

Desde la 1661 hay DOS cosas distintas: `app-nativa/` (Capacitor: la web metida en una app, hasta el APK 17) y
**`app-movil/`**, que es la que sigue. Esta es React Native: no hay ninguna página web dentro, y no la habrá (lo mira
`test-tanda-1661.mjs`). Reglas:

- **NUNCA un WebView**, ni «de momento». Lo que no está pasado a la app no se enseña, o se abre en el navegador del móvil
  (hoy: el correo, la contraseña y crear cuenta; borrarla ya se hace en la app desde la 1674, lo piden las tiendas).
- **Las reglas y las consultas, una sola copia**: la app importa de `../js` (precios, catálogo, búsqueda, motor de torneos,
  curso, retos…). `metro.config.js` cambia lo que toca la página por su puente (`src/puentes`). Un módulo de `js/` que use
  la app no puede tocar `document` al cargarse. Si cambias uno, pasa la 1661.
- **Un cambio de diseño en la web no llega a la app** (los datos sí). Lo que cambie una pantalla se hace en los dos sitios.
- JavaScript a secas, como el resto. Las dependencias son del móvil y viven en `app-movil/package.json`: no son de la web.
- **Lo que se mueve lo mueve el hilo de la interfaz** (Reanimated): nada de animar con estado de React. Las listas, con
  FlashList. Lo que cambia el usuario se pinta en el acto y se deshace si falla.
- `src/piezas` tiene lo común (Texto, Toque, Fila, Hoja, Carta…): una medida de letra o un botón nuevos van ahí, no sueltos.
- **Lo que se anima sin parar (el brillo de la carta, las siluetas) solo cambia `transform` y `opacity`**, nunca un ancho o un
  alto: lo pinta directo el móvil (`staticFeatureFlags` en `package.json`; se quedan puestos). A una sección se va con
  `destino()` (src/enlaces.js), no con su nombre a secas: desde una pantalla abierta no llega.
- **Un gancho (`use…`) nunca detrás de un `return`**: al entrar o salir de la cuenta cambia el número y la app se cae.
- `android/` e `ios/` los genera `npx expo prebuild`: no se tocan a mano ni se suben. Se firma fuera del repositorio.
- **Un torneo se lleva en dos sitios** (1664): la web (`js/torneos/ronda.js`) y la app (`app-movil/src/datos/torneo.js`) hacen
  las mismas escrituras con el mismo motor. Una regla nueva de rondas, cierres o top cut se cambia en los dos y se pasa la
  `test-tanda-1664.mjs`, que juega torneos enteros con las reglas de la app.
- **Toda lista de cartas va envuelta en `<Vecinas L={cartas}>` y cada carta se abre con `usarAbrir`** (1665, `piezas/abrir.js`):
  de ahí salen pasar de una a otra con el dedo, los dos toques a Quiero y el menú al mantener. El primer toque abre YA; el
  segundo se recoge después: no se espera a ver si lo hay.
- **Un gesto que empieza al mantener avisa de que acaba en `onEnd`, no en `onFinalize`** (1665): `onFinalize` salta también con
  cada toque suelto, y el cambio de estado cortaba el gesto de al lado.
- **Lo nativo propio va en `app-movil/modules/`** (1665: `lector`, la cámara y el texto del escáner). Kotlin y Swift llevan las
  mismas propiedades y las mismas franjas que `escaner-vivo.js`. En un paquete sin el módulo, `HAY_LECTOR` es falso y la
  pantalla ofrece otra cosa: un módulo que falta no puede tumbar la app. El Swift compila (1675),
  pero la cámara solo se prueba en un iPhone de verdad: el simulador no tiene.
- **El escáner reconoce el DIBUJO, y el texto solo desempata** (1676). Dentro del móvil hay dos modelos pequeños (dónde están las
  cuatro esquinas, y la huella de 128 números de la carta) y la huella de cada carta del catálogo. Todo está en
  `modules/lector/ios/recursos/huellas/`, que usan los DOS sistemas: no se duplica. Se generan con `herramientas/escaner` (rama
  `pruebas`), y el índice y su ficha (`cartas.tsv`) van fila a fila: si se toca uno, los dos.
- **Quién decide es `base/escaner-decidir.js`, que es puro** (1676): Kotlin y Swift solo miran y leen. Un cambio en cómo se decide se
  mide antes con `decide.mjs` (fotos simuladas y de verdad): lo que NO puede subir es «la da por segura y no era». Si duda, enseña tres.
- **La cámara es un atajo, nunca el único camino** (1676, PINGU: «la cámara no es obligatoria»): al lado de cada cámara hay un
  buscador, y se queda puesto lo último que se usó.
- **La foto de una carta solo sale del móvil si se pulsa el botón** (1676, «No era esta»), con un nombre al azar. Está dicho en
  /privacidad: si algún día se manda algo más, se cambia allí también.
- **Un buscador no va dentro de una lista que cambia al escribir** (1677): en el mostrador, la rejilla pasaba a filas con la primera
  letra, el campo se volvía a crear y se cerraba el teclado. Va fuera, encima.
- **La app es UNA, con dos modos** (1677): la cuenta de tienda abre `src/tienda/` y la de persona, lo de siempre (`tipo` en
  `base/sesion.js`). Una tienda no ve lo de las personas. Cambiar de cuenta (`base/cuentas.js`) no cierra la otra ni la web.
- **Del plan de una tienda, en la app solo se dice hasta cuándo** (1677): ni precios, ni botón de pagar, ni enlace a pagar. Apple y
  Google lo rechazan si no se cobra por su sitio.
- **Un hilo que recibe respuestas de una librería no se apaga al cerrar la pantalla** (1666): el lector avisaba a uno ya
  apagado y la app se caía al cerrar el escáner a media lectura. Se comparte (`Lectores.kt`) y se mira si sigue abierta.
- **Todo cambio en la colección pasa por `HACER`** (1666, `datos/coleccion.js`): la función no puede usar nada de la pantalla,
  porque sin cobertura se guarda en el móvil y se ejecuta al volver, quizá con la app recién abierta. La fila que se pinta
  antes de guardarse lleva un número de mentira y `real()` da el suyo.
- **Una pantalla que enseñe lo que vale tu colección va con `conCerrojo`** (1666), y un widget tampoco lo dice si hay cerrojo.
- **Los widgets no piden nada**: enseñan lo que deja `datos/widgets.js`. Un dato nuevo va en `paraWidgets` y en `Widgets.kt`.
- **Cada APK sube `PAQUETE`** (`base/version.js`, 1667). Es lo que tira lo guardado en el móvil por la app
  anterior: sin eso, una pantalla nueva lee datos con la forma vieja y se cae SIEMPRE, y solo a quien ya tenía la app
  (en una instalación limpia no falla, así que en el emulador no se ve). Si cambias lo que devuelve una consulta sin
  sacar APK, cámbiale también la clave.
- **Ningún fallo cierra la app** (1667): cada pantalla y cada parte van dentro de `<Guarda>`, y lo que falla al tocar
  algo lo recoge `base/fallos.js`. Todo llega a Admin → Errores con «PokeDoc app N».
- **Una fila que se desliza de lado es `<Deslizable>`** (1667), nunca `<ScrollView horizontal>`: dentro de una parte,
  en Android el dedo se lo llevaba el paginador y saltaba a la parte siguiente.
- **Una carta solo ofrece los idiomas en que salió** (1764, PINGU con un Charmander de Dragon): `usarIdiomas(carta, el que ya tiene)` para las banderas, `idiomaPara(carta)` para el que se pone solo e `idiomaQueVale` para uno leído o heredado, en `datos/idiomas.js`. Es la regla de la web (`idiomas_de_set`, 911); ninguna lista de idiomas se escribe a mano.
- **`category` tiene dos escrituras**, «Pokemon» y «Pokémon» (1667): se filtra con `in`. Con una sola faltaban 3.356
  cartas en «¿Qué carta es?», toda la era Mega.
- **Un nombre sin importar no lo dice el empaquetado: cierra la pantalla en el móvil** (1668: Logros usaba `Toque` sin
  importarlo). `herramientas/app-sin-definir.mjs` (rama `pruebas`) lo busca en toda la app en dos segundos; la
  `test-tanda-1668.mjs` lo pasa, y comprueba además que toda pantalla que se abre existe y que ningún botón está vacío.
- **Lo que pasa por encima de todo se pide con `base/escena.js`** (1668) y lo pinta `<Escena/>`: `volar` (la carta que va a tu
  colección), `celebrar` (logro, nivel, racha, expansión entera) y `conMascota` (al refrescar). Refrescar es `<Tirar>`, nunca
  `RefreshControl` suelto. Los logros se miran con `mirarLogros(yo)`.
- **Un logro nuevo se cuenta también en la app** (1737): los de colección, en `datos/logros-de-coleccion.js`; los de torneo, en `datos/logros-de-torneo.js`;
  los que da el servidor solo se celebran (`logrosDelServidor`). Si la web lo da desde una página suya, en la app no llega: 18 de 58 no llegaban.
- **Lo que la web hace al cargar una página, la app lo hace al abrirse** (1668, `datos/alEntrar.js`): el día de la racha y el
  «en línea». Faltaba, y quien solo usara la app perdía la racha. Si `initNavbar` gana algo así, aquí también.
- **En la app, un módulo de la web que se pide con `import()` se importa también arriba en la pantalla que lo usa** (1669,
  `TuAnio.js` con `retos-datos.js`): así va dentro del paquete principal, y la versión de ordenador no se recarga sola al ir a
  por él.
- **Un gesto de «mantener para parar, tocar para pasar» es `onLongPress` + `onPress`** (1669), no contar milisegundos entre
  `onPressIn` y `onPressOut`: los toques rápidos no pasaban.
- **Una pantalla de la app se abre también sin nada previo** (1670): desde un enlace o un aviso solo trae el `slug` o el
  `id`. Guía leía `g.id` antes de que llegara `g` y se cerraba siempre por ahí. Lo que venga de la consulta se pinta cuando
  está. Y ningún gancho después de un `return`: lo busca `app-sin-definir.mjs`.
- **Lo que cuentan los que prueban la beta** (1670) llega a Admin → Errores como «FALLO (beta)» o «IDEA (beta)», con la
  pantalla y el modelo del móvil (`piezas/Beta.js`).
- **Lo que exigen las tiendas** (1674): entrar con Apple si se entra con Google (solo en el iPhone, con SU botón, sin tocarle
  el texto ni el color), reportar y bloquear donde la gente se escribe (`<MasDePersona>`), y borrar la cuenta dentro de la app
  (`piezas/TuCuenta.js`). Una pantalla nueva donde alguien ajeno escriba lleva su «⋯».
- **La app se mira también en el iPhone antes de darla por buena** (1675): cómo, en `app-movil/LEEME.md`. Lo que allí es distinto:
  - Lo que se abre encima de una pantalla transparente (`Carta`) se queda DENTRO de ella, como una hoja, con un hueco arriba y
    sin botón de volver. Por eso en el iPhone `Carta` es `CartaEnSuPila`, con todas las pantallas dentro (`lasPantallas`, en
    `App.js`). Una pantalla nueva se añade ahí y vale para las dos. Si otra pantalla pasa a transparente y abre más, igual.
- **A una sección se va con `pop: true`** (1675; `destino()` ya lo pone): sin él se apilaba otra copia de las cinco secciones
  encima de lo que hubiera.
- **El punto de los miles lo pone `base/arranque.js`** (1675): el motor de la app no entiende `useGrouping: 'always'`.
- **El teclado tapa lo que haya debajo, en los dos** (1675): una `<Hoja>` sube sola con él; un campo de texto fuera de una hoja
  va dentro de `KeyboardAvoidingView` (el de `react-native-keyboard-controller`).
- **Los permisos se explican en español y solo se piden los que se usan** (1675, `app.json`): cada librería nativa mete los
  suyos, en inglés. Al añadir una, `npx expo prebuild --no-install` en una copia y mirar `Info.plist` y `AndroidManifest.xml`.
- **Lo que va por encima de toda la pantalla es `<Capa>`** (1675, `piezas/Capa.js`), nunca `<Modal>` suelto: en el iPhone solo
  cabe una ventana a la vez, y la segunda no sale.
- **Lo que la web hace, la app también** (1679-1680; Denis, un tendero, no pudo añadir sellado ni poner lo que pagó): simplificar
  una pantalla es plegar, no quitar. Antes de darla por hecha se abre la de la web al lado y se mira qué escribe cada una en la
  base (`rpc(` y `from(`). Lo que se deje fuera se DICE, en la bitácora y a PINGU.
- **Cardmarket se abre por la bandera** (PINGU, 2026-12-24): cada bandera con su precio lleva a Cardmarket en ese idioma, como en la
  web. No hay botón de Cardmarket; TCGplayer sí, más abajo.
- **Un nombre sin importar solo falla al abrir esa pantalla** (1680): `herramientas/app-movil/sin-definir.mjs`, en la rama `pruebas`,
  los busca en toda la app en un segundo. Se pasa siempre antes de compilar.
- **Un aviso del móvil sale de `datos/avisos-movil.js`** (1682): trae lo que hay en `user_notifications`, así que un tipo nuevo de la web
  suena solo en la app. Si su enlace no lo conoce `enlaces.js`, se abre la web: añádelo ahí. Una app cerrada no puede mirar más a menudo
  que cada cuarto de hora. **Nada de servicios en primer plano** (1727): Google Play pide declarar cada uno con un vídeo, y sin él no deja
  ni enviar la prueba. La ronda es un aviso fijo normal con su cuenta atrás (`Ronda.kt`), y lo que tenga que llegar con la app cerrada,
  por Firebase. Antes de subir un AAB se miran sus permisos: ningún `FOREGROUND_SERVICE_…` con apellido.
- **Los widgets y la isla del iPhone son otra app** (1686, `app-movil/targets/widgets`, con `@bacons/apple-targets`): no ven nada de la
  nuestra. Reciben lo que deja `dejarWidgets` en el grupo `group.es.pokedoc.app`, y piden cosas dejando una ruta que recoge
  `loQueAbre`. `RondaAttributes` está escrita dos veces (ahí y en `modules/casa/ios`): si cambia una, cambia la otra. `HAY_CASA` ya no
  quiere decir «Android»: lo de cada sistema se pregunta con `HAY_AZULEJO`, `HAY_BUSCADOR`… o `Platform.OS`; la ronda (`HAY_RONDA`) la tienen los dos.
- **Lo que la app comparte con la web no toca la página al cargarse** (1688): en un móvil hay `window` pero no `location` ni `document`, y un
  `window.location.pathname` suelto en `notifications.js` dejó la app sin arrancar. En el navegador (`mira.sh`) no se ve. Lo caza
  `test-app-arranque.mjs`: se pasa siempre que la app importe algo nuevo de `js/`, y la app se ABRE en el emulador antes de dar un APK. El emulador de este contenedor no sirve (sin KVM se cuelga el sistema entero): se mira en GitHub, añadiendo una línea a `herramientas/app-android/disparo.txt` en la rama `pruebas` (el número de versión compila y mira; «mirar NÚMERO» usa lo ya compilado). El registro es PÚBLICO: nada de abrir el foro ni una cuenta.
- **Un aviso se abre siempre con `abrirAviso`** (1690, `datos/abrir-aviso.js`), y lleva a LO QUE DICE, no a su sección: el trato, el cruce con
  esa persona, el mensaje del foro. Al crear un tipo de aviso con un enlace nuevo, se añade a `pantallaDe` y se pasa `test-tanda-1690.mjs`,
  que compara con los enlaces que escribe la base.
  **Tocar un aviso nunca abre el navegador** (1735): lo que no tiene pantalla se lee en su hoja, y el botón de ahí lleva a la web.
- **Toda lista sale de `piezas/Lista.js`**, nunca de `@shopify/flash-list` (1735): la de fábrica esconde encima lo que llega nuevo al abrir.
  Solo un chat pide lo contrario. Y una lista muy larga de leer lleva `usarFlechas(lista)`: `{...p}` en la lista y `{flecha}` encima.
- **Una copia de alguien lleva siempre sus señas** (1691; en la foto, una Good y una Excellent son iguales): `senasHtml` en la web y
  `<Senas x={copia} />` en la app. No juntes las copias de una persona solo por carta e idioma: cuentan el estado, el gradeo y la versión.
- **El día de un reto es UTC, y lo dice su tablero** (1692, `datos/reto-del-dia.js`): nunca la fecha de España ni la del móvil. Con otra
  zona, durante una o dos horas cada noche se mezclan dos días.
- **Lo que vale tu colección son las cartas MÁS el sellado** (1692): `usarValor().total`. Una cifra que también esté en la web se compara
  con la de la web con la misma cuenta antes de darla por buena.
- **Lo que se apunta sin red** (1695) solo espera si tiene `setMutationDefaults` con `networkMode: 'online'` y sus
  variables llevan `_id` y `_yo`: entonces lo guarda `base/pendientes.js` hasta enviarse. Todo lo demás falla y se dice.
- **Un vacío no es una respuesta si algo no llegó** (1695): lo mira `deVerdad` en cada consulta. En la pantalla,
  `if (q.isError && !q.data) return <Fallo …>`: con datos, se enseñan. Y todo aviso de fallo pasa por `avisar(…, 'error')`,
  que lo dice en español (`base/red.js`). El botón de un aviso es `{ texto, hacer }`.
- **`null` es «ya no está», y se dice** (1697): si la consulta de UNA cosa (un tema, un curso, una sala) vuelve vacía, la
  pantalla lleva su `Vacio` con salida; y sin red ni nada guardado lo dice `Siluetas` (con tres huecos o más), no la píldora sola.
- **Antes de dar un APK, el barrido con el servidor caído** (`CAIDO=1`): ninguna pantalla en silueta ni diciendo cero.
- **Al dar una versión de la app** (1696): `PAQUETE` y `VERSION` (base/version.js), `version` y `versionCode` (app.json y
  build.gradle), y al publicarla, `ultima`, `novedades` y los enlaces en `app-version.json` de la web. `minima` se sube solo
  si una vieja deja de funcionar: a esa gente no le deja seguir.
- **Una ruta nueva que la app abra** (1696) va en `pantallaDe`, en `intentFilters` de app.json y en el manifiesto de Android.
  Para abrir algo de la web desde la app, `fuera(url)`, nunca `openBrowserAsync` a secas.
- **Pedir los avisos del móvil**: `ofrecerAvisos('…')` (base/ofrecer.js) al hacer algo que tendrá respuesta.
- **Una cuenta creada en la app no tiene nombre hasta que se le pregunta** (1699, `piezas/Estrenar.js`): Apple y Google la crean solas y la
  web lo pide en onboarding. Lo que se añada allí al darse de alta, aquí también. Y `perfil.username` puede ser `null`: ninguna pantalla
  puede depender de él (borrar la cuenta dependía, y no dejaba).
- **La app entra con Google por `pokedoc.es/entrar-google`** (1702): es una redirección de `netlify.toml` que no se puede quitar mientras haya
  apps instaladas que la usen. El iPhone enseña ese dominio al pedir permiso.
- **Un total tuyo en euros se tapa con el ojo** (1707): `usarOculto()` de `datos/oculto.js` y `TAPADO`, también en su `accessibilityLabel`. Una
  preferencia que miren dos pantallas no va en un `useState` de cada una: las secciones siguen vivas y la otra no se entera.
- **En el modo tienda no hay burbuja** (1713): tiene el Mostrador en el centro, y las dos cosas juntas tapaban precios. Sus partes van en
  pestañas fijas (`arribas`), tres como mucho; lo demás se abre encima (`SUELTAS_DE_TIENDA`). Y ojo con los nombres: una sección y una
  pantalla que se llaman igual («Tienda») no se distinguen al navegar desde dentro; hay que subir con `nav.getParent()`.
- **El modo tienda se prueba contra la base de verdad en local** (1713): con respuestas inventadas todo parecía ir. Lo que se compra, se
  vende o se ofrece tiene que pasar por su función.
- **Todo lo que añade una carta pregunta su versión** (1714), con `usarVersiones` + `CualVersion` o `PreguntarVersiones`
  (`piezas/CualVersion.js`). Nada de `variantesDeCarta(carta)[0]` ni de `variante: 'normal'` a mano: la carta de una lista no trae sus
  ediciones, y parece que solo hay una.
- **El listón del escáner es `noEsCarta`** (1716), uno para la cámara y las fotos. No se baja sin medir: con 0,5 un libro rojo era una energía.
- **Un color de la app sale del tema** (`usarTema`, `usarAcento`; 1717), también en una pantalla nueva: con uno fijo, los temas se rompen ahí.
  Un tema nuevo entra en `TEMAS`, y `test-tanda-1717.mjs` dice si se lee.
- **Una caja de «quién tiene lo que buscas» no sale vacía** (1719): sin cruces o sin tiendas, no hay caja. Y no se dice «Te falta» hasta saber lo que
  tienes.
- **Un torneo con código sale en la lista como los demás** (1720), con su candado; lo que se pide es el código al apuntarse.
- **No se ofrece un botón que la base no cumple** (1720): las mesas sin check-in las cierra el barredor cada minuto, así que no hay «esperar más».
- **Los movimientos de la app salen de `base/muelle.js`** (1721), y ninguno rebota: PINGU los veía exagerados. Nada de `withSpring` ni `.springify()`
  en otro sitio. `fiesta` es solo para completar una expansión, subir de nivel, un logro o ganar un torneo.
- **Una lista de cartas de la app lleva `Elegir` + `usarEleccion`** (1722), con su botón de Seleccionar y su `BarraDeElegir`. El gesto no se crea de
  nuevo a mitad (Android suelta el dedo), y lo que hace la barra se puede deshacer.
- **Una variable no se llama como algo importado**: un `const E` tapó los euros y tiró Buscar entero.
- **Cada versión que se sube a Google Play lleva un `versionCode` mayor** (1724) y va firmada con la clave de subida de PINGU, que no se guarda en el
  repo ni en un registro de GitHub (son públicos). Un APK suelto y el de Google Play
  no se instalan uno encima del otro: Google firma con la suya.
- **En Android una descarga no caduca sola** (1729): ni `onError` ni nada. Todo lo que espere a la red lleva su tope, y al cumplirse se pide otra vez lo
  mismo antes de pasar a algo más pesado. Lo reconocido por el escáner no espera a la base: sale y luego se rellena.
- **Una carta china o coreana es, en el catálogo, la japonesa con otro idioma** (1729). El escáner no da por segura una carta si su gemela del otro
  catálogo se parece casi igual y aún no ha leído nada.
- **Una casilla de una versión lleva `__variante` y `__imagen`** (1730), y `recyclingKey` con las dos: si no, al reciclar la fila se ve la foto de otra.
- **Parar el escáner no es apagar la cámara** (1730, `callada`): sigue mirando para saber si la carta de delante es otra, y no da ninguna.
- **El final de una sección deja sitio a la burbuja y a nada más** (1735c, PINGU: «hay como mucho espacio abajo»). `usarParte().abajo` es 96 —la barra de abajo ya no está encima de la lista, así que su alto no se suma— y la burbuja, que se aparta al bajar, vuelve al llegar abajo del todo. Quien tenga además un botón redondo suma lo suyo.
- **Un aviso enseña a quien es o la carta, y solo si se sabe seguro** (1738, `datos/caras-de-avisos.js`): sale de su `link`. Un tipo nuevo de aviso
  necesita su enlace de verdad, su icono en `ICONO_AVISO` y su montón en `MONTONES` (`pantallas/Avisos.js`); con botón, solo si espera algo de ti.
- **Lo que llevas de un logro sale de `avancesDeLogros`** (1738), con las mismas cuentas que lo dan. Una condición nueva entra en `SE_CUENTAN` solo si
  su número es el que dice su frase.
- **Lo que se arrastra sobre la hoja de un álbum va encima de `Hojear`, no dentro** (1763, `Elegida` en `piezas/ImagenDeAlbum.js`): dentro, el gesto de pasar página gana a media arrastrada. Y dónde cae cada imagen lo dice `js/mi-coleccion/encaje.js`, el mismo de la web: quien busque un hueco libre en un álbum pregunta también a `tapado`.
- **La app en las tiendas se enciende en un solo sitio** (1741): los dos enlaces de `app-version.json` y `node generar-tiendas.mjs`, que va el ÚLTIMO de
  los generadores. Una página nueva donde se juegue o se escriba entra en `SIN_AVISO`; algo nuevo fijo arriba en el móvil suma `var(--tira, 0px)` a su
  `top`. Una ruta nueva que abra la app va en `intentFilters` (app.json) Y en `RUTAS` (`netlify/functions/enlaces-iphone.mjs`): la prueba las compara.
