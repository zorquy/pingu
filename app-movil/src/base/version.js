// El número de esta app (y `ultima` de app-version.json, en la web, al publicarla). Sube con CADA APK: además de salir en Ajustes, es lo que tira
// lo guardado en el móvil por la anterior. Sin eso, una pantalla nueva lee datos con la forma
// vieja y se cae (la 1667: Creadores se cerraba siempre a quien venía del APK 1).
export const PAQUETE = 26
// El número de las tiendas (`versionCode` de app.json): lo que enseña /admin → La app. Suben a la vez.
export const NUMERO = PAQUETE + 102
export const VERSION = '1.0.1'
