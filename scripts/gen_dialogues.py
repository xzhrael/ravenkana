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
import audio_cache

from voicevox_core.blocking import Onnxruntime, OpenJtalk, Synthesizer, VoiceModelFile

base = Path(os.environ.get("VOICEVOX_DIR", ".voicevox"))
lib = "voicevox_onnxruntime.dll" if os.name == "nt" else "libvoicevox_onnxruntime.so.*"
runtime = next(base.resolve().glob("ort/*/lib/" + lib))
syn = Synthesizer(Onnxruntime.load_once(filename=str(runtime)), OpenJtalk(str(base / "dic/open_jtalk_dic_utf_8-1.11")))
for n in (1, 12):
    with VoiceModelFile.open(str(base / f"vvm/vvms/{n}.vvm")) as model:
        syn.load_voice_model(model)
if "--reibun" in sys.argv:
    folder = Path("dist/audio/reibun")
    folder.mkdir(parents=True, exist_ok=True)
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
    from scripts.catalog import reibun
    pronunciations = {
        "このくににはいるには": "この国に入るには",
        "あきになると、はのいろ": "秋になると、葉の色",
        "ちちはかいしゃいん": "父は会社員", "あねはいしゃ": "姉は医者",
        "かいぎちゅうは": "会議中は", "このかかくは": "この価格は",
        "かれは": "彼は", "なのかは": "七日は", "あには": "兄は",
        "うんどうは": "運動は", "ほかのいろは": "ほかの色は",
        "すきないろは": "好きな色は", "でんちははこ": "電池は箱",
        "ははに": "母に", "ははと": "母と", "ははが": "母が",
        "ははから": "母から", "ははのひ": "母の日", "はははるす": "母は留守",
        "はこのなか": "箱の中", "はこが": "箱が", "はをみがき": "歯を磨き",
        "はがおちます": "葉が落ちます", "とはなします": "と話します",
        "とはなす": "と話す", "ではなします": "で話します", "からはなれた": "から離れた",
    }
    tracks = {name: kana for _, kana, _, name in reibun().values()}
    for name, kana in tracks.items():
        spoken = kana
        for pattern, replacement in pronunciations.items():
            spoken = spoken.replace(pattern, replacement)
        query = syn.create_audio_query(spoken, 14)
        for speed, suffix in [(0.95, ""), (0.72, "-slow")]:
            if audio_cache.reusable(folder/f"{name}{suffix}.mp3",spoken,14,speed):
                continue
            query.speed_scale = speed
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", "-", "-b:a", "64k",
                            str(folder / f"{name}{suffix}.mp3")], input=syn.synthesis(query, 14), check=True)
    audio_cache.save()
    sys.exit()
if "--exercises" in sys.argv:
    from bank import compile_bank
    from functools import lru_cache

    @lru_cache(maxsize=128)
    def render(text, speaker):
        text = text.replace("市場", "いちば").replace("十分前", "じゅっぷんまえ").replace("十分ほど","じゅっぷんほど")
        q = syn.create_audio_query(text, speaker)
        q.speed_scale = 0.9
        with wave.open(io.BytesIO(syn.synthesis(q, speaker))) as f:
            assert f.getframerate() == 24000 and f.getnchannels() == 1
            return f.readframes(f.getnframes())

    metadata = {}
    old_file = Path("data/exercise-tracks.json")
    old = json.loads(old_file.read_text()) if old_file.exists() else {}
    for mode, records in compile_bank().items():
        if mode == "choukai":
            continue
        folder = Path("dist/audio") / mode
        folder.mkdir(parents=True, exist_ok=True)
        metadata[mode] = []
        for r in records:
            data = r["data"]
            texts = data[:2] if mode == "bunpou" else [data[int(mode == "sakubun")]]
            if audio_cache.reusable(folder/f"{r['id']+1}.mp3",texts, [14,52][:len(texts)],0.9) and r["id"] < len(old.get(mode,[])):
                metadata[mode].append(old[mode][r["id"]])
                continue
            pcm = bytearray()
            split = 0
            for text, voice in zip(texts, (14, 52)):
                if voice == 52:
                    pcm.extend(bytes(14400))
                    split = round(len(pcm)/48000, 3)
                pcm.extend(render(text.replace("[","").replace("]",""),voice))
            samples = memoryview(bytes(pcm)).cast("h")
            peaks = [max(map(abs, samples[k*len(samples)//64:(k+1)*len(samples)//64])) for k in range(64)]
            metadata[mode].append(dict(script=hashlib.sha256("".join(texts).encode()).hexdigest()[:16],
                                       split=split, bars=[round(100*p/max(peaks)) for p in peaks]))
            subprocess.run(["ffmpeg","-v","error","-y","-f","s16le","-ar","24000","-ac","1","-i","-",
                            "-b:a","48k",str(folder/f"{r['id']+1}.mp3")],input=pcm,check=True)
        print(mode,len(records),flush=True)
    if metadata != old:
        old_file.write_text(json.dumps(metadata)+"\n",encoding="utf8")
    audio_cache.save()
    sys.exit()
if "--reading" in sys.argv:
    folder = Path("dist/audio/reading")
    folder.mkdir(parents=True, exist_ok=True)
    turns = {}
    changed = set()
    old_file = Path("data/reading-turns.json")
    old = json.loads(old_file.read_text()) if old_file.exists() else {}
    for i, row in enumerate(Path("data/stories.txt").read_text(encoding="utf8").splitlines()):
        kind, _, _, text, _, _ = row.split("|")
        conversation = kind == "Conversation"
        lines = text.replace("十分早く","じゅっぷん早く").replace("市場で","いちばで").split("\\n")
        if not conversation:
            lines = [s+"。" for s in lines[0].split("。") if s]
        queries = []
        for n,line in enumerate(lines):
            voice = 52 if conversation and n%2 else 14
            queries.append((syn.create_audio_query(line.strip("「」"), voice),voice))
        for speed, suffix in [(0.95,""), (0.72,"-slow")]:
            stem=f"{i}{suffix}"
            if audio_cache.reusable(folder/f"{stem}.mp3",lines,[voice for _,voice in queries],speed,conversation):
                if conversation:
                    turns[stem]=old[stem]
                continue
            changed.add(stem)
            pcm = bytearray()
            starts = []
            for query,voice in queries:
                query.speed_scale = speed
                starts.append(round(len(pcm)/48000,3))
                with wave.open(io.BytesIO(syn.synthesis(query,voice))) as f:
                    assert f.getframerate()==24000 and f.getnchannels()==1
                    pcm.extend(f.readframes(f.getnframes()))
                pcm.extend(bytes(14400 if conversation else 4800))
            if conversation:
                turns[f"{i}{suffix}"] = starts
            subprocess.run(["ffmpeg","-v","error","-y","-f","s16le","-ar","24000","-ac","1","-i","-","-b:a","64k",str(folder/f"{i}{suffix}.mp3")],
                           input=pcm,check=True)
    if turns != old:
        old_file.write_text(json.dumps(turns)+"\n",encoding="utf8")
    from reading_peaks import generate
    if changed:
        generate(changed)
    audio_cache.save()
    sys.exit()
out = Path("dist/audio/choukai")
out.mkdir(parents=True, exist_ok=True)
pronunciations = {"袋はいりますか。": "袋は、要りますか。", "十分ぐらいです。": "じゅっぷんぐらいです。"}
tracks = []
old_file = Path("data/tracks.json")
old = json.loads(old_file.read_text()) if old_file.exists() else []
for i, (_, _, (a,b,_,_,_,reading_pair)) in enumerate(listening(), 1):
    spoken=[s.replace("[","").replace("]","") for s in (a,b)]
    if "--check" not in sys.argv and audio_cache.reusable(out/f"{i}.mp3",[pronunciations.get(s,s) for s in spoken],14,52,0.9) and i<=len(old):
        tracks.append(old[i-1])
        continue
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
if tracks and tracks!=old:
    Path("data/tracks.json").write_text(json.dumps(tracks) + "\n", encoding="utf8")
audio_cache.save()
