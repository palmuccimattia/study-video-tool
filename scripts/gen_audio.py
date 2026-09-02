"""Genera audio.wav + timeline.json a partire da uno storyboard.

Uso:
  python gen_audio.py <storyboard.json> <audio_out.wav> <timeline_out.json> [voce]

Lo storyboard e' la fase "pianificata": per ogni step decide testo e/o grafico.
Questo script (fase render) e' deterministico e non usa modelli linguistici a token.
"""
import os, sys, json
sys.path.insert(0, os.path.dirname(__file__))
from tts_setup import setup_espeak

setup_espeak()

import numpy as np
import soundfile as sf
from kokoro import KPipeline

SR = 24000
GAP = 0.35  # pausa tra gli step (secondi)

sb_path, wav_path, tl_path = sys.argv[1], sys.argv[2], sys.argv[3]
VOICE = sys.argv[4] if len(sys.argv) > 4 else "if_sara"

sb = json.load(open(sb_path, encoding="utf-8"))
fps = sb.get("fps", 30)
pipe = KPipeline(lang_code="i")


def tts(text):
    chunks = [a for _, _, a in pipe(text, voice=VOICE)]
    if not chunks:
        return np.zeros(int(0.3 * SR), dtype=np.float32)
    return np.concatenate(chunks).astype(np.float32)


def silence(sec):
    return np.zeros(int(max(0.0, sec) * SR), dtype=np.float32)


steps_out, audio_all = [], []
t = 0.0

for st in sb["steps"]:
    if st["kind"] == "speech":
        a = tts(st["text"])
        dur = len(a) / SR
        words = st["text"].split()
        weights = [max(1, len(w)) for w in words]
        tot = sum(weights)
        key = (st.get("key") or "").lower()
        wt, ws = [], t
        for w, wl in zip(words, weights):
            wd = dur * (wl / tot)
            wt.append({
                "w": w,
                "start": round(ws, 3),
                "dur": round(wd, 3),
                "key": bool(key and key in w.lower()),
            })
            ws += wd
        steps_out.append({
            "kind": "speech", "sec": st.get("sec", ""),
            "start": round(t, 3), "dur": round(dur, 3), "words": wt,
        })
        audio_all.append(a)
        t += dur
    else:  # graphic
        if st.get("say"):
            a = tts(st["say"])
            dur = len(a) / SR
        else:
            dur = float(st.get("hold", 4.0))
            a = silence(dur)
        so = {
            "kind": "graphic", "template": st["template"],
            "title": st.get("title", ""), "badge": st.get("badge", "Grafico"),
            "data": st.get("data", {}), "start": round(t, 3), "dur": round(dur, 3),
        }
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
json.dump(
    {"fps": fps, "total": round(total, 3), "steps": steps_out},
    open(tl_path, "w", encoding="utf-8"),
    ensure_ascii=False, indent=1,
)
print(f"OK  audio={wav_path}  durata={total:.2f}s  step={len(steps_out)}  voce={VOICE}")
