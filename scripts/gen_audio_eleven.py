"""Genera audio.wav + timeline.json con ElevenLabs (endpoint with-timestamps).

Vantaggio: ElevenLabs restituisce l'allineamento a livello di CARATTERE, da cui
ricavo i tempi ESATTI di ogni parola -> sync perfetto delle caption.

Serve la variabile d'ambiente:
  ELEVENLABS_API_KEY = sk_...

Uso:
  python gen_audio_eleven.py list                         (elenca le tue voci)
  python gen_audio_eleven.py <storyboard> <audio.wav> <timeline.json> <voice_id> [model]

Modelli: eleven_multilingual_v2 (default, qualita' top) | eleven_flash_v2_5 (meta' costo)
"""
import os, sys, json, base64, subprocess
import numpy as np
import soundfile as sf
import requests

SR = 24000
GAP = 0.35
API = "https://api.elevenlabs.io/v1"
KEY = os.environ.get("ELEVENLABS_API_KEY")
if not KEY:
    sys.exit("ERRORE: imposta ELEVENLABS_API_KEY nell'ambiente.")
H = {"xi-api-key": KEY}


def list_voices():
    r = requests.get(f"{API}/voices", headers=H, timeout=30)
    r.raise_for_status()
    for v in r.json().get("voices", []):
        lab = v.get("labels", {})
        tags = ", ".join(f"{k}:{val}" for k, val in lab.items())
        print(f"{v['voice_id']}  |  {v['name']:<22}  |  {tags}")


if len(sys.argv) == 2 and sys.argv[1] == "list":
    list_voices()
    sys.exit(0)

sb_path, wav_path, tl_path, VOICE = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4]
MODEL = sys.argv[5] if len(sys.argv) > 5 else "eleven_multilingual_v2"


def mp3_to_float32(mp3_bytes):
    """Decodifica mp3 -> float32 mono 24k via ffmpeg (nessun formato PCM a pagamento)."""
    p = subprocess.run(
        ["ffmpeg", "-hide_banner", "-loglevel", "error", "-i", "pipe:0",
         "-ar", str(SR), "-ac", "1", "-f", "f32le", "pipe:1"],
        input=mp3_bytes, stdout=subprocess.PIPE, check=True,
    )
    return np.frombuffer(p.stdout, dtype=np.float32).copy()


def words_from_alignment(al):
    chars = al["characters"]
    st = al["character_start_times_seconds"]
    en = al["character_end_times_seconds"]
    words, cur, cur_start, prev_end = [], "", None, 0.0
    for ch, s, e in zip(chars, st, en):
        if ch.isspace():
            if cur:
                words.append({"w": cur, "start": cur_start, "dur": prev_end - cur_start})
                cur, cur_start = "", None
        else:
            if cur_start is None:
                cur_start = s
            cur += ch
            prev_end = e
    if cur:
        words.append({"w": cur, "start": cur_start, "dur": prev_end - cur_start})
    return words


def tts(text):
    r = requests.post(
        f"{API}/text-to-speech/{VOICE}/with-timestamps",
        headers={**H, "Content-Type": "application/json"},
        json={"text": text, "model_id": MODEL},
        timeout=120,
    )
    if r.status_code != 200:
        raise RuntimeError(f"ElevenLabs {r.status_code}: {r.text[:300]}")
    j = r.json()
    audio = mp3_to_float32(base64.b64decode(j["audio_base64"]))
    al = j.get("alignment") or j.get("normalized_alignment")
    return audio, words_from_alignment(al)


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
            {"w": w["w"], "start": round(t + w["start"], 3), "dur": round(max(0.05, w["dur"]), 3),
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
print(f"OK (ElevenLabs)  audio={wav_path}  durata={total:.2f}s  step={len(steps_out)}  voce={VOICE}  modello={MODEL}")
