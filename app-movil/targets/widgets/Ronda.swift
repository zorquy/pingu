import ActivityKit
import SwiftUI
import WidgetKit

// TU RONDA, en la pantalla de bloqueo y en la isla. La misma forma está en modules/casa/ios/CasaModule.swift: el sistema las
// empareja por el nombre, y si una cambia tiene que cambiar la otra.
struct RondaAttributes: ActivityAttributes {
  struct ContentState: Codable, Hashable { var titulo: String; var mesa: Int; var rival: String; var ronda: String; var hasta: Date? }
  var torneo: String
  var slug: String
}

let morado = Color(red: 0.49, green: 0.36, blue: 0.82), noche = Color(red: 0.043, green: 0.07, blue: 0.1), ambar = Color(red: 0.89, green: 0.71, blue: 0.29)
func enlace(_ ruta: String) -> URL { URL(string: "es.pokedoc.app://\(ruta)")! }

// La cuenta atrás la lleva el sistema: sigue aunque la app esté cerrada.
struct Queda: View {
  let hasta: Date?
  var body: some View { if let h = hasta, h > .now { Text(timerInterval: Date.now...h, countsDown: true).monospacedDigit().multilineTextAlignment(.trailing) } else if hasta != nil { Text("Tiempo").lineLimit(1).minimumScaleFactor(0.6) } }
}

struct RondaViva: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for: RondaAttributes.self) { c in
      VStack(alignment: .leading, spacing: 12) {
        HStack(alignment: .center) {
          VStack(alignment: .leading, spacing: 2) {
            Text("\(c.state.ronda) · \(c.attributes.torneo)").font(.caption).foregroundStyle(.white.opacity(0.7)).lineLimit(1)
            Text(c.state.titulo).font(.title2.bold()).lineLimit(1).minimumScaleFactor(0.7)
            if !c.state.rival.isEmpty { Text("contra \(c.state.rival)").font(.subheadline).foregroundStyle(.white.opacity(0.85)).lineLimit(1) }
          }
          Spacer(minLength: 8)
          Queda(hasta: c.state.hasta).font(.system(size: 34, weight: .bold, design: .rounded)).frame(maxWidth: 110, alignment: .trailing)
        }
        HStack(spacing: 10) {
          Link(destination: enlace("torneo/\(c.attributes.slug)/mesa")) { Text("Mi mesa").font(.subheadline.bold()).frame(maxWidth: .infinity).padding(.vertical, 9).background(.white, in: Capsule()).foregroundStyle(noche) }
          Link(destination: enlace("torneo/\(c.attributes.slug)/mesa?ver=juez")) { Label("Juez", systemImage: "flag.fill").font(.subheadline.bold()).frame(maxWidth: .infinity).padding(.vertical, 9).background(.white.opacity(0.18), in: Capsule()) }
        }
      }
      .padding(16).foregroundStyle(.white).activityBackgroundTint(Color(red: 0.2, green: 0.13, blue: 0.42)).activitySystemActionForegroundColor(.white)
      .widgetURL(enlace("torneo/\(c.attributes.slug)/mesa"))
    } dynamicIsland: { c in
      DynamicIsland {
        DynamicIslandExpandedRegion(.leading) { VStack(alignment: .leading) { Text(c.state.ronda).font(.caption).foregroundStyle(.secondary); Text(c.state.titulo).font(.title3.bold()).lineLimit(1) }.padding(.leading, 6) }
        DynamicIslandExpandedRegion(.trailing) { Queda(hasta: c.state.hasta).font(.system(size: 28, weight: .bold, design: .rounded)).foregroundStyle(ambar).padding(.trailing, 6) }
        DynamicIslandExpandedRegion(.bottom) { HStack { Text(c.state.rival.isEmpty ? c.attributes.torneo : "contra \(c.state.rival)").font(.subheadline).lineLimit(1); Spacer(); Link(destination: enlace("torneo/\(c.attributes.slug)/mesa?ver=juez")) { Label("Juez", systemImage: "flag.fill").font(.caption.bold()).padding(.horizontal, 12).padding(.vertical, 7).background(morado, in: Capsule()) } }.padding(.horizontal, 6) }
      } compactLeading: { HStack(spacing: 3) { Image(systemName: "trophy.fill"); Text("\(c.state.mesa)").bold() }.foregroundStyle(ambar) }
        compactTrailing: { Queda(hasta: c.state.hasta).frame(maxWidth: 48).foregroundStyle(ambar) }
        minimal: { Image(systemName: "trophy.fill").foregroundStyle(ambar) }
        .widgetURL(enlace("torneo/\(c.attributes.slug)/mesa")).keylineTint(morado)
    }
  }
}
