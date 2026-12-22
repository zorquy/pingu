package es.pokedoc.app;

import android.content.Context;
import android.net.Uri;
import android.webkit.MimeTypeMap;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeWebViewClient;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Quien sirve la web dentro de la app en Android (tanda 1618). La web va en el
 * propio móvil (assets/public, empaquetada con empaquetar.mjs) y la vista web
 * la pide como https://pokedoc.es/… (server.hostname), así que todo —los
 * enlaces que se comparten, la sesión, las funciones— es igual que en la web.
 *
 * Aquí se hace lo que en la web hace Netlify:
 *  - /carta/ninetales-sv03-199 sirve carta.html sin cambiar la dirección (la
 *    tabla rutas.json, sacada de netlify.toml) y /foro, foro.html;
 *  - lo que es de una función (/.netlify/functions/…, /sprite/25…) va a
 *    pokedoc.es de verdad, por la red;
 *  - y si la app ya se bajó una versión más nueva de un fichero (la «capa»,
 *    files/pd-web/&lt;versión&gt;, que escribe app-nativa.js), se sirve esa.
 */
public class RutasWebViewClient extends BridgeWebViewClient {
    static final String HOST = "pokedoc.es";
    private final Bridge bridge;
    private final Context ctx;
    private final Capa capas;
    private final Set<String> raiz = new HashSet<>();

    /** Lo que se sirve ahora, junto: las peticiones llegan por varios hilos a la vez. */
    private static class Estado {
        final File capa;
        final RutasTabla tabla;
        final long marca;

        Estado(File capa, RutasTabla tabla, long marca) {
            this.capa = capa;
            this.tabla = tabla;
            this.marca = marca;
        }
    }
    private volatile Estado estado;
    // Una versión recién bajada cuenta un arranque por cada vez que se abre la
    // app, no por cada vez que se rehace la pantalla.
    private static boolean yaArrancada = false;

    public RutasWebViewClient(Bridge bridge) {
        super(bridge);
        this.bridge = bridge;
        this.ctx = bridge.getContext();
        String version = "";
        try {
            version = Capa.leer(ctx.getAssets().open("public/version-app.txt"));
        } catch (Exception ignorado) {}
        capas = new Capa(new File(ctx.getFilesDir(), "pd-web"), version);
        try {
            String[] lista = ctx.getAssets().list("public");
            if (lista != null) raiz.addAll(Arrays.asList(lista));
        } catch (Exception ignorado) {}
        estado = cargar(!yaArrancada);
        yaArrancada = true;
    }

    public boolean tieneCapa() {
        return estado.capa != null;
    }

    private Estado cargar(boolean alArrancar) {
        long marca = capas.marca();
        File capa = capas.elegir(alArrancar);
        List<String[]> reglas = new ArrayList<>();
        try {
            File bajada = capa == null ? null : new File(capa, "rutas.json");
            InputStream in = bajada != null && bajada.isFile() ? new FileInputStream(bajada) : ctx.getAssets().open("public/rutas.json");
            JSONArray lista = new JSONArray(Capa.leer(in));
            for (int i = 0; i < lista.length(); i++) {
                JSONObject r = lista.getJSONObject(i);
                reglas.add(new String[] { r.optString("de", ""), r.optBoolean("red", false) ? null : r.optString("a", "") });
            }
        } catch (Exception ignorado) {}
        return new Estado(capa, new RutasTabla(reglas, (ruta) -> existe(ruta, capa)), marca);
    }

    private boolean existe(String ruta, File capa) {
        String rel = ruta.startsWith("/") ? ruta.substring(1) : ruta;
        if (capa != null && new File(capa, rel).isFile()) return true;
        if (!rel.contains("/")) return raiz.contains(rel);
        try (InputStream i = ctx.getAssets().open("public/" + rel)) {
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    @Override
    public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
        Uri u = req.getUrl();
        if (!HOST.equals(u.getHost())) return super.shouldInterceptRequest(view, req);
        String ruta = u.getPath() == null ? "/" : u.getPath();
        // Las funciones de Netlify, de verdad por la red: devolver null es «que lo pida la vista web».
        if (ruta.startsWith("/.netlify/")) return null;
        // El worker de la web no entra: serviría ficheros viejos por encima de la app.
        if (ruta.equals("/sw.js")) return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", new HashMap<>(), new ByteArrayInputStream(new byte[0]));
        // Al cambiar de página se mira si ha entrado una versión nueva: así sale
        // en la siguiente pantalla, sin cerrar la app, y cada página va entera con
        // los ficheros de una sola versión.
        if (req.isForMainFrame() && capas.marca() != estado.marca) {
            estado = cargar(false);
            // Lo que las pantallas tuvieran en memoria es de la versión de antes.
            view.post(() -> view.clearCache(true));
        }
        Estado e = estado;
        File capa = e.capa;
        String destino = e.tabla.resolver(ruta);
        if (destino == null) return null;
        if (capa != null) {
            File f = new File(capa, destino.substring(1));
            try {
                if (f.isFile() && f.getCanonicalPath().startsWith(capa.getCanonicalPath() + File.separator)) return deFichero(f, destino);
            } catch (Exception ignorado) {}
        }
        WebResourceResponse r = super.shouldInterceptRequest(view, destino.equals(ruta) ? req : new PeticionCambiada(req, u.buildUpon().path(destino).build()));
        if (r != null && r.getResponseHeaders() != null) r.getResponseHeaders().put("Cache-Control", cuantoDura(destino));
        return r;
    }

    // Lo incrustado (un vídeo de YouTube en una guía, el captcha del registro) se queda
    // donde va: Capacitor mandaba al navegador cualquier dirección de fuera, también la
    // de un iframe.
    @Override
    public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
        String esquema = req.getUrl().getScheme();
        if (!req.isForMainFrame() && ("https".equals(esquema) || "http".equals(esquema) || "about".equals(esquema))) return false;
        return super.shouldOverrideUrlLoading(view, req);
    }

    // Android mata el proceso que pinta la web (falta de memoria con la app en
    // segundo plano, o un fallo suyo) y, sin esto, se cierra la app entera
    // (1620, visto en el emulador). Se vuelve a crear la pantalla, que monta una
    // vista web nueva en la misma página. Si se repite enseguida, se deja caer:
    // volver a montarla una y otra vez sería peor.
    private static long ultimaCaida = 0;
    private static int caidasSeguidas = 0;

    @Override
    public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
        long ahora = System.currentTimeMillis();
        caidasSeguidas = ahora - ultimaCaida < 60000 ? caidasSeguidas + 1 : 1;
        ultimaCaida = ahora;
        android.app.Activity actividad = bridge.getActivity();
        if (caidasSeguidas > 2 || actividad == null || actividad.isFinishing()) return false;
        actividad.runOnUiThread(actividad::recreate);
        return true;
    }

    // Las pantallas viven a la vez en el marco (1628) y casi todas usan los mismos cien
    // ficheros: con esto la segunda los coge de la memoria en vez de volver a leerlos.
    // Dentro de una versión no cambian; al entrar otra, clearCache. Las páginas, no.
    private static String cuantoDura(String destino) {
        return destino.matches(".*\\.(js|css|woff2?|svg|webp|png|jpg)$") ? "max-age=31536000, immutable" : "no-cache";
    }

    private WebResourceResponse deFichero(File f, String destino) throws java.io.IOException {
        String ext = destino.substring(destino.lastIndexOf('.') + 1).toLowerCase();
        String mime = tipo(ext);
        InputStream in = new FileInputStream(f);
        if (ext.equals("html") && bridge.getLocalServer() != null) in = bridge.getLocalServer().getJavaScriptInjectedStream(in);
        Map<String, String> cabeceras = new HashMap<>();
        cabeceras.put("Cache-Control", cuantoDura(destino));
        boolean texto = mime.startsWith("text/") || mime.contains("javascript") || mime.contains("json") || mime.contains("svg");
        return new WebResourceResponse(mime, texto ? "UTF-8" : null, 200, "OK", cabeceras, in);
    }

    static String tipo(String ext) {
        switch (ext) {
            case "html": return "text/html";
            case "js": case "mjs": return "application/javascript";
            case "css": return "text/css";
            case "json": case "webmanifest": return "application/json";
            case "svg": return "image/svg+xml";
            case "woff2": return "font/woff2";
            case "woff": return "font/woff";
            case "webp": return "image/webp";
            default:
                String m = MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext);
                return m != null ? m : "application/octet-stream";
        }
    }

    /** La misma petición con otra dirección (la del fichero), para el servidor de Capacitor. */
    static class PeticionCambiada implements WebResourceRequest {
        private final WebResourceRequest original;
        private final Uri url;

        PeticionCambiada(WebResourceRequest original, Uri url) {
            this.original = original;
            this.url = url;
        }

        @Override public Uri getUrl() { return url; }
        @Override public boolean isForMainFrame() { return original.isForMainFrame(); }
        @Override public boolean isRedirect() { return original.isRedirect(); }
        @Override public boolean hasGesture() { return original.hasGesture(); }
        @Override public String getMethod() { return original.getMethod(); }
        @Override public Map<String, String> getRequestHeaders() { return original.getRequestHeaders(); }
    }
}
