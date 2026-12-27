#!/bin/sh
# Start PlanB72 op Linux, Raspberry Pi en FreeBSD: kiest zelf het juiste programma.
map=$(cd "$(dirname "$0")" && pwd)
case "$(uname -s)" in FreeBSD) os=freebsd ;; *) os=linux ;; esac
case "$(uname -m)" in
  x86_64|amd64) arch=amd64 ;;
  aarch64|arm64) arch=arm64 ;;
  armv6*|armv7*|armv8l|armhf) arch=arm ;;
  i386|i486|i586|i686) arch=386 ;;
  riscv64) arch=riscv64 ;;
  *) echo "Geen programma voor dit systeem ($(uname -m)). / No launcher for this system."; exit 1 ;;
esac
# Een 64-bits kern met een 32-bits systeem (vaak op een Raspberry Pi) heeft het 32-bits programma nodig.
if [ "$arch" = arm64 ] && [ "$(getconf LONG_BIT 2>/dev/null)" = 32 ]; then arch=arm; fi
prog="$map/programma/planb72-start-$os-$arch"
[ -f "$prog" ] || { echo "Niet gevonden / not found: $prog"; exit 1; }
chmod +x "$prog" 2>/dev/null
# Een USB-stick kan ingesteld zijn zonder uitvoerrechten: draai dan een kopie uit een tijdelijke map.
if ! "$prog" --help >/dev/null 2>&1; then
  tijdelijk=$(mktemp -d) && cp "$prog" "$tijdelijk/planb72-start" && chmod +x "$tijdelijk/planb72-start" && prog="$tijdelijk/planb72-start"
fi
exec "$prog" --map "$map/planb72" "$@"
