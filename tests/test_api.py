import json
import unittest

from fastapi.testclient import TestClient

from backend.main import app
from scripts.catalog import DIST, ROUTES


class CatalogTest(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.addCleanup(self.client.close)

    def test_static_and_live_collections_match(self):
        for name, count in {"mnn1": 1101, "mnn2": 1056, "jft": 613, "kanji": 752}.items():
            with self.subTest(name=name):
                path = f"api/v1/collections/{name}.json"
                response = self.client.get("/" + path)
                self.assertEqual(response.status_code, 200)
                groups = response.json()
                self.assertEqual(groups, json.loads((DIST / path).read_text(encoding="utf-8")))
                self.assertEqual(sum(len(group["words"]) for group in groups.values()), count)
                ids = [uid for group in groups.values() for uid in group["ids"]]
                self.assertEqual(len(set(ids)), count)
                self.assertTrue(all(uid.startswith(name+"-") for uid in ids))
                for group in groups.values():
                    self.assertEqual(len(group["ids"]),len(group["words"]))
                    self.assertEqual(len(group["words"]), len(group["examples"]))
                    for text, reading, translation, recording in group["examples"]:
                        self.assertTrue(text and reading and translation)
                        self.assertNotRegex(reading, "[一-龯～［］]")
                        for suffix in ("", "-slow"):
                            audio = DIST / f"audio/reibun/{recording}{suffix}.mp3"
                            self.assertGreater(audio.stat().st_size, 1000)
                    for kana, _, romaji, meaning in group["words"]:
                        self.assertRegex(kana, "[ぁ-ヺ]")
                        self.assertTrue(romaji and meaning)
                for mode in ("study", "practice"):
                    page = self.client.get(f"/{ROUTES[name]}/{mode}/")
                    self.assertEqual(page.status_code, 200)
                    self.assertIn("Ravenkana", page.text)

    def test_kotoba_examples_keep_the_intended_sense(self):
        cards = {}
        for name in ("mnn1", "mnn2", "jft"):
            groups = self.client.get(f"/api/v1/collections/{name}.json").json()
            for group in groups.values():
                for uid, word, example in zip(group["ids"], group["words"], group["examples"], strict=True):
                    cards[uid] = (word, example)
                    self.assertNotEqual(word[0], example[1].rstrip("。？！"), uid)
                    self.assertNotRegex(word[0], r"[。？！]|(?:ますか|でしょうか|ませんか|ましょう|んですが)$", uid)
        for uid, spelling, context in [
            ("mnn1-000080", "お世話", "これからおせわになります"),
            ("mnn1-001097", "お世話になる", "おせわになりました"),
            ("mnn1-000730", "右へ曲がります", "しんごう"),
            ("mnn2-000130", "お願い", "おねがいがあるんですが"),
            ("mnn2-000674", "問題が出ます", "しけん"),
            ("mnn2-000816", "ボーナスが出ます", "ボーナス"),
            ("jft-000448", "～合う", "たすけあい"),
        ]:
            word, example = cards[uid]
            self.assertEqual(word[1], spelling)
            self.assertIn(context, example[1])

    def test_chapter_lookup(self):
        url = "/api/v1/collections/mnn2/chapters/"
        response = self.client.get(url + "26")
        self.assertEqual(response.json()["words"][0][0], "みます")
        self.assertEqual(self.client.get(url + "1").status_code, 404)
        self.assertEqual(self.client.get(url + "other").status_code, 422)
        self.assertEqual(self.client.get("/api/v1/collections/other.json").status_code, 404)
        self.assertEqual(self.client.get("/data/words.txt").status_code, 404)
