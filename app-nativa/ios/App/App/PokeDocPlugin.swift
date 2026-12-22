import Foundation
import UIKit
import Vision
import LocalAuthentication
import Capacitor

// Lo que PokeDoc necesita del iPhone y no trae ningún plugin (tanda 1624). En la
// web se llama por window.Capacitor.Plugins.PokeDoc (js/app-movimiento.js y
// js/mi-coleccion/escaner-vivo.js). En Android, PokeDocPlugin.java.
@objc(PokeDocPlugin)
public class PokeDocPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "PokeDocPlugin"
    public let jsName = "PokeDoc"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "gestoDeVolver", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "leerTexto", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "leerCodigo", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "icono", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "ponerIcono", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "puedeAutenticar", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "autenticar", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "compartida", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "ponerWidgets", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "brillo", returnType: CAPPluginReturnPromise)
    ]

    // Con algo abierto (la ficha de una carta) se apaga el gesto de volver del
    // sistema, que se llevaría la página de debajo.
    @objc func gestoDeVolver(_ call: CAPPluginCall) {
        let activo = call.getBool("activo") ?? true
        DispatchQueue.main.async { [weak self] in
            self?.bridge?.webView?.allowsBackForwardNavigationGestures = activo
            call.resolve()
        }
    }

    // Enseñar un código (1656): la pantalla al máximo y sin apagarse. En el iPhone el
    // brillo es el del móvil entero, así que se guarda el que había para devolverlo.
    private var brilloDeAntes: CGFloat?
    @objc func brillo(_ call: CAPPluginCall) {
        let alto = call.getBool("alto") ?? false
        DispatchQueue.main.async { [weak self] in
            guard let self = self else { return }
            if alto {
                if self.brilloDeAntes == nil { self.brilloDeAntes = UIScreen.main.brightness }
                UIScreen.main.brightness = 1
            } else if let antes = self.brilloDeAntes {
                UIScreen.main.brightness = antes
                self.brilloDeAntes = nil
            }
            UIApplication.shared.isIdleTimerDisabled = alto
            call.resolve()
        }
    }

    // Leer lo que pone en una foto de una carta, en el propio móvil (Vision): sin
    // mandar la foto a ningún sitio, sin conexión y sin gastar nada. Devuelve cada
    // línea con su sitio (0…1, desde arriba a la izquierda).
    @objc func leerTexto(_ call: CAPPluginCall) {
        guard let texto = call.getString("imagen"), let datos = Data(base64Encoded: texto),
              let imagen = UIImage(data: datos)?.cgImage else {
            call.reject("Sin imagen")
            return
        }
        let quiere = call.getString("idioma") ?? "es"
        DispatchQueue.global(qos: .userInitiated).async {
            let peticion = VNRecognizeTextRequest()
            peticion.recognitionLevel = .accurate
            // Sin «corregir»: convertía los nombres de Pokémon en palabras del diccionario.
            peticion.usesLanguageCorrection = false
            let de: [String: [String]] = [
                "es": ["es-ES", "en-US"], "en": ["en-US"], "fr": ["fr-FR", "en-US"], "de": ["de-DE", "en-US"],
                "it": ["it-IT", "en-US"], "pt": ["pt-BR", "en-US"], "ja": ["ja-JP", "en-US"]
            ]
            let puede = (try? peticion.supportedRecognitionLanguages()) ?? ["en-US"]
            let idiomas = (de[quiere] ?? ["en-US"]).filter { puede.contains($0) }
            if !idiomas.isEmpty { peticion.recognitionLanguages = idiomas }
            do {
                try VNImageRequestHandler(cgImage: imagen, options: [:]).perform([peticion])
            } catch {
                call.reject("No se ha podido leer", nil, error)
                return
            }
            var lineas: [[String: Any]] = []
            for o in peticion.results ?? [] {
                guard let c = o.topCandidates(1).first else { continue }
                let r = o.boundingBox
                lineas.append([
                    "texto": c.string,
                    "x": Double(r.minX), "y": Double(1 - r.maxY),
                    "w": Double(r.width), "h": Double(r.height)
                ])
            }
            call.resolve(["lineas": lineas])
        }
    }

    // Un código QR (1636): el del perfil de otra persona.
    @objc func leerCodigo(_ call: CAPPluginCall) {
        guard let texto = call.getString("imagen"), let datos = Data(base64Encoded: texto),
              let imagen = UIImage(data: datos)?.cgImage else {
            call.reject("Sin imagen")
            return
        }
        DispatchQueue.global(qos: .userInitiated).async {
            let peticion = VNDetectBarcodesRequest()
            peticion.symbologies = [.qr]
            do {
                try VNImageRequestHandler(cgImage: imagen, options: [:]).perform([peticion])
            } catch {
                call.reject("No se ha podido leer", nil, error)
                return
            }
            let leido = (peticion.results ?? []).compactMap { $0.payloadStringValue }.first
            call.resolve(leido.map { ["texto": $0] } ?? [:])
        }
    }

    // El icono de la app (1635): los de Info.plist, CFBundleAlternateIcons. El de siempre es nil.
    private static let iconos = ["fuego", "agua", "planta", "rayo", "psiquico", "lucha", "oscura", "metal"]

    @objc func icono(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let puesto = UIApplication.shared.alternateIconName?.replacingOccurrences(of: "Icono-", with: "")
            call.resolve(["nombre": puesto ?? "pokedoc"])
        }
    }

    @objc func ponerIcono(_ call: CAPPluginCall) {
        let nombre = call.getString("nombre") ?? ""
        guard nombre == "pokedoc" || PokeDocPlugin.iconos.contains(nombre) else {
            call.reject("No hay ese icono")
            return
        }
        DispatchQueue.main.async {
            UIApplication.shared.setAlternateIconName(nombre == "pokedoc" ? nil : "Icono-" + nombre) { error in
                if let error = error { call.reject("No se ha podido cambiar", nil, error) } else { call.resolve() }
            }
        }
    }

    // Face ID, Touch ID o el código del iPhone (1635). PokeDoc no ve ni guarda nada:
    // pregunta al iPhone y este dice sí o no.
    @objc func puedeAutenticar(_ call: CAPPluginCall) {
        call.resolve(["puede": LAContext().canEvaluatePolicy(.deviceOwnerAuthentication, error: nil)])
    }

    @objc func autenticar(_ call: CAPPluginCall) {
        LAContext().evaluatePolicy(.deviceOwnerAuthentication, localizedReason: call.getString("titulo") ?? "Ver tu colección") { bien, error in
            if bien { call.resolve() } else { call.reject("Sin desbloquear", nil, error) }
        }
    }

    // Una foto que llega de otra app («Copiar a PokeDoc»), encogida y en memoria hasta
    // que la web la pide (1635). La deja SceneDelegate.
    private static var foto: String?

    static func recibir(_ url: URL) -> Bool {
        guard url.isFileURL else { return false }
        let abierta = url.startAccessingSecurityScopedResource()
        defer { if abierta { url.stopAccessingSecurityScopedResource() } }
        guard let datos = try? Data(contentsOf: url), let imagen = UIImage(data: datos) else { return true }
        let lado = max(imagen.size.width, imagen.size.height)
        let escala = min(1, 1800 / max(lado, 1))
        let medida = CGSize(width: imagen.size.width * escala, height: imagen.size.height * escala)
        let formato = UIGraphicsImageRendererFormat()
        formato.scale = 1
        let chica = UIGraphicsImageRenderer(size: medida, format: formato).image { _ in imagen.draw(in: CGRect(origin: .zero, size: medida)) }
        foto = chica.jpegData(compressionQuality: 0.88)?.base64EncodedString()
        NotificationCenter.default.post(name: Notification.Name("pokedocFotoCompartida"), object: nil)
        return true
    }

    override public func load() {
        NotificationCenter.default.addObserver(self, selector: #selector(avisarDeFoto), name: Notification.Name("pokedocFotoCompartida"), object: nil)
        if PokeDocPlugin.foto != nil { avisarDeFoto() }
    }

    @objc private func avisarDeFoto() {
        notifyListeners("compartida", data: [:], retainUntilConsumed: true)
    }

    @objc func compartida(_ call: CAPPluginCall) {
        let imagen = PokeDocPlugin.foto
        PokeDocPlugin.foto = nil
        call.resolve(imagen.map { ["imagen": $0] } ?? [:])
    }

    // Los widgets del iPhone piden una extensión con la cuenta de Apple: de momento, nada.
    @objc func ponerWidgets(_ call: CAPPluginCall) {
        call.resolve()
    }
}
