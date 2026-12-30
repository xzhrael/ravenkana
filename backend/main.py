"""Serve Ravenkana with a read-only catalog. User progress stays in the browser."""
from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles

from scripts.catalog import DIST, load_catalog

app = FastAPI(title="Ravenkana", version="1.0.0")
catalog = load_catalog()


@app.get("/api/v1/collections/{name}.json")
def get_collection(name: str) -> dict:
    if name not in catalog:
        raise HTTPException(404, "Unknown collection")
    return catalog[name]


@app.get("/api/v1/collections/{name}/chapters/{number}")
def get_chapter(name: str, number: int) -> dict:
    """Return one chapter or set, including both pronunciation tracks."""
    chapters = get_collection(name)
    if number not in chapters:
        raise HTTPException(404, "Unknown chapter or set")
    return chapters[number]


app.mount("/", StaticFiles(directory=DIST, html=True), name="frontend")
