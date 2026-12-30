# Servidor, base y costes — normas de PokeDoc

> Capítulo de CLAUDE.md (tanda 1333, I4): Funciones de Netlify, funciones programadas y sus frenos, Supabase y la RLS. Se lee ENTERO antes
> de tocar esta área. Una norma nueva de esta área va aquí; si vale para
> toda la web, en CLAUDE.md.

- **Lo que recorre las copias de TODOS no se pide por la API** (1757): corta a los 8 segundos y crece con la gente. El valor diario estuvo casi un mes sin
  guardarse. Va en pg_cron, dentro de la base, y apunta en `scrydex_estado` si falla, con su línea en `admin/js/semaforo.js`.
- **Una reescritura de Netlify NO le pasa la consulta a una función v2**
  (tanda 633). `/escaneo/:set/:n → /.netlify/functions/escaneo?set=:set&n=:n`
  llega a la función con la URL ORIGINAL (`/escaneo/TWM/151`, sin `?`), así
  que `searchParams.get('set')` era null y /escaneo y /sprite contestaban
  404 a TODO en producción — Hassel sin foto al exportar, sin un error en
  la web porque la cadena de respaldos se lo comía. Una función que va
  detrás de una reescritura lee la RUTA (y la consulta, para llamarla a
  pelo).
- **Un aviso que no PARA no es un aviso** (tanda 510, y es la colisión
  número DIEZ). Mi guion de empujar hacía `git fetch` + `git log
  HEAD..origin`, imprimía los commits del otro… y empujaba igual. O sea que
  la colisión me pilló con el aviso delante, escrito por mí, diciéndomelo.
  La norma de la casa dice «mira el remoto justo antes del push» y yo lo
  miraba: lo que faltaba era **salirse** si hay algo. Si una comprobación no
  puede impedir lo que comprueba, es decoración.
- **La RLS tapa FILAS, no columnas** (tanda 1698). `user_collection` se lee entera si la colección es pública, y con ella
  salían lo que pagaste y tus notas: la web no los pintaba, pero la API sí los daba. Un dato que solo es del dueño va en
  su tabla (`user_collection_privado`, `user_cumple`), no en una columna de una tabla que leen los demás. En las líneas de
  la colección se escribe por `crearLinea` y `actualizar` (`mi-coleccion/datos.js`), que lo juntan. Al añadir una columna
  a una tabla pública: ¿se la enseñarías a cualquiera?
- **La RLS no da error: devuelve una lista VACÍA** (tanda 510). La tabla de
  estado del relleno nació con RLS y sin políticas, que para escribir está
  bien —la escribe una función con la clave de servicio, que se la salta—
  pero el navegador leía cero filas, así que el panel decía «todavía no ha
  corrido ninguna vez» de algo que llevaba toda la noche corriendo. Es la
  familia de siempre: un vacío que se lee como una respuesta cuando en
  realidad es «no tienes permiso». Al añadir una tabla que vaya a leer el
  panel, la política de SELECT va en la misma migración — y mientras no
  esté, lo que se enseña es «no se sabe», no «no hay».
- **Un freno que pregunta «¿queda trabajo?» no frena si parte del trabajo
  es IMPOSIBLE** (tanda 510, y es la tercera vez en una noche con la misma
  forma). `scrydex-logos` iba cada hora con un freno que preguntaba «¿queda
  algún set sin emparejar?» — y **siempre quedan**, porque las promos no las
  cuenta igual ningún catálogo, así que la respuesta es «sí» para siempre y
  el freno no corta nunca: 3 créditos × 24 × 30 = **2.160 al mes, de 5.000**,
  para no cambiar nada. Pasó lo mismo con el barrido de las cartas (ahí hizo
  falta un tope de barridos) y con la página que falla siempre (ahí, saltarla
  a la quinta). La regla: cuando el trabajo pendiente nunca llega a cero, el
  freno no puede ser «¿queda algo?» — tiene que ser **cuántas veces se ha
  intentado** o **cada cuánto se vuelve a mirar**.
- **Una función programada que vuelve a empezar es una FACTURA** (tanda
  509). El relleno de Scrydex barría el catálogo —101 páginas, 101
  créditos— y al acabar volvía a la página 1. Cada cinco minutos. Eso son
  **48 barridos en una noche = 4.848 créditos, con 5.000 al MES**: se
  habría comido el plan entero antes de que nadie se despertara, y encima
  reescribiendo lo mismo. Lo cacé releyendo lo que acababa de poner en
  producción, no probándolo. Y frenarlo pide DOS cosas, porque una sola no
  basta: preguntar antes si queda algo por hacer —a nuestra base, que es
  gratis— **y** un tope de barridos, porque hay cartas nuestras que su
  catálogo no tiene y «quedan pendientes» sería verdad para siempre. Antes
  de poner un `schedule`, multiplica: coste por pasada × pasadas al día ×
  30. Si el resultado no cabe en el presupuesto, el `schedule` está mal.
- **Una columna que la base RELLENA y ninguna consulta PIDE no existe para
  la web** (tanda 523). La 509 puso el inglés exacto de Scrydex en
  `rarity_en` y la 510 le dio un traductor que la prefiere y cae a
  `rarity`. Las dos bien, y el resultado CERO: ningún `select` del cliente
  la pedía, así que el respaldo se usaba siempre y la Rainbow seguía
  rotulada «Rara Híper» con el dato bueno guardado. **Una columna que no se
  pide llega `undefined`, y `undefined || otra` es una expresión
  perfectamente válida**: no hay error que mirar, hay una pantalla que dice
  lo de antes. Al añadir una columna, el paso que se olvida es el `select` —
  y son todos los `select`, que de la rareza había OCHO. Lo vigila
  `test-tanda-523.mjs`: cualquier lista de columnas que nombre `rarity`
  tiene que nombrar `rarity_en`.
- **Un UPSERT tiene que poder FORMAR la fila que insertaría, aunque vaya a
  ser un update** (tanda 526, y costó una noche entera a cero). PostgREST
  manda `insert … on conflict do update`, y Postgres comprueba los
  `not null` sobre la fila que propone ANTES de ver que ya existe. El
  relleno mandaba `id`, `market`, `set_id` y las columnas de Scrydex, y
  `tcg_cards` tiene `local_id` y `name` a `not null`: **23502, y la
  sentencia rechazada ENTERA**, las 250 cartas de la página, aunque las 250
  fueran updates. Las dos columnas se REPITEN con el valor que la fila ya
  tiene; no es que se quieran cambiar, es que sin ellas no hay fila. Y la
  guarda no se escribe a mano: las obligatorias **se leen de la migración**
  y se exigen en TODAS las sentencias que se mandan —la de los nombres se
  arma a mano dentro de la función y tenía el mismo agujero, así que una
  prueba que mirara solo el ayudante puro habría salido verde—.
- **SALTAR vale para el fallo del OTRO; para el tuyo, PARAR** (tanda 526, y
  es la 522 corregida). Saltarse la página a la quinta es lo correcto cuando
  la mala es LA PÁGINA —un 500 suyo, un id raro—: el problema se queda
  atrás. Si el que falla es NUESTRO Supabase, la página no tiene nada que
  ver, y saltarla es pagar un crédito por página para no escribir nada:
  cinco intentos × 101 páginas = **505 créditos por un barrido en blanco**,
  con el panel enseñando «página 42» como si fuera progreso. Lo nuestro
  queda `parado` en el estado y la pasada siguiente **se sale antes de
  pedirle nada a la API de pago**. Y lo quita un humano: si se quitara solo,
  volvería a gastar sin que nadie haya mirado por qué fallaba.
- **Cuando una pasada GASTA antes de poder fallar, todo lo que venga
  después cuenta como intento** (tanda 522, y es la cuarta vez esta noche que
  un freno frena solo la mitad). `scrydex-relleno` pedía la página a Scrydex
  —crédito gastado— y luego preguntaba a nuestra base. El salto a la quinta
  página fallida existía, pero solo contaba los fallos SUYOS: si el que
  fallaba era nuestro Supabase, el error se escapaba de la función, la página
  no avanzaba y a los cinco minutos otra vez — **288 créditos al día sin
  escribir una carta**. El cuerpo entero va en `try/catch` y los dos lados
  pasan por el mismo `tropiezo()`. Antes de poner un freno, mira **dónde se
  paga** y cuenta desde ahí.
- **Un error que vuelve como RESPUESTA de una función programada no lo
  lee nadie** (tanda 655). `tcggo-catalogo` creaba el set japonés, la
  escritura de sus cartas fallaba, y el error volvía en el JSON de la
  función —a los registros de Netlify— sin apuntarse en el estado: en la
  web, «0 de 102» y dentro nada, durante días. Lo que falla en una
  función programada va al ESTADO (`fallidos`, `vacios`, `ultimoError`)
  y /admin lo enseña («Estado del catálogo de TCGGO»); y una expansión
  que no se deja escribir se salta a la tercera, no se pide cada cinco
  minutos para siempre.
- **Un aviso que se dispara se APAGA antes de avisar** (tanda 665).
  `avisos-precio` marca el aviso como disparado y DESPUÉS escribe la
  notificación y el correo: si lo de después falla, se pierde un aviso;
  al revés, la pasada siguiente lo repetiría cada hora. Es la forma de la
  522 (contar desde donde se paga) aplicada a un envío. Y los avisos
  viven en `user_price_alerts` (migración `avisos-precio`); la
  notificación es `user_notifications` tipo `aviso_precio`, que
  `enviar-push` ya empuja sola.
- **Antes de BORRAR o RENOMBRAR una columna de `user_profiles`, mira el
  disparador de `auth.users`** (tanda 1361). `on_auth_user_created` →
  `public.handle_new_user()` crea el perfil de cada cuenta nueva, y vive
  fuera de `public`: no sale en `supabase-esquema-actual.sql` ni lo pillaba
  ninguna prueba. La 1306 se llevó `saved_guides` a `user_privado` y ese
  disparador seguía escribiéndola: dos días sin que NADIE pudiera crear una
  cuenta («Database error saving new user», y la persona volvía a Inicio sin
  aviso). Desde la 1361 solo escribe `id` y el color (lo demás, los
  `default`), y si falla deja crear la cuenta igual. Lo vigila
  `test-tanda-1361.mjs`; una columna nueva `not null` sin `default` en
  `user_profiles` también rompería el perfil (no el alta).
- **Un aviso en vivo trae sus datos; «algo ha cambiado, recarga» no escala**
  (tandas 1435–1440, el Tardeo de Testeo: 64 jugadores llenaron las 60
  conexiones). Con `postgres_changes`, cada cambio lo comprueba el servidor de
  tiempo real persona por persona EN LA BASE, y si encima cada ficha recarga
  entera al recibirlo, el coste es cambios × personas × consultas. Lo que mira
  mucha gente a la vez (un torneo) va por un canal PRIVADO de difusión que llena
  la base con un disparador (`realtime.send`, `torneo_difundir` en la 1438): un
  aviso por cambio, con la fila si es pública o solo QUÉ ha cambiado si no, y
  el navegador lo aplica sin preguntar. El disparador NUNCA puede tumbar la
  escritura (`exception when others then null`). Y una escucha de
  `postgres_changes` sin filtro (sin `tournament_id=eq.…` o equivalente) no
  entra: despierta a todos los que miran CUALQUIER cosa de esa tabla. Lo que
  todavía se pida a la base al recibir un aviso espera un rato AL AZAR.
  Lo vigila `test-tanda-1442.mjs`: busca escuchas sin filtro de las tablas de un
  torneo (solo vale el respaldo de `torneo.js`, DESPUÉS del canal y tras su
  `return`) y carga un torneo de 64 en PostgreSQL con 60 conexiones a la vez
  (a la 1442: ficha en 3 ms, ~960 transacciones por segundo, cero fallos).
- **El horario de una función programada va ESCRITO en su `config`** (tanda
  1533). Netlify lee `export const config` sin ejecutar el fichero, y
  `schedule: CADA` (una constante) lo deja en `undefined` sin avisar: la
  función se despliega como una normal y no corre nunca. Les pasó a
  `telegram-noticias`, `telegram-torneos` y `x-noticias` desde que nacieron
  (280, 287, 902), y durante tres meses las noticias salieron por Telegram
  solo con el botón de /admin. Lo para `herramientas/antes-de-salir.mjs` en el
  despliegue. Y una prueba que lea el código no vale para esto: la 902
  comprobaba que dijera `schedule: CADA` y salía verde.

- **Todo botón «Entrar con Google» pide el selector de cuentas** (tanda 1606): `signInWithOAuth`
  con `queryParams: { prompt: 'select_account' }`. Sin él, Google entra con la última cuenta usada
  y en la app instalada no hay forma de cambiarla (PINGU se quedó atrapado en su cuenta de prueba).

- **Borrar una cuenta es siempre `cuenta_borrar`** (tanda 1612): la persona con `cuenta_borrar_ya`
  desde Ajustes, el equipo con `admin_borrar_cuenta` desde /admin, el cron con
  `cuentas_borrar_vencidas`. Una tabla nueva con datos de la persona entra en la lista de
  `cuenta_borrar`, no en un borrado aparte. Nunca se borra a mano en Supabase.
- **Un aviso al móvil sale por TRES sitios a la vez** (tandas 1703 y 1708): el navegador (`navegadores.mjs`), el iPhone (`apns.mjs`) y Android
  (`fcm.mjs`). Una función nueva que avise pasa los mismos `envios` a los tres, que nunca lanzan; si puede, deja la fila en
  `user_notifications` y ya está. Quién tiene dónde recibirlo lo dice `tiene_donde_avisar`. Los mensajes privados no están en `user_notifications`: van por
  `iphone_cola`, y se borran ANTES de mandarlos y aunque falte la clave, que si no el timbre llamaría cada minuto para siempre.
- **Un aviso se aparta ANTES de mandarlo** (tanda 1704): la base llama al guardar cada uno, así que dos pasadas pueden ir a la vez y las
  dos lo verían sin mandar. `apartar()` lo marca y se queda solo con las filas que ha cambiado esa llamada. Si «no llegan», lo primero
  es `select * from public.timbre_revision()`.
- **Un aviso de lo que hace otra persona lo pone la BASE, con un disparador** (tanda 1705), nunca la pantalla: la app no lo hacía y
  responder, reaccionar o seguir desde el móvil no avisaba a nadie. Pasa por `aviso_poner`, que mira lo apagado y los bloqueos. Un
  navegador ya no puede poner esos tipos (`aviso_de_la_web`).
- **De noche (23 a 9 de España) no suena nada que pueda esperar** (1705): `aviso_suena_ya` en la base y `avisos-horas.mjs` en Netlify, la
  misma cuenta en los dos. Un tipo que no pueda esperar se añade en ambos y en `avisos-reglas.js` de la app.
- **Los avisos «para volver» son uno al día entre TODOS** (1706, PINGU aprobó «uno al día y nunca de noche»): un motivo nuevo entra en
  `aviso_para_volver`, no en una función aparte, y reserva su día en `avisos_volver`. Lleva siempre un dato tuyo; nada de «te echamos de menos».
- **Netlify no despliega si ve algo con pinta de clave en el repo** (1725b: `google-services.json` dejó la web sin publicar, y desde fuera
  solo se nota en que no cambia). Si el valor es público de verdad, se apunta ESE valor en `SECRETS_SCAN_SMART_DETECTION_OMIT_VALUES`
  (netlify.toml); nunca se apaga la vigilancia entera. Si es secreto, fuera del repo y se cambia la clave.
