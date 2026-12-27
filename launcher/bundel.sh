#!/usr/bin/env bash
# Maakt dist/planb72-computer.zip: de gebouwde site, alle startprogramma's en een startbestand per systeem.
# Eerst ./build.sh, en in site/ npm run build. Met --upload naar R2 (programma/planb72-computer.zip).
set -euo pipefail
cd "$(dirname "$0")"
[[ -f ../site/dist/index.html ]] || { echo "Bouw eerst de site: cd site && npm run build"; exit 1; }
werk=$(mktemp -d)
trap 'rm -rf "$werk"' EXIT
b="$werk/PlanB72"
mkdir -p "$b/programma" "$b/planb72"
cp bundel/* "$b/"
cp dist/planb72-start-* "$b/programma/"
# De beheeromgeving en de bijdragen horen alleen online.
rsync -a --exclude beheer --exclude bijdragen --exclude '*.map' ../site/dist/ "$b/planb72/"
rm -f dist/planb72-computer.zip
(cd "$werk" && zip -qr -X planb72-computer.zip PlanB72)
mv "$werk/planb72-computer.zip" dist/
ls -lh dist/planb72-computer.zip | awk '{print $5, $9}'
if [[ "${1:-}" == --upload ]]; then
  cd ../site && npx wrangler r2 object put planb72-pakketten/programma/planb72-computer.zip --file ../launcher/dist/planb72-computer.zip --remote
fi
