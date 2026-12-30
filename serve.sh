#!/usr/bin/env bash
# Static server bound to 0.0.0.0 so it is reachable over Tailscale.
# Usage: ./serve.sh [port], default 8000. Use a different port per worktree.
# Open http://<tailscale-hostname>:<port>/ on your phone.
exec python3 -m http.server "${1:-8000}" --bind 0.0.0.0 --directory "$(dirname "$0")/docs"
