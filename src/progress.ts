import legacy from "../data/legacy-layout.json";
import layout from "../data/layout.json";

type Groups = Record<string, string[]>;
const groups = (data: Record<string, Groups>, source: string) => data[source];
const flatten = (g: Groups) => Object.values(g).flat();
export const currentIds = (s: string) => flatten(groups(layout, s));
export const legacyIds = (s: string) => flatten(groups(legacy, s));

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

// Position-based UI state is meaningful only alongside the exact layout that wrote it.
export function migrate(source: string) {
  const prefix = "kotoba." + (source === "mnn1" ? "" : source === "kanji" ? "kanji.pdf." : source + ".");
  const data = snapshot();
  const get = (key: string) => JSON.parse(data[prefix + key] ?? "null");
  const put = (key: string, value: unknown) => (data[prefix + key] = JSON.stringify(value));
  const old: Groups = get("layout") ?? groups(legacy, source),
    next = groups(layout, source);
  if (data[prefix + "layout"] === JSON.stringify(next)) return;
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
