"use client";

import { useEffect, useRef } from "react";
import "./drop-tag.css";

/* one watcher for every tag on the page: the lights rest on the ones out of view */
let watcher: IntersectionObserver | null = null;
const watch = (el: HTMLElement) => {
  watcher ??= new IntersectionObserver((entries) => {
    for (const e of entries) (e.target as HTMLElement).toggleAttribute("data-rest", !e.isIntersecting);
  });
  watcher.observe(el);
  return () => watcher?.unobserve(el);
};

/* where the bulbs hang along the wire's two swags, in the drawing's units */
const BULBS = [
  { x: 13, y: 7.2, lean: 14 },
  { x: 27, y: 9.6, lean: 0 },
  { x: 41, y: 7.2, lean: -14 },
  { x: 67, y: 7.2, lean: 14 },
  { x: 81, y: 9.6, lean: 0 },
  { x: 95, y: 7.2, lean: -14 },
];
const CHANNELS = ["r", "g", "b"] as const;

/**
 * The tag the Christmas drop wears instead of "New": the same square label,
 * with a string of lights hung from it. The bulbs are red, green and blue, and
 * run on three channels the way a real string does: each fades up as the last
 * one goes down. Point at the card and the string swings and the lights chase.
 *
 * The glass is a still drawing; each channel's light is one layer over it whose
 * opacity is all that changes, so a shelf of these costs next to nothing.
 */
export default function DropTag({ className }: { className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => (ref.current ? watch(ref.current) : undefined), []);
  return (
    <span ref={ref} className={className ? `droptag ${className}` : "droptag"}>
      <span className="droptag__season">Christmas </span>drop
      <span className="droptag__string" aria-hidden="true">
        <svg className="droptag__wire" viewBox="0 0 108 20" fill="none">
          <path d="M0 1Q27 15 54 1Q81 15 108 1" />
          {BULBS.map((b, i) => (
            <g key={i} className={`droptag__bulb droptag__bulb--${CHANNELS[i % 3]}`} transform={`translate(${b.x} ${b.y}) rotate(${b.lean}) scale(1.3)`}>
              <rect x="-1.2" y="-1.6" width="2.4" height="2.2" />
              <path d="M-1.9 .6H1.9C2.9 2.6 1.6 5 0 6.4C-1.6 5 -2.9 2.6 -1.9 .6Z" />
            </g>
          ))}
        </svg>
        {CHANNELS.map((c) => (
          <i key={c} className={`droptag__light droptag__light--${c}`} />
        ))}
      </span>
    </span>
  );
}
