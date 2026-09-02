# Coordinamento Claude ↔ Codex (o più agenti in parallelo)

## Perché questo file è una bacheca, non un lock

`<id>.wav`, `<id>.timeline.json` e `<id>.visuals.json` sono sempre nominati **per
lezione** (mai un nome condiviso come un vecchio `audio.wav`/`timeline.json` generico):
questo significa che due render di lezioni diverse possono girare **davvero in parallelo**
senza toccare mai gli stessi file — verificato lanciando due `npx remotion render`
insieme su lezioni diverse, nessuna interferenza.

Di conseguenza non serve un lock tecnico per il render. Questo file serve solo a evitare
che due agenti scelgano per errore la **stessa** lezione: aggiorna la tua riga prima di
iniziare, controlla se qualcuno ha già preso quella riga.

## Bacheca

| Lezione (`<id>`) | Owner | Fase | Stato | Note |
|---|---|---|---|---|
| | | | | |

Fasi possibili: `estrazione` → `storyboard` → `audio` → `render` → `revisione utente` → `fatto`.

## Regola pratica

Prima di iniziare una lezione: scrivi il tuo nome nella riga, aggiorna la fase. Se la riga
ha già un owner diverso da poco, lavora su un'altra lezione. Anche in caso di doppio lavoro
sulla stessa lezione per disattenzione, il peggio che succede è **lavoro duplicato**, mai
un file corrotto (i file di lavoro non si sovrappongono mai tra `<id>` diversi).
