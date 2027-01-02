import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { Icon } from "./App";
import { prepareAudio, shuffled, store } from "./bank";
import { type Source } from "./collections";
import { useConfirm } from "./Controls";
import { Turtle } from "./Flashcard";
import { masteredKanji, Ruby } from "./Furigana";
import {
  isKana, listening, options, quickKey, quickStats, sides, sourceLabel, subjects,
  type Entry, type Game, type Prompt, type Subject, type Voices,
} from "./quick";

type Props = {
  subject: Subject; source: Source; game: Game;
  round: Prompt[]; pool: Entry[]; all: Entry[];
  voices: Voices; close: (review: boolean) => void;
};
const speaker = "M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 010 7M19 6a9 9 0 010 12";
const check = "M5 12l5 5L20 6";
const cross = "M6 6l12 12M18 6 6 18";
const lang = (text: string) => /[\p{Script=Han}ぁ-ヿ]/u.test(text) ? "ja" : "id";
const delay = (n: number) => ({ "--n": n }) as CSSProperties;
const instructions = {
  romaji: "Choose the romaji", kana: "Choose the kana",
  reading: "Choose the reading", writing: "Choose the kanji",
  meaning: "Choose the meaning", character: "Choose the kanji",
  translate: "Choose the Indonesian meaning", japanese: "Choose the Japanese word",
  listen: "Listen and choose the meaning", dictate: "Listen and choose the word",
};

function Score({ value }: { value: number }) {
  const last = useRef(value);
  useLayoutEffect(() => { last.current = value; }, [value]);
  const before = String(last.current).padStart(String(value).length, " ");
  return (
    <b className="t-subtle-number is-animating">
      {[...String(value)].map((digit, i) => digit === before[i] ? digit : (
        <span className="t-subtle-slot" key={`${value}-${i}`}>
          <span className="t-subtle-old" aria-hidden="true">{before[i]}</span>
          <span className="t-subtle-new">{digit}</span>
        </span>
      ))}
    </b>
  );
}

function AudioButtons({ entry, voices, example, onPlay }: {
  entry: Entry; voices: Voices; example?: string; onPlay?: (ok: boolean) => void;
}) {
  const normal = useRef<HTMLButtonElement>(null);
  async function play(button: HTMLButtonElement) {
    const ok = await voices.play(button, entry.word);
    if (button.isConnected) onPlay?.(ok);
  }
  useEffect(() => {
    if (onPlay && normal.current) void play(normal.current);
  }, [entry]);
  const label = example ? "Play example sentence" : "Play pronunciation";
  return (
    <span className="says" data-reibun={example}>
      <button className="ico say" ref={normal} aria-label={label} onClick={(e) => play(e.currentTarget)}>
        <Icon path={speaker} />
      </button>
      <button className="ico say" data-slow="1" aria-label={`${label} slowly`} onClick={(e) => play(e.currentTarget)}>
        <Turtle />
      </button>
    </span>
  );
}

function Explanation({ entry, voices }: { entry: Entry; voices: Voices }) {
  const [kana, kanji, romaji, meaning] = entry.word;
  const [text, reading, translation, recording] = voices.example(entry.word);
  return (
    <div className="quick-explanation">
      <div>
        <div>
          <strong lang="ja">{kanji ? `${kanji}・${kana}` : kana}</strong>
          <p lang="id">{meaning}</p>
          <small>{romaji}</small>
        </div>
        <AudioButtons entry={entry} voices={voices} />
      </div>
      <div>
        <div>
          <p lang="ja"><Ruby text={text} kana={reading} known={masteredKanji()} example /></p>
          <p lang="id">{translation}</p>
        </div>
        <AudioButtons entry={entry} voices={voices} example={recording} />
      </div>
    </div>
  );
}

type Attempt = (prompt: Prompt, correct: boolean) => void;
type QuestionProps = Pick<Props, "pool" | "all" | "voices"> & {
  prompt: Prompt; blitz: boolean; last: boolean; answer: Attempt; advance: () => void;
};
function Question({ prompt, pool, all, voices, blitz, last, answer, advance }: QuestionProps) {
  const { entry, direction } = prompt;
  const audio = listening(direction);
  const [question, correct] = sides(prompt);
  const [choices] = useState(() => options(prompt, pool, all));
  const [played, setPlayed] = useState<boolean | null>(audio ? null : true);
  const [pick, setPick] = useState("");
  const promptRef = useRef<HTMLHeadingElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const [kana, kanji, , meaning] = entry.word;
  const right = pick === correct;
  const long = choices.some((c) => c.length > 18);
  const size = !meaning ? "letter" : question.length > 10 ? "phrase" : question.length > 5 ? "word" : "short";

  function choose(value: string) {
    if (pick || !played) return;
    setPick(value);
    answer(prompt, value === correct);
  }
  useLayoutEffect(() => {
    document.getElementById("exercises")!.scrollTop = 0;
    promptRef.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    if (!pick || !next.current) return;
    next.current.focus({ preventScroll: true });
    next.current.scrollIntoView({
      block: "nearest",
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }, [pick]);
  useEffect(() => {
    if (!blitz || !pick) return;
    const timeout = setTimeout(advance, right ? 370 : 740);
    return () => clearTimeout(timeout);
  }, [pick, blitz, right, advance]);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.ctrlKey || e.altKey || e.metaKey || e.repeat || document.querySelector("dialog[open]")) return;
      if (/^[1-4]$/.test(e.key) && document.getElementById("exercises")?.contains(document.activeElement))
        choose(choices[Number(e.key) - 1]);
    }
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  });
  return (
    <div className="quick-question">
      <div className="quick-paper">
        <h2 ref={promptRef} tabIndex={-1}>{instructions[direction]}</h2>
        {audio ? (
          <>
            <AudioButtons entry={entry} voices={voices} onPlay={setPlayed} />
            {!played && <small role="status">{played === null ? "Loading audio…" : "Tap play to retry the audio."}</small>}
          </>
        ) : (
          <div className={`quick-prompt ${size}`} lang={lang(question)}>
            {question}
            {direction === "translate" && kanji && <small lang="ja">{kana}</small>}
          </div>
        )}
        {direction === "translate" && <AudioButtons entry={entry} voices={voices} />}
      </div>
      <div className={`quick-answers${long ? " long" : ""}`} role="group" aria-label="Answers">
        {choices.map((choice, i) => {
          const state = !pick ? "" : correct === choice ? "correct" : pick === choice ? "wrong" : "other";
          return (
            <button key={choice} style={delay(i)} data-result={state} disabled={!!pick || !played}
              onClick={() => choose(choice)}>
              <b aria-hidden="true">{state === "correct" || state === "wrong" ?
                <Icon path={state === "correct" ? check : cross} /> : i + 1}</b>
              <span lang={lang(choice)}>{choice}</span>
            </button>
          );
        })}
      </div>
      <div role="status">
        {pick && <div className="quick-feedback">
          <strong data-correct={right}>
            <Icon path={right ? check : cross} />
            {right ? "Correct" : "Incorrect"}
            {!right && <span> · Answer: <span lang={lang(correct)}>{correct}</span></span>}
          </strong>
          {!blitz && <>
            {meaning ? <Explanation entry={entry} voices={voices} /> :
              <p><span lang="ja">{kana}</span> · {entry.word[2]}</p>}
            <button className="btn main" ref={next} onClick={advance}>
              {last ? "See results" : "Next"} <Icon path="M9 5l7 7-7 7" />
            </button>
          </>}
        </div>}
      </div>
    </div>
  );
}

function Board({ round, answer, finish }: { round: Prompt[]; answer: Attempt; finish: () => void }) {
  const [columns] = useState(() => [round, shuffled(round)]);
  const [first, setFirst] = useState<{ side: number; prompt: Prompt }>();
  const [wrong, setWrong] = useState<Prompt[]>([]);
  const [done, setDone] = useState<Prompt[]>([]);
  const complete = done.length === round.length;
  useEffect(() => {
    if (!wrong.length) return;
    const timeout = setTimeout(() => setWrong([]), 520);
    return () => clearTimeout(timeout);
  }, [wrong]);
  useEffect(() => {
    if (!complete) return;
    const timeout = setTimeout(finish, 650);
    return () => clearTimeout(timeout);
  }, [complete]);

  function select(side: number, prompt: Prompt) {
    if (wrong.length || done.includes(prompt)) return;
    if (!first || first.side === side) {
      setFirst(first?.prompt === prompt ? undefined : { side, prompt });
      return;
    }
    const right = first.prompt === prompt;
    const pair = side ? [first.prompt, prompt] : [prompt, first.prompt];
    answer(pair[0], right);
    if (right) setDone([...done, prompt]);
    else setWrong(pair);
    setFirst(undefined);
  }
  return (
    <>
      <h2 className="pair-hint" role="status">
        {wrong.length ? "Try a different pair" : complete ? "All six pairs matched" :
          first ? `Find the match for ${sides(first.prompt)[first.side]}` : "Choose one card from each side"}
      </h2>
      <div className="quick-board">
        {round.map((_, row) => columns.map((list, side) => {
          const prompt = list[row], label = sides(prompt)[side];
          const matched = done.includes(prompt);
          return (
            <button key={`${row}-${side}`} style={delay(row)}
              aria-pressed={first?.side === side && first.prompt === prompt}
              aria-disabled={matched || !!wrong.length}
              data-result={matched ? "correct" : wrong[side] === prompt ? "wrong" : ""}
              onClick={() => select(side, prompt)}>
              {matched && <Icon path={check} />}
              <span lang={lang(label)}>{label}</span>
            </button>
          );
        }))}
      </div>
    </>
  );
}

type Tally = { score: number; combo: number; longest: number; attempts: number; right: number };
function Results({ score, longest, attempts, right, best, missed, close, game }: Tally & {
  best: number; missed: Prompt[]; close: Props["close"]; game: Game;
}) {
  const accuracy = attempts ? Math.round(100 * right / attempts) : 0;
  return (
    <div className="quick-results">
      <h1 tabIndex={-1}>{game === "Blitz" ? "Time’s up" : game === "Match" ? "All pairs matched" : "Round complete"}</h1>
      <div className="quick-ring">
        <svg viewBox="0 0 112 112" aria-hidden="true">
          <circle cx="56" cy="56" r="50" pathLength={100} />
          <circle cx="56" cy="56" r="50" pathLength={100} strokeDasharray="100" strokeDashoffset={100 - accuracy} />
        </svg>
        <strong>{accuracy}%</strong>
        <span>{right}/{attempts} correct</span>
      </div>
      <dl>
        {[["Score", score], ["Best combo", `${longest}×`], ["Personal best", best]].map(([label, value], i) =>
          <div key={label} style={delay(i)}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
      <div className="result-controls">
        <button className={`btn${missed.length ? "" : " main"}`} onClick={() => close(false)}>Done</button>
        {!!missed.length && <button className="btn main" onClick={() => close(true)}>Review mistakes</button>}
      </div>
      {!!missed.length && <div className="quick-misses">
        <h2>Missed cards</h2>
        {missed.map((p) => <div key={p.entry.id}>
          {sides(p).map((text, i) => <span lang={lang(text)} key={i}>{text}</span>)}
        </div>)}
      </div>}
    </div>
  );
}

export function QuickRound({ subject, source, game, round, pool, all, voices, close }: Props) {
  const { confirmation, ask } = useConfirm();
  const [stats, setStats] = useState(() => quickStats(subject, source));
  const [saved, setSaved] = useState(true);
  const [tally, setTally] = useState<Tally>({ score: 0, combo: 0, longest: 0, attempts: 0, right: 0 });
  const [pos, setPos] = useState(0);
  const [finished, setFinished] = useState(false);
  const [seconds, setSeconds] = useState(60);
  const [deadline] = useState(() => Date.now() + 60000);
  const [missed, setMissed] = useState<Prompt[]>([]);
  const [queue, setQueue] = useState(round);
  const blitz = game === "Blitz", match = game === "Match";
  const index = pos % queue.length;
  const current = queue[index];
  const number = match ? tally.right : pos + 1;
  const last = index === queue.length - 1;
  const progress = blitz ? seconds / 60 : number / queue.length;
  const title = `${subjects[subject][0]} · ${game}`;

  useLayoutEffect(() => {
    const view = document.getElementById("exercises")!;
    view.scrollTop = 0;
    if (finished) view.querySelector<HTMLDialogElement>(".quick-round dialog[open]")?.close();
    if (match || finished) view.querySelector<HTMLElement>(".quick-round h1")?.focus({ preventScroll: true });
  }, [finished, match]);
  useEffect(() => {
    if (!blitz || finished) return;
    function tick() {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setSeconds(left);
      if (!left) setFinished(true);
    }
    const timer = setInterval(tick, 100);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [blitz, finished, deadline]);
  useEffect(() => {
    if (!finished && !match && !isKana(subject)) {
      let cancelled = false;
      prepareAudio(queue.slice(index + 1, index + 4).filter((p) => listening(p.direction))
        .map((p) => voices.path(p.entry.word)), () => cancelled);
      return () => { cancelled = true; };
    }
  }, [finished, queue, index, match, subject, voices]);
  useEffect(() => {
    if (finished) voices.stop();
    return voices.stop;
  }, [finished, voices]);

  function answer(prompt: Prompt, correct: boolean) {
    if (finished || (blitz && Date.now() >= deadline)) return;
    const combo = correct ? tally.combo + 1 : 0;
    const score = tally.score + (correct ? 100 + Math.min(10, combo - 1) * 10 : 0);
    setTally({
      combo, score, longest: Math.max(combo, tally.longest),
      attempts: tally.attempts + 1, right: tally.right + Number(correct),
    });
    const id = prompt.entry.id;
    const prior = saved ? quickStats(subject, source) : stats;
    const mistakes = { ...prior.missed };
    const alreadyMissed = missed.some((p) => p.entry.id === id);
    if (!correct) {
      mistakes[id] = prompt.direction;
      if (!alreadyMissed) setMissed([...missed, prompt]);
    } else if (mistakes[id] === prompt.direction && !(match && alreadyMissed)) {
      delete mistakes[id];
      if (alreadyMissed) setMissed(missed.filter((p) => p.entry.id !== id));
    }
    const updated = {
      answered: prior.answered + 1, correct: prior.correct + Number(correct),
      combo: Math.max(prior.combo, combo), best: Math.max(prior.best, score), missed: mistakes,
    };
    setStats(updated);
    setSaved(store(quickKey(subject, source), updated));
  }
  const advance = useCallback(() => {
    voices.stop();
    if (last && !blitz) return setFinished(true);
    if (last) {
      const next = shuffled(round);
      if (next[0] === current && next.length > 1) next.push(next.shift()!);
      setQueue(next);
    }
    setPos(pos + 1);
  }, [voices, last, blitz, round, current, pos]);
  async function exit() {
    if (finished || await ask("Leave this round?", saved ? "Your answers are saved. The round will end." :
      "Your browser couldn’t save these answers.", "Leave")) close(false);
  }
  return (
    <div className="round quick-round" onKeyDown={(e) => {
      if (e.key === "Escape" && !confirmation && !e.repeat) {
        e.preventDefault();
        void exit();
      }
    }}>
      <div className="quick-title">
        <button className="ico" aria-label="Close round" onClick={exit}><Icon path={cross} /></button>
        <div>
          {finished ? <strong>{title}</strong> : <h1 tabIndex={-1}>{title}</h1>}
          {!isKana(subject) && <small>{sourceLabel(source)}</small>}
        </div>
      </div>
      {!saved && <p role="alert">Couldn’t save your answers. Check browser storage.</p>}
      {finished ? <Results {...tally} best={stats.best} missed={missed} close={close} game={game} /> : (
        <>
          <div className="quick-status">
            {blitz ? <b role="timer" data-low={seconds <= 10}>{seconds}s</b> : <b>{number} / {queue.length}</b>}
            {tally.combo >= 2 && <strong key={tally.combo}>{tally.combo}× combo</strong>}
            <span>Score <Score value={tally.score} /></span>
          </div>
          <div className="quick-track"><i style={{ transform: `scaleX(${progress})` }} /></div>
          {match ? <Board round={round} answer={answer} finish={() => setFinished(true)} /> :
            <Question key={pos}
              {...{ pool, all, voices, blitz, last, answer, advance }} prompt={current} />}
        </>
      )}
      {confirmation}
    </div>
  );
}
