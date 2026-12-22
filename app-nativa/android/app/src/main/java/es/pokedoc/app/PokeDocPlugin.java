package es.pokedoc.app;

import android.app.Activity;
import android.app.KeyguardManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Rect;
import android.hardware.biometrics.BiometricManager;
import android.hardware.biometrics.BiometricPrompt;
import android.net.Uri;
import android.os.Build;
import android.os.CancellationSignal;
import android.util.Base64;
import android.view.WindowManager;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.Bridge;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginHandle;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.zxing.BinaryBitmap;
import com.google.zxing.RGBLuminanceSource;
import com.google.zxing.ReaderException;
import com.google.zxing.common.HybridBinarizer;
import com.google.zxing.qrcode.QRCodeReader;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.Text;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.japanese.JapaneseTextRecognizerOptions;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;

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
     * Enseñar un código (1656): la pantalla al máximo y sin apagarse, solo en esta
     * ventana. Con alto=false vuelve al brillo que tenía puesto el móvil.
     */
    @PluginMethod
    public void brillo(PluginCall call) {
        final boolean alto = Boolean.TRUE.equals(call.getBoolean("alto", false));
        final Activity a = getActivity();
        a.runOnUiThread(() -> {
            WindowManager.LayoutParams p = a.getWindow().getAttributes();
            p.screenBrightness = alto ? 1f : WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE;
            a.getWindow().setAttributes(p);
            if (alto) a.getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            else a.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            call.resolve();
        });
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

    // ── EL ICONO DE LA APP (1635) ──
    // Cada color es un alias del manifiesto y solo hay uno encendido. Se enciende el nuevo
    // ANTES de apagar el otro: sin ninguno, la app desaparecería del cajón.
    private static final String[] ICONOS = { "pokedoc", "fuego", "agua", "planta", "rayo", "psiquico", "lucha", "oscura", "metal" };

    private ComponentName alias(String nombre) {
        return new ComponentName(getContext(), "es.pokedoc.app.Icono_" + nombre);
    }

    @PluginMethod
    public void icono(PluginCall call) {
        PackageManager pm = getContext().getPackageManager();
        String actual = "pokedoc";
        for (String n : ICONOS) if (pm.getComponentEnabledSetting(alias(n)) == PackageManager.COMPONENT_ENABLED_STATE_ENABLED) actual = n;
        JSObject r = new JSObject();
        r.put("nombre", actual);
        call.resolve(r);
    }

    @PluginMethod
    public void ponerIcono(PluginCall call) {
        String nombre = call.getString("nombre", "");
        boolean esta = false;
        for (String n : ICONOS) esta |= n.equals(nombre);
        if (!esta) {
            call.reject("No hay ese icono");
            return;
        }
        PackageManager pm = getContext().getPackageManager();
        pm.setComponentEnabledSetting(alias(nombre), PackageManager.COMPONENT_ENABLED_STATE_ENABLED, PackageManager.DONT_KILL_APP);
        for (String n : ICONOS) {
            if (!n.equals(nombre)) pm.setComponentEnabledSetting(alias(n), PackageManager.COMPONENT_ENABLED_STATE_DISABLED, PackageManager.DONT_KILL_APP);
        }
        call.resolve();
    }

    // ── HUELLA, CARA O EL CÓDIGO DEL MÓVIL (1635) ──
    // PokeDoc no ve ni guarda nada: pregunta al móvil y este dice sí o no.
    @PluginMethod
    public void puedeAutenticar(PluginCall call) {
        KeyguardManager k = (KeyguardManager) getContext().getSystemService(Context.KEYGUARD_SERVICE);
        JSObject r = new JSObject();
        r.put("puede", k != null && k.isDeviceSecure());
        call.resolve(r);
    }

    @PluginMethod
    public void autenticar(PluginCall call) {
        String titulo = call.getString("titulo", "PokeDoc");
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) {
            // Hasta Android 10, la pantalla de desbloqueo del propio móvil: vale para todos.
            KeyguardManager k = (KeyguardManager) getContext().getSystemService(Context.KEYGUARD_SERVICE);
            Intent i = k == null ? null : k.createConfirmDeviceCredentialIntent("PokeDoc", titulo);
            if (i == null) call.reject("Este móvil no tiene bloqueo");
            else startActivityForResult(call, i, "traerDesbloqueo");
            return;
        }
        getActivity().runOnUiThread(() -> new BiometricPrompt.Builder(getContext())
            .setTitle(titulo)
            .setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_WEAK | BiometricManager.Authenticators.DEVICE_CREDENTIAL)
            .build()
            .authenticate(new CancellationSignal(), getContext().getMainExecutor(), new BiometricPrompt.AuthenticationCallback() {
                @Override
                public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult r) {
                    call.resolve();
                }

                @Override
                public void onAuthenticationError(int codigo, CharSequence texto) {
                    call.reject(String.valueOf(texto));
                }
            }));
    }

    @ActivityCallback
    private void traerDesbloqueo(PluginCall call, ActivityResult r) {
        if (call == null) return;
        if (r.getResultCode() == Activity.RESULT_OK) call.resolve();
        else call.reject("Sin desbloquear");
    }

    // ── UNA FOTO COMPARTIDA DESDE OTRA APP (1635) ──
    // La galería o WhatsApp mandan la foto a la app: se guarda encogida en memoria hasta
    // que la web la pide (app-nativa.js) y se la da al escáner. No se escribe en ningún sitio.
    private static String compartida;

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        mirarCompartida(intent);
    }

    @Override
    public void load() {
        super.load();
        mirarCompartida(getActivity().getIntent());
    }

    private void mirarCompartida(Intent intent) {
        if (intent == null || !Intent.ACTION_SEND.equals(intent.getAction())) return;
        String tipo = intent.getType();
        Uri foto = intent.getParcelableExtra(Intent.EXTRA_STREAM);
        // Al volver del fondo, Android vuelve a dar el mismo aviso: se atiende una vez.
        intent.setAction(Intent.ACTION_MAIN);
        if (tipo == null || !tipo.startsWith("image/") || foto == null) return;
        new Thread(() -> {
            try {
                String b64 = encogida(foto);
                if (b64 == null) return;
                compartida = b64;
                notifyListeners("compartida", new JSObject(), true);
            } catch (Exception ignorado) {}
        }).start();
    }

    // Una foto de 12 megapíxeles no hace falta para leer una carta, y no cabría en el puente.
    private String encogida(Uri foto) throws Exception {
        BitmapFactory.Options o = new BitmapFactory.Options();
        o.inJustDecodeBounds = true;
        try (InputStream e = getContext().getContentResolver().openInputStream(foto)) { BitmapFactory.decodeStream(e, null, o); }
        o.inSampleSize = Math.max(1, Math.max(o.outWidth, o.outHeight) / 1800);
        o.inJustDecodeBounds = false;
        Bitmap b;
        try (InputStream e = getContext().getContentResolver().openInputStream(foto)) { b = BitmapFactory.decodeStream(e, null, o); }
        if (b == null) return null;
        ByteArrayOutputStream s = new ByteArrayOutputStream();
        b.compress(Bitmap.CompressFormat.JPEG, 88, s);
        return Base64.encodeToString(s.toByteArray(), Base64.NO_WRAP);
    }

    @PluginMethod
    public void compartida(PluginCall call) {
        JSObject r = new JSObject();
        r.put("imagen", compartida);
        compartida = null;
        call.resolve(r);
    }

    // ── LEER UN CÓDIGO QR (1636) ──

    @PluginMethod
    public void leerCodigo(PluginCall call) {
        Bitmap foto = null;
        try {
            byte[] b = Base64.decode(call.getString("imagen", ""), Base64.DEFAULT);
            foto = BitmapFactory.decodeByteArray(b, 0, b.length);
        } catch (IllegalArgumentException ignorado) {}
        if (foto == null) {
            call.reject("Sin imagen");
            return;
        }
        // ZXing y no el de Google: solo Java y medio mega, sin librerías nativas ni modelo.
        int an = foto.getWidth(), al = foto.getHeight();
        int[] px = new int[an * al];
        foto.getPixels(px, 0, an, 0, 0, an, al);
        JSObject r = new JSObject();
        try {
            r.put("texto", new QRCodeReader().decode(new BinaryBitmap(new HybridBinarizer(new RGBLuminanceSource(an, al, px)))).getText());
        } catch (ReaderException ninguno) {
            // Sin código a la vista: se contesta vacío y la cámara sigue mirando.
        }
        call.resolve(r);
    }

    // ── LOS WIDGETS (1636, Widgets.java) ──
    @PluginMethod
    public void ponerWidgets(PluginCall call) {
        Widgets.guardar(getContext(), call.getData());
        call.resolve();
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
