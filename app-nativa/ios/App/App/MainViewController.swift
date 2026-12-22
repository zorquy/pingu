import UIKit
import Capacitor

// La vista principal de PokeDoc en el iPhone (tanda 1617). Es la de Capacitor
// con una cosa más: volver deslizando desde el borde izquierdo, con la página
// de antes asomando debajo y siguiendo el dedo, como en Safari o en cualquier
// app del iPhone. Como PokeDoc cambia de página de verdad (cada pantalla es
// una página), el historial de la vista web es el de las pantallas.
class MainViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        webView?.allowsBackForwardNavigationGestures = true
    }
}
