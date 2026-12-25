import AppIntents
import SwiftUI
import WidgetKit

// LOS WIDGETS: tu colección, el próximo set y los retos, en la pantalla de inicio y en la de bloqueo. No piden nada a
// internet: enseñan lo último que les ha dejado la app, como los de Android (Widgets.kt).
struct Momento: TimelineEntry { let date: Date; let d: [String: Any] }
struct Fuente: TimelineProvider {
  func placeholder(in: Context) -> Momento { Momento(date: .now, d: ["valor": "1.250 €", "cambio": "▲ 3 %", "sube": true]) }
  func getSnapshot(in c: Context, completion: @escaping (Momento) -> Void) { completion(c.isPreview && Caja.datos.isEmpty ? placeholder(in: c) : Momento(date: .now, d: Caja.datos)) }
  // A medianoche cambian los días que faltan; y a las 00:00 UTC, los retos (1692).
  func getTimeline(in: Context, completion: @escaping (Timeline<Momento>) -> Void) {
    let hoy = Calendar.current.startOfDay(for: .now)
    var utc = Calendar(identifier: .gregorian); utc.timeZone = TimeZone(identifier: "UTC")!
    let hoyUTC = utc.startOfDay(for: .now)
    let cuando = (1...3).flatMap { n in [Calendar.current.date(byAdding: .day, value: n, to: hoy), utc.date(byAdding: .day, value: n, to: hoyUTC)] }.compactMap { $0 }
    completion(Timeline(entries: [Momento(date: .now, d: Caja.datos)] + Set(cuando).sorted().map { Momento(date: $0, d: Caja.datos) }, policy: .atEnd))
  }
}
let verde = Color(red: 0.2, green: 0.83, blue: 0.6), rojo = Color(red: 0.95, green: 0.42, blue: 0.45)

struct Linea: Shape {
  let puntos: [Double]
  func path(in r: CGRect) -> Path {
    var p = Path(); guard puntos.count > 1, let a = puntos.min(), let b = puntos.max() else { return p }
    for (i, v) in puntos.enumerated() { let q = CGPoint(x: r.width * CGFloat(i) / CGFloat(puntos.count - 1), y: b == a ? r.midY : r.height * (1 - CGFloat((v - a) / (b - a)))); if i == 0 { p.move(to: q) } else { p.addLine(to: q) } }
    return p
  }
}
struct ColeccionVista: View {
  @Environment(\.widgetFamily) var forma
  let e: Momento
  var body: some View {
    let v = e.d["valor"] as? String ?? "PokeDoc", c = e.d["cambio"] as? String ?? "", sube = e.d["sube"] as? Bool ?? true
    switch forma {
    case .accessoryInline: Text("\(v) \(c)")
    case .accessoryRectangular: VStack(alignment: .leading) { Text("Tu colección").font(.caption2); Text(v).font(.title3.bold()).minimumScaleFactor(0.6).lineLimit(1); Text(c).font(.caption2).lineLimit(1) }.frame(maxWidth: .infinity, alignment: .leading)
    default:
      VStack(alignment: .leading, spacing: 3) {
        HStack { Image(systemName: "rectangle.portrait.on.rectangle.portrait.fill").foregroundStyle(ambar); Text("Tu colección").font(.caption.bold()).foregroundStyle(.white.opacity(0.7)) }
        Spacer(minLength: 2)
        if let p = e.d["puntos"] as? [Double], p.count > 1 { Linea(puntos: p).stroke(sube ? verde : rojo, style: StrokeStyle(lineWidth: 3, lineCap: .round, lineJoin: .round)).frame(maxHeight: forma == .systemMedium ? 54 : 34) }
        Text(v).font(.system(size: forma == .systemMedium ? 34 : 26, weight: .bold, design: .rounded)).minimumScaleFactor(0.5).lineLimit(1)
        Text(c).font(.caption.bold()).foregroundStyle(sube ? verde : rojo).lineLimit(1).minimumScaleFactor(0.7)
      }.foregroundStyle(.white).frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    }
  }
}
struct Coleccion: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "coleccion", provider: Fuente()) { e in ColeccionVista(e: e).containerBackground(LinearGradient(colors: [Color(red: 0.13, green: 0.23, blue: 0.31), noche], startPoint: .top, endPoint: .bottom), for: .widget).widgetURL(enlace("mi-coleccion")) }
      .configurationDisplayName("Tu colección").description("Lo que vale y cómo va el mes.").supportedFamilies([.systemSmall, .systemMedium, .accessoryRectangular, .accessoryInline])
  }
}
struct ProximoVista: View {
  @Environment(\.widgetFamily) var forma
  let e: Momento
  var body: some View {
    let s = e.d["set"] as? [String: Any], nombre = s?["nombre"] as? String ?? "", f = DateFormatter(); let _ = { f.dateFormat = "yyyy-MM-dd" }()
    let dias = (s?["dia"] as? String).flatMap { f.date(from: $0) }.map { max(0, Calendar.current.dateComponents([.day], from: Calendar.current.startOfDay(for: e.date), to: $0).day ?? 0) }
    switch forma {
    case .accessoryCircular: ZStack { AccessoryWidgetBackground(); VStack(spacing: -2) { Text(dias.map(String.init) ?? "—").font(.title2.bold()); Text("días").font(.system(size: 10)) } }
    case .accessoryInline: Text(dias.map { "\(nombre): \($0) días" } ?? "Sin fecha")
    default:
      VStack(alignment: .leading, spacing: 2) { HStack { Image(systemName: "calendar").foregroundStyle(ambar); Text("Próximo set").font(.caption.bold()).foregroundStyle(.white.opacity(0.7)) }; Spacer(); Text(dias.map(String.init) ?? "—").font(.system(size: 54, weight: .bold, design: .rounded)); Text(dias == 0 ? "¡Es hoy!" : dias == 1 ? "día" : "días").font(.caption.bold()).foregroundStyle(.white.opacity(0.7)); Text(nombre).font(.subheadline.bold()).lineLimit(2).minimumScaleFactor(0.7) }.foregroundStyle(.white).frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    }
  }
}
struct Proximo: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "proximo", provider: Fuente()) { e in ProximoVista(e: e).containerBackground(LinearGradient(colors: [morado, Color(red: 0.2, green: 0.13, blue: 0.42)], startPoint: .top, endPoint: .bottom), for: .widget).widgetURL(enlace("lanzamientos")) }
      .configurationDisplayName("El próximo set").description("Los días que faltan.").supportedFamilies([.systemSmall, .accessoryCircular, .accessoryInline])
  }
}
struct RetosVista: View {
  @Environment(\.widgetFamily) var forma
  let e: Momento
  var body: some View {
    let f = DateFormatter(); let _ = { f.dateFormat = "yyyy-MM-dd"; f.timeZone = TimeZone(identifier: "UTC") }() // el reto cambia a las 00:00 UTC (1692)
    let mismo = f.string(from: e.date) == e.d["retosDia"] as? String, de = max(1, e.d["retosDe"] as? Int ?? 8), n = mismo ? e.d["retos"] as? Int ?? 0 : 0, racha = e.d["racha"] as? Int ?? 0
    if forma == .accessoryCircular { Gauge(value: Double(n), in: 0...Double(de)) { Image(systemName: "target") } currentValueLabel: { Text("\(n)") }.gaugeStyle(.accessoryCircularCapacity) }
    else { VStack(spacing: 8) { ZStack { Circle().stroke(.white.opacity(0.2), lineWidth: 10); Circle().trim(from: 0, to: CGFloat(n) / CGFloat(de)).stroke(.white, style: StrokeStyle(lineWidth: 10, lineCap: .round)).rotationEffect(.degrees(-90)); VStack(spacing: -2) { Text("\(n)").font(.system(size: 32, weight: .bold, design: .rounded)); Text("de \(de)").font(.caption2) } }.padding(4); HStack(spacing: 4) { Image(systemName: "flame.fill").foregroundStyle(ambar); Text("\(racha) \(racha == 1 ? "día" : "días")").font(.caption.bold()) } }.foregroundStyle(.white) }
  }
}
struct Retos: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "retos", provider: Fuente()) { e in RetosVista(e: e).containerBackground(LinearGradient(colors: [Color(red: 0.12, green: 0.56, blue: 0.38), Color(red: 0.06, green: 0.29, blue: 0.21)], startPoint: .top, endPoint: .bottom), for: .widget).widgetURL(enlace("retos")) }
      .configurationDisplayName("Los retos de hoy").description("Los que llevas y tu racha.").supportedFamilies([.systemSmall, .accessoryCircular])
  }
}
// «Escanear» en el centro de control y en la pantalla de bloqueo: el botón de los ajustes rápidos de Android. Desde iOS 18.
@available(iOS 18.0, *)
struct BotonDeEscanear: ControlWidget {
  var body: some ControlWidgetConfiguration { StaticControlConfiguration(kind: "es.pokedoc.app.escanear") { ControlWidgetButton(action: Escanear()) { Label("Escanear", systemImage: "camera.viewfinder") } }.displayName("Escanear una carta") }
}

@main
struct PokeDocWidgets: WidgetBundle {
  var body: some Widget {
    Coleccion(); Proximo(); Retos(); RondaViva()
    if #available(iOS 18.0, *) { BotonDeEscanear() }
  }
}
