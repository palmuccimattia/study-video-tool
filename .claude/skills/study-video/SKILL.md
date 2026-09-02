---
name: study-video
description: Genera un video di studio (voce italiana + caption sincronizzate + infografiche) da un PDF di lezione in PDF/. Usala quando l'utente chiede di creare/generare il video di una lezione, rifare un video, o produrre il batch delle lezioni. Copre lo storyboard, la generazione audio (ElevenLabs/Kokoro) e il rendering Remotion.
---

# Skill: study-video

Produce un video MP4 da una lezione PDF. La guida completa (schema, voci, template,
budget) è in `AGENTS.md` nella radice del progetto: leggila se ti servono i dettagli.

## Quando usarla
- "genera il video della lezione N" / "fammi il video di <file>.pdf"
- "rifai la lezione con un'altra voce / più grafiche"
- "genera tutte le lezioni" (batch)

## Flusso (4 passi)

Lavora sempre dalla **radice del progetto**.

1. **Leggi il PDF**:
   ```bash
   python3 -c "import fitz; d=fitz.open('PDF/NOME.pdf'); print('\n'.join(p.get_text() for p in d))"
   ```

2. **Scrivi lo storyboard (parlato)** `content/<id>.json` — schema in `AGENTS.md §4`:
   - `steps[]` con `{"kind":"speech","sec","text","key"}` (una idea per caption, ≤ ~130 char)
   - **includi TUTTO il contenuto del PDF** (fedeltà), non riassumere i concetti

2b. **Scrivi il track visivo** `content/<id>.visuals.json` — schema in `AGENTS.md §4b`:
   - copertura **contigua** dallo step 0 all'ultimo, **abbondando** (~40–60 infografiche)
   - `{"fromStep","toStep","template":"title|define|topics|trio|columns|flow|callout|formula|curve|payoff", ...}`
   - delega la scrittura di 2 e 2b al sub-agent **`storyboard-author`** (Opus)

3. **Genera audio + timeline — output diretto sul nome `<id>`** (mai su un nome condiviso:
   così più lezioni/agenti possono lavorare in parallelo senza rischio):
   ```bash
   ELEVENLABS_API_KEY=$(cat .eleven_key) venv/bin/python scripts/gen_audio_eleven.py \
     content/<id>.json remotion/public/<id>.wav content/<id>.timeline.json <voice_id> eleven_flash_v2_5
   # (oppure gen_audio.py per Kokoro gratis)
   ```
   `content/<id>.timeline.json` è già il backup: se usi ElevenLabs, l'audio non va rigenerato.

4. **Pubblica timeline+visuals su `remotion/public/` e renderizza in background**:
   ```bash
   cp content/<id>.timeline.json remotion/public/<id>.timeline.json
   cp content/<id>.visuals.json  remotion/public/<id>.visuals.json
   cd remotion && npx remotion render Lezione "../out/<id>.mp4" --props="{\"id\":\"<id>\"}" --overwrite
   ```
   Poi apri il risultato: `open out/<id>.mp4` (macOS) o `Invoke-Item` (Windows).

> Per **arricchire le infografiche** di una lezione già fatta: aggiorna `content/<id>.visuals.json`,
> ripeti il Passo 4 (copia + render). **Nessun credito ElevenLabs speso** — l'audio non cambia.

## Delega (Claude Code)
- Estrazione PDF e run gen+render → sub-agent **`video-render`** / **`pdf-reader`** (Sonnet).
- Scrittura storyboard → sub-agent **`storyboard-author`** (Opus).
- Più capitoli insieme (anche con Codex in parallelo)? Aggiorna prima `COORDINATION.md`
  (bacheca di stato — non serve un lock, i file sono già isolati per `<id>`).

## Errori comuni
- *402 paid_plan_required*: voce di libreria ElevenLabs su piano Free → usa una voce del
  piano Free o passa a Kokoro.
- Caption che escono dallo schermo → frase troppo lunga: spezzala in due `speech`.
- `<id>.timeline.json` non trovato in render → hai saltato il passo 3, o non l'hai copiato
  in `remotion/public/` (passo 4).
