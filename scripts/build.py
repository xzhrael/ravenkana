"""Export the static frontend, collection endpoints and deep links for GitHub Pages."""
import json
import hashlib
import re
import shutil
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from scripts.build_data import read_booklet
from scripts.catalog import DATA, DIST, ROOT, ROUTES, load_catalog
from bank import compile_bank, TOPICS


def write(path, text):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8", newline="\n")


def encode(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"))


def build(data_only=False):
    book = read_booklet(DATA / "words.txt")
    write(DATA / "words.json", encode(book))
    library = load_catalog(book)
    src = ROOT / "src"
    shutil.copyfile(src / "ravenkana.svg", DIST / "ravenkana.svg")
    for key, groups in library.items():
        print(key, len(groups), "groups,", sum(len(g["words"]) for g in groups.values()), "cards")
        write(DIST / "api/v1/collections" / f"{key}.json", encode(groups))
    if data_only:
        return
    subprocess.run([shutil.which("npm.cmd") or "npm", "run", "bundle"], cwd=ROOT, check=True)
    html = (DIST / "index.html").read_text(encoding="utf-8")
    if '<base href="./">' not in html:
        raise ValueError("Missing relative base for GitHub Pages")
    html = html.replace("</head>", """<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="icon-180.png">
</head>""")
    html = html.replace("</head>", """<script>
{
  const mode = new URLSearchParams(location.search).get("renshuu");
  if (["bunpou", "choukai", "dokkai", "sakubun"].includes(mode)) {
    const link = document.createElement("link");
    link.rel = "preload";
    link.as = "fetch";
    link.crossOrigin = "anonymous";
    link.href = "api/v1/collections/COLLECTION.json?v=himari";
    document.head.append(link);
  }
}
</script></head>""")
    write(DIST / "index.html", html.replace("COLLECTION", "mnn1"))
    files = ["index.html", "ravenkana.svg", *re.findall(r'"\./(assets/[^"]+)"', html)]
    for name in ("manifest.webmanifest", "icon-180.png", "icon-192.png", "icon-512.png"):
        shutil.copyfile(src / name, DIST / name)
        files.append(name)
    files.extend(f"fonts/{p.name}" for p in sorted((DIST / "fonts").iterdir()) if p.suffix in (".woff2", ".css"))
    tracks = json.loads((DATA / "tracks.json").read_text())
    preview = []
    for mode, records in compile_bank().items():
        for r in records:
            r["code"] = hashlib.sha256(r["data"][0].encode()).hexdigest()[:16]
            if mode == "choukai":
                audio = DIST / f"audio/choukai/{r['id']+1}.mp3"
                r["track"] = tracks[r["id"]]
                transcript = "".join(r["data"][:2]).encode()
                if r["track"]["script"] != hashlib.sha256(transcript).hexdigest()[:16]:
                    raise ValueError(f"Regenerate recording: {audio}")
                r["audio"] = f"audio/choukai/{audio.name}?v={hashlib.sha256(audio.read_bytes()).hexdigest()[:12]}"
        if mode == "choukai" and len(tracks) != len(records):
            raise ValueError("Regenerate Choukai audio")
        path = f"api/v1/exercises/{mode}.json"
        write(DIST / path, encode(records))
        files.append(path)
        for i, topic in enumerate(TOPICS):
            for route in ("jft","jlpt","shared"):
                group = [r for r in records if r["topic"]==i and r["route"]==route]
                r = group[(i + len(group)*("jft","jlpt","shared").index(route)//3) % len(group)]
                label = "JFT-Basic A2" if route=="jft" else f"{route.upper()} · {r['level']}"
                fields = {
                    "bunpou": ["A (jawaban di dalam kurung siku)", "B", "Pengecoh", "Catatan", "Arti", "Bacaan"],
                    "choukai": ["A", "B", "Arti", "Soal", "Pilihan (benar di awal)", "Bacaan"],
                    "dokkai": ["Teks", "Soal", "Pilihan (benar di awal)", "Catatan"],
                    "sakubun": ["Tugas", "Contoh", "Periksa"],
                }
                parts=[f"{mode.title()} · {topic} · {label} · #{r['id']+1}"]
                parts.extend(f"{field}: {text}" for field,text in zip(fields[mode],r["data"],strict=True))
                if "audio" in r:
                    parts.append("Audio: "+r["audio"])
                preview.append("\n".join(parts))
    write(DIST / "sample-60.txt", "\ufeff" + "\n\n".join(preview))
    (DIST / "navigation.js").unlink(missing_ok=True)
    for key in library:
        files.append(f"api/v1/collections/{key}.json")
        for mode in ("study", "practice"):
            path = Path(ROUTES[key]) / mode
            base = "../" * len(path.parts)
            write(DIST / path / "index.html", html.replace("COLLECTION", key).replace('<base href="./">', f'<base href="{base}">'))
            files.append((path / "index.html").as_posix())
    worker = (src / "sw.js").read_text(encoding="utf8")
    digest = hashlib.sha256(worker.encode())
    for name in files:
        digest.update((DIST / name).read_bytes())
    write(DIST / "sw.js", f'const version="{digest.hexdigest()}", files={encode(files)};\n' + worker)


if __name__ == "__main__":
    build(data_only="--data-only" in sys.argv)
