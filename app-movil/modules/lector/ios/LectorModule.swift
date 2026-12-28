import AVFoundation
import ExpoModulesCore
import UIKit
import Vision

// EL LECTOR DE CARTAS en el iPhone: lo mismo que LectorView.kt, con la cámara y el lector de texto
// de Apple. Qué carta es lo dice Huellas.swift.
public class LectorModule: Module {
  public func definition() -> ModuleDefinition {
    Name("PokeDocLector")

    // Una foto ya hecha: qué carta parece y lo que pone.
    AsyncFunction("leerFoto") { (uri: String, idioma: String, promesa: Promise) in
      DispatchQueue.global(qos: .userInitiated).async {
        // Con su orientación puesta: las del móvil van tumbadas.
        guard let u = URL(string: uri), let foto = CIImage(contentsOf: u, options: [.applyOrientationProperty: true]), !foto.extent.isEmpty else {
          promesa.reject("ERR_FOTO", "No se ha podido abrir la foto")
          return
        }
        do { try Huellas.una.abrir() } catch { promesa.reject("ERR_HUELLAS", "No se han podido abrir las huellas"); return }
        let f = foto.transformed(by: CGAffineTransform(translationX: -foto.extent.minX, y: -foto.extent.minY))
        promesa.resolve(Lector.contar(f, Huellas.una.mirarFoto(f), idioma: idioma))
      }
    }

    // Una hoja de álbum, hueco a hueco, como en Android.
    AsyncFunction("leerHueco") { (uri: String, caja: [Double], idioma: String, promesa: Promise) in
      Hoja.hilo.async {
        if Hoja.uri != uri {
          Hoja.foto = nil; Hoja.uri = uri
          if let u = URL(string: uri), let f = CIImage(contentsOf: u, options: [.applyOrientationProperty: true]), !f.extent.isEmpty,
             // Ya abierta en memoria: si no, se descomprimiría entera en cada hueco.
             let g = Huellas.una.dibujo.createCGImage(f, from: f.extent, format: .RGBA8, colorSpace: f.colorSpace ?? CGColorSpaceCreateDeviceRGB()) { Hoja.foto = CIImage(cgImage: g) }
        }
        guard let f = Hoja.foto else { promesa.reject("ERR_FOTO", "No se ha podido abrir la foto"); return }
        do { try Huellas.una.abrir() } catch { promesa.reject("ERR_HUELLAS", "No se han podido abrir las huellas"); return }
        guard let v = Huellas.una.mirarHueco(f, caja) else { promesa.resolve(["hay": false, "parecidas": [[String: Any]](), "lineas": [[String: Any]]()]); return }
        promesa.resolve(Lector.contar(f, v, idioma: idioma))
      }
    }
    Function("soltarFoto") { () -> Void in Hoja.hilo.async { Hoja.foto = nil; Hoja.uri = "" } }

    AsyncFunction("conNumero") { (numeros: [String], total: Int) -> [[String: Any]] in Huellas.una.conNumero(numeros, total).map { ["fila": $0.fila, "parecido": $0.parecido] } }
    Function("versionDeHuellas") { () -> String in try? Huellas.una.abrir(); return Huellas.una.version }
    AsyncFunction("ponerHuellas") { (indice: String, cartas: String) -> String in
      let m = FileManager.default, c = Huellas.carpeta
      try m.createDirectory(at: c, withIntermediateDirectories: true)
      for (de, a) in [(cartas, "cartas.tsv"), (indice, "indice.bin")] {
        guard let u = URL(string: de) else { continue }
        let d = c.appendingPathComponent(a); try? m.removeItem(at: d); try m.copyItem(at: u, to: d)
      }
      Huellas.una.olvidar(); try Huellas.una.abrir(); return Huellas.una.version
    }

    View(LectorView.self) {
      Events("onVisto", "onLeido", "onEstado")
      Prop("marco") { (v: LectorView, m: [Double]) in v.marco = m }
      Prop("idioma") { (v: LectorView, i: String) in v.idioma = i }
      Prop("leyendo") { (v: LectorView, s: Bool) in v.leyendo = s }
      Prop("luz") { (v: LectorView, s: Bool) in v.ponerLuz(s) }
    }
  }
}

// La foto de la hoja de álbum que se está leyendo.
enum Hoja { static let hilo = DispatchQueue(label: "es.pokedoc.lector.hoja"); static var foto: CIImage?; static var uri = "" }

enum Lector {
  static func contar(_ f: CIImage, _ v: Huellas.Vista, idioma: String) -> [String: Any] {
    // Entera, con los dos lectores si el dibujo no decide entre la occidental y su gemela japonesa; la franja, con el suyo.
    let suya = !idioma.isEmpty ? idioma : lenguaDe(v.parecidas), primera = !idioma.isEmpty ? idioma : lenguaDe(v.parecidas, tambienAsiatico: true)
    let vueltas: [(Bool, String)] = [(true, primera)] + (primera == suya ? [] : [(true, suya)]) + [(false, suya)]
    var lineas: [[String: Any]] = [], retrato = ""
    for (toda, lengua) in vueltas { if let h = hoja(f, v.esquinas, toda: toda, girada: v.girada) { if toda, retrato.isEmpty { retrato = guardar(h, "foto-\(Int(Date().timeIntervalSince1970 * 1000))") }; lineas += leer(h, idioma: lengua) { toda ? $0 : alturaEnLaCarta($0) } } }
    return ["lineas": lineas, "parecidas": lista(v.parecidas), "hay": v.hay, "foto": retrato, "esquinas": v.esquinas.flatMap { [Double($0.x / f.extent.width), Double($0.y / f.extent.height)] }]
  }
  static let idiomas: [String: [String]] = [
    "es": ["es-ES", "en-US"], "en": ["en-US"], "fr": ["fr-FR", "en-US"], "de": ["de-DE", "en-US"],
    "it": ["it-IT", "en-US"], "pt": ["pt-BR", "en-US"], "ja": ["ja-JP", "en-US"], "zh": ["zh-Hant", "zh-Hans", "en-US"], "ko": ["ko-KR", "en-US"],
    "": ["en-US", "es-ES", "fr-FR", "de-DE", "it-IT", "pt-BR"]
  ]
  static func esJaponesa(_ p: Huellas.Parecida) -> Bool { p.fila.split(separator: "\t", omittingEmptySubsequences: false).dropFirst().first == "JP" }
  // Si es occidental pero su gemela japonesa se le parece casi igual, el dibujo no decide: hay que leer con los dos lectores,
  // porque una carta china leída solo con el latino no dice nada y salía la occidental con toda seguridad (1729).
  static func lenguaDe(_ p: [Huellas.Parecida], tambienAsiatico: Bool = false) -> String {
    guard let a = p.first else { return "" }
    if esJaponesa(a) { return "ja" }
    return tambienAsiatico && p.contains { esJaponesa($0) && a.parecido - $0.parecido < 0.12 } ? "ja" : ""
  }
  static func lista(_ p: [Huellas.Parecida]) -> [[String: Any]] { p.map { ["fila": $0.fila, "parecido": Double($0.parecido)] } }

  // Lo que se lee, ya enderezado: entera, o la franja del nombre y la del número ampliadas (Lectores.kt).
  static let franjas: [(Double, Double)] = [(0, 0.15), (0.84, 1)]
  static func hoja(_ foto: CIImage, _ q: [CGPoint], toda: Bool, girada: Bool) -> CGImage? {
    let c = Huellas.una.enderezar(foto, q, giro: girada)
    guard !c.extent.isInfinite, c.extent.width > 40, c.extent.height > 40 else { return nil }
    let w = toda ? 1080.0 : 1500.0, h = w / Double(Huellas.proporcion)
    let e = c.applyingFilter("CILanczosScaleTransform", parameters: ["inputScale": h / Double(c.extent.height), "inputAspectRatio": (w / Double(c.extent.width)) / (h / Double(c.extent.height))])
    let d = Huellas.una.dibujo
    if toda { return d.createCGImage(e, from: CGRect(x: 0, y: 0, width: w, height: h)) }
    let formato = UIGraphicsImageRendererFormat(); formato.scale = 1
    let alto = franjas.reduce(0) { $0 + $1.1 - $1.0 } * h
    return UIGraphicsImageRenderer(size: CGSize(width: w, height: alto), format: formato).image { _ in
      var y = 0.0
      for (a, b) in franjas {
        let fh = (b - a) * h
        if let t = d.createCGImage(e, from: CGRect(x: 0, y: h - b * h, width: w, height: fh)) { UIImage(cgImage: t).draw(in: CGRect(x: 0, y: y, width: w, height: fh)) }
        y += fh
      }
    }.cgImage
  }
  // La carta enderezada, pequeña, en lo que el móvil puede tirar cuando quiera. Quedan las últimas.
  static func guardar(_ h: CGImage, _ nombre: String) -> String {
    let m = FileManager.default, c = m.urls(for: .cachesDirectory, in: .userDomainMask)[0].appendingPathComponent("escaner")
    try? m.createDirectory(at: c, withIntermediateDirectories: true)
    let L = ((try? m.contentsOfDirectory(at: c, includingPropertiesForKeys: nil)) ?? []).sorted { $0.lastPathComponent > $1.lastPathComponent }
    for v in L.dropFirst(30) { try? m.removeItem(at: v) }
    let f = UIGraphicsImageRendererFormat(); f.scale = 1
    let b = UIGraphicsImageRenderer(size: CGSize(width: 600, height: 600 * h.height / h.width), format: f).jpegData(withCompressionQuality: 0.82) { x in UIImage(cgImage: h).draw(in: x.format.bounds) }
    let u = c.appendingPathComponent(nombre + ".jpg")
    return (try? b.write(to: u)) == nil ? "" : u.absoluteString
  }
  static func alturaEnLaCarta(_ y: Double) -> Double {
    var queda = y * franjas.reduce(0) { $0 + $1.1 - $1.0 }
    for (a, b) in franjas {
      if queda <= b - a { return a + queda }
      queda -= b - a
    }
    return franjas.last!.1
  }
  static func leer(_ imagen: CGImage, idioma: String, altura: (Double) -> Double) -> [[String: Any]] {
    let p = VNRecognizeTextRequest()
    p.recognitionLevel = .accurate
    // Sin «corregir»: convertía los nombres de Pokémon en palabras del diccionario.
    p.usesLanguageCorrection = false
    let puede = (try? p.supportedRecognitionLanguages()) ?? ["en-US"]
    let quiere = (idiomas[idioma] ?? ["en-US"]).filter { puede.contains($0) }
    if !quiere.isEmpty { p.recognitionLanguages = quiere }
    try? VNImageRequestHandler(cgImage: imagen, options: [:]).perform([p])
    return (p.results ?? []).compactMap { o in
      guard let c = o.topCandidates(1).first else { return nil }
      let r = o.boundingBox
      return ["texto": c.string, "x": Double(r.minX), "y": altura(Double(1 - r.maxY)), "w": Double(r.width), "h": Double(r.height)]
    }
  }
}

class LectorView: ExpoView, AVCaptureVideoDataOutputSampleBufferDelegate {
  let onVisto = EventDispatcher()
  let onLeido = EventDispatcher()
  let onEstado = EventDispatcher()
  var marco: [Double] = [0.12, 0.15, 0.76, 0.6]
  var idioma = ""
  var leyendo = true

  private let sesion = AVCaptureSession()
  private let ventana = AVCaptureVideoPreviewLayer()
  private let hilo = DispatchQueue(label: "es.pokedoc.lector")
  private var camara: AVCaptureDevice?
  private var medida = CGSize.zero
  private var luz = false
  private var montada = false

  // La carta que está en el marco: su dibujo, sumado de varios fotogramas (LectorView.kt).
  private let letras = DispatchQueue(label: "es.pokedoc.lector.letras")
  private var leyendoLetras = false
  private var media: [Float]?
  private var cuantas = 0, sinCarta = 0, distintas = 0, serie = 0, lecturas = 0
  private var ultima = Date.distantPast
  private var retratada = -1, retrato = ""
  private let sesionId = Int(Date().timeIntervalSince1970)

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    clipsToBounds = true
    ventana.session = sesion
    ventana.videoGravity = .resizeAspectFill
    layer.addSublayer(ventana)
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    ventana.frame = bounds
    medida = bounds.size
  }

  override func didMoveToWindow() {
    super.didMoveToWindow()
    if window != nil { encender() } else { hilo.async { self.sesion.stopRunning() } }
  }

  private func encender() {
    hilo.async {
      if !self.montada {
        guard let c = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: .back),
              let entrada = try? AVCaptureDeviceInput(device: c) else {
          self.onEstado(["lista": false])
          return
        }
        self.sesion.beginConfiguration()
        self.sesion.sessionPreset = self.sesion.canSetSessionPreset(.hd4K3840x2160) ? .hd4K3840x2160 : .hd1920x1080
        if self.sesion.canAddInput(entrada) { self.sesion.addInput(entrada) }
        let salida = AVCaptureVideoDataOutput()
        salida.alwaysDiscardsLateVideoFrames = true
        salida.setSampleBufferDelegate(self, queue: self.hilo)
        if self.sesion.canAddOutput(salida) { self.sesion.addOutput(salida) }
        // Vertical, como la app: 90 grados.
        if #available(iOS 17.0, *) { salida.connection(with: .video)?.videoRotationAngle = 90 } else { salida.connection(with: .video)?.videoOrientation = .portrait }
        self.sesion.commitConfiguration()
        self.camara = c
        self.montada = true
      }
      self.sesion.startRunning()
      if self.luz { self.ponerLuz(true) }
      self.onEstado(["lista": true, "luz": self.camara?.hasTorch ?? false])
    }
  }

  func ponerLuz(_ s: Bool) {
    luz = s
    hilo.async {
      guard let c = self.camara, c.hasTorch, (try? c.lockForConfiguration()) != nil else { return }
      c.torchMode = s ? .on : .off
      c.unlockForConfiguration()
    }
  }

  func captureOutput(_ output: AVCaptureOutput, didOutput buffer: CMSampleBuffer, from connection: AVCaptureConnection) {
    guard leyendo, medida.width > 0, Date().timeIntervalSince(ultima) > 0.09, let px = CMSampleBufferGetImageBuffer(buffer) else { return }
    ultima = Date()
    do { try Huellas.una.abrir() } catch { onEstado(["lista": true, "fallo": error.localizedDescription]); return }
    mirar(CIImage(cvPixelBuffer: px))
  }

  private func mirar(_ foto: CIImage) {
    let H = Huellas.una, desde = Date(), ms = { Int(Date().timeIntervalSince(desde) * 1000) }
    let iw = foto.extent.width, ih = foto.extent.height
    let e = max(medida.width / iw, medida.height / ih)
    let dx = (iw * e - medida.width) / 2, dy = (ih * e - medida.height) / 2
    let cx = ((marco[0] + marco[2] / 2) * medida.width + dx) / e, cy = ((marco[1] + marco[3] / 2) * medida.height + dy) / e
    let w = marco[2] * medida.width / e * Huellas.alrededor
    let m = H.buscarCarta(foto, CGRect(x: cx - w / 2, y: cy - w * 2 / 3, width: w, height: w * 4 / 3))
    if m.hay < 0 {
      sinCarta += 1
      if sinCarta == 3 { media = nil; cuantas = 0; lecturas = 0; serie += 1 }
      onVisto(["hay": false, "serie": serie, "ms": ms()])
      return
    }
    sinCarta = 0
    var h = H.huellaDe(foto, m.esquinas); if h.isEmpty { return }
    var girada = false
    if media == nil, (H.parecidas(h, 1).first?.parecido ?? 0) < 0.5 {
      let g = H.huellaDe(foto, m.esquinas, giro: true)
      if (H.parecidas(g, 1).first?.parecido ?? 0) > 0.5 { h = g; girada = true }
    }
    if let a = media, zip(a, h).reduce(0, { $0 + $1.0 * $1.1 }) < 0.55 {
      distintas += 1
      if distintas < 2 { return }
      media = nil; cuantas = 0; lecturas = 0; serie += 1
    }
    distintas = 0
    let k = Float(min(cuantas, 6))
    media = media.map { a in Huellas.normal(zip(a, h).map { $0 * k + $1 }) } ?? h
    cuantas += 1
    let v = H.parecidas(media!)
    let esq = m.esquinas.flatMap { [Double(($0.x * e - dx) / medida.width), Double(($0.y * e - dy) / medida.height)] }
    onVisto(["hay": true, "serie": serie, "vistas": cuantas, "esquinas": esq, "parecidas": Lector.lista(v), "ms": ms()])
    if leyendoLetras { return }
    leyendoLetras = true
    // Las lecturas de esta carta: empieza por la carta entera, que es la que dice el idioma.
    let toda = lecturas % 2 == 0, s = serie, lengua = idioma.isEmpty ? Lector.lenguaDe(v, tambienAsiatico: lecturas % 4 < 2) : idioma; lecturas += 1
    // La hoja se saca aquí, con la foto aún viva; leerla va aparte y no para la cámara.
    let hoja = Lector.hoja(foto, m.esquinas, toda: toda, girada: girada)
    letras.async {
      if let hoja {
        // Una foto de cada carta, solo en el móvil: por si quien escanea dice que no era esa.
        if toda, self.retratada != s { self.retratada = s; self.retrato = Lector.guardar(hoja, "\(self.sesionId)-\(s)") }
        let t = Date(), lineas = Lector.leer(hoja, idioma: lengua) { toda ? $0 : Lector.alturaEnLaCarta($0) }
        self.onLeido(["serie": s, "toda": toda, "foto": toda ? self.retrato : "", "lineas": lineas, "ms": Int(Date().timeIntervalSince(t) * 1000)])
      }
      self.hilo.async { self.leyendoLetras = false }
    }
  }
}
