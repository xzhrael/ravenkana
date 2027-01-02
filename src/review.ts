import { currentIds, legacyIds } from "./progress";
import { families, familyOf, type Source } from "./collections";

const preference = (s: Source, key: string) => `kotoba.${familyOf(s).toLowerCase()}.${key}`;

const intervals = [1, 3, 7, 14, 30];
const prefix = "kotoba.fukushuu";
type Entry = { due: number; step: number };
type Schedule = Record<string, Entry>;

function today() {
  const d = new Date();
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
}

export function enabled(s: Source) {
  try {
    return (localStorage.getItem(preference(s, "fukushuu")) ?? localStorage.getItem(prefix)) !== "off";
  } catch {
    return false;
  }
}

export function toggleReview(s: Source, on: boolean) {
  localStorage.setItem(preference(s, "fukushuu"), on ? "on" : "off");
}

function read(source: string): Schedule {
  const key = `${prefix}.${source}`;
  const saved = localStorage.getItem(key + ".ids");
  if (saved) return JSON.parse(saved);
  const old = localStorage.getItem(key);
  if (!old) return {};
  const schedule: Schedule = {};
  const ids = legacyIds(source);
  for (const [n, entry] of Object.entries(JSON.parse(old) as Schedule)) {
    if (ids[+n - 1]) schedule[ids[+n - 1]] = entry;
  }
  localStorage.setItem(key + ".ids", JSON.stringify(schedule));
  return schedule;
}

export function record(source: Source, number: number, ok: boolean) {
  if (!enabled(source)) return;
  const schedule = read(source);
  const id = currentIds(source)[number - 1];
  const prev = schedule[id];
  const day = today();
  if (ok && prev?.due > day) return;
  const step = ok && prev ? Math.min(prev.step + 1, intervals.length - 1) : 0;
  schedule[id] = { step, due: day + intervals[step] };
  localStorage.setItem(`${prefix}.${source}.ids`, JSON.stringify(schedule));
}

export function dueCards(source: Source) {
  const day = today();
  const positions = new Map(currentIds(source).map((id, i) => [id, i + 1]));
  return Object.entries(read(source))
    .filter(([, value]) => value.due <= day)
    .sort((a, b) => a[1].due - b[1].due)
    .map(([id]) => positions.get(id)!)
    .filter(Boolean);
}

export function reviewCounts(source: Source) {
  return families[familyOf(source)].map((id) => ({ id, count: dueCards(id).length }));
}

export function roundSize(s: Source) {
  const value = localStorage.getItem(preference(s, "round")) ?? localStorage.getItem("kotoba.round");
  return value === "all" ? Infinity : value === "10" ? 10 : 30;
}

export function saveRoundSize(s: Source, value: string) {
  localStorage.setItem(preference(s, "round"), value);
}
