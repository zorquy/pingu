package es.pokedoc.app;

import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(PokeDocPlugin.class);
        super.onCreate(savedInstanceState);
        ocuparLaPantalla();
        // Las direcciones de la web y la versión bajada más nueva (1618). La
        // primera página ya está pidiéndose con el servidor de siempre; si hay
        // una versión bajada, se recarga para que salga la nueva desde el principio.
        RutasWebViewClient rutas = new RutasWebViewClient(getBridge());
        getBridge().setWebViewClient(rutas);
        if (rutas.tieneCapa()) getBridge().getWebView().post(() -> getBridge().getWebView().reload());
    }

    // DE BORDE A BORDE EN CUALQUIER ANDROID (1629). PINGU, en un Motorola viejo: «hay
    // mucho espacio arriba y abajo en blanco». Capacitor, con una vista web anterior a la
    // 140, aparta la app de la hora y de los botones, y en esas dos franjas se veía el
    // fondo de la ventana. Aquí la app ocupa siempre toda la pantalla y lo que miden las
    // dos franjas se le dice a la web (plugin PokeDoc, `margenes`), que ya deja su sitio:
    // un solo camino para todas las versiones. El teclado sí encoge la página.
    private void ocuparLaPantalla() {
        Window ventana = getWindow();
        WindowCompat.setDecorFitsSystemWindows(ventana, false);
        ventana.setStatusBarColor(Color.TRANSPARENT);
        ventana.setNavigationBarColor(Color.TRANSPARENT);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) ventana.setNavigationBarContrastEnforced(false);
        View padre = (View) getBridge().getWebView().getParent();
        padre.setBackgroundColor(Color.parseColor("#0b1219"));
        ViewCompat.setOnApplyWindowInsetsListener(padre, (v, dentro) -> {
            Insets barras = dentro.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            boolean teclado = dentro.isVisible(WindowInsetsCompat.Type.ime());
            int alto = dentro.getInsets(WindowInsetsCompat.Type.ime()).bottom;
            v.setPadding(0, 0, 0, teclado ? alto : 0);
            float d = getResources().getDisplayMetrics().density;
            PokeDocPlugin.ponerMargenes(getBridge(), Math.round(barras.top / d), Math.round(barras.right / d), teclado ? 0 : Math.round(barras.bottom / d), Math.round(barras.left / d));
            // A la vista web, ceros: si no, las nuevas los volverían a contar.
            return new WindowInsetsCompat.Builder(dentro)
                .setInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout(), Insets.NONE)
                .setInsets(WindowInsetsCompat.Type.ime(), Insets.NONE)
                .build();
        });
        ViewCompat.requestApplyInsets(padre);
    }
}
