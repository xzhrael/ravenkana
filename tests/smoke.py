"""Open the built site, study, practice and play audio. Run: python tests/smoke.py"""
import functools, http.server, pathlib, threading
from playwright.sync_api import sync_playwright
dist = pathlib.Path(__file__).resolve().parent.parent / "dist"
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(dist)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
root = f"http://127.0.0.1:{srv.server_port}"
url = root + "/kotoba/mnn-1/study/"


def check_ring(page, action):
    # Compare the hole and SVG tip after all perspective and page transforms.
    distance = page.evaluate("""async action => {
        document.querySelector(`[data-act="${action}"]`).click();
        const flying = action === "next" ? stage.querySelector(".leaving") : card;
        const wire = stage.querySelector(".thread path");
        const centre = document.createElement("i");
        let max = 0;
        do {
            const face = flying.classList.contains("blank") ? flying : flying.querySelector(".face.front");
            const hole = getComputedStyle(face, "::before");
            centre.style.cssText = `position:absolute;width:0;height:0;left:${hole.left};top:${hole.top}`;
            face.append(centre);
            const {x, y} = centre.getBoundingClientRect();
            const tip = wire.getPointAtLength(wire.getTotalLength()).matrixTransform(wire.getScreenCTM());
            max = Math.max(max, Math.hypot(x - tip.x, y - tip.y));
            centre.remove();
            await new Promise(requestAnimationFrame);
        } while (S.busy);
        return max;
    }""", action)
    assert distance < 0.5, (action, distance)


def check_mode_switch(page, reduced=False):
    state = page.evaluate("""() => {
        const study = document.getElementById("studyPanel");
        const practice = document.getElementById("practicePanel");
        for (const m of ["practice", "study", "practice", "study"])
            document.querySelector(`[data-go="${m}"]`).click();
        const reveals = [...study.querySelectorAll(".tile")].map(t =>
            t.getAnimations().filter(a => a.id === "reveal").map(a => a.effect.getTiming().delay));
        return [study.hidden, study.inert, practice.inert, practice.hidden, reveals];
    }""")
    assert state[:4] == [False, False, True, reduced], state
    reveals = state[4]
    assert all(len(delays) == (0 if reduced else 1) for delays in reveals), reveals
    if not reduced:
        assert reveals[0][0] < reveals[1][0]
        page.wait_for_selector("#practicePanel", state="hidden")


def touch(cdp, kind, x=0, y=0):
    points = [] if kind == "touchEnd" else [{"x": x, "y": y, "id": 1, "radiusX": 1, "radiusY": 1, "force": 1}]
    cdp.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": points})


def drag(cdp, x, y0, y1, steps=8):
    touch(cdp, "touchStart", x, y0)
    for i in range(1, steps + 1):
        touch(cdp, "touchMove", x, y0 + (y1 - y0) * i / steps)


def choose(page, parent, value):
    page.click(f"{parent} .choice:visible")
    page.click(f'{parent} [role=option][data-value="{value}"]:visible')


with sync_playwright() as p:
    browser = p.chromium.launch(args=["--no-proxy-server"])
    page = browser.new_page(viewport={"width": 320, "height": 680}, reduced_motion="reduce")
    page.set_default_timeout(6000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(root + "/index.html")
    page.wait_for_selector("#homeStart")
    page.evaluate("""() => Object.assign(localStorage, {
        'kotoba.seen':'{"1":3}', 'kotoba.studied':'[2,4,4,99999]',
        'kotoba.jft.studied':'[36]', 'kotoba.jft.last':'{"ch":2,"i":15}',
        'kotoba.jft.size35.perfect':'{"1":35,"2":32}',
        'kotoba.renshuu.bunpou.seen':'{"q":1}', 'kotoba.renshuu.bunpou.results':'{"q":true}',
        'kotoba.fukushuu.mnn2.ids':'{"mnn2-000001":{"due":1,"step":0},"mnn2-000002":{"due":1,"step":0}}',
        'kotoba.fukushuu.jft.ids':'{"jft-000001":{"due":1,"step":0}}'
    })""")
    page.reload()
    page.wait_for_selector(".home-paper div")
    assert page.inner_text("#home .head p") == "Cards studied: MNN 4 · JFT 1"
    assert page.inner_text(".home-continue p") == "Set 2 · Card 1 of 35"
    assert "1 of 1 correct" in page.inner_text('#home a[href$="renshuu=bunpou"]')
    assert page.locator(".home-review").all_inner_texts() == ["MNN · 2 due", "JFT · 1 due"]
    assert page.locator(".bot .tab").count() == 4
    page.focus('.bot [data-family="MNN"]')
    page.keyboard.press("Enter")
    page.keyboard.press("Tab")
    assert page.locator("#nav-MNN [data-source=mnn1]:focus").count() == 1
    assert page.inner_text("#nav-MNN .review-link span") == "2 due"
    page.keyboard.press("Escape")
    assert page.locator('.bot [data-family="MNN"][aria-expanded=false]:focus').count() == 1
    assert not page.evaluate("document.querySelector('#home').getAnimations({subtree:true}).length")
    page.click(".home-decks .mode button:last-child")
    assert page.inner_text('.home-decks a[href$="kotoba/jft-basic/practice/"] .deck-summary span') == "1 / 18"
    page.click('.home-decks a[href$="kotoba/jft-basic/practice/"]')
    page.wait_for_selector("#practiceGrid .tile")
    assert page.url.endswith("/kotoba/jft-basic/practice/")
    page.go_back()
    page.click(".home-review:first-child")
    page.wait_for_selector(".planner .main")
    assert page.url.endswith("/kotoba/mnn-2/study/?review=today")
    assert page.locator(".review-decks .tile").count() == 2
    assert "JFT" not in page.inner_text(".review-decks")
    choose(page, ".planner", "10")
    page.click(".review-toggle input")
    page.click(".bot .home-link")
    assert page.inner_text(".home-review:first-child") == "MNN · Paused"
    page.click(".home-review:last-child")
    page.wait_for_selector(".planner .main")
    assert page.url.endswith("/kotoba/jft-basic/study/?review=today")
    assert "MNN" not in page.inner_text(".review-decks")
    assert page.get_attribute(".planner .choice", "data-value") == "30"
    page.click(".bot .home-link")
    page.focus("#homeStart")
    page.keyboard.press("Enter")
    page.wait_for_selector("#card .front .word")
    assert page.inner_text("#count") == "1 / 35"
    page.keyboard.press("ArrowRight")
    page.wait_for_function("document.getElementById('count').textContent==='2 / 35'")
    page.go_back()
    page.wait_for_selector("#homeStart")
    assert page.inner_text("#home .head p") == "Cards studied: MNN 4 · JFT 2"
    assert page.inner_text(".home-continue p") == "Set 2 · Card 2 of 35"
    assert page.evaluate("JSON.parse(localStorage['kotoba.recent'])") == "jft"
    page.click(".bot [data-family=MNN]")
    page.click(".bot [data-family=JFT]")
    assert page.locator(".nav-options:visible").count() == 1
    assert page.inner_text("#nav-JFT .review-link span") == "1 due"
    page.click("#nav-JFT .review-link")
    page.wait_for_selector(".planner .main")
    assert page.locator(".bot [data-family=JFT][aria-current]").count() == 1
    page.click(".planner .main")
    assert page.evaluate("S.total === 1 && source === 'jft'")
    page.click("[data-act=got]")
    page.go_back()
    page.wait_for_selector("#homeStart")
    assert page.inner_text(".home-review:last-child") == "JFT · 0 due"
    assert page.evaluate("JSON.parse(localStorage['kotoba.fukushuu.mnn2.ids'])['mnn2-000001'].due") == 1
    page.evaluate("""() => {
        localStorage.clear();
        Object.assign(localStorage, {
            'kotoba.kanji.seen':'{"1":2}', 'kotoba.kanji.last':'{"ch":1,"i":0}',
            'kotoba.fukushuu':'off', 'kotoba.round':'all'
        });
    }""")
    page.reload()
    page.wait_for_selector(".home-paper div")
    assert page.inner_text("#home .head p") == "Cards studied: MNN 0 · JFT 2"
    assert page.inner_text(".home-continue p") == "Set 22 · Card 10 of 10"
    assert page.evaluate("JSON.parse(localStorage['kotoba.kanji.pdf.studied'])") == [220, 524]
    assert page.locator(".home-review").all_inner_texts() == ["MNN · Paused", "JFT · Paused"]
    page.click(".home-review:last-child")
    page.click(".review-toggle input")
    assert page.get_attribute(".planner .choice", "data-value") == "all"
    page.click(".bot .home-link")
    assert page.locator(".home-review").all_inner_texts() == ["MNN · Paused", "JFT · 0 due"]
    assert not errors, errors
    page.close()
    print("Home: study, first-try checks, reviews, exercise history and resume ok")
    for width, height in [(1440, 900), (375, 667)]:
        page = browser.new_page(viewport={"width": width, "height": height})
        errors, audio = [], []
        page.on("pageerror", lambda e: errors.append(str(e)))
        preloads = []
        page.on("response", lambda r: "/audio/" in r.url and
                (preloads if "x-ravenkana-preload" in r.request.headers else audio).append(r.status))
        page.goto(root + "/")
        page.wait_for_selector("#homeStart")
        assert page.inner_text("#home .head p") == "Cards studied: MNN 0 · JFT 0"
        assert page.locator(".home-link[aria-current]:visible").count() == 1
        page.click('.home-decks a[href$="kotoba/mnn-1/study/"]')
        page.wait_for_selector("#studyGrid .tile")
        assert page.url.endswith("/kotoba/mnn-1/study/")
        assert "Ravenkana" in page.title()
        assert page.evaluate("document.querySelector('#heading').getBoundingClientRect().top >= 0")
        check_mode_switch(page)
        page.click('#studyGrid [data-ch="1"]')
        page.click("#volumeToggle")
        page.keyboard.press("Home")
        page.keyboard.press("ArrowRight")
        assert page.inner_text("#level") == "1%"
        assert page.inner_text("#count") == "1 / 32"
        page.keyboard.press("Escape")
        assert page.locator("#volumeBox").is_hidden()
        page.click(".card .front .say[data-slow]")
        page.wait_for_selector("#card .say.on")
        assert page.evaluate("Math.abs(gain.gain.value-.01)<.001")
        page.click("#volumeToggle")
        page.keyboard.press("End")
        page.keyboard.press("Escape")
        page.wait_for_function("gain.gain.value>.99")
        check_ring(page, "next")
        assert page.inner_text("#count") == "2 / 32"
        check_ring(page, "prev")
        assert page.inner_text("#count") == "1 / 32"
        assert page.locator(".leaving").count() == 0
        page.click("#close")
        page.click('[data-go="practice"]')
        page.click('#practiceGrid [data-ch="1"]')
        page.click("#start")
        page.click("#card")
        assert page.locator("#card.flipped .back .arti").count() == 1
        assert page.locator("#card .back .body > *").count() == 1
        assert audio == [200] and not errors, (audio, errors)
        assert preloads and all(status == 200 for status in preloads)
        if width == 1440:
            page.click(".side .home-link")
            page.click("#homeStart")
            page.wait_for_selector("#session .front .word")
            page.click(".side .exercises-link")
            page.wait_for_selector("#exercises .exercise-list")
            assert page.locator(".side .exercises-link[aria-current]").count() == 1
            assert not errors, errors
        print(width, "ok")
        page.close()

    page=browser.new_page(viewport={"width":768,"height":1024},reduced_motion="reduce",has_touch=True)
    errors, audio = [], []
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.on("response",lambda r:"/audio/" in r.url and "x-ravenkana-preload" not in r.request.headers and audio.append((r.url.split("/audio/")[1].split("?")[0],r.status)))
    page.goto(url)
    page.wait_for_selector("#studyGrid .tile")
    check_mode_switch(page, reduced=True)
    assert page.evaluate("Object.keys(library)")==["mnn1"]
    page.evaluate("localStorage.setItem('kotoba.volume','35')")
    page.evaluate("localStorage.setItem('kotoba.last',JSON.stringify({ch:1,i:21}))")
    page.reload()
    page.wait_for_selector("#resume")
    for width in (320,375,660,661,768,890,1024):
        page.set_viewport_size({"width":width,"height":1024})
        mode=page.locator(".mode").bounding_box()
        resume=page.locator("#resume").bounding_box()
        if width<=660:
            assert resume["y"]>=mode["y"]+mode["height"]
            assert resume["x"]==mode["x"] and resume["width"]==mode["width"]
        else:
            assert resume["x"]>=mode["x"]+mode["width"]
            assert resume["y"]==mode["y"] and resume["height"]==mode["height"]
    page.set_viewport_size({"width":768,"height":1024})
    page.click("[data-go=practice]")
    assert page.locator("#resume").is_hidden()
    page.click("[data-go=study]")
    page.click("#resume")
    assert page.input_value("#volume")=="35"
    assert page.inner_text("#card .front .word")=="わたしたち"
    page.keyboard.press("Space")
    assert page.locator("#card.flipped .back .body:focus").count()==1
    page.keyboard.press("Enter")
    assert page.locator("#card:not(.flipped) .front .body:focus").count()==1
    page.click("#card .front .say:not([data-slow])")
    page.wait_for_selector("#card .say.on")
    page.keyboard.press("Escape")

    def switch(source):
        family = "MNN" if source.startswith("mnn") else "JFT"
        page.click(f'.bot [data-family="{family}"]')
        assert page.locator(".bot [data-source]").count() == 2
        page.click(f'.bot [data-source="{source}"]')
        page.wait_for_function("id => source === id", arg=source)
        page.wait_for_function("""() => [...document.querySelectorAll('.bot .tab')].every(a =>
            (a.querySelector('span').offsetWidth > 0) === a.hasAttribute('aria-current'))""")
        assert page.locator(".bot .tab[aria-current]").get_attribute("data-family")==family

    for source,first,last,word in [("mnn2",26,50,"みます"),("jft",1,18,"魚"),("kanji",1,76,"魚")]:
        switch(source)
        assert page.locator("#resume").is_hidden()
        assert page.evaluate("[...document.querySelectorAll('#studyGrid .tile')].map(b=>+b.dataset.ch)")==list(range(first,last+1))
        page.click(f'#studyGrid [data-ch="{first}"]')
        assert page.inner_text("#card .word")==word
        if source != "mnn2":
            size = "35" if source == "jft" else "10"
            assert page.inner_text("#count") == f"1 / {size}"
        assert page.locator("#card .front .kana").count()==int(source=="jft")
        assert page.locator(".bot").is_hidden()
        page.click("#card .front [data-slow]")
        page.wait_for_selector("#card .say.on")
        page.click("#card")
        assert page.locator("#card.flipped .back .body > *").count()==(3 if source=="kanji" else 2)
        assert page.locator("#card .back .rule").count()==0
        assert page.locator("#card .back .kana").count()==int(source=="kanji")
        if source=="kanji":
            assert page.inner_text("#card .back .kana")=="さかな"
        assert page.inner_text("#card .back .romaji")==page.evaluate("current().w[2]")
        assert page.inner_text("#card .back .arti")==page.evaluate("current().w[3]")
        page.click("#card .reibun")
        assert page.inner_text("#card .sentence")
        if source=="mnn2":
            assert "のど" in page.inner_text("#card .sentence")
        page.click("#card .reibun")
        page.click("#close")
        if source != "mnn2":
            assert page.get_attribute("#practicePanel .choice", "data-value") == size
            if source == "kanji":
                page.click('#studyGrid [data-ch="62"]')
                for _ in range(3):
                    page.keyboard.press("ArrowRight")
                assert page.inner_text("#count") == "4 / 10"
                page.click("#card .front .say:not([data-slow])")
                page.wait_for_selector("#card .say.on")
                assert audio.pop() == ("kanji/ch32.mp3", 200)
                page.click("#close")
            choose(page, "#studyPanel", "20")
    assert audio==[(f,200) for f in ["supplement/ch01.mp3","mnn2/sl26.mp3","jft/sl01.mp3","kanji/sl01.mp3"]],audio

    page.click("[data-go=practice]")
    assert page.url.endswith("/kanji/jft-basic/practice/")
    page.go_back()
    page.wait_for_selector("#studyGrid .tile")
    page.go_forward()
    page.wait_for_selector("#practiceGrid .tile")
    for width in (320,375,768,1440):
        page.set_viewport_size({"width":width,"height":800})
        assert page.evaluate("""() => {
          const rect = selector => document.querySelector(selector).getBoundingClientRect();
          const row = ['#numbers','#all','#none'].map(rect);
          const brand = rect('.compact-brand'), title = rect('.collection');
          return row.every(r=>r.height>=44 && r.top===row[0].top && r.right<=innerWidth)
            && (!brand.width || brand.right<=title.left || brand.bottom<=title.top)
            && document.querySelector('#library').scrollWidth<=innerWidth;
        }""")
    page.set_viewport_size({"width":768,"height":1024})
    assert page.get_attribute("#all","aria-label")=="Select all"
    assert page.get_attribute("#none","aria-label")=="Clear selection"
    assert page.input_value("#numbers")==""
    page.click("#all")
    page.wait_for_selector("#start")
    assert page.inner_text("#goSub")=="752 cards"
    for invalid in ["0", "753", "20-10", "3,abc"]:
        page.fill("#numbers",invalid)
        assert page.get_attribute("#numbers","aria-invalid")=="true"
        assert page.evaluate("go.inert")
    page.fill("#numbers","144-194, 220-270, 144, 250-251")
    assert page.inner_text("#goSub")=="102 cards"
    page.click("#start")
    assert page.evaluate("S.list.map(c=>(c.ch-1)*20+c.index+1).sort((a,b)=>a-b)")==list(range(144,195))+list(range(220,271))
    assert page.evaluate("[...S.eligible]")==[9,12,13]
    page.click("#close")
    page.fill("#numbers","613-614,752")
    page.press("#numbers","Enter")
    assert page.evaluate("S.list.map(c=>[c.ch,c.index]).sort()")==[[31,12],[32,0],[38,18]]
    page.click("#close")
    page.click("#none")
    page.click('[data-group="6"]')
    page.wait_for_selector("#start")
    assert page.inner_text("#goSub")=="93 cards"
    page.click('[data-group="6"]')
    page.click('#practiceGrid [data-ch="1"]')
    page.click('#practiceGrid [data-ch="2"]')
    page.click("#start")
    assert page.locator("#card .front .kana, #card .back .romaji").count()==0
    missed=page.evaluate("current().ch")
    passed=3-missed
    page.click("[data-act=again]")
    for _ in range(40):
        page.keyboard.press("ArrowRight")
    assert page.inner_text("#num")=="39"
    page.click("[data-end=missed]")
    page.click("[data-act=got]")
    page.click("[data-end=back]")
    page.reload()
    page.wait_for_selector("#practiceGrid .tile")
    assert page.locator(f'#practiceGrid [data-ch="{missed}"] .perfect').is_hidden()
    completed=page.locator(f'#practiceGrid [data-ch="{passed}"]')
    assert completed.locator(".perfect").is_visible()
    page.click("#none")
    completed.click()
    assert completed.get_attribute("aria-pressed")=="true"
    page.click("#start")
    assert page.inner_text("#count")=="0 / 20"
    page.keyboard.press("Escape")
    switch("jft")
    assert page.locator('#practiceGrid .perfect:visible').count()==0
    assert page.locator('#practiceGrid [aria-pressed=true]').count()==0
    page.click('#practiceGrid [data-ch="31"]')
    page.click("#start")
    for _ in range(13):
        page.keyboard.press("ArrowRight")
    assert page.locator(".done .perfect").is_visible()
    page.click("[data-end=back]")
    assert page.locator('#practiceGrid [data-ch="31"] .perfect').is_visible()
    assert page.locator("#practicePanel [role=option]").count()==60
    page.click('[aria-label="Practice settings"]')
    choose(page, "#practicePanel", "60")
    page.keyboard.press("Escape")
    assert page.locator("#practiceGrid .tile").count()==11
    assert page.locator("#practiceGrid .perfect:visible").count()==0
    page.click("[data-go=study]")
    assert page.get_attribute("#studyPanel .choice", "data-value")=="60"
    page.click('#studyGrid [data-ch="2"]')
    assert page.inner_text("#count")=="1 / 60"
    page.click('#card .front [data-slow]')
    page.wait_for_selector('#card .say.on')
    assert audio[-1]==("jft/sl04.mp3",200)
    page.click("#close")
    choose(page, "#studyPanel", "20")
    assert "Set 4" in page.inner_text("#resume")
    page.click("[data-go=practice]")
    assert page.locator('#practiceGrid [data-ch="31"] .perfect').is_visible()
    page.click('[aria-label="Practice settings"]')
    choose(page, "#practicePanel", "60")
    page.click("dialog .main")
    switch("kanji")
    assert page.locator("#practicePanel [role=option]").count()==30
    assert page.get_attribute("#practicePanel .choice", "data-value")=="20"
    assert page.inner_text("label[for=numbers]")=="Custom card range"
    page.fill("#numbers","613-614, 752")
    page.click('[aria-label="Practice settings"]')
    choose(page, "#practicePanel", "30")
    page.click("dialog .main")
    page.reload()
    page.wait_for_selector("#practiceGrid .tile")
    assert page.get_attribute("#practicePanel .choice", "data-value")=="30"
    assert page.inner_text("#goSub")=="3 cards"
    page.click("#start")
    assert page.evaluate("S.list.map(c=>[c.ch,c.index]).sort()")==[[21,12],[21,13],[26,1]]
    page.click("#close")
    page.click("[data-go=study]")
    page.click('#studyGrid [data-ch="26"]')
    assert page.inner_text("#count")=="1 / 2"
    page.click("#card .front [data-slow]")
    page.wait_for_selector("#card .say.on")
    assert audio[-1]==("kanji/sl38.mp3",200)
    page.click("#close")
    choose(page, "#studyPanel", "1")
    assert page.locator("#studyGrid .tile").count()==752
    assert "Set 751" in page.inner_text("#resume")
    choose(page, "#studyPanel", "20")
    assert "Set 38" in page.inner_text("#resume")
    switch("jft")
    assert page.get_attribute("#studyPanel .choice", "data-value")=="60"
    switch("mnn1")
    assert page.locator(".set-size").count()==0
    assert not errors,errors
    print("tablet, collections, audio and perfect scores ok")
    page.close()

    # Custom pull-to-refresh on touch screens
    ctx = browser.new_context(viewport={"width": 375, "height": 667}, has_touch=True)
    page = ctx.new_page()
    cdp = ctx.new_cdp_session(page)
    errors, loads = [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("load", lambda: loads.append(1))
    page.goto(url)
    page.wait_for_selector("#studyGrid .tile")
    page.evaluate("""localStorage.setItem('kotoba.volume','35');
        localStorage.setItem('kotoba.last',JSON.stringify({ch:1,i:21}))""")
    page.reload()
    page.wait_for_selector("#resume")
    baseline = len(loads)
    stored = page.evaluate("JSON.stringify(Object.fromEntries(Object.entries(localStorage).sort()))")

    def pull_state():
        return page.evaluate("""() => {
            const el = document.getElementById('pullRefresh'), r = el.getBoundingClientRect(), s = getComputedStyle(el);
            return {state: el.dataset.state, label: el.getAttribute('aria-label') || '', top: r.top, left: r.left, width: r.width,
                opacity: +s.opacity, bg: s.backgroundColor, turn: el.style.getPropertyValue('--turn'),
                scroll: document.getElementById('library').scrollTop,
                animations: el.getAnimations({subtree: true}).length};
        }""")

    # Horizontal and upward drags never arm the indicator.
    touch(cdp, "touchStart", 100, 220)
    for i in range(1, 5):
        touch(cdp, "touchMove", 100 + i * 30, 220 + i * 2)
    assert pull_state()["state"] is None
    touch(cdp, "touchEnd")
    drag(cdp, 187, 360, 200)
    touch(cdp, "touchEnd")
    last = -1
    for _ in range(20):
        page.wait_for_timeout(150)
        current = page.evaluate("document.getElementById('library').scrollTop")
        if current == last:
            break
        last = current
    assert pull_state()["state"] is None and len(loads) == baseline
    assert last > 0
    page.evaluate("document.getElementById('library').scrollTop = 0")
    page.wait_for_timeout(150)
    assert pull_state()["scroll"] == 0

    # A short pull tracks the finger and snaps back without reloading.
    touch(cdp, "touchStart", 187, 180)
    for y in (210, 240):
        touch(cdp, "touchMove", 187, y)
    page.wait_for_function("document.getElementById('pullRefresh').dataset.state === 'pulling'", timeout=2000)
    page.wait_for_timeout(220)
    a = pull_state()
    assert a["label"] == "Pull to refresh" and a["opacity"] > 0.95 and a["scroll"] == 0, a
    touch(cdp, "touchMove", 187, 260)
    b = pull_state()
    assert b["top"] > a["top"] + 2 and b["turn"] != a["turn"] and b["state"] == "pulling", (a, b)
    touch(cdp, "touchEnd")
    page.wait_for_timeout(400)
    c = pull_state()
    assert c["state"] is None and c["opacity"] == 0 and len(loads) == baseline, c

    # Releasing past the threshold refreshes and keeps URL, settings and progress.
    touch(cdp, "touchStart", 187, 180)
    for y in range(200, 331, 15):
        touch(cdp, "touchMove", 187, y)
    page.wait_for_function("document.getElementById('pullRefresh').dataset.state === 'ready'", timeout=2000)
    page.wait_for_timeout(220)
    d = pull_state()
    assert d["label"] == "Release to refresh" and d["opacity"] > 0.95 and d["top"] >= 10, d
    assert abs(d["left"] + d["width"] / 2 - 187.5) < 1.5 and d["bg"] == "rgb(100, 67, 229)", d
    with page.expect_event("load", timeout=5000):
        touch(cdp, "touchEnd")
    page.wait_for_selector("#studyGrid .tile")
    assert len(loads) == baseline + 1 and page.url.endswith("/kotoba/mnn-1/study/")
    assert page.evaluate("JSON.stringify(Object.fromEntries(Object.entries(localStorage).sort()))") == stored
    assert page.locator("#resume").is_visible() and pull_state()["state"] is None

    # Pulling while the library is scrolled down just scrolls normally.
    page.evaluate("document.getElementById('library').scrollTop = 320")
    page.wait_for_function("document.getElementById('library').scrollTop === 320")
    drag(cdp, 187, 420, 480, steps=6)
    e = pull_state()
    assert e["state"] is None and 0 < e["scroll"] < 320, e
    touch(cdp, "touchEnd")
    page.wait_for_timeout(600)
    e = pull_state()
    assert e["state"] is None and len(loads) == baseline + 1, e
    page.evaluate("document.getElementById('library').scrollTop = 0")
    page.wait_for_timeout(150)
    assert pull_state()["scroll"] == 0

    # Sessions ignore the gesture; the flashcard flow stays intact.
    page.click('#studyGrid [data-ch="1"]')
    page.wait_for_selector("#close", state="visible")
    drag(cdp, 24, 340, 520)
    assert pull_state()["state"] is None
    touch(cdp, "touchEnd")
    page.wait_for_timeout(500)
    assert pull_state()["state"] is None and len(loads) == baseline + 1
    assert page.locator("#close").is_visible()
    page.click("#close")
    page.wait_for_selector("#close", state="hidden")

    # Practice uses the same gesture, without animation when reduced motion is on.
    page.click('[data-go="practice"]')
    page.wait_for_selector("#practiceGrid .tile", state="visible")
    page.emulate_media(reduced_motion="reduce")
    drag(cdp, 187, 180, 280)
    page.wait_for_function("document.getElementById('pullRefresh').dataset.state === 'ready'", timeout=2000)
    f = pull_state()
    assert f["top"] < 11 and f["animations"] == 0 and f["turn"] == "0deg", f
    with page.expect_event("load", timeout=5000):
        touch(cdp, "touchEnd")
    page.wait_for_selector("#practiceGrid .tile", state="visible")
    assert len(loads) == baseline + 2 and page.url.endswith("/kotoba/mnn-1/practice/")
    assert page.evaluate("localStorage.getItem('kotoba.volume')") == "35"
    assert not errors, errors
    print("pull to refresh ok")
    page.close()
    ctx.close()

    # Desktop with the sidebar closed: headers align with content and stay clear of the menu button.
    page = browser.new_page(viewport={"width": 1440, "height": 900})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(url)
    page.wait_for_selector("#studyGrid .tile")
    page.click("#hide")
    page.wait_for_function("document.getElementById('sidebar').getBoundingClientRect().width <= 1")
    page.goto(root + "/kanji/jft-basic/practice/")
    page.wait_for_selector("#practiceGrid .tile")
    for width in (1100, 1366, 1440):
        page.set_viewport_size({"width": width, "height": 900})
        page.wait_for_timeout(100)
        g = page.evaluate("""() => {
            const r = s => document.querySelector(s).getBoundingClientRect();
            const wrap = r('#library .wrap'), head = r('#heading'), show = r('#show'), lib = document.getElementById('library');
            const st = getComputedStyle(document.getElementById('show'));
            return {wrap: wrap.left, head: head.left, showRight: show.right, showVis: st.visibility,
                showDisplay: st.display, overflow: lib.scrollWidth > innerWidth};
        }""")
        assert abs(g["head"] - g["wrap"]) < 1 and g["showVis"] == "visible", (width, g)
        assert g["showRight"] + 8 <= g["wrap"] and not g["overflow"], (width, g)
    page.click('[data-go="study"]')
    page.wait_for_selector("#studyGrid .tile", state="visible")
    page.set_viewport_size({"width": 1100, "height": 900})
    page.wait_for_timeout(100)
    assert page.evaluate("""() => {
        const h = document.getElementById('heading').getBoundingClientRect();
        const w = document.querySelector('#library .wrap').getBoundingClientRect();
        return Math.abs(h.left - w.left) < 1;
    }""")
    page.click('#studyGrid [data-ch="1"]')
    page.wait_for_selector("#close", state="visible")
    for width in (1100, 1440):
        page.set_viewport_size({"width": width, "height": 900})
        page.wait_for_timeout(180)
        assert page.evaluate("""() => {
            const bar = document.querySelector('.bar').getBoundingClientRect();
            const close = document.getElementById('close').getBoundingClientRect();
            const vol = document.getElementById('volumeToggle').getBoundingClientRect();
            return Math.abs(close.left - bar.left) < 1 && Math.abs(bar.right - vol.right) < 1;
        }""")
    page.click("#close")
    page.wait_for_selector("#close", state="hidden")
    page.set_viewport_size({"width": 375, "height": 667})
    assert page.locator("#show").is_hidden()
    assert page.evaluate("getComputedStyle(document.getElementById('library')).paddingLeft") == "16px"
    page.wait_for_function(
        "Math.abs(document.querySelector('#library .wrap').getBoundingClientRect().left - 16) < 1",
        timeout=3000,
    )
    assert not errors, errors
    print("closed sidebar layout ok")
    page.close()
    browser.close()
srv.shutdown()
