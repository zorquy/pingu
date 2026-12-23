#!/bin/bash
# Abre la app en un iPhone simulado y saca una foto de cada pantalla de `pantallas.txt`.
AQUI=$(cd "$(dirname "$0")" && pwd); APP=$1; SAL=$2; mkdir -p "$SAL"; SAL_ABS=$(cd "$SAL" && pwd); B=es.pokedoc.app
node "$AQUI/falsa-base.mjs" > "$SAL/base.log" 2>&1 &
xcrun simctl list runtimes | tail -3
UD=$(xcrun simctl list devices available -j | node -e 'const d=JSON.parse(require("fs").readFileSync(0)).devices;const L=Object.entries(d).filter(([k])=>/iOS/.test(k)).flatMap(([k,v])=>v.map(x=>({...x,k})));const q=L.filter(x=>/iPhone \d+ Pro$/.test(x.name)).pop()||L.filter(x=>/iPhone/.test(x.name)).pop();console.error(q.name,q.k);console.log(q.udid)')
xcrun simctl boot "$UD"; xcrun simctl bootstatus "$UD" -b > /dev/null
xcrun simctl ui "$UD" appearance dark; xcrun simctl spawn "$UD" defaults write -g AppleLanguages -array es-ES; xcrun simctl spawn "$UD" defaults write -g AppleLocale es_ES
xcrun simctl status_bar "$UD" override --time 9:41 --batteryState charged --batteryLevel 100 --cellularBars 4 --wifiBars 3
xcrun simctl install "$UD" "$APP" || exit 1
xcrun simctl privacy "$UD" grant camera $B; xcrun simctl privacy "$UD" grant photos $B
foto() { xcrun simctl io "$UD" screenshot --type=png "/tmp/f.png" > /dev/null 2>&1 && sips -s format jpeg -s formatOptions 80 --resampleWidth 603 /tmp/f.png --out "$SAL/$1.jpg" > /dev/null; }
xcrun simctl launch "$UD" $B; sleep 2; foto 00-arranque; sleep 14; foto 01-inicio
N=2; while read -r nombre ruta espera; do [ -z "$nombre" ] && continue
  curl -s -G --data-urlencode "r=$ruta" http://127.0.0.1:8899/abre > /dev/null; sleep "${espera:-6}"; foto "$(printf %02d $N)-$nombre"; N=$((N+1))
  xcrun simctl spawn "$UD" launchctl list | grep -q "$B" || { echo "SE HA CERRADO en $nombre"; xcrun simctl launch "$UD" $B; sleep 8; }
done < "$AQUI/pantallas.txt"
# El escáner, con cartas giradas sobre una mesa. El id esperado va en el nombre.
mkdir -p /tmp/cartas; while read -r id url giro mesa; do [ -z "$id" ] && continue
  curl -fsS -o /tmp/c.img "$url" && sips -s format jpeg --rotate "$giro" --padColor "$mesa" /tmp/c.img --out /tmp/c1.jpg > /dev/null && sips --padToHeightWidth 1250 940 --padColor "$mesa" /tmp/c1.jpg --out "/tmp/cartas/$id.jpg" > /dev/null || { echo "sin foto $id"; continue; }
  curl -s -G --data-urlencode "r=escaner:$id.jpg" http://127.0.0.1:8899/abre > /dev/null; sleep 5
done < "$AQUI/cartas.txt"
# Y tocándola: Maestro (hace falta Java, que el Mac de GitHub ya trae). Si no se puede, quedan las fotos de arriba.
if curl -fsSL "https://get.maestro.mobile.dev" | bash > /tmp/maestro.log 2>&1; then
  export PATH="$PATH:$HOME/.maestro/bin" MAESTRO_CLI_NO_ANALYTICS=1 MAESTRO_DRIVER_STARTUP_TIMEOUT=240000 JAVA_HOME=${JAVA_HOME:-$(/usr/libexec/java_home -v 17+ 2>/dev/null)}
  mkdir -p /tmp/rec; (cd /tmp/rec && maestro --device "$UD" test "$AQUI/recorrido.yaml" 2>&1 | tail -80 > "$SAL_ABS/maestro.log")
  find ~/.maestro/tests -name 't[0-9]*.png' -exec cp {} /tmp/rec/ \; 2>/dev/null
  for f in /tmp/rec/*.png; do [ -f "$f" ] && sips -s format jpeg -s formatOptions 80 --resampleWidth 603 "$f" --out "$SAL/$(basename "$f" .png).jpg" > /dev/null; done
else tail -5 /tmp/maestro.log; fi
# La misma app con una cuenta de tienda.
curl -s "http://127.0.0.1:8899/modo?m=tienda" > /dev/null; xcrun simctl terminate "$UD" $B; xcrun simctl launch "$UD" $B > /dev/null; sleep 14; foto u00-tienda
xcrun simctl terminate "$UD" $B; xcrun simctl launch "$UD" $B > /dev/null; sleep 9; foto u01-panel
while read -r nombre ruta espera; do [ -z "$nombre" ] && continue
  curl -s -G --data-urlencode "r=$ruta" http://127.0.0.1:8899/abre > /dev/null; sleep "${espera:-5}"; foto "u-$nombre"
  xcrun simctl spawn "$UD" launchctl list | grep -q "$B" || { echo "SE HA CERRADO en $nombre"; xcrun simctl launch "$UD" $B; sleep 8; }
done < "$AQUI/pantallas-tienda.txt"
xcrun simctl spawn "$UD" log show --last 12m --style compact --predicate 'process == "PokeDoc" AND (subsystem CONTAINS "react" OR messageType >= 16 OR eventMessage CONTAINS "LLAVERO")' 2>/dev/null | cut -c1-400 | tail -300 > "$SAL/app.log"
cp ~/Library/Logs/DiagnosticReports/PokeDoc* "$SAL/" 2>/dev/null; ls "$SAL"
