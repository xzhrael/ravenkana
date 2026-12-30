"""Keep the 613 numbered PDF entries intact and append distinct export readings."""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "data"
CORE_SIZE = 613


def merge_kanji(core, exported):
    if len(core) != CORE_SIZE:
        raise ValueError("Expected 613 numbered PDF entries")
    positions = {}
    for n, (reading, face, *_) in enumerate(core, 1):
        stem = face.split("（")[0]
        for kana in re.split("[、／]", reading.split("（")[0]):
            positions.setdefault((stem, kana), n)
    extras, legacy = [], []
    for reading, face, meaning, *_ in exported:
        key = (face, reading)
        if key not in positions:
            positions[key] = CORE_SIZE + len(extras) + 1
            meaning = {
                "～曜日": "hari dalam seminggu", "後ろ": "belakang", "～屋": "toko atau penjual ~",
                "営業する": "menjalankan usaha, buka", "変わる": "berubah", "返す": "mengembalikan",
                "情報": "informasi", "進む": "maju, melanjutkan", "水": "air (bacaan dalam kata majemuk)",
            }.get(face, meaning)
            if key == ("開く", "あく"):
                meaning = "terbuka"
            extras.append((reading, face, meaning))
        legacy.append(positions[key])
    if len(legacy) != 656:
        raise ValueError("Expected the original 656 Kanji cards")
    groups = [rows[i:i+20] for rows in (core, extras) for i in range(0, len(rows), 20)]
    lines = []
    for n, group in enumerate(groups, 1):
        lines.append(f"@{n}")
        lines.extend("|".join(row).rstrip("|") for row in group)
    (ROOT / "kanji.txt").write_text("\n".join(lines) + "\n", encoding="utf-8", newline="\n")
    (ROOT / "kanji_legacy.json").write_text(json.dumps(legacy, separators=(",", ":")) + "\n", encoding="utf-8")
    print("Kanji:", len(core), "PDF entries +", len(extras), "extras in", len(groups), "sets")
