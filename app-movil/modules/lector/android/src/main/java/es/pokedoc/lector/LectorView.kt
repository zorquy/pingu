package es.pokedoc.lector

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Rect
import android.graphics.RectF
import android.util.Size
import android.view.ViewGroup
import androidx.camera.core.AspectRatio
import androidx.camera.core.Camera
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.ImageProxy
import androidx.camera.core.Preview
import androidx.camera.core.resolutionselector.AspectRatioStrategy
import androidx.camera.core.resolutionselector.ResolutionSelector
import androidx.camera.core.resolutionselector.ResolutionStrategy
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.core.content.ContextCompat
import androidx.lifecycle.LifecycleOwner
import com.google.mlkit.vision.common.InputImage
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.math.max

@SuppressLint("ViewConstructor")
class LectorView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  val onLeido by EventDispatcher()
  val onEstado by EventDispatcher()

  // Los usa el hilo que lee, no el de la pantalla.
  @Volatile var marco: List<Double> = listOf(0.12, 0.15, 0.76, 0.6)
  @Volatile var idioma: String = "es"
  @Volatile var leyendo: Boolean = true
  @Volatile private var cerrada = false

  private var luz = false
  private var camara: Camera? = null
  private var proveedor: ProcessCameraProvider? = null
  private var vista: Preview? = null
  private var analisis: ImageAnalysis? = null
  private var ultima = 0L
  // Una lectura cada vez: en un móvil lento, si no, los fotogramas hacían cola y se leía el pasado.
  private val ocupado = AtomicBoolean(false)

  // TextureView y no SurfaceView: el marco y la bandeja van encima y se animan.
  private val ventana = PreviewView(context).apply {
    implementationMode = PreviewView.ImplementationMode.COMPATIBLE
    scaleType = PreviewView.ScaleType.FILL_CENTER
    layoutParams = LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
  }

  // Lo que hay dentro lo coloca Android, no React Native: PreviewView crea sus vistas al abrir.
  override val shouldUseAndroidLayout = true

  init { addView(ventana) }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    encender()
  }

  private fun encender() {
    if (cerrada || proveedor != null) return
    val dueno = appContext.currentActivity as? LifecycleOwner ?: return
    val espera = ProcessCameraProvider.getInstance(context)
    espera.addListener({
      if (cerrada) return@addListener
      try {
        val p = espera.get()
        // Las dos con la misma proporción: si no, lo que se lee no es lo que se ve en el marco.
        val v = Preview.Builder().setResolutionSelector(resolucion(Size(1920, 1080))).build()
        v.surfaceProvider = ventana.surfaceProvider
        val a = ImageAnalysis.Builder()
          .setResolutionSelector(resolucion(Size(2560, 1440)))
          .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
          .setOutputImageFormat(ImageAnalysis.OUTPUT_IMAGE_FORMAT_RGBA_8888)
          .setOutputImageRotationEnabled(true)
          .build()
        a.setAnalyzer(Lectores.camara) { mirar(it) }
        val c = p.bindToLifecycle(dueno, CameraSelector.DEFAULT_BACK_CAMERA, v, a)
        proveedor = p; vista = v; analisis = a; camara = c
        if (luz) c.cameraControl.enableTorch(true)
        onEstado(mapOf("lista" to true, "luz" to c.cameraInfo.hasFlashUnit()))
      } catch (e: Exception) {
        onEstado(mapOf("lista" to false, "error" to (e.message ?: "")))
      }
    }, ContextCompat.getMainExecutor(context))
  }

  private fun resolucion(t: Size) = ResolutionSelector.Builder()
    .setAspectRatioStrategy(AspectRatioStrategy(AspectRatio.RATIO_16_9, AspectRatioStrategy.FALLBACK_RULE_AUTO))
    .setResolutionStrategy(ResolutionStrategy(t, ResolutionStrategy.FALLBACK_RULE_CLOSEST_LOWER_THEN_HIGHER))
    .build()

  fun ponerLuz(s: Boolean) { luz = s; camara?.cameraControl?.enableTorch(s) }

  private fun mirar(img: ImageProxy) {
    val ahora = System.currentTimeMillis()
    if (cerrada || !leyendo || width == 0 || ocupado.get() || ahora - ultima < ENTRE_LECTURAS) { img.close(); return }
    ultima = ahora
    val tira = try { tiraDeLaCarta(img) } catch (e: Exception) { null } finally { img.close() }
    if (tira == null) return
    ocupado.set(true)
    try {
      Lectores.para(idioma).process(InputImage.fromBitmap(tira, 0))
        .addOnSuccessListener(Lectores.resultados) { t ->
          if (!cerrada) onLeido(mapOf("lineas" to Lectores.lineas(t, tira.width, tira.height, ::alturaEnLaCarta), "ms" to (System.currentTimeMillis() - ahora).toInt()))
        }
        .addOnCompleteListener(Lectores.resultados) { tira.recycle(); ocupado.set(false) }
    } catch (e: Exception) { ocupado.set(false) }
  }

  // LO QUE SE LEE (como en la web, escaner-vivo.js): solo la franja del nombre y la del número,
  // una sobre otra y ampliadas. Con la carta entera, el «199/165» eran ocho píxeles sobre un
  // dibujo y no salía; y leer el dibujo, además, tarda.
  private fun tiraDeLaCarta(img: ImageProxy): Bitmap? {
    val foto = img.toBitmap()
    val iw = foto.width.toFloat(); val ih = foto.height.toFloat()
    // La ventana recorta la imagen por el centro hasta llenarse.
    val e = max(width / iw, height / ih)
    val dx = (iw * e - width) / 2; val dy = (ih * e - height) / 2
    val (mx, my, mw, mh) = marco.map { it.toFloat() }
    val x = (mx * width + dx) / e; val y = (my * height + dy) / e
    val w = mw * width / e; val h = mh * height / e
    if (w < 40 || h < 40) { foto.recycle(); return null }
    val ancho = w * (1 + 2 * AIRE); val k = ANCHO / ancho
    val alto = FRANJAS.sumOf { (a, b) -> (b - a) } * h * k
    val tira = Bitmap.createBitmap(ANCHO.toInt(), alto.toInt(), Bitmap.Config.ARGB_8888)
    val g = Canvas(tira); val pincel = Paint(Paint.FILTER_BITMAP_FLAG)
    var ty = 0f
    for ((a, b) in FRANJAS) {
      val fh = ((b - a) * h).toFloat()
      val y0 = (y + a * h).toFloat()
      g.drawBitmap(foto, Rect((x - w * AIRE).toInt(), y0.toInt(), (x - w * AIRE + ancho).toInt(), (y0 + fh).toInt()), RectF(0f, ty, ANCHO, ty + fh * k), pincel)
      ty += fh * k
    }
    // Son 14 MB por fotograma: se sueltan ya, sin esperar a la limpieza.
    foto.recycle()
    return tira
  }

  fun cerrar() {
    if (cerrada) return
    cerrada = true
    try { listOfNotNull(vista, analisis).toTypedArray().let { proveedor?.unbind(*it) } } catch (_: Exception) {}
    analisis?.clearAnalyzer()
  }

  companion object {
    private const val ENTRE_LECTURAS = 160L
    private const val ANCHO = 1600f
    private const val AIRE = 0.05f
    private val FRANJAS = listOf(-0.04 to 0.15, 0.83 to 1.03)

    // De la altura en la tira a la altura en la carta, de 0 a 1.
    fun alturaEnLaCarta(y: Double): Double {
      var queda = y * FRANJAS.sumOf { (a, b) -> b - a }
      for ((a, b) in FRANJAS) { if (queda <= b - a) return a + queda; queda -= b - a }
      return FRANJAS.last().second
    }
  }
}
