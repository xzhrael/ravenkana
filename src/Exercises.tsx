import { useEffect, useState } from "react";
import { Choice, DialogClose, useConfirm } from "./Controls";
import { Ruby, masteredKanji } from "./Furigana";
import { Dokkai, audioPath, turnPath } from "./Reading";
import turns from "../data/reading-turns.json";
import { Turtle } from "./Flashcard";
import peaks from "../data/reading-peaks.json";
import { ExerciseTile } from "./ExerciseTile";
import { Brand, Icon, color, type LibraryState } from "./App";
import { familyOf, sources } from "./collections";
import { QuickMenu, QuickPractice } from "./QuickPractice";
import { isSubject, subjects, type Subject, type Voices } from "./quick";
import paths from "../data/routes.json";
import {
  choose,
  eligible,
  emptyResponse,
  filters,
  prepareAudio,
  readLocal,
  savedAudio,
  shuffled,
  store,
  type Question,
  type Round,
  type Filter,
  type History,
  type ResponseState,
} from "./bank";
import { reviewCounts, enabled, toggleReview, roundSize, saveRoundSize } from "./review";
import "./exercises.css";

export const modes = {
  menu: ["Renshuu", "練習", "Exercises"],
  fukushuu: ["Fukushuu", "復習", "Scheduled review"],
  ...subjects,
  bunpou: ["Bunpou", "文法", "Grammar"],
  choukai: ["Choukai", "聴解", "Listening comprehension"],
  dokkai: ["Dokkai", "読解", "Reading comprehension"],
  sakubun: ["Sakubun", "作文", "Writing practice"],
} as const;
type Mode = keyof typeof modes;
export function exerciseFromURL(url: URL): Mode | null {
  if (url.searchParams.get("review") === "today") return "fukushuu";
  const requested = url.searchParams.get("renshuu");
  if (!requested) return null;
  return Object.hasOwn(modes, requested) ? (requested as Mode) : "menu";
}
const topics = [
  ["Kaimono", "M5 10h22l2 18H3zM11 14V8a5 5 0 0 1 10 0v6", "Shopping"],
  [
    "Koutsuu",
    "M6 21V7q0-4 10-4t10 4v14q0 4-4 4H10q-4 0-4-4ZM6 15h20M6 8h20M16 8v7M10 20h2m8 0h2M11 25l-4 4m14-4 4 4",
    "Transportation",
  ],
  [
    "Shigoto",
    "M5 9h22q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V11q0-2 2-2ZM11 9V5h10v4M3 15l11 3m4 0 11-3M14 16h4v5h-4z",
    "Work",
  ],
  [
    "Kenkou",
    "M16 28C11 24 3 18 3 11a7 7 0 0 1 13-4 7 7 0 0 1 13 4c0 7-8 13-13 17ZM12 15h8m-4-4v8",
    "Health",
  ],
  [
    "Yakusoku",
    "M7 6h18q3 0 3 3v16q0 3-3 3H7q-3 0-3-3V9q0-3 3-3ZM10 3v6m12-6v6M4 12h24M11 20l3 3 7-7",
    "Making plans",
  ],
];
topics.push([
  "Mix situations",
  "M3 8h5c7 0 9 16 16 16h5m-5-5 5 5-5 5M3 24h5c2 0 4-2 6-5m4-6c2-3 4-5 6-5h5m-5-5 5 5-5 5",
  "All five topics",
]);
type Props = {
  startReview: () => void;
  state: LibraryState;
  mode: Mode;
  visit: (url: URL) => void;
};

export const exerciseIcons = {
  bunpou: "M4 6h24M4 14h4m5-3h-2v7h2m7-7h2v7h-2m5-4h3M4 24h16m3 0 2 2 4-5",
  choukai:
    "M4 21v-6a12 12 0 0 1 24 0v6M4 17h4a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H7a3 3 0 0 1-3-3zM28 17h-4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h1a3 3 0 0 0 3-3z",
  dokkai: "M16 9Q10 5 3 6v18q7-1 13 3 6-4 13-3V6q-7-1-13 3v18M7 12l5 1M7 17l5 1M20 13l5-1M20 18l5-1",
  sakubun: "M5 23l2-7L20 3a2 2 0 0 1 3 0l3 3a2 2 0 0 1 0 3L13 22l-8 2zM17 6l6 6M7 16l6 6M4 29h24",
} satisfies Record<Exclude<Mode, "menu" | "fukushuu" | Subject>, string>;

function Label({ item: [name, path, description], icon }: { item: readonly string[]; icon?: string }) {
  return (
    <>
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <path d={icon ?? path} />
      </svg>
      <strong>{name}</strong>
      <small>{description}</small>
    </>
  );
}

function Cards({ state, startReview, visit }: Props) {
  const { source } = state;
  const family = familyOf(source);
  const [active, setActive] = useState(() => enabled(source));
  const [message, setMessage] = useState("");
  const [counts, setCounts] = useState<ReturnType<typeof reviewCounts>>([]);
  const [limit, setLimit] = useState(30);
  function sync() {
    if (document.hidden) return;
    try {
      const on = enabled(source);
      setActive(on);
      setCounts(on ? reviewCounts(source) : []);
      setLimit(roundSize(source));
      setMessage("");
    } catch {
      setCounts([]);
      setMessage("Could not read your Fukushuu schedule. Check browser storage.");
    }
  }
  useEffect(() => {
    sync();
    const timer = setInterval(sync, 60000);
    window.addEventListener("pageshow", sync);
    window.addEventListener("storage", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      clearInterval(timer);
      window.removeEventListener("pageshow", sync);
      window.removeEventListener("storage", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [state]);
  const next = Math.min(limit, counts.find((item) => item.id === source)?.count ?? 0);
  return (
    <>
      {message && <p role="alert">{message}</p>}

      <div className="lesson planner">
        <div className="review-sheet">
          <label className="review-toggle">
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => {
                const on = e.target.checked;
                try {
                  toggleReview(source, on);
                  sync();
                } catch {
                  setMessage("Allow browser storage to use Fukushuu.");
                }
              }}
            />{" "}
            Schedule {family} reviews
          </label>
          <p>
            {active
              ? `New ${family} cards you answer in Practice are due tomorrow.`
              : `Turn this on to review ${family} cards from Practice. Your schedule stays saved while paused.`}
          </p>
          <details key={String(active)} open={!active}>
            <summary>How reviews work</summary>
            <ol aria-label="Days between reviews">
              {[1, 3, 7, 14, 30].map((n) => (
                <li key={n}>
                  <b>{n}</b>
                  {n === 1 ? "day" : "days"}
                </li>
              ))}
            </ol>
            <p>
              <b>Got it</b> moves a due card to the next interval. <b>Again</b> brings it back tomorrow.
            </p>
          </details>
        </div>
        {active && counts.length > 0 ? (
          <>
            <h2>Due today</h2>
            <div className="review-decks">
              {counts.map(({ id, count }, i) => (
                <button
                  key={id}
                  className="tile"
                  style={color(i * 5 + 1)}
                  aria-pressed={id === source}
                  onClick={() =>
                    visit(
                      new URL(
                        `${paths[id]}/${location.pathname.endsWith("/practice/") ? "practice" : "study"}/?review=today`,
                        document.baseURI,
                      ),
                    )
                  }
                >
                  {family === "JFT" ? `JFT · ${sources[id].kind}` : sources[id].short}
                  <strong>{count}</strong>
                  {id === source && <Icon path="M5 12l4 5L20 6" />}
                </button>
              ))}
            </div>
            <label>
              Cards per round{" "}
              <Choice
                label="Cards per round"
                items={[
                  ["10", "10"],
                  ["30", "30"],
                  ["all", "All"],
                ]}
                value={isFinite(limit) ? String(limit) : "all"}
                onChange={(value) => {
                  try {
                    saveRoundSize(source, value);
                    sync();
                  } catch {
                    setMessage("Allow browser storage to save your round size.");
                  }
                }}
              />
            </label>
            {next ? (
              <button className="btn main" onClick={() => startReview()}>
                Review {next} {next === 1 ? "card" : "cards"}
              </button>
            ) : (
              <p>
                Nothing due here today. <a href={`${paths[source]}/practice/`}>Open Practice</a>
              </p>
            )}
          </>
        ) : null}
      </div>
    </>
  );
}

function Player(props: { question: Question } | { story: number; onTurn: (n: number) => void }) {
  const [slow, setSlow] = useState(false);
  const narration = "story" in props;
  const file = narration ? `${props.story}${slow ? "-slow" : ""}` : "";
  const track = narration
    ? { bars: peaks[file as keyof typeof peaks], split: 0 }
    : props.question.track!;
  const single = !track.split;
  const id = single ? "narration" : "dialogue";
  const [playing, play] = useState(false);
  const [time, seek] = useState(0);
  const [duration, measure] = useState(0);
  const [failed, fail] = useState(false);
  const slider = document.getElementById("volume") as HTMLInputElement;
  const [level, volume] = useState(slider.valueAsNumber);
  const [open, expand] = useState(false);
  useEffect(() => {
    if (!open) return;
    const toggle = document.getElementById("dialogueVolume")!;
    function dismiss(event: Event) {
      if (event.target instanceof Element && !event.target.closest("#dialogueVolume, #dialogueLevel"))
        expand(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        expand(false);
        toggle.focus();
      }
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  const media = () => document.getElementById(id) as HTMLAudioElement;
  const [solo, setSolo] = useState<number | null>(null);
  const starts = (turns as Record<string, number[]>)[file];
  const clip = () => document.getElementById("readingTurn") as HTMLAudioElement | null;
  const active = starts ? (solo ?? starts.filter((start) => start <= time).length - 1) : -1;
  const onTurn = narration ? props.onTurn : undefined;
  useEffect(() => {
    onTurn?.(playing ? active : -1);
  }, [playing, active, onTurn]);
  useEffect(() => {
    if (!starts) return;
    const el = media();
    const lineAudio = clip()!;
    function line(event: Event) {
      const n = (event as CustomEvent<number>).detail;
      if ((!el.paused || !lineAudio.paused) && n === active) {
        el.pause();
        lineAudio.pause();
        return;
      }
      if (starts[n] === undefined) return;
      el.pause();
      el.currentTime = 0;
      lineAudio.volume = el.volume;
      lineAudio.src = turnPath(file, n);
      setSolo(n);
      fail(false);
      seek(starts[n]);
      lineAudio.play().catch((err) => {
        if (err.name !== "AbortError") fail(true);
      });
    }
    el.addEventListener("playturn", line);
    return () => el.removeEventListener("playturn", line);
  }, [starts, active, file]);
  const boundary = duration ? Math.round((track.bars.length * track.split) / duration) : 32;
  function playLine(index: number) {
    const el = media();
    if (playing && solo === index) {
      el.pause();
      return;
    }
    setSolo(index);
    el.currentTime = index ? track.split : 0;
    seek(el.currentTime);
    el.play().catch(() => fail(true));
  }
  const clock = (n: number) => `${Math.floor(n / 60)}:${String(Math.floor(n % 60)).padStart(2, "0")}`;
  useEffect(() => {
    const el = media();
    el.volume = slider.valueAsNumber / 100;
    const lineAudio = clip();
    return () => {
      el.pause();
      lineAudio?.pause();
    };
  }, []);
  return (
    <div className={single ? "player narration" : "player"}>
      <audio
        hidden
        id={id}
        preload="metadata"
        src={narration ? audioPath(props.story, false) : props.question.audio}
        onLoadedMetadata={(e) => measure(e.currentTarget.duration)}
        onTimeUpdate={({ currentTarget: el }) => {
          if (starts && solo !== null) return;
          if (!narration && solo === 0 && el.currentTime >= track.split - 0.15) {
            el.pause();
            setSolo(null);
            el.currentTime = track.split;
          }
          seek(el.currentTime);
        }}
        onEnded={() => setSolo(null)}
        onPlay={() => play(true)}
        onPause={() => {
          if (clip()?.paused !== false) play(false);
        }}
        onError={() => fail(true)}
      />
      {starts && (
        <audio
          hidden
          id="readingTurn"
          onPlay={() => play(true)}
          onPause={() => {
            if (media()?.paused) play(false);
          }}
          onEnded={() => {
            setSolo(null);
            seek(0);
          }}
          onError={() => fail(true)}
          onTimeUpdate={(e) => {
            if (solo !== null) seek(starts[solo] + e.currentTarget.currentTime);
          }}
        />
      )}
      {single ? (
        <div className="voices" aria-hidden="true">
          <span>
            {track.bars.map((h, i) => (
              <i
                key={i}
                style={{
                  height: `${10 + h * 0.9}%`,
                  background:
                    duration && i / track.bars.length < time / duration ? "var(--sun)" : "#afa3dc",
                }}
              />
            ))}
          </span>
        </div>
      ) : (
        <div className="voices">
          {["A", "B"].map((name, index) => {
            const bars = index ? track.bars.slice(boundary) : track.bars.slice(0, boundary);
            const progress = index
              ? (time - track.split) / (duration - track.split)
              : time / track.split;
            const active = playing && (solo ?? Number(time >= track.split)) === index;
            const pause = active && solo === index;
            return (
              <button
                key={name}
                disabled={!duration || failed}
                aria-label={`${pause ? "Pause" : "Play"} speaker ${name}`}
                onClick={() => playLine(index)}
              >
                <b className={active ? "speaking" : ""}>{name}</b>
                <span>
                  {bars.map((h, i) => (
                    <i
                      key={i}
                      style={{
                        height: `${10 + h * 0.9}%`,
                        background:
                          (solo === null || solo === index) && i / bars.length < progress
                            ? "var(--sun)"
                            : "#afa3dc",
                      }}
                    />
                  ))}
                </span>
                <Icon path={pause ? "M8 5v14M16 5v14" : "M6 4v16l13-8z"} />
              </button>
            );
          })}
        </div>
      )}
      <div className="transport">
        <button
          className="btn play-dialogue"
          aria-label={`${playing ? "Pause" : "Play"} ${id}`}
          disabled={failed}
          onClick={() => {
            if (playing && starts && solo !== null) return clip()?.pause();
            if (playing) return media().pause();
            if (solo !== null) media().currentTime = 0;
            setSolo(null);
            media()
              .play()
              .catch(() => fail(true));
          }}
        >
          <Icon path={playing ? "M8 5v14M16 5v14" : "M6 4v16l13-8z"} />
        </button>
        <input
          type="range"
          aria-label={single ? "Narration position" : "Dialogue position"}
          max={duration}
          style={{ backgroundSize: `${duration ? (time / duration) * 100 : 0}% 6px,100% 6px` }}
          step=".01"
          value={time}
          disabled={!duration}
          onChange={(e) => {
            clip()?.pause();
            setSolo(null);
            media().currentTime = e.target.valueAsNumber;
            seek(media().currentTime);
          }}
        />
        <small>
          {clock(time)} / {clock(duration)}
        </small>
        <button
          className="ico say"
          aria-pressed={slow}
          aria-label="Play slowly"
          onClick={() => {
            const el = media();
            if (!narration) {
              setSlow(!slow);
              el.playbackRate = slow ? 1 : 0.75;
              el.play().catch(() => fail(true));
              return;
            }
            if (starts && solo !== null) {
              const lineAudio = clip()!;
              setSlow(!slow);
              el.src = audioPath(props.story, !slow);
              lineAudio.src = turnPath(`${props.story}${slow ? "" : "-slow"}`, solo);
              lineAudio.play().catch((err) => {
                if (err.name !== "AbortError") fail(true);
              });
              return;
            }
            const fraction = el.duration && !el.ended ? el.currentTime / el.duration : 0;
            el.pause();
            fail(false);
            setSlow(!slow);
            setSolo(null);
            el.src = audioPath(props.story, !slow);
            el.onloadedmetadata = () => {
              el.currentTime = fraction * el.duration;
              el.onloadedmetadata = null;
            };
            el.play().catch((err) => {
              if (err.name !== "AbortError") fail(true);
            });
          }}
        >
          <Turtle />
        </button>
        <button
          className="ico"
          aria-label={single ? "Narration volume" : "Dialogue volume"}
          id="dialogueVolume"
          aria-controls={open ? "dialogueLevel" : undefined}
          aria-expanded={open}
          onClick={() => expand(!open)}
        >
          <Icon
            path={
              level
                ? "M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 010 7M19 6a9 9 0 010 12"
                : "M4 9v6h4l5 4V5L8 9zM17 10l5 5m-5 0 5-5"
            }
          />
        </button>
      </div>
      {open && (
        <label id="dialogueLevel">
          Volume{" "}
          <input
            autoFocus
            type="range"
            value={level}
            style={{ backgroundSize: `${level}% 6px,100% 6px` }}
            onChange={(e) => {
              slider.value = e.target.value;
              slider.dispatchEvent(new Event("input"));
              volume(slider.valueAsNumber);
              media().volume = slider.valueAsNumber / 100;
              const lineAudio = clip();
              if (lineAudio) lineAudio.volume = media().volume;
            }}
          />
          {level}%
        </label>
      )}
      {failed && <p role="alert">Audio unavailable. Reload the page to try again.</p>}
    </div>
  );
}

function Quiz({
  item,
  mode,
  advance,
  response,
  change,
}: {
  item: Question;
  mode: Mode;
  advance: (correct: boolean) => void;
  response: ResponseState;
  change: (value: Partial<ResponseState>) => void;
}) {
  const grammar = mode === "bunpou",
    audio = mode === "choukai",
    writing = mode === "sakubun";
  const [a, b, wrong, reason, translation, reading] = item.data;
  const [passage, question, options, evidence] = item.data;
  const [task, sample, checks] = item.data;
  const [, , audioMeaning, listen, answers] = item.data;
  const meaning = audio ? audioMeaning : translation;
  const solution = grammar ? a.match(/\[(.+?)\]/)![1] : "";
  const choices = writing
    ? []
    : grammar
      ? [solution, ...wrong.split("/")]
      : (audio ? answers : options).split("/");
  const [order] = useState(() => shuffled(choices));
  const { answer, draft } = response;
  const setAnswer = (answer: string) => change({ answer });
  const correct = writing || answer === choices[0];
  const [before, after] = a.split(`[${solution}]`);
  const [known] = useState(masteredKanji);
  const ruby = (text: string, kana?: string) => <Ruby text={text} known={known} kana={kana} />;
  const transcript = (grammar || audio) && (
    <div className="conversation">
      {[
        <>
          {ruby(before, audio ? reading.split("／ ")[0] : undefined)}
          {grammar && (answer ? <mark>{ruby(solution)}</mark> : "（　）")}
          {after && ruby(after)}
        </>,
        ruby(b, reading.split("／ ")[1]),
      ].map((line, i) => (
        <div key={i}>
          <b>{"AB"[i]}</b>
          <div>
            <p lang="ja">{line}</p>
            {answer && (
              <>
                <p lang="id">{meaning.split(" / ")[i]}</p>
              </>
            )}
          </div>
        </div>
      ))}
    </div>
  );
  return (
    <div className="lesson">
      {writing ? (
        <>
          <label>
            {ruby(task)}
            <textarea
              value={draft}
              readOnly={!!answer}
              onChange={(e) => change({ draft: e.target.value })}
              lang="ja"
              placeholder="Write in Japanese…"
              rows={4}
            />
          </label>
          {!answer ? (
            <button className="btn main" disabled={!draft.trim()} onClick={() => setAnswer("sample")}>
              Compare with Reibun
            </button>
          ) : (
            <>
              <h2>Reibun · {ruby("例文")}</h2>
              <p className="passage" lang="ja">
                {ruby(sample)}
              </p>
              <Player question={item} />
              <p>Did you include the following?</p>
              {checks.split("/").map((check) => (
                <label className="review-toggle" key={check}>
                  <input
                    type="checkbox"
                    checked={response.checks.includes(check)}
                    onChange={(e) =>
                      change({
                        checks: e.target.checked
                          ? [...response.checks, check]
                          : response.checks.filter((c) => c !== check),
                      })
                    }
                  />
                  {ruby(check)}
                </label>
              ))}
            </>
          )}
        </>
      ) : (
        <>
          {audio ? (
            <Player question={item} />
          ) : grammar ? (
            transcript
          ) : (
            <p className="passage" lang="ja">
              {ruby(passage)}
            </p>
          )}
          <h2>{grammar ? "Complete the dialogue." : ruby(audio ? listen : question)}</h2>
          <div className="choices">
            {order.map((option, i) => (
              <button
                key={option}
                disabled={!!answer}
                onClick={() => setAnswer(option)}
                className={
                  !answer ? "" : option === choices[0] ? "right" : option === answer ? "wrong" : ""
                }
              >
                <b>{"ABC"[i]}</b>
                <span lang={grammar ? "ja" : "en"}>{ruby(option)}</span>
                {answer && (option === choices[0] ? " ✓" : option === answer ? " ×" : "")}
              </button>
            ))}
          </div>
          {answer && (
            <div role="status" className="explain">
              <h2>{correct ? "Correct" : "Not quite"}</h2>
              {audio && transcript}
              {!audio && <p>{ruby(grammar ? reason : evidence)}</p>}
              {!audio && <Player question={item} />}
            </div>
          )}
        </>
      )}
      {answer && (
        <button className="btn main" onClick={() => advance(correct)}>
          Next
        </button>
      )}
    </div>
  );
}

function Situations({ mode }: Props) {
  const { ask, confirmation } = useConfirm();
  const [bank, setBank] = useState<Question[]>([]);
  const [failed, setFailed] = useState(false);
  const [offline, setOffline] = useState(!navigator.onLine);
  const [cached, setCached] = useState<Set<string>>(new Set());
  const [filter, setFilter] = useState(() => readLocal<Filter>("filter", "All"));
  const [seen, setSeen] = useState(() => readLocal<History>(`${mode}.seen`, {}));
  const [saved, setSaved] = useState(() => readLocal<Round | null>(`${mode}.round`, null));
  const [round, setRound] = useState<Round | null>(null);
  const [warning, setWarning] = useState("");
  const topic = round?.topic ?? -1,
    pos = round?.pos ?? 0,
    list = round?.keys ?? [],
    missed = round?.missed ?? [];
  const audio = mode === "choukai";
  const byKey = new Map(bank.map((q) => [q.code, q]));
  const available = audio && offline ? cached : null;
  const pool = (index: number) =>
    bank.filter((q) => (index === 5 || q.topic === index) && eligible(q, filter));
  const current = byKey.get(list[pos]);
  const missingAudio = !!available && !!current && !available.has(current.code);
  useEffect(() => {
    let cancelled = false;
    fetch(`api/v1/exercises/${mode}.json`)
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((items) => {
        if (!cancelled) setBank(items);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [mode]);
  useEffect(() => {
    if (!audio || !bank.length) return;
    function sync() {
      setOffline(!navigator.onLine);
      if (!navigator.onLine)
        savedAudio(bank)
          .then(setCached)
          .catch(() => setCached(new Set()));
    }
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, [audio, bank]);
  useEffect(() => {
    if (offline || !current) return;
    let cancelled = false;
    const paths = [
      ...list.slice(pos),
      ...bank.filter((q) => audio && q.topic === topic && eligible(q, round!.filter)).map((q) => q.code),
    ];
    prepareAudio(
      paths.map((key) => byKey.get(key)!.audio!),
      () => cancelled,
    );
    return () => {
      cancelled = true;
    };
  }, [audio, offline, current, topic]);
  function save(name: string, value: unknown) {
    if (!store(name, value)) setWarning("Storage unavailable. Progress may be lost when you leave.");
  }
  useEffect(() => {
    if (!current || missingAudio) return;
    const history = { ...readLocal<History>(`${mode}.seen`, seen), [current.code]: Date.now() };
    setSeen(history);
    save(`${mode}.seen`, history);
  }, [current, missingAudio, mode]);
  function update(next: Round) {
    setRound(next);
    const pending = next.pos < next.keys.length ? next : null;
    setSaved(pending);
    save(`${mode}.round`, pending);
  }
  async function begin(i: number) {
    const selection = choose(pool(i), readLocal<History>(`${mode}.seen`, seen), available);
    if (!selection.keys.length) return;
    if (
      saved &&
      !(await ask(
        "Replace your round?",
        "Your unfinished round will be lost. Questions already shown will stay in your history.",
        "Replace",
      ))
    )
      return;
    if (
      selection.repeat &&
      !(await ask(
        "Review questions?",
        "You’ve seen every question in this selection. Start with the oldest ones?",
        "Review",
      ))
    )
      return;
    update({ ...emptyResponse, ...selection, topic: i, pos: 0, filter, missed: [], retry: false });
  }
  useEffect(() => {
    document.getElementById("exercises")!.scrollTop = 0;
    document.querySelector<HTMLElement>("#exercises .round span")?.focus();
  }, [topic, pos]);
  if (failed)
    return (
      <p role="alert">
        Couldn’t load the questions.{" "}
        <button className="btn" onClick={() => location.reload()}>
          Retry
        </button>
      </p>
    );
  if (!round)
    return (
      <>
        {confirmation}
        <div className="bank-tools">
          <button
            className="set-size"
            aria-haspopup="dialog"
            aria-label={`Question settings: ${filter}`}
            onClick={() => document.querySelector<HTMLDialogElement>("#questionSettings")!.showModal()}
          >
            <Icon path="M3 7h5m4 0h9M3 17h9m4 0h5M8 4h4v6H8zM12 14h4v6h-4z" />
            {filter}
          </button>
          <dialog id="questionSettings" aria-labelledby="bankTitle">
            <form method="dialog">
              <h2 id="bankTitle">Question settings</h2>
              <DialogClose />
              <fieldset>
                <legend>Exam and level</legend>
                {filters.map((f) => (
                  <label key={f}>
                    <input
                      type="radio"
                      name="filter"
                      checked={filter === f}
                      onChange={() => {
                        setFilter(f);
                        save("filter", f);
                      }}
                    />
                    {f}
                  </label>
                ))}
              </fieldset>
              <p>Applies to all four exercises. Levels are estimates.</p>
              <button className="btn main">Done</button>
            </form>
          </dialog>
          {saved && saved.keys.every((k) => byKey.has(k)) && (
            <button
              className="btn"
              disabled={!!available && !available.has(saved.keys[saved.pos])}
              onClick={() => setRound(saved)}
            >
              Continue · {topics[saved.topic][0]} · {saved.filter} · {saved.pos + 1}/{saved.keys.length}
            </button>
          )}
        </div>
        {warning && <p role="alert">{warning}</p>}
        {available && (
          <p role="status">
            Offline. Only saved dialogues can play. Connect to access the remaining questions.
          </p>
        )}
        <p>
          {mode === "sakubun"
            ? "Extra practice: write 1–3 sentences in Japanese for each prompt."
            : "Choose a situation. Each round has up to six questions."}
        </p>
        {!bank.length && <p role="status">Loading questions…</p>}
        <div hidden={!bank.length} className="grid exercise-list">
          {!!bank.length &&
            topics.map((item, i) => {
              const group = pool(i),
                fresh = group.filter((q) => !seen[q.code]);
              const playable = (fresh.length ? fresh : group).filter(
                (q) => !available || available.has(q.code),
              ).length;
              return (
                <ExerciseTile
                  index={i}
                  item={item}
                  key={item[0]}
                  disabled={!playable}
                  onClick={() => begin(i)}
                >
                  {fresh.length ? `${fresh.length} new` : "All seen"}
                  {available ? ` · ${playable} offline` : ""}
                </ExerciseTile>
              );
            })}
        </div>
      </>
    );
  if (pos === list.length)
    return (
      <div className="lesson">
        <h2>{topics[topic][0]} · Round complete</h2>
        {mode !== "sakubun" && (
          <p>
            {list.length - missed.length} / {list.length} correct
          </p>
        )}
        {missed.length > 0 && (
          <button
            className="btn main"
            onClick={() =>
              update({ ...round, ...emptyResponse, keys: missed, missed: [], pos: 0, retry: true })
            }
          >
            Retry {missed.length} missed
          </button>
        )}
        <button className="btn" onClick={() => setRound(null)}>
          Choose another situation
        </button>
      </div>
    );
  return (
    <>
      <div className="bar round">
        <button className="ico" aria-label="Close" onClick={() => setRound(null)}>
          <Icon path="M6 6l12 12M18 6L6 18" />
        </button>
        <div className="mid">
          <div className="row">
            <span tabIndex={-1}>
              {modes[mode][0]} · {topics[topic][0]}
            </span>
            <span>
              {pos + 1} / {list.length}
            </span>
          </div>
          <span className="meter">
            <i style={{ width: `${(100 * (pos + 1)) / list.length}%` }} />
          </span>
        </div>
      </div>
      {warning && <p role="alert">{warning}</p>}
      {missingAudio ? (
        <p role="status">
          This dialogue isn’t saved yet. Reconnect to continue, or close this round and choose a saved
          dialogue.
        </p>
      ) : (
        current && (
          <Quiz
            key={list[pos]}
            mode={mode}
            item={current}
            response={round}
            change={(patch) => {
              const next = { ...round, ...patch };
              if (patch.answer && mode !== "sakubun") {
                const correct =
                  mode === "bunpou"
                    ? current.data[0].match(/\[(.+?)\]/)![1]
                    : current.data[audio ? 4 : 2].split("/")[0];
                const results = readLocal<Record<string, boolean>>(`${mode}.results`, {});
                save(`${mode}.results`, { ...results, [current.code]: correct === patch.answer });
              }
              setRound(next);
              setSaved(next);
              save(`${mode}.round`, next);
            }}
            advance={(ok) => {
              update({
                ...round,
                ...emptyResponse,
                missed: ok ? missed : [...missed, list[pos]],
                pos: pos + 1,
              });
            }}
          />
        )
      )}
    </>
  );
}

export function exercisesPage(
  state: LibraryState,
  startReview: () => void,
  base: string,
  mode: Mode,
  visit: Props["visit"],
  voices: Voices,
) {
  const [name, ja, description] = modes[mode];
  const props = { state, startReview, mode, visit };
  return (
    <section className="view" id="exercises" key={isSubject(mode) ? mode : `${state.source}:${mode}`}>
      <div className="wrap exercise-wrap">
        <header className="head">
          <Brand compact />
          <div className="collection">
            <h1 tabIndex={-1}>{name}</h1>
            <p>
              <b lang="ja">
                <Ruby text={ja} known={masteredKanji()}
                  kana={mode === "kotoba" ? "ことば" : mode === "kanji" ? "かんじ" : undefined} />
              </b>{" "}
              <span>
                · {mode === "fukushuu" ? `${familyOf(state.source)} reviews` : isSubject(mode) ? "Quick Practice" : description}
              </span>
            </p>
          </div>
        </header>
        {mode === "menu" ? (
          <div className="renshuu-menu">
            <QuickMenu source={state.source} />
            <h2>Skill Practice</h2>
            <div className="grid exercise-list">
              {(Object.keys(exerciseIcons) as (keyof typeof exerciseIcons)[]).map((key, i) => (
                <a
                  className="tile"
                  data-mode="study"
                  style={color(i * 5 + 1)}
                  href={`${base}?renshuu=${key}`}
                  key={key}
                >
                  <Label item={modes[key]} icon={exerciseIcons[key]} />
                </a>
              ))}
            </div>
          </div>
        ) : isSubject(mode) ? (
          <QuickPractice subject={mode} state={state} voices={voices} />
        ) : mode === "fukushuu" ? (
          <>
            <a className="btn" href={base}>
              Back to flashcards
            </a>
            <Cards {...props} />
          </>
        ) : mode === "dokkai" ? (
          <Dokkai renderPlayer={(story, onTurn) => <Player story={story} onTurn={onTurn} />}>
            <Situations {...props} />
          </Dokkai>
        ) : (
          <Situations {...props} />
        )}
        {mode !== "menu" && mode !== "fukushuu" && (
          <a className="btn exercise-back" href={`${base}?renshuu=menu`} aria-label="Back to Renshuu">
            <Icon path="M15 5l-7 7 7 7" />
            Back
          </a>
        )}
        <footer>
          VOICEVOX:冥鳴ひまり
          {(mode === "choukai" || mode === "dokkai" || mode === "bunpou") && " · VOICEVOX:雀松朱司"}
        </footer>
      </div>
    </section>
  );
}
