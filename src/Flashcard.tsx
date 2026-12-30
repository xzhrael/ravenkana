import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { Icon, type Word } from "./App";

type Props = { word: Word; study: boolean; kanjiOnly: boolean; label: string };

function Footer({ tag }: { tag: string }) {
  return (
    <div className="foot">
      <span>{tag}</span>
      <span className="says">
        <button className="ico say" aria-label="Play pronunciation">
          <Icon path="M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 010 7M19 6a9 9 0 010 12" />
        </button>
        <button className="ico say" data-slow="1" aria-label="Play slowly">
          <svg className="turtle" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M2.5 15.5C2.5 9.7 6 6 10 6s7.5 3.7 7.5 9.5z" />
            <circle cx="20.3" cy="11.8" r="2.5" />
            <path d="M17 14.5l2-1.5M5.5 16v3M14.5 16v3M2.5 15.5L1 16.5" />
            <path className="seam" d="M7.5 7l1 4-2.5 4M12.5 7l-1 4 2.5 4M8.5 11h3" />
          </svg>
        </button>
      </span>
    </div>
  );
}

function Flashcard({ word: [kana, kanji, romaji, meaning], study, kanjiOnly, label }: Props) {
  const main = kanji || kana;
  const size = main.length > 10 ? "s" : main.length > 5 ? "m" : "";
  const footer = <Footer tag={study ? "" : label} />;
  return (
    <>
      <div className="flip">
        <div className="face front">
          <button className="body" aria-describedby="hint">
            <span className={`word ${size}`} lang="ja">
              {main}
            </span>
            {kanji && (study || !kanjiOnly) && (
              <span className="kana" lang="ja">
                {kana}
              </span>
            )}
          </button>
          {footer}
        </div>
        <div className="face back" aria-hidden="true" inert>
          <button className="body" aria-describedby="hint">
            <span className={`arti ${meaning.length > 38 ? "s" : ""}`} lang="id">
              {meaning}
            </span>
            {study && (
              <span className="romaji" lang="ja-Latn">
                {romaji}
              </span>
            )}
          </button>
          {footer}
        </div>
      </div>
      <span className="stamp r">{study ? "Back" : "Got it"}</span>
      <span className="stamp l">{study ? "Next" : "Again"}</span>
    </>
  );
}

export function createCard(container: HTMLElement) {
  const root = createRoot(container);
  let turn = 0;
  // The ring animation measures the new face in the same frame as the outgoing clone.
  return (props: Props) => flushSync(() => root.render(<Flashcard key={++turn} {...props} />));
}
