import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Icon, type LibraryState } from "./App";
import { Choice } from "./Controls";
import { savedAudio } from "./bank";
import { sources, type Source } from "./collections";
import {
  directions, entries, formats, isKana, kanaGroups, listening, pairs, quickSource,
  quickStats, quizItems, sourceLabel, subjectKeys, subjects,
  type Direction, type Game, type Prompt, type Subject, type Voices,
} from "./quick";
import { QuickRound } from "./QuickRound";
import paths from "../data/routes.json";
import "./quick.css";

function href(subject: Subject, source: Source) {
  const mode = location.pathname.endsWith("/practice/") ? "practice" : "study";
  return `${paths[quickSource(subject, source)]}/${mode}/?renshuu=${subject}`;
}
const samples = { hiragana: "あ", katakana: "ア", kanji: "漢", kotoba: "言" };

export function QuickMenu({ source }: { source: Source }) {
  return (
    <>
      <h2>Quick Practice</h2>
      <div className="grid quick-menu">
        {subjectKeys.map((key) => (
          <a className="tile" key={key} href={href(key, source)} data-subject={key}>
            <span className="quick-sample" lang="ja" aria-hidden="true"><i /><i>{samples[key]}</i></span>
            <strong>{subjects[key][0]}</strong>
          </a>
        ))}
      </div>
    </>
  );
}

const games = {
  Quiz: "M5 3h14v18H5zM8 8l1 1 2-2m3 1h2m-8 5h2m4 0h2m-8 4h2m4 0h2",
  Blitz: "M20 14a8 8 0 1 1-16 0 8 8 0 0 1 16 0M10 2h4m-2 0v4m6 2 2-2m-8 8 3-4",
  Match: "M2 5h8v14H2zM14 5h8v14h-8zM5 12h2m10 0h2",
  Mistakes: "M3 10a9 9 0 1 1 2 8M3 4v6h6m1 0 5 5m-5 0 5-5",
};
type Props = { subject: Subject; state: LibraryState; voices: Voices };

export function QuickPractice(props: Props) {
  const [game, setGame] = useState<Game>("Quiz");
  const [direction, setDirection] = useState(formats(props.subject)[0]);
  const [size, setSize] = useState(10);
  return <Setup {...props} key={props.state.source}
    {...{ game, setGame, direction, setDirection, size, setSize }} />;
}

type Settings = {
  game: Game; setGame: (game: Game) => void;
  direction: Direction; setDirection: (d: Direction) => void;
  size: number; setSize: (n: number) => void;
};

function Setup({ state, subject, voices, game, setGame, direction, setDirection, size, setSize }: Props & Settings) {
  const { source, chapters } = state;
  const kana = isKana(subject);
  const [group, setGroup] = useState(kana && game !== "Mistakes" ? "1" : "all");
  const [stats, setStats] = useState(() => quickStats(subject, source));
  const [round, setRound] = useState<Prompt[] | null>(null);
  const [offline, setOffline] = useState(!navigator.onLine);
  const [cached, setCached] = useState<Set<string> | null>(null);
  const launch = useRef<HTMLButtonElement>(null);
  const all = useMemo(() => entries(subject, state), [subject, state.deck]);
  const counts = useMemo(() => {
    const sizes = new Map<string, number>();
    for (const e of all) sizes.set(e.group, (sizes.get(e.group) ?? 0) + 1);
    return sizes;
  }, [all]);
  const pool = useMemo(() => group === "all" ? all : all.filter((entry) => entry.group === group), [all, group]);
  const missed = pool.filter((entry) => stats.missed[entry.id]);
  const match = game === "Match";
  const retry = game === "Mistakes";
  const showSize = game === "Quiz" || (retry && missed.length > 10);
  const audio = !kana && (retry ? missed.some((e) => listening(stats.missed[e.id])) : listening(direction));
  const checking = offline && audio && !cached;
  const unit = sources[source].unit;
  const available = (retry ? missed : pool).map((entry) => ({
    entry, direction: retry ? stats.missed[entry.id] : direction,
  })).filter((p) => !offline || !listening(p.direction) || cached?.has(p.entry.id));
  const groupItems: [string, string][] = kana
    ? [...kanaGroups.map(([name], i): [string, string] => [String(i + 1), name]), ["all", "Mixed"]]
    : [["all", `All ${unit.toLowerCase()}s`], ...chapters.map((ch): [string, string] => {
      const n = counts.get(String(ch)) ?? 0;
      const hint = subject === "kanji" && unit === "Chapter" ? ` · ${n} kanji` : "";
      return [String(ch), `${unit} ${ch}${hint}`];
    })];
  const count = available.length;
  const [warning, setWarning] = useState("");

  useEffect(() => {
    function sync() {
      setOffline(!navigator.onLine);
      setStats(quickStats(subject, source));
    }
    window.addEventListener("offline", sync);
    window.addEventListener("online", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("offline", sync);
      window.removeEventListener("online", sync);
      window.removeEventListener("storage", sync);
    };
  }, [subject, source]);
  useEffect(() => {
    if (!offline || !audio || round) return;
    let cancelled = false;
    setCached(null);
    savedAudio(all.map(({ id, word }) => ({ code: id, audio: voices.path(word) })))
      .catch(() => new Set<string>())
      .then((ids) => { if (!cancelled) setCached(ids); });
    return () => { cancelled = true; };
  }, [offline, all, audio, round, voices]);

  function start() {
    setWarning("");
    if (match) {
      const selected = pairs(pool);
      if (selected.length !== 6) {
        setWarning("Choose a larger group for six distinct pairs.");
        return;
      }
      setRound(selected.map((entry) => ({ entry, direction })));
    } else {
      setRound(quizItems(available, game === "Blitz" ? count : size));
    }
  }
  function close(review: boolean) {
    setRound(null);
    if (review) setGame("Mistakes");
    setStats(quickStats(subject, source));
    requestAnimationFrame(() => {
      const target = launch.current;
      if (target && !target.disabled) target.focus();
      else document.querySelector<HTMLElement>(".quick-modes [aria-pressed=true]")?.focus();
    });
  }
  if (round) return (
    <QuickRound {...{ subject, source, game, round, pool, all, voices, close }} />
  );

  const message = audio && voices.muted() ? "Turn up the volume in Study to play audio questions."
    : checking ? "Checking saved audio…"
    : !pool.length ? `No kanji in this ${unit.toLowerCase()}. Choose another ${unit.toLowerCase()}.`
    : retry && !missed.length ? "No mistakes here yet. Missed cards from other modes will appear here."
    : !count ? "No saved audio here. Connect to download recordings or choose a text question."
    : match && count < 6 ? "Choose a larger group for six pairs."
    : warning;
  const total = Math.min(size, count);
  const detail = match ? "Match six pairs across the two columns."
    : game === "Blitz" ? "Answer as many as you can in 60 seconds."
    : retry ? `${total} ${total === 1 ? "question" : "questions"} you missed`
    : total === count ? `${count} ${count === 1 ? "question" : "questions"} available`
    : `${total} questions from ${count.toLocaleString("en-US")} cards`;

  return (
    <div className="quick-setup">
      <div className="quick-modes" role="group" aria-label="Game mode">
        {(Object.keys(games) as Game[]).map((name) => (
          <button key={name} aria-pressed={game === name} onClick={() => {
            setWarning("");
            setGame(name);
            if (name === "Mistakes" && missed.length === 0) setGroup("all");
            if (name === "Match" && listening(direction)) setDirection("translate");
          }}>
            <Icon path={games[name]} />
            <span>{name}</span>
            {name === "Mistakes" && <small>{retry ? missed.length : Object.keys(stats.missed).length}</small>}
          </button>
        ))}
      </div>
      <div className="quick-sheet">
        {!kana && <div className="quick-field">
          <strong>Source</strong>
          <div className="quick-select" aria-label="Source" role="group">
            {(["mnn1", "mnn2", quickSource(subject, "jft")] as Source[]).map((id) => (
              <a key={id} href={href(subject, id)} aria-current={id === source ? "page" : undefined}>
                {sourceLabel(id)}
              </a>
            ))}
          </div>
        </div>}
        <div className="quick-field">
          <strong>{kana ? "Characters" : unit}</strong>
          <Choice label={kana ? "Characters" : unit} value={group} items={groupItems}
            onChange={(value) => { setGroup(value); setWarning(""); }} />
        </div>
        <div className="quick-fold" inert={retry}>
          <div>
            <div className="quick-field">
              <strong>Direction</strong>
              <Choice label="Direction" value={direction} items={formats(subject)
                .filter((d) => !match || !listening(d))
                .map((d) => [d, directions[d].join(" → ")])}
                onChange={(value) => setDirection(value as Direction)} />
            </div>
          </div>
        </div>
        <div className="quick-fold" inert={!showSize}>
          <div>
            <div className="quick-field">
              <strong>Questions</strong>
              <div className="quick-select" role="group" aria-label="Questions"
                style={{ "--index": size / 10 - 1 } as CSSProperties}>
                {[10, 20, 30].map((n) => (
                  <button key={n} aria-pressed={size === n} onClick={() => setSize(n)}>{n}</button>
                ))}
              </div>
            </div>
          </div>
        </div>
        <div className="quick-launch">
          <p role="status" key={`${game}-${group}-${count}-${size}`}>{message || detail}
            {!message && offline && audio && " Saved audio only."}
          </p>
          <button className="btn main" ref={launch} disabled={!!message} onClick={start}>
            <Icon path={retry ? games.Mistakes : "M6 4v16l13-8z"} />
            {retry ? "Retry mistakes" : `Start ${game}`}
          </button>
        </div>
      </div>
      {stats.answered > 0 && <p className="quick-history">
        {kana ? subjects[subject][0] : sourceLabel(source)} · {stats.correct}/{stats.answered} correct · Best score {stats.best}
      </p>}
    </div>
  );
}
