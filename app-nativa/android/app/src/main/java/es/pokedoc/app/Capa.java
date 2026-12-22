package es.pokedoc.app;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;

/**
 * Qué versión bajada de la web se sirve (tanda 1623). js/app-actualizar.js baja
 * las versiones a files/pd-web/<versión>/ y apunta la buena en actual.txt; aquí
 * se decide si esa vale. Sin nada de Android, para probarlo con Java a secas
 * (test-tanda-1623.mjs).
 *
 *   actual.txt    la versión que toca servir
 *   <v>/base.txt  sobre qué app se bajó: con otra app instalada, no vale
 *   buena.txt     la última que llegó a arrancar (lo escribe la web)
 *   intentos.txt  «versión n»: arranques de una que aún no ha arrancado bien
 *   mala.txt      la que se descartó: la web no vuelve a bajarla
 */
public class Capa {
    static final int INTENTOS = 3;
    private final File dir;
    private final String app;

    public Capa(File dir, String versionDeLaApp) {
        this.dir = dir;
        this.app = versionDeLaApp == null ? "" : versionDeLaApp.trim();
    }

    /** Cuándo cambió actual.txt por última vez: para mirar otra vez solo si toca. */
    public long marca() {
        return new File(dir, "actual.txt").lastModified();
    }

    /**
     * La carpeta que se sirve, o null (lo de dentro de la app). `alArrancar`
     * cuenta el intento: solo la primera vez que se abre la app, no en cada página.
     */
    public File elegir(boolean alArrancar) {
        String v = leer("actual.txt");
        if (!v.matches("[0-9a-f]{12}")) return null;
        File capa = new File(dir, v);
        if (!capa.isDirectory() || !leer(v + "/base.txt").equals(app)) {
            new File(dir, "actual.txt").delete();
            return null;
        }
        if (!alArrancar || v.equals(leer("buena.txt"))) return capa;
        String[] antes = leer("intentos.txt").split(" ");
        int n = 0;
        if (antes.length == 2 && antes[0].equals(v)) {
            try { n = Integer.parseInt(antes[1]); } catch (NumberFormatException ignorado) {}
        }
        if (n >= INTENTOS) {
            escribir("mala.txt", v);
            new File(dir, "actual.txt").delete();
            new File(dir, "intentos.txt").delete();
            return null;
        }
        escribir("intentos.txt", v + " " + (n + 1));
        return capa;
    }

    private String leer(String nombre) {
        File f = new File(dir, nombre);
        if (!f.isFile()) return "";
        try {
            return leer(new FileInputStream(f)).trim();
        } catch (IOException e) {
            return "";
        }
    }

    private void escribir(String nombre, String texto) {
        try (FileOutputStream out = new FileOutputStream(new File(dir, nombre))) {
            out.write(texto.getBytes(StandardCharsets.UTF_8));
        } catch (IOException ignorado) {}
    }

    static String leer(InputStream in) throws IOException {
        try (InputStream i = in) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] b = new byte[8192];
            int n;
            while ((n = i.read(b)) > 0) out.write(b, 0, n);
            return new String(out.toByteArray(), StandardCharsets.UTF_8);
        }
    }
}
