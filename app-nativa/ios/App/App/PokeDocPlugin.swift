import Foundation
import UIKit
import Vision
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
        CAPPluginMethod(name: "leerTexto", returnType: CAPPluginReturnPromise)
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
}
