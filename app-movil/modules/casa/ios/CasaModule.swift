import ActivityKit
import CoreSpotlight
import ExpoModulesCore
import WidgetKit

// La misma que en targets/widgets/Ronda.swift: el sistema las empareja por el nombre.
struct RondaAttributes: ActivityAttributes {
  struct ContentState: Codable, Hashable { var titulo: String; var mesa: Int; var rival: String; var ronda: String; var hasta: Date? }
  var torneo: String
  var slug: String
}
enum Grupo { static let sitio = UserDefaults(suiteName: "group.es.pokedoc.app") ?? .standard }

// Lo que la app deja fuera de ella en el iPhone (tanda 1686). En Android, CasaModule.kt.
public class CasaModule: Module {
  public func definition() -> ModuleDefinition {
    Name("PokeDocCasa")

    Function("dejarWidgets") { (datos: String) -> Void in Grupo.sitio.set(datos, forKey: "datos"); WidgetCenter.shared.reloadAllTimelines() }
    // Qué iPhone es (1754): «iPhone16,1». El nombre de tienda lo pone /admin, que así conoce los nuevos sin sacar otra app.
    Function("modelo") { () -> String in
      if let s = ProcessInfo.processInfo.environment["SIMULATOR_MODEL_IDENTIFIER"] { return s }
      var u = utsname(); uname(&u)
      return withUnsafePointer(to: &u.machine) { p in p.withMemoryRebound(to: CChar.self, capacity: MemoryLayout.size(ofValue: u.machine)) { String(cString: $0) } }
    }
    // Lo que ha pedido Siri, el centro de control o el buscador del iPhone, una vez.
    Function("loQueAbre") { () -> String in let r = Grupo.sitio.string(forKey: "abrir") ?? ""; if !r.isEmpty { Grupo.sitio.removeObject(forKey: "abrir") }; return r }

    // La ronda: se crea la primera vez y luego se cambia. Falso si las tiene apagadas en los ajustes.
    AsyncFunction("pintarRonda") { (j: String) async -> Bool in
      guard #available(iOS 16.2, *), ActivityAuthorizationInfo().areActivitiesEnabled, let d = (j.data(using: .utf8)).flatMap({ try? JSONSerialization.jsonObject(with: $0) as? [String: Any] }) else { return false }
      let slug = d["slug"] as? String ?? "", hasta = (d["hasta"] as? Double).map { Date(timeIntervalSince1970: $0 / 1000) }
      let e = RondaAttributes.ContentState(titulo: d["titulo"] as? String ?? "", mesa: d["mesa"] as? Int ?? 0, rival: d["rival"] as? String ?? "", ronda: d["ronda"] as? String ?? "", hasta: hasta)
      // Al acabar el tiempo caduca: así el sistema la vuelve a pintar y pone «Tiempo» (si no, se quedaba en 0:00).
      let c = ActivityContent(state: e, staleDate: hasta?.addingTimeInterval(1))
      for a in Activity<RondaAttributes>.activities where a.attributes.slug != slug { await a.end(nil, dismissalPolicy: .immediate) }
      if let a = Activity<RondaAttributes>.activities.first { if a.content.state != e { await a.update(c) }; return true }
      return (try? Activity.request(attributes: RondaAttributes(torneo: d["torneo"] as? String ?? "", slug: slug), content: c)) != nil
    }
    AsyncFunction("quitarRonda") { () async -> Void in if #available(iOS 16.2, *) { for a in Activity<RondaAttributes>.activities { await a.end(nil, dismissalPolicy: .immediate) } } }

    // Tus cartas, en el buscador del iPhone: [{ ruta, nombre, debajo }]. Sin fotos, que son de internet.
    AsyncFunction("indexar") { (j: String) async -> Void in
      let i = CSSearchableIndex.default(), L = (j.data(using: .utf8)).flatMap { try? JSONSerialization.jsonObject(with: $0) as? [[String: String]] } ?? []
      try? await i.deleteSearchableItems(withDomainIdentifiers: ["cartas"])
      if L.isEmpty { return }
      try? await i.indexSearchableItems(L.map { x in
        let a = CSSearchableItemAttributeSet(contentType: .content); a.title = x["nombre"]; a.contentDescription = x["debajo"]; a.keywords = ["pokémon", "carta"]
        return CSSearchableItem(uniqueIdentifier: x["ruta"] ?? "", domainIdentifier: "cartas", attributeSet: a)
      })
    }
  }
}

// Tocar una carta en el buscador del iPhone.
public class CasaDelegado: ExpoAppDelegateSubscriber {
  public func application(_ application: UIApplication, continue a: NSUserActivity, restorationHandler: @escaping ([UIUserActivityRestoring]?) -> Void) -> Bool {
    guard a.activityType == CSSearchableItemActionType, let r = a.userInfo?[CSSearchableItemActivityIdentifier] as? String else { return false }
    Grupo.sitio.set(r, forKey: "abrir"); return true
  }
}
