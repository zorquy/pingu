package es.pokedoc.casa

import android.appwidget.AppWidgetManager
import android.content.ClipData
import android.content.ComponentName
import android.content.Intent
import android.net.Uri
import android.os.Build
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class CasaModule : Module() {
  private val ctx get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  @android.annotation.SuppressLint("PrivateApi")
  private fun deFabrica(clave: String): String? = try {
    (Class.forName("android.os.SystemProperties").getMethod("get", String::class.java).invoke(null, clave) as? String)?.trim()?.takeIf { it.isNotEmpty() }
  } catch (e: Throwable) { null }

  override fun definition() = ModuleDefinition {
    Name("PokeDocCasa")

    Function("dejarWidgets") { datos: String -> Widgets.guardar(ctx.applicationContext, datos) }

    // Qué móvil es (1754), con el nombre que le da su marca si lo dice: «Redmi Note 12» se entiende y «23021RAA2Y» no.
    // Nunca el que le ha puesto su dueño («Móvil de Ana»).
    Function("modelo") {
      val suyo = listOf("ro.product.marketname", "ro.vendor.oplus.market.name", "ro.config.marketing_name", "ro.vivo.market.name").firstNotNullOfOrNull { deFabrica(it) }
      val marca = Build.MANUFACTURER.orEmpty().trim(); val m = suyo ?: Build.MODEL.orEmpty().trim()
      if (m.startsWith(marca, true)) m else "$marca $m".trim()
    }

    // El móvil pregunta dónde ponerlo. Falso si su pantalla de inicio no deja.
    Function("pegarWidget") { cual: String ->
      val k = Widgets.TODOS[cual]
      val m = AppWidgetManager.getInstance(ctx)
      if (k == null || Build.VERSION.SDK_INT < 26 || !m.isRequestPinAppWidgetSupported) false
      else m.requestPinAppWidget(ComponentName(ctx, k), null, null)
    }

    // «Escanear» en los ajustes rápidos: Android 13 pregunta si lo añade; antes, a mano (da falso).
    Function("ponerAzulejo") {
      if (Build.VERSION.SDK_INT < 33) false
      else {
        ctx.getSystemService(android.app.StatusBarManager::class.java).requestAddTileService(ComponentName(ctx, Azulejo::class.java), ctx.getString(R.string.casa_escaner), android.graphics.drawable.Icon.createWithResource(ctx, R.drawable.casa_azulejo), ctx.mainExecutor) {}
        true
      }
    }

    // Tu ronda en la pantalla de bloqueo (Ronda.kt). Falso si no puede (sin permiso de avisos).
    AsyncFunction("pintarRonda") { datos: String -> Ronda.pintar(ctx.applicationContext, datos) }
    AsyncFunction("quitarRonda") { Ronda.quitar(ctx.applicationContext) }

    // Instagram tiene una puerta para las historias dentro de «compartir». Si un día cambia de
    // nombre, se le manda igual y pregunta dónde ponerla.
    AsyncFunction("aInstagram") { uri: String ->
      val foto = Uri.parse(uri)
      val i = Intent(Intent.ACTION_SEND).setType("image/png").setPackage("com.instagram.android").putExtra(Intent.EXTRA_STREAM, foto).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      i.clipData = ClipData.newRawUri("", foto)
      val quienes = ctx.packageManager.queryIntentActivities(i, 0)
      if (quienes.isEmpty()) return@AsyncFunction false
      quienes.firstOrNull { it.activityInfo.exported && it.activityInfo.name.contains("Story", true) }?.let { i.setClassName(it.activityInfo.packageName, it.activityInfo.name) }
      ctx.startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      true
    }
  }
}
