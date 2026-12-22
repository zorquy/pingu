import Foundation
import Capacitor

// Quien sirve la web dentro de la app en el iPhone (tanda 1618): lo mismo que
// RutasWebViewClient.java en Android. La web va dentro de la app (App/public,
// empaquetada con empaquetar.mjs) y aquí se hace lo que en la web hace Netlify:
// /carta/ninetales-sv03-199 sirve carta.html sin cambiar la dirección (la tabla
// rutas.json, sacada de netlify.toml), /foro sirve foro.html, y si la app ya se
// bajó una versión más nueva de un fichero (Documents/pd-web/<versión>, que
// escribe app-nativa.js con el plugin Filesystem), se sirve esa.
// Lo que es de una función de Netlify no puede salir de aquí a la red en iOS:
// eso lo manda app-nativa.js por CapacitorHttp.
final class Rutas {
    static let compartidas = Rutas()
    private let cerrojo = NSLock()
    private var cargadas = false
    private var reglas: [(de: String, a: String?)] = []
    private var capa: String?

    func preparar(base: String) {
        cerrojo.lock()
        defer { cerrojo.unlock() }
        if cargadas { return }
        cargadas = true
        let fm = FileManager.default
        if let docs = fm.urls(for: .documentDirectory, in: .userDomainMask).first {
            let dir = docs.appendingPathComponent("pd-web")
            if let v = try? String(contentsOf: dir.appendingPathComponent("actual.txt"), encoding: .utf8)
                .trimmingCharacters(in: .whitespacesAndNewlines), !v.isEmpty, !v.contains("/") {
                var esDir: ObjCBool = false
                let d = dir.appendingPathComponent(v)
                if fm.fileExists(atPath: d.path, isDirectory: &esDir), esDir.boolValue { capa = d.path }
            }
        }
        var tabla = base + "/rutas.json"
        if let c = capa, fm.fileExists(atPath: c + "/rutas.json") { tabla = c + "/rutas.json" }
        if let datos = fm.contents(atPath: tabla),
           let lista = try? JSONSerialization.jsonObject(with: datos) as? [[String: Any]] {
            for r in lista {
                let de = r["de"] as? String ?? ""
                let red = r["red"] as? Bool ?? false
                reglas.append((de: de, a: red ? nil : (r["a"] as? String ?? "")))
            }
        }
    }

    private func existe(_ ruta: String, base: String) -> Bool {
        let fm = FileManager.default
        if let c = capa, fm.fileExists(atPath: c + ruta) { return true }
        return fm.fileExists(atPath: base + ruta)
    }

    static func casa(_ patron: String, _ ruta: String) -> Bool {
        let a = patron.split(separator: "/").map(String.init)
        let b = ruta.split(separator: "/").map(String.init)
        for i in 0..<a.count {
            if a[i] == "*" { return true }
            if i >= b.count { return false }
            if !a[i].hasPrefix(":") && a[i] != b[i] { return false }
        }
        return a.count == b.count
    }

    // El fichero que toca, o nil si es de una función (lo mismo que resolverRuta en rutas-netlify.mjs).
    func resolver(_ ruta: String, base: String) -> String? {
        var p = ruta
        while p.count > 1 && p.hasSuffix("/") { p.removeLast() }
        if p.isEmpty { p = "/" }
        for _ in 0..<4 {
            if p == "/" { return "/index.html" }
            let ultimo = p.split(separator: "/").last.map(String.init) ?? ""
            if ultimo.range(of: "\\.[A-Za-z0-9]+$", options: .regularExpression) != nil {
                return existe(p, base: base) ? p : "/404.html"
            }
            if let regla = reglas.first(where: { Rutas.casa($0.de, p) }) {
                guard let destino = regla.a else { return nil }
                p = destino
                continue
            }
            return existe(p + ".html", base: base) ? p + ".html" : "/404.html"
        }
        return "/404.html"
    }

    func fichero(_ destino: String, base: String) -> String {
        if let c = capa, FileManager.default.fileExists(atPath: c + destino) { return c + destino }
        return base + destino
    }
}

struct RutasRouter: Router {
    var basePath: String = ""

    func route(for path: String) -> String {
        let rutas = Rutas.compartidas
        rutas.preparar(base: basePath)
        guard let destino = rutas.resolver(path, base: basePath) else { return basePath + "/404.html" }
        return rutas.fichero(destino, base: basePath)
    }
}
