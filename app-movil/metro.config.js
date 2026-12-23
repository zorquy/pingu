// Las cuentas, los textos y las reglas de PokeDoc se importan de ../js: una sola copia. Lo que
// allí toca la página tiene aquí su puente nativo (src/puentes).
const { getDefaultConfig } = require('expo/metro-config')
const path = require('path')
const config = getDefaultConfig(__dirname)
const web = path.resolve(__dirname, '../js')
const aqui = (f) => path.resolve(__dirname, 'src', f)
config.watchFolders = [web]
config.resolver.nodeModulesPaths = [path.resolve(__dirname, 'node_modules')]
const PUENTES = {
  [path.join(web, 'supabase.js')]: aqui('base/supabase.js'),
  [path.join(web, 'app.js')]: aqui('puentes/app.js'),
  [path.join(web, 'celebrar-momento.js')]: aqui('puentes/celebrar.js'),
  ...Object.fromEntries(['toast.js', 'hoja.js', 'error-log.js', 'notifications.js'].map((f) => [path.join(web, f), aqui('puentes/nada.js')])),
}
// Al mirarla en el ordenador (expo web), lo que solo existe en el móvil.
const EN_PC = { 'expo-sqlite/kv-store': aqui('puentes/web/almacen.js'), 'expo-sqlite/localStorage/install': aqui('puentes/web/vacio.js') }
config.resolver.resolveRequest = (contexto, nombre, plataforma) => {
  if (plataforma === 'web' && EN_PC[nombre]) return { type: 'sourceFile', filePath: EN_PC[nombre] }
  const r = contexto.resolveRequest(contexto, nombre, plataforma)
  const otro = r.type === 'sourceFile' && PUENTES[r.filePath]
  return otro ? { type: 'sourceFile', filePath: otro } : r
}
module.exports = config
