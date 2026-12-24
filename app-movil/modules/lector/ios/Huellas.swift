import CoreGraphics
import CoreImage
import Foundation
import TensorFlowLite

// QUÉ CARTA ES, POR SU DIBUJO: lo mismo que Huellas.kt, con los mismos modelos y la misma lista.
final class Huellas {
  struct Parecida { let fila: String; let parecido: Float }
  struct Mirada { let esquinas: [CGPoint]; let hay: Float }
  static let proporcion: CGFloat = 0.716
  static let alrededor: CGFloat = 1.3
  static let una = Huellas()

  private static let ew = 144, eh = 192, hw = 128, hh = 176
  private static let escala: Float = 300
  private var esquinas: Interpreter?
  private var huella: Interpreter?
  private var indice = Data()
  private var filas = Data()
  private var saltos: [Int] = []
  private var n = 0
  private(set) var dim = 0
  private(set) var version = ""
  // Los números de la foto, tal cual: sin esto se los cambia el perfil de color de la pantalla.
  let dibujo = CIContext(options: [.workingColorSpace: NSNull(), .outputColorSpace: NSNull()])
  private let turno = NSRecursiveLock()

  static var carpeta: URL { FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("huellas") }

  func abrir() throws {
    turno.lock(); defer { turno.unlock() }
    if huella != nil { return }
    guard let b = Bundle(for: Huellas.self).url(forResource: "Huellas", withExtension: "bundle").flatMap(Bundle.init(url:)) ?? Bundle.main.url(forResource: "Huellas", withExtension: "bundle").flatMap(Bundle.init(url:)),
          let pe = b.path(forResource: "esquinas", ofType: "tflite"), let ph = b.path(forResource: "huella", ofType: "tflite"),
          let pi = b.url(forResource: "indice", withExtension: "bin"), let pc = b.url(forResource: "cartas", withExtension: "tsv") else { throw NSError(domain: "Huellas", code: 1) }
    var o = Interpreter.Options(); o.threadCount = 2
    let e = try Interpreter(modelPath: pe, options: o); try e.allocateTensors()
    let h = try Interpreter(modelPath: ph, options: o); try h.allocateTensors()
    let c = Self.carpeta
    let bajadas = (try? Data(contentsOf: c.appendingPathComponent("indice.bin"))).flatMap { i in (try? Data(contentsOf: c.appendingPathComponent("cartas.tsv"))).map { (i, $0) } }
    if !(bajadas.map { poner($0.0, $0.1) } ?? false) { _ = poner(try Data(contentsOf: pi), try Data(contentsOf: pc)) }
    esquinas = e; huella = h
  }

  func olvidar() { turno.lock(); esquinas = nil; huella = nil; turno.unlock() }

  private func poner(_ i: Data, _ t: Data) -> Bool {
    guard i.count >= 32, String(data: i.prefix(4), encoding: .ascii) == "PDH1" else { return false }
    let num = { (p: Int) in Int(i[p]) | Int(i[p + 1]) << 8 | Int(i[p + 2]) << 16 | Int(i[p + 3]) << 24 }
    let c = num(4), d = num(8)
    guard i.count == 32 + c * d else { return false }
    var s = [0]; s.reserveCapacity(c + 1)
    t.withUnsafeBytes { (b: UnsafeRawBufferPointer) in for p in 0..<b.count where b[p] == 10 { s.append(p + 1) } }
    guard s.count == c + 1 else { return false }
    indice = i; filas = t; saltos = s; n = c; dim = d
    version = (String(data: i.subdata(in: 12..<32), encoding: .ascii) ?? "").trimmingCharacters(in: .whitespaces)
    return true
  }

  // De una CIImage con origen abajo a la izquierda, al tamaño del modelo. El reductor de Core Image
  // hace la media, que es lo que conoce la huella.
  private func entrada(_ foto: CIImage, _ ancho: Int, _ alto: Int) -> Data {
    var px = [UInt8](repeating: 0, count: ancho * alto * 4)
    dibujo.render(foto, toBitmap: &px, rowBytes: ancho * 4, bounds: CGRect(x: 0, y: 0, width: ancho, height: alto), format: .RGBA8, colorSpace: nil)
    var v = [Float](repeating: 0, count: ancho * alto * 3); var j = 0
    for i in 0..<(ancho * alto) { v[j] = Float(px[i * 4]); v[j + 1] = Float(px[i * 4 + 1]); v[j + 2] = Float(px[i * 4 + 2]); j += 3 }
    return v.withUnsafeBufferPointer { Data(buffer: $0) }
  }

  private func correr(_ m: Interpreter, _ e: Data) -> [Float] {
    guard (try? m.copy(e, toInputAt: 0)) != nil, (try? m.invoke()) != nil, let s = try? m.output(at: 0) else { return [] }
    return s.data.withUnsafeBytes { Array($0.bindMemory(to: Float.self)) }
  }

  // Lleva la caja [arriba a la izquierda, como en la pantalla] al tamaño pedido, en dos pasos: al
  // doble y a la mitad.
  private func reducir(_ f: CIImage, _ ancho: Int, _ alto: Int) -> CIImage {
    let sx = CGFloat(ancho) / f.extent.width, sy = CGFloat(alto) / f.extent.height
    let g = f.transformed(by: CGAffineTransform(translationX: -f.extent.minX, y: -f.extent.minY))
    // Lanczos tiene en cuenta los puntos de alrededor al reducir; el ancho va aparte del alto.
    return g.clampedToExtent().applyingFilter("CILanczosScaleTransform", parameters: ["inputScale": sy, "inputAspectRatio": sx / sy]).cropped(to: CGRect(x: 0, y: 0, width: ancho, height: alto))
  }

  private func unaMirada(_ foto: CIImage, _ c: CGRect) -> Mirada {
    let ih = foto.extent.height
    let caja = CGRect(x: c.minX, y: ih - c.maxY, width: c.width, height: c.height)
    // Lo que se sale de la foto, en negro.
    let t = foto.composited(over: CIImage(color: .black)).cropped(to: caja)
    let s = correr(esquinas!, entrada(reducir(t, Self.ew, Self.eh), Self.ew, Self.eh))
    guard s.count == 9 else { return Mirada(esquinas: [], hay: -1) }
    return Mirada(esquinas: (0..<4).map { CGPoint(x: c.minX + CGFloat(s[$0 * 2] + 0.5) * c.width, y: c.minY + CGFloat(s[$0 * 2 + 1] + 0.5) * c.height) }, hay: s[8])
  }

  // Las esquinas, con el origen arriba a la izquierda. Se mira dos veces, como en Android.
  func buscarCarta(_ foto: CIImage, _ caja: CGRect) -> Mirada {
    turno.lock(); defer { turno.unlock() }
    let a = unaMirada(foto, caja); if a.hay < 0 { return a }
    let q = a.esquinas, d = { (i: Int, j: Int) in hypot(q[i].x - q[j].x, q[i].y - q[j].y) }
    let cx = q.reduce(0) { $0 + $1.x } / 4, cy = q.reduce(0) { $0 + $1.y } / 4
    let w = max((d(0, 1) + d(2, 3)) / 2, (d(0, 3) + d(1, 2)) / 2 * Self.proporcion) * Self.alrededor
    if w < 24 { return a }
    let b = unaMirada(foto, CGRect(x: cx - w / 2, y: cy - w * 2 / 3, width: w, height: w * 4 / 3))
    return b.hay > 0 ? Mirada(esquinas: b.esquinas, hay: max(a.hay, b.hay)) : a
  }

  // La carta sola y recta. `giro`: del revés.
  func enderezar(_ foto: CIImage, _ q: [CGPoint], giro: Bool = false) -> CIImage {
    let h = foto.extent.height, p = giro ? [q[2], q[3], q[0], q[1]] : q
    let v = p.map { CIVector(x: $0.x, y: h - $0.y) }
    let r = foto.clampedToExtent().applyingFilter("CIPerspectiveCorrection", parameters: ["inputTopLeft": v[0], "inputTopRight": v[1], "inputBottomRight": v[2], "inputBottomLeft": v[3], "inputCrop": true])
    return r.transformed(by: CGAffineTransform(translationX: -r.extent.minX, y: -r.extent.minY))
  }

  func huellaDe(_ foto: CIImage, _ q: [CGPoint], giro: Bool = false) -> [Float] {
    turno.lock(); defer { turno.unlock() }
    let c = enderezar(foto, q, giro: giro); guard c.extent.width > 8, c.extent.height > 8, !c.extent.isInfinite else { return [] }
    return Self.normal(correr(huella!, entrada(reducir(c, Self.hw, Self.hh), Self.hw, Self.hh)))
  }

  static func normal(_ v: [Float]) -> [Float] { let k = 1 / max(v.reduce(0) { $0 + $1 * $1 }.squareRoot(), 1e-6); return v.map { $0 * k } }

  // La última que se ha mirado: con ella se puntúan las que se buscan por el número.
  private var ultima: [Float] = []

  func parecidas(_ v: [Float], _ cuantas: Int = 12) -> [Parecida] {
    turno.lock(); defer { turno.unlock() }
    guard v.count == dim, dim > 0 else { return [] }
    ultima = v
    var mejores: [(Float, Int)] = []
    indice.withUnsafeBytes { (b: UnsafeRawBufferPointer) in
      let p = b.baseAddress!.advanced(by: 32).assumingMemoryBound(to: Int8.self)
      v.withUnsafeBufferPointer { q in
        for i in 0..<n {
          var s: Float = 0; let f = p + i * dim
          for j in 0..<dim { s += q[j] * Float(f[j]) }
          if mejores.count < cuantas || s > mejores[mejores.count - 1].0 {
            let k = mejores.firstIndex { $0.0 < s } ?? mejores.count
            mejores.insert((s, i), at: k); if mejores.count > cuantas { mejores.removeLast() }
          }
        }
      }
    }
    return mejores.map { Parecida(fila: String(decoding: filas.subdata(in: saltos[$0.1]..<(saltos[$0.1 + 1] - 1)), as: UTF8.self), parecido: $0.0 / Self.escala) }
  }

  // Las que llevan ese número («102/109»), con lo que se parecen a la última: como en Android.
  func conNumero(_ numeros: [String], _ total: Int) -> [Parecida] {
    turno.lock(); defer { turno.unlock() }
    guard ultima.count == dim, dim > 0 else { return [] }
    let quiero = numeros.map { Array($0.utf8) }, t = Array(String(total).utf8); var r: [Parecida] = []
    filas.withUnsafeBytes { (f: UnsafeRawBufferPointer) in
      func igual(_ a: Int, _ b: Int, _ x: [UInt8]) -> Bool { b - a == x.count && (0..<x.count).allSatisfy { f[a + $0] == x[$0] } }
      for i in 0..<n {
        let fin = saltos[i + 1] - 1; var c = 0, a = saltos[i], p = saltos[i]
        while p <= fin {
          if p == fin || f[p] == 9 {
            if c == 3 && !quiero.contains(where: { igual(a, p, $0) }) { break }
            if c == 7 { if igual(a, p, t) { r.append(Parecida(fila: String(decoding: f[saltos[i]..<fin], as: UTF8.self), parecido: punto(i) / Self.escala)) }; break }
            c += 1; a = p + 1
          }
          p += 1
        }
      }
    }
    return Array(r.sorted { $0.parecido > $1.parecido }.prefix(12))
  }
  private func punto(_ i: Int) -> Float { indice.withUnsafeBytes { (b: UnsafeRawBufferPointer) in let p = b.baseAddress!.advanced(by: 32 + i * dim).assumingMemoryBound(to: Int8.self); var s: Float = 0; for j in 0..<dim { s += ultima[j] * Float(p[j]) }; return s } }

  // Una foto suelta: la carta puede estar en cualquier sitio y de cualquier tamaño.
  struct Vista { let esquinas: [CGPoint]; let girada: Bool; let parecidas: [Parecida]; let hay: Bool }
  // La carta de un hueco [x, y, ancho, alto] de 0 a 1. Si lo que encuentra está centrado en otro sitio, es la vecina.
  func mirarHueco(_ foto: CIImage, _ c: [Double]) -> Vista? {
    let iw = foto.extent.width, ih = foto.extent.height, gw = c[2] * iw, gh = c[3] * ih, cx = (c[0] + c[2] / 2) * iw, cy = (c[1] + c[3] / 2) * ih
    let w = gw * Self.alrededor, m = buscarCarta(foto, CGRect(x: cx - w / 2, y: cy - w * 2 / 3, width: w, height: w * 4 / 3)), q = m.esquinas
    guard m.hay > 0, q.count == 4, abs(q.reduce(0) { $0 + $1.x } / 4 - cx) < gw * 0.45, abs(q.reduce(0) { $0 + $1.y } / 4 - cy) < gh * 0.45 else { return nil }
    let r = huellaDe(foto, q), g = huellaDe(foto, q, giro: true), pg = parecidas(g), pr = parecidas(r)
    if (pg.first?.parecido ?? 0) > (pr.first?.parecido ?? 0) { _ = parecidas(g, 1); return Vista(esquinas: q, girada: true, parecidas: pg, hay: true) }
    return Vista(esquinas: q, girada: false, parecidas: pr, hay: true)
  }
  func mirarFoto(_ foto: CIImage) -> Vista {
    let iw = foto.extent.width, ih = foto.extent.height
    var mejor: Vista?
    func probar(_ q: [CGPoint], _ hay: Bool) {
      for g in [false, true] {
        let p = parecidas(huellaDe(foto, q, giro: g))
        if (mejor?.parecidas.first?.parecido ?? -1) < (p.first?.parecido ?? 0) { mejor = Vista(esquinas: q, girada: g, parecidas: p, hay: hay) }
      }
    }
    if abs(iw / ih - Self.proporcion) < 0.06 { probar([CGPoint(x: 0, y: 0), CGPoint(x: iw, y: 0), CGPoint(x: iw, y: ih), CGPoint(x: 0, y: ih)], true) }
    let llena = max(iw, ih * 3 / 4)
    for k in [1.12, 0.85, 0.6] where (mejor?.parecidas.first?.parecido ?? 0) <= 0.8 {
      let w = llena * k, m = buscarCarta(foto, CGRect(x: iw / 2 - w / 2, y: ih / 2 - w * 2 / 3, width: w, height: w * 4 / 3))
      if m.hay > 0 { probar(m.esquinas, true) }
    }
    if let m = mejor { return m }
    let w = min(iw, ih * Self.proporcion) * 0.9, h = w / Self.proporcion, x = (iw - w) / 2, y = (ih - h) / 2
    let q = [CGPoint(x: x, y: y), CGPoint(x: x + w, y: y), CGPoint(x: x + w, y: y + h), CGPoint(x: x, y: y + h)]
    return Vista(esquinas: q, girada: false, parecidas: parecidas(huellaDe(foto, q)), hay: false)
  }
}
