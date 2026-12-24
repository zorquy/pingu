# ui.sh → lo que hay en la pantalla del emulador, en texto con su sitio
A=/opt/android-sdk/platform-tools/adb; timeout 60 $A shell 'rm -f /data/local/tmp/ui.xml; uiautomator dump /data/local/tmp/ui.xml' >/dev/null 2>&1; timeout 10 $A shell cat /data/local/tmp/ui.xml | grep -oE '<node [^>]*' | python3 -c "
import sys,re
v=set()
for l in sys.stdin:
    g=lambda k:(re.search(k+'=\"([^\"]*)\"',l) or [0,''])[1]
    t=g('content-desc') or g('text'); b=g('bounds')
    if t and (t,b) not in v: v.add((t,b)); print(b,t[:70])
" | head -${1:-40}
