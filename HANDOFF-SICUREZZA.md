# Handoff revisione sicurezza — study-video-tool

- **Data**: 11/12/2026
- **Branch di partenza (da ripristinare)**: `main` (working tree pulito)
- **Branch di questa revisione**: `fix/sicurezza-study-video-tool`, creato da `origin/main`
- **Base della PR**: `main` (`origin/develop` non esiste)
- **PR**: link nel report di revisione (aggiornato dopo la creazione)
- **Remote**: `github.com/palmuccimattia/study-video-tool` (account personale), **repo PUBBLICA**
- **Blocco controllato**: 1 (segreti e configurazione)

## Riepilogo

Storia di un solo commit (`3e51146`), **nessun segreto** nel codice né nella storia.
Le chiavi (ElevenLabs, Azure Speech) si leggono solo dall'ambiente
(`scripts/gen_audio_eleven.py:23-25`, `scripts/gen_audio_azure.py:26-29`) e falliscono se mancano.
`.eleven_key.example` contiene solo un segnaposto. Nessun `.env` tracciato.
Poiché la repo è pubblica, ho chiuso due buchi del `.gitignore`.

## Tabella delle falle

| # | Gravità | Dove | Scenario | Stato |
|---|---|---|---|---|
| 1 | Bassa | `.gitignore` (mancava `PDF/*`); `README.md:7,67` dice di riempire `PDF/` | Dopo aver messo i PDF delle lezioni in `PDF/`, un `git add .` / `git add -A` li avrebbe pubblicati su una repo pubblica (materiale personale e spesso protetto da diritto d'autore). | Corretta con commit `fd78162` |
| 2 | Bassa | `.gitignore:4-5` | Erano esclusi solo `.env` e `.env.local`: `.env.production`, `.env.development` ecc. e file `*.pem`/`*.key` potevano finire nella repo pubblica. | Corretta con commit `fd78162` |

### Da verificare (non contano come falle)

- `.gitignore:21` dichiara che `content/<id>.json` e `content/<id>.visuals.json` **sono tracciati**:
  sono storyboard ricavati dai PDF delle lezioni. In una repo pubblica, committarli pubblica il
  contenuto delle lezioni. Oggi c'è solo `content/example.*`. Decidere se ignorare `content/*`
  tranne `example.*`, oppure tenere i contenuti reali in una copia privata (il README dice già di
  "copiare la cartella" per un corso concreto).
- Chiave ElevenLabs (`README.md:24-34`): impostare un limite di caratteri/spesa sulla chiave dalla
  console ElevenLabs; il file `.eleven_key` resta locale ed è ignorato.

## Correzioni applicate e test

- `fd78162` — `.gitignore`: aggiunti `**/.env.*` (con eccezione `!**/.env.example`), `*.pem`, `*.key`,
  `PDF/*` (con eccezione `!PDF/.gitkeep`).
- Verifiche: `git check-ignore` conferma che `PDF/lezione.pdf` e `.env.production` sono ignorati e che
  `PDF/.gitkeep` e `.eleven_key.example` no; `git ls-files -ci --exclude-standard` vuoto (nessun file
  tracciato diventa ignorato). Nessun cambio di comportamento.
- La repo non ha test automatici; render e TTS non eseguiti (richiedono chiavi e non riguardano la modifica).

## Cose non applicate

- La scelta su `content/` (sopra): decisione di Mattia.
- Limite di spesa ElevenLabs/Azure: azione su console.

## Controlli manuali su console

- ElevenLabs: limite di caratteri o di spesa sulla chiave; Azure Speech: budget sull'abbonamento.
- GitHub: la visibilità pubblica è voluta? Se no, Settings → Danger Zone → Change visibility.

## Come rilasciare

Merge della PR in `main`.

## Come tornare allo stato di prima

`git switch main` nella cartella `internal/study-video-tool`.
