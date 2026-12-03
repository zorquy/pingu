## Tanda 1526 — Carga de una vez, en toda la web

La segunda mitad de la propuesta «Carga de una vez» (PINGU eligió lo
recomendado: A, B y C en la 1525; D, E y F aquí). Medido igual que la 1525: un
iPhone, datos de prueba, la base y las fotos a 500 ms, la primera visita y la
VUELTA (con lo guardado).

- **D · Pintar sin tirar donde se repintaba entero.** `ponerHtml` en la barra de
  abajo del móvil (con sesión «Colección» cambia de enlace y comparar el HTML
  entero la rehacía en cada página), los tres bloques de Inicio que salen de lo
  guardado (foro, noticia y retos), /noticias (titular y rejilla), /mazos, el
  Resumen de Mis partidas, la estantería de Expansiones (se rehacía tres veces,
  con sus logos), los chips de Ordenar del buscador (en todas las páginas de Mi
  colección), la Pokédex y su lista de regiones (unas 600 fotos otra vez) y la
  tarjeta de Cambios del perfil. Todas enganchan por delegación.
- **E · Ninguna página salta.** /noticias: el titular nace en esqueleto con la
  forma de su foto (0,311 → 0); en la página 2 un `<script>` lo quita; sin
  noticias, el aviso va en su sitio. Perfil y ficha de otra persona: el nombre,
  la arroba y la descripción en esqueleto con sus etiquetas y el texto
  transparente (`.pf-esq-txt`); la celda del nivel guarda sus 48 px; las losas,
  108; «Invita a tus amigos» pinta su parte de abajo sin verse mientras llega
  (`.inv-abajo[data-esperando]`); la tarjeta de Cambios no lleva `hidden` (vacía
  no se ve por `:empty`), entra en lo guardado y no se vacía mientras falten la
  reputación o las cuentas. Perfil 0,141 → 0,06 la primera vez y 0,112 → 0,007
  al volver; usuario 0,154 → 0,10 y 0,02. Constructor: con un mazo nuevo nace
  sin «Cartas · Lista» ni el sello vacío (un `<script>` mira la dirección y el
  borrador): 0,087 → 0. El Panel de una colección vacía: el esqueleto de
  Expansiones (648 px) iba encima de «Tu colección está vacía» y lo bajaba media
  pantalla al quitarse; sin cartas no se pone: 0,499 → 0,026.
- **F · La guardiana**, `test-tanda-1526-pantalla.mjs` (rama `pruebas`): doce
  páginas, CLS < 0,1 la primera vez y al volver, y las zonas arregladas no se
  tiran al volver. Una zona que se arregle después entra en su `PAGINAS`.

Queda la primera visita a la ficha de otra persona con tarjeta de Cambios
(0,10): la tarjeta sale o no según sus datos y en la primera visita no hay nada
guardado. Y /torneos y /aprender se rehacen al volver (sin salto: mueven
mandos por la página y no se tocan sin más cuidado).
