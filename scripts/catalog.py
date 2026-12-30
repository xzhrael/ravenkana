"""Read the same ordered cards and audio offsets for the API and Pages."""
import json
from pathlib import Path

from scripts.build_data import extra, read_booklet, read_groups

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
DIST = ROOT / "dist"
ROUTES = {
    "mnn1": "kotoba/mnn-1",
    "mnn2": "kotoba/mnn-2",
    "jft": "kotoba/jft-basic",
    "kanji": "kanji/jft-basic",
}


def collection(name, groups, first):
    suffix = "_" + name if name else ""
    normal = json.loads((DATA / f"clips{suffix}.json").read_text(encoding="utf-8"))
    slow = json.loads((DATA / f"clips{suffix}_slow.json").read_text(encoding="utf-8"))
    result = {}
    for n, (words, clips, slower) in enumerate(zip(groups, normal, slow, strict=True), first):
        if not words or not len(words) == len(clips) == len(slower):
            raise ValueError(f"{name} {n}: check audio offsets")
        for speed in ("ch", "sl"):
            file = DIST / "audio" / name / f"{speed}{n:02}.mp3"
            if not file.is_file():
                raise FileNotFoundError(file)
        for reading, _, latin, meaning, *_ in words:
            if not reading or not latin or not meaning or any("一" <= c <= "鿿" for c in reading):
                raise ValueError(f"{name} {n}: missing reading, romaji or translation")
        result[n] = dict(words=[w[:4] for w in words], normal=clips, slow=slower)
    return result


def load_catalog(booklet=None):
    book = read_booklet(DATA / "words.txt") if booklet is None else booklet
    library = {"mnn1": collection("", book, 1)}
    for name, first in extra.items():
        groups = read_groups(DATA / f"{name}.txt", first)
        added = collection(name, groups, first)
        if name != "supplement":
            library[name] = added
            continue
        if added.keys() != library["mnn1"].keys():
            raise ValueError("MNN I supplement must match the booklet chapters")
        for n, chapter in library["mnn1"].items():
            chapter["booklet"] = len(chapter["words"])
            for key in ("words", "normal", "slow"):
                chapter[key].extend(added[n][key])
    return library
