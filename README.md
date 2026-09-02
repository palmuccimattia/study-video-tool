# Study Video Tool — video di studio automatici da PDF

Trasforma i PDF delle tue lezioni (`PDF/`) in **video** con voce italiana, testo
sincronizzato stile Reels e infografiche animate. Costruito con **ElevenLabs/Kokoro**
(voce) + **Remotion** (video), orchestrato da **Claude Code** (o Codex).

Generico: non contiene contenuti di nessuna materia. Riempi `PDF/`, scrivi lo storyboard
con l'aiuto di un agente Claude, e la pipeline meccanica genera il video.

La guida completa per gli agenti (Claude Code e Codex) è in **`AGENTS.md`**. Qui il minimo
per gli umani.

## Requisiti
- Python 3.11+ e `ffmpeg` nel PATH
- Node.js 18+
- Una chiave ElevenLabs (opzionale — in alternativa usa Kokoro, gratis e locale)

## Setup (una tantum)
```bash
./setup.sh
```
Crea `venv/` con le dipendenze Python e fa `npm install` in `remotion/`.

Se vuoi usare ElevenLabs, crea il file `.eleven_key` con la tua chiave (una riga, `sk_...`):
```bash
echo "sk_xxxxxxxx" > .eleven_key
```

## Generare un video (riepilogo)
Dalla radice del progetto:

```bash
# 1) audio + timeline dallo storyboard — output diretto sul nome della lezione (mai condiviso)
ELEVENLABS_API_KEY=$(cat .eleven_key) venv/bin/python scripts/gen_audio_eleven.py \
  content/example.json remotion/public/example.wav content/example.timeline.json \
  JBFqnCBsd6RMkjVDRZzb eleven_flash_v2_5

# 2) pubblica timeline+visuals su remotion/public/ (Remotion li carica via fetch)
cp content/example.timeline.json remotion/public/example.timeline.json
cp content/example.visuals.json  remotion/public/example.visuals.json

# 3) render del video
cd remotion && npx remotion render Lezione ../out/example.mp4 --props='{"id":"example"}' --overwrite
```

Video finale in `out/example.mp4`. Ogni lezione usa solo file col proprio nome (`<id>.wav`,
`<id>.timeline.json`, `<id>.visuals.json`): puoi renderizzare più lezioni **in parallelo**
senza rischio di corruzione (vedi `COORDINATION.md` per il lavoro multi-agente).

Oppure, con lo script di comodo (Kokoro, gratis):
```bash
./build.sh content/example.json im_nicola
```

## Anteprima interattiva senza render
```bash
cd remotion
npx remotion studio   # apre l'editor Remotion nel browser (props: {"id":"example"})
```

## Voce gratis (senza ElevenLabs)
```bash
venv/bin/python scripts/gen_audio.py content/example.json remotion/public/example.wav content/example.timeline.json im_nicola
```

## Struttura
- `PDF/` — metti qui i PDF delle lezioni da trasformare
- `content/` — storyboard (uno per lezione, `<id>.json` + `<id>.visuals.json`)
- `scripts/` — generatori audio (ElevenLabs / Kokoro / Azure)
- `remotion/src/Video.tsx` — grafica e animazioni (font Bricolage Grotesque, tema bianco/blu)
- `out/` — video renderizzati
- `.claude/` — agenti e skill per generare le lezioni con Claude Code

Per lo schema dello storyboard, le regole di scrittura e la libreria di template
(infografiche), vedi `AGENTS.md`.

## Esempio incluso
`content/example.json` + `content/example.visuals.json` sono un mini-storyboard di
esempio (3 step) già pubblicato anche in `remotion/public/` (`example.timeline.json`,
`example.visuals.json`, e un `example.wav` silenzioso segnaposto): serve solo a verificare
che la pipeline (Remotion + template) funzioni subito dopo il setup, senza dover prima
scrivere una lezione vera — prova con `cd remotion && npx remotion render Lezione ../out/example.mp4 --props='{"id":"example"}'`.
Scrivi la tua prima lezione reale con un `<id>` diverso quando sei pronto (`example`
resta come demo/test di riferimento).
