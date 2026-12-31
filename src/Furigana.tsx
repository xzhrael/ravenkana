import dictionary from "../data/ruby.txt?raw";
import cards from "../data/kanji.txt?raw";

const sets = cards
  .trim()
  .split(/^@\d+\s*$/m)
  .slice(1)
  .map((group) =>
    group
      .trim()
      .split(/\r?\n/)
      .filter((row) => row.includes("|"))
      .map((row) => row.split("|")[1]),
  );
const words = sets.flat();
const readings = new Map(
  dictionary
    .trim()
    .split(/\s+/)
    .map((pair) => pair.split(":") as [string, string]),
);
readings.set("一時間", "いち.じ.かん");
readings.set("五時", "ご.じ");
const pattern = new RegExp(
  `(${[...readings.keys()].sort((a, b) => b.length - a.length).join("|")}|[一-龯々])`,
  "g",
);

export function masteredKanji() {
  const known = new Set<string>();
  try {
    const progress = (name: string) =>
      JSON.parse(localStorage.getItem("kotoba.kanji.pdf." + name) ?? "null");
    const saved = progress("setSize");
    const size = Number.isInteger(saved) && saved >= 1 && saved <= 30 ? saved : 10;
    const perfect = progress(size === 20 ? "perfect" : `size${size}.perfect`);
    if (!perfect) return known;
    // The original 20-card grid starts a new set after PDF card 613.
    const count = size === 20 ? sets.length : Math.ceil(words.length / size);
    for (let i = 0; i < count; i++) {
      const group = size === 20 ? sets[i] : words.slice(i * size, (i + 1) * size);
      if (perfect[i + 1] !== group.length) continue;
      for (const word of group) {
        for (const c of word) if (/[一-龯]/.test(c)) known.add(c);
      }
    }
  } catch {
    return known;
  }
  return known;
}

export function Ruby({
  text,
  known,
  kana,
  example = false,
}: {
  text: string;
  known: Set<string>;
  kana?: string;
  example?: boolean;
}) {
  if (example && text.startsWith("コピー")) kana = kana?.replace(/^こぴー/, "コピー");
  const parts = text.split(pattern);
  const annotated = parts.map((word, i) => {
    if (i % 2 === 0) return "";
    const next = parts[i + 1];
    if (word === "袋" && parts[i - 1].endsWith("ごみ")) return "ぶくろ";
    if (word === "熱" && next.startsWith("すぎ")) return "あつ";
    if (word === "開" && next.startsWith("く")) return "ひら";
    if (word === "入" && next.startsWith("れ")) return "い";
    if (word === "降" && text.includes("雨が降")) return "ふ";
    if (word === "行" && next.startsWith("い")) return "おこな";
    if (word === "時" && !/[0-9０-９]$/.test(parts[i - 1])) return "とき";
    if (word === "後" && text.includes("その後")) return "ご";
    if (word === "来" && next.startsWith("る")) return "く";
    if (word === "着" && /^[いくき]/.test(next)) return "つ";
    if (word === "降" && !next.startsWith("り") && !next.startsWith("る")) return "ふ";
    if (word === "出" && (/^[しすせ]/.test(next) || text.includes("保険証を出"))) return "だ";
    if (word === "三" && next.startsWith("つ")) return "みっ";
    if (word === "開" && next.startsWith("い") && text.includes("会議")) return "ひら";
    if (word === "行" && text.includes("空港行")) return "ゆ";
    return readings.get(word) ?? "";
  });
  if (kana && parts.map((w, i) => (i % 2 ? annotated[i].replaceAll(".", "") : w)).join("") !== kana) {
    const runs = text.split(example ? /(iPS|DVD|[０-９]+人?|[一-龯々]+)/ : /([一-龯々]+)/);
    const match = new RegExp(
      "^" +
        runs
          .map((s, i) => {
            if (i % 2 === 0) return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            if (s === "iPS" || s === "DVD") return "([ァ-ヶー]+)";
            if (s === "１１０" || s === "１１９") return "(.+?)(?=ばん)";
            return "(.+?)";
          })
          .join("") +
        "$",
    ).exec(kana);
    if (match)
      return (
        <>
          {runs.map((word, i) =>
            i % 2 &&
            (!/[一-龯]/.test(word) || [...word].some((c) => /[一-龯]/.test(c) && !known.has(c))) ? (
              <ruby key={i}>
                {word}
                <rt>{match[(i + 1) / 2]}</rt>
              </ruby>
            ) : (
              word
            ),
          )}
        </>
      );
    if ([...text].some((c) => /[一-龯]/.test(c) && !known.has(c)))
      return (
        <ruby>
          {text}
          <rt>{kana}</rt>
        </ruby>
      );
    return text;
  }
  return (
    <>
      {parts.map((word, i) => {
        if (!annotated[i] || [...word].every((c) => known.has(c))) return word;
        const sounds = annotated[i].split(".");
        if (sounds.length === word.length && [...word].some((c) => known.has(c)))
          return [...word].map((c, j) =>
            known.has(c) ? (
              c
            ) : (
              <ruby key={`${i}-${j}`}>
                {c}
                <rt>{sounds[j]}</rt>
              </ruby>
            ),
          );
        return (
          <ruby key={i}>
            {word}
            <rt>{sounds.join("")}</rt>
          </ruby>
        );
      })}
    </>
  );
}
