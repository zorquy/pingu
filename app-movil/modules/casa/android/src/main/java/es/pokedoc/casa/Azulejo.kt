package es.pokedoc.casa

import android.annotation.SuppressLint
import android.app.PendingIntent
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService

// El botón «Escanear» de los ajustes rápidos (tanda 1685): abre la cámara de PokeDoc desde cualquier sitio.
class Azulejo : TileService() {
  // Apagado se ve gris, como si no funcionara: no tiene encendido ni apagado, siempre está listo.
  override fun onStartListening() { super.onStartListening(); qsTile?.apply { state = Tile.STATE_ACTIVE; updateTile() } }

  @SuppressLint("StartActivityAndCollapseDeprecated")
  override fun onClick() {
    super.onClick()
    val i = Intent(Intent.ACTION_VIEW, Uri.parse("es.pokedoc.app://escaner")).setPackage(packageName).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    val abrir = {
      if (Build.VERSION.SDK_INT >= 34) startActivityAndCollapse(PendingIntent.getActivity(this, 5, i, PendingIntent.FLAG_IMMUTABLE)) else @Suppress("DEPRECATION") startActivityAndCollapse(i)
    }
    if (isLocked) unlockAndRun(abrir) else abrir()
  }
}
