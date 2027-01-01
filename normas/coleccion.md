# Mi colección y las cartas — normas de PokeDoc

> Capítulo de CLAUDE.md (tanda 1333, I4): Mi colección y /cartas, la ficha de una carta, el buscador, deseos, álbumes, el Panel, modo evento y los tratos entre personas. Se lee ENTERO antes
> de tocar esta área. Una norma nueva de esta área va aquí; si vale para
> toda la web, en CLAUDE.md.

- **El buscador de cartas es UNO: `js/buscar-cartas.js`** (tanda 909).
  /cartas → Buscar y la barra de arriba (/buscar, la paleta) llaman a
  `buscarComoEnCartas`; la copia «con las mismas reglas» de /buscar tenía
  otro tope y otro orden (24 por orden alfabético) y el Zapdos ex de 151 no
  salía buscando «zapdos». Si una pantalla nueva busca cartas por lo que
  escribe alguien, pasa por ahí con sus columnas y sus filtros; no copies la
  consulta. Y trae TODAS las que casan (1113: con 120 por orden alfabético
  faltaban la mitad de los Pikachu): un tope de más de 1.000 va por páginas
  (`pedirHasta`). Y /buscar NO pinta su propia lista de cartas (972): la chapa
  «Cartas» y `?en=cartas` llevan a `/cartas?ver=buscar&q=`; lo puro de
  arriba (expansiones que casan, el mejor resultado, las cuentas, «@») vive
  en `js/buscador-puro.js`. En el PC ancho la caja de /buscar ES la de la barra
  (1147: se muda a `#navSearch`; no pongas una segunda). Lo de antes de escribir
  que pide a la red va en `js/buscar-antes.js` (la 909 vigila que `buscador.js`
  no pregunte a `tcg_cards`), y un ejemplo de «Prueba con» va en
  `EJEMPLOS_DE_BUSQUEDA`, que la 1147 pulsa entero: si no da nada, no va.
  **«tipo fuego» y nada más son todas las de fuego** (1738, `soloDeTipo`): sin «tipo», «planta» o «rayo» son nombres. Es lo que escriben los cuadros
  de energía.
  **Lo buscado en el otro catálogo va detrás de los resultados** (1740, `mi-coleccion/tambien-en.js`; app, `piezas/TambienEn.js`), en su caja. En la
  web, una carta del otro catálogo se abre cambiando ANTES de vista: la ficha añade con el `mercado` puesto y la guardaría en el que no es.
  **Lo que se escribe además del nombre** (1733: «full art», un ilustrador, el año, «japonés») se lee en `js/busqueda-pistas.js`: una palabra
  nueva va en `FAMILIAS`, con `antes` solo si ninguna carta se llama así, y se prueba en `test-tanda-1733.mjs`. Las rarezas se filtran con
  `filtroDeRareza` (en japonés `rarity` va vacía). Y buscar entre cartas que ya se tienen a mano es `casaConLoEscrito`, no un `includes` del nombre.
  **Lo que lleva dentro un producto y su PVP salen de TCGGO en el mismo
  listado** (1026, `include_contained_items=1` y `msrp`): tabla
  `tcg_product_contenido` (reescrita entera por producto en cada pasada) y
  `tcg_products.pvp_eur`; la ficha pinta «Qué lleva dentro» con
  `cuentaDelPack` (con algo sin precio, «orientativa», nunca «sale a
  cuenta») y «Viene en» (la misma tabla al revés). Un dato nuevo de un
  producto que TCGGO dé en el listado va en `filaDeProducto` con su columna
  sondeada en la pasada (como `COLUMNAS_1026`), no en otra petición.
  Los productos sellados, con `buscarProductos` (`js/productos-valor.js`,
  968): un `or` por palabra con su traducción (`terminosDeProducto`: «lata»
  es «tin»). Y desde fuera, un producto se abre en `/cartas?ver=productos&
  producto=<id>` (`rutaDeProducto`), que se ve sin cuenta. Lo que TCGGO no
  cuelga de ninguna expansión nuestra (sus episodios 226, «Pokémon», y 225, «Pokémon
  products», desde la 1410) entra por
  `EPISODIOS_SUELTOS` de `tcggo-productos` y sale en «Productos especiales».
- **La ficha de una carta es la de Dex** (tanda 915): carta arriba, versión
  con check, «− Tienes N +» (el «+» suma una IGUAL con Deshacer; otra
  distinta va por «Tus copias» → «Añadir otra copia») y los precios en
  tarjetas por idioma (`tarjetasDePrecio`). Si pintas un precio de carta
  en otra pantalla, usa esas tarjetas. Y `quienLaTiene` sin `todos` es la
  de los que SIGUES: «La quiero» lo dice así.
  En el móvil no lleva mando arriba (920): se cierra arrastrando y se pasa
  de carta de lado; lo que se desliza DENTRO de la ficha se desliza
  (`seDesplazaDeLado`), y las tarjetas de precio son los enlaces (sin botón).
  En el ordenador, con ratón y 1360 px o más, la ficha va AL LADO de la rejilla
  (1687, PINGU la pidió; `carta-al-lado.js` lleva el mismo `#mcEditor` a un panel
  sin modal: flechas para la siguiente, Escape para cerrar; lleva sus filas, no
  las del pop-up, o el botón tapa las versiones, 1728). Más estrecho, el
  pop-up ANCHO y modal de siempre (921): la carta a la izquierda, los datos en
  dos columnas a la derecha. Un mando nuevo de la ficha se mira en los DOS. Una hoja
  que se abra DENTRO de la ficha en el móvil (versión, tus copias) lleva
  `data-sin-arrastre`, o el arrastre de hojas (804) cierra la ficha entera.
  Desde la 1237 (PINGU: «más estilizado todo», con la carta, ♡ y compartir
  donde estaban) «− Tienes N +» es UNA pastilla redonda con los pasos en
  círculo y el «+» en `--acento` (sin copias, la pastilla entera dice «Añadir
  a mi colección»); en el PC del pop-up va debajo de la carta. El precio es
  una caja: tu idioma en grande y los demás en chips (`.pv-con-tarjetas`), en
  una fila en el PC para que quepa sin desplazarse (923). Un mando nuevo de la
  ficha sigue ese molde, no vuelve a las losetas cuadradas.
- **El holo de la carta grande se mueve con el ratón, el dedo y, en el móvil,
  el giroscopio** (`js/carta-holo.js`; 368, 783 y 1408, PINGU: «en el móvil, al
  girar el móvil, se gira la carta un poquito… no pongas ningún mensaje»). El
  giro solo va con `pointer: coarse` y en `.carta-scan-holo` (en las rejillas,
  solo ratón), a 7° y no a 12, con el reposo en TU postura y el dedo por
  encima. No se escribe ningún texto sobre el sensor: en iPhone el permiso se
  pide al primer toque en la carta y solo si no llega ninguna lectura (Chrome
  también trae `requestPermission`). Una carta nueva que deba brillar llama a
  `montarHolo`; no montes otra escucha del sensor.
- **Una carta se abre en su pop-up, en toda la web** (tanda 1043, PINGU:
  «a la ficha completa solo si le das a ver ficha completa»): un oyente de
  `app.js` convierte cualquier clic en un enlace a `/carta/…` o
  `/cartas?…&carta=` en `js/ficha-rapida.js` (lo de /carta en un `dialog`);
  en Mi colección y /cartas, su `#mcEditor` por `window.pokedocAbrirCarta`.
  Una pantalla nueva solo enlaza con `rutaDeCarta`; lo que deba IR a la
  ficha lleva `data-ficha-completa` (el «Ficha completa» del pop-up de Mi
  colección no la llevaba y, hasta la 1237b, volvía a abrir el mismo pop-up).
  La excepción es la lupa (1388): sus enlaces `/cartas?ver=buscar…&carta=`
  NO se convierten en la ficha rápida fuera de Mi colección y /cartas, sino
  que navegan a Cartas › Buscar y abren allí `#mcEditor` (PINGU: «sale este
  pop-up raro… que saliese el pop-up de siempre»).
- **/carta y el pop-up enseñan una carta con LO MISMO** (tanda 998, PINGU:
  «cojamos solo un sitio»): las versiones son las chapas del precio y salen de
  `versionesDeCartas` (con las de a mano), la rareza de `rarezaCrudaDeCarta`
  con `rarity_en` pedida también en el SERVIDOR (`meta-social.js`), y no hay
  un segundo bloque de versiones debajo. Y una carta del buscador se abre en el
  pop-up: la lupa de arriba lleva a `/cartas?ver=buscar&q=…&carta=<id>`
  (`rutaDeCartaEnBuscar`); /carta queda para Google y para los enlaces.
  Cambiar de versión cambia también LA FOTO (1388, `fotoDeVersion` en
  `js/carta-mercado.js`, con `imagen` de `tcg_card_versions`); sin foto
  propia, vuelve la de la carta.
- **Un cambio entre dos personas es una PROPUESTA** (tanda 942): las cartas
  de cada lado (la copia concreta, con su línea), el dinero APUNTADO (quién,
  cuánto y cómo; PokeDoc no cobra ni comprueba) y su estado. Todo pasa por
  las funciones de `supabase-migration-942-propuestas-cambio.sql`; al
  cerrarse, `cambio_mover` mueve las líneas y lo apunta para deshacerlo un
  día. Un camino nuevo para proponer llama a `abrirPropuesta`
  (`js/cambio-propuesta.js`); lo que mueva o reserve cartas de un cambio
  respeta `cambio_reservadas_linea`. Cada uno confirma lo que LE llega (1098):
  el botón lo dice `textoDeRecibido(queRecibe(…))` y quien no recibe nada no
  confirma (`cambio_sin_esperar`); y el dinero se pinta DENTRO del lado de
  quien lo recibe, sumado a su total, nunca en una franja aparte (una venta
  decía «Recibes · 0,00 € — Nada»). Desde la 1099 una propuesta es Cambio,
  Le vendo o Le compro (`tipoDe`), cada carta lleva un precio editable sobre
  el de Cardmarket, y el envío (en mano o por correo) es AUTOMÁTICO desde la
  1108 con la tabla de Cardmarket España → España (PINGU: «hasta 25 €,
  ordinario; más de 25, certificado»): `envioAutomatico` / `enviosDe` en la
  web y `cambio_envio_tarifa` en la base, la MISMA tabla en los dos; quien la
  recibe solo elige eso o en mano al aceptar (`cambio_aceptar` lo calcula) y
  en una venta lo paga quien compra (`pagaElEnvio`). El total de una venta se
  escribe y se reparte entre las cartas (`repartirTotal`, 1106). Un trato se SIGUE en Cruces → «En curso» (1100,
  `#oferta-<id>`) y, desde la 1269 (PINGU eligió la recomendada), también se
  RESPONDE en Mensajes: arriba de la conversación va LA tarjeta de «En curso»
  (`tratosEnTarjetasHtml` con `conEstado`, desde `pintarPropuestasCon`) con su
  pop-up y sus botones, que se encoge a una tira al leer o escribir; no hay otra
  tarjeta ni otros botones. Lo que pasa en un trato llega a la conversación como
  UNA LÍNEA con «Ver» (1101, `propuestaDe`), que abre ese pop-up: un paso nuevo
  avisa por `cambio_avisar`, que le pone el adjunto `propuesta`. «Ya nos
  cambiamos» (795) ya no existe (1269: no movía cartas y cualquiera podía
  marcarse tratos): `cambio_marcar` no abre nada y nadie la llama; un trato se
  apunta SOLO al cerrarse su propuesta (también uno en mano). Lo que se marcó a
  mano antes sigue contando en la reputación; no vuelvas a poner un camino que
  apunte un trato sin propuesta. La dirección de un trato por correo (1102) la pone
  quien recibe cartas y va en `trade_offer_direcciones`, que solo se lee
  por `cambio_direcciones` (la del otro, con el trato aceptado): nunca en
  un mensaje, un perfil ni una consulta directa. Lo enviado y su número de
  seguimiento (1103) pasan por `cambio_enviado`, y las direcciones de un
  trato cerrado se borran a los 30 días (`cambio_direcciones_purgar`, desde
  `cambio_avisar`): lo que lea direcciones respeta ese plazo. Un trato hecho cuenta como cambio
  hecho (`trade_confirmations`): el sello del perfil (`ponerSello`) y
  «¿Qué tal fue?» (`valorarHtml`) salen de ahí (1105); con quién cambias
  solo lo ves tú. El Bizum o PayPal de quien cobra (1107) va como la
  dirección: `trade_offer_cobros` por `cambio_cobro_poner` / `cambio_cobros`,
  y se borra con ella. Lo que está en una propuesta enviada o aceptada no se
  ofrece (1109): lo que liste lo que da la gente cuenta con
  `cambio_libres_de`, nunca con `cambio` a secas. Y en Cruces (1241) lo que ya
  va en un trato vivo con esa persona, o tu carta ya prometida entera, lo quita
  `sinLoDeTratosVivos` (tablon.js): `intercambios_quien_busca` no lo descuenta. La etiqueta del sobre (1110) es
  `js/cambio-etiqueta.js` (por `import()`), con lo que ya trae el trato: nada
  de la dirección sale de ahí a otro sitio.
- **Quien paga también tiene su paso: «Ya te he pagado»** (tanda 1494, PINGU
  comprando por correo: «no me sale el botón de he pagado, ni a dónde puedo
  pagar»). Por correo, quien paga (el dinero, y el envío si lo paga él:
  `loQuePaga`) ve «Págale N €» con el Bizum o PayPal del otro si lo hay, y lo
  dice con `cambio_pagado`, como las cartas con «Ya lo he enviado»; confirma
  quien recibe el dinero, con «Dinero recibido». Un trato aceptado sin Bizum ni
  PayPal no deja al comprador a ciegas: quien cobra lo elige después
  (`cambio_cobro_poner` con `p_como`). Y la ayuda nunca promete un botón que la
  tarjeta no tiene: un paso nuevo cambia los dos.
- **Un trato en revisión no se cierra, y eso lo frena la BASE** (tanda 1500,
  «Algo va mal»): el disparador `trg_cambio_congelado` impide pasar a `hecha`
  con `problema_at`, venga de `cambio_lo_tengo` o de donde sea. No se fía de
  que la web esconda el botón. Lo quita solo `cambio_problema_resolver` (admin).
- **Recordar un trato no lo mueve** (tanda 1498, «Dale un toque»):
  `cambio_toque` y `cambios_recordar` no tocan `updated_at`, porque es lo que
  mide cuánto lleva parado. Una columna nueva del trato que solo apunte un
  aviso, igual. El aviso automático es una vez por parada (`recordado_at`).
- **«Ya te he pagado» avisa; no da el pago por hecho** (tanda 1496, PINGU:
  «si le doy ya he pagado y pasa al siguiente paso sin confirmar que el pago
  está hecho, ¿qué?»). En una venta por correo, quien vende COMPRUEBA el pago
  («Dinero recibido») antes de que le salga «Ya lo he enviado» (`esperaPago`),
  y el paso «Pagar» solo se marca con la confirmación de quien cobra. Nada se
  mueve de colección hasta que confirman los dos.
- **El botón principal de un trato va en la barra fija de abajo** (1496,
  `.cp-t-pie`): se saca el PRIMER `.btn-primary` de lo de ahora y se deja
  dentro de `.cp-tarjeta`, porque los oyentes buscan ahí la dirección, el
  seguimiento o el Bizum. Un botón nuevo que lea un campo lo busca por
  `.cp-tarjeta`, nunca por su sección.
- **Un trato abierto dice primero lo que te toca, y los pasos son los de ESE
  trato** (tanda 1495, PINGU: «los pasos a seguir más claros, dependiendo si es
  una venta, un cambio o una compra»). Arriba, «Ahora te toca» con el `corto` de
  `estadoDe` y UN botón grande: si hay que pagar, mandar o poner un dato, ese
  manda y «Recibido» va en pequeño. Los pasos salen de `pasosDelTrato` (compra,
  venta, cambio, en mano) con quién y cuándo; un paso nuevo del trato se añade
  ahí, no en la tarjeta. Cambiarla y Anular van en «⋯», que es un BOTÓN con su
  menú: un `details` dentro del `details` del trato le da dos `summary` y las
  pruebas que abren la tarjeta por su `summary` dejan de saber cuál pulsar.
- **Un trato abierto es la MESA, el CAMINO y lo que te toca; lo demás, en
  «Detalles»** (tanda 1534, PINGU: «demasiado texto… quiero que sea todo más
  visual»). Arriba, lo que te llega en grande con una línea («Te llegan 2 cartas
  · pagas 57,06 €», `reciboHtml`); debajo, los pasos como un camino de su cara
  a la tuya (`pasosHtml`, que sigue abriendo la lista con «Ver los pasos»); el
  seguimiento, en su pastilla con Copiar y Correos (`.cp-t-seg`). Lo que solo
  INFORMA (a dónde va, cómo se pagó, el envío ya elegido) lleva
  `cp-a-detalles` y `tarjetaHtml` lo muda a «Detalles del trato» con el
  detalle carta a carta, Cardmarket y quién ha confirmado. Lo que hay que
  HACER (poner la dirección, elegir el envío, pagar) no se pliega nunca. Y
  cerrar es un momento (`confirmarCierre` + `celebrarCierre`): «¿Te han
  llegado?» con las cartas, el vuelo (con «reducir movimiento», no vuela) y
  «¡Trato hecho!» con lo tachado de «La quiero» (de `movimientos`), lo que vale,
  «¿Qué tal fue?» y Deshacer: lo que antes se avisaba antes, se dice después.
- **La fila de «En curso» lleva SU camino y su botón** (tanda 1535): el mismo
  `rutaHtml` en pequeño (`.cp-trato-pasos`, con el `aria-label` del paso) y
  «Te toca» con un botón. Solo «Recibido» se hace desde la fila
  (`data-cp-hacer`, NO `data-cp-accion`: el del trato sigue siendo el único con
  ese nombre, y las pruebas lo buscan así); lo que necesita ver el trato
  (pagar con su Bizum, el número del envío, elegir cómo aceptar) abre el trato
  con su verbo. En Mensajes la fila es una FRANJA fina con la ruta CON NOMBRES
  (`rutaConNombresHtml`, 1551), encogida o no.
- **Cómo funciona un trato se cuenta en UN sitio: `js/cambio-ayuda.js`**
  (tanda 1238, PINGU: «me ha dicho: ¿cómo funciona esto? Soy nuevo»): los
  cuatro pasos de ESE trato (`pasosDeAyuda`, por tipo, envío y quién mira), el
  de ahora (`pasoDeAyuda`) y «Para ir seguro», en una hoja que abren «Cómo
  funciona» al proponer, el «?» del pop-up de un trato y «¿Primera vez?» del
  mensaje. Un paso nuevo de un trato cambia esos textos, no otra explicación
  suelta. La franja de la primera vez sale a quien no tiene ningún trato hecho
  (`tocaPrimeraVez`) hasta «Entendido». Y las tarjetas de «En curso» miden lo
  mismo: las cartas van en abanico (tres y «+N»), nunca en fila que crece.
- **Valorar es una sola cosa, a una persona o a una tienda** (tanda 1750): la pregunta con `valorarHtml` + `engancharValorar`, los motivos en
  `js/valoraciones-puro.js` (y en la base, que rechaza los que no conoce) y el estado con `valoraciones_estado`. Entre personas no se enseña lo que
  ha dicho el otro hasta que valoran los dos, ni con QUIÉN fue el trato: solo «Un cambio», «Una venta» o «Una compra».
- **Cómo le han ido los tratos a alguien se dice con UNA carita** (tanda 1567,
  `caritaDe` + `caritaSvg` en `js/cambios-hechos.js`): Excelente ≥98 %, Muy
  bien ≥95, Bien ≥85, Regular ≥70, Mal; sin tratos, «Nuevo» en gris; sin
  valorar ninguno cuenta como bien. En el perfil sale UNA vez (la franja de
  Cambios) y su hoja (`js/perfil-tratos.js`) lleva lo demás; no vuelvas a
  pintar la reputación ni «Tus últimos cambios» en la pestaña. En el perfil de
  otra persona, con quién cambió no sale nunca.
- **La reputación de los cambios es UNA: `reputacionDe` + `nivelDe` +
  `textoDeConfianza`** (`js/cambios-hechos.js`, tanda 1224, PINGU: «que otros
  usuarios vean que has completado trades»): sale de `reputacion_de` (la
  base, con `cambiosDe` de respaldo) y los niveles son Nuevo / N tratos / De
  fiar (5, sin problemas) / Muy de fiar (20, 95 % bien). Los problemas no
  salen nunca como número, solo el tanto por ciento. Una pantalla nueva que
  enseñe a alguien de los cambios pone `data-confianza="<id>"` y llama a
  `ponerConfianza`. Un trato HECHO no está «en curso» (1225: `estaViva` es
  enviada o aceptada; su Deshacer va en el Historial). Y un trato se abre en su pop-up (`.cp-trato-dialogo`,
  1223, `engancharDialogos`): con `showModal` lo de fuera está INERTE, así que
  los avisos van dentro (`toast.js` busca `dialog:modal`). En el PC el
  selector de catálogo de una lista que crece va en la barra
  (`catalogoALaBarra`), movido, no duplicado.
- **Una carta pintada en cualquier pantalla lleva sus marcas** (tanda 943,
  PINGU: «debería estar en todos los lados de la web»): el ✓ de «la tienes»
  y el corazón de «La quiero». Dentro de /mi-coleccion, con
  `marcaDeTengoHtml` + `quieroHtml`, y la vista entra en
  `VISTAS_CON_CORAZON` para que el corazón puesto desde la ficha salga sin
  recargar. Fuera, `data-marca-carta` en la caja de la foto y
  `marcarCartas(raíz)` de `js/marcas-carta.js` (por `import()`), que solo
  pregunta por las cartas que hay en pantalla.
- **Un deseo lleva su VERSIÓN** (tanda 1047): `user_wants.variante` (null =
  cualquiera) casa como el idioma, con la copia sin versión como «normal»
  (`casaVersion`). Un camino nuevo que apunte un deseo pregunta con
  `preguntarDeseo` (`js/idioma-deseo.js`) y pasa por `anadirDeseo`; lo que
  lea deseos pide la columna con `conVariante` (`js/deseo-version.js`), que
  aguanta la base sin la migración; y lo que case deseos con copias (una
  función nueva de la base o del navegador) lleva la versión al lado del
  idioma. Y una versión se PINTA siempre con la chapa de la web
  (`chapaDeVersionHtml`, 1047c, PINGU: «tiene que ser consistente todo lo
  que hacemos»), también la Normal: nada de letras ni de otro dibujo.
  Y la que CONSIGUES sale de la lista (1063): `datos.anadir` y
  `anadirVarias` tachan el deseo que la copia cumple (`cumpleDeseo`, la regla
  de `cambio_mover`), con el aviso y Deshacer (`deseosTachadosPor`); un camino
  nuevo que meta cartas sin pasar por ahí se lo salta. El idioma se pregunta
  SIEMPRE (1064): apuntar varias va por `quererVarias` (una pregunta para
  todas, con lo último elegido), y lo apuntado se cambia desde la ficha
  (`#mcEdDeseos`), el Mercado («Cambiar») o «Idioma» en «La quiero». Y se
  marcan VARIOS (1128, Sergio.M del foro): la ventana devuelve `idiomas` y se
  apunta un deseo por idioma con `idiomasPara` (`js/deseo-idiomas.js`,
  «cualquiera» va solo); cambiar pasa por `planDeDeseos` (se quedan, se
  borran, se añaden). Y las VERSIONES igual (1129): cada pareja idioma ×
  versión es un deseo; la ventana devuelve `combos` (`combosDe`, sin las
  parejas que no existen) y cambiar pasa por `planDeCombos`. Un camino nuevo
  que apunte lee `r.combos`, no `r.idioma` ni `r.variante`. Con versiones la
  ventana es una TABLA idioma × versión, una casilla por deseo (1138, Sergio.M
  otra vez: cruzar todo con todo apuntaba lo que ya tenía), y cambiar toma
  TODOS los deseos de la carta (`usaTabla`), no los de una versión.
- **Cada «Ver todas» del Panel de Mi colección abre LO QUE DICE** (tanda
  1171, PINGU: «que me enseñe los movimientos y que no me lleve a la
  colección a secas»): «Las que más se mueven» abre `?ver=movimientos` y
  «Las que más valen» `?ver=ranking` (`js/mi-coleccion/movimientos.js`, por
  `import()` con `ctxPanel`). Una vista nueva del Panel va en `PESTANAS` y
  en `VISTAS_DEL_PANEL`, en el `data-tambien` del botón Panel, con su
  `<section class="mc-vista-panel">` en la plantilla (y `generar-cartas`),
  la miga «‹ Panel» (`mcVistaVolver`) y `engancharFicha` para sus filas. Y
  el histórico de un periodo se pide por sus EXTREMOS
  (`datos.historicoDeExtremos`): el periodo entero pasa de las 1.000 filas.
  Desde la 1172 son cuatro: «Últimas añadidas» abre `?ver=anadidas` (por
  días, con lo pagado a mano en `?sin=pagado`), «Estadísticas» abre
  `?ver=estadisticas` (`pintarEstadisticas` en panel.js, con idioma y era;
  nada se despliega en el Panel) y «Expansiones» abre la estantería con
  «Solo las empezadas». Una caja nueva de estadísticas va en esa vista.
  **El Panel es el «A · Cartera»** (tanda 1179, PINGU eligió la A de las
  tres propuestas: «muy visuales y que no tengan mucho texto»): la cartera
  a lo ancho (la cifra, cartas · distintas · expansiones, la chapa del mes,
  la gráfica a 140 px en el PC y 112 en el móvil, caja Y dibujo, 1181, y sus periodos; nada más: ni «Este mes / Esta
  semana», ni lo pagado, ni «N cartas no tienen precio») y debajo CUATRO
  bloques con el mismo molde, uno por fila: Movimientos (`fichaDeTiraHtml`,
  precio y % en verde o rojo), Ranking, Últimas añadidas (tiras de ocho en
  el PC, tres en el móvil) y Expansiones en BALDOSAS con el logo (las reglas
  al FINAL de `mi-coleccion.css`, que las filas de la estantería les ganaban
  por orden). Al final, los chips de «Más» (`vistazoDeAcciones`, 1176; lo
  que no es un bloque va ahí). Cambios, Tu mes y las alertas NO son bloques
  del Panel: cada cosa en su pestaña, y las alertas avisan por la campana.
  Lo pagado vive en la ficha de la carta y en Estadísticas (`diapoDelBalance`),
  no en el Panel. Con productos, lo de cartas y productos es una LEYENDA dentro
  de la gráfica (1278, `ponerLeyendaDeProductos`, PINGU: «son 2 líneas más»), no
  otra fila encima. Un bloque nuevo del Panel es una tira con ese molde, con su
  `order` y su «Ver todas» a su vista; una cifra suelta o una frase, no.
  Lo que no es un bloque (una acción, un ajuste) va como chip en «Más»
  (`vistazoDeAcciones`, 1176), no como bloque nuevo; y los bloques se
  llaman como la vista que abren (Movimientos, Ranking). La pantalla Cartas
  se abre solo desde el chip «Todas tus cartas» de «Más» (y por `?ver=cartas`).
- **«Repetida» no existe en la interfaz** (tanda 1179, PINGU: «tengo una
  normal y una reverse y pone que está repetida. No está repetida»): contar
  copias por id llamaba repetida a dos versiones, dos idiomas o dos estados.
  Lo que sobra es lo que TÚ marcas para cambio: Estadísticas enseña «Lo que
  das» (`loQueDas`), el filtro de una expansión es «Para cambio»
  (`album.paraCambio`, `#mcAlbumCambio`) y la línea de «Más» se fue. La
  función `repetidas()` de mi-coleccion.js se queda sin pintarse en ningún
  sitio; no la vuelvas a enseñar.
- **Un bloque de pantalla que no usa todo el mundo va en su módulo y
  entra por `import()`** (tanda 895, R4): el Panel y los deseos de Mi
  colección (`js/mi-coleccion/panel.js`, `deseos.js`) y el editor del
  torneo (`js/torneos/torneo-editor.js`). El estado se comparte por un
  `ctx` con GETTERS Y SETTERS (nunca por copia: cambia a cada momento) y
  las funciones del módulo que la pantalla llama siguen en el principal
  como puentes (`panelMod ? panelMod.f(...a) : panel().then(…)`). Lo que
  otros necesitan síncrono con su valor se queda en el principal. Al mudar
  código, las rutas de `import()` cambian de carpeta, y lo que la pantalla
  pinta sola por otro camino (la estantería desde `cambiarPestania`) no
  puede llegar con el esqueleto puesto o salta. Pasa `libres.mjs` (los
  identificadores libres, SCHEMA 895) a cada módulo nuevo: un `...pTodo()`
  se le escapa a cualquier regex.
- **El Panel de la vez anterior lo pinta el HTML** (tanda 1525): un `<script>`
  tras `#mcCompartir` lee `pokedoc-uv-panel|<id>` con el id de la sesión
  guardada y lo pone antes del primer cuadro (`data-uv-panel`); `iniciar` no lo
  repinta y lo quita si la sesión o la pestaña no son las suyas
  (`olvidarPanelTemprano`). Un hueco nuevo del Panel que llegue tarde va en lo
  que se guarda (`guardarPanel`; «Movimientos», `mcMovidasSitio`, empujaba al
  Ranking al no estar). Y la rejilla de Cartas no se pinta mientras no se ve
  (`cartasPendientes`): lo que la lea desde otra pestaña la pinta antes.
- **Una lista que se abre cada día se pinta primero con lo de la última
  vez** (tanda 894, R2; una pantalla de varios bloques, con `vistaVigilada`,
  984): `js/ultima-vista.js` guarda por id el HTML de unos
  huecos y lo pinta al volver con el punto `html.uv-actualizando` hasta que
  llega lo nuevo. Si añades una pantalla de lista, pásala por ahí: la clave
  lleva a QUIEN mira (o `anon`), se guarda DESPUÉS de pintar de verdad
  (nunca el estado vacío de antes de cargar) y lo pintado desde la caché
  no tiene manejadores propios hasta que se sustituye. Y al salir de la
  cuenta se olvidan todas (`signOut`).
- **En el móvil, lo de arriba de una pantalla es UNA fila de mandos**
  (tandas 1034–1035, PINGU: «demasiados botones apilados», «¿qué pinta el
  título si ya sabes que estás ahí por el menú?»): el título de una
  pestaña que ya dice la burbuja se esconde (visualmente; el h2 queda para
  el lector), los botones de una acción van en una fila con textos cortos
  (`.mc-q-largo` / `.mc-q-corto`), y un selector de catálogo dice
  «Pokémon / Japón». Antes de añadir una fila de botones, mira con
  `herramientas/aud-apilados.mjs` (rama pruebas) que no caiga en dos. Y la
  sección es «Colección» (1036), no «Cartas»; su llave de color sigue
  siendo `data-seccion="cartas"` (`SLUG_DE_SECCION`).
- **Una pantalla de cartas lleva LA barra de la expansión, en UNA fila**
  (tandas 1053 y 1054, PINGU: «que sea todo consistente durante todos los
  sitios donde salgan cartas»; en una fila desde la 1369, «como Dex»: «una
  barra de búsqueda más pequeñita y que no se expanda»): `.mc-una-fila` con
  el buscador pequeño, el catálogo como SLIDE de dos banderas (1381), vista · Apilar ·
  Filtros · Seleccionar · ✕, con las piezas que tengan sentido y en ese
  orden. **Desde la 1512 la barra son los BOTONES DE DEX** (PINGU: «el
  ordenar debería ir fuera… los botones más finos… los filtros desplazables
  hacia un lado»): el buscador fino en su fila (con Seleccionar al lado; en el
  PC, en la línea del nombre) y debajo una fila que se desliza con los iconos
  (vista, Apilar) y Ordenar · Mostrar · Rareza · Tipo · Versión ·
  Precio, 36 px a la vista, de `montarFilaDeFiltros`
  (`js/mi-coleccion/fila-filtros.js`). Cada botón abre la hoja de Filtros con
  SOLO sus grupos (`BOTONES_DE_FILTRO`): hoja de abajo en el móvil, desplegable
  colgado del botón en el PC; dice cuántas cosas lleva puestas, y Ordenar dice
  el orden puesto («↓ Más caras»). Un botón nuevo entra en
  `BOTONES_DE_FILTRO` con sus grupos; un grupo nuevo, en la hoja común, y
  algún botón lo enseña. **Y SIN RUEDA: cada mando de la fila es la MISMA
  pieza** (1523, PINGU: «la rueda es los filtros, pero ya los tenemos a la
  derecha… igualarlos todos… como en Dex»): `.mc-boton-filtro`, con su icono
  y su palabra y a la misma altura. Lo que abre un trozo de hoja lleva ▾
  (`BAJAR`); lo que cambia al tocarlo no abre nada: la vista pasa Cuadrícula →
  Lista → Archivador (y «Páginas ▾», con los bolsillos, sale solo con el
  archivador), y Apilar se pulsa. Ya no hay hoja ENTERA, así que todo grupo de
  la hoja tiene que estar en algún botón (por eso Cartas lleva Expansión,
  Idioma y Más): `test-tanda-1523-pantalla.mjs` lo mira en las seis
  pantallas, y un grupo sin botón es un filtro que nadie puede tocar (el
  idioma de Cartas se quedó así en el primer intento). Con algo puesto —o
  con texto en el buscador, si la pantalla le pasa `buscador`— la fila acaba
  en «Limpiar», que lo quita todo; la ✕ vieja (`.mc-quitar-viejo`) solo se ve
  en Cartas en el PC ancho, donde manda la columna y la fila no está. Y en el
  móvil la hoja de un botón va en BLOQUE, no en flex: Safari aplastaba el
  cuerpo de un `<dialog>` en columna con alto automático y dejaba una fila
  (la captura de PINGU, Rareza con una sola). **El menú de Mi colección es SIEMPRE el tuyo** (1515,
  PINGU: «vuelvo a mi panel y me sale la colección de PokeGordons»): en una
  colección ajena (`?u=`, `coleccionAjena()`) no se enciende y cada botón abre
  la tuya recargando; lo que se mueve DENTRO de la suya (sus pestañas de
  Cartas, una expansión, un Pokémon) conserva el `?u=`, y su Panel y sus
  Cartas se eligen en SU cabecera (`.mc-ajena-vistas`, 1516). Un botón nuevo de
  ese menú hereda las dos cosas. **Y la fila es la de TODA lista de cartas** (1513):
  Cartas, Buscar, la Pokédex, un Pokémon y el Mercado la llevan; una lista
  nueva la monta con `montarFilaDeFiltros` y sus grupos con `data-hoja`. Si
  los grupos se pintan al abrir la hoja, pasa `preparar`, y vuelve a contar
  cuando lleguen los datos (si no, los botones salen escondidos). Con
  botones, la fila de mandos va debajo del buscador y se DESLIZA: se mide
  que la página no se ensanche a 390. Un mando nuevo de
  una lista de cartas entra en la hoja, no en la fila; si de verdad se toca a
  cada momento, va a la fila como `.mc-boton-filtro` con su icono y su
  palabra (1523), y la fila se desliza. La Pokédex (1370) lleva la misma fila con «Kanto ▾» (la
  región, en su hoja `#mcPdxRegionHoja`) en vez de una fila de regiones: un
  selector de muchas opciones que solo cambia QUÉ trozo de la lista se ve va
  en un desplegable de la fila, no en otra fila de chips. Deseos y cambios (1372) va igual: el Mercado es buscar · Ordenar · Mostrar · Seleccionar (sin rueda desde la 1523), con Mostrar, Ordenar e Idioma en `#mcMercadoHoja`; La quiero y Las que doy llevan su «Mostrar» en `#mcDeseosHoja` (una hoja para las dos, de deseos.js). Un chip suelto que filtre una de esas listas va a su hoja, no a la barra. Y Expansiones (1373), en Mi colección y en /cartas: buscar · bandera · Filtros (`#mcEstanteriaFila`), sin lupa ni un piso para el catálogo; el select no se muda a ningún título. **El catálogo es un slide, nunca un desplegable** (1381, PINGU: «mejor que sea un slide entre occidental y japonés, como antes»): la cápsula `.seg` que pinta `pintarVistas` junto al select escondido; en el PC con bandera y nombre, en el móvil solo las banderas. El desplegable del sistema enseñaba su lista de texto (y en móviles con la web vieja guardada, «Pokémon Japón»). **Y en el móvil el buscador crece al escribir** (1381, corregido en la 1381b): la caja llena el hueco que dejan las banderas y los mandos, y al tocarla ocupa la fila entera mientras escribes (los mandos se apartan). NO se recoge en una lupa: la 1381 lo hizo y PINGU, con la captura, «la barra de búsqueda lo ha reducido a nada y hay mucho espacio en la mitad… los filtros deberían ser la rueda, no que ponga Filtros». Las banderas miden 28×20 (la rueda de Filtros se fue en la 1523: cada filtro tiene su botón). Buscar no crece (allí la caja es la pantalla). Una fila nueva con buscador lo hereda de `.mc-una-fila`; si la caja es lo principal, va en la excepción como `#mcBuscarBarra`. «Seleccionar» lleva `data-seleccionar` (un oyente en el
  documento, visible solo con `html.mc-puede-marcar`) y marca por
  `seleccion.js`; una rejilla nueva en la que se marque va en sus `ZONAS`.
  Y su hoja de Filtros es LA COMÚN (1055): los grupos con `data-hoja` en el
  orden y con el nombre de `js/mi-coleccion/hoja-filtros.js` (lo que pinta
  la pantalla entra con `meterEnLaHoja`), lo propio detrás de la raya, y
  abajo «Limpiar» y «Ver N cartas».
- **Lo que se elige en una lista se recuerda** (1756): el orden siempre (`js/recordar.js` en la web, `usarRecordado` en la app); los filtros, de una
  expansión o un Pokémon al siguiente y solo durante la visita. Una lista nueva con orden usa esas piezas, con sus valores válidos. Al recuperar un filtro se
  comprueba que ese sitio lo tiene: si no, la expansión saldría vacía.
- **Ordenar es el MISMO en toda lista de cartas** (tanda 1521, PINGU: «tiene
  que ser para todo»): una expansión con `ORDENES_DEX`; lo que mezcla
  expansiones (Buscar, un Pokémon) con `ORDENES_LISTA` y `ordenGrupoHtml` de
  `js/mi-coleccion/orden-hoja.js`. Un buscador de cartas nuevo usa esa pieza,
  no otra lista de órdenes; si ordena por precio, pide antes los precios y
  enseña el de cada carta, y por un orden que no es de expansión no agrupa por
  expansión. Mostrar e Idioma los viste `vestirHoja` (filas con dibujo y
  banderas): un botón nuevo de Mostrar lleva su palabra en `MOSTRAR`.
- **Cada opción de un filtro lleva su dibujo** (tanda 1512, PINGU: «las
  rarezas no tienen el sello de cada rareza… el tipo de carta… la versión
  también tendría que tener algún icono»): la rareza su sello
  (`marcaDeRarezaHtml`; las de Scrydex con apellido, el de su familia con
  `familia: true`, que en una carta va DETRÁS de la gruesa), la
  energía su símbolo REDONDO (`simboloDeTipoHtml`, `assets/energias-redondas/`;
  su grupo se llama «Tipo de energía», no «Tipo»: está dentro del botón Tipo)
  y su nombre, el tipo de carta el suyo (`iconos-filtro.js`) y la versión la
  chapa de la web (la 1047c). Rareza, tipo de carta y versión van en FILAS con
  su cuenta y su casilla (`segmentar` con `lista`), la rareza de la más común a
  la más rara, y se marcan VARIAS (`<select multiple>`, `elegidosDe`); lo que
  limpie por código avisa con `pd-repintar`. Ordenar lleva el sentido en
  palabras (`ORDENES_DEX`, «Más caras primero / Más baratas primero») y lo que
  no se sabe va siempre al final.
- **El interruptor «Los dos · Occidental · Japonés» va en UNA fila en el
  móvil** (1481, PINGU con la captura: «ocupa demasiado»). Con cuentas de tres
  cifras partía Japonés a otra fila: en el móvil lleva letra `--t-xs` y 8 px de
  aire, y por debajo de 375 solo bandera y cuenta. Una opción más no cabe:
  antes de añadirla, se mide a 375 (`test-tanda-1481-pantalla.mjs`).
- **Marcar arrastrando sale solo** (1723): una rejilla nueva que se marca tocando entra en `REJILLAS` (`js/mi-coleccion/arrastrar-marcas.js`) con su
  clase de «marcando» y su casilla, que lleva `.marcada`. Al encender el modo con el dedo puesto no se repinta la rejilla.
- **Toda lista de cartas lleva «Seleccionar»** (tanda 1057, PINGU: «siempre
  que haya una lista de cartas, un botón para seleccionar cartas todas de
  golpe»): Cartas, expansiones, Pokédex, Buscar, álbumes y «La quiero» ya lo
  llevan; una pantalla nueva de cartas lo lleva en su barra, con la barra de
  abajo de siempre (`.mc-sel`). Y «La quiero» tiene LISTAS
  (`js/mi-coleccion/listas-deseo.js`, migración 1057), que ve solo su dueño:
  lo que enseñe una lista pasa por `cartasDe`. Una lista NO esconde nada
  (PINGU, 1058b: «si la quieres, la quieres»): lo que está en «La quiero»
  cuenta siempre para cruces, Mercado y perfil. El QR de una lista va por
  `evento_lista`.
- **Contenido primero en el teléfono** (tandas 1038–1040, PINGU: «haz todo
  lo recomendado»). Cinco reglas para cualquier pantalla de lista: (1) el
  título que ya dice la burbuja no ocupa sitio (recortado con `clip-path`,
  sigue para el lector), y si en su cabecera hay un botón, el botón se MUEVE a
  la fila de mandos antes de recortarla (`:has`, como `.ap-cab`); (2) lo de
  arriba es UNA fila que se desliza, con los iconos (calendario, «+», lápiz)
  delante de los chips; (3) chips, pestañas y segmentos miden 36 a la vista y
  44 al dedo con la franja `::after` de `movil.css` (iconos y campos, 44 de
  verdad), y una fila de chips que se desliza de lado entra en la lista de la
  1199 (`overflow-y: hidden` y su `padding-block`), o la franja la deja
  moverse en vertical y el iPhone la corta. Ese `padding-block` no lo quita una regla más concreta (la del Mercado lo ponía a 0 y la fila se cortaba por la mitad, 1546): si hace falta pegarla, se devuelve con `margin-block` negativo; `overflow-y: hidden` solo NO basta, el iPhone arrastra igual lo que mide más que la caja (lo vigila `test-tanda-1546-pantalla.mjs`); (4) nada de párrafos de explicación encima: una línea y lo largo
  plegado (`<details>`) o al final; (5) lo que se viene a ver empieza antes de
  los 296 px de un iPhone de 844 (35 %). La 5 la vigila
  `test-tanda-1040-pantalla.mjs` en doce páginas: una página de lista nueva
  entra en su lista `LISTAS`. Aprender es la excepción (1227, PINGU: la banda
  «déjala, no ocupa tanto y queda bien»): su banda se ve en el móvil, y su
  buscador va detrás de una lupa en ella (1229, `ponerBuscador`), no en una fila.
- **En Deseos y cambios y el modo evento, occidental y japonés van cada
  uno en su tramo** (tanda 1033, PINGU: «separado está bien y está
  ordenado»): `porCatalogo` / `conRotulos` (deseos.js) ponen el rótulo como
  una fila más de la rejilla, que sigue siendo una; con un solo catálogo no
  hay rótulo. Una lista nueva de cartas tuyas que mezcle catálogos pasa por
  ahí. Y es UNA lista que crece sola al bajar (1125, PINGU: «mostrar todas
  hacia abajo»; antes, dos filas y «Ver las N» de la 1114): 48 por tanda (24
  en el móvil), occidental y luego japonés con el rótulo pegado arriba, «Los
  dos · Pokémon · Japón» encima, y la dirección guarda catálogo y cuántas
  (`tramo=<vista>:<cat>&hasta=N`, con `replaceState`). Todo en
  `js/mi-coleccion/tramos.js` (`listaQueCrece`, `listaLocalHtml`): una lista
  nueva de cartas tuyas que mezcle catálogos pasa por ahí. El Mercado pide a
  la base solo cada tanda; lo que repinta (un corazón, Seleccionar) rehace lo
  YA cargado, sin volver a pedirlo. Y en el móvil esas rejillas van a TRES por fila (PINGU: «con dos hay
  que bajar demasiado»): lo que se añada a una baldosa cabe en ~110 px.
- **Un álbum hecho desde una lista (La quiero, 1031) es una COPIA de ese
  día** (`crearBinderDeLaQuiero`, albumes.js): la lista y el binder no se
  tocan entre sí, a propósito (se hace para ordenarlo y quitar a mano). Un
  camino nuevo que cree un álbum con lo de otra pantalla pasa por
  `crearAlbum` con `tipo: 'binder'` y sus páginas calculadas, y entra por
  «Empezar un álbum» como un tipo más (`data-tipo`), no por otro diálogo.
- **Una carta se mete en un álbum desde su ficha con `js/en-tus-albumes.js`**
  (tanda 1052): «En tus álbumes» en la ficha de Mi colección, /cartas, /carta
  y el pop-up; la cuenta de dónde cae es `album-sitio.js` (primer hueco libre,
  lo que cabe, página y hueco) y se llega a un bolsillo con
  `enlaceAAlbum(id, pág, hueco)`. Un camino nuevo que meta cartas en un álbum
  desde fuera pasa por ahí, y lo que necesite la forma de un álbum fuera de Mi
  colección importa `album-forma.js`, nunca `archivador.js` (arrastra sus
  clases). Con el álbum CERRADO la cremallera no se ve (PINGU); dentro, sí.
- **Un álbum es un álbum moderno, sin anillas** (tanda 1048, PINGU con dos
  fotos: «un álbum moderno se ve así, y no usa anillas»): hojas cosidas a un
  lomo de tela, fundas de carga lateral con pespunte y la cremallera
  opcional, en `archivadorHtml` (álbumes Y vista «Archivador» de una
  expansión). Lo de dentro no cambia con el tema. En un álbum no hay modo de
  ordenar: se arrastra siempre, se quita soltando en la papelera o con
  «Seleccionar» (siempre con Deshacer), y nada se pinta encima del corazón.
  Fuera, en Mis álbumes (1049), un álbum es su TAPA CERRADA
  (`tapaCerradaHtml`: la misma de la cabecera) o su LOMO en una estantería;
  quien mira elige (`mc-albumes-vista`, en su navegador). Lo que se le añada
  a un álbum (color, acabado, cierre) se pinta en los dos.
  Dentro de un álbum tuyo lo que falta va en COLOR, sin ✓ y con su «+» (1180,
  PINGU: «para hacer álbumes queda feo» el gris); en el Archivador de una
  expansión sigue en gris. La regla va por `#mcAlbArchivador`, no por la clase.
  Su barra son pastillas `mc-chip-mando` (1182): un ciclo Todas → Tengo →
  Faltan, «En color / En gris», Seleccionar y «Personalizar» fuera; «Ocultar
  iconos» va en el ⋯ (PINGU). Gris e iconos son DEL ÁLBUM (`estilo.gris`,
  `estilo.sinIconos`, por `vistaDeAlbum` / `cambiarVista`): un campo nuevo de
  `estilo` se conserva en `estiloCompleto`, o Personalizar lo borra al guardar.
- **La armonía de una página es UNA: `js/mi-coleccion/armonia.js`** (tanda
  1407, PINGU con el post de EyeRis): la huella de una ilustración (3 colores
  en OKLab, viveza, luz y el color de cada borde) sale de su FOTO pequeña de
  TCGdex, una vez, y se guarda en el navegador (`pd-armonia-v1`). «Sugerir»
  (el hueco), «Ordenar la página» y «Llenar los huecos» (el ⋯) son
  `armonia-panel.js`, por `import()`. Lo que se sugiere sale de TUS cartas
  (PINGU eligió lo recomendado: sin migración); sugerir del catálogo entero
  pide la huella precalculada en la base, no pedir miles de fotos en el
  navegador. Un camino nuevo que hable de cómo «queda» una carta junto a otras
  pasa por ahí; el porqué se dice en PALABRAS (`porqueDe`), nunca con la nota.
  Y hacia dónde MIRA el Pokémon no se inventa: sin IA de imágenes no se sabe,
  y una sugerencia al azar engaña. El hueco de un binder tuyo es una CAJA con
  dos botones (`.mc-hueco-elegir[data-hueco]` y `.mc-hueco-sugerir`): un botón
  no lleva otro dentro.
  La imagen de una página («Compartir la página», 1409) es
  `imagen-pagina.js`: sus colores salen de `paletaDePagina`, no de otra cuenta,
  y va por la hoja de compartir común, no por otro diálogo.
  Tus colores (`tus-colores.js`, 1411) sale de la MISMA lectura de la foto,
  pero su color es el VOTO POR PÍXEL de `color-de-carta.js` (1418, PINGU con su
  binder delante: «los colores no están casando»): la mayor mancha de la huella
  dejaba ganar al fondo claro y la media de una mancha inventaba colores (20 de
  113 ilustraciones reales en gris o blanco). Ese fichero es puro y vale para el
  navegador y el servidor: un color de carta nuevo sale de ahí, no de otra
  cuenta. Una carta casi sin color es Clara u Oscura, nunca «gris»; Multicolor,
  Claras y Oscuras no cuentan para «tu color». Las energías no entran
  (`entraEnColores`). La pared son HOJAS de nueve que casan (`hojasDe`) y el
  álbum «Por colores» son esas mismas hojas, con la hoja a medias al final (el
  álbum va de nueve en nueve: una corta en medio corre todas las demás).
  Solo entran ilustraciones (`esDeArte`):
  en una carta normal el color lo pone el marco de su tipo, no el arte.
  Desde la 1419 la huella de cada ilustración la calcula el SERVIDOR con la
  foto grande (`colores-cartas`, tabla `tcg_card_colores`) y el navegador solo
  lee las fotos de lo que aún no está: `huellasDe(…, { delServidor })` con
  `colores-servidor.js`. El equipo corrige el grupo en /admin → una colección →
  Colores (`admin_color_corregir`, columna `color_admin`), y esa corrección se
  pide SIEMPRE fresca (`coloresDelEquipo`), nunca de la caché del navegador.
  Qué entra y los grupos viven en `color-de-carta.js` (`entraEnColores`,
  `GRUPOS`), que es lo que usan la web, el servidor y el `check` de la tabla.
  Se PROBÓ meter todas leyendo solo la ventana del dibujo (1417c) y PINGU lo
  quitó con la pared delante (1417d: «está cogiendo cartas de tipo lucha…
  de tipo agua que, aunque tengan algo de rojo, no casan»): el dibujo de una
  carta normal es pequeño y su fondo lo pone el tipo. No se vuelve a abrir a
  las normales; lo que entra se decide por `esDeArte`.
  Una foto que no se deja leer NO deja a la carta fuera (1417, PINGU: «¿por qué
  solamente reconoce 30 cartas?»): `huellasDe` prueba la que pide quien llama y
  luego el resto de su cadena (`fotosParaLeer`, con TCGdex y pokemontcg.io
  delante). Solo la de TCGdex se quedaba sin las expansiones recién salidas
  y sin las cartas de TCGGO: la carta se veía y su color no. Lo que aun así no
  se lee se CUENTA en la pantalla, nunca «las que no» sin número.
  Y qué es una ilustración se mira TAMBIÉN por el nombre en español de la rareza
  (1417b, la Lugia-EX de Plasma Storm de PINGU, «Rare Ultra»): el inglés tiene
  varias formas para lo mismo y una lista de palabras inglesas se deja alguna.
  Una regla nueva que dependa de la rareza pasa por `rarezaEs`, no por el texto crudo.
- **En una expansión, qué ves y cómo lo ves, a la vista** (1710 y 1711, PINGU: «Favorita, Me faltan y Compartir: muy malas elecciones»):
  Todas · Tengo · Faltan con su cuenta y Apilar | Separar no van dentro de ningún filtro, ni en la app ni en la web; lo que se usa una vez
  (Favorita, Compartir, copiar la lista) va en la cabecera o en «···». Debajo de cada carta va su NOMBRE y su número, nunca el número solo
  ni el precio. Y una región se enseña con sus tres iniciales, no con su primer número (el de Teselia es Victini).
- **Una cuenta larga no se hace de golpe en la app** (tanda 1709): «Tus colores» probaba los 362.880 órdenes de cada hoja dentro de un
  `useMemo` y congelaba también la pantalla de detrás al volver. Lo que crece con la colección se parte en trozos con un `setTimeout 0`,
  se para al salir, y se mide con 300 cartas: en el móvil va varias veces más lento que en el ordenador.
- **Las imágenes de un álbum (1762) las sube cada persona**: PokeDoc no ofrece ninguna (PINGU), ni dibujos ni artes
  de cartas. Viven en `user_albums.fondos` y su cuenta es `encaje.js`, la misma en web y app. Quien busque «el primer
  hueco libre» usa `sitioLibre(album)` con el ÁLBUM entero (con `fondos` y `rejilla`), nunca un `findIndex` propio:
  pondría la carta debajo de la imagen. Y compartir una página no lleva precio.
- **Un binder hecho desde otra vista es `crearBinderCon`** (albumes.js, tanda
  1411; lo usan La quiero, Tus colores y Tus ilustradores): 3×3, en el orden
  que le pasas, sin duplicados y con la tapa guardada. Desde fuera de la
  pestaña de álbumes se crea con `abrirlo: false` y se va a
  `?ver=carpetas&album=<id>`: ese módulo aún no tiene su contexto. Las vistas
  del Panel nuevas (`colores`, `ilustradores`) van en `PESTANAS`, en el
  `data-tambien` del botón Panel y en la lista de secciones de
  `cambiarPestania`; si falta una, la dirección abre el Panel a secas.
- **Un PDF de la web se hace con lienzos y `pdfDeImagenes`** (tiendas-puro.js:
  el Cierre del mes, las etiquetas, el Informe de tu colección de la 1413):
  sin librerías de PDF en el cliente. Las columnas de una tabla caben en el
  ancho MENOS los márgenes (la 1413 sacó el valor fuera de la hoja la primera
  vez), y una lista que puede ser enorme lleva tope de hojas y lo dice.
  Lo que se imprime para RECORTAR (Imprimir los huecos, 1414) va a tamaño real
  en milímetros (63 × 88 una carta) y avisa de imprimir al 100 %; una foto en
  gris se hace con los píxeles (`getImageData`), no con `ctx.filter`.
- **En las apps, igual** (tanda 1739): `AjustesDeAlbum` y `usarCambiarAlbum` (`pantallas/Album.js`), que abren la rueda de dentro y el menú
  de mantener (o el ⋯) de la lista. Lo que se mantiene pulsado se levanta con `piezas/Levantada.js`; no se escribe otro.
- **Un álbum se edita y se borra desde UN sitio: la hoja de
  `album-editar.js`** (tanda 1032), que abren el ⋯ de cada baldosa y
  «Editar álbum» dentro. Un campo nuevo de un álbum (nombre, tapa, portada,
  público…) va en esa hoja y en `cambiosDelEditor`, que escribe SOLO lo que
  cambia; no pongas otro botón suelto de borrar ni otro formulario. El
  menú va FUERA del botón de la baldosa (`.mc-albt-caja`): un botón no
  puede llevar otro dentro. Desde la 1050 la hoja tiene dos pestañas:
  Aspecto («Personalizar»: color, acabado, ventana y portada, hojas, cierre
  y bolsillos, con la vista previa pintada por `archivadorHtml` y
  `tapaCerradaHtml`, nunca una maqueta aparte) y Datos (el ⋯: nombre,
  descripción, público y borrar). El aspecto vive en `user_albums.estilo`
  (jsonb, migración 1050) y se ofrece solo si la fila trae la columna.
- **Lo que se elige de un álbum se elige entre TODAS sus cartas** (tanda 1744): la portada tenía un tope de 40 callado, en la web y en la app. Una
  tira corta vale si al lado hay un botón que abre la lista entera con buscador. En la app, una lista larga dentro de una hoja es `<Hoja lista>`
  con `FlashList`, nunca un `map` en su ScrollView.
- **La hoja de doce es de 4 × 3 y se llama `3x4`** (tanda 1671, RySTCGs y PINGU:
  «no hay ningún álbum con ese layout»): cuatro a lo ancho y tres a lo alto. El id
  es el guardado en `user_albums.rejilla` y en su CHECK, así que no se renombra: las
  medidas salen SIEMPRE de `rejillaDe()`, nunca de leer el id.
- **El modo evento es `/evento` y su QR lleva a `/evento/<usuario>`**
  (tandas 1029 y 1030; antes «feria», 794), que desde la 1426 es su PUESTO DE
  CAMBIOS (`js/evento-puesto.js`, PINGU: «muy visual… y con filtros para buscar
  dentro de cada colección»), no el perfil: cabecera de una línea (Proponer y
  Escribir, o Crear cuenta / Entrar), Da / Busca, buscador y chips pegados
  arriba (lo tuyo, expansión, rareza, precio por tramos y orden, sacados de lo
  que HAY con su cuenta: `evento-puesto-puro.js`) y la rejilla. Lee lo MISMO que
  la pestaña Cambios (`listasDeCambios` + `fichasDeCambios`) y que el cruce
  (`datosDelCruce`, `proponerConElCruce`): un dato nuevo de lo que alguien da o
  busca va ahí y sale en los dos. El perfil entero queda a un enlace, y
  `?cruce=1` en /usuario sigue pintando la caja de siempre. Se ve SIN cuenta. El
  cartel para imprimir (1428) es `js/cartel-modo-evento.js` desde /admin →
  Eventos: un QR nuevo a /evento lleva su `utm_source`, como ese. `/feria`
  es un 301 (hay QRs impresos). Las listas de la página van en CARTAS y se
  guardan CON sus fotos (`pd-evento-v2` + Cache API `pokedoc-evento-fotos`,
  que `sw.js` sirve solo a imágenes de otro origen cuando la red no
  contesta). Un botón nuevo de la página pasa por `datos[lista]`; y lo que
  importe `importar.js` desde una página sin `mi-coleccion.css` se lleva sus
  clases (299): `exportarCsv` vive en `importar-csv.js` por eso.
- **En /mi-coleccion se elige el CATÁLOGO, no el idioma** (tanda 648):
  el occidental (en español) y el japonés, como en la API. Desde la 1368
  (PINGU: «con poner japonés está bien… y occidental con algo que represente
  Occidente») se llaman «Occidental» y «Japonés» en TODOS los sitios
  (selectores, rótulos de las listas, buscador, tienda, Lanzamientos), y el
  occidental lleva su propia bandera, la azul con el mundo
  (`data-idioma="occ"`), nunca la británica: la británica es el IDIOMA inglés
  de una carta, y ahí se queda.
  La vista «en» sigue declarada y escondida. Y la ficha desde el Panel
  busca en la colección ENTERA (`lineasTodo`, `cartaDeLineaTodo`): una
  carta de otro catálogo no está en `cartas` ni en `lineas`, y buscarla
  solo ahí la pintaba como «una que no tienes», sin foto ni precio y sin
  error. Si añades un camino que abra una carta por id, mira en las dos.
- **/cartas se GENERA desde mi-coleccion.html** (tanda 649): es la misma
  pantalla en modo catálogo (`<body data-modo="catalogo">`,
  `modoCatalogo` en `js/mi-coleccion.js`). No edites `cartas.html` a
  mano: toca la plantilla y corre `node generar-cartas.mjs`;
  `test-tanda-649-pantalla.mjs` comprueba que el repo lleva lo que sale
  del generador. Y Mi colección CONSERVA su pestaña de Expansiones: se
  pensó quitarla y PINGU paró («creo que es muy importante»), así que para
  quien tiene cuenta son dos puertas a la misma estantería, a propósito.
  Desde la 1366 vive dentro de «Cartas», que la abre SIEMPRE.
- **El menú de Colección son CUATRO: Panel · Cartas · Cambios · Buscar**
  (tanda 1366, PINGU eligió lo recomendado de «Colección en cuatro», como
  «Jugar en tres»). Expansiones, Pokédex, Álbumes y Productos son las
  pestañas de Cartas: UNA fila (`#mcCartasPestanas`) que
  `ponerPestanasDeCartas` muda a la pantalla abierta y que no sale dentro de
  una expansión, un Pokémon ni un álbum. Una vista nueva de cartas tuyas va
  ahí (botón en la fila, panel en `PANEL_DE_CARTAS`, su `data-tambien` en el
  botón «Cartas» y su regla de esconderse), no como un botón más del menú; y
  lo que busque un botón de pestaña no lo busca solo en `#mcMenu` (la
  bienvenida y los álbumes de la lateral lo hacían). /cartas no lleva la fila.
- **Varias copias iguales son UNA línea, y Editar las cambia todas** (tanda 1599, una
  usuaria: «una en raw y otra en PSA… editas ambas copias sí o sí»). Con 2 o más, el
  editor lo dice y ofrece «Separar una copia» (`datos.separarUna`): inserta una línea de
  1 a pelo (NO por `anadir`, que la juntaría con la igual) y baja la otra; si lo segundo
  falla, se borra la nueva. Dos líneas iguales pueden convivir: no hay clave única.
- **Las señas de una copia se pintan con iconos** (tanda 1599, `js/senas-copia.js`,
  `senasHtml`): la bandera sola, la chapa del estado o la de su casa de gradeo (PSA roja),
  el icono de la versión. «Español · Mint · Holo» en texto queda para títulos, lectores de
  pantalla y mensajes (`senasDe`). Una pantalla nueva que enseñe copias usa `senasHtml`.
  Desde la 1603 (PINGU: «ponme el icono de Holo y el de Near Mint») también la tira
  «Da / Busca» del perfil, «La quiero» en la ficha, Mensajes y la lista de un evento: en
  ningún sitio de cambios se escribe ya «Near Mint · Holo» a la vista. Si la página no
  carga cardmarket.css (banderas y chapa de versión), se pide con `hojaInyectada`.
- **Añadir una carta pasa SIEMPRE por `datos.anadir`, nunca por
  `actualizar`** (tanda 650). El bloque de añadir solo salía en la ficha
  de una carta que NO tenías; con una tuya, el único camino era el
  formulario de EDITAR, y cambiarle el idioma ahí reescribía la línea:
  PINGU añadió una inglesa y «las dos copias son inglesas», sin error.
  Ahora el «+» pegado a la carta abre el diálogo `#mcAnadirDialogo`
  (idioma con banderas, estado, versión, copias, pagado); si ya la
  tienes, la cabecera dice «Ya tienes N» y el formulario está igual a la
  vista (748, sin paso previo). /carta usa LA MISMA hoja. Si añades un
  camino para meter una carta, que llegue a `anadir`.
- **Los precios en memoria son los de TU colección** (tanda 651):
  `guardados` se carga con las ids de tus líneas, así que la ficha de
  cualquier otra carta —el catálogo entero, las japonesas— decía «Sin
  precio» de cartas que sí lo tenían. Quien abra una carta por id fuera
  de la colección pide su fila (`completarPrecioDeFicha`). Y **las tres
  vistas de una expansión son tres selectores**: el pop-up estaba
  enganchado solo al archivador, y en el móvil —cuadrícula— cada carta
  se iba a la página. Si añades una vista, engánchala.
- **Lo que llega TARDE de una pintada vieja no se mete en la nueva**
  (tanda 663). `pintarVistazos` corre dos veces al abrir el Panel y el
  bloque de «las que más se mueven» —una consulta— aterrizaba después de
  la segunda: dos bloques iguales, sin error. Lo que se pinta por su
  cuenta lleva la versión de la pintada que lo pidió (`vistazosVersion`)
  y, antes de ponerse, quita al anterior por id. Es la misma forma que
  `cartaAbierta` en la ficha y que `album.set` en la expansión.
- **Un chip de «últimos N días» solo sale si el histórico CUBRE esos
  días** (tanda 653). Con tres fotos diarias, `diasDelRango(…, '1M')`
  devuelve las tres —tiene dos puntos y no se queja— y el chip habría
  dicho «30 d: +20 %» de un mes que no existe. Lo cazó la prueba en el
  primer verde. Es la 319 con el tiempo: «no se sabe» no se pinta como
  una cifra. Y de la misma tanda: **texto, cifras y marcas de una
  gráfica estirada van en HTML, no en el SVG** —con
  `preserveAspectRatio="none"` un `<text>` se deforma y un `<circle>`
  sale ovalado—, colocados en tanto por ciento del lienzo.
- **Buscar de Mi colección y Mensajes van como la maqueta** (tandas 1231 y
  1232, PINGU: «no como me habías propuesto»): antes de escribir, «Prueba con»
  en una fila y los sets de cuatro. La caja grande se fue en la 1369: Buscar
  lleva la fila de las demás (`.mc-una-fila`), que no cambia al escribir. En Mensajes la
  lista es UNA caja con filas sin borde propio (no una tarjeta por
  conversación) y lo tuyo va teñido del acento con la letra de siempre. Un
  bloque nuevo en esas pantallas sigue el molde, no vuelve a las tarjetas.
- **Un `<select>` cuyo valor no está entre sus opciones se queda con la
  PRIMERA** (tanda 472), y al guardar escribe esa. No da ningún error. Pasó
  con el idioma de una carta: desde la 472 el catálogo japonés solo ofrece
  «japonés», y las cartas japonesas que ya había guardadas dicen
  `idioma: 'es'` — abrir una habría pintado «Japonés» y al guardar le
  habría reescrito el idioma. Si acotas las opciones de un desplegable,
  mete SIEMPRE el valor que la fila ya tiene (`idiomasParaEditar`).
- **Los idiomas de una carta japonesa son los MISMOS en todos los caminos**
  (tanda 1384, un usuario por Twitter: «a la hora de editar una carta solo
  deja elegir japonés… desde añadir cartas individuales sí deja los otros dos
  idiomas asiáticos, aunque desde añadir múltiples tampoco deja seleccionar
  idioma»): añadir una, editarla y añadir varias usan `idiomasParaAnadirEn('JP',
  …, delSet)` (japonés y, si su set los tiene, coreano y chino), con
  `idiomasDeSet` después de pintar. Y Seleccionar → Añadir PREGUNTA idioma y
  estado (`preguntarAnadir`, la hoja de `cambio-varias.js`) salvo para «otra
  copia» de una línea tuya, que lleva los suyos. Un camino nuevo que meta o
  edite cartas ofrece los idiomas por ahí, no por `idiomasDeLaVista` a secas.
- **El idioma con el que se AÑADE sale del selector de catálogo** (tanda
  472), no de una constante ni de una preferencia global: en el catálogo
  japonés no existe una carta en español, así que ofrecerlo era afirmar
  que sí. Y lo que se recuerda se recuerda **por catálogo**
  (`mcTocarIdioma-en`): con una clave única, haber elegido «español» una
  vez te lo llevas al catálogo inglés para siempre. Si añades un control
  que dependa del catálogo, repíntalo en `cambiarVista` **antes** del
  atajo de español↔inglés, que es el cambio más común y el que se sale
  por un `return` sin tocar la memoria.
- **Importar de otra app: el fichero dice ADÓNDE va cada carta, y lo que no lo
  dice no se adivina** (tanda 1459, Ibai: un usuario venía de TheHobbyClub con
  3.226 cartas y PokeDoc le encontraba cero). El CSV de TheHobbyClub dice por
  fila si la TIENES (`have`) o te FALTA (`missing`): lo que falta va a «La
  quiero», nunca a tu colección, elija lo que elija en «Adónde van» —meterla
  sería decir que la tienes—, y una fila sin ninguna de las dos sale en «Sin
  encontrar» con su porqué. La llave que más casa es el **id de producto de
  Cardmarket** (`cartasPorCardmarket`): con él no hace falta expansión ni
  número, y TheHobbyClub y el export de Cardmarket lo traen. Sin número, el
  nombre solo elige cuando en ese set hay UNA carta que se llama así, o cuando
  los ataques del nombre de Cardmarket («Lucario [Vacuum Wave | Fight
  Alone]», en inglés: `ataquesDe` pide los ingleses, no los de la ficha en
  español) dejan una; un sello sobre un Entrenador va a la de número más bajo
  (la normal), pero dos Pokémon con el mismo nombre NUNCA se eligen a ciegas.
  Y la versión que el catálogo no separa (un sello, «solo Cardmarket») entra
  como la normal con la versión en la NOTA de la copia, no inventada.
- **Para Cardmarket, un Pokémon va con su nombre Y sus ataques EN INGLÉS o no
  va** (tanda 1459): sus Wants aceptan pegar una lista («2x Umbreon EX Moon
  Mirage Onyx», help.cardmarket.com), pero un Pokémon con solo el nombre lo
  rechaza o lo casa con otro. Lo que no tenga sus ataques en inglés (lo de
  TCGGO, lo recién salido) se enseña aparte con su enlace a Cardmarket, nunca
  como una línea a medias. Los ingleses salen de lo guardado si
  `detalle_lang = 'en'` y si no de TCGdex en UNA consulta GraphQL con un
  alias por carta, de 40 en 40: nada de una petición por carta. Y «lo que te
  falta de tus colecciones» son las expansiones que TÚ marcas (Ibai: «todas
  las empezadas no creo que sea lo correcto»), nunca todas por defecto.
- **Lo que abres se apunta para «Lo último que has visto»** (tanda 1504,
  PINGU eligió lo recomendado de «Más app, segunda tanda»): `apuntarVisto` de
  `js/vistos.js`, en ESTE navegador (`pd-vistos`, como mucho 16, sin la base).
  La apuntan la ficha (/carta), la ficha rápida, el `abrirCarta` de Mi
  colección (que cubre /cartas), el hilo, el torneo y la guía o noticia. Una
  pantalla nueva que abra una de esas cosas la apunta igual; un tipo nuevo
  lleva su icono y su nombre en `ICONO_VISTO`/`QUE_ES` de `js/search.js`. Una
  carta se guarda por su id y /buscar la pide con su precio de hoy
  (`cartasConPrecio` de `js/buscar-antes.js`); lo demás, con el título y la
  dirección de cuando se vio.
- **Mantener pulsada una carta saca su menú, y dos toques sobre la grande son
  «La quiero»** (tanda 1506, PINGU: «todas menos la 1» de «Más app, tercera
  tanda»). `engancharMenuDeCarta` (app.js) mira cualquier enlace a una carta
  (`enlaceDeCarta`: /carta/… o /cartas?…carta=) FUERA de Mi colección y /cartas
  (con `window.pokedocAbrirCarta` puesto, mantener es seleccionar): el dedo
  quieto 550 ms o el botón derecho abren `js/carta-menu.js` (Añadir, La quiero,
  Compartir, Ver la ficha). Cada acción hace lo de siempre: «Añadir» es la
  ficha rápida con `luego: 'anadir'`, «La quiero» es `laQuiero.alternar`, y lo
  de la lupa (`?ver=buscar`) se abre en Cartas › Buscar. El doble toque
  (`js/doble-toque.js`) pulsa el `#cmQuiero` de la ficha abierta si no está
  puesto; por eso la foto en grande de `.carta-scan` espera 280 ms antes de
  abrirse (lightbox.js) y no se abre si llega el segundo toque. Una acción
  nueva del menú hace lo que hace su botón de la ficha, no otra copia.
- **Una tarjeta de Cruces dice lo que es** (tanda 1548, PINGU: «hay un
  problema: le das…»): `tipoDeCruce` (cambio / compra / venta) da su chapa, su
  verbo y su filtro (`TIPOS_DE_CRUCE`). Una venta o una compra es UN lado con
  sus cartas y lo que se pagaría («te pagaría» / «le pagarías»); nunca un lado
  vacío al lado ni una balanza, que con un lado a 0 decía «Le das 25 € más».
  La balanza (`balanzaDe`) es solo para dos lados y dice de quién son las que
  valen más. Un dato nuevo de un cruce que dependa de qué es sale de
  `tipoDeCruce`, no de mirar `perfecto` o `teDa.length` a mano. Y la rejilla
  no iguala filas (`grid-auto-rows: 1fr` dejaba huecos dentro de las bajas).
- **Proponer es por PASOS** (tanda 1549, PINGU: «mejor ir eligiendo paso a
  paso en vez de una pantalla gigante»): Cartas, Precio, Pago (solo con dinero),
  Envío y Repasar (`pasosDelEditor`), una pregunta por pantalla y el mismo botón
  abajo. Qué es (cambio, venta, compra) lo dicen las cartas (`tipoDe`): no
  vuelvas a poner pestañas. Una opción nueva de la propuesta va en el paso que
  le toca y en una línea del repaso con su «Cambiar»; no en una pantalla aparte
  ni todo junto. Un campo del editor se apunta a cada tecla y se repinta con
  `repintarLuego`, nunca al salir: el repintado se comía el toque en el botón.
  Y el precio de una venta se ESCRIBE (el hueco); los % son atajos.
- **En Cruces, lo nuevo lleva «Nuevo»** (tanda 1510, PINGU: «no sé a qué tengo
  que mirar»): la persona con algo nuevo sube arriba con el borde de la sección
  y su chapa, y la carta concreta lleva «Nueva» (`js/mi-coleccion/cruces-nuevos.js`).
  Lo marcan el aviso que te trajo (`trade_match*` y `trade_busca`, con
  `#cruce-<id>` desde la 1510) y lo que no estaba la última vez que abriste
  Cruces en ESTE navegador (`pd-cruces-vistos:<cuenta>`, leído una vez por
  página para que repintar no lo borre). La primera vez no se marca nada. Un
  lado enseña tres cartas: lo nuevo va delante o se esconde en el «+N». Los
  avisos de cruces dicen QUIÉN (`@iker da una carta que buscas`) y hay el del
  otro lado, «busca una carta que das» (`deseos_avisar`, uno por carta sin
  leer); un aviso de cruces nuevo sigue esa forma y lleva su ancla.
- **La propuesta que te llega es la tarjeta del repaso** (tanda 1550, PINGU
  eligió la A de «Repaso de la web»): `recibidaHtml`, con «Te da ⇄ Le das», una
  línea con icono por cosa y abajo Aceptar · Cambiar algo · No, gracias. Sin el
  camino de pasos: hasta aceptarla no hay trato. Lo que cambió desde la versión
  anterior lo dice `cambiosDesde` en una franja, con lo de antes tachado. Una
  cosa nueva que se proponga (un dato del trato) sale también como línea aquí y
  en `cambiosDesde`, o la otra persona no se entera de que la cambiaste.

- **«La doy» es el mismo `cambio` que Editar** (tanda 1582). El botón de la ficha
  (`#cmDoy`) no guarda nada aparte: escribe `user_collection.cambio` de cada línea, con
  el tope de su cantidad. Si algún día se cambia cómo se da una carta, se cambia en los
  dos sitios a la vez, o «Las que doy», Cruces y el Mercado dirán otra cosa que el botón.

- **Hay DOS fichas de carta** (tanda 1583): la de /carta (`js/carta-mercado.js`, que
  también usa la ficha rápida) y la de Mi colección (`#mcEditor` en `js/mi-coleccion.js`).
  Un botón nuevo en una tiene que ir en la otra, o la gente no lo ve donde más mira: la
  1582 puso «La doy» solo en /carta y PINGU no lo encontraba. Lo común va en un módulo
  aparte (`js/la-doy.js`, `js/la-quiero.js`) que usan las dos.

- **El importador busca cada línea en el catálogo de SU idioma** (tanda 1592, Mikel). No
  se le pide a nadie que cambie de región para importar: `mercadoDeEntrada` reparte y, si
  no conoce la expansión en el suyo, prueba en el otro. Lo que se guarda lleva el `market`
  de la carta encontrada, nunca el de la página. Y lo que se engancha una vez en un diálogo
  que se abre muchas veces lee lo de ESA apertura (`abierto`), no lo de la primera.

- **Una carta se abre en su pop-up, nunca cambiando de página** (tanda 1613, PINGU): un enlace a
  `/carta/…` o `/cartas?carta=…` lo recoge `abrirCartaEnPopup` (app.js); lo que abra una carta
  por código usa `abrirCartaDeEnlace` (ficha-rapida.js), no `location.href`. La ficha completa,
  solo con «Ver ficha completa» (`data-ficha-completa`) o dentro de /carta.
- **La búsqueda parecida va DETRÁS de la exacta** (1613): `buscar_cartas_parecidas` solo se pide
  cuando lo exacto no da nada, y la lista lo dice («nada exacto, las más parecidas»).

- **Lo guardado no depende del catálogo elegido** (tanda 1614): la vista Occidental/Japonés de
  Mi colección (`mc-vista`, `mercado`) decide qué se BUSCA, no dónde se buscan las cartas que ya
  tienes guardadas (álbumes, carpetas, mazos). Esas se piden en su propio catálogo (`m`, el del
  set) y, sin él, en el occidental.
- **Comparar dos colecciones es `frente-a-frente.js`** (1684 en la app, 1687 en la web con `frente-ui.js`): «Te faltan», «Las dos» y
  «Solo tú». Cuenta cartas, no copias, y solo con la colección del otro abierta.
- **El móvil como escáner del ordenador** (1687): `escaner-puente.js` es lo que se dicen la web y la app, por un canal de difusión con un
  código de 128 bits que solo está en el QR. De lo que llega solo se cree la forma, y la carta se busca en el catálogo; nada se guarda hasta
  «Añadir». El botón del Panel sale al equipo (`escanerDelMovil`): al publicar la app, se quita la pregunta.
- **El seguimiento se abre con `enCorreos(numero)`** (1715), en la web y en la app, y siempre se copia el número: si Correos cambia su página, se
  pega y ya. Los envíos de un trato salen de `enviosDelTrato(o)`, nunca de mirar `envio_tipo` a mano.
- **La versión escrita al buscar solo cuenta si lo literal no da nada** (1730, `js/version-dicha.js`): «energía metal» y «poké ball» son cartas. Una
  versión nueva que la gente nombre entra en esa lista, que leen la web y la app.
