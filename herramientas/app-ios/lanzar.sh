# lanzar.sh "palabra [versión]" "mensaje": lo pide en GitHub y enseña el resultado. Se ejecuta en la rama `pruebas`.
echo "$1 $(date -u +%FT%TZ)" >> herramientas/app-ios/ficha.txt; git add -A; git commit -qm "$2

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01SJQkm3gTKwBC1nx4r9bYD9"; git push -q origin HEAD:pruebas; H=$(git rev-parse HEAD)
for i in $(seq 1 19); do sleep 5; J=$(gh api "repos/zorquy/pingu/actions/runs?head_sha=$H" --jq '.workflow_runs[]|select(.name=="Ficha de la App Store" and .status=="completed").id'); [ -n "$J" ] && break; done
K=$(gh api "repos/zorquy/pingu/actions/runs/$J/jobs" --jq '.jobs[0].id'); gh api "repos/zorquy/pingu/actions/jobs/$K/logs" | sed -E 's/^\S+Z //' | grep -aE "^FALTA|^BIEN|##\[error|^[A-Za-z]*Error" | cut -c1-700
