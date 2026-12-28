package es.pokedoc.lector

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import android.graphics.RectF
import android.net.Uri
import androidx.exifinterface.media.ExifInterface
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.vision.common.InputImage
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File

// EL LECTOR DE CARTAS: la cámara y el texto que ve, sin que la imagen salga del móvil. Aquí
// solo se leen líneas; qué carta es lo decide js/mi-coleccion/escaner-leer.js, el de la web.
class LectorModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("PokeDocLector")

    // Una foto ya hecha: qué carta parece y lo que pone.
    AsyncFunction("leerFoto") { uri: String, idioma: String, promesa: Promise ->
      val ctx = appContext.reactContext ?: throw Exceptions.ReactContextLost()
      Lectores.camara.execute {
        try {
          val foto = abrir(ctx, uri) ?: return@execute promesa.reject(CodedException("No se ha podido abrir la foto"))
          Huellas.abrir(ctx)
          promesa.resolve(leer(ctx, foto, Fotos.mirar(foto), idioma)); foto.recycle()
        } catch (e: Throwable) { promesa.reject(CodedException("No se ha podido leer: ${e.message}", e)) }
      }
    }

    // UNA HOJA DE ÁLBUM (tanda 1683), hueco a hueco: `caja` es [x, y, ancho, alto] de ese hueco, de 0 a 1. La foto se
    // queda abierta entre uno y otro; la suelta `soltarFoto`.
    AsyncFunction("leerHueco") { uri: String, caja: List<Double>, idioma: String, promesa: Promise ->
      val ctx = appContext.reactContext ?: throw Exceptions.ReactContextLost()
      Lectores.camara.execute {
        try {
          if (Fotos.uri != uri) { Fotos.soltar(); Fotos.abierta = abrir(ctx, uri); Fotos.uri = uri }
          val foto = Fotos.abierta ?: return@execute promesa.reject(CodedException("No se ha podido abrir la foto"))
          Huellas.abrir(ctx)
          val m = Fotos.hueco(foto, caja.map { it.toFloat() })
          promesa.resolve(if (m == null) mapOf("hay" to false, "parecidas" to emptyList<Any>(), "lineas" to emptyList<Any>()) else leer(ctx, foto, m, idioma))
        } catch (e: Throwable) { promesa.reject(CodedException("No se ha podido leer: ${e.message}", e)) }
      }
    }
    Function("soltarFoto") { Lectores.camara.execute { Fotos.soltar() } }

    // Las huellas de cartas nuevas, sin otro APK: la app las baja y aquí se ponen en su sitio.
    AsyncFunction("conNumero") { numeros: List<String>, total: Int -> Huellas.conNumero(numeros, total).map { mapOf("fila" to it.fila, "parecido" to it.parecido) } }
    Function("versionDeHuellas") { appContext.reactContext?.let { Huellas.abrir(it) }; Huellas.version }
    AsyncFunction("ponerHuellas") { indice: String, cartas: String ->
      val ctx = appContext.reactContext ?: throw Exceptions.ReactContextLost()
      val c = Huellas.carpeta(ctx).apply { mkdirs() }
      File(Uri.parse(cartas).path!!).copyTo(File(c, "cartas.tsv"), true)
      File(Uri.parse(indice).path!!).copyTo(File(c, "indice.bin"), true)
      Huellas.olvidar(); Huellas.abrir(ctx); Huellas.version
    }

    View(LectorView::class) {
      Events("onVisto", "onLeido", "onEstado")
      // El marco donde va la carta, en partes de la vista: [x, y, ancho, alto].
      Prop("marco") { v: LectorView, m: List<Double> -> v.marco = m }
      Prop("idioma") { v: LectorView, i: String -> v.idioma = i }
      Prop("leyendo") { v: LectorView, s: Boolean -> v.leyendo = s }
      Prop("luz") { v: LectorView, s: Boolean -> v.ponerLuz(s) }
      OnViewDestroys { v: LectorView -> v.cerrar() }
    }
  }

  // Qué pone la carta, y lo que ya se sabe de su dibujo.
  private fun leer(ctx: Context, foto: Bitmap, m: Fotos.Vista, idioma: String): Map<String, Any> {
    val L = mutableListOf<Map<String, Any>>(); var retrato = ""
    // Entera, con los dos lectores si el dibujo no decide entre la occidental y su gemela japonesa; la franja, con el suyo.
    val suya = if (idioma.isNotEmpty()) idioma else Lectores.lenguaDe(m.parecidas, false)
    val enteras = (if (idioma.isNotEmpty()) listOf(idioma) else listOf(Lectores.lenguaDe(m.parecidas, true), suya)).distinct()
    for ((toda, lengua) in enteras.map { true to it } + (false to suya)) {
      val lector = Lectores.para(lengua)
      val h = Lectores.hoja(foto, m.esquinas, toda, m.girada)
      if (toda && retrato.isEmpty()) retrato = Lectores.guardar(ctx, h, "foto-${System.currentTimeMillis()}")
      val t = Tasks.await(lector.process(InputImage.fromBitmap(h, 0)))
      L += Lectores.lineas(t, h.width, h.height) { if (toda) it else Lectores.alturaEnLaCarta(it) }; h.recycle()
    }
    return mapOf("lineas" to L, "parecidas" to m.parecidas.map { mapOf("fila" to it.fila, "parecido" to it.parecido.toDouble()) }, "hay" to m.hay, "foto" to retrato,
      "esquinas" to m.esquinas.mapIndexed { i, x -> (x / if (i % 2 == 0) foto.width else foto.height).toDouble() })
  }

  private fun abrir(ctx: Context, uri: String): Bitmap? = try {
    val u = Uri.parse(uri)
    val medida = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    ctx.contentResolver.openInputStream(u)?.use { BitmapFactory.decodeStream(it, null, medida) }
    val o = BitmapFactory.Options().apply { inSampleSize = maxOf(1, maxOf(medida.outWidth, medida.outHeight) / 2400) }
    val b = ctx.contentResolver.openInputStream(u)?.use { BitmapFactory.decodeStream(it, null, o) }
    // Las fotos del móvil van tumbadas y dicen aparte cuánto girarlas.
    val giro = ctx.contentResolver.openInputStream(u)?.use { ExifInterface(it).rotationDegrees } ?: 0
    if (b == null || giro == 0) b else Bitmap.createBitmap(b, 0, 0, b.width, b.height, Matrix().apply { postRotate(giro.toFloat()) }, true)
  } catch (e: Exception) { null }
}

// En una foto suelta la carta puede estar en cualquier sitio y de cualquier tamaño: se mira la foto
// entera y varios trozos, y manda el que más se parezca a una carta del catálogo.
object Fotos {
  class Vista(val esquinas: FloatArray, val girada: Boolean, val parecidas: List<Huellas.Parecida>, val hay: Boolean)

  // La de la hoja de álbum: la misma para sus nueve huecos.
  var abierta: Bitmap? = null
  var uri = ""
  fun soltar() { abierta?.recycle(); abierta = null; uri = "" }

  // La carta de un hueco de la hoja, o nada. Si lo que encuentra está centrado en otro sitio, es la vecina.
  fun hueco(foto: Bitmap, c: List<Float>): Vista? {
    val gw = c[2] * foto.width; val gh = c[3] * foto.height; val cx = (c[0] + c[2] / 2) * foto.width; val cy = (c[1] + c[3] / 2) * foto.height
    val w = gw * Huellas.ALREDEDOR; val m = Huellas.buscarCarta(foto, RectF(cx - w / 2, cy - w * 2 / 3, cx + w / 2, cy + w * 2 / 3)); val q = m.esquinas
    if (m.hay < 0) return null
    if (kotlin.math.abs((q[0] + q[2] + q[4] + q[6]) / 4 - cx) > gw * 0.45f || kotlin.math.abs((q[1] + q[3] + q[5] + q[7]) / 4 - cy) > gh * 0.45f) return null
    return listOf(false, true).map { g -> Vista(q, g, Huellas.parecidas(Huellas.huellaDe(foto, q, g)), true) }.let { (a, b) ->
      val pa = a.parecidas.firstOrNull()?.parecido ?: 0f; val pb = b.parecidas.firstOrNull()?.parecido ?: 0f
      // La que se queda tiene que ser la última que se ha mirado: con ella puntúa «conNumero».
      if (pb > pa) b else { Huellas.parecidas(Huellas.huellaDe(foto, q, false), 1); a }
    }
  }

  fun mirar(foto: Bitmap): Vista {
    val iw = foto.width.toFloat(); val ih = foto.height.toFloat()
    var mejor: Vista? = null
    val probar = { q: FloatArray, hay: Boolean ->
      for (g in listOf(false, true)) {
        val p = Huellas.parecidas(Huellas.huellaDe(foto, q, g))
        if ((mejor?.parecidas?.firstOrNull()?.parecido ?: -1f) < (p.firstOrNull()?.parecido ?: 0f)) mejor = Vista(q, g, p, hay)
      }
    }
    // La foto ya recortada a la carta.
    if (kotlin.math.abs(iw / ih - Huellas.PROPORCION) < 0.06f) probar(floatArrayOf(0f, 0f, iw, 0f, iw, ih, 0f, ih), true)
    val llena = maxOf(iw, ih * 3 / 4)
    for (k in listOf(1.12f, 0.85f, 0.6f)) {
      if ((mejor?.parecidas?.firstOrNull()?.parecido ?: 0f) > 0.8f) break
      val w = llena * k; val m = Huellas.buscarCarta(foto, RectF(iw / 2 - w / 2, ih / 2 - w * 2 / 3, iw / 2 + w / 2, ih / 2 + w * 2 / 3))
      if (m.hay > 0) probar(m.esquinas, true)
    }
    return mejor ?: run {
      val w = minOf(iw, ih * Huellas.PROPORCION) * 0.9f; val h = w / Huellas.PROPORCION; val x = (iw - w) / 2; val y = (ih - h) / 2
      val q = floatArrayOf(x, y, x + w, y, x + w, y + h, x, y + h); Vista(q, false, Huellas.parecidas(Huellas.huellaDe(foto, q)), false)
    }
  }
}

