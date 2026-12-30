<h1 align="center">
  <a href="https://xzhrael.github.io/ravenkana/"><img src="docs/wordmark.svg" width="400" alt="Ravenkana"></a>
</h1>

<p align="center">
  Japanese flashcards with Indonesian meanings and audio at two speeds.
</p>
<p align="center">
  <strong>English</strong> · <a href="README.id.md">Bahasa Indonesia</a>
</p>
<p align="center">
  <a href="https://xzhrael.github.io/ravenkana/">Open Ravenkana</a> ·
  <a href="#collections">Collections</a> ·
  <a href="#local-setup">Local setup</a> ·
  <a href="#credits">Credits</a>
</p>
<p align="center">
  <a href="https://github.com/xzhrael/ravenkana/actions/workflows/pages.yml"><img src="https://github.com/xzhrael/ravenkana/actions/workflows/pages.yml/badge.svg" alt="Build, tests and deployment"></a>
</p>

## Collections

| Collection | Chapters or sets | Cards |
| --- | --- | ---: |
| [Minna no Nihongo I](https://xzhrael.github.io/ravenkana/kotoba/mnn-1/study/) | Chapters 1–25 | 1,101 |
| [Minna no Nihongo II](https://xzhrael.github.io/ravenkana/kotoba/mnn-2/study/) | Chapters 26–50 | 1,056 |
| [Kotoba JFT-Basic A2](https://xzhrael.github.io/ravenkana/kotoba/jft-basic/study/) | 18 sets | 613 |
| [Kanji JFT-Basic A2](https://xzhrael.github.io/ravenkana/kanji/jft-basic/study/) | 76 sets | 752 |

**Study** follows the book or set order. Tap a card or press Space to turn it over. For example, 名前 and なまえ are on the front, with *nama* and *namae* on the back. **Continue** returns you to your last card.

**Practice** shuffles your selection. Choose **Again** to repeat a card or **Got it** to move on. A green check marks a full chapter or set you answered correctly on the first try.

On touch screens, pull down at the top of the Study or Practice library to refresh. The gesture is off during card sessions.

**Cards per set** applies to both modes. Kotoba JFT starts at 35 cards (1–60) and Kanji JFT at 10 (1–30). Your browser remembers your choice for each collection. Continue follows your last card, while set selections and green checks are saved separately for each size.

In [Kanji Practice](https://xzhrael.github.io/ravenkana/kanji/jft-basic/practice/), readings are hidden. Choose sets or enter your own card numbers and ranges, separated by commas. Overlapping ranges count each card once. Cards 1–613 follow the *KANJI JFT* PDF, followed by 139 additional cards.

Use the turtle for slower audio and the speaker in the top bar to adjust volume. Progress and preferences stay in the current browser profile on this site.

## Local setup

Use Node.js 22.12+ and Python 3.12. From the repository root:

```sh
npm ci
npm run dev
```

The development server runs the React and TypeScript frontend with Vite. Python exports the collection data before startup. Keep `dist/audio/` and `dist/fonts/` in place. They contain the original recordings and local fonts.

### Static site and API

```sh
python scripts/build.py
python -m http.server 8000 --bind 127.0.0.1 -d dist
```

Visit [localhost](http://127.0.0.1:8000/). GitHub Pages serves the same static export. To run the read-only FastAPI server instead, stop the static server and run these commands in a Python virtual environment:

```sh
python -m pip install -r requirements.txt
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

See the [API docs](http://127.0.0.1:8000/docs) for collection and chapter endpoints. Collection IDs are `mnn1`, `mnn2`, `jft`, and `kanji`.

### Tests

```sh
python -m pip install -r tests/requirements.txt
python -m playwright install chromium
python scripts/build.py
python -m unittest discover -s tests
python tests/smoke.py
```

GitHub Actions scans the Git history and static export with Gitleaks, runs the tests, and publishes successful builds from `main`.

[Content and audio guide](docs/content.md) · [Glossary](GLOSSARY.md) (in Indonesian)

## Credits

- **VOICEVOX:冥鳴ひまり** · [VOICEVOX terms](https://github.com/VOICEVOX/voicevox_vvm/blob/0.16.1/TERMS.txt) · [Voice library terms](https://meimeihimari.wixsite.com/himari/terms-of-use)
- [Klee One](dist/fonts/KleeOne-OFL.txt) and [Zen Maru Gothic](dist/fonts/ZenMaruGothic-OFL.txt) · SIL Open Font License 1.1
