import { useEffect, useState, type ReactNode } from "react";
import source from "../data/stories.txt?raw";
import { prepareAudio, readLocal, store } from "./bank";
import { Ruby, masteredKanji } from "./Furigana";
import { ExerciseTile } from "./ExerciseTile";
import { Icon } from "./App";

const icons = [
  "M16 9Q10 5 3 6v18q7-1 13 3 6-4 13-3V6q-7-1-13 3v18M7 12l5 1M7 17l5 1M20 13l5-1M20 18l5-1",
  "M3 16a13 13 0 1 0 26 0 13 13 0 1 0-26 0M16 8v8l6 4",
  "M4 5h24v18H14l-8 6v-6H4zM10 12h12M10 17h7",
  "M6 4h20v24H6zM11 10h10M11 16h10M11 22h6",
  "M3 6h26v20H3zM3 7l13 11L29 7",
  "M12 6H6v23h20V6h-6M12 3h8v6h-8zM10 15l2 2 3-4m3 3h4M10 22l2 2 3-4m3 3h4",
];

const stories = source
  .trim()
  .split(/\r?\n/)
  .map((row) => row.replaceAll("\\n", "\n").split("|"));
export const audioPath = (i: number, slow: boolean) =>
  `audio/reading/${i}${slow ? "-slow" : ""}.mp3?v=2`;
export const turnPath = (file: string, n: number) => `audio/reading/turns/${file}-${n}.mp3?v=2`;

type AudioProps = { renderPlayer: (index: number, onTurn: (n: number) => void) => ReactNode };
function Article({ index, close, renderPlayer }: AudioProps & { index: number; close: () => void }) {
  const [kind, title, level, text, translation, words] = stories[index];
  const [known] = useState(masteredKanji);
  const [translated, setTranslated] = useState(false);
  const [active, setActive] = useState(-1);
  const conversation = kind === "Conversation";
  const lines = text.includes("\n") ? text.split("\n") : text.split(/(?<=。)/);
  const meanings = translation.includes("\n")
    ? translation.split("\n")
    : translation.split(/(?<=[.?]) /);
  const [meaning, setMeaning] = useState("");
  const [saved, setSaved] = useState(() => readLocal<string[]>("bookmarks", []));
  const marked = saved.includes(title);
  const glossary = new Map(words.split("/").map((pair) => pair.split(":") as [string, string]));
  useEffect(() => {
    let cancelled = false;
    prepareAudio(
      [
        audioPath(index, false),
        audioPath(index, true),
        ...(conversation
          ? lines.flatMap((_, n) => [turnPath(String(index), n), turnPath(`${index}-slow`, n)])
          : []),
      ],
      () => cancelled,
    );
    document.getElementById("exercises")!.scrollTop = 0;
    document.querySelector<HTMLElement>(".reader h2")?.focus({ preventScroll: true });
    return () => {
      cancelled = true;
    };
  }, [index]);
  return (
    <article className="reader">
      <div className="bar round">
        <button className="ico" aria-label="Close" onClick={close}>
          <Icon path="M6 6l12 12M18 6L6 18" />
        </button>
        <div className="mid">
          <div className="row">
            <span>Dokkai · {kind}</span>
          </div>
          <h2 tabIndex={-1}>{title}</h2>
        </div>
        <span className="reading-level">{level}</span>
        <button
          className="ico bookmark"
          aria-label="Bookmark"
          aria-pressed={marked}
          onClick={() => {
            const next = marked ? saved.filter((t) => t !== title) : [...saved, title];
            if (store("bookmarks", next)) setSaved(next);
          }}
        >
          <Icon path="M6 4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17l-6-4-6 4z" />
        </button>
      </div>
      <div className="lesson">
        {renderPlayer(index, setActive)}
        <div className={conversation ? "story-chat" : "story-sheet"}>
          <div className="story-tools">
            <span role="status" lang={meaning ? "id" : "en"}>
              {meaning || "Tap an underlined word"}
            </span>
            <button
              className="btn translation"
              aria-pressed={translated}
              onClick={() => setTranslated(!translated)}
            >
              <Icon path="M3 5h12M9 3v2m3 0c-1 5-4 8-9 11m3-8c1 3 3 5 6 6m0 7 5-12 5 12m-8-4h6" />
              Translation
            </button>
          </div>
          <div className={conversation ? "conversation" : "passage"} lang="ja">
            {lines.map((line, n) => {
              const content = (
                <span className="story-line" key={n}>
                  {line
                    .replace(/^「|」$/g, "")
                    .split(new RegExp(`(${[...glossary.keys()].join("|")})`))
                    .map((part, i) => {
                      const label = glossary.get(part);
                      const content = <Ruby text={part} known={known} />;
                      return label ? (
                        <button
                          className="lookup"
                          key={i}
                          aria-pressed={meaning === `${part} · ${label}`}
                          onClick={() =>
                            setMeaning(meaning === `${part} · ${label}` ? "" : `${part} · ${label}`)
                          }
                        >
                          {content}
                        </button>
                      ) : (
                        <span key={i}>{content}</span>
                      );
                    })}
                  {translated && <span lang="id">{meanings[n].replace(/^“|”$/g, "")}</span>}
                </span>
              );
              return conversation ? (
                <div key={n} aria-current={active === n ? "true" : undefined}>
                  <button
                    className="turn-play"
                    aria-label={`Play speaker ${n % 2 ? "B" : "A"}, line ${n + 1}`}
                    onClick={() => {
                      document
                        .getElementById("narration")
                        ?.dispatchEvent(new CustomEvent("playturn", { detail: n }));
                    }}
                  >
                    <b>{n % 2 ? "B" : "A"}</b>
                    <Icon path={active === n ? "M8 5v14M16 5v14" : "M6 4v16l13-8z"} />
                  </button>
                  <div lang="ja">{content}</div>
                </div>
              ) : (
                content
              );
            })}
          </div>
        </div>
      </div>
    </article>
  );
}

function Reading({ renderPlayer }: AudioProps) {
  const [index, select] = useState(-1);
  const saved = readLocal<string[]>("bookmarks", []);
  const viewed = readLocal<string[]>("readingHistory", []);
  if (index >= 0)
    return (
      <Article
        renderPlayer={renderPlayer}
        index={index}
        close={() => {
          select(-1);
          requestAnimationFrame(() =>
            document.querySelectorAll<HTMLElement>(".reading-list button")[index]?.focus(),
          );
        }}
      />
    );
  return (
    <div className="grid exercise-list reading-list">
      {stories.map(([kind, title, level, text], i) => (
        <ExerciseTile
          index={i}
          item={[
            title,
            icons[stories.findIndex((row) => row[0] === kind)],
            `${kind} · ${level} · ${text.length < 100 ? "Short" : text.length < 200 ? "Medium" : "Long"}`,
          ]}
          key={title}
          onClick={() => {
            store("readingHistory", [title, ...viewed.filter((t) => t !== title)]);
            select(i);
          }}
        >
          {saved.includes(title) ? "Bookmarked" : viewed.includes(title) ? "Opened" : "New"}
        </ExerciseTile>
      ))}
    </div>
  );
}

export function Dokkai({ children, renderPlayer }: AudioProps & { children: ReactNode }) {
  const [reading, setReading] = useState(() => readLocal("readingMode", true));
  return (
    <>
      <div className="mode dokkai-mode" role="group" aria-label="Dokkai mode">
        {["Reading", "Practice"].map((name, i) => (
          <button
            key={name}
            aria-pressed={reading === (i === 0)}
            onClick={() => {
              setReading(i === 0);
              store("readingMode", i === 0);
            }}
          >
            {name}
          </button>
        ))}
      </div>
      {reading ? <Reading renderPlayer={renderPlayer} /> : children}
    </>
  );
}
