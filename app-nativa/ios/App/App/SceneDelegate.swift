import UIKit
import Capacitor

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        // La de PokeDoc (1617-1618): volver deslizando y las direcciones de la web.
        window?.rootViewController = MainViewController()
        window?.makeKeyAndVisible()

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
        // Abierta desde un atajo del icono (1619): la app arranca en esa página.
        if let url = urlDeAtajo(connectionOptions.shortcutItem) { ApplicationDelegateProxy.shared.lastURL = url }
        // Abierta con una foto desde otra app (1635).
        for c in connectionOptions.urlContexts { _ = PokeDocPlugin.recibir(c.url) }
    }

    // Los atajos al mantener pulsado el icono (Info.plist, UIApplicationShortcutItems):
    // llevan su página en userInfo["url"] y se abren como un enlace de pokedoc.es,
    // que app-nativa.js ya sabe llevar a su sitio (appUrlOpen).
    func windowScene(_ windowScene: UIWindowScene, performActionFor shortcutItem: UIApplicationShortcutItem, completionHandler: @escaping (Bool) -> Void) {
        guard let url = urlDeAtajo(shortcutItem) else { return completionHandler(false) }
        NotificationCenter.default.post(name: .capacitorOpenURL, object: ["url": url, "options": [:]])
        completionHandler(true)
    }

    private func urlDeAtajo(_ atajo: UIApplicationShortcutItem?) -> URL? {
        guard let texto = atajo?.userInfo?["url"] as? String else { return nil }
        return URL(string: texto)
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        // Una foto no es un enlace: la guarda el plugin (1635).
        let enlaces = URLContexts.filter { !PokeDocPlugin.recibir($0.url) }
        if !enlaces.isEmpty { SceneDelegateProxy.shared.scene(scene, openURLContexts: enlaces) }
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}
