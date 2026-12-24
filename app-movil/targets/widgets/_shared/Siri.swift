import AppIntents
import Foundation

// Lo que comparten la app y sus widgets, y lo que se le puede pedir a Siri (tanda 1686). La app deja los datos con
// `dejarWidgets` (modules/casa); si la colección está cerrada con la cara, llega ya tapada.
enum Caja {
  static let grupo = "group.es.pokedoc.app"
  static var sitio: UserDefaults { UserDefaults(suiteName: grupo) ?? .standard }
  static var datos: [String: Any] { (sitio.string(forKey: "datos")?.data(using: .utf8)).flatMap { try? JSONSerialization.jsonObject(with: $0) as? [String: Any] } ?? [:] }
}

struct ValorDeLaColeccion: AppIntent {
  static var title: LocalizedStringResource = "Cuánto vale mi colección"
  static var description = IntentDescription("Lo que valen hoy tus cartas de Pokémon.")
  func perform() async throws -> some IntentResult & ProvidesDialog {
    let v = Caja.datos["valor"] as? String ?? ""
    if v.isEmpty || v == "—" || v.hasPrefix("Entra") { return .result(dialog: "Abre PokeDoc una vez y ya podré decírtelo.") }
    if v.contains("•") { return .result(dialog: "La tienes cerrada. Ábrela en PokeDoc para verla.") }
    let c = Caja.datos["cambio"] as? String ?? ""
    return .result(dialog: "Tu colección vale \(v). \(c.isEmpty ? "" : (Caja.datos["sube"] as? Bool ?? true) ? "Este mes va subiendo." : "Este mes ha bajado.")")
  }
}

struct Escanear: AppIntent {
  static var title: LocalizedStringResource = "Escanear una carta"
  static var description = IntentDescription("Abre la cámara de PokeDoc.")
  static var openAppWhenRun = true
  // La app lo recoge al ponerse delante (`loQueAbre`).
  func perform() async throws -> some IntentResult { Caja.sitio.set("/escaner", forKey: "abrir"); return .result() }
}

struct Atajos: AppShortcutsProvider {
  static var appShortcuts: [AppShortcut] {
    AppShortcut(intent: ValorDeLaColeccion(), phrases: ["Cuánto vale mi colección en \(.applicationName)", "Mi colección de \(.applicationName)"], shortTitle: "Mi colección", systemImageName: "chart.line.uptrend.xyaxis")
    AppShortcut(intent: Escanear(), phrases: ["Escanea una carta con \(.applicationName)", "Escanear con \(.applicationName)"], shortTitle: "Escanear", systemImageName: "camera.viewfinder")
  }
}
