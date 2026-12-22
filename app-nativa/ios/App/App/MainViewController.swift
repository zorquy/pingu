import UIKit
import Capacitor

// La vista principal de PokeDoc en el iPhone (tanda 1617). Es la de Capacitor
// con una cosa más: volver deslizando desde el borde izquierdo, con la página
// de antes asomando debajo y siguiendo el dedo, como en Safari o en cualquier
// app del iPhone. Como PokeDoc cambia de página de verdad (cada pantalla es
// una página), el historial de la vista web es el de las pantallas.
class MainViewController: CAPBridgeViewController {
    // Las direcciones de la web y la versión bajada más nueva (1618, RutasRouter.swift).
    override func router() -> Router {
        return RutasRouter()
    }

    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        bridge?.registerPluginInstance(PokeDocPlugin())
        webView?.allowsBackForwardNavigationGestures = true
    }
}
