import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import "./style.css";
import { Preferences, ReviewLink } from "./Preferences";
import { Choice, DialogClose } from "./Controls";
import { families, sources, type Family, type Source } from "./collections";
import paths from "../data/routes.json";

type Mode = "study" | "practice";
type Progress = Record<number, number>;
export type Word = [kana: string, kanji: string, romaji: string, meaning: string];
export type LibraryState = {
  source: Source;
  chapters: number[];
  deck: Record<number, { words: Word[] }>;
  seen: Progress;
  perfect: Progress;
  picked: Set<number>;
  last: { ch: number; i: number } | null;
  compact: boolean;
  custom: boolean;
  reverse: boolean;
  setReverse: (reverse: boolean) => void;
  setSize: number;
  maxSize: number;
  resizeSets: (size: number) => void;
};

export function Icon({ path }: { path: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={path} />
    </svg>
  );
}

export function Brand({ compact = false }) {
  return (
    <div className={`wordmark${compact ? " compact-brand" : ""}`}>
      <img src="ravenkana.svg" width="38" height="38" alt="" />
      Ravenkana
    </div>
  );
}

export function CollectionIcon({ id }: { id: Source }) {
  if (id === "mnn1" || id === "mnn2")
    return (
      <Icon
        path={
          "M6 3h13v18H6a2 2 0 0 1 0-4h13M4 19V5a2 2 0 0 1 2-2M7 3v14" +
          (id === "mnn1" ? "M13 7v6" : "M11.3 7v6M14.7 7v6")
        }
      />
    );
  return (
    <svg viewBox="0 0 26 26" aria-hidden="true">
      <text
        x="13"
        y="20"
        textAnchor="middle"
        stroke="none"
        fill="currentColor"
        fontSize="19"
        fontWeight="700"
        lang="ja"
      >
        {id === "kanji" ? "漢" : "あ"}
      </text>
    </svg>
  );
}

function HomeLink() {
  return (
    <a className="tab home-link" aria-label="Home" href="./">
      <Icon path="M3 10 12 3l9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z" />
      <span>Home</span>
    </a>
  );
}

function CollectionLink({ id, mobile = false }: { id: Source; mobile?: boolean }) {
  const s = sources[id];
  const mode = mobile && location.pathname.endsWith("/practice/") ? "practice" : "study";
  const href = `${paths[id]}/${mode}/`;
  return (
    <a
      className={mobile ? "collection-link" : "tab"}
      data-source={id}
      href={href}
      aria-current={mobile && location.href === new URL(href, document.baseURI).href ? "page" : undefined}
      aria-label={`${s.kind}: ${s.title}`}
    >
      <CollectionIcon id={id} />
      <span>{s.unit === "Set" ? s.short : s.title}</span>
    </a>
  );
}

function FamilyTab({ family }: { family: Family }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = `nav-${family}`;
  const current = families[family].find((source) => location.pathname.includes(`/${paths[source]}/`));
  useEffect(() => {
    if (!open) return;
    const dismiss = () => setOpen(false);
    function outside(event: Event) {
      if (event.target instanceof Node && !trigger.current?.parentElement?.contains(event.target))
        dismiss();
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        dismiss();
        trigger.current?.focus();
      }
    }
    document.addEventListener("keydown", escape);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    window.addEventListener("popstate", dismiss);
    window.addEventListener("resize", dismiss);
    return () => {
      document.removeEventListener("keydown", escape);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      window.removeEventListener("popstate", dismiss);
      window.removeEventListener("resize", dismiss);
    };
  }, [open]);
  return (
    <div className="nav-family">
      <button
        ref={trigger}
        className="tab"
        data-family={family}
        aria-expanded={open}
        aria-controls={id}
        aria-label={family}
        onClick={() => setOpen(!open)}
      >
        {family === "MNN" ? (
          <Icon path="M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14" />
        ) : (
          <CollectionIcon id="jft" />
        )}
        <span>{family}</span>
      </button>
      <div
        className="nav-options"
        id={id}
        hidden={!open}
        onClick={(e) => {
          if (e.target instanceof Element && e.target.closest("a")) setOpen(false);
        }}
      >
        {open && (
          <>
            <strong>{family === "MNN" ? "MNN" : "JFT-Basic A2"}</strong>
            {families[family].map((source) => (
              <CollectionLink key={source} id={source} mobile />
            ))}
            <ReviewLink source={current ?? families[family][0]} variant="menu" />
          </>
        )}
      </div>
    </div>
  );
}

function ExercisesLink() {
  return (
    <a className="tab exercises-link" aria-label="Renshuu" href="?renshuu=menu">
      <Icon path="M4 5h8M4 10h5M4 15h3M10 20l1-5L20 6l3 3-9 9zM18 8l3 3" />
      <span>Renshuu</span>
    </a>
  );
}
function Sidebar() {
  return (
    <>
      <aside className="side" id="sidebar" aria-label="Menu">
        <div className="side-in">
          <div className="brand">
            <Brand />
            <button
              className="ico"
              id="hide"
              aria-label="Hide sidebar"
              aria-controls="sidebar"
              aria-expanded="true"
            >
              <Icon path="M15 6l-6 6 6 6" />
            </button>
          </div>
          <nav className="tabs" aria-label="Main">
            <HomeLink />
            <div className="category">Minna no Nihongo</div>
            {families.MNN.map((id) => <CollectionLink key={id} id={id} />)}
            <div className="category">JFT</div>
            {families.JFT.map((id) => <CollectionLink key={id} id={id} />)}
            <ExercisesLink />
          </nav>
          <Preferences />
          <footer>Voice: VOICEVOX:冥鳴ひまり</footer>
        </div>
      </aside>
      <button
        className="ico open"
        id="show"
        aria-label="Show sidebar"
        aria-controls="sidebar"
        aria-expanded="false"
      >
        <Icon path="M4 7h16M4 12h11M4 17h16" />
      </button>
    </>
  );
}

export const color = (c: number) =>
  ({ "--c": `var(--g${Math.floor((c - 1) / 5) % 5})` }) as CSSProperties;
const check = <Icon path="M5 12.5l4.5 4.5L19 7.5" />;

function SetSize({ state }: { state: LibraryState }) {
  return (
    <Choice
      label="Cards per set"
      value={String(state.setSize)}
      onChange={(value) => state.resizeSets(Number(value))}
      items={Array.from({ length: state.maxSize }, (_, i) => [
        String(i + 1),
        `${i + 1} ${i === 0 ? "card" : "cards"} per set`,
      ])}
    />
  );
}

export function Grid({
  state,
  mode,
  onChoose,
}: {
  state: LibraryState;
  mode: Mode;
  onChoose?: (ch: number) => void;
}) {
  const { chapters, deck, source, seen, picked, perfect, compact } = state;
  const { unit } = sources[source],
    size = compact ? 10 : 5,
    practice = mode === "practice";
  let offset = 0;
  return Array.from({ length: Math.ceil(chapters.length / size) }, (_, g) => {
    const group = chapters.slice(g * size, (g + 1) * size);
    const first = group[0],
      last = group.at(-1);
    const title = first === last ? `${unit} ${first}` : `${unit}s ${first}–${last}`;
    const action = group.every((c) => picked.has(c)) ? "Clear" : "Select";
    return (
      <div className="group" key={first} style={color(first)}>
        <div className="group-h">
          <h2>{title}</h2>
          {!practice && !onChoose && !g && unit === "Set" && <SetSize state={state} />}
          {practice && (
            <button className="mini" data-group={g} aria-label={`${action} ${title}`}>
              {action} group
            </button>
          )}
        </div>
        <div className="grid">
          {group.map((c) => {
            const count = deck[c].words.length,
              passed = perfect[c] === count;
            const details =
              unit === "Set"
                ? count === 1
                  ? `Card ${offset + 1}`
                  : `Cards ${offset + 1}–${offset + count}`
                : `${count} words`;
            offset += count;
            return (
              <button
                className="tile"
                key={c}
                style={color(c)}
                data-ch={c}
                onClick={onChoose ? () => onChoose(c) : undefined}
                data-triple={c >= 100 || undefined}
                data-mode={mode}
                aria-pressed={practice ? picked.has(c) : undefined}
                aria-label={`${unit} ${c}, ${details}${practice && passed ? ", 100% on the first try" : ""}`}
              >
                {practice && <b>{check}</b>}
                <strong>{c}</strong>
                <span className="details">
                  {details}
                  {practice && (
                    <span className="perfect" hidden={!passed} title="100% on the first try">
                      {check}100%
                    </span>
                  )}
                </span>
                {!practice && !onChoose && (
                  <span className="meter">
                    <i style={{ transform: `scaleX(${(seen[c] || 0) / count})` }} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  });
}

function Toolbar({ state }: { state?: LibraryState }) {
  const kanji = state?.source === "kanji";
  return (
    <div className="tools">
      <div hidden={!kanji} className="range-label">
        <label htmlFor="numbers">Custom card range</label>
      </div>
      <div className="selection">
        <p hidden={kanji}>
          {state && `Choose ${sources[state.source].unit.toLowerCase()}s to shuffle.`}
        </p>
        <input
          hidden={!kanji}
          id="numbers"
          placeholder="e.g. 12, 30-45"
          autoComplete="off"
          spellCheck={false}
          aria-describedby="rangeHint"
        />
        {state && (
          <>
            <button
              className="ico"
              aria-label="Practice settings"
              title="Practice settings"
              aria-haspopup="dialog"
              onClick={() => document.querySelector<HTMLDialogElement>("#practiceSettings")!.showModal()}
            >
              <Icon path="M3 7h3m6 0h9M3 17h9m6 0h3M12 7a3 3 0 1 1-6 0 3 3 0 1 1 6 0M18 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0" />
            </button>
            <dialog id="practiceSettings" aria-labelledby="settingsTitle">
              <form method="dialog">
                <h2 id="settingsTitle">Practice settings</h2>
                <DialogClose />
                {state.source !== "kanji" && (
                  <fieldset>
                    <legend>Card direction</legend>
                    {["Japanese → Indonesian", "Indonesian → Japanese"].map((text, i) => (
                      <label key={text}>
                        <input
                          type="radio"
                          name="direction"
                          checked={state.reverse === !!i}
                          onChange={() => state.setReverse(!!i)}
                        />
                        {text}
                      </label>
                    ))}
                  </fieldset>
                )}
                {state.maxSize > 0 && (
                  <label>
                    Set size <SetSize state={state} />
                  </label>
                )}
                <button className="btn main">Done</button>
              </form>
            </dialog>
          </>
        )}
        <button
          className="ico"
          id="all"
          title="Select all"
          aria-label="Select all"
          disabled={state?.picked.size === state?.chapters.length}
        >
          <Icon path="M5 17H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v1M9 7h11a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Zm2 7 2.5 2.5 5-5" />
        </button>
        <button
          className="ico"
          id="none"
          title="Clear selection"
          aria-label="Clear selection"
          disabled={!state?.picked.size && !state?.custom}
        >
          <Icon path="M6 3h12a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3Zm3 6 6 6m0-6-6 6" />
        </button>
      </div>
      <div hidden={!kanji} id="rangeHint" role="status" />
    </div>
  );
}

function Library({ state, home }: { state?: LibraryState; home?: ReactNode }) {
  const info = state && sources[state.source],
    last = state?.last;
  const count = state?.chapters.reduce((n, c) => n + state.deck[c].words.length, 0);
  return (
    <>
      <section className="view" id="library" aria-busy={!state && !home}>
        <div className="wrap">
          <div id="loadError" hidden role="alert">
            Couldn't load the cards.{" "}
            <button className="btn" id="retry">
              Try again
            </button>
          </div>
          {home}
          <header className="head" hidden={!!home}>
            <Brand compact />
            <Preferences />
            <div className="collection">
              <h1 id="heading" tabIndex={-1}>{info?.title ?? "Loading cards…"}</h1>
              <p id="summary">
                {info && (
                  <>
                    <b>{info.kind}</b>
                    <span>
                      {state.chapters.length} {info.unit.toLowerCase()}s
                    </span>
                    <span>{count?.toLocaleString("en")} cards</span>
                  </>
                )}
              </p>
            </div>
            {state && <ReviewLink source={state.source} />}
            <div className="mode" role="group" aria-label="Learning mode">
              <button data-go="study">
                <Icon path="M12 6c-2-1.6-5-2-9-1.5v14c4-.5 7 0 9 1.5 2-1.5 5-2 9-1.5v-14c-4-.5-7 0-9 1.5zM12 6v14" />
                Study
              </button>
              <button data-go="practice">
                <Icon path="M16 3l5 5-5 5M3 8h18M8 21l-5-5 5-5M21 16H3" />
                Practice
              </button>
            </div>
            <button className="btn" id="resume" hidden={!last}>
              {last && state && (
                <>
                  <Icon path="M7 5a1 1 0 0 1 1.5-.86l11 7a1 1 0 0 1 0 1.72l-11 7A1 1 0 0 1 7 19Z" />
                  Continue{" "}
                  <span>
                    {info?.unit} {last.ch} · {last.i + 1}/{state.deck[last.ch].words.length}
                  </span>
                </>
              )}
            </button>
          </header>
          <div className="panels" hidden={!!home}>
            <div id="studyPanel">
              <div id="studyGrid">{state && <Grid state={state} mode="study" />}</div>
            </div>
            <div id="practicePanel" hidden>
              <Toolbar state={state} />
              <div id="practiceGrid">{state && <Grid state={state} mode="practice" />}</div>
            </div>
          </div>
          <footer className="credit">Voice: VOICEVOX:冥鳴ひまり</footer>
        </div>
      </section>
      <div className="go off" id="go" inert>
        <div aria-live="polite">
          <b id="goTitle" />
          <small id="goSub" />
        </div>
        <button className="btn main" id="start">
          Start practice
        </button>
      </div>
    </>
  );
}

function Session() {
  return (
    <section className="view session" id="session" hidden>
      <div className="bar">
        <button className="ico" id="close" aria-label="Close and go back">
          <Icon path="M6 6l12 12M18 6L6 18" />
        </button>
        <div className="mid">
          <div className="row">
            <span id="title" />
            <span id="count" />
          </div>
          <span className="meter">
            <i id="prog" />
          </span>
        </div>
        <div className="volume">
          <button
            className="ico"
            id="volumeToggle"
            aria-label="Audio volume"
            title="Audio volume"
            aria-controls="volumeBox"
            aria-expanded="false"
          />
          <div className="volume-box" id="volumeBox" hidden>
            <label htmlFor="volume">
              Volume <output id="level" htmlFor="volume" />
            </label>
            <input id="volume" type="range" min="0" max="100" step="1" aria-label="Audio volume" />
          </div>
        </div>
      </div>
      <div className="stage" id="stage">
        <svg className="ring rear" viewBox="-24 -40 48 80" aria-hidden="true" />
        <div className="ghost b" />
        <div className="ghost a" />
        <div className="card" id="card" role="group" aria-label="Flashcard" />
        <svg className="ring front" viewBox="-24 -40 48 80" aria-hidden="true" />
        <svg className="ring thread" viewBox="-24 -40 48 80" aria-hidden="true" {...{ hidden: true }} />
      </div>
      <div className="acts" id="acts" />
      <p className="hint" id="hint" />
    </section>
  );
}

const root = createRoot(document.getElementById("app")!);
const session = <Session />;
const sidebar = <Sidebar />;
const bottom = (
  <nav className="bot" aria-label="Main">
    <div className="tabs">
      <HomeLink />
      <FamilyTab family="MNN" />
      <FamilyTab family="JFT" />
      <ExercisesLink />
    </div>
  </nav>
);

export function renderLibrary(state?: LibraryState, exercises?: ReactNode, home?: ReactNode) {
  flushSync(() =>
    root.render(
      <>
        {sidebar}
        <main>
          <Library state={state} home={home} />
          <div id="pullRefresh" role="status">
            <Icon path="M20 10a8 8 0 1 0-.8 6M20 4v6h-6" />
          </div>
          {session}
          {exercises}
        </main>
        {bottom}
      </>,
    ),
  );
}
