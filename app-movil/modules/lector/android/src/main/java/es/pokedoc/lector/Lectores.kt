package es.pokedoc.lector

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Matrix
import android.graphics.Paint
import android.net.Uri
import com.google.mlkit.vision.text.Text
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.TextRecognizer
import com.google.mlkit.vision.text.japanese.JapaneseTextRecognizerOptions
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import java.io.File
import java.io.FileOutputStream
import java.util.concurrent.Executors

// Los dos lectores se abren la primera vez que hacen falta y se quedan: abrir uno tarda.
object Lectores {
  // Los hilos tampoco se apagan nunca: al cerrar el escáner con una lectura a medias, el lector
  // avisaba a un hilo ya apagado y la app se caía.
  val camara = Executors.newSingleThreadExecutor()
  val resultados = Executors.newSingleThreadExecutor()

  private var latino: TextRecognizer? = null
  private var japones: TextRecognizer? = null

  // CON QUÉ OJOS SE LEE. Si la carta que más se le parece es japonesa, con el lector asiático, que lee también letras
  // latinas. Y si es occidental pero su gemela japonesa se le parece casi igual, el dibujo no decide y hay que leer con los
  // dos: una carta china leída solo con el latino no dice nada, y salía la occidental con toda seguridad (1729).
  private const val GEMELA = 0.12f
  fun mercado(p: Huellas.Parecida): String = p.fila.split('\t').getOrNull(1) ?: ""
  fun lenguaDe(p: List<Huellas.Parecida>, tambienAsiatico: Boolean): String {
    val a = p.firstOrNull() ?: return ""
    if (mercado(a) == "JP") return "ja"
    return if (tambienAsiatico && p.any { mercado(it) == "JP" && a.parecido - it.parecido < GEMELA }) "ja" else ""
  }

  @Synchronized
  fun para(idioma: String): TextRecognizer =
    if (idioma == "ja" || idioma == "zh") japones ?: TextRecognition.getClient(JapaneseTextRecognizerOptions.Builder().build()).also { japones = it }
    else latino ?: TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS).also { latino = it }

  fun lineas(t: Text, ancho: Int, alto: Int, altura: (Double) -> Double): List<Map<String, Any>> =
    t.textBlocks.flatMap { it.lines }.mapNotNull { l ->
      val c = l.boundingBox ?: return@mapNotNull null
      mapOf(
        "texto" to l.text,
        "x" to c.left.toDouble() / ancho, "y" to altura(c.top.toDouble() / alto),
        "w" to c.width().toDouble() / ancho, "h" to c.height().toDouble() / alto,
      )
    }

  // LO QUE SE LEE, ya enderezado. Entera, para el idioma y el nombre; o solo la franja del nombre y
  // la del número, una sobre otra y ampliadas: con la carta entera el «199/165» son ocho píxeles.
  private const val ANCHO = 1500f
  private const val ANCHO_TODA = 1080f
  private val FRANJAS = listOf(-0.02f to 0.15f, 0.84f to 1.015f)
  private val pincel = Paint(Paint.FILTER_BITMAP_FLAG)

  fun hoja(foto: Bitmap, q: FloatArray, toda: Boolean, girada: Boolean = false): Bitmap {
    val w = if (toda) ANCHO_TODA else ANCHO; val h = w / Huellas.PROPORCION
    val m = Huellas.enderezar(q, w, h, girada)
    if (toda) return Bitmap.createBitmap(w.toInt(), h.toInt(), Bitmap.Config.ARGB_8888).also { Canvas(it).drawBitmap(foto, m, pincel) }
    val hoja = Bitmap.createBitmap(w.toInt(), (FRANJAS.sumOf { (a, b) -> (b - a).toDouble() } * h).toInt(), Bitmap.Config.ARGB_8888)
    val g = Canvas(hoja); var y = 0f
    for ((a, b) in FRANJAS) {
      val fh = (b - a) * h
      g.save(); g.clipRect(0f, y, w, y + fh)
      g.drawBitmap(foto, Matrix(m).apply { postTranslate(0f, y - a * h) }, pincel)
      g.restore(); y += fh
    }
    return hoja
  }

  // La carta enderezada, pequeña, en lo que el móvil puede tirar cuando quiera. Quedan las últimas.
  fun guardar(ctx: Context, hoja: Bitmap, nombre: String): String = try {
    val c = File(ctx.cacheDir, "escaner").apply { mkdirs() }
    c.listFiles()?.sortedByDescending { it.lastModified() }?.drop(30)?.forEach { it.delete() }
    val f = File(c, "$nombre.jpg"); val b = Bitmap.createScaledBitmap(hoja, 600, 600 * hoja.height / hoja.width, true)
    FileOutputStream(f).use { b.compress(Bitmap.CompressFormat.JPEG, 82, it) }; b.recycle()
    Uri.fromFile(f).toString()
  } catch (_: Exception) { "" }

  // De la altura en la tira a la altura en la carta, de 0 a 1.
  fun alturaEnLaCarta(y: Double): Double {
    var queda = y * FRANJAS.sumOf { (a, b) -> (b - a).toDouble() }
    for ((a, b) in FRANJAS) { if (queda <= b - a) return a + queda; queda -= b - a }
    return FRANJAS.last().second.toDouble()
  }
}
