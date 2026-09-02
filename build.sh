#!/usr/bin/env bash
# Study Video Tool — build di un video da uno storyboard (macOS/Linux).
# Uso:  ./build.sh                                    (usa content/example.json, voce Kokoro if_sara)
#       ./build.sh content/cap01.json                  (altro storyboard)
#       ./build.sh content/cap01.json im_nicola         (voce maschile)
#       ./build.sh content/cap01.json im_nicola out/cap01.mp4
set -euo pipefail
cd "$(dirname "$0")"

STORYBOARD="${1:-content/example.json}"
VOICE="${2:-if_sara}"
ID="$(basename "$STORYBOARD" .json)"
OUT="${3:-out/$ID.mp4}"

echo "==> 1/3  Genero audio + timeline (Kokoro) — output diretto su $ID..."
./venv/bin/python scripts/gen_audio.py \
  "$STORYBOARD" \
  "remotion/public/$ID.wav" \
  "content/$ID.timeline.json" \
  "$VOICE"

VISUALS="content/$ID.visuals.json"
echo "==> 2/3  Pubblico timeline+visuals su remotion/public/..."
cp "content/$ID.timeline.json" "remotion/public/$ID.timeline.json"
if [ -f "$VISUALS" ]; then
  cp "$VISUALS" "remotion/public/$ID.visuals.json"
fi

echo "==> 3/3  Renderizzo il video (Remotion)..."
(cd remotion && npx remotion render Lezione "../$OUT" --props="{\"id\":\"$ID\"}" --overwrite)

echo "==> Fatto: $OUT"
