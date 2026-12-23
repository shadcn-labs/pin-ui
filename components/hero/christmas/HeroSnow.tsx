"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion, type MotionValue } from "motion/react";
import { usePinTheme } from "@/lib/theme";
import { quietMoment } from "@/lib/quiet";
import { SnowHost, type FromSnow, type ToSnow } from "./snow-host";
import { readLayout, readSquare } from "./snow-layout";
import "./christmas.css";

/**
 * Snow over the hero, and Santa's sleigh across it.
 *
 * The scene, all of it, runs in a worker and draws to a canvas of its own
 * (snow-host.ts, snow-engine.ts, sleigh.ts), so however busy the weather is the
 * page never gives up a frame to it. What is left here is telling it where
 * things are, and Santa's button: an empty box that follows him over the
 * canvas. Point at it and the team pulls up while he waves with a quiet "ho, ho,
 * ho"; press it and they leap.
 *
 * It starts once the page has loaded and gone quiet, and stops while the hero
 * is off screen or the tab is hidden.
 */

const SHEET = "/hero/christmas/santa.webp";
/** A real recording, CC0: public/sounds/santa/CREDITS.txt. */
const HO_HO_HO = "/sounds/santa/ho-ho-ho.mp3";
const HO_VOLUME = 0.32;

type Snow = { send: (m: ToSnow, transfer?: Transferable[]) => void; stop: () => void };

/** The scene in a worker, or on the page where a canvas cannot be handed over. */
function begin(canvas: HTMLCanvasElement, hear: (m: FromSnow) => void): Snow & { canvas: HTMLCanvasElement | OffscreenCanvas } {
  if ("transferControlToOffscreen" in canvas && typeof Worker !== "undefined") {
    const worker = new Worker(new URL("./snow.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (e: MessageEvent<FromSnow>) => hear(e.data);
    return { canvas: canvas.transferControlToOffscreen(), send: (m, transfer) => worker.postMessage(m, transfer ?? []), stop: () => worker.terminate() };
  }
  const host = new SnowHost(hear, (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h }));
  return { canvas, send: (m) => host.receive(m), stop: () => host.stop() };
}

export default function HeroSnow({
  tilt,
  masthead,
}: {
  tilt: MotionValue<number>;
  /** Whether the masthead, and the GitHub square on it, is on the page. */
  masthead: boolean;
}) {
  const still = useReducedMotion() ?? false;
  const { theme } = usePinTheme();
  const boxRef = useRef<HTMLDivElement>(null);
  const santaRef = useRef<HTMLButtonElement>(null);
  const snowRef = useRef<Snow | null>(null);
  const voiceRef = useRef<HTMLAudioElement | null>(null);
  /* when the pointer itself last moved, so a sleigh sliding under a resting one does not count as a hover */
  const stirred = useRef(0);
  const themeRef = useRef(theme);
  themeRef.current = theme;
  const [ready, setReady] = useState(false);
  const [talking, setTalking] = useState(false);
  const quiet = useRef(0);
  /* the first square comes with the first layout */
  const firstSquare = useRef(true);

  useEffect(() => {
    const box = boxRef.current;
    const frame = box?.closest<HTMLElement>(".hero__frame");
    if (!box || !frame) return;
    let gone = false;
    let end = () => {};

    const start = () => {
      if (gone) return;
      /* made here rather than in the markup: a canvas can be handed to a worker only once */
      const canvas = document.createElement("canvas");
      canvas.className = "hsnow__canvas";
      box.prepend(canvas);
      const snow = begin(canvas, (m) => {
        if (m.type === "ready") return setReady(true);
        const el = santaRef.current;
        if (!el) return;
        const { x, y, w, h, head, lift } = m.place;
        el.style.width = `${w}px`;
        el.style.height = `${h}px`;
        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
        el.style.setProperty("--santa-head", `${(head * 100).toFixed(1)}%`);
        el.style.setProperty("--santa-lift", `${lift}px`);
      });
      snow.send(
        { type: "init", canvas: snow.canvas, sheet: new URL(SHEET, location.href).href, theme: themeRef.current === "crimson" ? "dark" : "light", still },
        snow.canvas instanceof HTMLCanvasElement ? undefined : [snow.canvas],
      );
      snowRef.current = snow;

      const measure = () => {
        const layout = readLayout(frame);
        if (layout) snow.send({ type: "layout", layout }, layout.lines.map((l) => l.base.buffer as ArrayBuffer));
      };
      let onScreen = true;
      const run = () => snow.send({ type: "run", on: onScreen && !document.hidden });
      measure();
      run();

      let timer = 0;
      let first = true;
      const ro = new ResizeObserver(() => {
        if (first) return void (first = false);
        window.clearTimeout(timer);
        timer = window.setTimeout(measure, 160);
      });
      ro.observe(frame);
      const io = new IntersectionObserver(([e]) => {
        onScreen = e.isIntersecting;
        run();
      });
      io.observe(frame);
      document.addEventListener("visibilitychange", run);
      const unlean = tilt.on("change", (deg) => snow.send({ type: "tilt", deg }));

      end = () => {
        unlean();
        document.removeEventListener("visibilitychange", run);
        window.clearTimeout(timer);
        io.disconnect();
        ro.disconnect();
        snow.stop();
        snowRef.current = null;
        canvas.remove();
      };
    };

    /*
     * The claim is read letter by letter, so wait for its face, and for the
     * entrance to have put it in place; and all of that only once the page has
     * loaded, so the weather never holds up what people came for.
     */
    const placed = [frame.querySelector(".hero__center"), frame.querySelector(".hero__masthead")];
    void quietMoment().then(() => {
      if (gone) return;
      const entrances = placed
        .flatMap((el) => el?.getAnimations({ subtree: true }) ?? [])
        .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity)
        .map((a) => a.finished.catch(() => null));
      const patience = new Promise((r) => window.setTimeout(r, 2500));
      return Promise.race([Promise.all([document.fonts.ready, ...entrances]), patience]).then(start);
    });
    return () => {
      gone = true;
      firstSquare.current = true;
      window.clearTimeout(quiet.current);
      end();
      setReady(false);
    };
  }, [still, tilt]);

  /*
   * The masthead hands over to the side rail as the hero scrolls away, and its
   * square takes its snow with it; once it is back and has settled, the new
   * square starts catching snow. Its width changes under the pointer too.
   */
  useEffect(() => {
    if (!ready) return;
    const frame = boxRef.current?.closest<HTMLElement>(".hero__frame");
    if (!frame) return;
    const ro = new ResizeObserver(([e]) => {
      const width = (e.target as HTMLElement).offsetWidth;
      if (width) snowRef.current?.send({ type: "squareWidth", width });
    });
    const found = masthead ? readSquare(frame) : null;
    let timer = 0;
    if (found && firstSquare.current) ro.observe(found.el);
    else if (masthead)
      timer = window.setTimeout(() => {
        const square = readSquare(frame);
        if (!square) return;
        const { el, ...at } = square;
        snowRef.current?.send({ type: "square", square: at });
        ro.observe(el);
      }, 900);
    else snowRef.current?.send({ type: "square", square: null });
    firstSquare.current = false;
    return () => {
      window.clearTimeout(timer);
      ro.disconnect();
    };
  }, [masthead, ready]);

  // Fetched the first time he is reached for or tapped, not with the page.
  useEffect(() => {
    if (!ready) return;
    const stir = () => (stirred.current = performance.now());
    window.addEventListener("pointermove", stir, { passive: true });
    return () => {
      window.removeEventListener("pointermove", stir);
      voiceRef.current?.pause();
      voiceRef.current = null;
    };
  }, [ready]);

  useEffect(() => snowRef.current?.send({ type: "theme", theme: theme === "crimson" ? "dark" : "light" }), [theme]);

  const greet = (on: boolean) => snowRef.current?.send({ type: "greet", on });
  const hello = (forMs: number) => {
    if (!voiceRef.current) {
      voiceRef.current = new Audio(HO_HO_HO);
      voiceRef.current.volume = HO_VOLUME;
    }
    const voice = voiceRef.current;
    /*
     * One laugh at a time. A browser plays nothing until the visitor has
     * clicked, tapped or typed somewhere on the page; until then a hover is
     * refused here and he only says it in his bubble.
     */
    if (voice.paused) {
      voice.currentTime = 0;
      void voice.play().catch(() => {});
    }
    setTalking(true);
    snowRef.current?.send({ type: "close", on: true });
    window.clearTimeout(quiet.current);
    quiet.current = window.setTimeout(() => {
      setTalking(false);
      snowRef.current?.send({ type: "close", on: false });
    }, forMs);
  };

  return (
    <div className="hsnow" ref={boxRef} data-ready={ready || undefined}>
      <button
        ref={santaRef}
        type="button"
        className="hsanta"
        aria-label="Say hello to Santa"
        onPointerEnter={(e) => {
          if (e.pointerType === "touch" || performance.now() - stirred.current > 250) return;
          greet(true);
          hello(2200);
        }}
        onPointerLeave={() => greet(false)}
        onFocus={() => greet(true)}
        onBlur={() => greet(false)}
        onClick={() => {
          if (!still) snowRef.current?.send({ type: "leap" });
          hello(1800);
        }}
      >
        <span className="hsanta__bubble" data-on={talking || undefined} aria-hidden="true">
          Ho ho ho!
        </span>
      </button>
    </div>
  );
}
