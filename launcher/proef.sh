#!/usr/bin/env bash
# Rooktest van het computerpakket op dit systeem: maakt een klein pakket met dezelfde indeling als
# planb72-computer.zip, start het met het startbestand dat een gebruiker aanklikt, en kijkt of de site,
# een bestand in stukken en het ophalen van een keuzebestand werken. Eerst ./build.sh.
#   ./proef.sh start-linux.sh | start-mac.command | start-windows.bat
set -euo pipefail
cd "$(dirname "$0")"
start=$1 poort=7399
werk=$(mktemp -d) b="$werk/Plan B72"   # met een spatie, zoals een map op een USB-stick kan heten
mkdir -p "$b/programma" "$b/planb72/data"
cp bundel/* "$b/"; cp dist/planb72-start-* "$b/programma/"
echo '<!doctype html><title>PlanB72</title>proefpagina' > "$b/planb72/index.html"
printf '0123456789' > "$b/planb72/data/proef.bin"
# Een echt keuzebestand met de kleinste kaart (Liechtenstein, overzicht).
bron=${PB72_BRON:-https://planb72.bram-664.workers.dev}
bytes=$(curl -sfI "$bron/data/li-z9.pmtiles" | tr -d '\r' | awk 'tolower($1)=="content-length:"{print $2}')
cat > "$b/planb72-pakketten.json" <<J
{"formaat":"planb72-pakketten","versie":1,"gemaakt":"2026-12-27","bron":"$bron","keuze":"","blokken":[],"bytes":$bytes,
 "bestanden":[{"pad":"data/li-z9.pmtiles","url":"$bron/data/li-z9.pmtiles","bytes":$bytes,"sha256":null}]}
J
if [[ $start == *.bat ]]; then
  (cd "$b" && MSYS_NO_PATHCONV=1 cmd /c "$start" --geen-browser --poort $poort) > "$werk/log" 2>&1 &
else
  chmod +x "$b/$start"
  "$b/$start" --geen-browser --poort $poort > "$werk/log" 2>&1 &
fi
pid=$!
trap 'kill $pid 2>/dev/null || true; cat "$werk/log"' EXIT
adres="http://127.0.0.1:$poort"
for _ in $(seq 60); do curl -sf "$adres/" -o /dev/null && break; sleep 1; done
curl -sf "$adres/" | grep -q proefpagina
[[ $(curl -sf -H 'Range: bytes=2-4' "$adres/data/proef.bin") == 234 ]]
curl -sf "$adres/data/aanwezig.json" | grep -q "\"li-z9.pmtiles\":$bytes"
echo "In orde: $start op $(uname -sm)"
