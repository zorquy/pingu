package es.pokedoc.casa

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.os.IBinder
import android.os.PowerManager
import java.net.HttpURLConnection
import java.net.URL
import java.time.OffsetDateTime
import org.json.JSONArray
import org.json.JSONObject

// TU RONDA, EN LA PANTALLA DE BLOQUEO (tanda 1682). Mientras juegas un torneo, un aviso fijo dice tu mesa, tu rival
// y lo que queda; y suena al salir la mesa, al empezar y a falta de cinco minutos, con la app cerrada. Mira cada
// 20 segundos lo que cualquiera puede ver del torneo (rondas y mesas), así que no necesita tu sesión.
class Ronda : Service() {
  private var hilo: HandlerThread? = null
  private var mano: Handler? = null
  private var despierto: PowerManager.WakeLock? = null
  private var datos = JSONObject()
  private val nombres = HashMap<String, String>()

  override fun onBind(i: Intent?): IBinder? = null

  override fun onStartCommand(i: Intent?, f: Int, id: Int): Int {
    if (i?.action == PARAR) { fin(); return START_NOT_STICKY }
    datos = try { JSONObject(i?.getStringExtra("datos") ?: "{}") } catch (_: Exception) { JSONObject() }
    canales(this)
    // Android exige enseñar el aviso a los pocos segundos de arrancar, antes de saber nada.
    val n = aviso("Tu torneo", datos.optString("nombre"), null)
    try { if (Build.VERSION.SDK_INT >= 29) startForeground(FIJO, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC) else startForeground(FIJO, n) } catch (_: Exception) { stopSelf(); return START_NOT_STICKY }
    if (datos.optString("torneo").isEmpty()) { fin(); return START_NOT_STICKY }
    if (hilo == null) {
      hilo = HandlerThread("ronda").also { it.start(); mano = Handler(it.looper) }
      despierto = (getSystemService(Context.POWER_SERVICE) as PowerManager).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "pokedoc:ronda").also { it.acquire(6 * 3600_000L) }
    }
    mano?.removeCallbacksAndMessages(null); mano?.post(::mirar)
    return START_REDELIVER_INTENT
  }

  // Desde Android 15 un aviso así dura seis horas seguidas; abrir la app vuelve a contarlas de cero.
  override fun onTimeout(id: Int, tipo: Int) { suena("cansado", "Seguimos cuando abras PokeDoc", "Tu móvil solo nos deja mirar seis horas seguidas"); fin() }
  override fun onDestroy() { hilo?.quitSafely(); hilo = null; mano = null; despierto?.let { if (it.isHeld) it.release() }; despierto = null; super.onDestroy() }
  private fun fin() { if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_REMOVE); stopSelf() }

  private fun mirar() {
    val sigue = try { paso() } catch (_: Exception) { true } // sin cobertura se deja lo último y se vuelve a probar
    if (sigue) mano?.postDelayed(::mirar, 20_000) else fin()
  }

  // Devuelve falso cuando ya no hay nada que mirar.
  private fun paso(): Boolean {
    val t = datos.getString("torneo"); val yo = datos.getString("yo"); val nombre = datos.optString("nombre")
    val T = pide("tournaments?id=eq.$t&select=status").optJSONObject(0) ?: return false
    val estado = T.optString("status")
    if (estado == "finished" || estado == "cancelled") { suena("fin", if (estado == "finished") "Ha terminado: mira cómo has quedado" else "Se ha cancelado", nombre); return false }
    val r = pide("rounds?tournament_id=eq.$t&select=id,round_number,phase,status,ends_at&order=round_number.desc&limit=1").optJSONObject(0)
    val n = r?.optInt("round_number") ?: 0; val ronda = if (r?.optString("phase") == "top_cut") "La final" else "Ronda $n"
    if (r == null || r.optString("status") == "finished") { fijo(if (n == 0) "Aún no ha empezado" else "Esperando la siguiente ronda", nombre, null); return true }
    val id = r.getString("id")
    val m = pide("tournament_matches?round_id=eq.$id&or=(player_a_id.eq.$yo,player_b_id.eq.$yo)&select=table_number,status,player_a_id,player_b_id").optJSONObject(0)
    if (m == null) { fijo("$ronda: esta no la juegas", nombre, null); return true }
    val otro = if (m.optString("player_a_id") == yo) m.optString("player_b_id") else m.optString("player_a_id")
    val quien = if (otro.isEmpty() || otro == "null") "" else de(otro)
    val mesa = "Mesa ${m.optInt("table_number")}" + if (quien.isEmpty()) "" else " contra $quien"
    val como = m.optString("status")
    if (como == "bye") { suena("$id-libre", "$ronda: descansas", "Tienes la ronda ganada"); fijo("$ronda: descansas", nombre, null); return true }
    if (como !in VIVAS) { fijo("Tu mesa ha terminado", "Te avisamos al salir la siguiente", null); return true }
    if (r.optString("status") == "pending") { suena("$id-mesa", mesa, "$ronda · aún no ha empezado, ve yendo"); fijo(mesa, "$ronda · aún no ha empezado", null); return true }
    val hasta = if (r.isNull("ends_at")) null else try { OffsetDateTime.parse(r.getString("ends_at")).toInstant().toEpochMilli() } catch (_: Exception) { null }
    suena("$id-empieza", "Empieza: $mesa", ronda)
    val quedan = (hasta ?: 0) - System.currentTimeMillis()
    if (hasta != null && quedan in 1..300_000) suena("$id-cinco", if (quedan > 240_000) "Quedan 5 minutos" else "Queda poco", mesa)
    fijo(mesa, if (hasta != null && quedan <= 0) "$ronda · se ha acabado el tiempo" else ronda, hasta?.takeIf { quedan > 0 })
    return true
  }

  private fun de(id: String) = nombres.getOrPut(id) { pide("user_profiles?id=eq.$id&select=display_name,username").optJSONObject(0)?.let { p -> p.optString("display_name").takeIf { it.isNotBlank() && it != "null" } ?: p.optString("username") } ?: "" }
  private fun pide(ruta: String): JSONArray {
    val h = URL("${datos.getString("base")}/rest/v1/$ruta").openConnection() as HttpURLConnection
    h.connectTimeout = 8000; h.readTimeout = 8000; h.setRequestProperty("apikey", datos.getString("clave"))
    try { return JSONArray(h.inputStream.use { it.bufferedReader().readText() }) } finally { h.disconnect() }
  }

  private var ultimo = ""
  private fun fijo(titulo: String, debajo: String, hasta: Long?) {
    val k = "$titulo|$debajo|$hasta"; if (k == ultimo) return; ultimo = k
    avisos(this).notify(FIJO, aviso(titulo, debajo, hasta))
  }

  private fun abrir(ruta: String, n: Int) = PendingIntent.getActivity(this, n, Intent(Intent.ACTION_VIEW, Uri.parse("es.pokedoc.app://torneo/${datos.optString("slug")}/$ruta")).setPackage(packageName).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)

  private fun aviso(titulo: String, debajo: String, hasta: Long?): Notification {
    val b = (if (Build.VERSION.SDK_INT >= 26) Notification.Builder(this, VIVA) else @Suppress("DEPRECATION") Notification.Builder(this))
      .setSmallIcon(R.drawable.casa_aviso).setColor(MORADO).setContentTitle(titulo).setContentText(debajo).setOngoing(true).setOnlyAlertOnce(true)
      .setVisibility(Notification.VISIBILITY_PUBLIC).setCategory(Notification.CATEGORY_PROGRESS).setContentIntent(abrir("mesa", 1))
    if (hasta != null) {
      b.setWhen(hasta).setShowWhen(true).setUsesChronometer(true); if (Build.VERSION.SDK_INT >= 24) b.setChronometerCountDown(true)
      b.addAction(accion("Mi mesa", "mesa", 1)).addAction(accion("Llamar al juez", "mesa?ver=juez", 2))
    } else b.setShowWhen(false)
    if (Build.VERSION.SDK_INT >= 31) b.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE)
    // En Android 16, además, sale arriba junto a la hora con el tiempo que queda.
    b.extras.putBoolean("android.requestPromotedOngoing", true)
    return b.build()
  }
  private fun accion(texto: String, ruta: String, n: Int) = Notification.Action.Builder(null as android.graphics.drawable.Icon?, texto, abrir(ruta, n)).build()

  // Lo que suena, una vez por cosa: si el móvil reinicia el servicio no se repite.
  private fun suena(que: String, titulo: String, debajo: String) {
    val p = getSharedPreferences("casa", Context.MODE_PRIVATE); val dichos = p.getStringSet("rondaDicho", emptySet())!!
    val k = "${datos.optString("torneo")}-$que"; if (k in dichos) return
    p.edit().putStringSet("rondaDicho", (dichos.filter { it.startsWith(datos.optString("torneo")) } + k).toSet()).apply()
    val b = (if (Build.VERSION.SDK_INT >= 26) Notification.Builder(this, SUENA) else @Suppress("DEPRECATION") Notification.Builder(this).setPriority(Notification.PRIORITY_HIGH).setDefaults(Notification.DEFAULT_ALL))
      .setSmallIcon(R.drawable.casa_aviso).setColor(MORADO).setContentTitle(titulo).setContentText(debajo).setAutoCancel(true).setVisibility(Notification.VISIBILITY_PUBLIC).setContentIntent(abrir("mesa", 1))
    avisos(this).notify(SONORO, b.build())
  }

  companion object {
    const val PARAR = "parar"; const val VIVA = "ronda"; const val SUENA = "torneos"; const val FIJO = 1682; const val SONORO = 1683
    private const val MORADO = 0xFF7D5BD0.toInt()
    private val VIVAS = setOf("pending", "active", "awaiting_confirmation", "disputed")
    fun avisos(c: Context) = c.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    fun canales(c: Context) {
      if (Build.VERSION.SDK_INT < 26) return
      avisos(c).createNotificationChannels(listOf(
        NotificationChannel(VIVA, "Tu ronda, en directo", NotificationManager.IMPORTANCE_LOW).apply { setShowBadge(false); lockscreenVisibility = Notification.VISIBILITY_PUBLIC },
        NotificationChannel(SUENA, "Torneos", NotificationManager.IMPORTANCE_HIGH).apply { enableVibration(true); lockscreenVisibility = Notification.VISIBILITY_PUBLIC },
      ))
    }
    fun empezar(c: Context, datos: String): Boolean {
      if (Build.VERSION.SDK_INT >= 33 && c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return false
      val i = Intent(c, Ronda::class.java).putExtra("datos", datos)
      return try { if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i) else c.startService(i); true } catch (_: Exception) { false }
    }
    fun parar(c: Context) { try { c.stopService(Intent(c, Ronda::class.java)) } catch (_: Exception) {} }
  }
}
