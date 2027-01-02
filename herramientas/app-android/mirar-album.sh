#!/bin/bash
# Pone una foto de la galería en un álbum, en un Android $2. Las fotos salen en el registro, en base64.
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
# Toca lo primero que contenga ese texto o esa etiqueta.
toca() { adb exec-out uiautomator dump /dev/tty 2>/dev/null > /tmp/v.xml; python3 - "$1" > /tmp/xy <<'PY'
import re,sys,html
s=open('/tmp/v.xml',errors='replace').read()
L=[m for m in re.findall(r'<node [^>]*>',s) if any(sys.argv[1] in html.unescape(x) for x in re.findall(r'(?:text|content-desc)="([^"]*)"',m))]
if not L: print('no'); sys.exit()
a=list(map(int,re.findall(r'\d+',re.search(r'bounds="([^"]*)"',L[0]).group(1)))); print((a[0]+a[2])//2,(a[1]+a[3])//2)
PY
read x y < /tmp/xy; [ "${x:-no}" = no ] && { echo "PASO no encuentro «$1»"; return 1; }; adb shell input tap $x $y; }
sed -i "s#/home/user/pingu#$PWD/web#g" herramientas/app-ios/*.mjs; node herramientas/app-ios/falsa-base.mjs > /tmp/base.log 2>&1 & sleep 2
adb reverse tcp:8899 tcp:8899
python3 -m pip install -q --break-system-packages pillow > /dev/null 2>&1; python3 - <<'PY'
# Como la hace un móvil de pie: los píxeles tumbados y la orientación en sus datos. Bien puesta, el rojo queda ARRIBA.
from PIL import Image
i=Image.effect_noise((3024,4032),40).convert('RGB'); i.paste((200,40,40),(0,0,3024,900)); i.paste((40,90,200),(0,900,1200,2400))
e=Image.Exif(); e[0x0112]=6; i.transpose(Image.ROTATE_90).save('/tmp/foto.jpg',quality=92,exif=e)
PY
adb push /tmp/foto.jpg /sdcard/Pictures/foto.jpg | tail -1; adb shell am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file:///sdcard/Pictures/foto.jpg > /dev/null
adb shell pm grant $P android.permission.POST_NOTIFICATIONS
adb shell am start -W -n $P/.MainActivity | grep -E "Status|TotalTime"; paso 01-inicio 14
curl -s -G --data-urlencode 'r=nav:Album|{"id":"a1"}' http://127.0.0.1:8899/abre > /dev/null; paso 02-album 8
toca "Añadir una imagen"; paso 03-hoja 3
toca "Elegir de tus fotos"; paso 04-galeria 6
atras() { adb shell input keyevent 4; }; atras; paso 05-cancelada 3
toca "Elegir de tus fotos"; sleep 6; toca "Photo taken" || toca "foto.jpg"; paso 06-elegida 2; sleep 6; paso 07-cuantos-huecos 1
toca "Colocarla"; paso 08-colocada 7; toca "Listo"; paso 09-lista 5
toca "Compartir la página"; paso 10-compartir 4; toca "Compartir"; paso 11-del-sistema 6; atras; paso 12-de-vuelta 3
grep -a "FOTO\|VENTANA\|CUBO\|ALBUM\|FALLO\|ERROR" /tmp/base.log | cut -c1-240 | sed 's/^/PASO /' | head -40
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
