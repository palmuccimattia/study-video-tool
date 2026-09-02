#!/usr/bin/env bash
# Setup una tantum: crea il venv Python e installa le dipendenze Node.
set -euo pipefail
cd "$(dirname "$0")"

if ! command -v ffmpeg >/dev/null 2>&1; then
  echo "ATTENZIONE: ffmpeg non trovato nel PATH. Installalo (es. 'brew install ffmpeg')." >&2
fi

echo "==> Creo venv Python..."
python3 -m venv venv
./venv/bin/pip install --upgrade pip
./venv/bin/pip install -r scripts/requirements.txt

echo "==> Installo dipendenze Remotion (npm)..."
(cd remotion && npm install)

echo "==> Fatto. Prova la pipeline:"
echo "    ./build.sh content/example.json im_nicola out/example.mp4"
