#!/usr/bin/env bash
# Bouwt de PlanB72-startprogramma's voor alle ondersteunde platforms naar dist/.
set -euo pipefail
cd "$(dirname "$0")"
rm -rf dist
mkdir -p dist

# doel-OS/arch -> bestandsnaam. "arm6" is GOARCH=arm met GOARM=6: alle Raspberry Pi's met een
# 32-bits systeem, ook de eerste modellen en de Zero.
doelen=(
  "linux amd64 planb72-start-linux-amd64"
  "linux arm64 planb72-start-linux-arm64"
  "linux arm6 planb72-start-linux-arm"
  "linux 386 planb72-start-linux-386"
  "linux riscv64 planb72-start-linux-riscv64"
  "freebsd amd64 planb72-start-freebsd-amd64"
  "darwin amd64 planb72-start-mac-amd64"
  "darwin arm64 planb72-start-mac-arm64"
  "windows amd64 planb72-start-windows-amd64.exe"
  "windows 386 planb72-start-windows-386.exe"
  "windows arm64 planb72-start-windows-arm64.exe"
)

for d in "${doelen[@]}"; do
  read -r goos goarch naam <<<"$d"
  echo "Bouwen: $naam"
  goarm=
  if [[ $goarch == arm6 ]]; then goarch=arm goarm=6; fi
  CGO_ENABLED=0 GOOS="$goos" GOARCH="$goarch" GOARM="$goarm" \
    go build -trimpath -ldflags "-s -w" -o "dist/$naam" .
done

echo
echo "Groottes:"
for f in dist/*; do
  bytes=$(wc -c <"$f" | tr -d ' ')
  printf '  %-36s %6.2f MB\n' "$(basename "$f")" "$(echo "$bytes" | awk '{print $1/1048576}')"
done
