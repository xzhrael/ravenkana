export function installPullRefresh(
  panel: HTMLElement,
  indicator: HTMLElement,
  reducedMotion: MediaQueryList,
  enabled: () => boolean,
) {
  const threshold = 90;
  let start: Touch | undefined;
  let loading = false;

  function label(text: string) {
    if (text) indicator.setAttribute("aria-label", text);
    else indicator.removeAttribute("aria-label");
  }

  function reset() {
    start = undefined;
    panel.removeEventListener("touchmove", move);
    if (loading) return;
    delete indicator.dataset.state;
    indicator.style.removeProperty("--pull");
    indicator.style.removeProperty("--turn");
    label("");
  }

  function move(event: TouchEvent) {
    if (!start || !enabled() || panel.scrollTop > 0 || event.touches.length !== 1) return reset();
    const finger = event.touches[0];
    const dy = finger.clientY - start.clientY;
    const dx = Math.abs(finger.clientX - start.clientX);
    if (!indicator.dataset.state && Math.max(Math.abs(dy), dx) < 5) return;
    if (dy <= 0 || dx >= dy || !event.cancelable) return reset();
    event.preventDefault();
    const progress = Math.min(1, dy / threshold);
    const distance = reducedMotion.matches
      ? 72
      : 32 + progress * 40 + Math.min(16, Math.max(0, dy - threshold) / 4);
    indicator.style.setProperty("--pull", `${distance}px`);
    indicator.style.setProperty("--turn", `${reducedMotion.matches ? 0 : progress * 270 - 270}deg`);
    const state = dy >= threshold ? "ready" : "pulling";
    if (indicator.dataset.state !== state) {
      indicator.dataset.state = state;
      label(state === "ready" ? "Release to refresh" : "Pull to refresh");
    }
  }

  panel.addEventListener(
    "touchstart",
    (event) => {
      if (loading) return;
      reset();
      if (!enabled() || panel.scrollTop > 0 || event.touches.length !== 1) return;
      if (event.target instanceof Element && event.target.closest("input, select, label")) return;
      start = event.touches[0];
      panel.addEventListener("touchmove", move, { passive: false });
    },
    { passive: true },
  );

  panel.addEventListener(
    "touchend",
    (event) => {
      if (!start) return;
      if (
        !enabled() ||
        indicator.dataset.state !== "ready" ||
        event.touches.length ||
        panel.scrollTop > 0
      )
        return reset();
      if (event.cancelable) event.preventDefault();
      start = undefined;
      panel.removeEventListener("touchmove", move);
      loading = true;
      indicator.dataset.state = "loading";
      label("Refreshing…");
      location.reload();
    },
    { passive: false },
  );
  panel.addEventListener("touchcancel", reset);
  window.addEventListener("blur", reset);
  return reset;
}
