cd /home/user/pingu/app-movil && EXPO_OFFLINE=1 EXPO_NO_TELEMETRY=1 timeout 200 npx expo export -p web --output-dir /tmp/claude-0/-home-user/b9afdd5d-e7a3-5d00-bfc6-d85d45049058/scratchpad/retos-prop/web --dev --no-minify 2>&1 | grep -v "^\[agent\|cdp.expo" | tail -${1:-14} | cut -c1-260
# Sin un Metro detrás, al pedir el primer trozo suelto la app se recargaba sola («Metro disconnected») y la captura
# salía en Inicio o en el arranque: aquí esa recarga no hace falta.
sed -i 's/^    window\.location\.reload();$/    void 0;/' /tmp/claude-0/-home-user/b9afdd5d-e7a3-5d00-bfc6-d85d45049058/scratchpad/retos-prop/web/_expo/static/js/web/index-*.js
