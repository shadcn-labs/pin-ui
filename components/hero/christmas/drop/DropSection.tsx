"use client";

import { useEffect, useRef, type CSSProperties, type PointerEvent } from "react";
import { useReducedMotion } from "motion/react";
import ComponentCard from "@/components/catalog/ComponentCard";
import { DROP } from "@/components/library/registry";
import { usePinTheme } from "@/lib/theme";
import { quietMoment } from "@/lib/quiet";
import { DropHost, clock, type ToDrop } from "./drop-host";
import type { DropLayout } from "./drop-scene";
import { LETTERS, TITLE } from "./letters";
import { RING, lean } from "./swing";
import "./drop.css";

/**
 * The Christmas drop, on the landing page between the hero and the shelf: its
 * name, its components and nothing else, with snow of its own.
 *
 * The snow is drawn on one canvas by a worker (drop-scene.ts). It settles on the
 * heading and passes behind the cards, never on or over them. Run the pointer along the heading
 * and each letter it touches swings on its foot and throws off the snow it was
 * holding; the pointer drags the air along with it, so the flakes go too.
 */

/* soft shapes on a flat field: more than this many pixels is work nobody sees */
const PIXELS = 1_700_000;

type Snow = { send: (m: ToDrop) => void; stop: () => void };

/** The scene in a worker, or on the page where a canvas cannot be handed over. */
function begin(canvas: HTMLCanvasElement, theme: "light" | "dark", still: boolean): Snow {
  if ("transferControlToOffscreen" in canvas && typeof Worker !== "undefined") {
    const worker = new Worker(new URL("./drop.worker.ts", import.meta.url), { type: "module" });
    const offscreen = canvas.transferControlToOffscreen();
    worker.postMessage({ type: "init", canvas: offscreen, theme, still } satisfies ToDrop, [offscreen]);
    return { send: (m) => worker.postMessage(m), stop: () => worker.terminate() };
  }
  const host = new DropHost((w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h }));
  host.receive({ type: "init", canvas, theme, still });
  return { send: (m) => host.receive(m), stop: () => host.stop() };
}

/** Where the heading is in the section. */
function measure(section: HTMLElement, title: SVGSVGElement): DropLayout | null {
  const W = section.clientWidth;
  const H = section.clientHeight;
  if (!W || !H) return null;
  const s = section.getBoundingClientRect();
  const t = title.getBoundingClientRect();
  return {
    W,
    H,
    dpr: Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(PIXELS / (W * H))),
    title: { x: t.left - s.left, y: t.top - s.top, w: t.width },
  };
}

export default function DropSection() {
  const still = useReducedMotion() ?? false;
  const { theme } = usePinTheme();
  const sectionRef = useRef<HTMLElement>(null);
  const titleRef = useRef<SVGSVGElement>(null);
  const snowRef = useRef<Snow | null>(null);
  const themeRef = useRef(theme);
  themeRef.current = theme;

  useEffect(() => {
    const section = sectionRef.current;
    const title = titleRef.current;
    if (!section || !title || typeof IntersectionObserver === "undefined") return;
    let gone = false;
    let end = () => {};

    const start = () => {
      if (gone) return;
      /* made here rather than in the markup: a canvas can be handed to a worker only once */
      const canvas = document.createElement("canvas");
      canvas.className = "drop__snow";
      canvas.setAttribute("aria-hidden", "true");
      section.prepend(canvas);
      const snow = begin(canvas, themeRef.current === "crimson" ? "dark" : "light", still);
      snowRef.current = snow;

      const lay = () => {
        const layout = measure(section, title);
        if (layout) snow.send({ type: "layout", layout });
      };
      lay();
      requestAnimationFrame(() => (canvas.dataset.ready = ""));

      let onScreen = false;
      const run = () => snow.send({ type: "run", on: onScreen && !document.hidden });
      const io = new IntersectionObserver(([e]) => {
        onScreen = e.isIntersecting;
        run();
      });
      io.observe(section);
      document.addEventListener("visibilitychange", run);

      let timer = 0;
      let first = true;
      const ro = new ResizeObserver(() => {
        if (first) return void (first = false);
        window.clearTimeout(timer);
        timer = window.setTimeout(lay, 160);
      });
      ro.observe(section);

      end = () => {
        window.clearTimeout(timer);
        document.removeEventListener("visibilitychange", run);
        io.disconnect();
        ro.disconnect();
        snow.stop();
        snowRef.current = null;
        canvas.remove();
      };
    };

    /* only once the page is up, and only for someone on their way here */
    const near = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        near.disconnect();
        void quietMoment().then(start);
      },
      { rootMargin: "500px 0px" },
    );
    near.observe(section);
    return () => {
      gone = true;
      near.disconnect();
      end();
    };
  }, [still]);

  useEffect(() => snowRef.current?.send({ type: "theme", theme: theme === "crimson" ? "dark" : "light" }), [theme]);

  /* how the pointer is moving, for the air it drags along and the knocks it gives */
  const hand = useRef({ x: 0, y: 0, vx: 0, vy: 0, at: 0, told: 0 });
  const follow = (e: PointerEvent<HTMLElement>) => {
    const h = hand.current;
    const now = performance.now();
    const dt = (now - h.at) / 1000;
    if (dt < 0.004) return;
    /* the first move after a rest says nothing about speed */
    const fresh = dt > 0.12;
    h.vx = fresh ? 0 : h.vx * 0.4 + ((e.clientX - h.x) / dt) * 0.6;
    h.vy = fresh ? 0 : h.vy * 0.4 + ((e.clientY - h.y) / dt) * 0.6;
    h.x = e.clientX;
    h.y = e.clientY;
    h.at = now;
    if (still || now - h.told < 15) return;
    h.told = now;
    const s = e.currentTarget.getBoundingClientRect();
    snowRef.current?.send({ type: "air", x: h.x - s.left, y: h.y - s.top, vx: h.vx, vy: h.vy });
  };

  /* each letter's last knock: one still ringing takes only a harder one */
  const knocked = useRef<{ at: number; a: number }[]>([]);
  const knock = (i: number, a: number, wait = 0) => {
    const g = titleRef.current?.children[i] as SVGGElement | undefined;
    const now = performance.now();
    const last = knocked.current[i];
    if (!g || (last && now - last.at < 420 && Math.abs(a) < Math.abs(last.a) * 1.5)) return;
    knocked.current[i] = { at: now, a };
    for (const old of g.getAnimations()) old.cancel();
    const steps = 60;
    g.animate(
      Array.from({ length: steps + 1 }, (_, k) => ({ transform: `rotate(${lean(a, (k / steps) * RING)}rad)` })),
      { duration: RING * 1000, delay: wait },
    );
    snowRef.current?.send({ type: "knock", i, a, at: clock() + wait });
  };
  const touch = (i: number) => {
    if (still) return;
    const { vx } = hand.current;
    const a = Math.min(0.15, 0.06 + Math.abs(vx) / 9000) * (vx < 0 ? -1 : 1);
    knock(i, a);
    /* its neighbours feel it, a moment later */
    for (const side of [-1, 1]) if (LETTERS[i + side]) knock(i + side, a * 0.32, 45);
  };

  return (
    <section ref={sectionRef} className="drop" id="christmas-drop" aria-labelledby="drop-heading" onPointerMove={follow}>
      <h2 id="drop-heading" className="drop__heading">
        <span className="sr-only">Christmas drop</span>
        <svg
          ref={titleRef}
          className="drop__title"
          viewBox={`0 0 ${TITLE.w} ${TITLE.h}`}
          aria-hidden="true"
          onPointerEnter={() => snowRef.current?.send({ type: "stir", on: true })}
          onPointerLeave={() => snowRef.current?.send({ type: "stir", on: false })}
        >
          {LETTERS.map((l, i) => (
            <g
              key={i}
              className="drop__letter"
              style={{ transformOrigin: `${l.x + l.w / 2}px ${TITLE.baseline}px` }}
              onPointerEnter={() => touch(i)}
            >
              {/* the whole letter can be touched, not only its strokes */}
              <rect x={l.x} y={0} width={l.w} height={TITLE.baseline} fill="none" pointerEvents="all" />
              <path d={l.d} />
            </g>
          ))}
        </svg>
      </h2>

      <ul className="shelf__grid drop__grid">
        {DROP.map((entry, i) => (
          <li key={entry.slug} className="drop__cell pin-reveal" style={{ "--reveal-i": i % 3 } as CSSProperties}>
            <ComponentCard as="div" entry={entry} index={i} />
          </li>
        ))}
      </ul>
    </section>
  );
}
