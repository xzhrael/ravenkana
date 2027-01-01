"""Read the same ordered cards and audio offsets for the API and Pages."""
import json
import hashlib
import re
from collections import defaultdict, deque
from pathlib import Path

from scripts.build_data import extra, read_booklet, read_groups

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
DIST = ROOT / "dist"
ROUTES = json.loads((DATA / "routes.json").read_text(encoding="utf-8"))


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


def reibun():
    result = {}
    for row in (DATA / "reibun.txt").read_text(encoding="utf8").splitlines():
        keys, sentence, kana, meaning = row.split("|")
        name = hashlib.sha256((sentence + kana).encode()).hexdigest()[:16]
        for key in json.loads(keys):
            identity = tuple(key)
            if identity in result:
                raise ValueError(f"Duplicate Reibun: {identity}")
            result[identity] = (sentence, kana, meaning, name)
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
    examples = reibun()
    ids = defaultdict(deque)
    used = set()
    for row in (DATA / "card-ids.txt").read_text(encoding="utf8").splitlines():
        uid, k, j, m = row.split("|")
        if uid in used or not re.fullmatch(r"(mnn1|mnn2|kanji|jft)-\d{6}",uid):
            raise ValueError(f"Invalid or duplicate card ID: {uid}")
        used.add(uid)
        if k:
            ids[uid.split("-")[0], k, j, m].append(uid)
    for source, groups in library.items():
        for group in groups.values():
            group["ids"] = []
            for k, j, _, m in group["words"]:
                queue = ids[source, k, j, m]
                if not queue:
                    raise ValueError(f"Update data/card-ids.txt for {source}: {k} {j} {m}")
                group["ids"].append(queue.popleft())
            group["examples"] = [examples[(k, j, m)] for k, j, _, m in group["words"]]
    if any(ids.values()):
        raise ValueError("Retire deleted IDs in card-ids.txt using id|||")
    return library
