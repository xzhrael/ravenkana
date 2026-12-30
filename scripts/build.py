"""Export the static frontend, collection endpoints and deep links for GitHub Pages."""
import json
import shutil
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from scripts.build_data import read_booklet
from scripts.catalog import DATA, DIST, ROOT, ROUTES, load_catalog


def write(path, text):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8", newline="\n")


def encode(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"))


def build():
    book = read_booklet(DATA / "words.txt")
    write(DATA / "words.json", encode(book))
    library = load_catalog(book)
    src = ROOT / "src"
    subprocess.run([shutil.which("npm.cmd") or "npm", "run", "bundle"], cwd=ROOT, check=True)
    html = (DIST / "index.html").read_text(encoding="utf-8")
    html = html.replace('<base href="./">', '<base href="__BASE__">')
    html = html.replace('"__ROUTES__"', "'" + encode(ROUTES) + "'")
    write(DIST / "index.html", html.replace("__BASE__", "./"))
    (DIST / "navigation.js").unlink(missing_ok=True)
    shutil.copyfile(src / "ravenkana.svg", DIST / "ravenkana.svg")
    for key, groups in library.items():
        print(key, len(groups), "groups,", sum(len(g["words"]) for g in groups.values()), "cards")
        write(DIST / "api/v1/collections" / f"{key}.json", encode(groups))
        for mode in ("study", "practice"):
            path = Path(ROUTES[key]) / mode
            write(DIST / path / "index.html", html.replace("__BASE__", "../" * len(path.parts)))


if __name__ == "__main__":
    build()
