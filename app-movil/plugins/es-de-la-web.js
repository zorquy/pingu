// LA APP DICE QUE ES DE POKEDOC.ES (1741, Android): con esto la web puede preguntar a Chrome si ya la tienes
// (`getInstalledRelatedApps`) y poner «Abrir» en vez de «Instalar». La otra mitad está en manifest.webmanifest.
const { withAndroidManifest, withStringsXml, AndroidConfig } = require('expo/config-plugins')

const TEXTO = JSON.stringify([{ relation: ['delegate_permission/common.handle_all_urls'], target: { namespace: 'web', site: 'https://pokedoc.es' } }]).replace(/"/g, '\\"')
module.exports = (config) => {
  config = withStringsXml(config, (c) => {
    c.modResults = AndroidConfig.Strings.setStringItem([{ $: { name: 'asset_statements', translatable: 'false' }, _: TEXTO }], c.modResults)
    return c
  })
  return withAndroidManifest(config, (c) => {
    AndroidConfig.Manifest.addMetaDataItemToMainApplication(AndroidConfig.Manifest.getMainApplicationOrThrow(c.modResults), 'asset_statements', '@string/asset_statements', 'resource')
    return c
  })
}
