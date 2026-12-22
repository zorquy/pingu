package es.pokedoc.app;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;

/** Un widget de la pantalla de inicio (1636): lo pinta Widgets.java. */
public class WidgetsColeccion extends AppWidgetProvider {
    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        Widgets.actualizar(c, m, ids, WidgetsColeccion.class);
    }
}
