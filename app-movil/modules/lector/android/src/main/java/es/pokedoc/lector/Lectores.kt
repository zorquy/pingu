package es.pokedoc.lector

import com.google.mlkit.vision.text.Text
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.TextRecognizer
import com.google.mlkit.vision.text.japanese.JapaneseTextRecognizerOptions
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import java.util.concurrent.Executors

// Los dos lectores se abren la primera vez que hacen falta y se quedan: abrir uno tarda.
object Lectores {
  // Los hilos tampoco se apagan nunca: al cerrar el escáner con una lectura a medias, el lector
  // avisaba a un hilo ya apagado y la app se caía.
  val camara = Executors.newSingleThreadExecutor()
  val resultados = Executors.newSingleThreadExecutor()

  private var latino: TextRecognizer? = null
  private var japones: TextRecognizer? = null

  @Synchronized
  fun para(idioma: String): TextRecognizer =
    if (idioma == "ja") japones ?: TextRecognition.getClient(JapaneseTextRecognizerOptions.Builder().build()).also { japones = it }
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
}
