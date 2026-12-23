"use client";

import { useEffect, useRef } from "react";
import { quietMoment } from "@/lib/quiet";
import { SnowScene, type Calm, type SnowTheme } from "./snow-scene";
import type { SnowMessage } from "./snow.worker";

/**
 * Snow behind a component of the Christmas drop. It passes behind the component
 * and never lies on it; where words stand on the bare field, with no card to
 * hide it, it is not drawn at all.
 *
 * The drawing happens on a worker's thread, so however busy it gets the
 * component in front never loses a frame to it: all the page does is say
 * where the edges are, and only when they have moved. It starts once the page
 * has loaded and gone quiet, and stops when the stage
 * leaves the screen or the tab is hidden. With reduced motion the settled
 * snow is drawn once and nothing falls.
 */

/** The parts of the six that stand on the bare field. */
const CALM = ".pedit__thread, .pload__caption";
/* how often the edges are looked at while nothing is moving, and how long they are followed once something has */
const LOOK_MS = 320;
const FOLLOW_MS = 700;

type Snow = { send: (m: SnowMessage) => void; stop: () => void };

/** The scene on its own thread, or on this one where a canvas cannot be handed over. */
function start(canvas: HTMLCanvasElement, theme: SnowTheme, still: boolean): Snow {
  if ("transferControlToOffscreen" in canvas && typeof Worker !== "undefined") {
    const worker = new Worker(new URL("./snow.worker.ts", import.meta.url), { type: "module" });
    const offscreen = canvas.transferControlToOffscreen();
    worker.postMessage({ type: "init", canvas: offscreen, theme, still } satisfies SnowMessage, [offscreen]);
    return { send: (m) => worker.postMessage(m), stop: () => worker.terminate() };
  }

  const scene = new SnowScene(canvas, (size) => Object.assign(document.createElement("canvas"), { width: size, height: size }));
  scene.setTheme(theme);
  let raf = 0;
  const tick = (now: number) => {
    scene.frame(now);
    raf = requestAnimationFrame(tick);
  };
  return {
    send: (m) => {
      if (m.type === "size") scene.resize(m.w, m.h, m.dpr);
      else if (m.type === "calm") scene.setCalm(m.calm);
      else if (m.type === "theme") scene.setTheme(m.theme);
      else if (m.type === "run") {
        cancelAnimationFrame(raf);
        if (m.on && !still) {
          scene.wake();
          raf = requestAnimationFrame(tick);
        }
      }
      if (still) scene.still();
    },
    stop: () => cancelAnimationFrame(raf),
  };
}

export default function SnowField({ theme }: { theme: SnowTheme }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const snowRef = useRef<Snow | null>(null);
  const themeRef = useRef(theme);

  useEffect(() => {
    themeRef.current = theme;
    snowRef.current?.send({ type: "theme", theme });
  }, [theme]);

  useEffect(() => {
    let end = () => {};
    let gone = false;
    void quietMoment().then(() => {
      if (!gone) end = begin();
    });
    return () => {
      gone = true;
      end();
    };
  }, []);

  function begin() {
    const box = boxRef.current;
    const stage = box?.parentElement;
    if (!box || !stage) return () => {};

    /* made here rather than in the markup: a canvas can be handed to a worker only once */
    const canvas = document.createElement("canvas");
    box.append(canvas);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const snow = start(canvas, themeRef.current, still);
    snowRef.current = snow;

    const size = () => {
      const { width, height } = box.getBoundingClientRect();
      if (width && height) snow.send({ type: "size", w: width, h: height, dpr: Math.min(window.devicePixelRatio || 1, 1.25) });
    };

    let key = "";
    let raf = 0;
    let until = 0;
    /* where the words are; true when that is news */
    const look = () => {
      const o = box.getBoundingClientRect();
      const calm: Calm[] = [];
      for (const el of stage.querySelectorAll(CALM)) {
        const b = el.getBoundingClientRect();
        calm.push({ x: b.left - o.left, y: b.top - o.top, w: b.width, h: b.height });
      }
      const next = calm.map((l) => `${l.x.toFixed(1)},${l.y.toFixed(1)},${l.w.toFixed(1)},${l.h.toFixed(1)}`).join(";");
      if (next === key) return false;
      key = next;
      snow.send({ type: "calm", calm });
      return true;
    };
    const follow = () => {
      if (look()) until = performance.now() + FOLLOW_MS;
      raf = performance.now() < until ? requestAnimationFrame(follow) : 0;
    };

    let onScreen = true;
    let timer = 0;
    const run = () => {
      const on = onScreen && !document.hidden;
      snow.send({ type: "run", on });
      window.clearInterval(timer);
      if (on) timer = window.setInterval(() => raf || follow(), LOOK_MS);
    };

    size();
    follow();
    run();
    const ro = new ResizeObserver(() => {
      size();
      key = "";
      if (!raf) follow();
    });
    ro.observe(box);
    const io = new IntersectionObserver(([e]) => {
      onScreen = e.isIntersecting;
      run();
    });
    io.observe(box);
    document.addEventListener("visibilitychange", run);

    return () => {
      document.removeEventListener("visibilitychange", run);
      window.clearInterval(timer);
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      snow.stop();
      snowRef.current = null;
      canvas.remove();
    };
  }

  return <div className="wbsnow" ref={boxRef} aria-hidden="true" />;
}
