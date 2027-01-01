import { useEffect, useId, useRef, useState } from "react";
import "./controls.css";

export function Choice({
  label,
  value,
  items,
  onChange,
}: {
  label: string;
  value: string;
  items: [string, string][];
  onChange: (value: string) => void;
}) {
  const id = useId(),
    trigger = useRef<HTMLButtonElement>(null),
    list = useRef<HTMLDivElement>(null);
  const selected = items.findIndex(([key]) => key === value);
  const [active, setActive] = useState(-1);
  const search = useRef({ text: "", time: 0 });
  function close() {
    list.current?.hidePopover();
    setActive(-1);
  }
  function position() {
    const menu = list.current!,
      rect = trigger.current!.getBoundingClientRect();
    const below = innerHeight - rect.bottom - 16,
      above = rect.top - 16;
    const up = below < Math.min(260, items.length * 44 + 12) && above > below;
    const width = Math.min(innerWidth - 24, Math.max(160, rect.width));
    Object.assign(menu.style, {
      width: `${width}px`,
      left: `${Math.max(12, rect.right - width)}px`,
      top: up ? "auto" : `${rect.bottom + 6}px`,
      bottom: up ? `${innerHeight - rect.top + 6}px` : "auto",
      maxHeight: `${Math.min(276, up ? above : below)}px`,
    });
  }
  function open() {
    position();
    list.current!.showPopover();
    setActive(Math.max(0, selected));
  }
  function choose(index: number) {
    close();
    trigger.current?.focus({ preventScroll: true });
    onChange(items[index][0]);
  }
  useEffect(() => {
    if (active < 0) return;
    const menu = list.current!;
    const option = menu.children[active] as HTMLElement;
    if (option) menu.scrollTop = option.offsetTop - (menu.clientHeight - option.offsetHeight) / 2;
    const scroll = (e: Event) => {
      if (e.target === menu || !trigger.current || !list.current) return;
      const rect = trigger.current.getBoundingClientRect();
      if (rect.bottom <= 0 || rect.top >= innerHeight) close();
      else position();
    };
    window.addEventListener("scroll", scroll, true);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("scroll", scroll, true);
      window.removeEventListener("resize", close);
    };
  }, [active]);
  return (
    <>
      <button
        ref={trigger}
        className="set-size choice"
        type="button"
        role="combobox"
        aria-label={label}
        aria-controls={id}
        aria-expanded={active >= 0}
        aria-activedescendant={active >= 0 ? `${id}-${active}` : undefined}
        data-value={value}
        onClick={() => (active < 0 ? open() : close())}
        onKeyDown={(e) => {
          if (e.key === "Tab") {
            close();
            return;
          }
          if (active >= 0 && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            choose(active);
            return;
          }
          if (e.key === "Escape" && active >= 0) {
            e.preventDefault();
            close();
            return;
          }
          if (e.ctrlKey || e.altKey || e.metaKey) return;
          if (["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) {
            e.preventDefault();
            if (active < 0) open();
            const index = active < 0 ? selected : active;
            setActive(
              e.key === "Home"
                ? 0
                : e.key === "End"
                  ? items.length - 1
                  : Math.max(0, Math.min(items.length - 1, index + (e.key === "ArrowDown" ? 1 : -1))),
            );
          } else if (/^[a-z0-9]$/i.test(e.key)) {
            const now = Date.now(),
              text = (now - search.current.time < 700 ? search.current.text : "") + e.key.toLowerCase();
            search.current = { text, time: now };
            const index = items.findIndex(([, name]) => name.toLowerCase().startsWith(text));
            if (index >= 0) {
              if (active < 0) open();
              setActive(index);
            }
          }
        }}
      >
        {items[selected]?.[1]}
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      <div
        id={id}
        className="choice-list"
        ref={list}
        popover="auto"
        role="listbox"
        aria-label={label}
        onToggle={(e) => {
          if (e.newState === "closed") setActive(-1);
        }}
      >
        {items.map(([key, text], index) => (
          <div
            key={key}
            id={`${id}-${index}`}
            role="option"
            aria-selected={value === key}
            data-value={key}
            data-active={index === active}
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => {
              e.preventDefault();
              choose(index);
            }}
          >
            {text}
            {value === key && (
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="m5 12 5 5 9-10" />
              </svg>
            )}
          </div>
        ))}
      </div>
    </>
  );
}

export function DialogClose() {
  return (
    <button
      type="button"
      className="ico dialog-close"
      aria-label="Close"
      onClick={(e) => e.currentTarget.closest("dialog")?.close()}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M6 6l12 12M18 6 6 18" />
      </svg>
    </button>
  );
}

export function useConfirm() {
  const ref = useRef<HTMLDialogElement>(null),
    id = useId();
  const [request, setRequest] = useState<{
    title: string;
    message: string;
    action: string;
    resolve: (ok: boolean) => void;
  }>();
  useEffect(() => {
    if (request) ref.current?.showModal();
  }, [request]);
  function ask(title: string, message: string, action: string) {
    return new Promise<boolean>((resolve) => setRequest({ title, message, action, resolve }));
  }
  const confirmation = request && (
    <dialog
      key={request.title}
      ref={ref}
      className="confirmation"
      aria-labelledby={id}
      onClose={(e) => {
        setRequest(undefined);
        request.resolve(e.currentTarget.returnValue === "yes");
      }}
    >
      <h2 id={id}>{request.title}</h2>
      <DialogClose />
      <p>{request.message}</p>
      <div>
        <button type="button" className="btn" onClick={() => ref.current?.close()}>
          Cancel
        </button>
        <button type="button" className="btn main" onClick={() => ref.current?.close("yes")}>
          {request.action}
        </button>
      </div>
    </dialog>
  );
  return { ask, confirmation };
}
