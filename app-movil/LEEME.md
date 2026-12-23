# PokeDoc, la app nativa

React Native (Expo). Sin ninguna página web dentro. Las reglas y las consultas son las de `../js`.

```
npm ci                                  # dependencias (solo de la app)
npx expo prebuild -p android --no-install   # genera android/ (no se sube)
cd android && ./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a,armeabi-v7a
npx expo export -p web --dev            # para mirarla en el ordenador
```

En iPhone: `npx expo prebuild -p ios` y Xcode, en un Mac o en una máquina que compile iOS. Aún no se ha hecho.

Qué va en cada sitio: `src/base` (sesión, datos, tema, avisos), `src/piezas` (lo común), `src/pantallas`, `src/datos`
(consultas que usan varias pantallas) y `src/puentes` (lo que en la web toca la página). Las normas, al final de
`normas/interfaz.md`.
