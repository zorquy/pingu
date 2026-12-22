package es.pokedoc.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.Shader;
import android.net.Uri;
import android.view.View;
import android.widget.RemoteViews;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * LOS WIDGETS DE LA PANTALLA DE INICIO (tanda 1636): lo que vale tu colección, la carta
 * que más sube y el reto de hoy. No piden nada por su cuenta: enseñan lo último que la
 * app les dejó (js/app-widgets.js), que se guarda aquí. Tres clases porque Android quiere una por widget.
 */
final class Widgets {
    private static final String CAJA = "widgets";
    private static final Class<?>[] TODOS = { WidgetsColeccion.class, WidgetsCarta.class, WidgetsReto.class };

    private Widgets() {}

    static void guardar(Context c, JSONObject datos) {
        SharedPreferences p = c.getSharedPreferences(CAJA, Context.MODE_PRIVATE);
        p.edit().putString("datos", datos.toString()).apply();
        final String foto = datos.optString("foto", "");
        new Thread(() -> {
            if (foto.startsWith("https://") && !foto.equals(p.getString("fotoDe", ""))) {
                if (bajar(foto, new File(c.getFilesDir(), "widget-carta.png"))) p.edit().putString("fotoDe", foto).apply();
            }
            repintar(c);
        }).start();
    }

    private static boolean bajar(String url, File a) {
        try {
            HttpURLConnection h = (HttpURLConnection) new URL(url).openConnection();
            h.setConnectTimeout(8000);
            h.setReadTimeout(8000);
            Bitmap b;
            try (InputStream e = h.getInputStream()) { b = BitmapFactory.decodeStream(e); }
            if (b == null) return false;
            // Solo el dibujo de la carta, oscurecido por abajo para que se lea el nombre.
            int an = b.getWidth(), al = b.getHeight();
            Bitmap r = Bitmap.createBitmap(b, Math.round(an * 0.07f), Math.round(al * 0.09f), Math.round(an * 0.86f), Math.round(al * 0.5f)).copy(Bitmap.Config.ARGB_8888, true);
            Paint t = new Paint();
            t.setShader(new LinearGradient(0, r.getHeight() * 0.35f, 0, r.getHeight(), Color.TRANSPARENT, 0xF0000000, Shader.TileMode.CLAMP));
            new Canvas(r).drawRect(0, 0, r.getWidth(), r.getHeight(), t);
            try (FileOutputStream s = new FileOutputStream(a)) { r.compress(Bitmap.CompressFormat.PNG, 90, s); }
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    static void repintar(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        for (Class<?> k : TODOS) {
            int[] ids = m.getAppWidgetIds(new ComponentName(c, k));
            if (ids.length > 0) m.updateAppWidget(ids, vista(c, k));
        }
    }

    static RemoteViews vista(Context c, Class<?> cual) {
        SharedPreferences p = c.getSharedPreferences(CAJA, Context.MODE_PRIVATE);
        JSONObject d;
        try { d = new JSONObject(p.getString("datos", "{}")); } catch (Exception e) { d = new JSONObject(); }
        RemoteViews v;
        String va;
        if (cual == WidgetsColeccion.class) {
            v = new RemoteViews(c.getPackageName(), R.layout.widget_coleccion);
            va = "/mi-coleccion";
            v.setTextViewText(R.id.valor, d.optString("valor", "Abre PokeDoc"));
            String cambio = d.optString("cambio", "");
            v.setTextViewText(R.id.cambio, cambio);
            v.setTextColor(R.id.cambio, d.optBoolean("sube", true) ? 0xFF53D39C : 0xFFF2777C);
            Bitmap g = grafica(d.optJSONArray("puntos"));
            v.setViewVisibility(R.id.grafica, g == null ? View.INVISIBLE : View.VISIBLE);
            if (g != null) v.setImageViewBitmap(R.id.grafica, g);
        } else if (cual == WidgetsCarta.class) {
            v = new RemoteViews(c.getPackageName(), R.layout.widget_carta);
            va = d.optString("cartaVa", "/mi-coleccion");
            v.setTextViewText(R.id.nombre, d.optString("carta", "Abre PokeDoc"));
            v.setTextViewText(R.id.cambio, d.optString("cartaSube", ""));
            File f = new File(c.getFilesDir(), "widget-carta.png");
            if (!d.optString("foto", "").isEmpty() && f.exists()) v.setImageViewBitmap(R.id.foto, BitmapFactory.decodeFile(f.getPath()));
            else v.setImageViewBitmap(R.id.foto, null);
        } else {
            v = new RemoteViews(c.getPackageName(), R.layout.widget_reto);
            va = "/retos";
            String hoy = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
            boolean hecho = hoy.equals(d.optString("retoDia", ""));
            int racha = d.optInt("racha", 0);
            v.setTextViewText(R.id.racha, racha > 0 ? "\uD83D\uDD25 " + racha : "Reto de hoy");
            v.setTextViewText(R.id.texto, hecho ? "El de hoy, hecho" : racha > 0 ? "Te falta jugar el reto de hoy" : "Seis retos nuevos cada día");
            v.setViewVisibility(R.id.boton, hecho ? View.INVISIBLE : View.VISIBLE);
        }
        Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse("https://pokedoc.es" + (va.startsWith("/") ? va : "/")), c, MainActivity.class);
        v.setOnClickPendingIntent(R.id.raiz, PendingIntent.getActivity(c, cual.getName().hashCode(), i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        return v;
    }

    private static Bitmap grafica(JSONArray puntos) {
        if (puntos == null || puntos.length() < 2) return null;
        double min = Double.MAX_VALUE, max = -Double.MAX_VALUE;
        for (int i = 0; i < puntos.length(); i++) { double x = puntos.optDouble(i, 0); min = Math.min(min, x); max = Math.max(max, x); }
        int an = 680, al = 150, m = 8;
        Bitmap b = Bitmap.createBitmap(an, al, Bitmap.Config.ARGB_8888);
        Path linea = new Path();
        for (int i = 0; i < puntos.length(); i++) {
            float x = m + (an - 2f * m) * i / (puntos.length() - 1);
            float y = (float) (al - m - (al - 2.0 * m) * (max > min ? (puntos.optDouble(i, 0) - min) / (max - min) : 0.5));
            if (i == 0) linea.moveTo(x, y); else linea.lineTo(x, y);
        }
        Canvas l = new Canvas(b);
        Path area = new Path(linea);
        area.lineTo(an - m, al);
        area.lineTo(m, al);
        area.close();
        Paint t = new Paint(Paint.ANTI_ALIAS_FLAG);
        t.setColor(0x26E4B44A);
        l.drawPath(area, t);
        t.setColor(0xFFE4B44A);
        t.setStyle(Paint.Style.STROKE);
        t.setStrokeWidth(6);
        t.setStrokeJoin(Paint.Join.ROUND);
        t.setStrokeCap(Paint.Cap.ROUND);
        l.drawPath(linea, t);
        return b;
    }

    static void actualizar(Context c, AppWidgetManager m, int[] ids, Class<?> cual) {
        for (int id : ids) m.updateAppWidget(id, vista(c, cual));
    }
}
