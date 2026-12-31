import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { Icon, type Word } from "./App";
import { useEffect, useState } from "react";
import { prepareAudio } from "./bank";

import { Ruby, studiedKanji } from "./Furigana";
type Props = {
  word: Word;
  example?: [string, string, string, string];
  study: boolean;
  kanjiOnly: boolean;
  label: string;
  prompt?: string;
  review?: boolean;
};

export function Turtle() {
  return (
    <svg className="turtle" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M2.5 15.5C2.5 9.7 6 6 10 6s7.5 3.7 7.5 9.5z" />
      <circle cx="20.3" cy="11.8" r="2.5" />
      <path d="M17 14.5l2-1.5M5.5 16v3M14.5 16v3M2.5 15.5L1 16.5" />
      <path className="seam" d="M7.5 7l1 4-2.5 4M12.5 7l-1 4 2.5 4M8.5 11h3" />
    </svg>
  );
}

function Footer({
  tag,
  toggle,
  opened,
  recording,
}: {
  tag: string;
  toggle?: () => void;
  opened?: boolean;
  recording?: string;
}) {
  return (
    <div className="foot">
      {toggle ? (
        <button className="reibun" aria-pressed={opened} onClick={toggle}>
          {opened ? "Meaning" : "Reibun"}
        </button>
      ) : (
        <span>{tag}</span>
      )}
      <span className="says" data-reibun={opened ? recording : undefined}>
        <button className="ico say" aria-label={opened ? "Play example sentence" : "Play pronunciation"}>
          <Icon path="M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 010 7M19 6a9 9 0 010 12" />
        </button>
        <button
          className="ico say"
          data-slow="1"
          aria-label={opened ? "Play example sentence slowly" : "Play slowly"}
        >
          <Turtle />
        </button>
      </span>
    </div>
  );
}

function Flashcard({
  word: [kana, kanji, romaji, meaning],
  example,
  study,
  kanjiOnly,
  label,
  prompt,
  review,
}: Props) {
  const main = kanji || kana;
  const [opened, setOpened] = useState(false);
  const recording = example?.[3];
  useEffect(() => {
    if (opened && recording)
      prepareAudio(["", "-slow"].map((suffix) => `audio/reibun/${recording}${suffix}.mp3?v=himari`));
  }, [opened, recording]);
  const size = main.length > 10 ? "s" : main.length > 5 ? "m" : "";
  const footer = <Footer tag={study ? "" : label} />;
  const japanese = (
    <>
      <span className={`word ${size}`} lang="ja">
        {review && kanji ? <Ruby text={main} kana={kana} known={studiedKanji()} /> : main}
      </span>
      {!review && kanji && (prompt || !kanjiOnly) && (
        <span className="kana" lang="ja">
          {kana}
        </span>
      )}
      {prompt && (
        <span className="romaji" lang="ja-Latn">
          {romaji}
        </span>
      )}
    </>
  );
  return (
    <>
      <div className="flip">
        <div className="face front">
          <button className="body" aria-describedby="hint">
            {prompt ? (
              <span className={`arti ${prompt.length > 38 ? "s" : ""}`} lang="id">
                {prompt}
              </span>
            ) : (
              japanese
            )}
          </button>
          {prompt ? <div className="foot">{label}</div> : footer}
        </div>
        <div className="face back" aria-hidden="true" inert>
          <button className="body" aria-describedby="hint">
            {prompt ? (
              japanese
            ) : opened && example ? (
              <>
                <span className="sentence" lang="ja">
                  {example[0]}
                </span>
                {example[0] !== example[1] && <span lang="ja">{example[1]}</span>}
                <span lang="id">{example[2]}</span>
              </>
            ) : (
              <>
                <span className={`arti ${meaning.length > 38 ? "s" : ""}`} lang="id">
                  {meaning}
                </span>
                {study && kanjiOnly && kanji && (
                  <span className="kana" lang="ja">
                    {kana}
                  </span>
                )}
                {study && (
                  <span className="romaji" lang="ja-Latn">
                    {romaji}
                  </span>
                )}
              </>
            )}
          </button>
          {example ? (
            <Footer tag="" opened={opened} recording={recording} toggle={() => setOpened(!opened)} />
          ) : (
            footer
          )}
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
