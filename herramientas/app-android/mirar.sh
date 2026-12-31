#!/bin/bash
# Abre la app en un Android $2 y mira que se ve y qué hace el botón de atrás. Las fotos salen en el registro, en base64.
APK=$1; V=$2; SAL=/tmp/fotos-$V; mkdir -p $SAL; H=$ANDROID_HOME; BIN=$(ls -d $H/cmdline-tools/*/bin | tail -1); P=es.pokedoc.app
yes 2>/dev/null | timeout 600 $BIN/sdkmanager "emulator" "platform-tools" "system-images;android-$V;google_apis;x86_64" > /tmp/sdk.log 2>&1 || tail -5 /tmp/sdk.log
# En las máquinas de GitHub avdmanager lo guarda en ~/.config y el emulador lo busca en ~/.android: se les dice a los dos.
export ANDROID_AVD_HOME=$HOME/avd; mkdir -p $ANDROID_AVD_HOME
echo no | $BIN/avdmanager create avd -f -n a$V -k "system-images;android-$V;google_apis;x86_64" -d pixel_6 > /dev/null
export PATH=$H/platform-tools:$PATH; ADB=$H/platform-tools/adb
# Ninguna orden puede quedarse esperando para siempre.
adb() { timeout ${T:-40} $ADB "$@"; }
$H/emulator/emulator -avd a$V -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect -memory 4096 -cores 4 > /tmp/emu.log 2>&1 < /dev/null & E=$!; disown
sleep 20; kill -0 $E 2>/dev/null && T=300 adb wait-for-device; for i in $(seq 100); do [ "$(adb shell getprop sys.boot_completed | tr -d '\r')" = 1 ] && break; sleep 3; done; sleep 15
kill -0 $E 2>/dev/null || { echo '##[error]el emulador no ha arrancado'; tail -30 /tmp/emu.log; ls $ANDROID_AVD_HOME; exit 1; }
echo "ANDROID $V arrancado: $(adb shell getprop ro.build.version.release)"
adb shell "svc power stayon true; input keyevent 224; wm dismiss-keyguard; settings put global window_animation_scale 0; settings put global hide_error_dialogs 1"
T=240 adb install -r -g "$APK" | tail -1; adb logcat -c
foco() { adb shell dumpsys window | grep -m1 mCurrentFocus | grep -o "u0 [^}]*"; }
paso() { sleep ${2:-4}; adb exec-out screencap -p > $SAL/$1.png; f=$(foco); case "$f" in *$P*) d=DENTRO;; *) d=FUERA;; esac; echo "PASO $V $1: $d pid=$(adb shell pidof $P | tr -d '\r')"; }
# Toca lo que tenga ese texto o esa etiqueta
toca() { adb exec-out uiautomator dump /dev/tty 2>/dev/null | python3 -c "
import re,sys,html
t=sys.argv[1]; s=sys.stdin.read()
L=[m for m in re.findall(r'<node [^>]*>',s) if any(html.unescape(x).split(',')[0].strip()==t for x in re.findall(r'(?:text|content-desc)=\"([^\"]*)\"',m))]
if not L: print('no'); sys.exit()
a=list(map(int,re.findall(r'\d+',re.search(r'bounds=\"([^\"]*)\"',L[-1]).group(1)))); print((a[0]+a[2])//2,(a[1]+a[3])//2)" "$1" > /tmp/xy; read x y < /tmp/xy; [ "${x:-no}" = no ] && { case "$1" in Aprender) x=324;; Colección) x=540;; Jugar) x=972;; *) echo "  (no encuentro «$1»)"; return;; esac; y=2265; echo "  (toco «$1» por su sitio en la barra)"; }; adb shell input tap $x $y; }
atras() { adb shell input keyevent 4; }
adb shell am start -W -n $P/.MainActivity | grep -E "Status|TotalTime"
paso 01-abierta 12
atras; paso 02-atras-cierra-la-bienvenida
for t in Jugar Aprender Colección; do toca $t; paso "03-$t" 6; atras; paso "04-atras-de-$t"; done
adb shell "am start -a android.intent.action.VIEW -d 'https://pokedoc.es/carta/sv06-187' $P" > /dev/null; paso 05-carta 9
atras; paso 06-atras-de-la-carta
toca Colección; sleep 5; toca Buscar; paso 07-buscar 5; atras; paso 08-atras-de-buscar
atras; paso 09-atras-otra-vez; atras; paso 10-y-otra
adb shell am start -W -n $P/.MainActivity | grep -E "Status|LaunchState"; paso 11-volver-a-abrir 6
echo "FALLOS $V:"; adb logcat -d | grep -E "FATAL|E AndroidRuntime|ANR in $P|ReactNativeJS: .*(Error|error)" | cut -c1-260 | head -20
python3 -m pip install -q --break-system-packages pillow > /dev/null 2>&1; python3 - $SAL $V <<'PY'
import sys,glob,os,io,base64
from PIL import Image
for f in sorted(glob.glob(sys.argv[1]+'/*.png')):
    try: i=Image.open(f).convert('RGB'); i.thumbnail((400,1000)); o=io.BytesIO(); i.save(o,'JPEG',quality=60)
    except Exception as e: print('sin foto',f,e); continue
    t=base64.b64encode(o.getvalue()).decode(); print('FOTO>%s-%s.jpg'%(sys.argv[2],os.path.basename(f)[:-4]))
    for k in range(0,len(t),3000): print('B64>'+t[k:k+3000])
print('FIN-FOTOS')
PY
adb emu kill > /dev/null; sleep 5; kill -9 $E 2>/dev/null; true
