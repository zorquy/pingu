package es.pokedoc.casa

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import org.json.JSONObject

// TU RONDA, EN LA PANTALLA DE BLOQUEO. Mientras juegas, un aviso fijo con tu mesa, tu rival y la cuenta atrás, que la lleva
// Android solo. Hasta la 1727 era un servicio en primer plano que miraba cada 20 segundos; Google Play pide declararlo con un
// vídeo. Ahora es un aviso normal, como la isla del iPhone: lo pinta la app, y cerrada no puede cambiarlo. Por eso caduca:
// decir una mesa que ya no es la tuya es peor que no decir nada.
object Ronda {
  private const val CANAL = "ronda"; private const val FIJO = 1682
  private const val MORADO = 0xFF7D5BD0.toInt()
  private const val SIN_RELOJ = 90 * 60_000L // la mesa ya se sabe, pero la ronda aún no ha empezado

  private fun avisos(c: Context) = c.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

  // Los mismos datos que la isla (`laRonda`). Falso si no hay nada que enseñar o no hay permiso.
  fun pintar(c: Context, datos: String): Boolean {
    val d = JSONObject(datos); val mesa = d.optInt("mesa")
    val hasta = if (d.isNull("hasta")) 0L else d.optLong("hasta"); val quedan = hasta - System.currentTimeMillis()
    if (mesa <= 0 || (hasta > 0 && quedan <= 0)) { quitar(c); return false }
    if (Build.VERSION.SDK_INT >= 33 && c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return false
    if (Build.VERSION.SDK_INT >= 26) avisos(c).createNotificationChannel(NotificationChannel(CANAL, "Tu ronda, en directo", NotificationManager.IMPORTANCE_LOW).apply { setShowBadge(false); lockscreenVisibility = Notification.VISIBILITY_PUBLIC })
    val rival = d.optString("rival"); val slug = d.optString("slug")
    val b = (if (Build.VERSION.SDK_INT >= 26) Notification.Builder(c, CANAL) else @Suppress("DEPRECATION") Notification.Builder(c))
      .setSmallIcon(R.drawable.casa_aviso).setColor(MORADO).setContentTitle("Mesa $mesa" + if (rival.isEmpty()) "" else " contra $rival")
      .setContentText(d.optString("ronda") + if (hasta > 0) "" else " · aún no ha empezado").setOngoing(true).setOnlyAlertOnce(true)
      .setVisibility(Notification.VISIBILITY_PUBLIC).setCategory(Notification.CATEGORY_PROGRESS).setContentIntent(abrir(c, slug, "mesa", 1))
    if (hasta > 0) {
      b.setWhen(hasta).setShowWhen(true).setUsesChronometer(true); if (Build.VERSION.SDK_INT >= 24) b.setChronometerCountDown(true)
      b.addAction(accion("Mi mesa", abrir(c, slug, "mesa", 1))).addAction(accion("Llamar al juez", abrir(c, slug, "mesa?ver=juez", 2)))
    } else b.setShowWhen(false)
    if (Build.VERSION.SDK_INT >= 26) b.setTimeoutAfter(if (hasta > 0) quedan else SIN_RELOJ)
    // En Android 16, además, sale arriba junto a la hora con el tiempo que queda.
    b.extras.putBoolean("android.requestPromotedOngoing", true)
    avisos(c).notify(FIJO, b.build())
    return true
  }
  fun quitar(c: Context) = avisos(c).cancel(FIJO)

  private fun abrir(c: Context, slug: String, ruta: String, n: Int) = PendingIntent.getActivity(c, n, Intent(Intent.ACTION_VIEW, Uri.parse("es.pokedoc.app://torneo/$slug/$ruta")).setPackage(c.packageName).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  private fun accion(texto: String, a: PendingIntent) = Notification.Action.Builder(null as android.graphics.drawable.Icon?, texto, a).build()
}
