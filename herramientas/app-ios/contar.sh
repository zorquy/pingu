#!/bin/bash
# Las fotos y los registros, escritos en la salida del trabajo (en base64): se leen con `gh api …/logs`.
cd "$1" || exit 0
for f in *.jpg; do [ -f "$f" ] || continue; sips -s format jpeg -s formatOptions 62 --resampleWidth 420 "$f" --out /tmp/p.jpg > /dev/null; echo "FOTO>$f"; base64 -i /tmp/p.jpg | fold -w 3000 | sed 's/^/B64>/'; done
echo "FIN-FOTOS"; for f in app.log base.log maestro.log; do echo "REG>$f"; tail -120 "$f" 2>/dev/null | cut -c1-300 | sed 's/^/R>/'; done
for f in PokeDoc*.ips PokeDoc*.crash; do [ -f "$f" ] && { echo "REG>$f"; head -c 6000 "$f" | sed 's/^/R>/'; }; done; true
