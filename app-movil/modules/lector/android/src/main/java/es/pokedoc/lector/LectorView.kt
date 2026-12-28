package es.pokedoc.lector

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Bitmap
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
  val onVisto by EventDispatcher()
  val onLeido by EventDispatcher()
  val onEstado by EventDispatcher()

  // Los usa el hilo que lee, no el de la pantalla.
  @Volatile var marco: List<Double> = listOf(0.12, 0.15, 0.76, 0.6)
  // Vacío: el que diga la propia carta.
  @Volatile var idioma: String = ""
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

  // CADA FOTOGRAMA: dónde está la carta, cómo es su dibujo y, si el lector de texto está libre, qué
  // pone. El dibujo va sumándose mientras la carta sea la misma: una foto suelta puede tener un
  // brillo encima, diez no. `serie` cambia con cada carta que entra en el marco.
  private var media: FloatArray? = null
  private var cuantas = 0
  private var sinCarta = 0
  private var distintas = 0
  private var serie = 0
  // Las lecturas de esta carta: empieza por la carta entera, que es la que dice el idioma.
  private var lecturas = 0
  private var retrato: Pair<Int, String>? = null
  private val sesion = System.currentTimeMillis()

  private fun mirar(img: ImageProxy) {
    val ahora = System.currentTimeMillis()
    if (cerrada || !leyendo || width == 0 || ahora - ultima < ENTRE_LECTURAS) { img.close(); return }
    ultima = ahora
    try {
      val foto = img.toBitmap()
      try { mirarFoto(foto, ahora) } finally { foto.recycle() }
    } catch (e: Throwable) {
      onEstado(mapOf("lista" to true, "fallo" to (e.message ?: e.javaClass.simpleName)))
    } finally { img.close() }
  }

  private fun mirarFoto(foto: Bitmap, ahora: Long) {
    Huellas.abrir(context)
    val iw = foto.width.toFloat(); val ih = foto.height.toFloat()
    // La ventana recorta la imagen por el centro hasta llenarse.
    val e = max(width / iw, height / ih)
    val dx = (iw * e - width) / 2; val dy = (ih * e - height) / 2
    val (mx, my, mw, mh) = marco.map { it.toFloat() }
    val cx = ((mx + mw / 2) * width + dx) / e; val cy = ((my + mh / 2) * height + dy) / e
    val w = mw * width / e * Huellas.ALREDEDOR
    val m = Huellas.buscarCarta(foto, RectF(cx - w / 2, cy - w * 2 / 3, cx + w / 2, cy + w * 2 / 3))
    if (m.hay < 0) {
      if (++sinCarta == SIN_CARTA) { media = null; cuantas = 0; lecturas = 0; serie++ }
      onVisto(mapOf("hay" to false, "serie" to serie, "ms" to (System.currentTimeMillis() - ahora).toInt()))
      return
    }
    sinCarta = 0
    var h = Huellas.huellaDe(foto, m.esquinas)
    // Del revés también vale: si derecha no se parece a ninguna, se prueba girada.
    var girada = false
    if (media == null && (Huellas.parecidas(h, 1).firstOrNull()?.parecido ?: 0f) < FLOJA) {
      val g = Huellas.huellaDe(foto, m.esquinas, true)
      if ((Huellas.parecidas(g, 1).firstOrNull()?.parecido ?: 0f) > FLOJA) { h = g; girada = true }
    }
    val a = media
    if (a != null) {
      var s = 0f; for (i in a.indices) s += a[i] * h[i]
      if (s < OTRA_CARTA) {
        // Un fotograma movido tampoco se parece: hacen falta dos seguidos para que sea otra.
        if (++distintas < 2) return
        media = null; cuantas = 0; lecturas = 0; serie++
      }
    }
    distintas = 0
    val b = media
    media = if (b == null) h else Huellas.normal(FloatArray(h.size) { b[it] * minOf(cuantas, 6) + h[it] })
    cuantas++
    val v = Huellas.parecidas(media!!)
    val esq = m.esquinas.mapIndexed { i, x -> if (i % 2 == 0) (x * e - dx) / width else (x * e - dy) / height }.map { it.toDouble() }
    onVisto(mapOf("hay" to true, "serie" to serie, "vistas" to cuantas, "esquinas" to esq, "parecidas" to v.map { mapOf("fila" to it.fila, "parecido" to it.parecido.toDouble()) }, "ms" to (System.currentTimeMillis() - ahora).toInt()))
    if (!ocupado.compareAndSet(false, true)) return
    // Un turno, la carta entera (el idioma y el nombre); al otro, el número y el nombre ampliados.
    val k = lecturas++; val toda = k % 2 == 0; val s = serie
    val lengua = if (idioma.isNotEmpty()) idioma else Lectores.lenguaDe(v, k % 4 < 2)
    var tira: Bitmap? = null
    try {
      tira = Lectores.hoja(foto, m.esquinas, toda, girada)
      // Una foto de cada carta, solo en el móvil: por si quien escanea dice que no era esa.
      if (toda && retrato?.first != s) retrato = s to Lectores.guardar(context, tira, "$sesion-$s")
      val suya = if (toda) retrato?.second ?: "" else ""
      val t0 = System.currentTimeMillis(); val hoja = tira
      Lectores.para(lengua).process(InputImage.fromBitmap(hoja, 0))
        .addOnSuccessListener(Lectores.resultados) { t ->
          if (!cerrada) onLeido(mapOf("serie" to s, "toda" to toda, "foto" to suya, "lineas" to Lectores.lineas(t, hoja.width, hoja.height) { if (toda) it else Lectores.alturaEnLaCarta(it) }, "ms" to (System.currentTimeMillis() - t0).toInt()))
        }
        .addOnCompleteListener(Lectores.resultados) { hoja.recycle(); ocupado.set(false) }
    } catch (e: Exception) { tira?.recycle(); ocupado.set(false) }
  }

  fun cerrar() {
    if (cerrada) return
    cerrada = true
    try { listOfNotNull(vista, analisis).toTypedArray().let { proveedor?.unbind(*it) } } catch (_: Exception) {}
    analisis?.clearAnalyzer()
  }

  companion object {
    private const val ENTRE_LECTURAS = 110L
    private const val SIN_CARTA = 3
    // Medidos con las fotos de prueba: la misma carta entre dos fotogramas no baja de 0,6.
    private const val OTRA_CARTA = 0.55f
    private const val FLOJA = 0.5f
  }
}
