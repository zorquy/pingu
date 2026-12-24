// Los widgets del iPhone, la ronda en la pantalla de bloqueo y la isla, y el botón «Escanear» del centro de control
// (tanda 1686). Son otra app dentro de la app: reciben lo que la nuestra deja en el grupo compartido.
module.exports = (config) => ({
  type: 'widget', name: 'PokeDocWidgets', displayName: 'PokeDoc', deploymentTarget: '17.0',
  frameworks: ['SwiftUI', 'WidgetKit', 'ActivityKit', 'AppIntents'],
  entitlements: { 'com.apple.security.application-groups': config.ios.entitlements['com.apple.security.application-groups'] },
})
