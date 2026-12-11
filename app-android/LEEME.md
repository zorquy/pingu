# La app de Android de PokeDoc (pruebas)

Es una *Trusted Web Activity*: una app mínima que abre https://pokedoc.es en el
Chrome del móvil a pantalla completa, con el icono, el nombre y los colores de
PokeDoc. No lleva copia de la web: cada push a la rama de producción le llega
sin reinstalar. El APK solo cambia si cambian el icono, el nombre, los colores o
la librería.

Vive en la rama `pruebas` y NO se sirve en la web (PINGU, 2026-12-11: «sin poner
nada en la web, primero quiero probar la app yo»).

## Qué falta para que no salga la barra de la dirección

Chrome solo quita la barra si la web dice que la app es suya: el fichero
`https://pokedoc.es/.well-known/assetlinks.json` con la huella de la llave que
firma el APK. Hasta que se suba, la app funciona igual pero con una barra fina
arriba que dice pokedoc.es. `assetlinks-pruebas.json` es ese fichero para la
llave de pruebas; con la llave definitiva cambia la huella.

## La llave

`salida/pokedoc-pruebas.apk` va firmado con una llave DE PRUEBAS que no está en
el repo (`*.jks` en `.gitignore`). Si se pierde, el siguiente APK no se puede
instalar encima: hay que desinstalar y volver a instalar (se pierde la sesión
iniciada en la app, nada más). Antes de repartirla a testers se hace la
definitiva y la guarda PINGU, nunca el repo.

## Compilar y firmar

Hace falta el SDK de Android (plataforma 36 y build-tools 35) y Gradle 8.14:

    echo "sdk.dir=/ruta/al/android-sdk" > local.properties
    gradle assembleRelease
    zipalign -f -p 4 app/build/outputs/apk/release/app-release-unsigned.apk alineado.apk
    apksigner sign --ks LA-LLAVE.jks --ks-key-alias pokedoc --out pokedoc.apk alineado.apk

Para una versión nueva, sube `versionCode` en `app/build.gradle`.
