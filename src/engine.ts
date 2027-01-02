import { renderLibrary, type Word } from "./App";
import { familyOf, sourceIds, sources, type Source } from "./collections";
import audioVersions from "../data/audio-versions.json";
import { createCard } from "./Flashcard";
import { installPullRefresh } from "./pullRefresh";
import { record, dueCards, enabled, roundSize } from "./review";
import {
  collectionProgress,
  currentIds,
  maxSetSize,
  migrate,
  progressKey,
  savedSize,
  setKey,
  studiedCards,
} from "./progress";
import { homePage } from "./Home";
import { exercisesPage, exerciseFromURL } from "./Exercises";
import { isSubject, quickSource, subjects, type Voices } from "./quick";
import { prepareAudio } from "./bank";
import paths from "../data/routes.json";
renderLibrary();
type Mode = "study" | "practice";
type Clip = [number, number];
type Deck = Record<
  number,
  {
    words: Word[];
    examples: [string, string, string, string][];
    normal: Clip[];
    slow: Clip[];
    booklet: number;
  }
>;
type Card = { ch: number; index: number; w: Word };
type Position = { ch: number; i: number };
type Session = { list: Card[]; busy?: boolean; over?: boolean } & (
  | ({ mode: "study" } & Position)
  | {
      mode: "practice";
      chs: number[];
      custom?: Card[];
      total: number;
      done: number;
      eligible: Set<number>;
      missed: Set<Card>;
    }
);
const library: Partial<Record<Source, Deck>> = {};
const $ = (id: string) => document.getElementById(id)!,
  app = $("app"),
  card = $("card"),
  stage = $("stage");
const reducedMotion = matchMedia("(prefers-reduced-motion:reduce)");
let calm = reducedMotion.matches;
reducedMotion.addEventListener("change", () => {
  calm = reducedMotion.matches;
  if (calm)
    for (const a of app.getAnimations({ subtree: true }))
      if (a.id === "slide" || a.id === "reveal") a.finish();
});
const anim = (el: Element, frames: Keyframe[], opt?: KeyframeAnimationOptions) =>
  calm
    ? el.animate([], 0)
    : el.animate(frames, { duration: 450, easing: "cubic-bezier(.22,.8,.24,1)", ...opt });
let temporarySession = false;
const load = <T>(k: string, d: T): T => {
  if (temporarySession) return d;
  try {
    return JSON.parse(localStorage.getItem("kotoba." + k) ?? "null") ?? d;
  } catch {
    return d;
  }
};
const save = (k: string, v: unknown) => {
  if (temporarySession) return;
  try {
    localStorage.setItem("kotoba." + k, JSON.stringify(v));
  } catch {}
};
let source: Source,
  deck: Record<number, { words: Word[] }>,
  info: (typeof sources)[Source],
  chapters: number[],
  picked: Set<number>;
let seen: Record<number, number>, perfect: Record<number, number>, last: Position | null;
let mode: Mode,
  view: "library" | "session" = "library",
  S: Session;
const key = (k: string) => progressKey(source, k);
const maxSize = () => maxSetSize(source);
let setSize = 20;
const groupKey = (name: string) => setKey(source, setSize, name);
const original = new WeakMap<Word, Position & { number: number }>();
let studied = new Set<number>();

function arrangeSets(size: number) {
  const raw = library[source]!;
  const all: Word[] = [];
  for (const [ch, group] of Object.entries(raw)) {
    group.words.forEach((word, i) => {
      original.set(word, { ch: Number(ch), i, number: all.length + 1 });
      all.push(word);
    });
  }
  setSize = size;
  // The original Kanji set 31 ends at PDF card 613, before the extra cards.
  if (size === 20) deck = raw;
  else {
    deck = {};
    for (let i = 0; i < all.length; i += size) deck[1 + i / size] = { words: all.slice(i, i + size) };
  }
  chapters = Object.keys(deck).map(Number);
}

function resizeSets(size: number) {
  if (!Number.isInteger(size) || size < 1 || size > maxSize() || size === setSize) return;
  save(key("setSize"), size);
  arrangeSets(size);
  if (source === "kanji") parseNumbers();
  restoreProgress();
  refresh();
  revealTiles();
}

function savePosition() {
  save("recent", source);
  if (!last) return save(key("last"), null);
  const { ch, i } = original.get(deck[last.ch].words[last.i])!;
  save(key("last"), { ch, i });
}
const numbers = $("numbers") as HTMLInputElement;
const cancelPull = installPullRefresh(
  $("library"),
  $("pullRefresh"),
  reducedMotion,
  () => view === "library",
);
let customCards: Card[] | null = null;
function parseNumbers() {
  const max = total(chapters),
    ids = new Set();
  const text = numbers.value.trim().normalize("NFKC");
  let error = "";
  if (text)
    for (const part of text.split(/[,、]/)) {
      const match = part.trim().match(/^(\d+)(?:\s*[-–—]\s*(\d+))?$/);
      if (!match) {
        error = "Separate numbers or ranges with commas, e.g. 12, 20-35.";
        break;
      }
      const a = Number(match[1]),
        b = Number(match[2] ?? a);
      if (a < 1 || b > max || b < a) {
        error = `Use numbers from 1 to ${max}, lowest first in each range.`;
        break;
      }
      for (let n = a; n <= b; n++) ids.add(n);
    }
  numbers.setAttribute("aria-invalid", String(!!error));
  $("rangeHint").textContent = error || `Cards 1–${max}. Separate ranges with commas.`;
  customCards = text ? (error ? [] : chapters.flatMap(words).filter((_, i) => ids.has(i + 1))) : null;
}
numbers.oninput = () => {
  parseNumbers();
  if (customCards) picked.clear();
  refresh();
};
numbers.onkeydown = (e) => {
  if (e.key === "Enter" && customCards?.length) {
    e.preventDefault();
    e.stopPropagation();
    $("start").click();
  }
};
const icon = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const I = {
  study: "M12 6c-2-1.6-5-2-9-1.5v14c4-.5 7 0 9 1.5 2-1.5 5-2 9-1.5v-14c-4-.5-7 0-9 1.5zM12 6v14",
  practice: "M16 3l5 5-5 5M3 8h18M8 21l-5-5 5-5M21 16H3",
  prev: "M15 6l-6 6 6 6",
  next: "M9 6l6 6-6 6",
  sound: "M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 010 7M19 6a9 9 0 010 12",
  check: "M5 12.5l4.5 4.5L19 7.5",
  redo: "M4 12a8 8 0 108-8H7M10 1L7 4l3 3",
};

const total = (ids: number[]) => ids.reduce((sum, n) => sum + deck[n].words.length, 0);
const label = (c: number) => `${info.unit} ${c}`;
const units = () => info.unit.toLowerCase() + "s";
const compact = matchMedia("(max-width:660px)");
const sidebarTabs = document.querySelector<HTMLElement>(".side .tabs")!,
  bottomNav = document.querySelector<HTMLElement>(".bot")!;
function markSidebar() {
  const tab = sidebarTabs.querySelector<HTMLElement>("[aria-current]");
  if (!tab?.offsetHeight) return;
  sidebarTabs.style.setProperty("--tab-height", tab.offsetHeight + "px");
  sidebarTabs.style.setProperty("--tab-top", tab.offsetTop + "px");
}
new ResizeObserver(markSidebar).observe(sidebarTabs);
function stopSlide(el: Element) {
  for (const a of el.getAnimations()) if (a.id === "slide") a.cancel();
}
function slideIn(el: Element, dir: number, delay = 0) {
  stopSlide(el);
  anim(
    el,
    [
      { opacity: 0, transform: `translateX(${60 * dir}px)` },
      { opacity: 1, transform: "none" },
    ],
    { id: "slide", delay, fill: "backwards" },
  );
}
function slide(from: HTMLElement, to: HTMLElement, dir: number) {
  stopSlide(from);
  from.inert = true;
  to.inert = false;
  to.hidden = false;
  if (!dir || calm) {
    stopSlide(to);
    from.hidden = true;
    return;
  }
  const exit = anim(
    from,
    [
      { opacity: 1, transform: "none" },
      { opacity: 0, transform: `translateX(${-40 * dir}px) scale(.98)` },
    ],
    { id: "slide", duration: 220, fill: "forwards" },
  );
  exit.onfinish = () => {
    if (from.inert) from.hidden = true;
    exit.cancel();
  };
  slideIn(to, dir, 90);
}
function revealTiles() {
  if (calm) return;
  const grid = $(exercise ? "exercises" : mode + "Grid");
  for (const a of grid.getAnimations({ subtree: true })) if (a.id === "reveal") a.cancel();
  let tiles = [...grid.querySelectorAll(".tile")];
  if ($("library").scrollTop) tiles = tiles.filter((t) => t.getBoundingClientRect().bottom > 0);
  tiles.slice(0, 40).forEach((t, i) =>
    anim(
      t,
      [
        { opacity: 0, translate: "0 26px", scale: 0.9 },
        { opacity: 1, translate: "0 0", scale: 1 },
      ],
      {
        id: "reveal",
        delay: 100 + i * 22,
        duration: 520,
        easing: "cubic-bezier(.2,1.3,.35,1)",
        fill: "backwards",
      },
    ),
  );
}
function selectSource(id: Source, m: Mode) {
  const dir = home ? 1 : mode === m ? Math.sign(sourceIds.indexOf(id) - sourceIds.indexOf(source)) : 0;
  home = false;
  source = id;
  reverse = id !== "kanji" && load(key("reverse"), false);
  info = sources[id];
  try {
    migrate(id);
    if (id !== "kanji") migrate("kanji");
  } catch {
    temporarySession = true;
    toast("Could not migrate progress. Flashcard progress will not be saved. Check browser storage.");
  }
  arrangeSets(savedSize(id, load));
  numbers.value = "";
  customCards = null;
  if (id === "kanji") {
    numbers.value = load(key("numbers"), "");
    parseNumbers();
  }
  studied = studiedCards(id, load);
  restoreProgress();
  setMode(m);
  if (dir && !calm && !exercise) {
    slideIn($("heading").parentElement!, dir);
    slideIn($(m + "Panel"), dir);
  }
}
function restoreProgress() {
  const completed = load<typeof seen>(groupKey("perfect"), {});
  const selection = load<number[]>(groupKey("picked"), []);
  picked = new Set(
    !customCards && Array.isArray(selection) ? selection.filter((n) => chapters.includes(n)) : [],
  );
  const pos = load<Position | null>(key("last"), null);
  const resume = pos && library[source]![pos.ch]?.words[pos.i];
  last = null;
  seen = {};
  perfect = {};
  for (const ch of chapters) {
    const { words } = deck[ch];
    seen[ch] = words.filter((w) => studied.has(original.get(w)!.number)).length;
    if (completed[ch] === words.length) perfect[ch] = completed[ch];
    const i = resume ? words.indexOf(resume) : -1;
    if (i >= 0) last = { ch, i };
  }
}
function pageSuffix() {
  return exercise === "fukushuu" ? "?review=today" : exercise ? `?renshuu=${exercise}` : "";
}
function markNavigation() {
  const active = home
    ? ".home-link"
    : exercise && exercise !== "fukushuu"
      ? ".exercises-link"
      : `[data-source="${source}"], [data-family="${familyOf(source)}"]`;
  const m = home ? "study" : mode;
  document.querySelectorAll<HTMLElement>(".tabs .tab").forEach((t) => {
    if (t.dataset.source) t.setAttribute("href", route(t.dataset.source as Source, m));
    if (t.matches(".exercises-link"))
      t.setAttribute("href", route(home ? "jft" : source, m) + "?renshuu=menu");
    if (t.matches(active)) t.setAttribute("aria-current", t.dataset.family ? "location" : "page");
    else t.removeAttribute("aria-current");
  });
  const tabs = [...bottomNav.querySelectorAll(".tab")];
  bottomNav.style.setProperty("--slot", String(tabs.findIndex((t) => t.matches(active))));
  markSidebar();
}
function setMode(m: Mode, reset = true) {
  cancelPull();
  navigation++;
  const dir = mode && mode !== m && view === "library" ? (m === "practice" ? 1 : -1) : 0;
  mode = m;
  slide($(m === "study" ? "practicePanel" : "studyPanel"), $(m + "Panel"), dir);
  document
    .querySelectorAll<HTMLElement>("[data-go]")
    .forEach((t) => t.setAttribute("aria-pressed", String(t.dataset.go === mode)));
  markNavigation();
  document.title = exercise && isSubject(exercise)
    ? `${subjects[exercise][0]} · Quick Practice | Ravenkana`
    : `${exercise === "fukushuu" ? "Fukushuu" : exercise ? "Renshuu" : mode === "study" ? "Study" : "Practice"} · ${info.kind}: ${info.title} | Ravenkana`;
  const target = route(source, mode) + pageSuffix();
  if (location.href !== target) history.pushState(null, "", target);
  if (reset) $("library").scrollTop = 0;
  show("library");
  $("library").hidden = !!exercise;
  $("go").hidden = !!exercise;
  refresh();
  revealTiles();
}
function show(next: typeof view) {
  if (next === view) return;
  cancelPull();
  const session = next === "session";
  const panel = exercise ? "exercises" : "library";
  slide($(session ? panel : "session"), $(session ? "session" : panel), session ? 1 : -1);
  view = next;
  app.classList.toggle("in-session", session);
  bottomNav.inert = session;
  if (session) updateStart();
}
function range(g: number) {
  const size = compact.matches ? 10 : 5;
  return chapters.slice(g * size, (g + 1) * size);
}
function updateStart() {
  const count = customCards?.length ?? total([...picked]);
  const visible = view === "library" && mode === "practice" && count > 0;
  if (view === "library") $("library").classList.toggle("with-start", visible);
  $("go").classList.toggle("off", !visible);
  $("go").inert = !visible;
  if (visible) {
    const title = customCards
      ? "Custom practice"
      : `${picked.size} ${picked.size === 1 ? info.unit.toLowerCase() : units()} selected`;
    if ($("goTitle").textContent !== title) {
      $("goTitle").textContent = title;
      anim(
        $("goTitle"),
        [
          { transform: "translateY(8px)", opacity: 0.2 },
          { transform: "none", opacity: 1 },
        ],
        { duration: 300 },
      );
    }
    $("goSub").textContent = `${count} ${count === 1 ? "card" : "cards"}`;
  }
}
let reverse = false;
function refresh() {
  const state = {
    source,
    chapters,
    deck,
    seen,
    picked,
    perfect,
    last,
    compact: compact.matches,
    custom: !!customCards,
    reverse,
    setReverse(value: boolean) {
      reverse = value;
      save(key("reverse"), value);
      refresh();
    },
    setSize,
    maxSize: maxSize(),
    resizeSets,
  };
  renderLibrary(
    state,
    exercise ? exercisesPage(state, startReview, route(source, mode), exercise, visit, voices) : null,
  );
  if (exercise) return;
  updateStart();
  if (!customCards) save(groupKey("picked"), [...picked]);
  if (source === "kanji") save(key("numbers"), customCards?.length ? numbers.value : "");
}

/* session */
const words = (ch: number) => deck[ch].words.map((w, index) => ({ ch, w, index }));
function shuffle(a: Card[]) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function reviewList() {
  if (!enabled(source)) return [];
  const all = chapters.flatMap(words);
  return dueCards(source)
    .map((n) => all[n - 1])
    .filter(Boolean)
    .slice(0, roundSize(source));
}
function startReview() {
  const list = reviewList();
  if (!list.length) return leave();
  S = {
    mode: "practice",
    chs: [],
    list,
    done: 0,
    total: list.length,
    missed: new Set(),
    eligible: new Set(),
  };
  open();
}
function startStudy(ch: number, i = 0) {
  S = { mode: "study", ch, list: words(ch), i };
  open();
}
function startPractice(chs: number[], review?: Card[] | null, custom?: Card[]) {
  const list = shuffle(custom ? [...custom] : review || chs.flatMap(words));
  const eligible = new Set(
    review
      ? []
      : chs.filter(
          (ch) => !custom || custom.filter((card) => card.ch === ch).length === deck[ch].words.length,
        ),
  );
  S = { mode: "practice", chs, list, custom, total: list.length, done: 0, missed: new Set(), eligible };
  open();
}
let returnFocus: HTMLElement | null = null;
function audioURL(file: string) {
  const versions: Record<string, string> = audioVersions;
  return `audio/${file}.mp3?v=${versions[file] ?? "himari"}`;
}
function recording(word: Word, slow = false) {
  const { ch, i } = original.get(word)!;
  const folder = source === "mnn1" ? (i < library[source]![ch].booklet ? "" : "supplement/") : source + "/";
  return folder + (slow ? "sl" : "ch") + String(ch).padStart(2, "0");
}
const voices: Voices = {
  play: speak,
  stop: hush,
  muted: () => !slider.valueAsNumber,
  path: (word) => audioURL(recording(word)),
  example(word) {
    const { ch, i } = original.get(word)!;
    return library[source]![ch].examples[i];
  },
};
function open() {
  navigation++;
  const session = S;
  const groups = new Set(S.list.map(({ w }) => recording(w)));
  showVolume(false);
  if (view !== "session") returnFocus = document.activeElement as HTMLElement | null;
  resetTurn();
  hush();
  S.busy = false;
  S.over = false;
  $("session").querySelector(".done")?.remove();
  [stage, $("acts"), $("hint")].forEach((e) => (e.hidden = false));
  const selection =
    S.mode === "study"
      ? label(S.ch)
      : S.custom
        ? "Custom practice"
        : S.chs.length === 1
          ? label(S.chs[0])
          : `${S.chs.length} ${units()}`;
  $("title").textContent = `${info.short} · ${exercise ? "Fukushuu" : selection}`;
  show("session");
  prepareAudio(
    [...groups].flatMap((file) =>
      [file, file.replace(/ch(\d+)$/, "sl$1")].map(audioURL),
    ),
    () => view !== "session" || S !== session || session.over === true,
  );
  $("session").scrollTop = 0;
  paint();
  card.querySelector<HTMLElement>(".front .body")!.focus({ preventScroll: true });
  anim(
    stage,
    [
      { transform: "translateY(12px) scale(.98)", opacity: 0 },
      { transform: "none", opacity: 1 },
    ],
    { duration: 350 },
  );
}
const current = () => (S.mode === "study" ? S.list[S.i] : S.list[0]);
const renderCard = createCard(card);
function fitCard() {
  if (view !== "session" || S.over) return;
  const bodies = card.querySelectorAll(".body");
  for (const el of bodies) el.classList.remove("dense");
  const overflowing = [...bodies].filter((el) => el.scrollHeight > el.clientHeight + 1);
  for (const el of overflowing) el.classList.add("dense");
}
new ResizeObserver(fitCard).observe(stage);
document.fonts.addEventListener("loadingdone", fitCard);
function paint() {
  const focused = card.contains(document.activeElement);
  const { ch, w } = current();
  const position = original.get(w)!;
  card.classList.add("instant");
  card.classList.remove("flipped");
  card.style.transform = "";
  renderCard({
    word: w,
    example: S.mode === "study" ? library[source]![position.ch].examples?.[position.i] : undefined,
    review: exercise === "fukushuu",
    study: S.mode === "study",
    kanjiOnly: source === "kanji",
    label: label(ch),
    prompt: !exercise && S.mode === "practice" && reverse ? w[3] : undefined,
  });
  fitCard();
  card.classList.remove("instant");
  if (focused) card.querySelector<HTMLElement>(".front .body")!.focus({ preventScroll: true });
  if (S.mode === "study") {
    const number = original.get(w)!.number;
    if (!studied.has(number)) {
      studied.add(number);
      seen[S.ch]++;
      save(key("studied"), [...studied]);
    }
    last = { ch: S.ch, i: S.i };
    savePosition();
    meter((S.i + 1) / S.list.length, `${S.i + 1} / ${S.list.length}`);
  } else meter(S.done / S.total, `${S.done} / ${S.total}`);
  controls();
}
function meter(f: number, text: string) {
  $("prog").style.transform = `scaleX(${f})`;
  if ($("count").textContent !== text) {
    $("count").textContent = text;
    anim(
      $("count"),
      [
        { transform: "translateY(9px)", opacity: 0 },
        { transform: "none", opacity: 1 },
      ],
      { duration: 300 },
    );
  }
}
function controls() {
  const a = $("acts"),
    study = S.mode === "study";
  if (a.dataset.kind !== S.mode) {
    a.dataset.kind = S.mode;
    a.innerHTML = study
      ? `<button class="btn" data-act="prev" aria-label="Previous card" title="Previous card">${icon(I.prev)}</button><button class="btn main" data-act="next" aria-label="Next card" title="Next card">${icon(I.next)}</button>`
      : `<button class="btn again" data-act="again">${icon(I.redo)}Again</button><button class="btn got" data-act="got">${icon(I.check)}Got it</button>`;
    [...a.children].forEach((b, i) =>
      anim(
        b,
        [
          { scale: 0.7, opacity: 0 },
          { scale: 1, opacity: 1 },
        ],
        { delay: i * 60, duration: 420, easing: "cubic-bezier(.2,1.4,.35,1)", fill: "backwards" },
      ),
    );
  }
  if (S.mode === "study") a.querySelector<HTMLButtonElement>('[data-act="prev"]')!.disabled = S.i === 0;
  $("hint").textContent = matchMedia("(pointer:coarse)").matches
    ? study
      ? "Tap the card to flip. Swipe left for next, right to go back."
      : "Tap the card to flip. Swipe right if you know it, left to see it again."
    : study
      ? "Click the card or press space to flip. Arrow keys move."
      : "Click the card or press space to flip. Right arrow: got it. Left arrow: again.";
}
function flip() {
  if (card.querySelector("[data-reibun]")) hush();
  if (S.busy || S.over) return;
  const focused = card.contains(document.activeElement);
  card.classList.toggle("flipped");
  const f = card.classList.contains("flipped");
  const visible = card.querySelector<HTMLElement>(f ? ".back" : ".front")!;
  visible.inert = false;
  visible.removeAttribute("aria-hidden");
  if (focused) visible.querySelector<HTMLElement>(".body")!.focus({ preventScroll: true });
  const hidden = card.querySelector<HTMLElement>(f ? ".front" : ".back")!;
  hidden.inert = true;
  hidden.setAttribute("aria-hidden", "true");
}
const pin = parseFloat(getComputedStyle(stage).getPropertyValue("--pin")),
  radius = 16;
const thread = stage.querySelector<SVGSVGElement>(".thread")!;
const arc = (x: number, y: number, front: boolean, up: boolean) =>
  `M0 ${up ? pin : -pin}A${radius} ${pin} 0 0 ${front !== up ? 1 : 0} ${x} ${y}`;
function metal(svg: Element, front: boolean) {
  const path = arc(0, pin, front, false);
  svg.innerHTML = `<path d="${path}" stroke="#514e71" stroke-width="8"/>
    <path d="${path}" stroke="${front ? "#c2bfd6" : "#9590ad"}" stroke-width="5.5"/>
    <path d="${path}" stroke="#fff" stroke-width="1.6" opacity="${front ? 0.9 : 0.45}" transform="translate(-.8 -.6)"/>`;
}
metal(stage.querySelector(".rear")!, false);
metal(stage.querySelector(".ring.front")!, true);
metal(thread, true);
let turnFrame: number;
function resetTurn() {
  cancelAnimationFrame(turnFrame);
  thread.setAttribute("hidden", "");
  stage.querySelector(".leaving")?.remove();
  card.getAnimations().forEach((a) => a.cancel());
  card.classList.remove("blank", "drag");
  card.style.transform = card.style.zIndex = "";
  delete card.dataset.tilt;
  drag = null;
}
function swap(change: () => false | void, back = false) {
  if (S.busy || S.over || drag) return;
  hush();
  if (change() === false) {
    finish(S);
    return;
  }
  const old = calm ? null : (card.cloneNode(true) as HTMLElement);
  resetTurn();
  paint();
  if (!old) return;
  S.busy = true;
  old.removeAttribute("id");
  old.removeAttribute("tabindex");
  old.inert = true;
  old.classList.add("leaving", "instant");
  old.setAttribute("aria-hidden", "true");
  stage.insertBefore(old, card);
  const flying = back ? card : old,
    resting = back ? old : card;
  const tilt = Number(old.dataset.tilt) || 0;
  thread.removeAttribute("hidden");
  const start = performance.now(),
    length = stage.clientHeight - pin;
  function frame(now: number) {
    const t = Math.max(0, Math.min(1, (now - start) / 610));
    if (t === 1 || calm) {
      resetTurn();
      S.busy = false;
      return;
    }
    const progress = (1 - Math.cos(Math.PI * t)) / 2;
    const p = back ? 1 - progress : progress,
      angle = p * 2 * Math.PI;
    // The punched centre and the visible end of the wire follow the same ellipse.
    const x = radius * Math.sin(angle),
      y = pin * Math.cos(angle),
      front = p <= 0.5;
    const path = arc(x, y, front, p > 0.25 && p < 0.75);
    for (const line of thread.children) line.setAttribute("d", path);
    thread.style.zIndex = front ? "5" : "-1";
    flying.style.zIndex = front ? "4" : "-2";
    flying.classList.toggle("blank", p > 0.25);
    const lift = Math.sin(p * Math.PI) ** 2;
    const swing = tilt * (1 - t) ** 4;
    const scale = 1 / (1 + (Math.max(0, Math.sin(angle)) * length) / 1450);
    flying.style.transform = `translate(${x}px,${y - pin}px) perspective(1450px) rotateX(${angle}rad) rotateZ(${back ? 0 : swing}deg) scale(${scale * (1 - 0.15 * lift)},${scale * (1 - 0.6 * lift)})`;
    resting.style.transform = `rotate(${(back ? swing : 0) + 1.35 * (back ? progress : 1 - progress)}deg)`;
    turnFrame = requestAnimationFrame(frame);
  }
  frame(start);
}
function next() {
  swap(() => {
    if (S.mode !== "study" || S.i >= S.list.length - 1) return false;
    S.i++;
  });
}
function prev() {
  if (S.mode !== "study" || S.i === 0 || S.busy) return;
  swap(() => {
    if (S.mode === "study") S.i--;
  }, true);
}
function grade(ok: boolean) {
  swap(() => {
    if (S.mode !== "practice") return;
    const c = S.list.shift()!;
    try {
      if (!temporarySession) record(source, original.get(c.w)!.number, ok);
    } catch {
      toast("Could not save your Fukushuu schedule.");
    }
    if (exercise) {
      if (!ok) S.missed.add(c);
      S.done++;
      if (!S.list.length) return false;
      return;
    }
    if (ok) {
      S.done++;
      if (!S.list.length) return false;
    } else {
      S.eligible.delete(c.ch);
      S.missed.add(c);
      S.list.splice(Math.min(S.list.length, 4 + ((Math.random() * 3) | 0)), 0, c);
    }
  });
}
function finish(S: Session) {
  S.over = true;
  const study = S.mode === "study";
  meter(1, study ? `${S.list.length} / ${S.list.length}` : `${S.total} / ${S.total}`);
  [stage, $("acts"), $("hint")].forEach((e) => (e.hidden = true));
  const d = document.createElement("div");
  d.className = "done";
  const first = study ? 0 : S.total - S.missed.size;
  d.innerHTML = `<div class="hanko" lang="ja">よく<br>できました</div><h1>${study ? `${label(S.ch)} finished` : "Practice finished"}</h1>
  <p class="score">${study ? `You studied all ${S.list.length} cards.` : `<b id="num">${first}</b> of ${S.total} cards right on the first try.`}</p>
  ${!study && S.eligible.size ? `<div class="perfect">${icon(I.check)}100% · ${S.eligible.size === 1 ? label([...S.eligible][0]) : `${S.eligible.size} ${units()}`}</div>` : ""}
  ${study && deck[S.ch + 1] ? `<button class="btn main" data-end="next">Study ${label(S.ch + 1)}</button>` : ""}
  ${
    study
      ? `<button class="btn" data-end="practice">Practice ${label(S.ch)}</button><button class="btn" data-end="again">Study it again</button>`
      : `${S.missed.size ? `<button class="btn main" data-end="missed">Review ${S.missed.size} missed card${S.missed.size > 1 ? "s" : ""}</button>` : ""}<button class="btn ${S.missed.size ? "" : "main"}" data-end="again">Shuffle and restart</button><button class="btn" data-end="back">Choose other ${units()}</button>`
  }`;
  if (exercise) {
    d.querySelector("h1")!.textContent = "Fukushuu finished";
    d.querySelectorAll("button").forEach((b) => b.remove());
    if (reviewList().length)
      d.insertAdjacentHTML(
        "beforeend",
        '<button class="btn main" data-end="continue">Continue</button>',
      );
    d.insertAdjacentHTML("beforeend", '<button class="btn" data-end="back">Back to Fukushuu</button>');
  }
  $("session").append(d);
  if (study) {
    last = deck[S.ch + 1] ? { ch: S.ch + 1, i: 0 } : null;
    savePosition();
  } else {
    if (!exercise) for (const c of S.eligible) perfect[c] = deck[c].words.length;
    if (!exercise) save(groupKey("perfect"), perfect);
  }
  d.querySelector("button")!.focus({ preventScroll: true });
  [...d.children].forEach((e, i) =>
    anim(
      e,
      i
        ? [
            { opacity: 0, translate: "0 24px" },
            { opacity: 1, translate: "0 0" },
          ]
        : [
            { opacity: 0, scale: 2.6 },
            { opacity: 1, scale: 1 },
          ],
      { delay: i * 90, duration: i ? 500 : 420, fill: "backwards" },
    ),
  );
  const num = d.querySelector("#num");
  if (num && !calm) {
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, Math.max(0, (t - t0) / 900));
      num.textContent = String(Math.round(first * (1 - (1 - p) ** 3)));
      if (p < 1 && num.isConnected) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  if (!calm)
    for (let i = 0; i < 34; i++) {
      const p = document.createElement("i");
      p.className = "petal";
      p.style.left = Math.random() * 100 + "vw";
      p.style.background = `var(--g${i % 5})`;
      document.body.append(p);
      anim(
        p,
        [
          { transform: "translate(0,0) rotate(0)", opacity: 1 },
          {
            transform: `translate(${Math.random() * 200 - 100}px,105vh) rotate(${Math.random() * 720 - 360}deg)`,
            opacity: 0.3,
          },
        ],
        {
          duration: 1900 + Math.random() * 1800,
          delay: Math.random() * 500,
          easing: "linear",
          fill: "both",
        },
      ).finished.then(() => p.remove());
    }
}
const buffers = new Map<string, Promise<AudioBuffer>>();
let ctx: AudioContext,
  playing: AudioBufferSourceNode | null = null,
  audioRequest = 0,
  gain: GainNode;
const slider = $("volume") as HTMLInputElement,
  volumeToggle = $("volumeToggle"),
  volumeBox = $("volumeBox");
const savedVolume = load("volume", 100);
slider.valueAsNumber =
  Number.isInteger(savedVolume) && savedVolume >= 0 && savedVolume <= 100 ? savedVolume : 100;
function updateVolume() {
  slider.style.backgroundSize = `${slider.value}% 6px,100% 6px`;
  const level = slider.valueAsNumber;
  $("level").textContent = level + "%";
  slider.setAttribute("aria-valuetext", level + "%");
  volumeToggle.innerHTML = icon(
    level === 0
      ? "M4 9v6h4l5 4V5L8 9zM17 10l5 5m-5 0 5-5"
      : level < 50
        ? "M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 010 7"
        : I.sound,
  );
  if (gain) gain.gain.setTargetAtTime(level / 100, ctx.currentTime, 0.008);
}
function showVolume(open: boolean) {
  volumeToggle.setAttribute("aria-expanded", String(open));
  volumeBox.hidden = !open;
  if (open) {
    slider.focus({ preventScroll: true });
    anim(
      volumeBox,
      [
        { opacity: 0, translate: "0 -8px" },
        { opacity: 1, translate: "0 0" },
      ],
      { duration: 180 },
    );
  }
}
updateVolume();
slider.addEventListener("input", () => {
  updateVolume();
  save("volume", slider.valueAsNumber);
});
volumeToggle.addEventListener("click", () => showVolume(!!volumeBox.hidden));
function dismissVolume(e: Event) {
  if (!volumeBox.hidden && e.target instanceof Element && !e.target.closest(".volume"))
    showVolume(false);
}
document.addEventListener("pointerdown", dismissVolume);
document.addEventListener("focusin", dismissVolume);
function hush() {
  audioRequest++;
  try {
    playing?.stop();
  } catch {}
  playing = null;
}
async function speak(btn: HTMLElement, word?: Word) {
  if (!word && (S.busy || S.over)) return false;
  if (!slider.valueAsNumber) {
    if (word) toast("Audio is muted. Adjust the volume in Study.");
    else showVolume(true);
    return false;
  }
  hush();
  const request = audioRequest,
    { ch, i: index } = original.get(word ?? current().w)!,
    slow = !!btn.dataset.slow;
  const group = library[source]![ch],
    [start, length] = (slow ? group.slow : group.normal)[index];
  const example = btn.closest<HTMLElement>("[data-reibun]")?.dataset.reibun;
  const file = example
    ? `reibun/${example}${slow ? "-slow" : ""}`
    : recording(word ?? current().w, slow);
  btn.setAttribute("aria-busy", "true");
  try {
    const audioSession = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
    if (audioSession) audioSession.type = "playback";
    if (!ctx) {
      ctx = new AudioContext();
      gain = ctx.createGain();
      gain.gain.value = slider.valueAsNumber / 100;
      gain.connect(ctx.destination);
    }
    ctx.resume();
    if (!buffers.has(file)) {
      if (buffers.size >= 6) buffers.delete(buffers.keys().next().value!);
      buffers.set(
        file,
        fetch(audioURL(file))
          .then((r) => {
            if (!r.ok) throw Error(String(r.status));
            return r.arrayBuffer();
          })
          .then((d) => ctx.decodeAudioData(d)),
      );
    }
    const buffer = await buffers.get(file)!;
    if (request !== audioRequest) return false;
    playing = ctx.createBufferSource();
    playing.buffer = buffer;
    playing.connect(gain);
    if (example) playing.start();
    else playing.start(0, Math.max(0, start - 0.03), length + 0.08);
    btn.classList.remove("on");
    btn.offsetWidth;
    btn.classList.add("on");
    return true;
  } catch {
    buffers.delete(file);
    if (request === audioRequest) toast("The audio didn't load. Check your connection and try again.");
    return false;
  } finally {
    btn.removeAttribute("aria-busy");
  }
}
function toast(msg: string) {
  const t = document.createElement("div");
  t.setAttribute("role", "status");
  t.textContent = msg;
  t.style.cssText =
    "position:fixed;left:50%;translate:-50% 0;bottom:30px;z-index:30;background:var(--ink);color:var(--ground);padding:12px 20px;border-radius:99px;width:max-content;max-width:90vw";
  document.body.append(t);
  anim(t, [
    { opacity: 0, transform: "translateY(30px)" },
    { opacity: 1, transform: "none" },
  ]);
  setTimeout(
    () =>
      anim(t, [{ opacity: 1 }, { opacity: 0 }], { fill: "forwards" }).finished.then(() => t.remove()),
    2600,
  );
}

/* drag and tap */
let drag: { x: number; y: number; dx: number; moved: boolean; id: number } | null = null;
card.addEventListener("pointerdown", (e) => {
  if (e.button || drag || !(e.target instanceof Element) || e.target.closest(".say,.reibun") || S.busy)
    return;
  card.setPointerCapture(e.pointerId);
  drag = { x: e.clientX, y: e.clientY, dx: 0, moved: false, id: e.pointerId };
});
card.addEventListener("pointermove", (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  drag.dx = e.clientX - drag.x;
  if (!drag.moved && Math.abs(drag.dx) > 8) {
    drag.moved = true;
    card.classList.add("drag");
  }
  if (!drag.moved) return;
  const tilt = calm ? 0 : -Math.min(14, Math.max(-14, drag.dx / 10));
  card.dataset.tilt = String(tilt);
  card.style.transform = `rotate(${tilt}deg)`;
  card.querySelector<HTMLElement>(".stamp.r")!.style.opacity = String(
    Math.min(1, Math.max(0, drag.dx / 90)),
  );
  card.querySelector<HTMLElement>(".stamp.l")!.style.opacity = String(
    Math.min(1, Math.max(0, -drag.dx / 90)),
  );
});
function drop(e: PointerEvent, cancelled: boolean) {
  if (!drag || e.pointerId !== drag.id) return;
  const { dx, moved, y } = drag;
  drag = null;
  card.classList.remove("drag");
  if (!moved) {
    if (!cancelled && Math.abs(e.clientY - y) < 10) flip();
    return;
  }
  const act = !cancelled && Math.abs(dx) > 90;
  card.querySelectorAll<HTMLElement>(".stamp").forEach((s) => (s.style.opacity = "0"));
  if (act && !(S.mode === "study" && dx > 0 && S.i === 0)) {
    S.mode === "study" ? (dx < 0 ? next() : prev()) : grade(dx > 0);
    return;
  }
  const from = card.style.transform;
  card.style.transform = "";
  delete card.dataset.tilt;
  anim(card, [{ transform: from }, { transform: "none" }], {
    duration: 500,
    easing: "cubic-bezier(.2,1.5,.35,1)",
  });
}
card.addEventListener("pointerup", (e) => drop(e, false));
card.addEventListener("pointercancel", (e) => drop(e, true));
card.addEventListener("lostpointercapture", (e) => drop(e, true));

/* clicks and keys */
function closeSession() {
  showVolume(false);
  hush();
  resetTurn();
}
function leavePage() {
  if (view === "session") {
    closeSession();
    show("library");
  } else if (exercise) hush();
}
function leave() {
  const m = exercise ? mode : S.mode;
  closeSession();
  setMode(m, m !== mode);
  if (returnFocus?.offsetWidth) returnFocus.focus({ preventScroll: true });
  else document.querySelector<HTMLElement>(`[data-go="${mode}"]`)!.focus({ preventScroll: true });
}
document.addEventListener("click", (e) => {
  if (!(e.target instanceof Element)) return;
  const link = e.target.closest<HTMLElement>("[data-source]");
  const destination = e.target.closest<HTMLAnchorElement>(
    ".home-link, #home a, .review-link, .exercises-link, #exercises a",
  );
  if (destination) {
    if (!e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey && destination.origin === location.origin) {
      e.preventDefault();
      visit(new URL(destination.href));
    }
    return;
  }
  if (e.target.closest("#exercises")) return;
  if (link && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
    e.preventDefault();
    navigate(link.dataset.source as Source, home ? "study" : view === "session" ? S.mode : (mode ?? "study"));
    return;
  }
  const b = e.target.closest("button");
  if (!b) return;
  if (b.matches(".btn") && !calm) {
    const r = b.getBoundingClientRect(),
      s = Math.max(r.width, r.height) * 2,
      i = document.createElement("span");
    i.className = "ripple";
    i.style.cssText = `width:${s}px;height:${s}px;left:${(e.clientX || r.x + r.width / 2) - r.x - s / 2}px;top:${(e.clientY || r.y + r.height / 2) - r.y - s / 2}px`;
    b.append(i);
    anim(
      i,
      [
        { transform: "scale(0)", opacity: 0.22 },
        { transform: "scale(1)", opacity: 0 },
      ],
      { duration: 600 },
    ).finished.then(() => i.remove());
  }
  const d = b.dataset;
  if (customCards && (d.mode === "practice" || d.group || b.id === "all" || b.id === "none")) {
    numbers.value = "";
    parseNumbers();
  }
  if (b.matches(".body") && e.detail === 0) flip();
  else if (b.matches(".reibun")) hush();
  else if (b.matches(".say")) speak(b);
  else if ((d.go === "study" || d.go === "practice") && mode !== d.go) setMode(d.go);
  else if (d.ch) {
    const c = +d.ch;
    if (d.mode === "study") startStudy(c);
    else {
      picked.has(c) ? picked.delete(c) : picked.add(c);
      refresh();
    }
  } else if (d.group) {
    const g = range(+d.group),
      all = g.every((c) => picked.has(c));
    g.forEach((c) => (all ? picked.delete(c) : picked.add(c)));
    refresh();
  } else if (d.act) {
    const actions: Record<string, () => void> = {
      next,
      prev,
      got: () => grade(true),
      again: () => grade(false),
    };
    actions[d.act]?.();
  } else if (d.end) {
    if (d.end === "continue" && exercise) startReview();
    else if (d.end === "next" && S.mode === "study") startStudy(S.ch + 1);
    else if (d.end === "again")
      S.mode === "study" ? startStudy(S.ch) : startPractice(S.chs, null, S.custom);
    else if (d.end === "practice" && S.mode === "study") startPractice([S.ch]);
    else if (d.end === "missed" && S.mode === "practice") {
      const list = [...S.missed];
      startPractice([...new Set(list.map((c) => c.ch))], list);
    } else leave();
  } else if (b.id === "resume" && last) startStudy(last.ch, last.i);
  else if (b.id === "all") {
    picked = new Set(chapters);
    refresh();
  } else if (b.id === "none") {
    picked.clear();
    refresh();
  } else if (b.id === "start" && customCards?.length)
    startPractice([...new Set(customCards.map((card) => card.ch))], null, customCards);
  else if (b.id === "start" && picked.size) startPractice([...picked].sort((a, b) => a - b));
  else if (b.id === "close") leave();
  else if (b.id === "hide" || b.id === "show") {
    app.classList.toggle("shut", b.id === "hide");
    save("shut", b.id === "hide");
    $("sidebar").inert = b.id === "hide";
    $(b.id === "hide" ? "show" : "hide").focus({ preventScroll: true });
  }
});
document.addEventListener("keydown", (e) => {
  if (view !== "session" || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === "Escape" && !volumeBox.hidden) {
    showVolume(false);
    volumeToggle.focus();
    return;
  }
  if (e.target === slider) return;
  if (e.key === "Escape") return leave();
  if (S.over || !(e.target instanceof Element) || e.target.closest("a")) return;
  if ((e.key === " " || e.key === "Enter") && !e.target.closest("button")) {
    e.preventDefault();
    if (!e.repeat) flip();
  } else if (e.key === "ArrowRight") {
    e.preventDefault();
    S.mode === "study" ? next() : grade(true);
  } else if (e.key === "ArrowLeft") {
    e.preventDefault();
    S.mode === "study" ? prev() : grade(false);
  }
});

if (load("shut", false)) {
  app.classList.add("shut");
  $("sidebar").inert = true;
}
compact.addEventListener("change", () => {
  if (deck && !home) refresh();
});
const root = document.baseURI;
document.querySelector("base")!.href = root;
const route = (id: Source, m: Mode) => new URL(`${paths[id]}/${m}/`, root).href;
let navigation = 0;
let home = false;
let exercise: ReturnType<typeof exerciseFromURL> = null;

const pending = new Map<Source, Promise<Deck>>();
async function getCollection(id: Source): Promise<Deck> {
  if (library[id]) return library[id];
  const request = pending.get(id);
  if (request) return request;
  const task = fetch(new URL(`api/v1/collections/${id}.json?v=ids`, root)).then(async (response) => {
    if (!response.ok) throw Error(String(response.status));
    const data = await response.json();
    const ids = Object.values(data as Record<string, { ids: string[] }>).flatMap((g) => g.ids);
    const expected = currentIds(id);
    if (ids.length !== expected.length || ids.some((uid, i) => uid !== expected[i]))
      throw Error("Card layout mismatch");
    library[id] = data;
    return data;
  });
  pending.set(id, task);
  try {
    return await task;
  } finally {
    pending.delete(id);
  }
}

async function preview(id: Source, number: number) {
  const data = await getCollection(id);
  return Object.values(data).flatMap((g) => g.words)[number];
}

function renderHome() {
  const progress = sourceIds.map((id) => collectionProgress(id, load));
  renderLibrary(
    undefined,
    null,
    homePage({
      progress,
      recent: load<Source | null>("recent", null),
      preview,
      temporary: temporarySession,
      start: (id, position) => navigate(id, "study", false, null, position),
    }),
  );
}

function showHome(replace: boolean) {
  navigation++;
  cancelPull();
  leavePage();
  exercise = null;
  home = true;
  if (replace) history.replaceState(null, "", root);
  else if (location.href !== root) history.pushState(null, "", root);
  document.title = "Home | Ravenkana";
  $("library").hidden = false;
  $("library").classList.remove("with-start");
  $("library").scrollTop = 0;
  $("go").hidden = true;
  $("loadError").hidden = true;
  try {
    for (const id of sourceIds) migrate(id);
  } catch {
    temporarySession = true;
  }
  renderHome();
  markNavigation();
  app.classList.add("ready");
  if (!replace) document.querySelector<HTMLElement>("#home h1")?.focus({ preventScroll: true });
}

async function navigate(
  id: Source,
  m: Mode,
  replace = false,
  nextExercise: typeof exercise = null,
  start?: Position,
) {
  const request = ++navigation;
  $("loadError").hidden = true;
  if (!library[id]) {
    try {
      await getCollection(id);
      if (request !== navigation) return;
    } catch {
      if (request !== navigation) return;
      if (view === "session" || exercise) return toast("Couldn’t load that collection. Try again.");
      if (!deck && !home) $("heading").textContent = "Ravenkana";
      $("loadError").hidden = false;
      $("retry").onclick = () => navigate(id, m, replace, nextExercise, start);
      if (home) $("retry").focus();
      return;
    }
  }
  leavePage();
  exercise = nextExercise;
  if (replace) history.replaceState(null, "", route(id, m) + pageSuffix());
  $("library").removeAttribute("aria-busy");
  selectSource(id, m);
  app.classList.add("ready");
  if (start && deck[start.ch]?.words[start.i]) startStudy(start.ch, start.i);
  else if (!replace) {
    const heading = exercise ? document.querySelector<HTMLElement>("#exercises h1") : $("heading");
    heading?.focus({ preventScroll: true });
  }
}

function visit(url: URL, replace = false) {
  const path = url.href
    .slice(root.length)
    .split(/[?#]/)[0]
    .replace(/index\.html$/, "");
  const parts = url.hash ? url.hash.slice(1).split("/") : path.split("/").filter(Boolean);
  if (!parts.length && !exerciseFromURL(url)) return showHome(replace);
  const m = parts.pop() === "practice" ? "practice" : "study";
  const prefix = parts.join("/");
  const id = sourceIds.find((key) => paths[key] === prefix || key === prefix);
  const requested = exerciseFromURL(url);
  navigate(quickSource(requested ?? "", id || "mnn1"), m, replace, requested);
}
function restoreRoute() {
  visit(new URL(location.href), true);
}

addEventListener("popstate", restoreRoute);
addEventListener("storage", (e) => {
  if (home && (!e.key || e.key.startsWith("kotoba."))) renderHome();
});
if ("serviceWorker" in navigator && document.querySelector('link[rel="manifest"]')) {
  navigator.serviceWorker.register(new URL("sw.js", root)).catch((error) => {
    console.warn("Offline access unavailable", error);
  });
}
if (location.hostname === "127.0.0.1" && navigator.webdriver) {
  const probes = {
    gain: () => gain,
    S: () => S,
    source: () => source,
    library: () => library,
    current: () => current,
  };
  for (const [name, get] of Object.entries(probes)) Object.defineProperty(window, name, { get });
}
restoreRoute();
