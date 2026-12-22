package es.pokedoc.app;

import java.util.ArrayList;
import java.util.List;
import java.util.function.Predicate;

/**
 * La tabla de direcciones de la web (rutas.json, sacada de netlify.toml) y cómo
 * se resuelve una dirección: lo mismo que resolverRuta en
 * herramientas/rutas-netlify.mjs (tanda 1618). Sin nada de Android, para poder
 * comprobar con Java a secas que da lo mismo que la versión de JS
 * (test-tanda-1618.mjs).
 */
public class RutasTabla {
    /** { de, a } — con a == null, la dirección es de una función y va a la red. */
    private final List<String[]> reglas;
    private final Predicate<String> existe;

    public RutasTabla(List<String[]> reglas, Predicate<String> existe) {
        this.reglas = reglas;
        this.existe = existe;
    }

    static boolean casa(String patron, String ruta) {
        String[] a = trocear(patron);
        String[] b = trocear(ruta);
        for (int i = 0; i < a.length; i++) {
            if (a[i].equals("*")) return true;
            if (i >= b.length) return false;
            if (!a[i].startsWith(":") && !a[i].equals(b[i])) return false;
        }
        return a.length == b.length;
    }

    private static String[] trocear(String s) {
        List<String> out = new ArrayList<>();
        for (String t : s.split("/")) if (!t.isEmpty()) out.add(t);
        return out.toArray(new String[0]);
    }

    /** El fichero que toca, o null si va a la red. */
    public String resolver(String ruta) {
        String p = ruta.replaceAll("/+$", "");
        if (p.isEmpty()) p = "/";
        for (int saltos = 0; saltos < 4; saltos++) {
            if (p.equals("/")) return "/index.html";
            String ultimo = p.substring(p.lastIndexOf('/') + 1);
            boolean esFichero = ultimo.matches(".*\\.[A-Za-z0-9]+$");
            if (esFichero && existe.test(p)) return p;
            String[] regla = null;
            for (String[] r : reglas) if (casa(r[0], p)) { regla = r; break; }
            if (regla != null && regla[1] == null) return null;
            if (regla != null) { p = regla[1]; continue; }
            // Lo que la app no lleva dentro (un PDF, el RSS), de pokedoc.es. Después
            // de la tabla: /usuario/ana.garcia no es un fichero.
            if (esFichero) return null;
            return existe.test(p + ".html") ? p + ".html" : "/404.html";
        }
        return "/404.html";
    }
}
