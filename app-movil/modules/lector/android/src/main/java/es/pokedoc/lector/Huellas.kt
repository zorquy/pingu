package es.pokedoc.lector

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.RectF
import org.tensorflow.lite.Interpreter
import java.io.File
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.sqrt

// QUÉ CARTA ES, POR SU DIBUJO. Dos modelos pequeños: uno dice dónde están las cuatro esquinas de
// la carta y el otro la convierte en 128 números, su huella. La de cada carta del catálogo va en
// indice.bin, y su ficha (id, número, nombre…) en la misma fila de cartas.tsv. Todo dentro del
// móvil. Cómo se hacen: herramientas/escaner en la rama `pruebas`.
object Huellas {
  class Parecida(val fila: String, val parecido: Float)
  class Mirada(val esquinas: FloatArray, val hay: Float)

  private const val EW = 144; private const val EH = 192
  private const val HW = 128; private const val HH = 176
  const val PROPORCION = 0.716f
  // Cuánto de alrededor se mira: con la carta en el marco, ocupa lo mismo que al enseñarle.
  const val ALREDEDOR = 1.3f

  private var esquinas: Interpreter? = null
  private var huella: Interpreter? = null
  private var indice = ByteArray(0)
  private var filas = ByteArray(0)
  private var saltos = IntArray(0)
  private var n = 0
  var dim = 0; private set
  var version = ""; private set
  private val pincel = Paint(Paint.FILTER_BITMAP_FLAG or Paint.ANTI_ALIAS_FLAG)

  // Las del paquete, o las que se hayan bajado después (cartas nuevas sin otro APK).
  @Synchronized
  fun abrir(ctx: Context) {
    if (huella != null) return
    val o = Interpreter.Options().setNumThreads(2)
    esquinas = Interpreter(directo(ctx.assets.open("huellas/esquinas.tflite").readBytes()), o)
    val m = Interpreter(directo(ctx.assets.open("huellas/huella.tflite").readBytes()), o)
    val nuevas = carpeta(ctx)
    val ok = try { File(nuevas, "indice.bin").exists() && poner(File(nuevas, "indice.bin").readBytes(), File(nuevas, "cartas.tsv").readBytes()) } catch (_: Exception) { false }
    if (!ok) poner(ctx.assets.open("huellas/indice.bin").readBytes(), ctx.assets.open("huellas/cartas.tsv").readBytes())
    huella = m
  }

  fun carpeta(ctx: Context) = File(ctx.filesDir, "huellas")

  @Synchronized
  fun olvidar() { esquinas?.close(); huella?.close(); esquinas = null; huella = null }

  // Cabecera de 32: «PDH1», cuántas, de cuántos números, y la versión en 20 letras.
  private fun poner(i: ByteArray, t: ByteArray): Boolean {
    val b = ByteBuffer.wrap(i).order(ByteOrder.LITTLE_ENDIAN)
    if (i.size < 32 || String(i, 0, 4) != "PDH1") return false
    val cuantas = b.getInt(4); val d = b.getInt(8)
    if (i.size != 32 + cuantas * d) return false
    val s = IntArray(cuantas + 1); var k = 1
    for (p in t.indices) if (t[p] == '\n'.code.toByte()) { if (k <= cuantas) s[k] = p + 1; k++ }
    if (k != cuantas + 1) return false
    indice = i; filas = t; saltos = s; n = cuantas; dim = d; version = String(i, 12, 20).trim()
    return true
  }

  private fun directo(b: ByteArray): ByteBuffer = ByteBuffer.allocateDirect(b.size).order(ByteOrder.nativeOrder()).apply { put(b); rewind() }

  private fun entrada(b: Bitmap): ByteBuffer {
    val p = IntArray(b.width * b.height); b.getPixels(p, 0, b.width, 0, 0, b.width, b.height)
    val e = ByteBuffer.allocateDirect(p.size * 12).order(ByteOrder.nativeOrder()); val f = e.asFloatBuffer()
    val v = FloatArray(p.size * 3); var j = 0
    for (c in p) { v[j++] = ((c shr 16) and 255).toFloat(); v[j++] = ((c shr 8) and 255).toFloat(); v[j++] = (c and 255).toFloat() }
    f.put(v); return e
  }

  // Reducir de golpe deja dientes de sierra que la huella no conoce: se dibuja al cuádruple y se
  // va a la mitad dos veces, que es hacer la media.
  private fun suave(ancho: Int, alto: Int, pintar: (Canvas, Float) -> Unit): Bitmap {
    var b = Bitmap.createBitmap(ancho * 4, alto * 4, Bitmap.Config.ARGB_8888)
    pintar(Canvas(b), 4f)
    for (k in intArrayOf(2, 1)) { val m = Bitmap.createScaledBitmap(b, ancho * k, alto * k, true); b.recycle(); b = m }
    return b
  }

  // Una caja de la foto [x, y, ancho, alto], que puede salirse, al tamaño del modelo.
  private fun recorte(foto: Bitmap, c: RectF): Bitmap = suave(EW, EH) { g, e ->
    val m = Matrix().apply { setRectToRect(c, RectF(0f, 0f, EW * e, EH * e), Matrix.ScaleToFit.FILL) }
    g.drawBitmap(foto, m, pincel)
  }

  private fun unaMirada(foto: Bitmap, c: RectF): Mirada {
    val b = recorte(foto, c); val s = Array(1) { FloatArray(9) }
    esquinas!!.run(entrada(b), s); b.recycle()
    val q = FloatArray(8) { i -> if (i % 2 == 0) c.left + (s[0][i] + 0.5f) * c.width() else c.top + (s[0][i] + 0.5f) * c.height() }
    return Mirada(q, s[0][8])
  }

  // Las esquinas, en puntos de la foto. Se mira dos veces: la segunda, ya centrada en la carta.
  @Synchronized
  fun buscarCarta(foto: Bitmap, caja: RectF): Mirada {
    val a = unaMirada(foto, caja); if (a.hay < 0) return a
    val q = a.esquinas
    val cx = (q[0] + q[2] + q[4] + q[6]) / 4; val cy = (q[1] + q[3] + q[5] + q[7]) / 4
    val w = max((hypot(q[2] - q[0], q[3] - q[1]) + hypot(q[4] - q[6], q[5] - q[7])) / 2, (hypot(q[6] - q[0], q[7] - q[1]) + hypot(q[4] - q[2], q[5] - q[3])) / 2 * PROPORCION) * ALREDEDOR
    if (w < 24) return a
    val b = unaMirada(foto, RectF(cx - w / 2, cy - w * 2 / 3, cx + w / 2, cy + w * 2 / 3))
    return if (b.hay > 0) Mirada(b.esquinas, max(a.hay, b.hay)) else a
  }

  fun enderezar(q: FloatArray, ancho: Float, alto: Float, giro: Boolean = false): Matrix {
    val d = if (giro) floatArrayOf(ancho, alto, 0f, alto, 0f, 0f, ancho, 0f) else floatArrayOf(0f, 0f, ancho, 0f, ancho, alto, 0f, alto)
    return Matrix().apply { setPolyToPoly(q, 0, d, 0, 4) }
  }

  @Synchronized
  fun huellaDe(foto: Bitmap, q: FloatArray, giro: Boolean = false): FloatArray {
    val b = suave(HW, HH) { g, e -> g.drawBitmap(foto, enderezar(q, HW * e, HH * e, giro), pincel) }
    val s = Array(1) { FloatArray(dim) }
    huella!!.run(entrada(b), s); b.recycle()
    return normal(s[0])
  }

  fun normal(v: FloatArray): FloatArray { var t = 0f; for (x in v) t += x * x; val k = 1 / max(sqrt(t), 1e-6f); for (i in v.indices) v[i] *= k; return v }

  // La última que se ha mirado: con ella se puntúan las que se buscan por el número.
  private var ultima = FloatArray(0)

  @Synchronized
  fun parecidas(v: FloatArray, cuantas: Int = 12): List<Parecida> {
    ultima = v.copyOf()
    val mejores = FloatArray(cuantas) { -9f }; val cuales = IntArray(cuantas) { -1 }
    var p = 32
    for (i in 0 until n) {
      var s = 0f
      for (j in 0 until dim) s += v[j] * indice[p + j]
      p += dim
      if (s > mejores[cuantas - 1]) {
        var k = cuantas - 1
        while (k > 0 && mejores[k - 1] < s) { mejores[k] = mejores[k - 1]; cuales[k] = cuales[k - 1]; k-- }
        mejores[k] = s; cuales[k] = i
      }
    }
    return cuales.indices.filter { cuales[it] >= 0 }.map { Parecida(String(filas, saltos[cuales[it]], saltos[cuales[it] + 1] - 1 - saltos[cuales[it]], Charsets.UTF_8), mejores[it] / ESCALA) }
  }

  // LAS QUE LLEVAN ESE NÚMERO («102/109»), con lo que se parecen a la última. En una holo con la luz
  // encima el dibujo cambia tanto que la buena puede no salir entre las parecidas: el número la trae.
  @Synchronized
  fun conNumero(numeros: List<String>, total: Int): List<Parecida> {
    if (ultima.size != dim || dim == 0) return emptyList()
    val quiero = numeros.map { it.toByteArray(Charsets.UTF_8) }; val t = total.toString().toByteArray(); val r = ArrayList<Parecida>()
    for (i in 0 until n) {
      val fin = saltos[i + 1] - 1; var c = 0; var a = saltos[i]; var va = false; var p = saltos[i]
      while (p <= fin) {
        if (p == fin || filas[p] == 9.toByte()) {
          if (c == 3) { va = quiero.any { igual(a, p, it) }; if (!va) break }
          if (c == 7) { if (va && igual(a, p, t)) r.add(Parecida(String(filas, saltos[i], fin - saltos[i], Charsets.UTF_8), punto(i) / ESCALA)); break }
          c++; a = p + 1
        }
        p++
      }
    }
    return r.sortedByDescending { it.parecido }.take(12)
  }
  private fun igual(de: Int, a: Int, b: ByteArray): Boolean { if (a - de != b.size) return false; for (k in b.indices) if (filas[de + k] != b[k]) return false; return true }
  private fun punto(i: Int): Float { var s = 0f; val p = 32 + i * dim; for (j in 0 until dim) s += ultima[j] * indice[p + j]; return s }

  // Cada número de la huella se guarda en un byte, multiplicado por esto.
  private const val ESCALA = 300f
}
