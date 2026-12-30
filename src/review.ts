const intervals = [1, 3, 7, 14, 30];
const prefix = "kotoba.fukushuu";
type Entry = { due: number; step: number };
type Schedule = Record<number, Entry>;

function today() {
  const d = new Date();
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
}

export function enabled() {
  try {
    return localStorage.getItem(prefix) === "on";
  } catch {
    return false;
  }
}

export function toggleReview(on: boolean) {
  localStorage.setItem(prefix, on ? "on" : "off");
}

function read(source: string): Schedule {
  return JSON.parse(localStorage.getItem(`${prefix}.${source}`) || "{}") ?? {};
}

export function record(source: string, number: number, ok: boolean) {
  if (!enabled()) return;
  const schedule = read(source);
  const prev = schedule[number];
  const day = today();
  if (ok && prev?.due > day) return;
  const step = ok && prev ? Math.min(prev.step + 1, intervals.length - 1) : 0;
  schedule[number] = { step, due: day + intervals[step] };
  localStorage.setItem(`${prefix}.${source}`, JSON.stringify(schedule));
}

export function dueCards(source: string) {
  const day = today();
  return Object.entries(read(source))
    .filter(([, value]) => value.due <= day)
    .sort((a, b) => a[1].due - b[1].due)
    .map(([id]) => Number(id));
}
