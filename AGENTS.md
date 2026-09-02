# Study Video Tool — guida operativa (per agenti)

Questo documento è la **fonte unica** su come generare video di studio a partire da PDF
di lezione. È scritto per essere usato **sia da Claude Code sia da Codex** (o qualunque
altro agente): i comandi sono shell standard, la logica è deterministica.

> Se sei Claude Code, leggi anche `CLAUDE.md` (aggiunge la policy sui sub-agenti e la skill).
> Se sei Codex, questo file (`AGENTS.md`) è tutto ciò che ti serve.

Questo è uno **strumento generico**: non è legato a nessuna materia. Metti qualunque PDF
di lezione in `PDF/` e la pipeline produce un video MP4 — funziona per matematica finanziaria
come per biologia o storia.

---

## 1. Cosa fa il progetto

Trasforma una **lezione PDF** (in `PDF/`) in un **video MP4** in cui:
- una **voce italiana** legge il contenuto (ElevenLabs, oppure Kokoro gratis in locale);
- le **parole compaiono sincronizzate** con la voce, stile Reels (parola-chiave evidenziata);
- ogni tanto entra una **infografica** animata (schema, formula, grafico) nei punti decisi.

Risultato: non solo appunti da leggere, ma **audio da ascoltare** per studiare più in fretta
(in auto, mentre cammini, in sottofondo) con il rinforzo visivo di un video quando serve.

### Layout: SPLIT EXPLAINER
Il video è diviso in due zone fisse (nessuna infografica aggiunge audio):
- **Alto (~72%)** = *visual stage*: un'infografica **sempre** presente, che cambia in continuo.
- **Basso (~28%)** = *sottotitolo* sincronizzato parola-per-parola con la voce.

Ci sono quindi **DUE artefatti autoriali** per lezione:
1. **`content/<id>.json`** — lo **storyboard** = il parlato (genera audio + timeline).
2. **`content/<id>.visuals.json`** — il **track visivo** = le infografiche della zona alta,
   agganciate agli **indici di step** dello storyboard (nessun audio nuovo → si può
   arricchire quanto si vuole senza rigenerare la voce).

`<id>` è un nome libero per la lezione (es. `lez01`, `cap3`, `intro`): usa lo stesso `<id>`
per tutti i file di quella lezione.

Pipeline in **due fasi nette** (per non sprecare token/crediti):

```
FASE 1 — PIANIFICAZIONE (intelligente, una volta per lezione)
  PDF  ->  <id>.json (parlato)  +  <id>.visuals.json (infografiche dense)

FASE 2 — RENDER (deterministica, zero ragionamento)
  <id>.json -> Kokoro/ElevenLabs -> audio.wav + timeline.json
  timeline.json + visuals.json -> Remotion -> video.mp4
```

L'agente scrive lo storyboard E il track visivo (Fase 1). La Fase 2 è meccanica.

> **CRITERIO INFOGRAFICHE (deciso): abbondare.** Una visual per *ogni concetto*
> (~una ogni 2 frasi, ~40–60 per lezione), non una per sezione. Vedi §4.

---

## 2. Mappa dei file

```
study-video-tool/
├─ PDF/                    # lezioni sorgente (i tuoi PDF, un file per lezione)
├─ AGENTS.md               # QUESTO file (guida condivisa Claude/Codex)
├─ CLAUDE.md               # extra per Claude Code (importa AGENTS.md)
├─ .claude/skills/study-video/  # skill Claude Code
├─ .claude/agents/         # definizioni sub-agenti
├─ COORDINATION.md         # bacheca di stato per lavoro multi-agente (Claude ↔ Codex), per capitolo
├─ content/                # per lezione: <id>.json (parlato) + <id>.visuals.json (infografiche)
│                          #   + <id>.timeline.json = backup timeline (rigenerabile, non a pagamento)
├─ scripts/
│  ├─ requirements.txt     # dipendenze Python (vedi setup.sh)
│  ├─ gen_audio_eleven.py  # TTS ElevenLabs (timestamp ESATTI per parola, a pagamento)
│  ├─ gen_audio.py         # TTS Kokoro locale (gratis, timestamp stimati)
│  ├─ gen_audio_azure.py   # TTS Azure (alternativa)
│  └─ tts_setup.py         # setup espeak per Kokoro
├─ remotion/
│  ├─ src/Video.tsx        # composizione SPLIT: visual stage (alto) + sottotitolo (basso)
│  ├─ src/Root.tsx         # calculateMetadata carica <id>.timeline/visuals.json via fetch(staticFile)
│  └─ public/
│     ├─ <id>.wav              # audio della lezione (nome per-lezione, mai condiviso)
│     ├─ <id>.timeline.json    # copia di content/<id>.timeline.json (serve a Remotio, via fetch)
│     └─ <id>.visuals.json     # copia di content/<id>.visuals.json
├─ out/                    # video finali: <id>.mp4
├─ setup.sh                # crea venv Python + installa deps + npm install (una tantum)
├─ build.sh / build.ps1    # scorciatoia: storyboard -> audio -> render (mac/linux / windows)
└─ .eleven_key             # ELEVENLABS_API_KEY, una riga (NON committare — vedi .gitignore)
```

**Niente più file condivisi**: `<id>.wav`, `<id>.timeline.json`, `<id>.visuals.json` sono
sempre nominati per lezione. Lezioni diverse non si toccano mai a vicenda — puoi lavorare
(e renderizzare) più lezioni in parallelo. Il video finale va comunque sempre in
`out/<id>.mp4`.

---

## 3. Come si genera un video (procedura completa)

Tutti i comandi si lanciano dalla **radice del progetto**. Su macOS/Linux si usa
`venv/bin/python`; su Windows `venv\Scripts\python.exe` (vedi `build.ps1`).

### Passo 0 — Setup (una tantum)
```bash
./setup.sh
```
Crea `venv/` con le dipendenze Python (`scripts/requirements.txt`) e fa `npm install`
dentro `remotion/`. Richiede `ffmpeg` nel PATH.

### Passo A — Leggi il PDF della lezione
```bash
python3 -c "import fitz; d=fitz.open('PDF/NOME_LEZIONE.pdf'); print('\n'.join(p.get_text() for p in d))"
```
(`fitz` = PyMuPDF, va installato anche nel Python di sistema oppure nel venv del progetto.)

### Passo B — Scrivi lo storyboard (parlato)  →  `content/<id>.json`
Vedi §4 per schema e regole del parlato.

### Passo B2 — Scrivi il track visivo (infografiche)  →  `content/<id>.visuals.json`
Una infografica per ogni concetto, agganciata agli **indici di step** dello storyboard.
Vedi §4 per schema, criterio e template. È qui che si "abbonda".

### Passo C — Genera audio + timeline (output diretto sul nome `<id>`, MAI su un nome condiviso)
ElevenLabs (voce pro, sync esatto — serve un piano a pagamento per le voci italiane):
```bash
ELEVENLABS_API_KEY=$(cat .eleven_key) venv/bin/python scripts/gen_audio_eleven.py \
  content/<id>.json remotion/public/<id>.wav content/<id>.timeline.json \
  <voice_id> eleven_flash_v2_5
```
Oppure Kokoro (gratis, locale, illimitato):
```bash
venv/bin/python scripts/gen_audio.py \
  content/<id>.json remotion/public/<id>.wav content/<id>.timeline.json im_nicola
```
`content/<id>.timeline.json` **è** il backup (non serve più copiarlo altrove dopo): puoi
arricchire le infografiche e ri-renderizzare senza rigenerare l'audio (nessun costo extra).

### Passo D — Pubblica timeline+visuals su `remotion/public/` e renderizza
Remotion (sia in Studio che in render) carica i dati via `fetch(staticFile(...))`, quindi
servono dentro `remotion/public/` con lo stesso `<id>`:
```bash
cp content/<id>.timeline.json remotion/public/<id>.timeline.json
cp content/<id>.visuals.json  remotion/public/<id>.visuals.json
cd remotion && npx remotion render Lezione "../out/<id>.mp4" --props="{\"id\":\"<id>\"}" --overwrite
```
Un video di ~16 min = ~30.000 frame → può richiedere fino a ~1 ora su un portatile.
Lancialo **in background**.

**Perché non serve più un lock tra agenti**: `<id>.wav`, `<id>.timeline.json` e
`<id>.visuals.json` sono nomi **per lezione**, mai un nome condiviso come il vecchio
`audio.wav`/`timeline.json`. Due render di lezioni diverse (es. Claude su `cap01`, Codex su
`cap02`) possono girare **in parallelo senza coordinamento tecnico** — non toccano mai gli
stessi file. L'unica cosa da evitare è che due agenti lavorino sullo **stesso** `<id>` insieme:
per quello vedi `COORDINATION.md` (bacheca di stato, non un lock).

---

## 4. Schema dello storyboard (`content/<id>.json`)

```jsonc
{
  "fps": 30,
  "steps": [
    // CAPTION parlata: una frase alla volta
    { "kind": "speech",
      "sec": "Introduzione",           // eyebrow breve (sezione)
      "text": "Questo è un esempio di frase che verrà letta ad alta voce.",
      "key": "esempio" },              // UNA parola presente nel testo, evidenziata

    // INFOGRAFICA: entra sopra la voce, con animazione
    { "kind": "graphic",
      "template": "trio",              // topics | trio | formula | payoff | ...
      "badge": "Schema",
      "title": "Titolo dello schema",
      "say": "Frase opzionale letta a voce mentre la grafica è in scena.",
      "data": { "cards": [["Voce 1","descrizione"],["Voce 2","descrizione"],["Voce 3","descrizione"]] } }
  ]
}
```

### Regole per scrivere lo storyboard (IMPORTANTE per la qualità)
1. **Fedeltà totale**: includi **tutti** i concetti del PDF. Non riassumere via contenuti;
   puoi solo asciugare la forma per adattarla alle caption.
2. **Una idea per caption**, testo **≤ ~130 caratteri** (il font è adattivo fino a ~112, oltre si rimpicciolisce; non superare ~140).
3. **`key`**: una sola parola *saliente* che compaia nel `text` (match per sottostringa, minuscolo).
4. **Formule/simboli/notazioni tecniche**: nella voce vanno **a parole** (es. una formula
   matematica si legge per esteso, non a simboli).
5. **Cadenza grafiche**: una infografica ogni **~6–10 caption**, in punti naturali:
   liste → `topics`, confronti a 3 → `trio`, formule → `formula`, dati quantitativi → `payoff`/`curve`.
6. Ordine = ordine del PDF. `sec` raggruppa (cambia quando cambia argomento).

> Nota: nel modello **split-explainer** lo storyboard è quasi solo `speech`. Gli step
> `graphic` restano possibili ma servono solo quando vuoi una **pausa narrata** su una
> grafica (hanno un `say` che consuma audio). Le infografiche dense stanno nel track visivo.

## 4b. Track visivo (`content/<id>.visuals.json`) — dove si "abbonda"

Ogni voce è un'infografica mostrata nella zona alta, agganciata a un **intervallo di step**
dello storyboard (`fromStep`..`toStep`, inclusivi). I tempi si calcolano dalla timeline.

```jsonc
{
  "visuals": [
    { "fromStep": 10, "toStep": 12, "template": "define",
      "badge": "Definizione", "term": "Termine tecnico",
      "def": "Spiegazione breve del termine, una o due frasi." },

    { "fromStep": 78, "toStep": 81, "template": "formula",
      "badge": "Formula", "title": "Nome della formula",
      "data": { "tokens": [["y = "],["a","blue"],[" x + "],["b","teal"]],
                "legend": [["blue","a — coefficiente angolare"],["teal","b — intercetta"]] } }
  ]
}
```

### CRITERIO (deciso): abbondare, una visual per concetto
Copri **contiguamente** tutta la lezione (dallo step 0 all'ultimo), ~una visual ogni **2–4
step** (~40–60 per lezione). Ad ogni concetto la sua forma:
- nuova sezione → `title` · definizione → `define` · elenco/passi → `topics`
- confronto 2 colonne → `columns` · 2–4 categorie → `trio` · processo → `flow`
- esempio/storia → `callout` (con emoji) · formula testuale semplice → `formula` · **formula
  matematica vera (frazioni, integrali, sommatorie, pedici/apici)** → `latex` · grafico/curva → `payoff`/`curve`

### Libreria template (tutti data-driven — `remotion/src/Video.tsx`, mappa `TEMPLATES`)
| template  | campi (oltre a `badge`,`title`) |
|-----------|----------------------------------|
| `title`   | `eyebrow`, `title`, `sub` (card di sezione a tutto schermo) |
| `define`  | `term`, `def` |
| `topics`  | `data.items: ["...", ...]` (2–8, numerati, a cascata) |
| `trio`    | `data.cards: [["LABEL","desc"], ...]` (2–4) |
| `columns` | `data.cols: [["LABEL","desc"],["LABEL","desc"]]`, `data.note?` |
| `flow`    | `data.steps: ["...", ...]` (processo orizzontale con frecce) |
| `callout` | `icon` (emoji), `text` (esempio/storia) |
| `formula` | `data.tokens: [[testo, colore?], ...]`, `data.legend: [[colore, desc], ...]` — SOLO espressioni semplici a una riga (es. CAPM), reso come testo colorato, NON supporta frazioni/integrali/pedici veri |
| `latex`   | `data.tex: "..."` (una riga) oppure `data.lines: ["...", "...", ...]` (più righe, una derivazione), sintassi **LaTeX vera** renderizzata con KaTeX — usa questo per QUALUNQUE formula non banale (frazioni, `\sum`, `\int`, `\partial`, pedici/apici, matrici, greche). `data.note?` per un commento sotto |
| `curve`   | `data: { shape:"convex"|"up"|"inverted", xlabel, ylabel, note }` (andamento generico) |
| `payoff`  | *(nessun dato: diagramma a "hockey stick"; nato per opzioni finanziarie, riusabile per qualunque soglia/payoff a scaglioni)* |

Colori disponibili per token/legend/accenti: `blue, teal, violet, amber, green, coral`.
Per un template nuovo (specifico della tua materia), aggiungilo alla mappa `TEMPLATES` in
`Video.tsx`: è un componente React che riceve `{v, local, fps}` come tutti gli altri.

### Formule (`latex`) — regola non negoziabile: copia il LaTeX, non ritrascriverlo
Se la fonte è un HTML con formule già in LaTeX (`$...$`, `$$...$$`), il `pdf-reader` le
estrae **verbatim** (vedi il suo agente). Lo `storyboard-author` deve **copiare quella
stringa LaTeX così com'è** dentro `data.tex`/`data.lines`, senza ridigitarla a mano: un
singolo carattere sbagliato in una formula è un errore di contenuto grave (l'utente
studia da questo). Se la fonte è un PDF senza LaTeX, trascrivi la formula in LaTeX
standard con la massima fedeltà e segnalala per una verifica umana.

---

## 5. Voci e modelli

**ElevenLabs** (serve un piano a pagamento per le voci italiane di libreria). Scegli una
voce dal tuo account (`python scripts/gen_audio_eleven.py list`) e mettine l'id qui.
Modelli: `eleven_multilingual_v2` = 1 credito/char (qualità max) · `eleven_flash_v2_5` =
0,5 credito/char (metà costo, ottimo per i batch).

**Kokoro** (locale, gratis, illimitato): voci `im_nicola` (M), `if_sara` (F). Nessun costo,
nessun account. Timestamp delle parole **stimati** (proporzionali alla lunghezza), non esatti
come ElevenLabs.

La chiave ElevenLabs sta in `.eleven_key` (una riga, `sk_...`). **NON committarla** — è
già in `.gitignore`.

---

## 6. Generare tutte le lezioni (batch) — anche in parallelo tra più agenti

Per ogni PDF/capitolo:
1. leggi il testo (Passo A);
2. scrivi `content/<id>.json` + `<id>.visuals.json` (Passo B/B2, §4);
3. genera audio `gen_audio_eleven.py content/<id>.json remotion/public/<id>.wav content/<id>.timeline.json <voce> <modello>`;
4. `cp content/<id>.timeline.json remotion/public/<id>.timeline.json && cp content/<id>.visuals.json remotion/public/<id>.visuals.json`;
5. `npx remotion render Lezione ../out/<id>.mp4 --props="{\"id\":\"<id>\"}" --overwrite`.

Ogni lezione è indipendente e usa solo file col proprio `<id>` → **più agenti possono
lavorare su capitoli diversi in parallelo senza coordinamento tecnico** (vedi §7 e
`COORDINATION.md`). Per un corso intero su un solo mese di piano ElevenLabs, usa
`eleven_flash_v2_5`.

---

## 7. Convenzioni

- Lingua dei video: **italiano** (si può cambiare voce/lingua in ElevenLabs/Kokoro se serve).
- Non modificare a mano `content/<id>.timeline.json` né `remotion/public/<id>.*`: sono generati.
- Prima di un render lungo, valida il JSON (`python3 -c "import json,sys; json.load(open('content/<id>.json'))"`).
- Non committare `.eleven_key`, `venv/`, `node_modules/`, `out/*.mp4`.
- **Più agenti in parallelo (Claude ↔ Codex)**: dato che non esistono più file condivisi tra
  lezioni diverse, non serve un lock tecnico per il render. Serve solo evitare che due agenti
  scelgano lo **stesso** `<id>`: prima di iniziare un capitolo, aggiorna la tua riga in
  `COORDINATION.md` (bacheca di stato, non un lock — vedi quel file per il formato).
