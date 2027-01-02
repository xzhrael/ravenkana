"""Run against the built site with `python tests/exercises.py`."""
import functools
import http.server
import json
from pathlib import Path
import threading

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
dist = root / "dist"
for mode, count in [("bunpou",500),("dokkai",300),("sakubun",200),("choukai",300)]:
    records = json.loads((dist / f"api/v1/exercises/{mode}.json").read_text(encoding="utf8"))
    assert len(records) == len({q["code"] for q in records}) == count
    for topic in range(5):
        group = [q for q in records if q["topic"]==topic]
        assert len(group)==count//5
        assert sum(q["route"]!="jlpt" for q in group)==count*7//50
        for level in ("N5","N4"):
            assert sum(q["level"]==level and q["route"]!="jft" for q in group)==count*7//100
        for q in group:
            assert (dist/q["audio"].split("?")[0]).stat().st_size>1000
            assert len(q["track"]["bars"])==64 and max(q["track"]["bars"])==100
            assert (q["track"]["split"]>0)==(mode in ("choukai","bunpou"))
for name, fields, count in [("dialogues", 7, 30), ("dialogue-readings", 1, 30), ("reading-writing", 7, 30)]:
    rows = (root / "data" / f"{name}.txt").read_text(encoding="utf8").splitlines()
    assert len(rows) == count and len(set(rows)) == count, name
    for n, row in enumerate(rows, 1):
        parts = row.split("|")
        assert len(parts) == fields and all(parts), (name, n)
        if name == "dialogues":
            assert (dist / f"audio/choukai/{n}.mp3").stat().st_size > 1000
            assert len(set(parts[-1].split("/"))) == 3
            assert len(set(parts[2].split("/"))) == 2
        if name == "reading-writing":
            assert len(set(parts[2].split("/"))) == 3


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


handler = functools.partial(Quiet, directory=str(dist))
server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f"http://127.0.0.1:{server.server_port}/kotoba/jft-basic/study/"

def choose(page, parent, value):
    page.click(f"{parent} .choice:visible")
    page.click(f'{parent} [role=option][data-value="{value}"]:visible')


def quick_practice(page):
    def select(name, value):
        page.click(f'.quick-field .choice[aria-label="{name}"]')
        page.click(f'.choice-list:visible [data-value="{value}"]')

    def stats(name):
        return page.evaluate("name=>JSON.parse(localStorage['kotoba.renshuu.quick.'+name])", name)

    def leave():
        page.click(".quick-title button")
        page.click(".quick-round .confirmation .main")

    def answers():
        choices = page.locator(".quick-answers button span").all_inner_texts()
        assert len(set(choices)) == 4 and all(choices), choices
        return choices

    chars = "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん"
    latin = "a i u e o ka ki ku ke ko sa shi su se so ta chi tsu te to na ni nu ne no ha hi fu he ho ma mi mu me mo ya yu yo ra ri ru re ro wa wo n"
    reading = dict(zip(chars, latin.split()))
    page.set_viewport_size({"width": 375, "height": 812})
    assert page.locator(".quick-menu a").count() == 4
    page.click('.quick-menu [data-subject="hiragana"]')
    page.click(".quick-modes button:last-child")
    assert page.is_disabled(".quick-launch button")
    page.click(".quick-modes button:first-child")
    select("Characters", "1")
    page.click(".quick-launch button")
    assert page.locator(".bot").is_hidden()
    assert not page.evaluate("document.querySelector('.quick-round').getAnimations({subtree:true}).length")
    page.keyboard.press("Escape")
    page.wait_for_selector(".quick-round .confirmation[open]")
    page.keyboard.press("Escape")
    page.wait_for_selector(".quick-round .confirmation", state="detached")
    for n in range(10):
        char = page.inner_text(".quick-prompt")
        correct = answers().index(reading[char])
        if not n:
            missed = char
        page.keyboard.press(str((correct + int(n == 0)) % 4 + 1))
        page.wait_for_selector(".quick-feedback")
        assert page.locator("[data-result=correct] span").inner_text() == reading[char]
        assert page.locator("[data-result=wrong]").count() == int(n == 0)
        page.keyboard.press("Enter")
    page.wait_for_selector(".quick-results")
    assert page.inner_text(".quick-ring strong") == "90%"
    assert stats("hiragana") == {"answered": 10, "correct": 9, "best": 1260, "combo": 9, "missed": {missed: "romaji"}}
    page.click(".result-controls .main")
    page.click(".quick-launch button")
    assert page.inner_text(".quick-prompt") == missed
    page.keyboard.press(str(answers().index(reading[missed]) + 1))
    page.click(".quick-feedback .main")
    assert not stats("hiragana")["missed"]
    page.click(".result-controls button")
    page.click(".quick-modes button:nth-child(3)")
    page.click(".quick-launch button")
    cards = page.locator(".quick-board button")
    pairs = cards.locator("span").all_inner_texts()
    assert len(set(pairs)) == 12
    cards.first.click()
    cards.nth(next(i for i in range(1, 12, 2) if pairs[i] != reading[pairs[0]])).click()
    page.wait_for_selector(".quick-board [data-result=wrong]", state="detached")
    for i in range(0, 12, 2):
        cards.nth(pairs.index(reading[pairs[i]])).click()
        cards.nth(i).click()
    page.wait_for_selector(".quick-results")
    assert page.inner_text(".quick-ring span") == "6/7 correct"
    assert stats("hiragana")["missed"] == {pairs[0]: "romaji"}
    page.click(".result-controls button:first-child")
    page.click(".exercise-back")
    page.click('[data-subject="katakana"]')
    select("Characters", "3")
    select("Direction", "kana")
    page.click(".quick-modes button:nth-child(2)")
    page.click(".quick-launch button")
    assert all(len(kana) == 2 for kana in answers())
    page.click(".quick-answers button")
    page.wait_for_selector(".quick-answers button:enabled")
    page.evaluate("window.realNow=Date.now; Date.now=()=>window.realNow()+61000")
    page.wait_for_selector(".quick-results")
    page.evaluate("Date.now=window.realNow")
    assert stats("katakana")["answered"] == 1
    page.goto(base + "?renshuu=kanji")
    page.wait_for_selector(".quick-setup")
    assert page.url.endswith("/kanji/jft-basic/study/?renshuu=kanji")
    page.click(".quick-select a:nth-child(2)")
    select("Chapter", "26")
    assert page.is_disabled(".quick-launch button")
    select("Chapter", "28")
    page.click(".quick-launch button")
    assert page.inner_text(".quick-prompt") == "お願い"
    page.keyboard.press(str((answers().index("おねがい") + 1) % 4 + 1))
    page.click(".quick-feedback .main")
    assert len(stats("kanji.mnn2")["missed"]) == 1
    page.click(".result-controls button:first-child")
    page.click(".quick-select a:last-child")
    assert page.inner_text(".quick-modes small") == "0"
    page.click(".exercise-back")
    page.click('.quick-menu [data-subject="kotoba"]')
    select("Set", "1")
    select("Direction", "listen")
    page.click(".quick-launch button")
    page.wait_for_selector(".quick-paper .say.on")
    page.click(".quick-paper [data-slow]")
    page.wait_for_selector(".quick-paper [data-slow].on")
    answers()
    page.click(".quick-answers button")
    page.click(".quick-explanation [data-reibun] .say")
    page.wait_for_selector(".quick-explanation [data-reibun] .say.on")
    leave()
    assert stats("kotoba.jft")["answered"] == 1
    assert not page.evaluate("Object.keys(localStorage).some(k=>k.includes('fukushuu') || k.endsWith('.perfect'))")
    page.wait_for_function("!!navigator.serviceWorker.controller")
    page.context.set_offline(True)
    page.reload()
    select("Direction", "listen")
    page.click(".quick-launch button")
    page.wait_for_selector(".quick-answers button:enabled")
    leave()
    page.click(".bot .home-link")
    page.click('[aria-label="Renshuu progress"] button:last-child')
    summary = page.inner_text(".quick-summary")
    assert "Kotoba · JFT" in summary and "Kanji · MNN II" in summary and "Best combo 9×" in summary
    page.context.set_offline(False)


with sync_playwright() as p:
    browser = p.chromium.launch(args=["--no-proxy-server"])
    page = browser.new_page(viewport={"width": 320, "height": 670}, reduced_motion="reduce")
    page.set_default_timeout(5000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(base)
    page.click("#studyGrid .tile")
    page.click("#card")
    page.click(".reibun")
    assert page.locator(".sentence rt").all_inner_texts() == ["さかな", "や"]
    assert page.locator(".sentence").evaluate("""s=>{
        const copy=s.cloneNode(true);copy.querySelectorAll('rt').forEach(t=>t.remove());return copy.textContent
    }""") == "魚を焼きます。"
    recording = json.loads((dist/"api/v1/collections/jft.json").read_text(encoding="utf8"))["1"]["examples"][0][3]
    for suffix,selector in [("",":not([data-slow])"),("-slow","[data-slow]")]:
        with page.expect_request(lambda r: f"/audio/reibun/{recording}{suffix}.mp3" in r.url and "x-ravenkana-preload" not in r.headers):
            page.click("#card .back .say"+selector)
        page.wait_for_selector("#card .back .say.on"+selector)
    page.click(".reibun")
    with page.expect_request(lambda r: "/audio/jft/ch01.mp3" in r.url and "x-ravenkana-preload" not in r.headers):
        page.click("#card .back .say:not([data-slow])")
    page.evaluate("localStorage.setItem('kotoba.kanji.pdf.studied','[1]')")
    page.click(".reibun")
    assert page.locator(".sentence rt").all_inner_texts() == ["さかな", "や"]
    page.click(".reibun")
    page.evaluate("""localStorage.setItem('kotoba.kanji.pdf.size10.perfect','{"1":10}')""")
    page.click(".reibun")
    assert page.locator(".sentence rt").all_inner_texts() == ["や"]
    page.evaluate("localStorage.removeItem('kotoba.kanji.pdf.size10.perfect')")
    page.evaluate("localStorage.removeItem('kotoba.kanji.pdf.studied')")
    page.click("#close")
    page.click(".bot .exercises-link")
    page.wait_for_selector("#exercises")
    assert page.locator(".exercise-list a").count() == 4
    assert not page.locator(".exercise-back").count()
    for width in (320, 360, 375, 768, 1200):
        page.set_viewport_size({"width": width, "height": 750})
        assert page.evaluate("""() => {
            const panel = document.querySelector('#exercises');
            const nav = document.querySelector('.bot').getBoundingClientRect();
            return panel.scrollWidth <= panel.clientWidth && nav.left >= 0 && nav.right <= innerWidth;
        }"""), width
    quick_practice(page)
    page.set_viewport_size({"width": 1200, "height": 750})
    page.goto(base)
    page.click(".review-link")
    assert page.is_checked(".review-toggle input")
    page.click(".side [data-source=jft]")
    page.click('[data-go="practice"]')
    page.click('[aria-label="Practice settings"]')
    choose(page, "#practicePanel", "1")
    page.click("dialog .main")
    page.click('#practiceGrid [data-ch="1"]')
    page.click("#start")
    page.click("[data-act=again]")
    page.click("[data-act=got]")
    key = "kotoba.fukushuu.jft.ids"
    schedule = page.evaluate("k => JSON.parse(localStorage.getItem(k))", key)
    assert schedule["jft-000001"]["step"] == 0
    page.evaluate("""k => {
        const data = JSON.parse(localStorage.getItem(k));
        data["jft-000001"].due--;
        localStorage.setItem(k, JSON.stringify(data));
    }""", key)
    page.goto(base + "?renshuu=fukushuu")
    page.click(".lesson .main")
    assert page.inner_text("#card .front rt")=="さかな"
    page.click("#card")
    page.click("[data-act=got]")
    assert page.evaluate("k => JSON.parse(localStorage.getItem(k))['jft-000001'].step", key) == 1
    page.click('[data-end=back]')
    page.click('.side [data-source=jft]')
    page.click('[data-go=practice]')
    page.click('[aria-label="Practice settings"]')
    page.click('dialog label:nth-of-type(2)')
    page.keyboard.press("Escape")
    page.reload()
    page.wait_for_selector('#practiceGrid .tile')
    assert page.locator('dialog input').last.is_checked()
    page.click('#start')
    assert page.inner_text('#card .front .arti') == 'ikan'
    assert not page.locator('#card .front .say').count()
    page.click('#card')
    assert page.inner_text('#card .back .word') == '魚'
    page.click('#card .back [data-slow]')
    page.wait_for_selector('#card .say.on')
    page.click('[data-act=again]')
    page.click('[data-act=got]')
    page.wait_for_selector('.done')
    page.set_viewport_size({"width": 320, "height": 670})
    for mode in ("bunpou", "choukai", "dokkai", "sakubun"):
        page.goto(base + "?renshuu=" + mode)
        if mode=="dokkai":
            page.wait_for_selector(".reading-list button")
            assert page.locator(".reading-list button").count()==20
            page.click(".reading-list button")
            page.wait_for_selector(".reader ruby rt")
            assert "さかな" in page.locator(".reader rt").all_inner_texts()
            page.wait_for_function("document.querySelector('#narration').duration > 0")
            for selector in [".bot",".exercise-back",".dokkai-mode"]:
                assert not page.locator(selector).is_visible()
            page.click(".reader .say")
            page.wait_for_function("document.querySelector('#narration').currentSrc.includes('-slow.mp3') && document.querySelector('#narration').duration>0")
            page.wait_for_function("document.querySelector('#narration').currentTime>0")
            page.click(".reader .bookmark")
            page.goto(base.replace("kotoba/jft-basic","kanji/jft-basic"))
            page.click("#studyGrid .tile")
            page.wait_for_selector("#card .word")
            page.click("#card")
            page.click(".reibun")
            assert "さかな" in page.locator(".sentence rt").all_inner_texts()
            page.goto(base.replace("kotoba/jft-basic/study","kanji/jft-basic/practice"))
            page.click('#practiceGrid [data-ch="1"]')
            page.click("#start")
            for _ in range(10):
                page.keyboard.press("ArrowRight")
            page.click("[data-end=back]")
            page.wait_for_selector('#practiceGrid [data-ch="1"] .perfect')
            page.goto(base+"?renshuu=dokkai")
            assert "Bookmarked" in page.inner_text(".reading-list button")
            page.click(".reading-list button")
            page.wait_for_selector(".reader rt")
            assert "さかな" not in page.locator(".reader rt").all_inner_texts()
            assert "いちば" in page.locator(".reader rt").all_inner_texts()
            page.click(".lookup")
            page.click(".reader .translation")
            assert page.locator(".story-line [lang=id]").count()==5
            page.click(".reader [aria-label=Close]")
            page.locator(".reading-list button").nth(2).click()
            page.click(".reader .translation")
            assert page.locator(".story-chat .story-line [lang=id]").count()==4
            assert page.locator(".turn-play b").all_inner_texts()==["A","B","A","B"]
            page.locator(".turn-play").nth(1).click()
            page.wait_for_selector(".story-chat .conversation > div:nth-child(2)[aria-current=true]")
            page.wait_for_function("""()=>{const clip=document.querySelector('#readingTurn');
                return clip.currentSrc.includes('/turns/2-1.mp3') && clip.currentTime>0 && document.querySelector('#narration').paused}""")
            page.locator(".turn-play").last.click()
            page.wait_for_function("document.querySelector('#readingTurn').currentSrc.includes('/turns/2-3.mp3') && document.querySelector('#readingTurn').currentTime>0")
            page.click(".reader .say")
            page.wait_for_function("document.querySelector('#readingTurn').currentSrc.includes('/turns/2-slow-3.mp3') && document.querySelector('#readingTurn').currentTime>0")
            page.click(".reader [aria-label=Close]")
            page.click(".dokkai-mode button:last-child")
        page.wait_for_selector(".exercise-list button")
        assert page.locator(".exercise-list button svg").count() == 6
        assert page.locator(".exercise-back").is_visible()
        page.click(".exercise-list button")
        for i in range(6):
            if mode!="choukai":
                assert not page.locator(".lesson .player").count()
            if mode == "sakubun":
                page.fill("textarea", "パンをください。")
                page.click(".lesson .main")
                page.wait_for_selector(".review-toggle")
            else:
                if mode == "choukai":
                    page.click('[aria-label="Play speaker A"]')
                    page.click('[aria-label="Play speaker B"]')
                    page.click('[aria-label="Pause speaker B"]')
                    assert page.evaluate("document.querySelector('audio').currentTime") > 0
                    page.click('[aria-label="Play dialogue"]')
                    page.click('[aria-label="Pause dialogue"]')
                    page.click('[aria-label="Dialogue volume"]')
                    page.fill('.player label input','65')
                    assert page.evaluate("document.querySelector('audio').volume") == .65
                    page.keyboard.press("Escape")
                    assert not page.locator("#dialogueLevel").count()
                    assert not page.locator(".conversation").count()
                page.click(".choices button")
                page.wait_for_selector(".explain")
                if mode in ("bunpou","choukai"):
                    assert page.locator(".conversation").count()==1
                    assert page.locator(".conversation [lang=id]").count()==2
            if i==0:
                page.click(".player .play-dialogue")
                page.wait_for_function("document.querySelector('.player audio').currentTime>0")
                page.click(".player .say")
                assert page.evaluate("document.querySelector('.player audio').playbackRate")==0.75
                page.click(".player .say")
                assert page.evaluate("document.querySelector('.player audio').playbackRate")==1
            assert page.evaluate("document.querySelector('#exercises').scrollWidth <= innerWidth")
            page.click(".lesson .main")
        assert "complete" in page.inner_text(".lesson h2")
    page.goto(base+"?renshuu=bunpou")
    page.click(".bank-tools .set-size")
    page.click("#questionSettings label:last-child")
    page.click("#questionSettings .main")
    page.click(".exercise-list button:last-child")
    first = page.inner_text(".conversation")
    page.click(".choices button")
    page.wait_for_selector(".explain")
    page.click(".round button")
    page.reload()
    page.click(".bank-tools .btn:visible")
    assert page.locator(".explain").is_visible()
    page.click(".lesson .main")
    assert first!=page.inner_text(".conversation")
    page.goto(base+"?renshuu=sakubun")
    assert "N4" in page.inner_text(".bank-tools .set-size")
    page.click(".exercise-list button")
    page.fill("textarea","また明日。")
    page.reload()
    page.click(".bank-tools .btn:visible")
    assert page.input_value("textarea")=="また明日。"
    page.goto(base+"?renshuu=dokkai")
    group = json.loads((dist/"api/v1/exercises/dokkai.json").read_text(encoding="utf8"))
    group = [q for q in group if q["topic"]==0 and q["route"]!="jft" and q["level"]=="N4"]
    page.evaluate("""seen=>localStorage.setItem('kotoba.renshuu.dokkai.seen',JSON.stringify(seen))""",
                  {q["code"]:i+1 for i,q in enumerate(group[:-2])})
    page.reload()
    assert page.inner_text(".new-count")=="2 new"
    page.click(".exercise-list button")
    for q in range(2):
        assert page.locator(".passage").evaluate("p=>{const c=p.cloneNode(true);c.querySelectorAll('rt').forEach(t=>t.remove());return c.textContent}") in [r["data"][0] for r in group[-2:]]
        page.click(".choices button")
        page.click(".lesson .main")
    page.reload()
    assert page.inner_text(".new-count")=="All seen"
    page.click(".exercise-list button")
    page.click(".confirmation .main")
    assert page.locator(".passage").evaluate("p=>{const c=p.cloneNode(true);c.querySelectorAll('rt').forEach(t=>t.remove());return c.textContent}")==group[0]["data"][0]
    page.evaluate("localStorage.removeItem('kotoba.renshuu.filter')")
    page.wait_for_function("!!navigator.serviceWorker.controller")
    page.context.set_offline(True)
    page.goto(base + "?renshuu=choukai")
    page.click(".exercise-list button")
    page.click('[aria-label="Play dialogue"]')
    page.wait_for_function("document.querySelector('audio').currentTime > 0")
    page.goto(base + "?renshuu=dokkai")
    page.click(".dokkai-mode button:first-child")
    page.locator(".reading-list button").nth(2).click()
    page.locator(".turn-play").last.click()
    page.wait_for_function("document.querySelector('#readingTurn').currentTime>0")
    page.click(".reader .say")
    page.wait_for_function("document.querySelector('#readingTurn').currentSrc.includes('2-slow-3.mp3') && document.querySelector('#readingTurn').currentTime>0")
    page.goto(f"http://127.0.0.1:{server.server_port}/")
    page.wait_for_selector("#homeStart")
    assert "opened" in page.inner_text('#home a[href$="renshuu=dokkai"]')
    page.click(".home-review:first-child")
    choose(page, ".planner", "10")
    page.click(".review-toggle input")
    page.click(".bot .home-link")
    assert page.inner_text(".home-review:first-child") == "MNN · Paused"
    assert page.evaluate("document.querySelector('link[rel=manifest]').href.endsWith('/manifest.webmanifest')")
    assert not errors, errors
    page.click(".preferences > button:visible")
    choose(page, ".preferences", "dark")
    with page.expect_download() as exported:
        page.click("text=Export progress")
    backup=exported.value.path()
    saved=json.loads(backup.read_text(encoding="utf8"))["data"]
    other=browser.new_page(reduced_motion="reduce",viewport={"width":320,"height":680})
    other.set_default_timeout(5000)
    other.goto(base)
    other.click(".preferences > button:visible")
    upload=other.locator(".preferences input")
    upload.set_input_files({"name":"bad.json","mimeType":"application/json","buffer":b"{}"})
    other.wait_for_selector(".preferences [role=alert]")
    upload.set_input_files(backup)
    with other.expect_event("load"):
        other.click(".confirmation .main")
    other.wait_for_selector("html.dark .review-link")
    assert other.evaluate("key=>localStorage.getItem(key)",key)==saved[key]
    other.click(".bot .home-link")
    assert other.inner_text(".home-review:first-child") == "MNN · Paused"
    assert other.evaluate("localStorage['kotoba.mnn.round']") == "10"
    assert other.evaluate("localStorage['kotoba.recent']") == saved["kotoba.recent"]
    for k in ("hiragana", "katakana", "kanji.mnn2", "kotoba.jft"):
        name = f"kotoba.renshuu.quick.{k}"
        assert other.evaluate("key=>localStorage[key]", name) == saved[name]
    assert "opened" in other.inner_text('#home a[href$="renshuu=dokkai"]')
    other.goto(base)
    other.evaluate("""()=>{
        localStorage.clear();
        const schedule={};
        for(let i=1;i<=40;i++)schedule[i]={due:1,step:2};
        localStorage.setItem('kotoba.fukushuu.jft',JSON.stringify(schedule));
        localStorage.setItem('kotoba.jft.layout',JSON.stringify({1:['jft-999999','jft-000002','jft-000001']}));
        localStorage.setItem('kotoba.jft.studied','[1,3]');
        localStorage.setItem('kotoba.jft.last','{"ch":1,"i":2}');
        localStorage.setItem('kotoba.jft.size35.perfect','{"1":3}');
    }""")
    for _ in range(2):
        other.reload()
        other.wait_for_selector(".review-link")
        assert other.inner_text(".review-link")=="Review today: 40"
        assert other.evaluate("JSON.parse(localStorage['kotoba.jft.studied'])")==[1]
        assert other.evaluate("JSON.parse(localStorage['kotoba.jft.last']).i")==0
        assert other.evaluate("localStorage['kotoba.jft.size35.perfect']")=="{}"
        assert other.evaluate("JSON.parse(localStorage['kotoba.fukushuu.jft.ids'])['jft-000002'].step")==2
    other.click(".review-link")
    other.wait_for_selector(".planner .main")
    assert other.inner_text(".planner .main")=="Review 30 cards"
    for size,count in [("10",10),("all",40)]:
        choose(other, ".planner", size)
        assert other.inner_text(".planner .main")==f"Review {count} cards"
    other.click(".planner .main")
    assert other.evaluate("S.total")==40
    browser.close()
server.shutdown()
print("Renshuu: Quick and Skill Practice, backups, schedule, audio, Reibun and mobile layout ok")
