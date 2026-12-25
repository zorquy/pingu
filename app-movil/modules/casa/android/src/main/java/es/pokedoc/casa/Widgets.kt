package es.pokedoc.casa

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.net.Uri
import android.view.View
import android.widget.RemoteViews
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import kotlin.concurrent.thread
import org.json.JSONArray
import org.json.JSONObject

// LOS WIDGETS. No piden nada por su cuenta: enseñan lo último que les dejó la app
// (src/datos/widgets.js). Lo único que cambia solo es lo que depende del día: los que faltan para
// el set y si los retos de hoy están por hacer.
abstract class Pieza : AppWidgetProvider() {
  override fun onUpdate(c: Context, m: AppWidgetManager, ids: IntArray) = ids.forEach { m.updateAppWidget(it, Widgets.vista(c, javaClass)) }
}
class Coleccion : Pieza()
class Retos : Pieza()
class Proximo : Pieza()
class Escaner : Pieza()

object Widgets {
  val TODOS: Map<String, Class<out Pieza>> = mapOf("coleccion" to Coleccion::class.java, "retos" to Retos::class.java, "proximo" to Proximo::class.java, "escaner" to Escaner::class.java)
  private fun caja(c: Context) = c.getSharedPreferences("casa", Context.MODE_PRIVATE)
  private fun logo(c: Context) = File(c.filesDir, "casa-set.png")

  fun guardar(c: Context, datos: String) {
    val p = caja(c)
    p.edit().putString("datos", datos).apply()
    thread {
      val url = try { JSONObject(datos).optJSONObject("set")?.optString("logo") ?: "" } catch (_: Exception) { "" }
      if (url.startsWith("https://") && url != p.getString("logoDe", "") && bajar(url, logo(c))) p.edit().putString("logoDe", url).apply()
      val m = AppWidgetManager.getInstance(c)
      for (k in TODOS.values) for (id in m.getAppWidgetIds(ComponentName(c, k))) m.updateAppWidget(id, vista(c, k))
    }
  }

  private fun bajar(url: String, a: File): Boolean = try {
    val h = URL(url).openConnection() as HttpURLConnection
    h.connectTimeout = 8000; h.readTimeout = 8000
    val b = h.inputStream.use { BitmapFactory.decodeStream(it) }
    // Un widget no admite fotos grandes: con 480 de ancho sobra.
    if (b == null) false else {
      val r = if (b.width > 480) Bitmap.createScaledBitmap(b, 480, b.height * 480 / b.width, true) else b
      a.outputStream().use { r.compress(Bitmap.CompressFormat.PNG, 95, it) }
    }
  } catch (_: Exception) { false }

  fun vista(c: Context, k: Class<*>): RemoteViews {
    val d = try { JSONObject(caja(c).getString("datos", "{}") ?: "{}") } catch (_: Exception) { JSONObject() }
    val hoy = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
    val (v, va) = when (k) {
      Coleccion::class.java -> RemoteViews(c.packageName, R.layout.casa_coleccion).also { v ->
        v.setTextViewText(R.id.grande, d.optString("valor", "Abre PokeDoc"))
        v.setTextViewText(R.id.chico, d.optString("cambio", ""))
        v.setTextColor(R.id.chico, if (d.optBoolean("sube", true)) 0xFF53D39C.toInt() else 0xFFF2777C.toInt())
        val g = grafica(d.optJSONArray("puntos"))
        v.setViewVisibility(R.id.foto, if (g == null) View.INVISIBLE else View.VISIBLE)
        if (g != null) v.setImageViewBitmap(R.id.foto, g)
      } to "/mi-coleccion"
      Retos::class.java -> RemoteViews(c.packageName, R.layout.casa_retos).also { v ->
        // El reto cambia a las 00:00 UTC, no a las de aquí (1692).
        val deReto = SimpleDateFormat("yyyy-MM-dd", Locale.US).apply { timeZone = TimeZone.getTimeZone("UTC") }.format(Date())
        val hechos = if (deReto == d.optString("retosDia")) d.optInt("retos", 0) else 0
        val de = maxOf(1, d.optInt("retosDe", 6)); val racha = d.optInt("racha", 0)
        v.setImageViewBitmap(R.id.foto, anillo(hechos, de))
        v.setTextViewText(R.id.chico, if (hechos >= de) "¡Hechos!" else if (racha > 1) "Racha de $racha" else "Retos de hoy")
      } to "/retos"
      Proximo::class.java -> RemoteViews(c.packageName, R.layout.casa_proximo).also { v ->
        val s = d.optJSONObject("set")
        val dias = try { ((SimpleDateFormat("yyyy-MM-dd", Locale.US).parse(s?.optString("dia") ?: "")!!.time - SimpleDateFormat("yyyy-MM-dd", Locale.US).parse(hoy)!!.time) / 864e5).toInt() } catch (_: Exception) { -1 }
        v.setTextViewText(R.id.grande, if (s == null || dias < 0) "Próximo set" else if (dias == 0) "¡Sale hoy!" else if (dias == 1) "Mañana" else "Faltan $dias días")
        v.setTextViewText(R.id.chico, s?.optString("nombre") ?: "Abre PokeDoc")
        val f = logo(c)
        if (s != null && f.exists()) v.setImageViewBitmap(R.id.foto, BitmapFactory.decodeFile(f.path))
      } to "/lanzamientos"
      else -> RemoteViews(c.packageName, R.layout.casa_escaner) to "/escaner"
    }
    val i = Intent(Intent.ACTION_VIEW, Uri.parse("es.pokedoc.app:/$va")).setPackage(c.packageName).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    v.setOnClickPendingIntent(R.id.raiz, PendingIntent.getActivity(c, k.name.hashCode(), i, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE))
    return v
  }

  private fun grafica(p: JSONArray?): Bitmap? {
    if (p == null || p.length() < 2) return null
    val L = (0 until p.length()).map { p.optDouble(it, 0.0) }
    val min = L.min(); val max = L.max(); val an = 680; val al = 150; val m = 8f
    val b = Bitmap.createBitmap(an, al, Bitmap.Config.ARGB_8888)
    val linea = Path()
    L.forEachIndexed { i, x ->
      val px = m + (an - 2 * m) * i / (L.size - 1); val py = al - m - (al - 2 * m) * (if (max > min) (x - min) / (max - min) else 0.5).toFloat()
      if (i == 0) linea.moveTo(px, py) else linea.lineTo(px, py)
    }
    val g = Canvas(b)
    val t = Paint(Paint.ANTI_ALIAS_FLAG)
    t.color = 0x26E4B44A
    g.drawPath(Path(linea).apply { lineTo(an - m, al.toFloat()); lineTo(m, al.toFloat()); close() }, t)
    t.color = 0xFFE4B44A.toInt(); t.style = Paint.Style.STROKE; t.strokeWidth = 6f; t.strokeJoin = Paint.Join.ROUND; t.strokeCap = Paint.Cap.ROUND
    g.drawPath(linea, t)
    return b
  }

  private fun anillo(n: Int, de: Int): Bitmap {
    val s = 220; val b = Bitmap.createBitmap(s, s, Bitmap.Config.ARGB_8888); val g = Canvas(b)
    val t = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; strokeWidth = 24f; strokeCap = Paint.Cap.ROUND; color = 0x33FFFFFF }
    val r = RectF(16f, 16f, s - 16f, s - 16f)
    g.drawArc(r, 0f, 360f, false, t)
    t.color = 0xFF34B67F.toInt()
    if (n > 0) g.drawArc(r, -90f, 360f * n / de, false, t)
    val l = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = 0xFFEEF3F6.toInt(); textSize = 72f; isFakeBoldText = true; textAlign = Paint.Align.CENTER }
    g.drawText("$n/$de", s / 2f, s / 2f + 25f, l)
    return b
  }
}
