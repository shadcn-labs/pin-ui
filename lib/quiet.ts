import { useEffect, useState } from "react";

/** Resolves once the browser has really put the page's first content on the screen. */
function painted() {
  return new Promise<void>((done) => {
    if (typeof PerformanceObserver === "undefined" || !PerformanceObserver.supportedEntryTypes?.includes("paint")) return done();
    const seen = () => {
      watch.disconnect();
      window.clearTimeout(patience);
      done();
    };
    const watch = new PerformanceObserver((list) => {
      if (list.getEntriesByName("first-contentful-paint").length) seen();
    });
    /* a page opened in a background tab paints nothing until it is looked at */
    const patience = window.setTimeout(seen, 4000);
    watch.observe({ type: "paint", buffered: true });
  });
}

let moment: Promise<void> | null = null;

/**
 * Resolves when the page has loaded, is on the screen, and has a moment to
 * spare. What decorates the page waits for this — the hero's clips, the snow,
 * the note beside the logo — so none of it is ever downloaded or run ahead of
 * what the visitor came for. Everyone who asks shares the one answer.
 */
export function quietMoment() {
  moment ??= new Promise<void>((loaded) => {
    if (document.readyState === "complete") loaded();
    else window.addEventListener("load", () => loaded(), { once: true });
  })
    .then(painted)
    .then(
      () =>
        new Promise<void>((done) => {
          if ("requestIdleCallback" in window) window.requestIdleCallback(() => done(), { timeout: 1500 });
          else setTimeout(done, 200);
        }),
    );
  return moment;
}

/** Whether that moment has come: for what need not even be rendered before it. */
export function useQuiet() {
  const [quiet, setQuiet] = useState(false);
  useEffect(() => {
    let gone = false;
    void quietMoment().then(() => gone || setQuiet(true));
    return () => {
      gone = true;
    };
  }, []);
  return quiet;
}
