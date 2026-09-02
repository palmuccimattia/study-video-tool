"""Genera audio.wav + timeline.json usando Azure Neural TTS.

Vantaggio vs Kokoro: Azure emette gli eventi WordBoundary, quindi i tempi di
ogni parola sono ESATTI (sync perfetto delle caption), non stimati.

Servono le variabili d'ambiente:
  AZURE_SPEECH_KEY   = <la tua key>
  AZURE_SPEECH_REGION= <es. westeurope>

Uso:
  python gen_audio_azure.py <storyboard.json> <audio.wav> <timeline.json> [voce]
Voci IT maschili: it-IT-DiegoNeural (default), it-IT-GiuseppeNeural
Voci IT femminili: it-IT-ElsaNeural, it-IT-IsabellaNeural
"""
import os, sys, json, io
import numpy as np
import soundfile as sf
import azure.cognitiveservices.speech as speechsdk

SR = 24000
GAP = 0.35

sb_path, wav_path, tl_path = sys.argv[1], sys.argv[2], sys.argv[3]
VOICE = sys.argv[4] if len(sys.argv) > 4 else "it-IT-DiegoNeural"

KEY = os.environ.get("AZURE_SPEECH_KEY")
REGION = os.environ.get("AZURE_SPEECH_REGION")
if not KEY or not REGION:
    sys.exit("ERRORE: imposta AZURE_SPEECH_KEY e AZURE_SPEECH_REGION nell'ambiente.")

cfg = speechsdk.SpeechConfig(subscription=KEY, region=REGION)
cfg.speech_synthesis_voice_name = VOICE
cfg.set_speech_synthesis_output_format(
    speechsdk.SpeechSynthesisOutputFormat.Riff24Khz16BitMonoPcm
)
synth = speechsdk.SpeechSynthesizer(speech_config=cfg, audio_config=None)

# raccoglie i WordBoundary dell'utterance corrente
_words: list = []

def _on_word(evt):
    bt = evt.boundary_type
    text = evt.text
    start = evt.audio_offset / 1e7  # ticks(100ns) -> secondi
    dur = evt.duration.total_seconds() if evt.duration else 0.0
    if bt == speechsdk.SpeechSynthesisBoundaryType.Word:
        _words.append({"w": text, "start": start, "dur": dur})
    elif _words:  # punteggiatura -> attaccala alla parola precedente
        _words[-1]["w"] += text

synth.synthesis_word_boundary.connect(_on_word)


def tts(text):
    """Ritorna (audio float32 24k, [words con start/dur relativi al chunk])."""
    _words.clear()
    res = synth.speak_text_async(text).get()
    if res.reason != speechsdk.ResultReason.SynthesizingAudioCompleted:
        raise RuntimeError(f"Azure TTS fallita: {res.reason} / {getattr(res,'error_details','')}")
    audio, _sr = sf.read(io.BytesIO(res.audio_data), dtype="float32")
    if audio.ndim > 1:
        audio = audio[:, 0]
    return audio, [dict(x) for x in _words]


def silence(sec):
    return np.zeros(int(max(0.0, sec) * SR), dtype=np.float32)


sb = json.load(open(sb_path, encoding="utf-8"))
fps = sb.get("fps", 30)
steps_out, audio_all = [], []
t = 0.0

for st in sb["steps"]:
    if st["kind"] == "speech":
        a, ws = tts(st["text"])
        dur = len(a) / SR
        key = (st.get("key") or "").lower()
        words = [
            {"w": w["w"], "start": round(t + w["start"], 3), "dur": round(w["dur"], 3),
             "key": bool(key and key in w["w"].lower())}
            for w in ws
        ]
        steps_out.append({"kind": "speech", "sec": st.get("sec", ""),
                          "start": round(t, 3), "dur": round(dur, 3), "words": words})
        audio_all.append(a)
        t += dur
    else:
        if st.get("say"):
            a, _ = tts(st["say"])
            dur = len(a) / SR
        else:
            dur = float(st.get("hold", 4.0))
            a = silence(dur)
        so = {"kind": "graphic", "template": st["template"], "title": st.get("title", ""),
              "badge": st.get("badge", "Grafico"), "data": st.get("data", {}),
              "start": round(t, 3), "dur": round(dur, 3)}
        if st.get("say"):
            so["say"] = st["say"]
        steps_out.append(so)
        audio_all.append(a)
        t += dur
    audio_all.append(silence(GAP))
    t += GAP

full = np.concatenate(audio_all)
total = len(full) / SR
os.makedirs(os.path.dirname(os.path.abspath(wav_path)), exist_ok=True)
os.makedirs(os.path.dirname(os.path.abspath(tl_path)), exist_ok=True)
sf.write(wav_path, full, SR)
json.dump({"fps": fps, "total": round(total, 3), "steps": steps_out},
          open(tl_path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(f"OK (Azure)  audio={wav_path}  durata={total:.2f}s  step={len(steps_out)}  voce={VOICE}")
