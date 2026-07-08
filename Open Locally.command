#!/bin/bash
# Open the Multiverse Papers site locally — double-click to launch.
# Serves THIS folder over a local HTTP server (required: the site uses ES
# modules, which browsers refuse to load from file://) and opens your browser.
# Close this Terminal window (or press Ctrl-C) to stop the server.

# Serve the folder this script lives in.
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if [ ! -f "$DIR/index.html" ]; then
  echo "Could not find index.html next to this script at: $DIR"
  echo
  read -n 1 -s -r -p "Press any key to close."
  exit 1
fi

# Find a Python 3 interpreter.
PY="$(command -v python3 || command -v python)"
if [ -z "$PY" ]; then
  echo "Python 3 is required but was not found."
  echo "Install it from https://www.python.org/downloads/ then try again."
  echo
  read -n 1 -s -r -p "Press any key to close."
  exit 1
fi

# Pick the first free port from a short list.
PORT=""
for p in 8800 8801 8802 8803 8804 8805; do
  if ! (exec 3<>"/dev/tcp/127.0.0.1/$p") 2>/dev/null; then
    PORT="$p"; break
  fi
  exec 3>&- 2>/dev/null
done
[ -z "$PORT" ] && PORT=8800
URL="http://localhost:$PORT/index.html"

cd "$DIR" || exit 1

echo "┌──────────────────────────────────────────────┐"
echo "│   The Multiverse Papers                        │"
echo "└──────────────────────────────────────────────┘"
echo
echo "Serving:  $DIR"
echo "Address:  $URL"
echo
echo "Your browser will open in a moment."
echo "Leave this window open while you read."
echo "To stop:  close this window, or press Ctrl-C."
echo

# Start the server in the background, then open the browser once it responds.
"$PY" -m http.server "$PORT" --bind 127.0.0.1 >/dev/null 2>&1 &
SERVER_PID=$!
cleanup() { kill "$SERVER_PID" 2>/dev/null; }
trap cleanup EXIT INT TERM

for _ in $(seq 1 50); do
  if (exec 3<>"/dev/tcp/127.0.0.1/$PORT") 2>/dev/null; then
    exec 3>&- 2>/dev/null
    break
  fi
  sleep 0.1
done
open "$URL" 2>/dev/null || echo "Open your browser to: $URL"

wait "$SERVER_PID"
