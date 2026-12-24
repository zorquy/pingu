# firma.sh N → pokedoc-nativa-N.apk (móviles) y -emulador.apk (PC), firmados con la clave de pruebas de siempre
S=/tmp/claude-0/-home-user/b9afdd5d-e7a3-5d00-bfc6-d85d45049058/scratchpad; B=/opt/android-sdk/build-tools/37.0.0; O=/home/user/pingu/app-movil/android/app/build/outputs/apk/release/app-release.apk; cd $S
uno(){ cp $O t-$1.apk; zip -q -d t-$1.apk "$2" "META-INF/*.RSA" "META-INF/*.SF" "META-INF/MANIFEST.MF" >/dev/null 2>&1; $B/zipalign -P 16 -f 4 t-$1.apk $3 && $B/apksigner sign --ks ~/.android/debug.keystore --ks-pass pass:android --key-pass pass:android $3 && rm -f t-$1.apk $3.idsig; ls -la $3; }
uno m "lib/x86*" $S/pokedoc-nativa-$1.apk; uno e "lib/arm*" $S/pokedoc-nativa-$1-emulador.apk
$B/apksigner verify --print-certs $S/pokedoc-nativa-$1.apk | head -2; $B/apksigner verify --print-certs $S/pokedoc-prueba-17.apk 2>/dev/null | sed -n 2p
