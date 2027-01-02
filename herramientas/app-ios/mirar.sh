#!/bin/bash
# Abre la app en un iPhone simulado y saca una foto de cada pantalla de `pantallas.txt`.
export AQUI=$(cd "$(dirname "$0")" && pwd); APP=$1; SAL=$2; mkdir -p "$SAL"; SAL_ABS=$(cd "$SAL" && pwd); B=es.pokedoc.app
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
# «… solo NOMBRE» en la última línea de disparo.txt: solo ese recorrido, que lo demás tarda un cuarto de hora.
case "$GITHUB_WORKFLOW" in Mirar*) D=mirar.txt;; *) D=disparo.txt;; esac; SOLO=$(tail -1 "$AQUI/$D" | sed -nE 's/.* solo ([a-z]+).*/\1/p')
if [ -n "$SOLO" ]; then
  xcrun simctl listapps "$UD" > /dev/null; curl -fsS -o /tmp/mia.jpg https://assets.tcgdex.net/es/sv/sv03/223/high.jpg && xcrun simctl addmedia "$UD" /tmp/mia.jpg
  curl -fsSL "https://get.maestro.mobile.dev" | bash > /tmp/maestro.log 2>&1
  export PATH="$PATH:$HOME/.maestro/bin" MAESTRO_CLI_NO_ANALYTICS=1 MAESTRO_DRIVER_STARTUP_TIMEOUT=240000 JAVA_HOME=${JAVA_HOME:-$(/usr/libexec/java_home -v 17+ 2>/dev/null)}
  curl -s -G --data-urlencode "r=$(head -1 "$AQUI/$SOLO.yaml" | sed 's/^# ruta: //')" http://127.0.0.1:8899/abre > /dev/null; sleep 9; foto 02-antes
  # Si la foto se atasca al abrirla, qué está haciendo la app por dentro en ese momento.
  (until grep -q "FOTO empieza" "$SAL/base.log"; do sleep 1; done; sleep 9; P=$(pgrep -x PokeDoc | head -1); echo "REG> MUESTRA de $P" >> "$SAL/base.log"; sample "$P" 2 -file "$SAL_ABS/muestra.txt" > /dev/null 2>&1
   grep -nE "Thread_|ImageManip|Transformer|CGImageSource|UIGraphics|swift_task|RenderBox|loadImage" "$SAL/muestra.txt" | cut -c1-190 | head -90 | sed 's/^/REG> M /' >> "$SAL/base.log"; uptime | sed 's/^/REG> /' >> "$SAL/base.log") &
  mkdir -p /tmp/rec; (cd /tmp/rec && maestro --device "$UD" test "$AQUI/$SOLO.yaml" 2>&1 | tail -80 > "$SAL_ABS/maestro.log")
  find ~/.maestro/tests -name 'a[0-9]*.png' -exec cp {} /tmp/rec/ \; 2>/dev/null
  for f in /tmp/rec/*.png; do [ -f "$f" ] && sips -s format jpeg -s formatOptions 80 --resampleWidth 603 "$f" --out "$SAL/$(basename "$f" .png).jpg" > /dev/null; done
  cp ~/Library/Logs/DiagnosticReports/PokeDoc* "$SAL/" 2>/dev/null; ls "$SAL"; exit 0
fi
N=2; while read -r nombre ruta espera; do [ -z "$nombre" ] && continue
  curl -s -G --data-urlencode "r=$ruta" http://127.0.0.1:8899/abre > /dev/null; sleep "${espera:-6}"; foto "$(printf %02d $N)-$nombre"; N=$((N+1))
  xcrun simctl spawn "$UD" launchctl list | grep -q "$B" || { echo "SE HA CERRADO en $nombre"; xcrun simctl launch "$UD" $B; sleep 8; }
done < "$AQUI/pantallas.txt"
# El escáner, con cartas giradas sobre una mesa. El id esperado va en el nombre.
mkdir -p /tmp/cartas; while read -r id url giro mesa; do [ -z "$id" ] && continue
  curl -fsS -o /tmp/c.img "$url" && sips -s format jpeg --rotate "$giro" --padColor "$mesa" /tmp/c.img --out /tmp/c1.jpg > /dev/null && sips --padToHeightWidth 1250 940 --padColor "$mesa" /tmp/c1.jpg --out "/tmp/cartas/$id.jpg" > /dev/null || { echo "sin foto $id"; continue; }
  curl -s -G --data-urlencode "r=escaner:$id.jpg" http://127.0.0.1:8899/abre > /dev/null; sleep 5
done < "$AQUI/cartas.txt"
# Una hoja de álbum entera (tanda 1683), hecha con las mismas cartas, y una foto compartida (1685).
python3 -m pip install -q --break-system-packages pillow > /dev/null 2>&1; python3 - <<'PY' || echo "sin hoja"
import subprocess
from PIL import Image, ImageFilter
U=[l.split()[1] for l in open(__import__('os').environ['AQUI']+'/cartas.txt') if l.strip()][:6]
U+=['https://assets.tcgdex.net/es/sv/sv03/223/high.jpg','https://assets.tcgdex.net/en/swsh/swsh7/215/high.jpg']
W,H=1800,2400; h=Image.new('RGB',(W,H),(28,30,34)); w=int(W*.94/3); a=int(w/.716*1.02); x0=(W-3*w)//2; y0=(H-3*a)//2; i=0
for k in range(9):
    if k==5: continue
    subprocess.run(['curl','-fsS','-o','/tmp/h.jpg',U[i]],check=True); i+=1
    c=Image.open('/tmp/h.jpg').convert('RGB').resize((int(w*.9),int(w*.9/.716))); h.paste(c,(x0+(k%3)*w+int(w*.05),y0+(k//3)*a+(a-c.height)//2))
h.rotate(1.2,fillcolor=(28,30,34)).filter(ImageFilter.GaussianBlur(.8)).save('/tmp/cartas/hoja.jpg',quality=88)
PY
curl -s -G --data-urlencode "r=foto:HojaDeAlbum|hoja.jpg" http://127.0.0.1:8899/abre > /dev/null; sleep 4; foto h1-hoja-leyendo; sleep 22; foto h2-hoja
curl -s -G --data-urlencode "r=foto:FotoCompartida|sv08.5-161.jpg" http://127.0.0.1:8899/abre > /dev/null; sleep 9; foto h3-foto-compartida
# Tu ronda en la isla: la mesa de un torneo en marcha y fuera de la app.
curl -s -G --data-urlencode 'r=nav:TuMesa|{"slug":"k-juega"}' http://127.0.0.1:8899/abre > /dev/null; sleep 9; foto h4-mesa
xcrun simctl launch "$UD" com.apple.Preferences > /dev/null; sleep 4; foto h5-isla
# Y tocándola: Maestro (hace falta Java, que el Mac de GitHub ya trae). Si no se puede, quedan las fotos de arriba.
if curl -fsSL "https://get.maestro.mobile.dev" | bash > /tmp/maestro.log 2>&1; then
  export PATH="$PATH:$HOME/.maestro/bin" MAESTRO_CLI_NO_ANALYTICS=1 MAESTRO_DRIVER_STARTUP_TIMEOUT=240000 JAVA_HOME=${JAVA_HOME:-$(/usr/libexec/java_home -v 17+ 2>/dev/null)}
  mkdir -p /tmp/rec; (cd /tmp/rec && maestro --device "$UD" test "$AQUI/recorrido.yaml" 2>&1 | tail -80 > "$SAL_ABS/maestro.log")
  find ~/.maestro/tests -name 't[0-9]*.png' -exec cp {} /tmp/rec/ \; 2>/dev/null
  # La pantalla de bloqueo, los widgets y el buscador.
  xcrun simctl launch "$UD" $B > /dev/null; sleep 9; curl -s -G --data-urlencode 'r=nav:TuMesa|{"slug":"k-juega"}' http://127.0.0.1:8899/abre > /dev/null; sleep 8
  (cd /tmp/rec && maestro --device "$UD" test "$AQUI/isla.yaml" 2>&1 | tail -30 >> "$SAL_ABS/maestro.log")
  find ~/.maestro/tests -name 'i[0-9]*.png' -exec cp {} /tmp/rec/ \; 2>/dev/null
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
