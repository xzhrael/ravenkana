export type Filter = "All" | "JFT-Basic A2" | "JLPT · Mixed" | "JLPT · N5" | "JLPT · N4";
export const filters: Filter[] = ["All", "JFT-Basic A2", "JLPT · Mixed", "JLPT · N5", "JLPT · N4"];
export type Question = {
  code: string;
  id: number;
  topic: number;
  skill: string;
  scene: string;
  route: "jft" | "jlpt" | "shared";
  level: "N4" | "N5";
  data: string[];
  audio?: string;
  track?: { bars: number[]; split: number };
};
export type ResponseState = { answer: string; draft: string; checks: string[] };
export type Round = ResponseState & {
  keys: string[];
  pos: number;
  topic: number;
  filter: Filter;
  missed: string[];
  repeat: boolean;
  retry: boolean;
};
export const emptyResponse: ResponseState = { answer: "", draft: "", checks: [] };
export type History = Record<string, number>;

export function shuffled<T>(list: T[]) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function eligible(q: Question, filter: Filter) {
  if (filter === "All") return true;
  if (filter === "JFT-Basic A2") return q.route !== "jlpt";
  return q.route !== "jft" && (filter === "JLPT · Mixed" || filter.endsWith(q.level));
}

export function choose(pool: Question[], seen: History, available: Set<string> | null) {
  const fresh = pool.filter((q) => !seen[q.code]);
  const repeat = fresh.length === 0;
  const candidates = (repeat ? pool : fresh).filter((q) => !available || available.has(q.code));
  const chosen: Question[] = [];
  if (repeat) {
    candidates.sort((a, b) => seen[a.code] - seen[b.code]);
    chosen.push(...candidates.slice(0, 6));
  } else {
    while (chosen.length < 6 && candidates.length) {
      let best = -1,
        score = -Infinity;
      candidates.forEach((q, i) => {
        const similarities = chosen.reduce(
          (sum, other) =>
            sum +
            (other.skill === q.skill ? 10 : 0) +
            (other.scene === q.scene ? 8 : 0) +
            (other.topic === q.topic ? 2 : 0) +
            (other.data[0].slice(0, 5) === q.data[0].slice(0, 5) ? 4 : 0),
          0,
        );
        const value = Math.random() - similarities;
        if (value > score) {
          score = value;
          best = i;
        }
      });
      chosen.push(candidates.splice(best, 1)[0]);
    }
  }
  return { keys: chosen.map((q) => q.code), repeat };
}

export function readLocal<T>(name: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(`kotoba.renshuu.${name}`) ?? "null") ?? fallback;
  } catch {
    return fallback;
  }
}
export function store(name: string, value: unknown) {
  try {
    localStorage.setItem(`kotoba.renshuu.${name}`, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

const voiceCache = () => caches.open(`ravenkana:${document.baseURI}:voices`);
export async function savedAudio(bank: { code: string; audio?: string }[]) {
  const cache = await voiceCache();
  const urls = new Set((await cache.keys()).map((r) => r.url));
  return new Set(
    bank.filter((q) => q.audio && urls.has(new URL(q.audio, document.baseURI).href)).map((q) => q.code),
  );
}

const pending = new Map<string, Promise<void>>();
async function saveAudio(path: string) {
  const url = new URL(path, document.baseURI);
  const cache = await voiceCache();
  if (await cache.match(url)) return;
  const response = await fetch(url, { headers: { "X-Ravenkana-Preload": "1" } });
  if (response.status !== 200 || !response.headers.get("content-type")?.startsWith("audio/"))
    throw Error("Audio unavailable");
  if (!(await cache.match(url))) await cache.put(url, response);
}
export function prepareAudio(paths: string[], cancelled = () => false) {
  if (!navigator.onLine || !("caches" in window)) return;
  void (async () => {
    for (const path of new Set(paths)) {
      if (cancelled() || !navigator.onLine) return;
      if (!pending.has(path))
        pending.set(
          path,
          saveAudio(path).finally(() => pending.delete(path)),
        );
      try {
        await pending.get(path);
      } catch {
        return;
      }
    }
  })();
}
