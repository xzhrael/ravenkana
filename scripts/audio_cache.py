import hashlib
import json
import sys
from pathlib import Path

manifest = Path("data/audio-inputs.json")
previous = json.loads(manifest.read_text()) if manifest.exists() else {}
updated = previous.copy()


def reusable(path, *inputs):
    path = Path(path)
    key = path.relative_to("dist/audio").as_posix()
    digest = hashlib.sha256(json.dumps(inputs).encode()).hexdigest()[:24]
    updated[key] = digest
    return ("--force" not in sys.argv and previous.get(key) == digest
                        and path.is_file() and path.stat().st_size > 0)


def save():
    if previous != updated:
        manifest.write_text(json.dumps(updated, indent=2, sort_keys=True) + "\n")
