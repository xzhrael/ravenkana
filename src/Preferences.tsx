import { useEffect, useRef, useState } from "react";
import { enabled, reviewCounts } from "./review";
import { familyOf, sourceIds, type Source } from "./collections";
import paths from "../data/routes.json";
import { filters } from "./bank";
import { validStats } from "./quick";
import { Choice, DialogClose, useConfirm } from "./Controls";
import { snapshot, restore, currentIds, legacyIds } from "./progress";

function reviewSummary(source: Source) {
  try {
    if (!enabled(source)) return { target: source, label: "Reviews paused", short: "Paused" };
    const due = reviewCounts(source).filter((item) => item.count);
    const target = due.find((item) => item.id === source)?.id ?? due[0]?.id ?? source;
    const total = due.reduce((sum, item) => sum + item.count, 0);
    return { target, label: `Review today: ${total}`, short: `${total} due` };
  } catch {
    return { target: source, label: "Check review storage", short: "Unavailable" };
  }
}

function download() {
  const date = new Date().toISOString();
  const file = new Blob([JSON.stringify({ app: "Ravenkana", version: 1, date, data: snapshot() })], {
    type: "application/json",
  });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(file);
  a.download = `ravenkana-backup-${date.slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

function validate(text: string) {
  const { app, version, date, data } = JSON.parse(text);
  if (
    app !== "Ravenkana" ||
    version !== 1 ||
    !Number.isFinite(Date.parse(date)) ||
    !data ||
    !Object.hasOwn(data, "kotoba.theme") ||
    !Object.keys(data).some((k) => k.endsWith(".layout"))
  )
    throw Error();
  const object = (v: unknown) => v !== null && typeof v === "object" && !Array.isArray(v);
  const positive = (v: unknown) => typeof v === "number" && Number.isSafeInteger(v) && v > 0;
  for (const [key, raw] of Object.entries(data)) {
    if (typeof raw !== "string" || !/^kotoba\.[a-zA-Z0-9.]+$/.test(key)) throw Error();
    if (key === "kotoba.theme" && ["system", "light", "dark"].includes(raw)) continue;
    if (/^kotoba\.(?:(?:mnn|jft)\.)?round$/.test(key) && ["10", "30", "all"].includes(raw)) continue;
    if (/^kotoba\.(?:(?:mnn|jft)\.)?fukushuu$/.test(key) && ["on", "off"].includes(raw)) continue;
    const v = JSON.parse(raw),
      name = key.split(".").at(-1);
    if (key === "kotoba.recent" && sourceIds.includes(v)) continue;
    const schedule = key.match(/^kotoba\.fukushuu\.(jft|kanji|mnn1|mnn2)(\.ids)?$/);
    if (schedule) {
      const ids = new Set([...currentIds(schedule[1]), ...legacyIds(schedule[1])]);
      if (!object(v)) throw Error();
      for (const id of Object.keys(v)) {
        if (schedule[2] ? !ids.has(id) : !positive(+id) || +id > legacyIds(schedule[1]).length)
          throw Error();
        if (
          !Number.isInteger(v[id].due) ||
          !Number.isInteger(v[id].step) ||
          v[id].step < 0 ||
          v[id].step > 4
        )
          throw Error();
      }
    } else if (key.startsWith("kotoba.renshuu.quick.")) {
      if (!validStats(key.slice("kotoba.renshuu.".length), v)) throw Error();
    } else if (key.startsWith("kotoba.renshuu.")) {
      if (
        !/^kotoba\.renshuu\.(bookmarks|readingHistory|readingMode|filter|(bunpou|choukai|dokkai|sakubun)\.(round|seen|results))$/.test(
          key,
        )
      )
        throw Error();
      if (name === "filter" && !filters.includes(v)) throw Error();
      if (name === "readingMode" && typeof v !== "boolean") throw Error();
      const strings = (a: unknown) => Array.isArray(a) && a.every((s) => typeof s === "string");
      if (
        name === "round" &&
        v !== null &&
        (!strings(v.keys) ||
          !Number.isInteger(v.pos) ||
          !v.keys[v.pos] ||
          !Number.isInteger(v.topic) ||
          v.topic < 0 ||
          v.topic > 5 ||
          !filters.includes(v.filter) ||
          !strings(v.missed) ||
          !strings(v.checks) ||
          typeof v.answer !== "string" ||
          typeof v.draft !== "string")
      )
        throw Error();
      if (["bookmarks", "readingHistory"].includes(name!) && !strings(v)) throw Error();
      if (["results", "seen"].includes(name!) && !object(v)) throw Error();
    } else if (
      !/^kotoba\.(?:(?:jft|mnn2|kanji(?:\.pdf)?)\.)?(?:size[1-9]\d?\.)?(?:layout|studied|picked|seen|perfect|last|numbers|volume|setSize|reverse|shut|migrated)$/.test(
        key,
      )
    )
      throw Error();
    else if (name === "layout") {
      const source = key.split(".")[1].replace("layout", "mnn1");
      const ids = Object.values(v).flat();
      if (
        !object(v) ||
        !Object.keys(v).every((k) => positive(+k)) ||
        !Object.values(v).every(Array.isArray) ||
        !ids.length ||
        new Set(ids).size !== ids.length ||
        !ids.every((id) => typeof id === "string" && new RegExp(`^${source}-\\d{6}$`).test(id))
      )
        throw Error();
    } else if (name === "studied" || name === "picked") {
      if (!Array.isArray(v) || !v.every(positive)) throw Error();
    } else if (name === "perfect" || name === "seen") {
      if (!object(v) || !Object.values(v).every((n) => n === 0 || positive(n))) throw Error();
    } else if (name === "last") {
      if (v !== null && (!positive(v.ch) || !(v.i === 0 || positive(v.i)))) throw Error();
    } else if (
      name === "numbers"
        ? typeof v !== "string"
        : name === "volume"
          ? typeof v !== "number"
          : name === "setSize"
            ? !positive(v)
            : !["reverse", "shut", "migrated"].includes(name!) || typeof v !== "boolean"
    )
      throw Error();
  }
  return { date, data };
}

export function ReviewLink({
  source,
  variant = "library",
}: {
  source: Source;
  variant?: "library" | "home" | "menu";
}) {
  const [, update] = useState(0);
  useEffect(() => {
    const sync = () => update((n) => n + 1);
    const timer = setInterval(sync, 60000);
    window.addEventListener("storage", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      clearInterval(timer);
      window.removeEventListener("storage", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);
  const { target, label, short } = reviewSummary(source);
  const family = familyOf(source);
  const mode = location.pathname.endsWith("/practice/") ? "practice" : "study";
  return (
    <a
      className={variant === "home" ? "btn home-review" : "review-link"}
      href={`${paths[target]}/${mode}/?review=today`}
      aria-label={variant === "home" ? `${family} · ${short}, Fukushuu` : `${family} Fukushuu: ${label}`}
    >
      {variant !== "library" && (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v5l3 2" />
        </svg>
      )}
      {variant === "home" && `${family} · ${short}`}
      {variant === "menu" && <>Fukushuu <span>{short}</span></>}
      {variant === "library" && label}
    </a>
  );
}

export function Preferences() {
  const { ask, confirmation } = useConfirm();
  const [theme, setTheme] = useState(document.documentElement.dataset.theme ?? "system");
  const dialog = useRef<HTMLDialogElement>(null),
    input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (open) dialog.current?.showModal();
  }, [open]);
  const [message, setMessage] = useState("");
  async function importFile(file: File) {
    try {
      if (file.size > 10_000_000) throw Error();
      const { date, data } = validate(await file.text());
      if (
        !(await ask(
          "Restore progress?",
          `The backup from ${new Date(date).toLocaleString()} will replace your progress and settings. Your browser will download a copy of your current data first.`,
          "Restore",
        ))
      )
        return;
      download();
      restore(data);
      location.reload();
    } catch {
      setMessage("Could not restore this backup. Check the file and available browser storage.");
    }
  }
  return (
    <div className="preferences">
      <button
        aria-label="Settings"
        title="Settings"
        aria-haspopup="dialog"
        onClick={() => {
          setTheme(document.documentElement.dataset.theme ?? "system");
          setOpen(true);
        }}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M10 2h4l.6 2.5 2.5 1.4 2.5-.7 2 3.5-1.9 1.8v3l1.9 1.8-2 3.5-2.5-.7-2.5 1.4L14 22h-4l-.6-2.5-2.5-1.4-2.5.7-2-3.5 1.9-1.8v-3L2.4 8.7l2-3.5 2.5.7 2.5-1.4zM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0" />
        </svg>
        <span>Settings</span>
      </button>
      {open && (
        <dialog
          ref={dialog}
          aria-labelledby="prefTitle"
          onClose={() => {
            setOpen(false);
            setMessage("");
          }}
        >
          <h2 id="prefTitle">Settings</h2>
          <DialogClose />
          {confirmation}
          <label>
            Appearance{" "}
            <Choice
              label="Appearance"
              items={[
                ["system", "System"],
                ["light", "Light"],
                ["dark", "Dark"],
              ]}
              value={theme}
              onChange={(value) => {
                setTheme(value);
                document.documentElement.dataset.theme = value;
                window.dispatchEvent(new Event("themechange"));
                try {
                  localStorage.setItem("kotoba.theme", value);
                } catch {
                  setMessage("Could not save your theme.");
                }
              }}
            />
          </label>
          <h3>Progress and backup</h3>
          <button
            className="btn backup-action"
            onClick={() => {
              try {
                download();
              } catch {
                setMessage("Could not export progress.");
              }
            }}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4" />
            </svg>
            Export progress
          </button>
          <button className="btn backup-action" onClick={() => input.current?.click()}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 15V3m-5 5 5-5 5 5M4 16v4h16v-4" />
            </svg>
            Import progress
          </button>
          <input
            hidden
            ref={input}
            type="file"
            accept=".json,application/json"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              setMessage("");
              if (file) void importFile(file);
            }}
          />
          {message && <p role="alert">{message}</p>}
          <button className="btn main" onClick={() => dialog.current?.close()}>
            Done
          </button>
        </dialog>
      )}
    </div>
  );
}
