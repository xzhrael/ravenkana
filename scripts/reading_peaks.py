"""Extract the reader's waveform from each finished recording."""
import json
from pathlib import Path
import subprocess


def generate(changed=None):
    tracks = {} if changed is None else json.loads(Path("data/reading-peaks.json").read_text())
    turns = json.loads(Path("data/reading-turns.json").read_text())
    clips = Path("dist/audio/reading/turns")
    clips.mkdir(parents=True, exist_ok=True)
    for path in sorted(Path("dist/audio/reading").glob("*.mp3")):
        if changed is not None and path.stem not in changed:
            continue
        pcm = subprocess.check_output(["ffmpeg", "-v", "error", "-i", str(path),
                                       "-ac", "1", "-f", "s16le", "-"])
        samples = memoryview(pcm).cast("h")
        peaks = [max(map(abs, samples[i*len(samples)//64:(i+1)*len(samples)//64])) for i in range(64)]
        tracks[path.stem] = [round(100*p/max(peaks)) for p in peaks]
        starts = turns.get(path.stem, [])
        offsets = [round(t*24000)*2 for t in starts] + [len(pcm)]
        for n, start in enumerate(offsets[:-1]):
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "s16le", "-ar", "24000",
                            "-ac", "1", "-i", "-", "-b:a", "64k", str(clips/f"{path.stem}-{n}.mp3")],
                           input=pcm[start:offsets[n+1]],check=True)
    Path("data/reading-peaks.json").write_text(json.dumps(tracks)+"\n", encoding="utf8")


if __name__ == "__main__":
    generate()
