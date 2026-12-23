#!/usr/bin/env bash
# Puts the built cabin on this laptop's private addresses: itself, and the tailnet (so the phone can open it).
#   studies/cabin/serve.sh          start, or restart, it
#   studies/cabin/serve.sh stop     stop it
#   studies/cabin/serve.sh build    build it again first, then start
# Nothing here is public: it listens on 127.0.0.1 and on the tailnet address, and nowhere else.
set -euo pipefail
here="$(cd "$(dirname "$0")/../.." && pwd)"; port="${PORT:-4471}"; pids="$here/.astro/cabin-serve.pids"; mkdir -p "$here/.astro"
stop() { if [ -f "$pids" ]; then while read -r p; do if tr '\0' ' ' < "/proc/$p/cmdline" 2>/dev/null | grep -q "http.server $port "; then kill "$p"; fi; done < "$pids"; rm -f "$pids"; sleep 0.5; fi; }
case "${1:-}" in
  stop) stop; echo "stopped"; exit 0 ;;
  build) (cd "$here" && EVENING_CACHE="$here/.astro/evening-cache" WORKSHOP_DEV_PAGES=1 npx astro build --outDir "$here/dist") ;;
esac
[ -f "$here/dist/dev/cabin/index.html" ] || { echo "no build yet: run  $0 build"; exit 1; }
stop
for ip in 127.0.0.1 $(tailscale ip -4 2>/dev/null | head -1); do
  setsid nohup python3 -I -m http.server "$port" --bind "$ip" --directory "$here/dist" >/dev/null 2>&1 < /dev/null &
  echo $! >> "$pids"; echo "http://$ip:$port/dev/cabin/"
done
