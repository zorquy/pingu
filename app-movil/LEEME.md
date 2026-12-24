# PokeDoc, la app nativa

React Native (Expo). Sin ninguna página web dentro. Las reglas y las consultas son las de `../js`.

```
npm ci                                  # dependencias (solo de la app)
npx expo prebuild -p android --no-install   # genera android/ (no se sube)
rm -f android/app/build/generated/assets/react/release/index.android.bundle  # Gradle no mira ../js: sin esto puede salir el código de antes
cd android && ./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a,armeabi-v7a
npx expo export -p web --dev            # para mirarla en el ordenador
```

**En iPhone** no hace falta un Mac propio: la compila GitHub, gratis porque el repositorio es público. Todo está en la rama
`pruebas`, en `herramientas/app-ios/`:

- `disparo.txt`: cambiarlo y subir `pruebas` compila la app entera para el simulador (unos 20 minutos). Solo hace falta si
  cambia algo nativo (una dependencia, `app.json`, `modules/`).
- `mirar.txt`: cambiarlo coge la última compilación (su número va en la primera línea), le pone el JavaScript de ahora,
  hace una foto de cada pantalla de `pantallas.txt` y luego la toca siguiendo `recorrido.yaml`.
- Las fotos salen escritas en el registro del trabajo, y los errores de la app también (`REG>`).

Con eso se ve y se prueba, pero no se instala en un iPhone de verdad: para eso hace falta la cuenta de Apple y TestFlight.

Qué va en cada sitio: `src/base` (sesión, datos, tema, avisos), `src/piezas` (lo común), `src/pantallas`, `src/datos`
(consultas que usan varias pantallas) y `src/puentes` (lo que en la web toca la página). Las normas, al final de
`normas/interfaz.md`.
