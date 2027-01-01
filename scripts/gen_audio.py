"""Record every word with VOICEVOX. Run from the project root; setup is in README.md.

  python scripts/gen_audio.py --check   only compare engine readings with the kana
  python scripts/gen_audio.py           normal speed -> dist/audio/chNN.mp3, data/clips.json
  python scripts/gen_audio.py --slow    slow speed   -> dist/audio/slNN.mp3, data/clips_slow.json
  Add --extra to process the four imported collections instead of the original booklet.
  For edits within existing groups, use e.g. --extra --only=jft:12,mnn2:38.
"""
import json,re,io,wave,subprocess,os,glob,sys
import audio_cache
from build_data import extra, read_groups
SLOW,CHECK="--slow" in sys.argv,"--check" in sys.argv
only=set()
for arg in sys.argv[1:]:
    if arg.startswith("--only="):
        only.update(arg.split("=",1)[1].split(","))
if only and "--extra" not in sys.argv:
    sys.exit("--only requires --extra")
V=os.environ.get("VOICEVOX_DIR",".voicevox")
from voicevox_core.blocking import Onnxruntime,OpenJtalk,Synthesizer,VoiceModelFile
lib="voicevox_onnxruntime.dll" if os.name=="nt" else "libvoicevox_onnxruntime.so.*"
syn=Synthesizer(Onnxruntime.load_once(filename=os.path.abspath(glob.glob(V+"/ort/*/lib/"+lib)[0])),OpenJtalk(V+"/dic/open_jtalk_dic_utf_8-1.11"))
with VoiceModelFile.open(V+"/vvm/vvms/1.vvm") as m: syn.load_voice_model(m)
ID=14
def clean(s):
    s=re.sub(r"［[^］]*(～|－|ー|を|な|しを)[^］]*］","",s) if "～" in s or "［な］" in s else s
    s=re.sub(r"［な］","",s)
    s=s.replace("［","").replace("］","").replace("（","、").replace("）","").replace("／","、")
    return s.replace("～","").replace("．","").strip("、 ")
def norm(k):
    k="".join(chr(ord(c)+96) if "ぁ"<=c<="ゖ" else c for c in k)
    k=re.sub(r"[^ァ-ヶー]","",k).replace("ヲ","オ").replace("ヅ","ズ").replace("ヂ","ジ")
    vow={}
    for row,v in [("アァカガサザタダナハバパマヤャラワ","a"),("イィキギシジチニヒビピミリ","i"),("ウゥクグスズツッヌフブプムユュルヴ","u"),("エェケゲセゼテデネヘベペメレ","e"),("オォコゴソゾトドノホボポモヨョロヲ","o")]:
        for c in row: vow[c]=v
    out=""
    for c in k:
        p=vow.get(out[-1]) if out else None
        if p and (c=="ー" or (c=="ウ" and p in "ou") or (c=="イ" and p in "ei") or (c=="ア" and p=="a") or (c=="エ" and p=="e") or (c=="オ" and p=="o")): c="ー"
        out+=c
    return out
def read(q): return norm("".join(m.text for p in q.accent_phrases for m in p.moras))
# hand-checked inputs where the engine would otherwise misread
FIX=json.load(open("data/reading_fixes.json",encoding="utf-8")) if os.path.exists("data/reading_fixes.json") else {}
bad=[]
cache={}
def record(name,data,first):
  folder="dist/audio"+("/"+name if name else "")
  os.makedirs(folder,exist_ok=True)
  path="data/clips"+("_"+name if name else "")+("_slow" if SLOW else "")+".json"
  index=[]
  previous=[]
  if not CHECK and os.path.exists(path):
      with open(path) as f: previous=json.load(f)
      if only and len(previous)!=len(data): sys.exit(f"{name}: group count changed; record the entire collection")
  for c,ws in enumerate(data,first):
    if only and f"{name}:{c}" not in only:
        if not CHECK:
            clips=previous[c-first]
            if len(clips)!=len(ws): sys.exit(f"{name}:{c}: card count changed; include this group")
            index.append(clips)
        continue
    target=f"{folder}/{'sl' if SLOW else 'ch'}{c:02}.mp3"
    inputs=[(w[:2], FIX.get(f"{name+':' if name else ''}{c}:{w[0]}")) for w in ws]
    if not CHECK and audio_cache.reusable(target,inputs,ID,0.6 if SLOW else 0.9) and c-first<len(previous):
        index.append(previous[c-first])
        continue
    pcm=b""; marks=[]; rate=24000
    for i,w in enumerate(ws):
        kana,kanji=clean(w[0]),clean(w[1]); key=f"{name+':' if name else ''}{c}:{w[0]}"
        want=norm(kana)
        if key in FIX: text=FIX[key]; q=syn.create_audio_query(text,ID)
        else:
            q=None
            for text in ([kanji] if kanji else [])+[kana]:
                q=syn.create_audio_query(text,ID)
                if read(q)==want: break
            if read(q)!=want: bad.append((key,kanji,want,read(q)))
        if CHECK: continue
        if text not in cache:
            q.speed_scale=0.6 if SLOW else 0.9; q.pre_phoneme_length=0.08; q.post_phoneme_length=0.15
            with wave.open(io.BytesIO(syn.synthesis(q,ID))) as f:
                rate=f.getframerate()
                cache[text]=f.readframes(f.getnframes())
        frames=cache[text]
        marks.append([round(len(pcm)/2/rate,3),round(len(frames)/2/rate,3)])
        pcm+=frames+b"\0"*int(rate*.25)*2
    if not CHECK:
        subprocess.run(["ffmpeg","-v","error","-y","-f","s16le","-ar",str(rate),"-ac","1","-i","-","-b:a","40k",f"{folder}/{'sl' if SLOW else 'ch'}{c:02}.mp3"],input=pcm,check=True)
        index.append(marks); print(c,end=" ",flush=True)
  if not CHECK and index!=previous:
    with open(path,"w") as out: json.dump(index,out,separators=(",",":"))

if "--extra" in sys.argv:
    groups={name:read_groups("data/"+name+".txt",first) for name,first in extra.items()}
    available={f"{name}:{c}" for name,data in groups.items() for c,_ in enumerate(data,extra[name])}
    if only-available: sys.exit(f"Unknown groups: {sorted(only-available)}")
    for name,data in groups.items():
        if not only or any(key.startswith(name+":") for key in only):
            record(name,data,extra[name])
else:
    record("",read_groups("data/words.txt"),1)
audio_cache.save()
print("\nmismatch",len(bad))
for b in bad: print(*b,sep=" | ")
