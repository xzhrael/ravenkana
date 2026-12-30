"""Generate the two-speaker Choukai recordings using the gen_audio.py setup."""
import io
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import wave
from listening import listening

from voicevox_core.blocking import Onnxruntime, OpenJtalk, Synthesizer, VoiceModelFile

base = Path(os.environ.get("VOICEVOX_DIR", ".voicevox"))
lib = "voicevox_onnxruntime.dll" if os.name == "nt" else "libvoicevox_onnxruntime.so.*"
runtime = next(base.resolve().glob("ort/*/lib/" + lib))
syn = Synthesizer(Onnxruntime.load_once(filename=str(runtime)), OpenJtalk(str(base / "dic/open_jtalk_dic_utf_8-1.11")))
for n in (1, 12):
    with VoiceModelFile.open(str(base / f"vvm/vvms/{n}.vvm")) as model:
        syn.load_voice_model(model)
out = Path("dist/audio/choukai")
out.mkdir(parents=True, exist_ok=True)
pronunciations = {"袋はいりますか。": "袋は、要りますか。", "十分ぐらいです。": "じゅっぷんぐらいです。"}
tracks = []
for i, (_, _, (a,b,_,_,_,reading_pair)) in enumerate(listening(), 1):
    pcm = bytearray()
    for text, speaker, reading in zip((a,b), (14, 52), reading_pair.split("／ "), strict=True):
        text = text.replace("[", "").replace("]", "")
        q = syn.create_audio_query(pronunciations.get(text, text), speaker)
        pronounced = "".join(m.text for phrase in q.accent_phrases for m in phrase.moras)
        print(i, reading, pronounced)
        if "--check" in sys.argv:
            continue
        q.speed_scale = 0.9
        with wave.open(io.BytesIO(syn.synthesis(q, speaker))) as f:
            assert f.getframerate() == 24000 and f.getnchannels() == 1
            pcm.extend(f.readframes(f.getnframes()))
            pcm.extend(bytes(14400))
            if speaker == 14:
                split = len(pcm) / 48000
    if not pcm:
        continue
    samples = memoryview(pcm).cast("h")
    peaks = [max(map(abs, samples[k*len(samples)//64:(k+1)*len(samples)//64])) for k in range(64)]
    tracks.append(dict(script=hashlib.sha256((a+b).encode()).hexdigest()[:16],
                       split=round(split, 3), bars=[round(100*p/max(peaks)) for p in peaks]))
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "s16le", "-ar", "24000",
                    "-ac", "1", "-i", "-", "-b:a", "64k", str(out / f"{i}.mp3")], input=pcm, check=True)
if tracks:
    Path("data/tracks.json").write_text(json.dumps(tracks) + "\n", encoding="utf8")
