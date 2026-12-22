package es.pokedoc.app;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Rect;
import android.util.Base64;
import com.getcapacitor.Bridge;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginHandle;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.Text;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.japanese.JapaneseTextRecognizerOptions;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;

/**
 * Lo que PokeDoc necesita del móvil y no trae ningún plugin (tanda 1624): lo
 * mismo que PokeDocPlugin.swift en el iPhone. En la web,
 * window.Capacitor.Plugins.PokeDoc.
 */
@CapacitorPlugin(name = "PokeDoc")
public class PokeDocPlugin extends Plugin {
    // Se reutilizan: montar el lector tarda más que leer.
    private TextRecognizer latino;
    private TextRecognizer japones;

    // Lo que tapan la hora y los botones, en píxeles de la web (MainActivity.ocuparLaPantalla).
    private static JSObject margenes = new JSObject();

    static void ponerMargenes(Bridge puente, int arriba, int derecha, int abajo, int izquierda) {
        JSObject m = new JSObject();
        m.put("top", arriba);
        m.put("right", derecha);
        m.put("bottom", abajo);
        m.put("left", izquierda);
        if (m.toString().equals(margenes.toString())) return;
        margenes = m;
        PluginHandle yo = puente.getPlugin("PokeDoc");
        if (yo != null) ((PokeDocPlugin) yo.getInstance()).notifyListeners("margenes", m);
    }

    @PluginMethod
    public void margenes(PluginCall call) {
        call.resolve(margenes);
    }

    /** El gesto de volver de Android ya llega como «atrás» (app-nativa.js): aquí no hay nada que apagar. */
    @PluginMethod
    public void gestoDeVolver(PluginCall call) {
        call.resolve();
    }

    /**
     * Leer lo que pone en una foto de una carta, en el propio móvil (ML Kit): sin
     * mandar la foto a ningún sitio, sin conexión y sin gastar nada. Devuelve cada
     * línea con su sitio (0…1, desde arriba a la izquierda).
     */
    @PluginMethod
    public void leerTexto(PluginCall call) {
        String imagen = call.getString("imagen", "");
        Bitmap foto = null;
        try {
            byte[] b = Base64.decode(imagen, Base64.DEFAULT);
            foto = BitmapFactory.decodeByteArray(b, 0, b.length);
        } catch (IllegalArgumentException ignorado) {}
        if (foto == null) {
            call.reject("Sin imagen");
            return;
        }
        final float ancho = foto.getWidth();
        final float alto = foto.getHeight();
        lector("ja".equals(call.getString("idioma", "es"))).process(InputImage.fromBitmap(foto, 0))
            .addOnSuccessListener((texto) -> {
                JSArray lineas = new JSArray();
                for (Text.TextBlock bloque : texto.getTextBlocks()) {
                    for (Text.Line l : bloque.getLines()) {
                        Rect r = l.getBoundingBox();
                        if (r == null) continue;
                        JSObject o = new JSObject();
                        o.put("texto", l.getText());
                        o.put("x", r.left / ancho);
                        o.put("y", r.top / alto);
                        o.put("w", r.width() / ancho);
                        o.put("h", r.height() / alto);
                        lineas.put(o);
                    }
                }
                JSObject res = new JSObject();
                res.put("lineas", lineas);
                call.resolve(res);
            })
            .addOnFailureListener((e) -> call.reject("No se ha podido leer", e));
    }

    private synchronized TextRecognizer lector(boolean enJapones) {
        if (enJapones) {
            if (japones == null) japones = TextRecognition.getClient(new JapaneseTextRecognizerOptions.Builder().build());
            return japones;
        }
        if (latino == null) latino = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS);
        return latino;
    }

    @Override
    protected void handleOnDestroy() {
        if (latino != null) latino.close();
        if (japones != null) japones.close();
        latino = japones = null;
        super.handleOnDestroy();
    }
}
