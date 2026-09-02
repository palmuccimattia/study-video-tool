# CLAUDE.md — Study Video Tool

Progetto: generare **video di studio** dai PDF delle lezioni (in `PDF/`). Voce italiana +
testo sincronizzato stile Reels + infografiche animate.

Strumento **generico**: non è legato a una materia specifica. Per usarlo su un corso
concreto, copia questa cartella (o duplicala) e riempi `PDF/` con i tuoi file.

## 👉 La guida operativa completa è in `AGENTS.md`

@AGENTS.md

Tutto ciò che serve per generare un video (schema storyboard, comandi, voci, template,
batch) è lì. `AGENTS.md` è **condiviso con Codex**, così Claude e Codex lavorano identici.

---

## Regole specifiche per Claude Code

### Skill
Per generare una lezione usa la skill **`/study-video`** (in `.claude/skills/study-video/`):
guida passo-passo dal PDF al video MP4.

### Modello dei sub-agenti — IMPORTANTE
Delegando lavoro ai sub-agenti (tool `Agent`/`Task`), **usa il modello in base alla difficoltà**:

- **Task SEMPLICI / meccanici → Sonnet** (`model: sonnet`). Esempi: estrarre il testo di un
  PDF, lanciare `gen_audio` + render, rinominare/spostare file, controllare l'output,
  validare un JSON, generare il batch delle lezioni già scritte.
- **Task COMPLESSI → Opus** (o modello ereditato). Solo la **scrittura dello storyboard**
  (traduzione/adattamento fedele del PDF + scelta e posizionamento delle infografiche)
  merita Opus, perché incide sulla qualità didattica.

Gli agenti già pronti in `.claude/agents/` rispettano questa policy:
`pdf-reader` (sonnet), `video-render` (sonnet), `storyboard-author` (opus).

### Layout deciso: SPLIT EXPLAINER (con livello visivo denso)
Il video ha l'**infografica sempre in alto** + **sottotitolo sincronizzato in basso**.
Per lezione ci sono **due file autoriali**: `content/<id>.json` (parlato → audio) e
`content/<id>.visuals.json` (infografiche, agganciate agli indici di step, **nessun audio**).
Criterio: **abbondare** con le infografiche (~una ogni 2 frasi, 40–60 per lezione). Dettagli in `AGENTS.md §4/4b`.

### Note pratiche
- **Niente più file condivisi**: audio, timeline e visuals si chiamano sempre `<id>.wav`,
  `<id>.timeline.json`, `<id>.visuals.json` (mai `audio.wav`/`timeline.json` generici). Il
  vecchio schema StudioRisk con nomi condivisi sovrascritti a ogni render causava corse
  critiche tra agenti (è successo davvero: audio sbagliato per sovrascrittura in corsa) —
  con nomi per-lezione questo non può più succedere, e più lezioni si possono renderizzare
  **in parallelo** (verificato).
- Genera audio direttamente su `remotion/public/<id>.wav` + `content/<id>.timeline.json`
  (quest'ultimo è già il backup: nessun passo extra). Prima del render copia entrambi anche
  in `remotion/public/` (Remotion li carica via `fetch`, vedi `AGENTS.md §3 Passo D`), poi
  `npx remotion render Lezione ../out/<id>.mp4 --props="{\"id\":\"<id>\"}"`.
- Le infografiche NON rigenerano l'audio: puoi arricchirle e ri-renderizzare a costo zero.
- I render sono lunghi (~30k frame per lezioni lunghe): lanciali **in background**.
- Lavori con Codex in parallelo su capitoli diversi? Aggiorna `COORDINATION.md` (bacheca di
  stato per evitare doppioni, **non** un lock — non serve più).
- Non stampare né committare il contenuto di `.eleven_key`.
