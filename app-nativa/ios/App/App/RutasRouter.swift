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
    private var estado: Estado?

    struct Estado {
        let base: String
        let capa: String?
        let reglas: [(de: String, a: String?)]
        let marca: Date?
    }

    private static let dir: URL? = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first?
        .appendingPathComponent("pd-web")

    // Lo que se sirve ahora. En cada PÁGINA se mira si ha entrado una versión
    // nueva (así sale en la siguiente pantalla, sin cerrar la app); la primera
    // vez cuenta además como arranque (ver Capa).
    func ahora(base: String, esPagina: Bool) -> Estado {
        cerrojo.lock()
        defer { cerrojo.unlock() }
        if let e = estado, e.base == base, !esPagina { return e }
        let capas = Capa(dir: Rutas.dir, app: Capa.leer(base + "/version-app.txt"))
        if let e = estado, e.base == base, capas.marca() == e.marca { return e }
        let marca = capas.marca()
        let capa = capas.elegir(alArrancar: estado == nil)
        var tabla = base + "/rutas.json"
        if let c = capa, FileManager.default.fileExists(atPath: c + "/rutas.json") { tabla = c + "/rutas.json" }
        var reglas: [(de: String, a: String?)] = []
        if let datos = FileManager.default.contents(atPath: tabla),
           let lista = try? JSONSerialization.jsonObject(with: datos) as? [[String: Any]] {
            for r in lista {
                let de = r["de"] as? String ?? ""
                let red = r["red"] as? Bool ?? false
                reglas.append((de: de, a: red ? nil : (r["a"] as? String ?? "")))
            }
        }
        // Lo que se puede volver a bajar no va a la copia de iCloud (lo pide Apple).
        if capa != nil, var d = Rutas.dir {
            var valores = URLResourceValues()
            valores.isExcludedFromBackup = true
            try? d.setResourceValues(valores)
        }
        let nuevo = Estado(base: base, capa: capa, reglas: reglas, marca: marca)
        estado = nuevo
        return nuevo
    }

    private func existe(_ ruta: String, _ e: Estado) -> Bool {
        let fm = FileManager.default
        if let c = e.capa, fm.fileExists(atPath: c + ruta) { return true }
        return fm.fileExists(atPath: e.base + ruta)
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
    func resolver(_ ruta: String, _ e: Estado) -> String? {
        var p = ruta
        while p.count > 1 && p.hasSuffix("/") { p.removeLast() }
        if p.isEmpty { p = "/" }
        for _ in 0..<4 {
            if p == "/" { return "/index.html" }
            let ultimo = p.split(separator: "/").last.map(String.init) ?? ""
            let esFichero = ultimo.range(of: "\\.[A-Za-z0-9]+$", options: .regularExpression) != nil
            if esFichero && existe(p, e) { return p }
            if let regla = e.reglas.first(where: { Rutas.casa($0.de, p) }) {
                guard let destino = regla.a else { return nil }
                p = destino
                continue
            }
            // Lo que la app no lleva dentro (un PDF, el RSS). Después de la tabla:
            // /usuario/ana.garcia no es un fichero.
            if esFichero { return nil }
            return existe(p + ".html", e) ? p + ".html" : "/404.html"
        }
        return "/404.html"
    }

    func fichero(_ destino: String, _ e: Estado) -> String {
        if let c = e.capa, FileManager.default.fileExists(atPath: c + destino) { return c + destino }
        return e.base + destino
    }
}

// Qué versión bajada de la web se sirve (tanda 1623): lo mismo que Capa.java en
// Android, con los mismos ficheros en Documents/pd-web, que escribe
// js/app-actualizar.js (allí está para qué es cada uno).
struct Capa {
    static let intentos = 3
    let dir: URL?
    let app: String

    static func leer(_ ruta: String) -> String {
        return ((try? String(contentsOfFile: ruta, encoding: .utf8)) ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
    }

    private func leer(_ nombre: String) -> String {
        guard let d = dir else { return "" }
        return Capa.leer(d.appendingPathComponent(nombre).path)
    }

    private func escribir(_ nombre: String, _ texto: String) {
        guard let d = dir else { return }
        try? texto.write(to: d.appendingPathComponent(nombre), atomically: true, encoding: .utf8)
    }

    private func borrar(_ nombre: String) {
        guard let d = dir else { return }
        try? FileManager.default.removeItem(at: d.appendingPathComponent(nombre))
    }

    func marca() -> Date? {
        guard let d = dir else { return nil }
        let atributos = try? FileManager.default.attributesOfItem(atPath: d.appendingPathComponent("actual.txt").path)
        return atributos?[.modificationDate] as? Date
    }

    func elegir(alArrancar: Bool) -> String? {
        guard let d = dir else { return nil }
        let v = leer("actual.txt")
        if v.range(of: "^[0-9a-f]{12}$", options: .regularExpression) == nil { return nil }
        let capa = d.appendingPathComponent(v).path
        var esDir: ObjCBool = false
        if !FileManager.default.fileExists(atPath: capa, isDirectory: &esDir) || !esDir.boolValue || leer(v + "/base.txt") != app {
            borrar("actual.txt")
            return nil
        }
        if !alArrancar || v == leer("buena.txt") { return capa }
        let antes = leer("intentos.txt").split(separator: " ").map(String.init)
        let n = antes.count == 2 && antes[0] == v ? (Int(antes[1]) ?? 0) : 0
        if n >= Capa.intentos {
            escribir("mala.txt", v)
            borrar("actual.txt")
            borrar("intentos.txt")
            return nil
        }
        escribir("intentos.txt", "\(v) \(n + 1)")
        return capa
    }
}

struct RutasRouter: Router {
    var basePath: String = ""

    func route(for path: String) -> String {
        let ultimo = path.split(separator: "/").last.map(String.init) ?? ""
        // La versión nueva entra al abrirse el marco (1628): las pantallas que viven a la
        // vez dentro tienen que ser todas de la misma.
        let esPagina = ultimo == "marco.html"
        let rutas = Rutas.compartidas
        let e = rutas.ahora(base: basePath, esPagina: esPagina)
        guard let destino = rutas.resolver(path, e) else { return basePath + "/404.html" }
        return rutas.fichero(destino, e)
    }
}
