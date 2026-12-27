#!/bin/sh
# Start PlanB72 op een Mac: kiest zelf het programma voor Apple- of Intel-processors.
map=$(cd "$(dirname "$0")" && pwd)
case "$(uname -m)" in arm64) arch=arm64 ;; *) arch=amd64 ;; esac
prog="$map/programma/planb72-start-mac-$arch"
chmod +x "$prog" 2>/dev/null
exec "$prog" --map "$map/planb72" "$@"
