package es.pokedoc.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(PokeDocPlugin.class);
        super.onCreate(savedInstanceState);
        // Las direcciones de la web y la versión bajada más nueva (1618). La
        // primera página ya está pidiéndose con el servidor de siempre; si hay
        // una versión bajada, se recarga para que salga la nueva desde el principio.
        RutasWebViewClient rutas = new RutasWebViewClient(getBridge());
        getBridge().setWebViewClient(rutas);
        if (rutas.tieneCapa()) getBridge().getWebView().post(() -> getBridge().getWebView().reload());
    }
}
