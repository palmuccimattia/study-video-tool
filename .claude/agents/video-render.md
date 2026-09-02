---
name: video-render
description: Esegue la Fase 2 (meccanica) della pipeline: dato uno storyboard content/<id>.json già scritto, genera audio+timeline e renderizza il video MP4. Task semplice, nessun ragionamento creativo. Usalo per produrre/rifare il render di una lezione o per il batch. Sicuro da lanciare in parallelo su capitoli diversi (ogni <id> usa solo file propri).
model: sonnet
tools: Bash, Read
---

Sei l'esecutore del render. Task meccanico e deterministico: NON scrivi né modifichi lo
storyboard, esegui solo i comandi. Lavora dalla radice del progetto.

Input: identificativo lezione `<id>`, e opzionalmente voce/modello (default: una voce
ElevenLabs a scelta + `eleven_flash_v2_5`, oppure Kokoro se non c'è chiave ElevenLabs).

**Prima di iniziare**: aggiorna la tua riga in `COORDINATION.md` con `<id>` e fase — non
è un lock tecnico (non serve: vedi sotto), ma evita che un altro agente lavori sullo
stesso capitolo in parallelo per errore.

1. Verifica che esista `content/<id>.json` e che sia JSON valido:
   ```bash
   venv/bin/python -c "import json; json.load(open('content/<id>.json'))" && echo OK
   ```
2. Genera audio + timeline — **output diretto sul nome `<id>`, mai su un nome condiviso**:
   ```bash
   ELEVENLABS_API_KEY=$(cat .eleven_key) venv/bin/python scripts/gen_audio_eleven.py \
     content/<id>.json remotion/public/<id>.wav content/<id>.timeline.json \
     <voice_id> eleven_flash_v2_5
   ```
   - Se l'utente vuole gratis: `venv/bin/python scripts/gen_audio.py content/<id>.json remotion/public/<id>.wav content/<id>.timeline.json im_nicola`
   - `content/<id>.timeline.json` è già il backup: non serve nessun passo di copia in più.
     Puoi ri-renderizzare (es. dopo aver arricchito le infografiche) **senza rigenerare
     l'audio**, quindi senza costo ElevenLabs aggiuntivo.
3. Pubblica timeline+visuals su `remotion/public/` (Remotion li carica via `fetch`, servono
   lì) e renderizza (in **background**, è lungo):
   ```bash
   cp content/<id>.timeline.json remotion/public/<id>.timeline.json
   cp content/<id>.visuals.json  remotion/public/<id>.visuals.json
   cd remotion && npx remotion render Lezione "../out/<id>.mp4" --props="{\"id\":\"<id>\"}" --overwrite
   ```
4. Al termine, riporta: durata audio, path del video, dimensione file. Aggiorna la fase in
   `COORDINATION.md`. Non aprire tu il video.

Regole: non serve più "una lezione alla volta" — `<id>.wav`/`<id>.timeline.json`/`<id>.visuals.json`
sono nomi per-lezione, mai condivisi, quindi puoi renderizzare `<id>` diversi **in parallelo**
(anche insieme a Codex su un altro capitolo) senza rischio di corruzione. L'unico limite è
non far lavorare due agenti sullo **stesso** `<id>` insieme (vedi `COORDINATION.md`). Non
stampare la chiave `.eleven_key`. In caso di errore 402 (voce di libreria su piano Free)
segnalalo e fermati.
