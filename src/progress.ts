import legacy from "../data/legacy-layout.json";
import kanjiNumbers from "../data/kanji_legacy.json";
import layout from "../data/layout.json";
import type { Source } from "./collections";

type Groups = Record<string, string[]>;
const groups = (data: Record<string, Groups>, source: string) => data[source];
const flatten = (g: Groups) => Object.values(g).flat();
export const currentIds = (s: string) => flatten(groups(layout, s));
export const legacyIds = (s: string) => flatten(groups(legacy, s));
export const progressKey = (s: Source, name: string) =>
  s === "mnn1" ? name : s === "kanji" ? `kanji.pdf.${name}` : `${s}.${name}`;
export const maxSetSize = (s: Source) => (s === "jft" ? 60 : s === "kanji" ? 30 : 0);
export const setKey = (s: Source, size: number, name: string) =>
  progressKey(s, size === 20 ? name : `size${size}.${name}`);

type Load = <T>(key: string, fallback: T) => T;
export function savedSize(s: Source, load: Load) {
  const fallback = s === "jft" ? 35 : s === "kanji" ? 10 : 20;
  const size = load<number>(progressKey(s, "setSize"), fallback);
  return Number.isInteger(size) && size >= 1 && size <= maxSetSize(s) ? size : fallback;
}

export function studiedCards(s: Source, load: Load) {
  const seen = load<Record<number, number>>(progressKey(s, "seen"), {});
  const stored = load<number[]>(progressKey(s, "studied"), []);
  const saved = new Set(Array.isArray(stored) ? stored : []);
  const studied = new Set<number>();
  let n = 0;
  for (const [ch, ids] of Object.entries(layout[s])) {
    const count = seen[+ch];
    for (let i = 0; i < ids.length; i++) {
      n++;
      if (saved.has(n) || (Number.isInteger(count) && i < count)) studied.add(n);
    }
  }
  return studied;
}

export function collectionProgress(s: Source, load: Load) {
  const size = savedSize(s, load);
  const raw = groups(layout, s);
  const all = flatten(raw);
  const display = split(raw, size);
  const studied = studiedCards(s, load);
  const checks = load<Record<number, number>>(setKey(s, size, "perfect"), {});
  const last = load<{ ch: number; i: number } | null>(progressKey(s, "last"), null);
  const resume = last && raw[last.ch]?.[last.i];
  const next = resume || all.find((_, i) => !studied.has(i + 1)) || all[0];
  const entries = Object.entries(display);
  const [ch, cards] = entries.find(([, ids]) => ids.includes(next))!;
  return {
    source: s,
    studied: studied.size,
    total: all.length,
    perfect: entries.filter(([n, ids]) => checks[+n] === ids.length).length,
    units: entries.length,
    resume: !!resume,
    next: { ch: +ch, i: cards.indexOf(next), count: cards.length, number: all.indexOf(next) },
  };
}

export function snapshot() {
  return Object.fromEntries(
    Object.keys(localStorage)
      .filter((k) => k.startsWith("kotoba."))
      .map((k) => [k, localStorage.getItem(k)!]),
  );
}
export function restore(data: Record<string, string>) {
  const before = snapshot();
  function apply(values: Record<string, string>) {
    for (const k of Object.keys(snapshot())) if (!(k in values)) localStorage.removeItem(k);
    for (const [k, v] of Object.entries(values))
      if (localStorage.getItem(k) !== v) localStorage.setItem(k, v);
  }
  try {
    apply(data);
  } catch (error) {
    apply(before);
    throw error;
  }
}

function split(raw: Groups, size: number) {
  if (size === 20) return raw;
  const ids = flatten(raw),
    result: Groups = {};
  for (let i = 0; i < ids.length; i += size) result[i / size + 1] = ids.slice(i, i + size);
  return result;
}

function migrateKanji(data: Record<string, string>, groups: Groups) {
  const prefix = "kotoba.kanji.pdf.";
  const get = (name: string) => JSON.parse(data["kotoba.kanji." + name] ?? "null");
  const seen = get("seen") ?? {};
  const scores = get("perfect") ?? {};
  const picked = get("picked") ?? [];
  const last = get("last");
  const ids = legacyIds("kanji");
  const studied = new Set<string>();
  const passed = new Set<string>();
  const selected = new Set<string>();
  kanjiNumbers.forEach((n, i) => {
    const ch = Math.floor(i / 20) + 1;
    const id = ids[n - 1];
    if (i % 20 < seen[ch]) studied.add(id);
    if (scores[ch] === Math.min(20, kanjiNumbers.length - (ch - 1) * 20)) passed.add(id);
    if (Array.isArray(picked) && picked.includes(ch)) selected.add(id);
  });
  const all = flatten(groups);
  const positions = (set: Set<string>) => all.flatMap((id, i) => set.has(id) ? [i + 1] : []);
  if (studied.size) data[prefix + "studied"] ??= JSON.stringify(positions(studied));
  if (selected.size) data[prefix + "numbers"] ??= JSON.stringify(positions(selected).join(", "));
  const perfect: Record<string, number> = {};
  const resume = last && ids[kanjiNumbers[(last.ch - 1) * 20 + last.i] - 1];
  for (const [ch, cards] of Object.entries(groups)) {
    if (cards.every((id) => passed.has(id))) perfect[ch] = cards.length;
    const i = cards.indexOf(resume);
    if (i >= 0) data[prefix + "last"] ??= JSON.stringify({ ch: +ch, i });
  }
  if (passed.size) data[prefix + "perfect"] ??= JSON.stringify(perfect);
  data[prefix + "migrated"] = "true";
}

// Position-based UI state is meaningful only alongside the exact layout that wrote it.
export function migrate(source: Source) {
  const prefix = "kotoba." + progressKey(source, "");
  const next = groups(layout, source);
  const importKanji = source === "kanji" && localStorage.getItem(prefix + "migrated") !== "true";
  if (!importKanji && localStorage.getItem(prefix + "layout") === JSON.stringify(next)) return;
  const data = snapshot();
  const get = (key: string) => JSON.parse(data[prefix + key] ?? "null");
  const put = (key: string, value: unknown) => (data[prefix + key] = JSON.stringify(value));
  const old: Groups = get("layout") ?? groups(legacy, source);
  if (importKanji) migrateKanji(data, old);
  put("layout", next);
  if (JSON.stringify(old) !== JSON.stringify(next)) {
    const ids = flatten(old),
      now = flatten(next);
    const seen = get("seen") ?? {},
      last = get("last");
    const studied = new Set((get("studied") ?? []).map((n: number) => ids[n - 1]));
    for (const [ch, list] of Object.entries(old))
      for (const id of list.slice(0, seen[ch] ?? 0)) studied.add(id);
    put("seen", {});
    put(
      "studied",
      now.flatMap((id, i) => (studied.has(id) ? [i + 1] : [])),
    );
    if (last) {
      const id = old[last.ch]?.[last.i];
      put("last", null);
      for (const [ch, list] of Object.entries(next))
        if (list.includes(id)) put("last", { ch: +ch, i: list.indexOf(id) });
    }
    if (get("numbers")) {
      const chosen = new Set<string>();
      for (const part of get("numbers").normalize("NFKC").split(/[,、]/)) {
        const [a, b = a] = part.split(/[-–—]/).map(Number);
        ids.slice(a - 1, b).forEach((id) => chosen.add(id));
      }
      put("numbers", now.flatMap((id, i) => (chosen.has(id) ? [i + 1] : [])).join(", "));
    }
    for (const key of Object.keys(data)) {
      if (!key.startsWith(prefix)) continue;
      const name = key.slice(prefix.length),
        match = name.match(/^(?:size(\d+)\.)?(perfect|picked)$/);
      if (!match) continue;
      const size = Number(match[1] ?? 20),
        value = get(name),
        perfect = match[2] === "perfect";
      const selected = new Set(
        Object.entries(split(old, size)).flatMap(([ch, list]) =>
          (perfect ? value[ch] === list.length : value.includes(+ch)) ? list : [],
        ),
      );
      const complete = Object.entries(split(next, size)).filter(([, list]) =>
        list.every((id) => selected.has(id)),
      );
      put(
        name,
        perfect
          ? Object.fromEntries(complete.map(([ch, list]) => [ch, list.length]))
          : complete.map(([ch]) => +ch),
      );
    }
  }
  restore(data);
}
