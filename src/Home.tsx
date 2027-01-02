import { useEffect, useState } from "react";
import { Brand, CollectionIcon, Icon, type Word } from "./App";
import { Preferences, ReviewLink } from "./Preferences";
import { exerciseIcons, modes } from "./Exercises";
import { readLocal, type History } from "./bank";
import { isKana, quickSource, quickStats, sourceLabel, subjectKeys, subjects } from "./quick";
import { families, familyOf, sources, type Family, type Source } from "./collections";
import type { collectionProgress } from "./progress";
import paths from "../data/routes.json";
import "./home.css";

type Progress = ReturnType<typeof collectionProgress>;
type Props = {
  progress: Progress[];
  recent: Source | null;
  temporary: boolean;
  preview: (id: Source, number: number) => Promise<Word>;
  start: (id: Source, next: Progress["next"]) => void;
};
const count = (n: number) => n.toLocaleString("en");
const title = (id: Source) =>
  sources[id].unit === "Set" ? `JFT · ${sources[id].kind}` : sources[id].title;

function Continue({ item, start, preview }: Pick<Props, "start" | "preview"> & { item: Progress }) {
  const { source, next, resume, studied, total } = item;
  const [word, setWord] = useState<Word>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    preview(source, next.number).then(
      (w) => {
        if (active) setWord(w);
      },
      () => {
        if (active) setFailed(true);
      },
    );
    return () => {
      active = false;
    };
  }, [source, next.number, preview]);
  const [kana, kanji] = word ?? ["", ""];
  const length = Math.max((kanji || kana).length, kana.length * 0.58);
  return (
    <section className="home-continue" aria-labelledby="next-title">
      <div>
        <h2 id="next-title">{title(source)}</h2>
        <p>{sources[source].unit} {next.ch} · <span>Card {next.i + 1} of {next.count}</span></p>
        <button className="btn" id="homeStart" onClick={() => start(source, next)}>
          <Icon path="M7 5a1 1 0 0 1 1.5-.86l11 7a1 1 0 0 1 0 1.72l-11 7A1 1 0 0 1 7 19Z" />
          {resume ? "Continue" : studied === total ? "Study again" : studied ? "Next card" : "Start studying"}
        </button>
        {!word && !failed && <small className="home-loading" role="status">Loading card preview…</small>}
        {failed && <small role="status">Preview unavailable. Reconnect to load cards.</small>}
      </div>
      <div className="home-stack" aria-hidden="true">
        <div className="home-paper" lang="ja">
          {word && (
            <div style={{ fontSize: `${Math.min(30, 84 / Math.min(length, 6))}cqi` }}>
              {kanji || kana}
              {kanji && source !== "kanji" && <small>{kana}</small>}
            </div>
          )}
          {!word && <CollectionIcon id={source} />}
        </div>
      </div>
    </section>
  );
}

function DeckRow({ item, practice }: { item: Progress; practice: boolean }) {
  const { source, total, studied, units, perfect } = item;
  const value = practice ? perfect : studied;
  const max = practice ? units : total;
  const unit = practice ? `${sources[source].unit.toLowerCase()}s` : "cards";
  return (
    <a
      className="home-row"
      href={`${paths[source]}/${practice ? "practice" : "study"}/`}
      aria-label={`${title(source)}, ${value} of ${max} ${unit} ${practice ? "perfect" : "studied"}`}
    >
      <CollectionIcon id={source} />
      <div className="deck-summary">
        <strong>{title(source)}</strong>
        <span key={String(practice)}>{count(value)} / {count(max)}</span>
        <div className="home-track" aria-hidden="true">
          <i style={{ transform: `scaleX(${value / max})` }} />
        </div>
      </div>
      <Icon path="M9 6l6 6-6 6" />
    </a>
  );
}

function Collections({ progress }: Pick<Props, "progress">) {
  const [practice, setPractice] = useState(false);
  return (
    <section className="home-decks" aria-labelledby="decks-title">
      <div className="home-section-head">
        <div>
          <h2 id="decks-title">Flashcards</h2>
          <p aria-live="polite">{practice ? "Perfect chapters & sets" : "Cards studied"}</p>
        </div>
        <div className="mode" role="group" aria-label="Flashcard progress">
          {["Study", "Practice"].map((name, i) => (
            <button key={name} aria-pressed={practice === !!i} onClick={() => setPractice(!!i)}>
              {name}
            </button>
          ))}
        </div>
      </div>
      {Object.keys(families).map((family) => (
        <div className="home-list" key={family} role="group" aria-label={family}>
          {progress.filter((p) => familyOf(p.source) === family).map((item) => (
            <DeckRow key={item.source} item={item} practice={practice} />
          ))}
        </div>
      ))}
    </section>
  );
}

function Exercises() {
  const [quick, setQuick] = useState(false);
  const rows = (Object.keys(exerciseIcons) as (keyof typeof exerciseIcons)[]).map((key) => {
    const seen = Object.keys(readLocal<History>(`${key}.seen`, {})).length;
    const answers = Object.values(readLocal<Record<string, boolean>>(`${key}.results`, {}));
    const opened = key === "dokkai" ? readLocal<string[]>("readingHistory", []).length : 0;
    const detail = [
      answers.length && `${answers.filter(Boolean).length} of ${answers.length} correct`,
      opened && `${opened} ${opened === 1 ? "reading" : "readings"} opened`,
    ].filter(Boolean).join(" · ") || modes[key][2];
    return { key, seen, detail };
  });
  const total = rows.reduce((sum, row) => sum + row.seen, 0);
  const practice = subjectKeys.flatMap((subject) => {
    const groups: Source[] = isKana(subject) ? ["jft"] : ["mnn1", "mnn2", quickSource(subject, "jft")];
    return groups.map((id) => ({ subject, id, ...quickStats(subject, id) }));
  });
  const played = practice.filter((item) => item.answered);
  const answered = played.reduce((sum, item) => sum + item.answered, 0);
  return (
    <section aria-labelledby="activity-title">
      <div className="home-section-head">
        <div>
          <h2 id="activity-title">Renshuu</h2>
          <p aria-live="polite">{quick ? `${count(answered)} answered` :
            `${count(total)} ${total === 1 ? "question" : "questions"} seen`}</p>
        </div>
        <div className="mode" role="group" aria-label="Renshuu progress">
          <button aria-pressed={!quick} onClick={() => setQuick(false)}>Skill</button>
          <button aria-pressed={quick} onClick={() => setQuick(true)}>Quick</button>
        </div>
      </div>
      {quick ? <div className="home-list quick-summary">
        {played.map(({ subject, id, answered, correct, best, combo, missed }) => (
          <a className="home-row" key={`${subject}-${id}`} href={`${paths[id]}/study/?renshuu=${subject}`}>
            <div>
              <strong>{subjects[subject][0]}{!isKana(subject) && ` · ${sourceLabel(id)}`}</strong>
              <small>{count(answered)} answered · {Math.round(100 * correct / answered)}% accuracy</small>
              <small>Best score {count(best)} · Best combo {combo}× · {Object.keys(missed).length} to retry</small>
            </div>
            <Icon path="M9 6l6 6-6 6" />
          </a>
        ))}
        <a className="home-row" href={`${paths.jft}/study/?renshuu=menu`}>
          <div>
            <strong>Quick Practice</strong>
            {!played.length && <small>Play a round to see your accuracy and best score.</small>}
          </div>
          <Icon path="M9 6l6 6-6 6" />
        </a>
      </div> : <div className="home-list">
        {rows.map(({ key, seen, detail }) => (
          <a key={key} className="home-row" href={`${paths.jft}/study/?renshuu=${key}`}>
            <svg viewBox="0 0 32 32" aria-hidden="true"><path d={exerciseIcons[key]} /></svg>
            <div>
              <strong>{modes[key][0]}</strong>
              <small>{detail}</small>
            </div>
            {seen ? <span>{count(seen)} seen</span> : <span lang="ja">{modes[key][1]}</span>}
            <Icon path="M9 6l6 6-6 6" />
          </a>
        ))}
      </div>}
    </section>
  );
}

function Home({ progress, recent, start, preview, temporary }: Props) {
  function studied(family: Family) {
    return count(progress.filter((p) => familyOf(p.source) === family).reduce((sum, p) => sum + p.studied, 0));
  }
  const next = progress.find((p) => p.source === recent && p.resume)
    ?? progress.find((p) => p.resume)
    ?? progress.find((p) => p.studied && p.studied < p.total)
    ?? progress.find((p) => !p.studied)
    ?? progress[0];
  return (
    <div id="home">
      <header className="head">
        <Brand compact />
        <Preferences />
        <div>
          <h1 tabIndex={-1}>Your progress</h1>
          <p>Cards studied: MNN {studied("MNN")} · JFT {studied("JFT")}</p>
        </div>
        <div className="home-reviews" role="group" aria-label="Fukushuu due today">
          <ReviewLink source="mnn1" variant="home" />
          <ReviewLink source="jft" variant="home" />
        </div>
      </header>
      {temporary && <p role="alert">Couldn’t load progress. Check browser storage and reload.</p>}
      <Continue key={`${next.source}:${next.next.number}`} item={next} start={start} preview={preview} />
      <div className="home-columns">
        <Collections progress={progress} />
        <Exercises />
      </div>
    </div>
  );
}

export const homePage = (props: Props) => <Home {...props} />;
