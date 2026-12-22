# Jugar y torneos — normas de PokeDoc

> Capítulo de CLAUDE.md (tanda 1333, I4): Torneos (el porte de TrainerArena), Mis partidas, mazos, el motor y el laboratorio. Se lee ENTERO antes
> de tocar esta área. Una norma nueva de esta área va aquí; si vale para
> toda la web, en CLAUDE.md.

- **Los dos Pokémon de un mazo salen de `js/sprites-de-mazo.js`** (tanda
  1221): `spritesDeMazoGuardado(cards, filaDe)` para uno guardado (de su lista,
  como el arquetipo de Mis partidas) y `spritesDeNombreDeMazo(nombre)` para uno
  del que solo se sabe el nombre (una repetición). Una pantalla nueva que
  pinte un mazo con sus Pokémon pasa por ahí. Y el dibujo oficial de un
  Pokémon (portadas de guía, Glosario, Novedades) es `js/arte-pokemon.js`:
  quien solo quiere el dibujo no importa `guia-portada.js`, que arrastra las
  clases de la portada (la 299 lo cuenta). El foro ya no tiene «Lo que se está
  hablando» (PINGU, 1221: «ya tienes a la derecha lo de lo último»): no lo
  vuelvas a poner, ni en el móvil.
- **En Jugar una carta se pinta como en Mi colección y se resuelve a una
  impresión CON ficha** (tanda 913). La foto: filas con `market` y
  `tcg_sets(serie_id,tcg_online_code)` (están en `COLUMNAS` del
  constructor) y `cadenaDeEscaneo(carta, código, calidad)` SIN inyectar
  `cardImageUrl`, que no deja pasar la foto de /admin ni monta la ruta de
  TCGdex a mano. Una pantalla nueva de Jugar que pinte cartas, igual. Y por
  nombre (`mejorPorNombre`): antes una impresión con categoría que una de
  TCGGO sin ficha (Prize Pack, 30 aniversario), y nunca una de TCG Pocket;
  lo que le falte a la que gane se copia de otra de la misma carta
  (`js/constructor/gemelas.js`), sin inventar: la original de un «129/162»
  o lo que todas dicen igual, y lo de jugar solo con los mismos PS.
  Desde la 1281 la ficha de las de TCGGO va EN LA BASE (migración desde
  tcgdex/cards-database y copiando la original de cada reimpresión), pero
  **una expansión nueva que llegue de TCGGO nace otra vez sin categoría**:
  hasta que se automatice, se le hace lo mismo (SCHEMA 1281).
- **Una carta de una lista se busca por su colección y su NÚMERO, en todas
  sus formas, y la que se busca por el nombre sale como la juega Limitless**
  (tanda 1460, Ibai: «hay cartas del formato estándar que PokeDoc no usa en su
  forma estándar como en Limitless»). Las cartas que crea TCGGO no se llaman
  `set-número` sino «tcggo-81961», y numeran a su manera («84» donde la lista
  dice «084», «SVP 225»): el constructor las buscaba por un id que no existe y
  Delta Reign, el 30 aniversario o los Prize Pack se iban al nombre. Una línea
  con código se busca por `set_id` + `local_id` con `variantesDeNumero`, y los
  códigos de promos («SVP» es `svp`, aunque su código sea «PR-SV») están en
  `ALIAS_DE_CODIGO_LIVE` (comun.js), que usan el constructor Y /torneo. Lo que
  se busca por el NOMBRE (repeticiones, laboratorio, listas sin código) pasa
  por `preferirLaDelMeta`: la impresión que más mazos llevan en
  `meta_cartas_dia`, por SECCIÓN, una consulta por nombre
  (`js/impresion-del-meta.js`); sin datos del meta, antes una colección de TCG
  Live que un Prize Pack (`escalon`: los Prize Pack no tienen código), y en un
  Entrenador la de TCG Live aunque lleve una marca rotada si la carta es legal
  por su reimpresión (el Iono). Y la impresión que se enseña (624) nunca pasa
  de una colección de TCG Live a un Prize Pack. Un camino nuevo que resuelva
  cartas pasa por `resolverLineas` o `resolverCarta`, no por otro buscador.
- **Una partida o un torneo de /mis-partidas se comparte en una imagen**
  (tanda 997): `js/partida-imagen.js` (por `import()`) con la hoja de
  siempre y el marco de los retos (`cabecera` e `invitacionAbajo` de
  `reto-imagen.js`). Los sprites, los mismos de la tarjeta
  (`urlsDeSpritesDeMazo`), por `/sprite` y la cadena de respaldos, que un
  lienzo con una imagen sin permiso no se exporta. La historia la dibuja
  ella entera (`historiaPropia`, 997b) y abajo va la marca, sin «Apunta las
  tuyas» (PINGU: «muy cargante»). Desde la 1070 (Ibai: «varias opciones
  para todos los gustos») un torneo tiene cuatro DISEÑOS y los dos, tres
  FONDOS, más «Mi puesto»: los ofrece la hoja con `opciones` y recuerda lo
  elegido. Un diseño nuevo es una función más en `DIBUJO` que pinta en las
  tres formas (`larga`, `historia`, `apaisada`) y pide los colores a la
  paleta `P`, nunca un `#fff` suelto: en «Claro» el texto es oscuro, y en
  «Color» lo que iría del color del fondo va en blanco.
- **«Tu mazo» en /mis-partidas sale de tus mazos guardados o a mano, y es
  UNO: `js/partidas-elegir-mazo.js`** (tanda 1070), en el torneo y en la
  partida suelta. El arquetipo de un mazo guardado se DEDUCE de su lista y se
  enseña («Cuenta como…»); al EDITAR se respeta el que la fila ya tiene (que
  una partida cambie de casilla en la matriz por abrirla es lo que no puede
  pasar). Las rondas de un torneo copian su mazo guardado como copian el
  arquetipo, y lo arrastra el disparador. El mazo predeterminado vive en
  `match_log_ajustes`, privada: nada de lo que dice a qué juegas va en
  `user_profiles`.
  Las rondas de un torneo de PokeDoc se ordenan y se nombran por su
  `round_number` (1133: `ordenDeRondas`, `rotuloDeRonda`, «J4·R1» en una
  liga), nunca por su sitio en la lista; el bye va solo a la tarjeta.
- **El buscador de mazos de /mis-partidas ofrece los ARQUETIPOS del
  catálogo** (tanda 1461, Ibai: «adelante»; deshace la 238, que los quitó
  porque salían sin sprite). Salen con los sprites de sus DOS iconos y la
  chapa «Mazo», delante de la especie suelta a igualdad, y se guardan por su
  id (`a:<id>`), que es como agrupan los de los torneos. Un arquetipo es el
  mazo ENTERO y va en el PRIMER campo (elegido en el segundo, pasa al primero),
  pero desde la 1571 (RySTCGs: «si escoges algo de la segunda opción te quita
  completamente la primera») nada se vacía: un Pokémon al lado de un arquetipo
  lo deja en su Pokémon principal (`especieDeArquetipo`) y se suman; y dos
  sueltos que son los dos iconos de un arquetipo se guardan como él
  (`arquetipoDePareja` en `mazoDe`). No vuelvas a vaciar el campo de al lado:
  con «Dragapult» siendo un arquetipo, eso impedía apuntar Dragapult + otro. El que se llama como una especie
  ocupa su sitio, que la especie sola ya caería en él al agrupar
  (`claveCanonicaDeMazo`). Al editar, el campo vuelve con sus sprites por
  `opcionDeArquetipo`, pero con el nombre GUARDADO.
- **Una ficha de pruebas en otro IDIOMA que producción prueba otra web**
  (tanda 593). Los efectos de los ataques se leían de plantillas inglesas
  porque «el espejo guarda el texto en inglés» — y desde la 330 el engorde
  lo guarda en ESPAÑOL siempre que TCGdex lo tiene. La ficha de pruebas
  estaba en inglés, así que la 462 salió verde con el Budew vetando objetos
  mientras el Budew de verdad no vetaba nada, sin un error. Antes de afirmar
  en qué idioma (o forma) llega un dato, mira quién lo escribe HOY; y si la
  prueba usa una ficha, que sea de la forma de producción — aquí, los
  ~1.300 pares (inglés, español) de tcgdex/cards-database, donde cada
  ataque que se lee en inglés tiene que dar los mismos pasos en español.
- **`closest('[data-x]')` sube hasta la raíz si la raíz lleva `data-x`**
  (tanda 594). Para el CSS de «elegir en la mesa» la raíz llevaba
  `data-elegir="cartas"`, y lo que se toca lleva `data-elegir="<id>"`:
  pulsar «Confirmar» en la barra encontraba la RAÍZ, lo tomaba por una carta
  llamada «cartas» y no hacía nada, sin error. Un atributo de estado en un
  contenedor no puede llamarse como el de los elementos que se buscan con
  `closest()` dentro de él (`data-eligiendo` en la raíz).
- **De QUIÉN son las cartas no dice QUIÉN decide** (tanda 620). El motor
  le pasaba al `ui` `partida` —de quién son las cartas— y con eso no se
  podía girar la mesa: «mira la mano del rival y descarta una» la elige el
  que ataca, y «el rival descarta dos», el rival; las dos llevan `partida:
  op`. Hace falta un dato aparte (`elige`), escrito donde pasa. Cuando un
  parámetro sirve para dos preguntas, la segunda se contesta mal sin error.
- **Una muestra con semilla fija se equivoca SIEMPRE hacia el mismo lado
  en la misma mesa** (tanda 623). «Encontrar una carta» jugaba cada camino
  en 400 repartos al azar: ±3 puntos, y en la mesa de PINGU, «Dudunsparce:
  11 %» donde la cuenta es 7,5 —siempre 11, porque la semilla es fija—.
  Repetirlo no lo destapa, y el orden de dos pasos se decidía por ese
  ruido. Lo que más pesa (dónde está la carta) se reparte por estratos y
  sale exacto; y un «este orden es mejor» se compara reparto a reparto y
  solo se afirma si pasa del azar.
- **Comparar reparto a reparto solo sirve si el azar va EMPAREJADO** (tanda
  630). Para saber si coger de más en un Poffin cambiaba algo, se jugaba el
  camino con y sin y se comparaban los repartos: después de barajar, los dos
  mazos tienen distinto tamaño, la misma semilla da órdenes que no tienen
  nada que ver, y una ganancia de dos puntos no se distinguía del azar —se
  dijo «no cambia nada» de algo que cambiaba—. Lo que decide (dónde cae la
  carta tras CADA barajada) se reparte por estratos y se ata al reparto, y
  entonces sí se ve. Y su pariente: «prepara» quería decir «mueve el mazo»,
  y vaciar la mano antes de Ariana prepara sin moverlo. Un criterio que mira
  un solo efecto se deja los otros sin dar error.
- **Un registro nombra cartas, no impresiones** (tanda 629): «Alakazam» en
  el registro de TCG Live es cualquiera de los Alakazam de la lista. Mirar
  solo la primera impresión con ese nombre hizo que una lista con 3 + 1
  dijera que la cuarta copia «no estaba en la lista». Lo que viene de un
  registro se cuenta por NOMBRE, sumando todas las impresiones.
- **Mis partidas abre en «Resumen»** (tanda 1390, «Jugar con cara de
  juego»): el anillo, el mazo estrella en su panel de juego (violeta en los
  dos temas), las últimas partidas como cartas de color y contra qué ganas y
  pierdes, en `js/partidas-resumen.js` (las cuentas son las de
  `estadisticas-partidas.js`, no otras) y `css/partidas-resumen.css`. Un dato
  nuevo «de un vistazo» va ahí; las gráficas, en Estadísticas. «Contra quién»
  pide 3 partidas o más (un 100 % de una partida no dice nada). La franja de
  arriba (838) ya no existe: no la vuelvas a poner encima de las pestañas.
- **Una fila de ronda de un torneo apuntado cabe en 360 px** (1489, un
  usuario con un Redmi de 393: el rival se montaba sobre la V y «Editar
  torneo» se salía): en el móvil Editar/Borrar bajan a su línea, el nombre
  parte donde haga falta y los botones del torneo saltan de fila. Algo nuevo
  en esa fila se mide a 360 (`test-tanda-1489-pantalla.mjs`).
- **El dibujo oficial de un mazo se pide con `idDeArte(dex)`** (1490): una
  mega lleva un número inventado (20000 + la base) que PokeAPI no tiene, y
  pedido tal cual daba 404 y una losa vacía en medio meta. Un sitio nuevo que
  pinte `artePokemonHtml` con un número de `dexesDeNombre` lo pasa antes por
  ahí (`test-tanda-1490.mjs` vigila los que hay).
- **Estadísticas de Mis partidas es UNA pantalla** (1477, PINGU:
  «demasiadísimo scroll… y demasiado filtro»): a la vista solo el periodo en
  chips y «Tu mazo»; lo demás va en «Filtros», plegado. Cuatro losas, tus mazos
  con su dibujo, contra cada mazo en una rejilla de color (que con un mazo
  elegido ES su tabla de cruces: las tablas de Enfrentamientos se fueron) y UNA
  gráfica. Un dato nuevo entra en una de esas piezas
  (`js/partidas-estadisticas.js`), no como otra lista debajo. Las sueltas van
  en tarjetas por SEMANAS (1478) y los torneos en tarjetas (1479); «Tu último
  torneo» es el más reciente con rondas, de PokeDoc o apuntado.
- **Una cifra nueva al lado de una vieja usa la MISMA definición** (tanda
  628). Las estadísticas nuevas de /mis-partidas sacaban el porcentaje como
  victorias sobre el total, y la matriz de siempre cuenta el empate como
  media victoria: la misma pestaña habría dicho 58% en una tarjeta y 63% en
  la de al lado, las dos «bien hechas». Si la pantalla ya calcula algo,
  se IMPORTA la función que lo hace (`porcentaje`), no se reescribe.
- **Lo que se mide con su caja no se pinta escondido** (tanda 628): los
  gráficos se dibujan con el ancho de su caja, y en una pestaña con
  `display: none` esa caja mide 0. Se pintan al abrirla y se vuelven a
  medir al cambiar el ancho; la prueba comprueba las dos cosas.
- **Meta también va por torneo** (1421–1423, «Los mazos, también por
  torneo»): «Por mazo · Por torneo» en /meta (`?ver=torneos`) y la ficha
  `/meta/torneo/<id>` salen de `meta_torneos` y `meta_resultados`, sin nada
  guardado aparte: el Top, el reparto y «el que más rindió» se cuentan al leer
  en `js/meta/torneos-nucleo.js`. Una cifra nueva de un torneo va ahí, con la
  misma cuenta del periodo que la base (`desdeDePeriodo`). De un jugador solo se
  enseña `nombre_jugador` (la base lo guarda de los de arriba con lista);
  `jugador` es un id interno («lista-12», «pokedoc-…») y no sale nunca.

## Los torneos (sección «Jugar»)

Porte de TrainerArena (github.com/ibaimanso/TrainerArena, de Ibai
Manso) a este stack.

**ABIERTA A TODO EL MUNDO desde el 2026-09-02 (tanda 252).** Ya no hay
candado de `is_admin` en el JavaScript: el enlace «Jugar» sale para
todo el mundo (con y sin sesión, como las demás secciones), /torneos
no echa a nadie y la ficha se ve sin cuenta — es el escaparate. Lo que
sí pide cuenta es ACTUAR: a quien quiere inscribirse sin cuenta la
ficha lo manda al formulario de REGISTRO (/auth.html?registro=1, con
`volver` de vuelta al torneo). Quien decide qué se ve es la POLÍTICA
de la base (supabase-migration-torneos-publico.sql). **No metas un
`if` de `is_admin` para «proteger» nada de torneos**: no protegería
—la respuesta de la API llega igual— y rompería el escaparate.

**Quién lleva un torneo (tandas 295 y 296)**: hay UN criterio y tiene
nombre — `torneos_mando(p_torneo)` en la base, `puedeLlevar(perfil,
torneo, userId, esJuez)` en el cliente. Es el admin del sitio, o alguien con el
rol `is_tournament_admin` (una comunidad de fuera lleva los torneos de
PokeDoc y se reparte desde /admin → Usuarios), o quien creó ESE torneo
—crear está abierto a todo el mundo desde la tanda 266—, o un JUEZ
aprobado de ese torneo (tanda 970, PINGU: «los mismos permisos que el
organizador»; borrar el torneo no, y la mesa viva y la baja las sigue
haciendo por sus funciones de la 394). Si añades una
puerta de torneos, pásala por ahí: no repartas `is_admin` a mano. Lo
único que NO entra en el mando y sigue siendo del admin del SITIO es el
sello de OFICIAL de PokeDoc (`torneos_soy_admin_del_sitio()`) y repartir
el propio rol.

**Y con la sección abierta, un jugador normal NO escribe directo en las
tablas del torneo.** La RLS fina se lo impide y lo hacen tres funciones
del servidor: `torneos_inscribirse`, `torneos_reportar` y
`torneos_checkin`. Si añades una acción de jugador que escriba en
`tournament_registrations`, `match_reports` o `tournament_matches`,
necesita su RPC — un INSERT que la política rechaza **no da error**: no
toca nada y vuelve como si todo hubiera ido bien, así que la persona
pulsa el botón y no pasa nada.

El PUENTE de los torneos ya no existe (tanda 786): el último trozo, el
reintento de `torneos_inscribirse` con tres parámetros, se quitó. Queda
`faltaLaRpc` en js/torneos/comun.js, que ya no escribe por ningún camino
viejo: solo reconoce «esa función no existe» para decir qué migración
falta en vez de un error de PostgREST.

Decisiones ya tomadas: sin pagos (fuera del porte), el chat de partida
va A LA VISTA en «Tu partida» (PINGU lo quiso primero en desplegable y
lo cambió el 2026-08-26 al probarlo; los chats de juez sí van plegados),
la cuenta de PokeDoc es la cuenta de torneos, tiempo real por websocket con
el sondeo de respaldo detrás (la ficha se refresca sola desde torneo.js con
`sondeoEscalonado`: un minuto con el vivo conectado; sin él, 15, 20 y 30 s, con
azar —1437—; y la recarga automática es ligera dos de cada tres veces: sin
jueces, listas ni perfiles) y cierres
automáticos con función programada por minuto.

**Escribiendo, la ficha no se repinta, pero los chats sí** (tanda 1340): el
refresco de la ficha se aplaza mientras el foco está en una caja (`tic` en
`torneo.js`) y se hace al salir (`focusout`); los chats se ponen al día solos
(`refrescarChats`), porque solo pintan su lista. Antes el refresco saltado se
perdía y el chat de la mesa no se movía mientras escribías. Una caja nueva que
se repinte con el refresco no puede ser la de un chat; y una tabla nueva de
mensajes va en el vivo y en `refrescarChats`.

**En una LIGA cada jornada se juega con SU lista** (tanda 635, que
sustituye a la 634): jugar la jornada N es tener fila en
`tournament_matchday_decklists` para N, escrita solo por la RPC
`torneos_lista_jornada` mientras la jornada esté abierta (sin cierre en
`tournament_matchday_closures` y sin pareos). Cada jornada se cierra por
separado y solo se empareja cerrada. Al motor le llega como retirado
justo antes de ESA ronda quien no tiene lista (`montarSnapshot`), así que
el motor no se toca; y al emparejar, esas listas pasan a
`tournament_decklists`, que sigue siendo «la» lista para todo lo demás.
Si añades otro camino que empareje, que pase por `montarSnapshot`.
Y desde la 971 **cada jornada se empareja de cero** (PINGU eligió la
opción A): al motor le llega solo lo de SU jornada, renumerado
(`snapshotDeJornada` en `js/torneos/rondas-jornada.js`), así que su ronda
1 va al azar con una semilla por jornada y las demás por los puntos y los
cruces de la jornada. La CLASIFICACIÓN no pasa por ahí: sigue sumando la
liga entera con `montarSnapshot`.

**Una jornada JUGADA de una liga cuenta como un torneo terminado** (tanda 1379,
PINGU: «cada jornada de liga funciona como un torneo individual»): sus listas se
ven (política `listas_jornada_jugada_ver`, con la regla de
`decklist_visibility`), entra en /meta como «Liga · jornada N» y sus partidas en
Mis partidas con el mazo de ESA jornada. «Jugada» es lo que dice
`torneos_jornada_jugada` en la base y `jornadasDeLiga` (estado `hecha`) en la
web: todas sus rondas cerradas y alguna empezada. Una jornada con inscripciones
cerradas pero sin jugar NO enseña listas. Algo nuevo que cuente torneos de
PokeDoc (estadísticas, logros, perfil) tiene que contar también las jornadas
jugadas, no esperar a que la liga termine.

**Las jornadas de una liga se cuentan en `js/torneos/liga-en-curso.js`**
(tandas 1302 y 1303, PINGU eligió la J1 y la T1): qué jornadas están hechas,
cuál es la siguiente, la víspera, la recién terminada y la clasificación. Lo
usan la franja «Ligas en curso» de /torneos (`js/torneos/ligas-franja.js`) y la
función `ligas-jornadas`, que avisa la víspera (Telegram y campanita
`torneo_jornada`) y los resultados, una vez cada uno por
`tournament_matchday_avisos`. Algo nuevo que hable de las jornadas de una liga
pasa por ahí, no por otra cuenta.

**Los arquetipos (tanda 230) NO se guardan**: se deducen de la decklist
al pintarla. Eso es lo que hace que la regla de visibilidad no se pueda
equivocar — se ve el mazo de alguien exactamente cuando la base deja ver
su lista (torneo terminado, o de lista abierta en juego). Si algún día
lo cacheas en una columna, te llevas esa garantía por delante.

El CATÁLOGO (`tcg_archetypes`) son los de Limitless desde la
1460 (Ibai: «tráete todos los arquetipos de mazos de Limitless»): el mismo id
y nombre que /meta, sus dos iconos con el nombre de su carta, y requisitos
sacados de sus listas (las cartas de sus iconos y, si hace falta para no
confundirlo con otro, alguna más o un `minimo` de copias: lo que separa un
Dragapult Dusknoir de un Dragapult con un Dusknoir suelto). Gana el de más
requisitos, así que un arquetipo nuevo que se añada en /admin con UNA carta
pierde contra los que piden dos: se le ponen las que le hagan falta. Los
nombres de un requisito van en inglés y en español (el export de TCG Live
viene en el idioma de cada jugador). Para rehacerlo con el meta de otro
momento, el andamio está en la rama `pruebas`
(`herramientas/arquetipos-limitless/`): no se escribe a mano. Y desde la
1466 se mantiene SOLO (Ibai: «que mire cada día los arquetipos de
Limitless»): `netlify/functions/arquetipos-limitless.mjs` añade los nuevos
(con una regla de sus listas que solo entra si MEJORA lo que la web acierta;
si no, se apunta con su motivo y se vuelve a mirar a la semana), APAGA los
que llevan 60 días sin un mazo (nunca borra: Mis partidas los guarda por
`a:<id>`) y renombra como Limitless. Lo que guarda una persona en /admin
deja de ser suyo (la pasada reconoce lo suyo por el `updated_at` que
escribió), y un id borrado no vuelve (`conocidos`). Nada se apaga con el
meta parado. Una pasada que mantenga filas que también se editan a mano, igual.

El motor puro (pareos suizos,
desempates, top cut, decklists) está en `js/torneos/motor.js`,
traducido 1:1 de `libs/engine` de TrainerArena — si tocas su lógica,
respeta la SPEC de TrainerArena y anótalo.

**La ficha del torneo es una cabecera BAJA y lo demás va en pestañas** (tanda
1341, PINGU: «es enorme», «es mucho lío en el móvil»; desde la 1375, «tiene que
ser como una aplicación, sencillo»). La cabecera lleva el nombre, el estado,
quién organiza, el reloj en UNA pastilla y las rayitas de jornadas o rondas
(`js/torneos/cabecera.js`), y nada más: un dato nuevo del torneo (formato,
premios, jornadas, normas) va en la caja de Info (`#torneoInfoCaja`); una acción
del organizador que no se usa en cada ronda va en «⋯» (`#torneoMasMenu`), no en
una fila de botones. Lo pegado arriba (`#torneoPegado`: pestañas, pastilla y la
línea del tablón) es de UNA línea cada cosa: lo que no quepa en una línea va en
su pestaña. Las pestañas (cuáles hay en cada momento, su orden y la de entrada)
viven en `js/torneos/pestanas.js` desde la 1352; los ids no cambian
(`?ver=jugar` abre Tu mesa, que se llamó «Mi mesa» y «Hoy»). Y van SIEMPRE arriba, grandes y con icono
(1375, PINGU: «el menú lateral es demasiado pequeño y poco visible»): ni columna
en el PC ni barra abajo en el móvil.

**Tu mesa (antes «Hoy») es UNA tarjeta con UN botón** (1376, la versión 2 de «El torneo,
renovado»): lo que te toca y cómo hacerlo; al lado, tu puesto y tu mazo en
pequeño. Lo que se escribe (la lista) va en su ventana (`#torneoListaVentana`,
un `<dialog>` fuera de los paneles), no en la página. Lo que se sabe de TI sale
de lo tuyo (`misJornadas`), nunca de `quienesJuegan`, que solo tiene datos para
quien ve las listas de todos: con él, a un jugador le decía siempre «te falta
la lista».

**El mando del organizador es UNA tarjeta y lo que se usa poco va plegado**
(1377): qué toca, un anillo o una cifra, el botón grande y la inscripción de la
jornada que toca; las demás jornadas, los avisos largos y «Corregir» de una mesa
cerrada van en un `<details>` o en su «⋯». Una pieza nueva para quien lleva el
torneo entra ahí, no como otro párrafo debajo. Y lo que va plegado se busca en
las pruebas abriendo antes el `<details>`: cerrado no se puede pulsar.

**Las pestañas de la ficha van en UN orden fijo** (1447, «El torneo, de
nuevo»; antes de la 1447 el orden cambiaba con el momento y, al terminar, «Hoy»
acababa la cuarta): Tu mesa · Clasificación · Mesas · Mazos · Info (y Jugadores
antes de empezar). Lo que cambia con el momento es la que se ABRE
(`pestanaDeEntrada`), nunca dónde está cada una; la que no tiene nada no sale.
En el móvil cada una tiene su nombre corto (el tercero de `PESTANAS`: «Clasif.»)
y las cinco caben sin «Más». Una pestaña nueva sigue siendo la última opción: lo
nuevo va como apartado de la pestaña a la que pertenece. Si un enlace viejo
nombra una que ya no existe, `pintarPestanas` lo traduce (`?ver=meta` sin listas
a la vista → Clasificación). Para leer el nombre de una pestaña en una prueba,
`.torneo-tab-largo` (el `textContent` del botón lleva los dos nombres).

**Los jueces no son una pestaña: son el «Modo juez»** (1447). Quien lleva o
arbitra tiene un botón en la cabecera (`#btnModoJuez`, con los tickets que
esperan) que cambia la ficha entera a la consola (panel `jueces`, `?ver=jueces`)
sin la fila de pestañas; su barra ámbar (`#torneoJuezBar`) lleva «Volver al
torneo». Una herramienta nueva del juez va en esa consola, no en Mesas. La
consola (1451) son columnas (`.torneo-juez-col[data-col]`: tickets, mesas,
listas, chat); una caja nueva va en la columna a la que pertenece, y lo largo
(las listas de todos) va en una ventana con buscador, no en la página. Un
ticket se cierra solo cuando su mesa termina o el torneo acaba (disparadores
de la migración 1451): no hace falta que la web lo cierre. Y desde la 1607 el MANDO del
torneo (inscripciones y el ciclo de rondas) se MUEVE a la consola al entrar
(`colocarMando`, pestanas.js) y vuelve al salir: una acción nueva de quien
lleva el torneo va en `#rondasAdmin` o `#torneoAdminAcciones` y sale en los dos
sitios sola; no se copia a la consola.

**Un torneo en persona es otro torneo, no un online con dirección** (1452):
sin TCG Live (la base guarda ''), sin check-in (lo hace la puerta: entrada por
QR) y con tres maneras de apuntarse (`inscripcion`). Lo que dice «usuario de
TCG Live», «búscale en TCG Live» o el check-in mira antes `enPersona()`. Y las
columnas de la 1446 solo se mandan al crear uno en persona: uno online se
sigue creando aunque la migración no esté.
Con **«Solo tú los apuntas»** no hay inscripciones (1484, PINGU: «sin querer le
di a abrir inscripciones… nadie se pueda apuntar hasta que el día del evento»):
el borrador se PUBLICA (`registration_open` por debajo), no salen «Cerrar» ni
«Reabrir», y la cabecera dice «En la puerta». Y en un torneo «en la puerta» NO se cuentan plazas
antes del día (1581, `js/torneos/en-la-puerta.js`): la ficha, la sala, la lista y el
destacado dicen el TAMAÑO («Hasta 32», «Sin límite») y no hay «Apuntarme» (la chapa
«En la puerta»); el contador vuelve el mismo día («0/32 · ya en la sala»). Una pieza
nueva que cuente plazas de un torneo mira antes `antesDelDia(t)`. Cómo se apunta la gente se
cambia en Editar hasta la ronda 1. Y **la imagen de un torneo que es un logo
recortado va sin caja** (1485): la marca la pone la subida en el nombre del
fichero (`torneo-sinfondo-…`, `js/torneos/imagen-torneo.js`) y la lee
`esImagenSinFondo` (arena-lista.js); una pieza nueva que pinte `image_url`
le pone `sin-fondo` igual.

**Una lista larga de la ficha se ve corta y se busca** (1448–1450, PINGU: «hay
que scrollear un montonazo»): la clasificación enseña el Top 8 (o el corte) y
tu fila, con «Ver los N» y buscador; Info, diez caras; los mazos, un mosaico de
seis; las mesas, filtros y buscador. Lo que se filtra mientras se escribe se
filtra SIN repintar (clase `hidden` sobre lo ya pintado) y el valor del buscador
se pone DESPUÉS de pintar: dentro del HTML, cada tecla cambiaría el HTML, se
repintaría la lista y se perdería el foco. Y una mesa es un jugador por línea:
en una sola fila los nombres largos salían cortados.

**/torneos es una agenda, y lo terminado y lo tuyo tienen su sitio**
(1454–1456): lo que viene va por días (Hoy · Esta semana · Más adelante) y lo
de arriba son FILTROS (Los míos, Online, En persona por ciudad, Oficiales,
Ligas), no pestañas de estado; el estado lo dice la chapa de cada fila. Los
terminados no se mezclan con lo que viene: abajo los tres últimos y su vista
propia (`#terminados`). Un borrador es de quien lo creó y de NADIE más, tampoco
de un admin (`borradoresDe`): no es de la comunidad hasta que se abre. Lo puro
(ciudad, tramos, filtros) vive en `agenda-puro.js` y lo prueba node.

**Jugar son TRES cosas en el menú: Torneos, Mazos y Partidas** (tanda 1358,
PINGU eligió «Jugar en tres»). Mazos son /meta, /mazos y /laboratorio con sus
pestañas Meta · Los míos · Probar; Partidas son /mis-partidas y /repeticiones.
El constructor no está en el menú: se abre desde «Nuevo mazo» o «Editar» y
vuelve a Los míos. Una página nueva de Jugar va como pestaña de uno de los
tres (y en `HERMANAS` de `js/barra-movil.js`), no como cuarto enlace.

**Torneos en modo juego (1391–1395, la propuesta «Torneos en modo juego»,
PINGU: «dale con todo lo recomendado»).** Tu mesa es un cara a cara (panel
de juego violeta contra rojo, con el VS en medio; el mazo del rival solo si la
base deja ver su lista, regla 230), «Tu puesto» lleva **tu camino** (las rondas
suizas como niveles y el Top con su trofeo; una liga sigue con sus últimas
cinco) y, cuando TU mesa se cierra, sale **la celebración**
(`js/torneos/celebrar.js`): victoria con confeti y la mascota contenta,
derrota con la mascota triste, empate con un guiño, los puntos y cuánto
subes. Sale UNA vez por mesa y navegador (`pd-celebrada-<id>`) y solo si se
acaba de cerrar (menos de tres horas, o el torneo en juego): abrir un torneo
viejo no celebra nada. Un bye no se celebra.
La **tabla** era un podio (los tres de arriba sobre peanas); desde la 1471
no hay nada encima de la tabla (ver «Sin top 4 encima de la clasificación»), y tu fila lleva
su borde; en el móvil, con tu fila fuera de la pantalla, la pastilla «Tú · Nº»
te lleva a ella (solo con ocho o más). Las **mesas** son un mapa: cada una con
el color de su estado (`estadoDeMesa`: jugando violeta y latiendo, disputa
roja, terminada verde, sin empezar gris), la tuya rodeada y la leyenda con
cuántas hay de cada. Un estado nuevo de mesa entra en `estadoDeMesa`, no en el
CSS suelto.
**/torneos es «La arena»** en su título (el menú, las migas y el `<title>`
siguen diciendo Torneos: es como la busca la gente). El torneo que juegas sale
arriba como **«Tu combate»**, en el panel de juego violeta (oscuro en los dos
temas); tus torneos llevan su borde violeta en la lista; y elegir un mazo del
constructor es como elegir personaje: cada mazo en su carta, con el dibujo de
su Pokémon si el nombre lo dice (`dexesDeNombre`, el mismo que el Resumen).
**El final** (1394): si acabas en el podio de un torneo cerrado hace menos de
tres días (`updated_at`), al abrirlo sale la pantalla de campeón
(`celebrarFinal`, una vez por torneo: `pd-campeon-<id>`); un torneo viejo no
celebra nada aunque se abra por primera vez. Mis partidas › Torneos lleva
arriba «Tu último torneo» (el más reciente con rondas, de PokeDoc o apuntado
desde la 1479, solo con la lista sin filtrar). Inicio dice «Tu torneo · ¡Campeón!» esos mismos días, con el podio
que trae `portada_hoy()` (migración 1394): **Inicio no hace consultas sueltas**
(la 1017 lo vigila), así que lo que necesite va en esa función.
**La vitrina del perfil** (1395): Perfil › Torneos abre con las cifras, las
medallas y el **mazo de torneo** en el panel de juego. Ese mazo sale SOLO de
sus listas de torneos de PokeDoc terminados (`mazoMasJugado`, con
`arquetipoDeMazo`), nunca de las partidas sueltas, que se apuntan a mano y no
se comprueban; ni de un torneo en juego, cuya lista no se ve (230).
**La sala de espera** (1397, «PokeDoc en modo app»): antes de empezar
(`ANTES_DE_EMPEZAR` en `js/torneos/sala.js`), Info abre con el cartel (con la
mascota), la cuenta atrás en tres losas, «N/M en la sala» con caras y el
formato en cuatro losas; el día, las chapas y la barra de plazas de antes se
esconden con `.con-sala` y vuelven al empezar. «Tu plaza», con la inscripción
en dos pasos, son **misiones** (`misionesHtml`: inscrito, tu lista, confirmar)
y confirmar es el botón redondo «¡ESTOY!», que conserva el id
`btnConfirmarParticipacion`. Un paso nuevo antes de jugar entra como misión, no
como otro párrafo. Jugadores es la sala: caras grandes, la tuya rodeada y las
plazas libres (hasta siete y «+N»). En el móvil «Tu plaza» tiene que asomar en
la primera pantalla (la 1145): si la sala crece, se aprieta en el bloque del
móvil antes de empujarla.
**El cartel y los pósteres** (1398): en /torneos, «Tu próximo torneo» es un
cartel en el panel de juego con los días en una losa grande (`proximoHtml`:
«13 DÍAS», «1 DÍA», «HOY» con la hora); en el móvil, sin la línea de datos. En
/mazos cada mazo es un **póster** (oscuro en los dos temas, también en el
móvil, que ya no es la fila de la 1150) con UN botón, «Probar»: Editar y «A un
torneo» van los primeros en el «⋯», y tocar la portada o el nombre abre el
constructor. Una acción nueva de un mazo va al «⋯», no al lado de «Probar».
**Tu mesa en una pieza** (1401, «El torneo, más sencillo», T1 y T2): la
cabecera de tu mesa es «Mesa N» y tu puesto (`puestoCorto`, solo con alguna
mesa ya cerrada: con todo a cero es el orden de inscripción); la ronda va en
el reloj, DENTRO del VS (`#mesaReloj` sigue siendo el id que busca el tictac,
y el anillo se queda escondido para él). El TCG Live del rival es una pastilla
con «Copiar». El registro, la repetición y el juez son una línea «¿Algo
raro?» que abre o pulsa los de siempre (plegados en `.torneo-mesa-plegado`):
un recurso nuevo de la mesa entra en esa línea, no como otra caja. Con tu
parte mandado sale la tarjeta de espera con «Me he equivocado»
(`torneos_desreportar`). El chat es su propia tarjeta (`#miPartidaExtra`, a la
derecha en el PC) y **se oculta con `hidden`, no con `:empty`**: las pestañas
deciden si Hoy tiene algo mirando qué hijos del panel no llevan `hidden`, y
con `:empty` el visitante abría la ficha en Hoy (lo cazó la 298).
**Entre rondas y la entrada** (1402, T3 y T4): con tu mesa terminada y la
ronda viva, «Tu partida» es `entreRondasHtml`: tu resultado en grande y
«Siguiente» con las mesas terminadas en una barra (en una liga, las rondas de
la jornada como casillas; la última de la jornada dice «Hoy ya has
terminado»). Al empezar una ronda sale `entrarEnRonda` (celebrar.js): una vez
por mesa (`pd-entrada-<id>`) y solo en los primeros `MINUTOS_DE_ENTRADA` (10):
quien abre la ficha a media partida va a su mesa, no a un cartel. Antes de
poner un nombre de clase nuevo en torneos.css, búscalo: `.torneo-entrada` ya
era «tu plaza» (1342), y la ventana nueva le quitaba el borde verde; por eso
es `.torneo-ronda-entra`.
**La tabla arranca** (1403, T5): con ninguna ronda suiza cerrada,
`tablaArrancaHtml` dice cuántas mesas faltan (el podio de «van», `lideresHtml`,
se fue en la 1471) (un podio con gente a cero puntos se lee como un fallo). Y con
tu mesa terminada (`.torneo-entre`), Hoy no enseña tu mazo: lo que pedía era
la lista de la jornada que viene, a mitad de la de hoy.
**Torneos de la casa** (1404): lo de las tandas 1397–1403 que no es el
cara a cara pasó a ir con el tema (la espera, entre rondas sin mascota —ya
sale en la celebración—, el aviso de la tabla, tu puesto, la sala y el cartel
de tu próximo torneo) y Victoria y Derrota son los botones de la web
(pastilla, `--success-solid` y `--danger-solid`, 56 px). La regla y las fichas
del panel de juego viven en `normas/interfaz.md`.
**Un chat no se vacía solo** (1405): `pintarMensajes` no repinta con un
error ni con una respuesta vacía si ya había mensajes; con la sesión de la
pestaña caducada la base contesta «nada» (RLS), no «error», y el chat decía
«Sin mensajes todavía» a mitad de partida. Y una acción de la mesa no pulsa
un botón escondido de otro módulo (que puede no estar): lanza su evento
(`torneo:llamar-juez`) y quien la lleva decide y AVISA siempre.

**Un aviso a toda la comunidad no se queda huérfano** (1406): el anuncio de
apertura de un torneo creado por error y borrado al momento dejó el «1» en
Jugar a todo el mundo, apuntando a una ficha que ya no existía y que, por eso,
nadie podía leer. Lo que se manda a todos espera un rato (el barredor, 10
minutos desde que se crea el torneo); lo que se borra se lleva sus avisos (los
disparadores de la 1406); y Torneos da por leídos los de torneos que ya no se
ven. Un aviso que enlaza con algo que ya no está es un número que no se puede
quitar.

**Crear un torneo es una pregunta cada vez** (1434, PINGU: «en vez de hacer un
scroll tan largo… hazlo así»): la ventana de `js/torneos/crear.js`, con las
preguntas en `PREGUNTAS` (`js/torneos/crear-puro.js`) y «¿Lo creamos?» al final.
Algo nuevo que se elija al crear es una PREGUNTA (o un apartado de «Dale tu
toque» si es opcional), no otro campo en una pregunta que ya está: con su
`fallo(id)` y su fila con «Cambiar» en el resumen. Una respuesta de tocar es una
`.tc-opcion` que rellena un campo de siempre; lo marcado se lee del campo, nunca
se guarda aparte. Y en el creador, Intro es «Siguiente»: crear solo con el botón
del resumen.

**Emparejar lee las bajas en ese momento** (1436, Ibai: «si dropeas sigues
saliendo en el emparejamiento»): el pareo usaba las inscripciones de la pantalla
de quien organiza, y la baja de un jugador desde su móvil no llegaba. Todo camino
que empareje o siembre pasa antes por `refrescarBajas()`; y lo que cambie quién
juega (bajas, listas de jornada) se lee AHORA, no del último refresco. Retirarse
está en el «⋯» de tu mesa (`.torneo-mimesa-mas`) con la ventana de
`js/torneos/retirarse.js`: una acción que no se deshace se confirma en una
ventana que dice qué pasa, no con un segundo toque sobre el mismo botón (la
ficha se repinta sola y lo devolvía a su estado).

**La ficha del torneo escucha SU canal** (1438–1440, «Torneos sin atascos»):
con la migración 1438 puesta, el ciclo se carga con `torneo_ciclo` (una consulta)
y los cambios llegan por el canal privado `torneo:<id>`; `aplicarCambio`
(ronda.js) aplica lo que trae fila (rondas, mesas, resultados, bajas) y devuelve
qué hacer con lo demás (`alAviso` en torneo.js). Sin la migración, todo sigue
como antes (`cicloPorRpc === false`). Una tabla nueva del torneo que tenga que
verse en vivo entra en el disparador `torneo_difundir` y en `aplicarCambio`, no
como otra escucha. Vencido el check-in con tu rival ausente, tu ficha llama a
`torneos_reclamar_ausencia` (la misma regla que el barredor, la hora de la base).

**El juez trabaja con tickets y entra en las mesas** (1441, Ibai: «mejorar la
interfaz de jueces y el sistema de tickets», «que como juez puedas hablar en el
chat de la mesa»). Llamar al juez pide el MOTIVO (`MOTIVOS` en jueces.js, los
mismos que el `check` de la migración 1441: si se añade uno, en los dos sitios) y
una línea. En Jueces: los tickets por grupos (sin atender con su espera,
atendiendo, resueltas plegadas con su nota) y el mapa de mesas de la ronda
(`estadoParaJuez`); tocar una abre su chat, y lo que escribe un juez u
organizador sale firmado «Juez» y en ámbar, también en la mesa del jugador. La
cola se repinta solo si cambia (`pintarSiCambia`): rehacerla en cada recarga
cerraba los chats abiertos del juez.


**En persona, la puerta ES el check-in** (1453). Con «piden plaza» u
«organizador», juega quien ha entrado (`entrada_at`), y nada más: emparejar la
ronda 1 llama a `torneos_cerrar_puerta`, y la doble confirmación de antes
(`retirarNoConfirmados`) NO se aplica con puerta —si se aplicara, echaría a
todos los que entraron por no haber pulsado «¡ESTOY!», que con puerta ni sale—.
Dar o quitar la entrada lo decide la base (`torneos_dar_entrada`); la web solo
pinta. En la fila de Jugadores la entrada es UNA celda (chapa + Quitar) con su
columna fijada: suelta empujaba «Expulsar» a otra línea.

**Una serie de torneos la crea la base, no la web** (1457). El siguiente de un
torneo que se repite sale del disparador al pasar a `finished`, nunca de un
botón: así sale aunque el organizador cierre la pestaña. Es idempotente (mira
si la serie ya tiene uno posterior) y un fallo suyo nunca impide terminar.
Cancelar no crea el siguiente, y Duplicar no copia `repite` (serían dos series).
Las fechas van en hora de Madrid: sumar días en UTC movía la hora al cambiar el
horario.

**En /torneos lo próximo va en grande y la liga es un torneo más** (tanda 1463,
PINGU: «la liga está corriendo, jornada 8, eso debería contar, no?»). Los tres
primeros de la agenda son carteles (`js/torneos/carteles.js`); el resto, filas
por días. Una liga en curso NO va aparte: entra en la agenda por la fecha de su
PRÓXIMA jornada (`ordenarProximos` con `cuando`/`enJuego`) y su cartel
(`ligaCartelHtml`) lleva los huecos `data-lc-*` que rellena `completarLiga` (lo
que llega se guarda: los filtros repintan la agenda entera). Ningún vacío dice
«no hay nada que jugar» mientras haya una liga en marcha. Y un cartel con algo
`sr-only` dentro va `position: relative`: en el carrusel del móvil, un
absoluto sin caja propia se escapaba del deslizable y ensanchaba la página
entera a 570 px.

**El oro es del campeón, y la ficha de antes de empezar no repite nada**
(tandas 1464–1465, PINGU: «darle más importancia a los ganadores» y «hay
demasiado espacio para enseñar lo que hay que enseñar»). En /torneos los
últimos terminados son carteles DORADOS (`campeonHtml`, `.t-campeon`, que no es
`.t-cartel`: un cartel es algo a lo que apuntarse); el dorado no se usa para
nada más. Su mazo lo pone `arte-meta.js` desde la lista del campeón que ya se
pide (sin consulta nueva), y el 2.º y 3.º salen de `podium`, que guarda como
mucho cuatro (no hay «Quedaste 7.º»: fuera del podio, «Jugaste»). En la ficha,
antes de empezar: el nombre y la cuenta atrás los dice SOLO la cabecera; la sala
es día · sitio · sala en una fila y el formato una tira; los premios van en podio
solo si los tres primeros puestos son 1.º, 2.º y 3.º (`podioDePremios`), y si no,
en la lista de siempre; y premios + descripción se mudan a `#torneoInfoMas`,
después de «Tu plaza», para que en el móvil lo que tienes que hacer salga antes
(en el PC «Tu plaza» va a su columna por CSS, `:has(> #torneoInfoCaja.con-sala)`).
Al empezar el torneo todo vuelve a Info.

**Tu temporada cuenta como el perfil, y un hueco en /torneos siempre invita**
(tanda 1468, PINGU: «¿se ve guay? o se puede mejorar más»). La banda de
/torneos dice tu año (`js/torneos/temporada.js`) con las MISMAS cuentas que la
pestaña Torneos del perfil: un podio es salir en `podium` (el campeón
incluido), y el récord sale de tus mesas y sus `match_results` (el bye no
cuenta, como en Mis partidas). Si cambias una, cambias la otra. Los
«jugadores» de un terminado son los `active` más los `dropped` CON
`dropped_after_round_id` (quien se borró antes de la R1 no jugó). Y en «Lo
próximo» un hueco nunca es un recuadro vacío: es una tarjeta del tamaño de un
cartel que invita a algo (`invitaHtml`, `metaInvitaHtml`); solo con un filtro
puesto el hueco dice «Quitar los filtros».

**El día del torneo, lo que te falta va a mano** (tanda 1469). `esDiaDelTorneo`
(cabecera.js) es LA forma de saber si hoy es el día: sin empezar, `start_at`
hoy en la hora local y aún por llegar. Ese día la cuenta lleva segundos y
corre con un reloj propio de 1 s que se para solo; nada más corre cada
segundo en la ficha. La barra fija del móvil (`#torneoHoyBarra`) no tiene
manejador propio: pulsa el botón de verdad de «Tu plaza». Si una misión nueva
tiene botón, que lleve `.sala-mision-boton` dentro de `.sala-mision.toca` y la
barra la encuentra sola.

**Sin check-in no hay resultado, y la regla es de la base** (tanda 1470, Manso
vía PINGU: «si no haces el check-in y pasan esos 5 minutos, que no te deje dar
a victoria o derrota porque ya has perdido»). Vencida la ventana
(`started_at + checkin_minutes`, con `checkin_minutes > 0`) con algún check-in
sin hacer, `torneos_reportar` NO apunta el parte: cierra la mesa con la MISMA
regla que el barredor y `torneos_reclamar_ausencia` (forfeit_b, forfeit_a o
forfeit_both, `score 'check_in'`) y devuelve `sin_checkin`. Si cambias la regla,
cambias las tres. En la ficha, el tictac pone `.checkin-vencido` en tu mesa y el
CSS esconde Victoria/Derrota, el BO3 y el botón de check-in, y enseña el
`.torneo-checkin-perdido` que ya venía pintado. Esconder botones no es la regla:
es la cortesía; la regla la pone la base. En persona (`checkin_minutes: 0`) no
aplica: la puerta es el check-in.
**Y las TRES miran `checkin_minutes > 0`** (1609, el torneo de Tradito): el
barredor no lo miraba, y con «Sin check-in» (0 minutos) el plazo vencía al
empezar la ronda y al minuto caían TODAS las mesas en forfeit_both. Con 0
minutos tampoco se pinta nada de check-in (`pideCheckin()` en ronda.js; en
jueces.js, ni la caja «Sin check-in», ni su cifra, ni el estado de la mesa).

**El resultado de una mesa también se da desde el Modo juez** (1610, Manso). La
mesa abierta en la consola lleva sus botones (`pintarResultadoMesaJuez`) y llama a
`resolverMesaDelJuez` de ronda.js, que es `resolverPartida`: la MISMA resolución
que el desplegable de Mesas (un juez con la mesa viva va por
`torneos_resolver_como_juez`; cerrada, por el upsert, que la 970 le deja). Si
cambias cómo se resuelve una mesa, se cambia en `resolverPartida` y vale para
los dos sitios. Corregir una cerrada pide confirmación en los dos. En persona,
la consola no monta el chat de la mesa.

**Sin top 4 encima de la clasificación** (tanda 1471, Manso y PINGU: «la
clasificación ya se ve bien y eso quita un montón de espacio. Yo lo quitaría,
simplemente»). Encima de la tabla no va ni el podio del final ni los «líderes»
de mientras se juega: la tabla ya marca los tres primeros con su medalla. Solo,
si TÚ estás en el podio, una línea (`.torneo-podio-tuyo`) con tu puesto y
«Compartir». No lo vuelvas a meter con otra forma (tira, peanas, tarjetas):
fueron tres intentos (1345, 1392, 1448) y ninguno gustó.

**Arena limpia: una fila por torneo, cuatro pestañas iguales** (tandas 1472 y
1473, PINGU y Manso: «sencillo, visual… que las pestañas estén bien pensadas,
compensadas, que no tengan tamaños distintos»). Manda sobre lo que dicen de la
lista y de la cabecera las de la 1454, 1460, 1463, 1464, 1468 y 1375:
- En /torneos, **todo torneo es una fila** (`filaArenaHtml`, arena-lista.js),
  todas con el mismo molde, y lo que la distingue es **su imagen**: la
  cuadrada (`image_url`) a la izquierda y el banner (`banner_url`) difuminado
  al fondo. Sin imagen, sus iniciales en el color de su tipo. No vuelvas a
  meter carteles, carruseles ni tarjetas de otro tamaño entre las filas: el
  único que es distinto es el destacado de arriba, y es uno.
- Las pestañas de la lista (Próximos · En juego · Terminados) y las de la ficha
  (Resumen · Clasificación · Rondas · Mazos) son **del mismo ancho y siempre
  las mismas**: una pestaña vacía se queda y dice cuándo se llena
  (`.torneo-panel-vacio`). Una pestaña nueva no se añade: lo que haga falta va
  dentro de una de las cuatro o en la cabecera (como el Modo juez).
- La cabecera de la ficha son **cuatro datos** (`datosDeFicha`): si algo más
  tiene que decirse arriba, sustituye a uno, no se añade un quinto.
- **Tu mesa no es una pestaña**: es la barra viva (`#torneoBarraViva.con-mia`)
  encima de las pestañas y la de entrada si juegas.
- **Un cancelado NO lleva podio** (1501). `podium` lo leen el perfil, Mis
  partidas, el palmarés, Inicio y la XP de los torneos (el barredor), y varios
  sin mirar el estado: un `podium` en un cancelado sería un «Quedaste 1.º» de
  algo que no acabó. Quién iba primero se CALCULA (`clasificacionDeLiga`,
  después de pintar la lista) y no se guarda. Y en Terminados solo va un
  cancelado en el que se jugó algo (`hastaDondeSeJugo`); el que no empezó lo
  ven solo quien lo organizó y quien estaba apuntado.
- **Con tu mesa en juego, la pantalla no se apaga** (tanda 1505): ronda.js
  llama a `pantallaEncendida(con-mia)` (`js/torneos/pantalla-encendida.js`,
  Wake Lock) cada vez que pinta la barra viva, y con la barra escondida, a
  `false`. La línea «La pantalla no se apaga mientras juegas · Quitar» sale
  solo si el navegador dio el cerrojo; «Quitar» se recuerda en el navegador
  (`pd-pantalla-libre`). Otra pantalla de juego que lo necesite llama a la
  misma función, no pide otro cerrojo.
- **Un torneo que no empieza a su hora se cancela solo** (tanda 1554, PINGU
  eligió lo recomendado de «Torneos que no empiezan»). Lo decide
  `js/torneos/sin-empezar.js`, el MISMO para la web y el barredor: abierto o
  cerrado, sin empezar y con la hora pasada es «sin empezar» (ni borradores ni
  ligas); a la hora de más, a quien lo organiza le llega `torneo_sin_empezar`
  (campanita y push, una vez: se mira si ya la tiene); y en cuanto en España es
  otro día, el barredor lo pasa a `cancelled` (solo si sigue esperando) y avisa
  a los apuntados con su propio texto, marcando `cancel_notified_at` a la vez
  para que el paso de siempre no diga «el organizador lo ha cancelado» (uno
  de hace más de tres días, sin avisar a nadie). En la
  web, pasada la hora no se pide plaza (la ficha lo dice y la lista enseña la
  chapa ámbar) y quien lo lleva tiene la caja con Empezar / Cambiar la fecha /
  Cancelar, que pulsan los botones de siempre. Esos botones NO se esconden por estar
  pasado de hora (1608): sin «Cerrar inscripciones» no había forma de empezarlo. La base no frena aún una
  inscripción a deshoras (`torneos_inscribirse`): si hiciera falta, es su
  migración. Y crear uno a las 00:00 pregunta antes de seguir.
- **Guardar solo no puede perder nada** (1652): el constructor, en la app, guarda a los 1,2 s de dejar de tocar, pero nunca
  un mazo al que le falte alguna carta del catálogo (`estado.incompleto`): se guardaría sin ella. Un cambio nuevo en el mazo
  llama a `tocado()`, no a `estado.cambiado = true`.
