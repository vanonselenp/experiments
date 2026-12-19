#!/usr/bin/env bash
# Static server bound to 0.0.0.0 so it is reachable over Tailscale.
# Port 8000. Open http://<tailscale-hostname>:8000/ on your phone.
exec python3 -m http.server 8000 --bind 0.0.0.0 --directory "$(dirname "$0")/docs"
