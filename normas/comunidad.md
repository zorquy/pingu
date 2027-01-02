# Comunidad y contenido — normas de PokeDoc

> Capítulo de CLAUDE.md (tanda 1333, I4): Portada, foro, mensajes, perfil, avisos, retos, redes, eventos, guías y noticias, logros, analítica, /admin y las fiestas. Se lee ENTERO antes
> de tocar esta área. Una norma nueva de esta área va aquí; si vale para
> toda la web, en CLAUDE.md.

- **La analítica cuenta PERSONAS y no páginas, y sin identificador** (tandas
  1065 y 1066): cada visita lleva `modo` (app instalada o web),
  `primera_del_dia`, `nueva_visita` y `primera_en_app` (una instalación), que
  salen de `pd-visto` en el navegador (solo fecha, hora y si ya fue app). Una
  cifra nueva del panel va en `admin_analitica_resumen` (o en
  `admin_analitica`), con su prueba contra PostgreSQL, y en la pestaña que le
  toque (`data-an-tab`). La frase del Resumen es `js/analitica-frase.js`, la
  misma que llega el lunes a la campanita del equipo. Y una cosa que la gente
  HACE (una tabla nueva de acciones) entra en `hechos` de esa función.
  Lo que tarda cada página (1527) se mira en MÓVIL y de peor a mejor
  (`vitales_comparar`, `admin/js/velocidad.js`): una cifra nueva de velocidad
  entra ahí con su umbral de «empeora» (proporción Y absoluto, con medidas
  suficientes en las dos ventanas), no como otra tabla; y una tanda de
  velocidad empieza mirando ese bloque, no el iPhone simulado.
- **De un tema se enseña lo último que se ha dicho** (1736): frase, quién y foto, con `js/foro-vivo.js` (`temasConLoUltimo`, `queDice`) en la portada,
  en «Lo último» y en toda lista de temas de la app (`piezas/TemaVivo.js`). En Inicio, ninguno cerrado. La portada la pide a la vez que
  `portada_foro`: es la única excepción a la norma siguiente.
- **«Para ti» lo elige la base** (1742, `para_ti_de`, dentro de `portada_hoy`): una tarjeta nueva entra AHÍ, en su sitio del orden (te esperan, a
  medias, tus cartas, algo que leer), con su `clave`, su `link` y su caso en `test-tanda-1742.mjs`; la web y las apps solo pintan. Sus pasos de un
  trato son los de `estadoDe`: si cambian allí, cambian en la función. Y lo leído se mira por `read_at`: `status` solo dice si acabaste el curso.
- **Lo de HOY de la portada, el bloque del foro y el índice del foro salen
  de UNA función cada uno** (tanda 1017, migración
  `supabase-migration-1017-portada-consultas.sql`): `portada_hoy()`
  (`datosDeHoy` en `js/hoy.js`, una vez por visita; la comparten el bloque
  de retos y los primeros pasos), `portada_foro(p_desde)` (`datosDelForo`
  en `portada-bloques.js`) y `foro_resumen()` (`resumenDelForo` en
  `foro.js`). Con sesión, eran 50 consultas en 6 olas. Si algo nuevo de la
  portada necesita un dato tuyo, va DENTRO de `portada_hoy` (con su regla
  copiada de donde estuviera y su prueba en `test-tanda-1017.mjs`), no en
  otra consulta suelta; y el camino de antes se queda detrás de
  `sinMigracion` (`js/sin-migracion.js`) hasta que PINGU ejecute la
  migración, sin una pantalla rota entre medias. Y lo que vale tu colección
  AHORA se suma en el navegador por `valorComoElPanel` (`js/mi-coleccion/
  datos.js`, tanda 1179): tus líneas, los precios guardados y las versiones
  de las copias con versión, con `valorDeLineas`, en el Panel y en la
  portada. La base (`valor_de_copia`) suma la foto DIARIA y no mira las
  filas de versión, y PINGU vio 12.046 € arriba y 12.169 € dentro: una cifra
  nueva de «lo que vale AHORA» pasa por `valorComoElPanel`, no por otro
  camino; la de un día pasado, por la foto. Desde la 1206 el Panel TAMBIÉN
  enseña esa (su `valorDeAhora()`), sin los `vivos`, y el resultado se guarda
  10 minutos con la firma de tus líneas (`firmaDeLineas`): PINGU, «no puede
  haber variaciones» entre la portada y el Panel.
- **Lo que se publica en las redes sale de la base por una función
  programada con la forma de `telegram-noticias`, y las claves de cada
  red viven en Netlify** (tanda 902). X: `netlify/lib/x.mjs` firma OAuth
  1.0a a mano (probada contra el ejemplo oficial; `node:crypto`, sin
  dependencias), `x-noticias` cada cinco minutos marca `x_sent_at` ANTES
  de seguir, y un 401/402/403 PARA (`scrydex_estado.x_noticias.parado`,
  que /admin enseña y quita): reintentar con las mismas claves cada cinco
  minutos es pagar por insistir en el plan de pago por uso. El texto es el
  del botón «Compartir en X» (`js/compartir-x.js`): la cuenta y la gente
  comparten lo mismo. No se sube imagen: X pinta la tarjeta con las
  etiquetas `twitter:card` de la página (y `twitter:site` desde la 902,
  en el HTML, en `generar-cartas.mjs` y en `meta-social.js`, que
  sustituye ese bloque). Una red nueva (Instagram, 903) sigue el mismo
  patrón: su `lib`, su función, su columna `*_sent_at`, su clave en
  `PASADAS` y su botón de /admin que enseña el error tal cual.
- **El cuadro de responder del foro es un editor COMPACTO que crece al
  tener el foco** (tanda 899): en una prueba, pulsar «Responder» sin haber
  tocado el cuadro lo enfoca con el `mousedown`, el editor crece y el botón
  se va de debajo del ratón, así que el clic cae en el formulario y no
  envía nada. Se escribe como la gente: enfocar el cuadro primero.
  Y la caja de un tema se queda ABIERTA (`.abierta`) hasta un clic fuera
  (964): con `:focus-within` a secas, en el iPhone tocar «Imagen» le quitaba
  el foco, la barra se escondía bajo el dedo y la galería no se abría.
  Abierta no tiene tope de alto ni scroll dentro (1115, PINGU: «que no haya
  scroll en ningún momento») y en el móvil deja de ir fija abajo. En el PC,
  con algo dentro no se recoge; en el MÓVIL se recoge siempre al salir (tocar
  fuera o subir por el hilo, 1132, PINGU: «se debería empequeñecer y
  mantenerse abajo»): una tira fija abajo con el principio de lo escrito, sin
  scroll, que al tocarla se abre con todo. Y lo que se escribe en el móvil
  mide 16 px (también `[contenteditable]`), o el iPhone hace zoom (1132). La primera cita va en la caja como `blockquote[data-ancla]`
  y se quita al enviar (`sinAncla`): sale enlazada por `reply_to_id`. Las demás
  se guardan con `citaDeMensaje` (`js/foro-citas.js`: un renglón con
  `#mensaje-<id>` y el contenido) y se visten como la primera al pintar
  (`enriquecerCitas`, 1116): una cita nueva pasa por ahí, nunca «Nombre: texto».
- **Cada sección se presenta con UNA ventana: `js/bienvenida-seccion.js`**
  (tanda 1239, PINGU: «que te explique todas las subcategorías… solo la primera
  vez», y «que le salga a todo el mundo»): las páginas de la sección con su
  frase (`BIENVENIDAS`), «Estás aquí» y cada fila a su página, una vez por
  sección y navegador (`pd-bienvenida-<sección>`), y de nuevo desde el avatar
  («Qué hay en esta sección»). Una página nueva en el desplegable de una sección
  lleva su fila ahí, con su frase; una pestaña nueva de Mi colección, también
  (`pestania`, y `soloCuenta` si /cartas no la tiene). Una ventana que se abra
  sola al cargar mira `dialog:modal`, no `dialog[open]`: los Filtros de Mi
  colección están siempre abiertos con `show()` en el PC.
- **El número de cada sección de la barra sale de `js/numeros-seccion.js`**
  (tanda 1139): no pregunta nada, lee lo que ya cuentan la campanita
  (`window.__pdAvisos`) y el sobre (`#navMsgBadge`), y se repinta con el
  evento `pd-avisos`. Los mensajes privados NO cuentan en Comunidad (1169b,
  PINGU: «tengo un mensaje privado y pone que tengo algo en comunidad»):
  Mensajes no está en su burbuja ni en su cajón, así que van solo en el sobre
  y en el avatar (y en la sección Mensajes de una tienda). Un tipo de aviso nuevo que sea de una sección va en
  `seccionDeAviso` (Comunidad el foro, Jugar los torneos, Colección los
  cambios, cruces, alertas de precio y «la tiene una tienda», 1142; lo que se
  habla con una tienda —ofertas, fotos— es de Mensajes, 1264: llega con su
  mensaje, lo cuenta el sobre y no suma en ninguna otra parte; y Deseos y
  cambios cuenta solo `cambio_*` y `trade_*`), y en una fila de
  `SECCIONES_AVISOS` (`js/avisos-prefs.js`, 1149: la tabla de Ajustes; sin
  fila cae en «Otros»). Un aviso se cuenta en UN
  sitio (1142, PINGU: «la campana… ¿tiene sentido?»): la campana y el avatar
  del móvil cuentan solo lo que no es de ninguna sección (`avisosSinSeccion`),
  y su lista va en «Para ti» y «En tus secciones» con la etiqueta de color. Y un
  aviso se da por LEÍDO al abrir la página a la que apunta
  (`casaConLaPagina`: misma ruta y sus parámetros, el ancla no cuenta, la
  portada nunca): un tipo nuevo de aviso lleva un `link` a donde se lee. Y
  lo que se lee así NO se va sin decir qué era (1510, PINGU: «entro y no sé
  qué es lo nuevo»): sale en la franja «Lo nuevo desde tu última visita»
  (`js/lo-nuevo.js`, por `import()` desde `leerLasDeAqui`), queda en
  `window.__pdLoNuevo` y se anuncia con `pd-lo-nuevo` para que la página lo
  marque. El `link` de un aviso nuevo lleva un ANCLA a lo que señala (`#oferta-`,
  `#cruce-<id>`): sin ella la línea no lleva «Ver». La página que se repinta
  entera pone su `[data-lo-nuevo-sitio]` y lanza `pd-lo-nuevo-sitio` al
  repintar; lo que «Ver» busca lleva ese `id` o `data-ancla`. El foro y los
  torneos no salen en la franja (`entraEnLoNuevo`): ya enseñan lo suyo. Y
  también al cambiar de vista SIN recargar (1262: un trato anulado dejaba el
  número porque Cruces se abre desde Mercado con `replaceState`): lo que cambie
  la dirección así lanza `pd-ruta-cambiada` después. Y
  TODOS los avisos, leídos también, están en `/avisos` (1168, `js/avisos.js`):
  la misma fila de la campana (`tramosHtml`), por días y meses, con chips por
  sección (`js/avisos-chips.js`); la campana sigue siendo solo lo sin leer y
  acaba en «Ver todos los avisos». Lo que marque leído desde fuera de la
  campana quita de `window.__pdAvisos` y lanza `pd-avisos-cambiados`, nunca
  `pd-avisos` a pelo. Y un aviso del foro se ve en la tarjeta de SU foro y en
  la fila de SU tema («N para ti», `js/foro-avisos.js`, 1183, PINGU: «no sabes
  dónde entrar»): un aviso nuevo del foro lleva un `link` a `/tema/<id>` o no
  sale ahí. Y la barra pegada (`js/barra-pegada.js`) lleva el índice
  de una guía (`indice`) y un botón a la derecha (`accion`, `ponerAccion`): un
  tema la monta UNA vez, no en cada repintado.
- **El perfil es quién es y CUATRO PARTES** (tanda 1562, PINGU: «estamos
  mostrando demasiadas cosas así de primeras», eligió la 1 de «Perfil desde
  cero»; antes, 1270–1273, 1555 y 1560). Arriba solo quién es: banner, foto con
  el ANILLO de su nivel (`pintarFranja`, de `NIVELES`: nunca un número), nombre
  con check, la línea del @ con nivel y racha (`arrobaHtml`), la bio y las redes
  tras ella (`colocarRedes`). NADA de cifras ni sellos en la cabecera. Debajo,
  las cuatro partes de la web como pestañas (`GRUPOS` de
  `js/perfil-pestanias.js`), cada una con su color: Colección, Aprender, Jugar y
  Comunidad. Algo nuevo del perfil va en la parte a la que pertenece (su panel o
  su `[data-grupo-cab]`), nunca arriba ni en una pestaña nueva: si es una
  pestaña de antes, entra en `GRUPOS`. En el perfil de otra persona una parte
  sin nada no sale (`pestaniaLista`) y se abre por la que más tenga; la tuya,
  por Colección. «Invita a tus amigos» está en el menú «Tú» y en Ajustes.
- **El perfil tiene la pestaña «Cambios»** (tanda 887, pedida por
  soyfedeegb en el foro): lo que da y lo que busca una persona, con
  vuestro cruce arriba y la chapa «Cambia · da N · busca M» en la
  cabecera. Lo que da sale de `intercambios_de_persona` (migración 887,
  security definer: solo lo que se enseña); lo que busca, de `user_wants`.
  Una pestaña del perfil que llega tarde y puede no tener nada pasa por
  `pestaniaLista(nombre, visible)` (perfil-pestanias.js), no por tocar
  `hidden` a mano; «Su perfil» desde el Mercado y Cruces abre
  `?ver=cambios`.
- **El punto verde de «en línea» es UNO: `marcarEnLinea` de
  `js/en-linea.js`** (tanda 1140): un avatar con `data-en-linea="<id>"` lo
  lleva si esa persona latió en los últimos 15 minutos y no esconde su
  actividad. Una pantalla nueva con avatares pone el atributo y llama a la
  función, no otra consulta a `online_now`. Y lo que va de pestaña a pestaña
  sin guardarse («escribiendo…») va por `difundir` de `js/vivo.js` (nombre de
  canal fijo), nunca por una tabla. Una carta en un mensaje es el adjunto
  `carta`: de una tienda con `stock_id`, desde el clip con `de`. Responder,
  reacciones, fijar y archivar (1141) salen solo si la fila propia de la
  conversación (pedida con `*`) trae `fijada_at`; las reacciones son las del
  foro (`REACCIONES_MENSAJE`), una por persona y nunca a lo tuyo, y una
  respuesta solo cita un mensaje de su conversación (lo impone la base).
  En la app instalada, «tirar hacia abajo para recargar» (`js/tirar-refrescar.js`)
  no arranca dentro de una caja que se desliza por dentro y no está arriba
  (`dentroDeCajaQueSube`, 1259) ni en una página con `data-sin-refrescar`: una
  conversación lo lleva en el `<body>` (se actualiza sola). Una pantalla nueva
  que se actualice en tiempo real hace lo mismo.
  Cambiar de conversación (o volver a la bandeja) NO recarga (1267, PINGU:
  «te recarga toda la página. No debería»): `pintarDireccion` pinta lo que
  dice la dirección, un clic en captura a otra vista (`esOtraVistaDeMensajes`)
  hace `pushState` y `popstate` hace lo mismo. Lo que el hilo engancha FUERA de
  su caja (ventana, documento, sondeo, vivo) lleva el `signal` del hilo o va en
  `alSoltar`, o seguirá vivo en la conversación siguiente.
- **Un trato no llena la conversación** (tanda 1497, PINGU con su captura:
  «buah, esto es una locura… es horrible»). Cada aviso de un trato es una
  línea gris contada como una persona (`fraseDeEvento`), lo seguido de una
  persona va junto y cada propuesta pasada se queda en una línea
  (`lineasDelHilo`). Un aviso nuevo de trato añade su frase ahí; nunca vuelve
  a ser un globo con su texto entero. Y una regla de `.msg-burbuja.mia` pinta
  rosa todo lo tuyo: lo que no es un globo lo anula con la misma especificidad.
- **Las fotos de los mensajes privados van en un cubo PRIVADO y se piden
  FIRMADAS** (tanda 891). `mensajes-adjuntos` no es público: una carpeta
  por conversación y `mensajes_adjunto_es_mio(name)` en las tres políticas;
  el navegador pide `createSignedUrls` (`js/mensajes-adjuntos.js`, con
  caché) y nunca `getPublicUrl`. Lo que se sube se comprime antes en el
  navegador (`js/imagen-comprimir.js`, 1.600 px y WebP) — si añades otra
  subida de fotos de la gente, pasa por ahí. Borrar un mensaje es marcar
  `deleted_at` («Mensaje eliminado»), no quitar la fila; y lo puro del chat
  (días, visto, no leídos, resumen) vive en `js/mensajes-puro.js`.
- **La imagen que se comparte de un reto lleva siempre el marco** (tanda
  907): la marca y el número arriba, qué es (`lema`), la invitación con
  su enlace y la medalla y la racha (`pintarResultadoReto`), y la foto
  TAPADA (924: desenfocada y con «?», que es la respuesta; ni su nombre en
  `detalle`). Un reto nuevo
  le pasa su `numero` y su `lema`, no un «Reto #N» en el detalle. Lo que
  sale de las preguntas del día (la portada, la chapa) dice el TEMA y no
  el enunciado: el reto es el mismo para todos y no se destripa.
- **Un reto con cartas no sale con una carta sin foto** (tanda 1111, PINGU:
  «que no se pueda entrar al juego»): una COLUMNA de foto llena no es una
  foto que exista. Quien elige pasa por `conFoto` (`netlify/lib/fotos-reto.mjs`,
  que pregunta a la cadena de verdad), la función acepta `?revisar=1` (cambia
  lo que no tenga foto en el día guardado y lo reescribe) y la página entra
  por `traerRetoConFotos` (`js/reto-fotos.js`). Cierra el reto el SERVIDOR
  (`sinFoto`), nunca el navegador solo: lo que no carga aquí puede ser la red
  de quien juega. Un reto nuevo con cartas pasa por las tres cosas.
- **Cada protector de racha cubre UN día sin entrar** (tanda 1424, una
  persona: «tenía 2 protectores, estuve dos días fuera y perdí la racha»). Se
  gastan solos al volver (`checkDailyStreak`, con `diasPerdidos`): con dos
  guardados se pueden faltar dos días; si faltan más días que protectores, la
  racha vuelve a 1 y los protectores se quedan. El aviso de Inicio dice
  cuántos se gastaron. Los días van en UTC, como toda la racha.
- **Un reto acaba con tres salidas y se puede jugar otra vez** (tanda 988):
  `salidasHtml` (retos-ui.js) pinta el siguiente, Compartir y «Jugar otra
  vez»; la partida libre es `?libre=N` (`js/retos-libre.js`), se juega como
  el día `diaLibre(N)` y va en su llave (`claveLibre`): no guarda en la base,
  no suma racha, no se comparte y avisa de que no da XP. Un reto nuevo pasa
  por las dos cosas, y su función de Netlify, con `libre`, no toca la tabla
  del día. Y la hoja de compartir es Instagram (Historia 1080×1920 y
  Publicación) y X, sin pestaña de texto: una pantalla le da la vertical de
  1080×1350 y la apaisada, y la historia la monta la hoja (`historiaDe`).
- **Retar a un amigo es UN enlace al mismo reto** (tanda 1493, PINGU: «atraer a
  que tus amigos entren jugando»): `?reta=<tú>&p=&c=&d=` (`js/reta-puro.js`), con
  la llegada, el cara a cara y el botón en `js/reta-amigo.js`, que NO importa
  retos-ui (lo baja la portada). Un reto nuevo pasa `reta: true` a
  `salidasHtml`, su `marcador` (`p` y `cuenta`, como el de su imagen) y su
  clave en `MEJOR`. El premio de invitar (un protector para cada uno al primer
  reto del invitado) lo da la base (`premio_de_padrino`, migración 1493), nunca
  el navegador; y un protector regalado puede pasar de 2 (tope 3): ganar el de
  la semana no lo baja.
- **«¿Quién es ese Pokémon?» se aclara con cada fallo** (tanda 991): el
  primer intento va borroso (`data-intento` en la escena y su `blur` en
  `css/quien-es.css`), el segundo menos y el tercero es la silueta nítida; la
  XP es +30/+20/+10, en `retos-xp.js` y en `retos_xp` (migración 991, que
  redefine la de la 989 entera). Y /admin → Redes se fue (PINGU: «no sirve
  de nada»): la cuenta de PokeDoc no saca imágenes del reto desde el panel.
- **Un aviso del foro llega UNA vez** (tanda 993): la web avisa al autor, a
  los citados y a los mencionados, y a `forum_avisar_suscritos` le pasa esos
  mismos en `p_ya_avisados`, que se salta (el autor está suscrito solo). **Desde la
  1705 lo hace todo la base** (`foro_avisar`): un camino nuevo no avisa de nada. Y los push dejan
  rastro: `enviar-push` escribe `scrydex_estado.enviar_push` (en `PASADAS`) y
  /ajustes tiene «Enviarme un aviso de prueba» (`push-prueba`), que dice el
  motivo tal cual cuando no sale. En el móvil se INVITA a activarlos (994,
  `js/invitar-push.js`): activarlos solo no se puede, el permiso lo pide un
  toque, y en ese toque lo primero es la pregunta del sistema.
- **Una mención se ENLAZA siempre; se AVISA a cinco** (tanda 1382, PINGU:
  «las menciones en el foro no funcionan bien y sergio.m no lo reconoce por
  el punto»). `perfilesMencionados(html)` busca todas (el tema junta los
  mensajes de la página en un texto: con el tope de cinco, pasados cinco
  nombres en TODO el tema el resto salía en texto plano); quien avisa pasa
  `{ avisar: true }` y se queda en cinco. Y un nombre con punto («@Sergio.M»,
  el que la gente ve) es, por este orden, el usuario con guion, sin el
  punto, quien se llama así de cara a la gente y, solo si nada de eso
  existe, lo de antes del punto (`encajeDe`); el punto del final de una
  frase no es del nombre. La base hace lo mismo en `menciones_de` (migración
  1382, el correo): si se cambia una, se cambia la otra.
- **Escribir en el foro, como un foro** (tanda 1383, PINGU: «el panel se
  debería quedar siempre ahí fijo»; «editar el título del spoiler es
  difícil»; «pensaba que iba a ser más como un código de los foros
  antiguos»). La barra de `.rte-compacta` va PEGADA (`sticky`, bajo el menú)
  porque la caja crece sin scroll (1115); en el móvil es una fila que se
  desliza y, con una paleta abierta, vuelve a filas. El botón dice
  «Spoiler». Un spoiler nuevo empieza por el TÍTULO (seleccionado; Enter baja
  al cuerpo); en el editor el título lleva «Título» delante, no el triángulo,
  y ni el clic ni el espacio lo pliegan. `[spoiler]…[/spoiler]` y
  `[spoiler=Título]…[/spoiler]` se escriben a mano y `sanitizeRichText`
  (`spoilersDeCodigo`) los guarda como el <details>; solo ese código, nada de
  [b] ni [url] (lo eligió PINGU). Y una @mención que no lleva a nadie se avisa
  al escribir (`js/menciones-aviso.js`, desde `engancharAutocompletarMenciones`
  en las `.rte-surface`): subrayado con la Custom Highlight API, que no toca
  el texto, y «¿Querías decir…?».
- **Lo que entra en un spoiler va en sus BLOQUES, nunca en un párrafo**
  (tanda 1387, un usuario: «en los spoilers no se pueden poner imágenes en
  fila… solo una debajo de otra»). El botón Spoiler con algo seleccionado y
  el código `[spoiler]` pasan por `repartirEnSpoiler` (`js/richtext-format.js`):
  lo suelto a párrafos, una fila o una figura tal cual, los bloques vacíos
  fuera. Meterlo todo en un `<p>` dejaba un párrafo dentro de otro, y «Fila de
  2» ya no veía las imágenes («hace falta otra imagen justo detrás»); con solo
  imágenes seleccionadas, se perdían.
- **Cerrar un tema se hace con `cerrarTemas` y su motivo** (tanda 1734, `js/foro-cierre.js`, web y app): nunca un `update` de `is_locked` a
  pelo, o quien entra no sabe por qué. Un motivo nuevo va en `MOTIVOS` **y** en el CHECK de `forum_threads.cierre`. Las ventas de fuera
  (Wallapop, Vinted…) se avisan al escribir y se mandan a Cambios, sin impedir publicar.
- **El paginador del foro es UNO: `js/paginacion.js`** (tanda 990), para la
  lista de temas y un tema largo: «Anterior», páginas con «…» y «Siguiente»,
  y en el móvil cinco casillas sin texto. Antes eran `.page-btn` sin una
  sola regla de CSS. Una lista nueva con páginas pasa por ahí, y va ARRIBA Y
  ABAJO (995, PINGU: «en otros foros siempre está arriba y abajo»): el de
  arriba con `{ arriba: true }`. Su CSS es `css/paginacion.css` (1114): una página que lo
  pinte carga esa hoja. Y el foro ya
  no anuncia «[[Arven]]» en ninguna parte (PINGU: «yo lo obviaría»): el
  código de la 819 sigue, pero no se promete.
- **Un reto solo pregunta lo que se puede saber MIRANDO** (1765): una carta de
  Prize Pack lleva el número de su expansión y un sello igual en las nueve
  series, y «¿De qué expansión es?» pedía la serie. `sePuedeAdivinar`
  (`js/que-expansion.js`) la deja fuera del sorteo y de las opciones; una
  serie nueva así se apunta ahí. Y donde no cabe, `nombreCortoDeSet`.
- **Los retos son seis y el sexto es «Parejas»** (tanda 989): «El reto de
  hoy» (el quiz) salió de `RETOS`, de la portada y del onboarding, y `/reto`
  es un 301 a `/retos`. Un reto nuevo es una entrada de `RETOS`
  (`js/retos-xp.js`), su rama en `retos_xp` (la base) y en la regla de
  `retos_resultados_juego`, en la MISMA migración, y su ficha en el menú.
  Los seis de /retos caben en una pantalla del móvil. Debajo, a la vista, solo
  la clasificación (1718, PINGU: en el móvil no la encontraba nadie); lo demás
  va plegado en «Tu historial» y se carga al abrirlo; si añades algo, va ahí.
  En el PC (desde 1.000 px) la liga de la semana va AL LADO (1154,
  `js/retos-liga.js`: los cinco primeros y tú, de `portada_clasificacion`)
  y los retos a dos columnas; en el móvil esa columna no se pide.
  Y cada final con cuenta dice cómo te mueve en la liga (`data.liga` de
  `guardarResultado`, pintado por `premiosHtml`).
- **Una imagen para redes lleva EL MARCO: `js/redes-marco.js`** (tanda
  1156, PINGU: «que sea todo igual para mantener la concordancia»): el
  degradado de la web con el brillo del color de la SECCIÓN (`acentoDe`),
  arriba el logo y «PokeDoc» con una chapa de lo que es, el título en Outfit
  con lo destacado entre `*asteriscos*`, la pieza en la `caja` que devuelve
  `pintarMarco` y la dirección abajo, en tres tamaños («historia» es la
  publicación de 1080×1350, «larga» la historia de 1080×1920 con
  `historiaPropia`, y «apaisada»). Un generador nuevo pinta su pieza dentro de
  la caja, no otro fondo ni otra cabecera; los retos, la vitrina y las
  partidas ya llevan su fondo y su marca. Las letras y el logo se piden antes
  del primer trazo (`prepararMarco`, que llama la hoja de compartir): un
  lienzo con una fuente que no ha llegado pinta con otra sin avisar. Las
  piezas sueltas (un concurso, un carrusel) las hace Claude con esta misma
  plantilla; no hay generador en /admin (PINGU quitó el de Redes en la 991).
  La tarjeta del ENLACE de una noticia (1157) es la apaisada del marco: la
  dibuja el editor al publicar (`tarjetaDeEnlace`, en JPEG) y va en
  `guides.og_image`, que `meta-social.js` pone delante de la portada; las
  fijas de los retos y `og-default.png` salen de
  `herramientas/tarjetas-1157.mjs` (rama pruebas). Una destacada de
  /novedades se saca en imagen con «Imagen para redes» (solo el equipo,
  `js/novedad-imagen.js`).
- **Una mejora tocha se anuncia con UN carrusel, y solo cuando PINGU lo pide**
  (PINGU, 2026-11-21, con el de «Sugerir»: «cada vez que metas una mejora
  tocha, puedes hacer un carrusel de esos cuando yo te lo pida… necesito que
  utilices imágenes de cartas, que sea la misma estructura porque está
  perfecto»). El molde es `herramientas/carrusel-armonia/` (rama pruebas:
  `carrusel.html` + `hacer.mjs`): seis láminas de 1080×1350 con el marco y el
  color de la sección de la función, la palabra clave en color en cada título,
  y por este orden: (1) la portada con la promesa en una frase y un abanico de
  cartas DE VERDAD (las ilustraciones de TCGdex en `high`), (2) cómo se usa con
  capturas REALES de la función funcionando, en móvil, (3–5) una idea por
  lámina, cada una enseñada con cartas y datos calculados por el código de la
  web (nada inventado: si dice un color o una cifra, sale de la función), y
  (6) «Pruébalo» con tres pasos, el abanico y la dirección. Con él, el texto
  del post (gancho, tres o cuatro líneas con emoji, «Pruébalo:» con el
  camino, la dirección y los hashtags) en un `.txt`. Se manda con
  `SendUserFile`; nada se publica solo.
- **Una fiesta (Halloween, 1134) la decide la línea de `data-temporada` de la
  cabecera** de las 52 páginas, por fecha y antes del primer pintado, con su
  hoja (`css/temporada.css`) escrita solo ese día; lo que se enseña de más va
  en `js/temporada.js` (el pop-up «¿Truco o trato?», 1136: una vez por persona,
  `pd-halloween-visto`, nunca encima de otra ventana ni preparando la página).
  Un navegador automático no la ve (`navigator.webdriver`) salvo con
  `?temporada=halloween`: una prueba de una fiesta la enciende así.
  Desde la 1285 esa línea la escribe `generar-temporada.mjs` (`LINEA`): una
  fiesta nueva se añade ahí y se corre el generador, nunca a mano en las
  páginas. El Calendario de Adviento (1285) va por `data-adviento` (sitio
  reservado en Inicio) y lo abre y lo paga la base (`adviento_abrir`, fecha de
  Madrid): la XP o un logro de una fiesta pasan por una función así, nunca por
  el navegador. El rojo de las fiestas es `--adv-*`/`--fiesta-*` (identidad).
  La Navidad (1286) va con los colores de cada uno (no fuerza el oscuro) y su
  decoración no tapa NADA: la nieve son `html::before/::after` con `z-index:
  -1` (detrás del contenido), la guirnalda y el gorro no se pulsan. Un pop-up
  de fiesta sale una vez por persona, nunca encima de otra ventana ni a una
  tienda, y una fiesta nueva con hoja va en `FIESTAS_CON_DECORACION`
  (`js/fiestas-puro.js`) para que el interruptor de Ajustes la apague. Una
  fiesta de UN día dentro de la Navidad es `data-fiesta` (1287), y su módulo se
  engancha en `js/fiestas.js` (app.js solo entra ahí). La broma de Inocentes
  cambia lo que `dittoDe` reconoce por su dirección: una carta, un precio o un
  texto no se tocan nunca. Una cuenta de una fiesta (Nochevieja, 1288) es en
  hora de ESPAÑA (`hoyEnEspana`), no la del aparato, y «Tu año» sale de tus
  filas (`datosDelAnio`): una cifra a cero no se enseña. Y lo que una fiesta
  REGALA sale de lo tuyo y con la regla de siempre (Reyes, 1289: tu «La quiero»
  al precio de la ficha, `valorDe`): nada inventado, sin precio no entra.
- **Lo que enseña algo TUYO al compartir empieza apagado** (tanda 1518, PINGU:
  euros «escondidos por defecto» y enlace «solo si lo activas»): va como
  interruptor de la hoja común (`opciones.interruptores`), que no se recuerda
  de una vez a otra. Y lo público es una FOTO guardada a propósito
  (`tu_anio_publico`, `resumenPublico`), nunca una lectura de tus filas: quien
  abre tu enlace ve lo que elegiste enseñar y nada más.
- **«Tu 2026 en PokeDoc» es UNA página con sus fechas** (tanda 1517, el
  «Wrapped» de las cartas): las fechas viven en `js/tu-anio-fecha.js` (y su
  copia en la línea de temporada, `data-tu-anio`: si cambian, en los dos), las
  cifras en `js/tu-anio-puro.js` y las historias en `js/tu-anio.js`. Una
  historia nueva es un molde en `MOLDES`, su condición en `historias()` (solo
  si hay algo que contar: nada inventado) y su fondo en css/tu-anio.css. La
  tarjeta de Inicio mide lo que su hueco (`.tu-anio-sitio`) y el pop-up sale
  una vez por ola y DESPUÉS de las fiestas (`fiestaPrimero`): una ventana nueva
  de esas fechas mira si hay otra que va antes. El año que viene se cambian `ANIO` y `VENTANA`, la línea de
  temporada y el redirect de netlify.toml; nada más.
  Un FALLO no es «no tienes cartas» (1577: el día 15, PINGU, con miles, vio
  «Aún no hay cartas este año»): `datosDeTuAnio` deja subir el error de leer tus
  cartas y la página dice «No hemos podido calcular tu año» con el detalle y
  «Reintentar», y lo apunta en el registro de errores. Lo secundario (portada,
  «tú frente a PokeDoc», el precio de una línea rara) va con `sinTumbar`: si
  falla, sale sin ello. La carta del año de todos se completa con la del
  catálogo (la pasada nocturna solo trae `image_path`). Y las pruebas que miran
  «antes del 15» tienen que mirar la fecha: el día llega.
  La imagen de compartir es el PÓSTER (1579, `js/tu-anio-imagen.js`, PINGU eligió
  la B): tu número, el abanico de tus cinco del año (`abanico`), tu Pokémon, tu
  energía, tu forma y tus meses, sobre el color de tu energía. UNA imagen en tres
  medidas, y la historia la dibuja él entero (`historiaPropia`). Sin euros por
  defecto; con «Con euros», una línea con lo que vale tu colección.
- **Lo que no existe se pinta CON SALIDA** (tanda 1149): una guía, noticia,
  tema o persona que no está pasa por `pintarNoEncontrado` (`js/no-encontrado.js`:
  la mascota de la 404, el buscador relleno con la dirección y las parecidas), y
  un error de la base que no sea «sin fila» por `pintarSinRespuesta`, que no es
  lo mismo (la 510). Una ficha nueva que pueda no existir hace igual.
- **Los eventos de la agenda (/eventos, 1192–1197) los da de alta el equipo
  en /admin → Eventos** y lo puro vive en `js/eventos-puro.js` (días con su
  horario en `horario`, entradas en `entradas`, el .ics, el título y el primer
  mensaje del hilo). Al publicar uno se abre su hilo en el foro «Eventos y
  quedadas» (slug `eventos`, solo el equipo abre temas) y se apunta en
  `eventos.hilo_id`; editar el evento pone al día el primer mensaje, que lleva
  el enlace «a pelo» a la ficha y el foro lo pinta como su tarjeta
  (`js/enlaces-internos.js`). «Voy» es una entrada (`voyHtml`), y la franja de
  arriba sale del logo difuminado (`.ev-ambiente`), no de un cartel que casi
  nunca habrá.
  El hilo lo firma PokeDoc (1198): lo abre `evento_hilo` sin autor y con
  `de_pokedoc`, y la web pinta «PokeDoc» con `firmaPokedoc` /
  `PERFIL_POKEDOC` (`js/foro-comun.js`). Algo nuevo que escriba en el foro
  como PokeDoc pasa por una función así, nunca por un insert del navegador.
- **Un enlace de PokeDoc se ve como lo que es** (tanda 1416, PINGU: «esto sí
  me gusta»): `js/enlaces-internos.js` lo convierte en tarjeta GRANDE si va
  solo en su línea y en PASTILLA si va en una frase, en el foro, las guías,
  los comentarios y Mensajes. Una página o una ficha nueva que se enlace
  mucho entra en `destinoDe` y en su `de…`; una página fija, en `PAGINAS`
  con la frase de su tarjeta para redes (la prueba 1416 compara las dos). Un
  sitio nuevo con texto de la gente llama a `enriquecerEnlacesInternos` tras
  pintar. Nunca se toca un enlace con texto puesto por quien escribe, ni uno a
  otra web.
  Lo que se CRUZA entre los que van (Quién tiene lo que buscas, 1415) sale de
  lo público y nada más: lo que cada uno da para cambio (`cambio_libres_de`) y
  La quiero; nunca una colección privada, y quien va «sin decirlo» no sale a
  los demás. Lo hace la base (`evento_cruces`), no el navegador.
- **Un reto diario no lleva su respuesta a la página: la corrige la base**
  (tanda 1268, PINGU: «para que ningún listillo haga trampa»). La función del
  día parte lo que elige con `netlify/lib/reto-mesa.mjs`: la MESA (sin ids,
  precios, la buena ni la foto nítida) va a la página y lo del árbitro a
  `retos_arbitro`; cada jugada pasa por `retos_jugar` (`js/reto-arbitro.js`,
  `partida(juego)`), que con cuenta guarda la partida en `retos_partidas` y
  apunta la XP al acabar (`retos_guardar` ya no se llama desde fuera), y sin
  cuenta la lleva en una ficha cifrada. Las fotos de un reto van por
  `/reto-foto` con la dirección cifrada y ya borrosas o en silueta
  (`urlDeFoto`), nunca la nítida con CSS encima. Lo que elige el día lleva la
  semilla del servidor (`semillaDelDia`). Un reto nuevo: su `partir…`, su rama
  en `retos_mover`/`retos_vista`/`retos_resultado` y su prueba en
  `test-tanda-1268`; y si cuenta algo que la web también cuenta (las casillas
  de la carta), la prueba compara las dos.
- **Los errores del panel se miran AGRUPADOS y sin ruido ajeno** (tanda 1385,
  PINGU: «tenemos más de 9k errores… ¿cómo los puedo exportar?»). /admin →
  Errores pide `errores_agrupados` (uno por mensaje: veces, personas, páginas,
  primero, último y traza), descarta un grupo entero con `descartar_errores` y
  exporta CSV (`csvDeErrores`). Y lo que entra pasa dos filtros en
  `js/error-log.js`: un aviso de CSP solo si lo lanza código de nuestro origen
  (`cspEsNuestra`: la extensión del antivirus, Norton/Avast, llenó la tabla con
  «connect-src: …nsvcs.net»), y el mismo mensaje una vez por visita
  (`sessionStorage`). Un registro nuevo de errores pasa por `logError`, que ya
  hace las dos cosas.
- **Un error que no lanza NUESTRO código no se apunta** (tanda 1386: de 9.000
  filas, 4.194 eran del script de analítica de Netlify). `esRuido` mira la
  TRAZA, no solo el mensaje: si no pasa por un `/js/…js` nuestro y viene de
  `/.netlify/scripts/`, de una extensión o del navegador de dentro de otra app
  (`ethereum`, `_META`, `__firefox__`…), fuera; un fallo de red sin fichero
  nuestro, fuera. Lo que SÍ es nuestro con un fallo de red se queda, con su
  `contexto()`. Un ruido nuevo se añade a `esRuido` (y a la limpieza de su
  migración), no se descarta a mano cada semana. Y un apartado que se monta
  tras un `await` comprueba que su caja sigue en la página
  (`seSigueViendo` en `js/ajustes.js`): el usuario puede haberse ido.
- **La entrada de /admin es «Hoy»** (tanda 1119, `admin/js/hoy.js`): lo que
  espera a alguien va en `ESPERAS` (tabla, filtro y fecha) y sale en tarjeta y
  con su número en el menú (`ponerContadorNav`); una cola nueva que espere al
  equipo es una entrada más ahí, no otra cifra suelta. Nada de cifras de
  adorno en «Hoy»: eso es Analítica.
- **Los avisos del equipo son la tabla `avisos`** (tanda 1260, PINGU: «los
  avisos eran un poco pochos»; antes, UN JSON en `site_settings.aviso_global`,
  que sigue saliendo solo sin la migración): varios a la vez, cada uno con sus
  `sitios` (pop-up una vez por persona, franja, tarjeta de Inicio y campanita),
  su imagen (cubo público `avisos`), su botón y sus fechas. El botón LLEVA a un
  enlace por defecto, también en un concurso (1260b, PINGU: «debería ser un
  enlace… apuntarme sería cuando hago un concurso para usuarios registrados»):
  la lista de «Me apunto» (`participar`) se elige a propósito en el editor. Las reglas y las CUATRO piezas que se pintan (`popHtml`,
  `franjaHtml`, `tarjetaHtml`, `campanitaHtml`) viven en `js/aviso-puro.js`:
  las pinta la web (`js/aviso-global.js`, `js/aviso-pop.js`) y la vista previa
  de /admin → Avisos, así que un campo nuevo va ahí, no en otra copia. Un sitio
  nuevo va en `SITIOS_DE_AVISO`, en el `check` de la base y en las dos
  pantallas; un tipo nuevo, en `TIPOS_DE_AVISO` y `PLANTILLAS`. Las cifras
  van por `aviso_contar` (sin quién, una vez por navegador), apuntarse por
  `aviso_apuntarme`, sortear por `admin_aviso_sortear`, y la campanita por
  `admin_aviso_avisar` (al publicar) o `avisos_al_dia` (cada hora, entre las
  10 y las 22): nunca un insert del navegador. `?aviso=<id>` abre su pop-up en
  cualquier página (el enlace de la campanita); una tienda solo ve el de
  mantenimiento.
- **En /admin, «Cartas» es «Marcas legales»** (tanda 1123): las marcas de
  la temporada y, plegadas, las herramientas de diagnóstico. El catálogo se
  llena solo (TCGGO); la marca de cada set y su código de TCG Live se corrigen
  en Colecciones. No vuelvas a poner un importador o un botón de pasada a mano
  en el panel: si una pasada falla, lo dice el semáforo de «Hoy».
  La excepción es «Actualizar desde TCGGO» en el editor de un set (1275, PINGU
  la pidió): las MISMAS pasadas para UNA expansión (`soloEpisodio` en catálogo y
  precios, `soloExpansion` en productos), paso a paso por `tcggo-set-ahora`. Lo
  nuevo que haya que traer de un set va como un paso más ahí (`PASOS`), no en
  otro botón.
  Y una expansión occidental que TCGGO da SIN `cardmarket_id` (Delta Reign,
  1275b: precios sí, ids no) no para el emparejador: se apunta `sinCm` y los
  precios casan por el `tcggo_id` de nuestras cartas, como el japonés. Nunca
  se inventa un id de Cardmarket para ella.
- **Quién usa la app sale en /admin → La app** (tanda 1754, `panel_de_la_app`): la app dice modelo, sistema y versión, y NADA que identifique
  al móvil ni el nombre que le puso su dueño. Guardar algo más obliga a cambiar `privacidad.html` y lo declarado en Google y Apple. Un modelo que
  salga con su código se añade en `nombreDeMovil` (`admin/js/app-puro.js`), sin sacar otra app. Los correos de los testers se comparan y no se guardan.
- **Los textos de los correos los cambia el equipo** (tanda 1122,
  `correo_textos`): asunto como plantilla con `{asunto}`, texto de arriba,
  botón y pie, por tipo. Lo que pinte un correo pasa por `renderFilaDeCola` /
  `renderEmail` con sus `textos` (send-emails los lee una vez por pasada); un
  tipo nuevo de correo va en `EJEMPLOS_DE_CORREO` para salir en el panel.
  El resumen semanal es VISUAL (1488, PINGU: «mucho texto, pocas imágenes…
  la mascota… tipo GIF»): `renderResumenSemanal` a 600 px con la mascota de
  cartero (`/assets/correo/mascota-entregar.gif`, sacado del modelo 3D),
  losas de tu semana, la noticia con su portada, las tres que más suben con
  su foto en PNG (`subenDeLaSemana`, con `js/suben-puro.js`, lo mismo que la
  portada), el lanzamiento, el foro y su botón, la guía y el reto con su GIF.
  El asunto lo da `asuntoDelResumen` (lo tuyo que más tira y lo que sale). Un
  GIF nuevo se saca del 3D con la herramienta de la rama `pruebas` y pesa
  menos de 250 KB; Outlook de escritorio enseña el primer fotograma.
- **Los correos del ciclo los encola UNA función: `correos-ciclo.mjs`** (tanda
  1491, PINGU: «el bloque 1 de correos… para adelante»): bienvenida (al
  confirmar la cuenta), «tu primera racha» (a los tres días, si no ha vuelto),
  «Te echamos de menos» (21–28 días sin entrar, SOLO con algo suyo, uno cada 60
  días) y «Tu mes en cartas» (días 1 a 5, por tandas de 15). Se deduplican por
  `thread_key` en la propia cola y se pintan con las piezas del resumen
  (`cabeceraCiclo`, `losasCiclo`, `cartasCiclo`…). Un correo nuevo de este tipo
  es una pasada más ahí, su `render…` en `PINTA_CICLO`, su texto en
  `TEXTOS_POR_TIPO`, su ejemplo, su nombre en baja-correo y, si se puede
  apagar, su casilla en `EMAIL_TYPES` y su fila en `SECCIONES_AVISOS`. Nunca
  se le escribe a quien no tiene nada que contar.
- **Silenciar y banear llevan motivo y duración** (tanda 1121): se hace por
  `admin_moderar` / `admin_moderar_quitar` (registro en `moderaciones`) y lo
  vencido lo levanta `moderacion_al_dia()` cada hora. Lo que se CUMPLE sigue
  siendo `is_muted` / `is_banned`: una política o pantalla nueva mira esas
  columnas, no la tabla. Un rol nuevo de una persona va en `ROLES` de
  `admin/js/usuarios-admin.js` (y su filtro en `FILTROS`), no en otro botón.
- **El nivel sale SIEMPRE, también «Novato»** (tanda 1137, PINGU: «los que no
  tienen experiencia deberían tener el nivel mínimo»), en Gente y en el foro.
  Y una cifra de «guías» cuenta `kind = 'guide'`: en `guides` viven también
  las noticias.
- **Los niveles de XP y los rangos de colaborador viven en `js/niveles.js`**
  (tanda 1124: diez niveles, de Novato a Maestro con 25.000; rangos Miembro,
  Colaborador, Destacado y Leyenda). Es puro: lo importan la web y la
  insignia de las firmas, sin copias. Un cambio de umbrales va ahí Y en
  `nivel_de_xp` (una migración que además recalcule `level`), y
  `test-tanda-387` compara los dos. Las cifras de XP se pintan con `milesXp`.
- **Lo que se gana en el perfil son «Logros»** (tanda 1117, PINGU: «vamos a
  escoger un nombre para todo»): ni medallas ni trofeos (la medalla de un
  curso es otra cosa). La pestaña es `logros` (`medallas` y `about`, alias), y
  un logro se abre con `abrirLogro` (`js/logro-ficha.js`): lo que hiciste o el
  objetivo (`objetivoDeLogro`, por su condición). Un tipo de condición nuevo
  lleva su frase en `FRASES` y su fila en `TIPOS` de `js/logro-objetivo.js`
  (de ahí sale el desplegable de /admin). Los logros se editan en /admin →
  Logros (`admin/js/logros-admin.js`, 1118), y se dan o quitan a mano solo
  por `admin_logro_dar` / `admin_logro_quitar`, que mueven su XP y lo apuntan
  en `logros_a_mano`: no escribas `achievements` de otra persona a pelo.
- **Un aviso enseña quién o qué con lo que YA lleva** (tanda 1569,
  `js/avisos-caras.js`): la tabla no guarda el autor ni la carta, así que la
  cara sale del usuario de `/usuario/<nombre>` (o del principio del título en
  los tipos de `NOMBRE_DELANTE`) y la carta de `?carta=` / `/carta?id=`. Un
  aviso nuevo que quiera cara o carta lleva ese enlace. Las píldoras de acción
  (`ACCIONES`) son texto dentro del enlace de la fila, no botones aparte.
- **Un término que se entiende viendo una carta la lleva en `js/glosario-cartas.js`** (1738): la ruta de TCGdex con su idioma, mirada antes. Vale
  para la web y las apps. El que no, su icono.
- **El Glosario va por temas y cada término plegado** (tanda 1568): `TEMAS`
  en `js/glosario.js` (Jugar · Cartas · Torneos · Coleccionar). Un término
  nuevo en `glosario-datos.js` se apunta también en su tema; la 1568 lo
  vigila (sin tema cae en «Jugar»). Un enlace a `#id` abre ese término.
- **Comunidad, en el perfil, sin bajar** (tanda 1567): las cifras «con
  PokeDoc» y «en el foro» son botones (`[data-com-ver]`, `verEnComunidad` en
  `js/perfil-pestanias.js`) y debajo se ve una cosa; el foro (`foro-actividad.js`)
  enseña Temas · Mensajes · Comentarios de uno en uno, con 3 filas y «Ver los N».
  El formulario de colgar un post va plegado en «Colgar un post».
- **En el perfil, los logros son UNA tarjeta, como en Steam** (tanda 1565,
  `js/perfil-logros.js`): barra, destacado, las medallas conseguidas en su
  color y las que faltan con SU icono en gris (nunca un candado: el icono dice
  qué es), y «Ver todos» abre la hoja con una fila por logro (qué hay que
  hacer, cuánta gente lo tiene, el avance si la página sabe la cifra: pásala
  en `cifras`). La base NO guarda cuándo se consiguió cada uno: no pintes
  fechas; el más reciente es el último de `achievements`.
- **El Pokémon de un tema de Aprender sale de `pokemonDelTema`**
  (`js/temas-pokemon.js`, tanda 1226, PINGU: «unos Pokémon ahí random»):
  `categories.pokemon` y, sin ella, las palabras del nombre; lo que no casa
  lleva su icono. Nunca `pokemonDe` (una cuenta con el slug) para un tema.
- **«Leída» va en la ESQUINA de la portada de una guía, no debajo** (tanda
  1230, PINGU: «para que no haya cambio entre uno y otro»): `.guia-portada-leida`
  arriba a la izquierda en `--acento`; dentro de `.guia-portada-sobre` solo van
  tema, título y barra, para que nada suba ni baje entre una leída y una sin
  leer. Y Guardados es de guías y noticias: los temas del foro que sigues no
  salen ahí (PINGU: «ocupa demasiadísimo»).
- **La portada sin cuenta vende con lo de dentro** (tanda 1487, PINGU: «más
  visual… que la peña se enganche y que se registre»): el titular con el
  abanico de las tres que más suben (`pintarEscaparate`, la de más en el centro
  y su chapa `#heroSube`) y la mascota saludando, tres cifras, «Con tu cuenta
  puedes» con las cuatro secciones en su color (`data-seccion-color`) y el
  aviso final con la mascota. Va al ancho del mosaico de abajo (el `.hero` de
  style.css le quitaba el aire de los lados). Los huecos de la mascota se
  marcan en home.js SOLO sin cuenta. Y los retos se juegan sin cuenta: al
  acabar, `premiosHtml` pinta «Guarda tu día» con su botón al registro.
- **Una noticia no avisa de sus comentarios** (tanda 1483, PINGU: «la escribo
  como PokeDoc, pero a mí me llegan las notificaciones… y encima pone
  comentario en tu guía»): es del sitio, no de quien la guarda, así que
  `notifyGuideComment` con `esNoticia` no avisa a nadie de «nuevo comentario»;
  responder a un comentario sí avisa a esa persona. Y una guía cuenta como
  leída al llegar a su final AUNQUE se baje más (a los comentarios o al pie)
  antes de los 15 segundos (`setupReadTracking`): lo que se rebasa no cancela
  la cuenta.
- **Una guía tiene UNA señal: «Me ha servido»** (tanda 974, PINGU eligió
  la A): la caja «¿Te ha servido? Sí / No tanto» se fue porque preguntaba
  lo mismo justo debajo. Es `guide_helpful` (`js/guide-helpful.js`, con su
  «ver quién»; «Me gusta» en una noticia) y lo que antes era una media de
  estrellas es «a cuántos les ha servido» (`js/guias-servido.js`). No
  vuelvas a poner una nota ni un segundo botón: lo negativo va por
  «Sugerir una corrección». `guide_reviews` sigue en la base, sin pintarse.
- **Una guía se dibuja con UNA tarjeta** (tanda 316): el molde vive en
  `js/guia-tarjeta.js` y su CSS en `components.css`, porque lo bajan la
  portada Y /aprender. Había dos moldes para el mismo objeto sin una
  clase en común, y el de la portada decía la mitad. (Sigue existiendo
  una tercera FORMA, la fila compacta de /usuarios y /guardados, que es
  otra cosa a propósito.)
- **Una guía o noticia abre con SU portada: `js/articulo-cabecera.js`**
  (tanda 1283, PINGU: «más moderno, más visual»), pura, y la pintan las dos
  mitades de abajo con la misma función; el servidor deja el hueco de la franja
  (`franjaReservadaHtml`). Lo nuevo de la cabecera va ahí, no en una copia. Una
  caja del texto (Consejo, Ojo, Dato) es una cita con su clase y el rótulo lo
  pone el CSS; un tipo nuevo va en `CAJAS` (richtext-editor), en
  `CLASES_PERMITIDAS` y en guia.css a la vez.
- **El texto del artículo lo pintan DOS mitades** y tienen que coincidir:
  `js/guia.js` en el navegador y `netlify/edge-functions/meta-social.js`
  en el servidor. Si cambias los envoltorios (`.article-header`,
  `.article-body`) en una, cámbialos en la otra — si no, lo primero que
  ve la gente es el texto sin formato y luego pega un salto.
- **Las citas de Inicio (torneo, evento, lanzamiento) miden LO MISMO** (tanda
  1420, PINGU con la captura: «cuando hay torneo y hay evento, son de tamaños
  distintos»): la rejilla del PC ya estira las cajas de una fila, pero la
  tarjeta de dentro se quedaba en su alto (el torneo en 76, la franja del
  evento en 64). La tarjeta llena su caja (`:is(#torneoPortada, #eventoPortada)
  > * { height: 100% }`) y el torneo es tan fino como la franja (67). Una cita
  nueva de esa fila llena su caja igual, y `test-tanda-1420-pantalla` la mide.
- **Una cifra con su «Ver» dice el singular con UNO** (tanda 1374: el perfil
  ponía «Ver los 1»): «Ver el logro», no «Ver los 1». Y el detalle del torneo
  de Inicio pasa por `subDeTorneo` (js/hoy.js), que no repite la jornada que
  ya trae el nombre de una liga («· jornada 3 · jornada 3 de 3»).
- **El aviso que BAJA es solo de mensajes, tratos y tu ronda** (tanda 1503,
  PINGU eligió lo recomendado de «Más app, segunda tanda»): `bajaElTipo` de
  `js/aviso-baja.js` (`private_message`, `cambio_*`, `torneo_ronda`,
  `torneo_partida`). Un tipo nuevo que deba bajar va ahí, no en otra tarjeta. Lo
  de la campana baja cuando llega en vivo (`alCambiar` de notifications.js) y
  lo que apunta a la página en la que estás no baja (ya se ha leído). Los
  mensajes privados no tienen fila de aviso: quien escribe da un TOQUE sin
  texto al buzón de la otra persona (`difundir` `buzon-<id>`, desde mensajes.js)
  y el sobre (nav-messages.js) pide las conversaciones a la base y baja la
  nueva. Lo que enseña el aviso sale SIEMPRE de la base, nunca del toque: un
  toque falso no enseña nada. Uno a la vez, seis segundos (quieto con el ratón
  encima), fuera con la X o deslizando hacia arriba.
- **Dos toques con el DEDO sobre un mensaje ajeno del foro le dan tu ❤**
  (tanda 1506): `dobleToque(elMensajes, '.foro-mensaje-cuerpo', …, { soloDedo:
  true })` en tema.js pulsa su botón de «me encanta» si no está puesto. Con el
  ratón no (dos clics sobre un texto es seleccionar una palabra), y no sobre
  enlaces, botones, imágenes ni palabras del glosario, que tienen su toque.
- **Y en Mensajes, igual** (tanda 1509): dos toques con el dedo sobre un
  mensaje ajeno (no eliminado) le dan tu ❤. El atajo PONE, nunca quita:
  `cambiarReaccion` alterna, así que solo se llama si tu reacción no es ya
  `love` (si era otra, la cambia por el ❤, como el selector).
- **Una conversación abierta en el móvil es como la de una app** (tanda 1551,
  PINGU eligió la B de «Repaso de la web»): UNA cabecera, la suya (volver,
  foto, nombre, «En línea»); sin la barra de arriba ni la de abajo ni su velo
  (`body.msg-hilo-abierto` en mensajes.css). Lo que se añada a la cabecera de
  la página (`.navbar`) no sale ahí: si hace falta en una conversación, va en
  `.msg-cabecera`. Los avisos de un trato seguidos del mismo día son UNA
  píldora (`pila` de `lineasDelHilo`: el último y «+N»); un mensaje entre
  medias la corta. Y las respuestas rápidas salen de `respuestasRapidas`
  (cambio-propuesta-puro.js) según el paso del trato de arriba: tocarlas las
  deja en la caja, nunca las manda solas. Una frase nueva va ahí, con su caso.
- **Un reto cabe entero en la pantalla y contesta a cada intento** (tanda 1743,
  PINGU: «tiene que ser como más reactivo»). La frase sale de
  `js/reto-reaccion.js`, la misma en la web y en la app: un reto nuevo pone ahí
  la suya, no en su pantalla. El tamaño lo da `css/reto-pantalla.css`: lo fijo
  ocupa lo suyo y la carta, en su caja medida (`cqh`), se queda con el resto;
  nada de alturas restadas a mano. Una pista no cuenta nunca lo que ya has
  acertado, y eso va en la base (`retos_vista`) y en su gemela a la vez. Lo mide
  `test-tanda-1743-pantalla.mjs` en cinco tamaños.
- **El final de un reto cabe en una pantalla del móvil** (tanda 1552, PINGU
  eligió la C de «Repaso de la web»): `salidasHtml` es UN botón grande para
  seguir y tres iconos con su palabra (Retar, Compartir, Otra vez, con su
  `aria-label` largo); los premios son chapas de una fila y «Guarda tu día» una
  franja (`.rj-cuenta[data-guarda]`). Al acabar, `marcarAcabado` pone
  `rj-acabado` en el `<body>` y cada reto esconde lo que ya no se juega (la
  pareja grande, las opciones, la mesa de Parejas, los intentos de Ordena). Un
  reto nuevo llama a `marcarAcabado(terminado())` en su `pintarFinal` y entra en
  `test-tanda-1552-pantalla.mjs`, que mide que el botón de seguir quede encima
  de la barra de abajo de un iPhone 13 sin bajar. Un repaso largo va en una
  fila que se desliza, no en una lista hacia abajo.
- **En /retos, arriba, la semana y «Seguir»** (tanda 1553, PINGU eligió la D de
  «Repaso de la web»): `semanaHtml` (de lunes a domingo, una llamita por día
  jugado; con cuenta, de `numeros.dias`, y sin ella, de las listas de días que
  apunta cada reto en el navegador) y `seguirHtml` (al primer reto sin hacer,
  en el orden de `RETOS`; con los seis hechos, nada). Los seis se encadenan con
  el «Siguiente» del final de cada reto (`siguienteReto`): no hay otro modo de
  jugar ni otra página. Un reto nuevo con su lista de días en el navegador la
  añade a `diasDelNavegador`.
- **Un creador es un usuario con la MARCA, no otra ficha** (tandas 1556 y 1557,
  PINGU: «¿deberíamos hacer otro tipo de perfil de creador?», eligió lo
  recomendado). `is_creator` lo pone el equipo en /admin → Usuarios (rol en
  `ROLES`; nadie se lo da a sí mismo: `solo_admin_da_titulos`); sus temas los
  elige él (`creador_temas`, de `TEMAS`). Lleva el check junto al nombre
  (`checkHtml` de `js/perfil-redes.js`, con su texto al pasar o tocar) y la
  pestaña «Con PokeDoc» (`js/perfil-creador.js`): sus posts (`creador_posts`,
  enlace a SU red y portada en el cubo `creadores`, en su carpeta) junto a sus
  guías, que ya llevan su `author_id` (las NOTICIAS no, 1558: habla PokeDoc
  aunque las firme alguien; `esNoticia`), salvo la que su autor firma como
  creador (1561: `guides.firma = 'creador'`, que solo deja la base a un creador
  en una noticia; `cuentaComoSuya`). Un sitio nuevo que cuente lo de un creador
  usa `cuentaComoSuya`, no `kind`. Las redes de CUALQUIERA van en
  el perfil como nombre de cuenta (`red_*`, nunca una dirección: la arma
  `REDES`) y son UN elemento que `colocarRedes` mueve: al lado del nombre en el
  móvil, al final de las cifras en el PC. Comunidad → Creadores (`/creadores`,
  `js/creadores.js`) es SOLO la lista (1558, PINGU: «no se ve los creadores
  como tal»): una tarjeta por creador y el de la semana (`deLaSemana`, sin
  guardar nada) el primero y con su borde, pero del MISMO tamaño que los
  demás (1575, PINGU: «no me gusta que sea irregular… todos iguales»): todas
  las tarjetas iguales, «Lo último» en 4 cuadraditos de 56 px pegados al pie y
  la frase en una línea. Nada de tarjetas dobles ni miniaturas que crecen.
  Y la ficha es LIMPIA (1576, PINGU: «muy cargado»): cinco filas fijas (banner
  fino · foto, nombre y Seguir · UNA línea gris con temas o frase, sin pastillas ·
  cuatro huecos siempre, punteados los que faltan · el pie en una línea con las
  redes sin caja y «N seguidores ›»). El porqué del de la semana va en su chapa.
  Nada nuevo en la tarjeta sin quitar otra cosa: lo demás se ve en su perfil. El de la semana se lo GANA
  (1573): el que más aportó la semana pasada, sin repetir si otro aportó, con
  su porqué; si nadie aportó, turnos. Quien quiere ser creador entra por
  `/colabora?quiere=creador` (casilla «Soy creador de contenido», redes
  obligatorias); y en su perfil un creador ve «Tu ficha de creador» hasta
  completarla (`fichaHtml`). Lo que cuelga un creador avisa a sus seguidores
  (`creador_post`, 1574, `avisarDePost`), como sus guías
  (`followed_guide_published`): un camino nuevo que publique algo de un
  creador avisa igual, por `createNotification`. Desde la 1572 cada tarjeta
  lleva «Lo último» en miniaturas (para que ninguna quede vacía) y Seguir en la
  fila del nombre, DEBAJO del banner. El check es del azul de PokeDoc (`--navy`,
  tick en `--bg`), nunca rosa, que es el color de Comunidad y sus chapas. El
  check sale SOLO en toda la web (1559, `js/marca-creador.js`) junto a cada
  enlace a `/usuario/<nombre>` con texto, pegado a la última palabra
  (`pegarAlNombre`, 1572: no salta solo a la línea de abajo): un sitio nuevo donde salga un nombre lo ENLAZA a su perfil y ya
  lleva el check (si pinta el suyo grande, `.creador-check`, no se repite;
  `data-sin-check` lo quita). Un nombre de usuario lleva SIEMPRE a su perfil
  (PINGU: «cuando clicas al nombre no te lleva a su usuario»), salvo que toda
  la fila ya sea un enlace a otra cosa; un post nuevo de otra red entra en
  `ENLACE_DE_POST` y en el `check` de la migración a la vez.

- **En el perfil de un creador van SOLO posts donde sale PokeDoc** (tanda 1602, PINGU:
  «son aportes que deberían ser aportes de PokeDoc»). Al colgar se dice cómo sale
  (`COMO` en js/perfil-creador.js, lo mismo que deja `creador_posts_como_ok`; la base
  no deja colgar sin decirlo) y cada post lleva esa chapa y la de su red en SU color
  (`.cpk-chapa[data-red]`: Instagram degradado, YouTube rojo, TikTok y X en negro). Una
  forma nueva de salir PokeDoc va en `COMO` y en el `check` a la vez. El equipo quita un
  post desde el ⋯ del perfil y SIEMPRE se avisa, por la web y por correo
  (`quitar_post_de_creador`; PINGU: «al borrar algo de un creador se le debería
  avisar»). Un motivo nuevo va en `MOTIVOS`/`TEXTO_DE_MOTIVO` y en el `case` de la
  función a la vez (la prueba compara los textos);
  lo que cuenta y lo que no está en /creadores/unete#cuenta, y ahí enlazan el formulario
  y el aviso.

- **La portada de un post enlazado se GUARDA, no se enlaza** (tanda 1584). Las
  direcciones de imagen de Instagram y TikTok llevan firma y caducan en días: una portada
  que apunte a ellas sale rota la semana siguiente. `portada-post` baja la imagen y la web
  la sube al cubo `creadores`. La de YouTube sí se puede enlazar (`i.ytimg.com`, sale del
  ID del vídeo y no caduca). Y la función solo baja de los servidores de fotos de cada red
  (`imagenPermitida`), para no servir de puente a cualquier dirección.

- **El curso tiene portada, escena y franja** (tanda 1586, `js/curso-escena.js`): el primer
  `hook` de un curso se pinta como su portada, y el bloque se envuelve en `conEscena` (dos
  columnas en el PC). Un tipo de bloque nuevo que se juegue con el tablero entero va en
  `DE_TABLERO`; si es para leer, en `DE_LEER`. El porqué al responder va en la franja del
  pie (`pintarFranja`), no dentro de la tarjeta. Y no vuelve «Anterior»: el curso va hacia
  delante y lo fallado vuelve al final.

- **Los cursos se ven en su pestaña, por tema y nivel, sin rutas a mano** (tanda 1588,
  `js/aprender-cursos.js`). Un curso sigue siendo el «ponte a prueba» de una guía, y
  cae solo en su tema (`category_id`) y su nivel (`level`): no hay listas que mantener.
  Lo de cursos (seguir, medallas, oros) va en Cursos, no en Guías. Y desde la 1595 Cursos
  es `/cursos`, una entrada del menú de Aprender como Retos (la misma página que
  /aprender, servida por netlify.toml): nada de filas de pestañas encima de una página
  para ir a otra del mismo menú (PINGU: «Retos ya tiene su sitio en el submenú»). Una
  página nueva de una sección va en el `nav-sub` de TODOS los HTML, con su icono en
  `ICONO_DE_PAGINA` y su clave en `SECCION_DE`. Y un número
  de gente sale de `cifrasDeCursos` o no sale: nunca un «0» ni un «sé el primero» sin datos.
- **El curso de la semana sale de UN sitio: `cursoDeLaSemana`** (tanda 1590,
  `js/curso-semana.js`). Lo elegido en `site_settings.curso_semana` vale solo su semana;
  sin él, el turno, que mira solo los cursos de antes de ese lunes. Quien lo pinte o dé su
  XP (Aprender, el curso, Inicio) lo pregunta ahí: dos cálculos distintos acabarían
  dando el ×2 a un curso y anunciando otro.
- **La insignia de un tema la da el curso al acabar, no cualquier comprobación**
  (tanda 1591). `cursos_tema` solo vale con `extra.temasCompletos`, que rellena curso.js:
  si otra página quiere darla, calcula lo mismo (todos los cursos publicados del tema,
  hechos) y lo pasa. Y el color de un tema sale de `colorDelTema` (temas-pokemon.js) en
  Cursos y en el aro del perfil: no se copia la tabla de colores.
- **/noticias sin banda, y debajo de la grande siempre un número par** (tanda 1600,
  PINGU: «no importa cuántas haya esta semana… a la izquierda hay una abajo del todo y
  a la derecha no»). La primera página trae la grande y doce (`PRIMERA`), las demás
  doce (`rangoDePagina`), todo en un bloque «Antes». Cambiar cuántas van por página
  pasa por `rangoDePagina` y `paginasDe` (noticias-grupos.js), las dos a la vez.
- **Compartir abre en «Enviar»** (tanda 1598, PINGU: «la opción principal debería ser
  compartir en WhatsApp… que luego tú elijas la aplicación»). La hoja común
  (`compartir-hoja.js`) tiene Enviar · Instagram · X, y Enviar manda la APAISADA (la
  vertical es solo para historias). Quien llama dice qué va de entrada: lo tuyo, con la
  imagen; contenido de PokeDoc con su página (guía, noticia, evento, torneo), con
  `enviar: 'enlace'`, porque la app ya pinta su tarjeta. Sin hoja del sistema, WhatsApp
  Web (`enlaceDeWhatsApp`). Una pantalla nueva que comparta pasa por esta hoja.
- **Instagram no le da su vista previa a un servidor** (tanda 1597). La portada de un
  post se intenta con la og:image (como el robot de WhatsApp) y, si no llega, con la
  página de insertar (`/embed/captioned/`). Aun así puede fallar: por eso un post tuyo
  sin portada lleva «Poner portada». Lo que dependa de leer Instagram desde la función
  tiene siempre su camino a mano.
- **Una cifra que suma cualquiera va por una función, nunca por un update desde la
  web** (tanda 1596). Las lecturas de las guías se sumaban con `update guides` sin
  esperar la consulta (supabase-js no la manda hasta que se espera) y, aunque saliera, la
  RLS solo deja al autor: `view_count` llevaba desde el principio casi a cero y nadie lo
  vio, porque no daba error. Ahora es `sumar_lectura_de_guia` (como `forum_ver_tema`). Una
  consulta que no se espera ni se encadena con `.then` NO SE MANDA.
- **La vista previa del editor de cursos no guarda nada** (tanda 1593). Es
  `curso.html?vista=editor` dentro de un marco, y vive de lo que le manda el editor por
  `postMessage` (`pokedoc-vista-curso`). Con `vistaEditor` no llama a
  `registrarRespuesta` ni guarda progreso: probar una pregunta en /admin no puede tocar su
  % de aciertos. Lo nuevo que guarde algo en curso.js mira `vistaEditor` antes. Y el editor
  cambia la lista de bloques DENTRO del array (`splice`), no la sustituye: el autoguardado
  y el payload leen esa misma lista.
- **Las cuentas de toda la gente salen de una función del equipo, nunca de leer filas**
  (tanda 1594). El panel de /admin → Cursos pide `panel_de_cursos()` (security definer,
  `is_admin()` con su doble factor, solo cuentas): user_progress y course_attempts solo
  dejan ver lo propio, y un `select` desde /admin daría «0» sin error. Sin la función, el
  panel dice que falta y no enseña un «0 empiezan» falso. Y el curso de la semana se elige
  ahí con `{ semana, guide_id, slug, title }`: Inicio necesita el slug y el título.
- **Ser creador se pide en /creadores/unete, no en Colabora** (tanda 1587). Colabora es
  para echar una mano (noticias, guías, foro…); un enlace nuevo a «hazte creador» va a
  `/creadores/unete`. Lo que la solicitud manda va en `experiencia` con el formato de
  `js/creador-solicitud.js`: si se cambia ese texto, /admin deja de entenderlo, así que se
  cambia ahí y en ningún otro sitio. Y una pieza nueva del kit no lleva huecos de
  «@tu_cuenta» ni datos inventados: se descarga tal cual.
- **Bloquear lo hace cumplir la base, no la pantalla** (tanda 1674): `user_blocks` y los disparadores
  `trg_freno_de_bloqueo` en `private_messages` y `trade_offers`. Vale en los dos sentidos. A quien bloquean
  no se le dice NUNCA, ni con un texto distinto ni con una función que se pueda llamar. Lo común a la web y
  la app está en `js/bloqueos.js`: `misBloqueados` da `null` si la tabla no existe, y entonces no se ofrece.
  Una forma nueva de llegar a alguien (un aviso, un reto, una invitación) mira también `hay_bloqueo`.
- **Lo que se reporta de una persona es `content_type: 'user'`** (1674), y un mensaje del foro, `forum_post`:
  Admin los enseña con su nombre y su enlace. Un tipo nuevo va en `REPORT_TYPE_LABELS` y en
  `loadContentPreviews`, o el equipo lee «Contenido eliminado».
