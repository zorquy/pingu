package es.pokedoc.lector

import android.graphics.BitmapFactory
import android.net.Uri
import com.google.mlkit.vision.common.InputImage
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// EL LECTOR DE CARTAS: la cámara y el texto que ve, sin que la imagen salga del móvil. Aquí
// solo se leen líneas; qué carta es lo decide js/mi-coleccion/escaner-leer.js, el de la web.
class LectorModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("PokeDocLector")

    // Una foto ya hecha. Las líneas, con su sitio de 0 a 1 en la foto entera.
    AsyncFunction("leerFoto") { uri: String, idioma: String, promesa: Promise ->
      val ctx = appContext.reactContext ?: throw Exceptions.ReactContextLost()
      val foto = try {
        val u = Uri.parse(uri)
        val medida = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        ctx.contentResolver.openInputStream(u)?.use { BitmapFactory.decodeStream(it, null, medida) }
        val o = BitmapFactory.Options().apply { inSampleSize = maxOf(1, maxOf(medida.outWidth, medida.outHeight) / 2400) }
        ctx.contentResolver.openInputStream(u)?.use { BitmapFactory.decodeStream(it, null, o) }
      } catch (e: Exception) { null }
      if (foto == null) {
        promesa.reject(CodedException("No se ha podido abrir la foto"))
        return@AsyncFunction
      }
      val lector = Lectores.para(idioma)
      lector.process(InputImage.fromBitmap(foto, 0))
        .addOnSuccessListener { t -> promesa.resolve(Lectores.lineas(t, foto.width, foto.height) { it }) }
        .addOnFailureListener { e -> promesa.reject(CodedException("No se ha podido leer", e)) }
    }

    View(LectorView::class) {
      Events("onLeido", "onEstado")
      // El marco donde va la carta, en partes de la vista: [x, y, ancho, alto].
      Prop("marco") { v: LectorView, m: List<Double> -> v.marco = m }
      Prop("idioma") { v: LectorView, i: String -> v.idioma = i }
      Prop("leyendo") { v: LectorView, s: Boolean -> v.leyendo = s }
      Prop("luz") { v: LectorView, s: Boolean -> v.ponerLuz(s) }
      OnViewDestroys { v: LectorView -> v.cerrar() }
    }
  }
}
