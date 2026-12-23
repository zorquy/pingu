import AVFoundation
import ExpoModulesCore
import UIKit
import Vision

// EL LECTOR DE CARTAS en el iPhone: lo mismo que LectorView.kt, con la cámara y el lector de
// texto de Apple. SIN COMPILAR TODAVÍA (hace falta un Mac): mirarlo entero la primera vez.
public class LectorModule: Module {
  public func definition() -> ModuleDefinition {
    Name("PokeDocLector")

    AsyncFunction("leerFoto") { (uri: String, idioma: String, promesa: Promise) in
      DispatchQueue.global(qos: .userInitiated).async {
        guard let u = URL(string: uri), let d = try? Data(contentsOf: u), let foto = UIImage(data: d)?.cgImage else {
          promesa.reject("ERR_FOTO", "No se ha podido abrir la foto")
          return
        }
        promesa.resolve(Lector.leer(foto, idioma: idioma) { $0 })
      }
    }

    View(LectorView.self) {
      Events("onLeido", "onEstado")
      Prop("marco") { (v: LectorView, m: [Double]) in v.marco = m }
      Prop("idioma") { (v: LectorView, i: String) in v.idioma = i }
      Prop("leyendo") { (v: LectorView, s: Bool) in v.leyendo = s }
      Prop("luz") { (v: LectorView, s: Bool) in v.ponerLuz(s) }
    }
  }
}

enum Lector {
  static let idiomas: [String: [String]] = [
    "es": ["es-ES", "en-US"], "en": ["en-US"], "fr": ["fr-FR", "en-US"], "de": ["de-DE", "en-US"],
    "it": ["it-IT", "en-US"], "pt": ["pt-BR", "en-US"], "ja": ["ja-JP", "en-US"]
  ]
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
  let onLeido = EventDispatcher()
  let onEstado = EventDispatcher()
  var marco: [Double] = [0.12, 0.15, 0.76, 0.6]
  var idioma = "es"
  var leyendo = true

  private let sesion = AVCaptureSession()
  private let ventana = AVCaptureVideoPreviewLayer()
  private let hilo = DispatchQueue(label: "es.pokedoc.lector")
  private let dibujo = CIContext()
  private var camara: AVCaptureDevice?
  private var medida = CGSize.zero
  private var luz = false
  private var montada = false

  private static let franjas: [(Double, Double)] = [(-0.04, 0.15), (0.83, 1.03)]
  private static let aire = 0.05
  private static let ancho = 1600.0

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
    guard leyendo, medida.width > 0, let px = CMSampleBufferGetImageBuffer(buffer), let tira = tiraDeLaCarta(CIImage(cvPixelBuffer: px)) else { return }
    let desde = Date()
    let lineas = Lector.leer(tira, idioma: idioma, altura: Self.alturaEnLaCarta)
    onLeido(["lineas": lineas, "ms": Int(Date().timeIntervalSince(desde) * 1000)])
  }

  // Solo la franja del nombre y la del número, una sobre otra y ampliadas (ver LectorView.kt).
  private func tiraDeLaCarta(_ foto: CIImage) -> CGImage? {
    let iw = foto.extent.width, ih = foto.extent.height
    let e = max(medida.width / iw, medida.height / ih)
    let dx = (iw * e - medida.width) / 2, dy = (ih * e - medida.height) / 2
    let x = (marco[0] * medida.width + dx) / e, y = (marco[1] * medida.height + dy) / e
    let w = marco[2] * medida.width / e, h = marco[3] * medida.height / e
    guard w > 40, h > 40 else { return nil }
    let ancho = w * (1 + 2 * Self.aire), k = Self.ancho / ancho
    let alto = Self.franjas.reduce(0) { $0 + $1.1 - $1.0 } * h * k
    let formato = UIGraphicsImageRendererFormat()
    formato.scale = 1
    var trozos: [(CGImage, CGRect)] = []
    var ty = 0.0
    for (a, b) in Self.franjas {
      let fh = (b - a) * h
      // En CIImage la altura va de abajo arriba.
      let caja = CGRect(x: x - w * Self.aire, y: ih - (y + a * h) - fh, width: ancho, height: fh)
      if let t = dibujo.createCGImage(foto, from: caja) { trozos.append((t, CGRect(x: 0, y: ty, width: Self.ancho, height: fh * k))) }
      ty += fh * k
    }
    return UIGraphicsImageRenderer(size: CGSize(width: Self.ancho, height: alto), format: formato).image { _ in
      for (t, r) in trozos { UIImage(cgImage: t).draw(in: r) }
    }.cgImage
  }

  static func alturaEnLaCarta(_ y: Double) -> Double {
    var queda = y * franjas.reduce(0) { $0 + $1.1 - $1.0 }
    for (a, b) in franjas {
      if queda <= b - a { return a + queda }
      queda -= b - a
    }
    return franjas.last!.1
  }
}
