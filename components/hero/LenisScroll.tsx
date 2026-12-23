"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import { lenisRef } from "@/lib/lenis";

/**
 * Smooth, weighted scrolling for the landing page.
 *
 * The wheel and the trackpad are eased by Lenis; touch keeps the phone's own
 * native scrolling, which is already smooth and which people expect to feel
 * exactly like every other page. Links to `#anchors` glide on the same curve.
 *
 * Nobody who has asked for reduced motion gets it — they get the browser's
 * plain scrolling. It renders nothing.
 *
 * Its loop runs only while there is a glide to draw. Left to itself Lenis asks
 * for every frame the screen has, for as long as the page is open, and each one
 * makes the browser go through a whole frame for nothing: about an eighth of
 * the main thread on a 144Hz screen, and a phone's battery. So the loop starts
 * with whatever can start a glide, and stops when the page has come to rest.
 */

/* how long the loop waits for a glide to begin before it stops again, in ms */
const LINGER = 200;
export default function LenisScroll() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const lenis = new Lenis({
      autoRaf: false,
      lerp: 0.1,
      wheelMultiplier: 1,
      smoothWheel: true,
      /* in-page links ease to their section instead of cutting to it */
      anchors: true,
      /* anything that scrolls on its own (a code panel, the phone menu) keeps its own scroll */
      prevent: (node) => node.closest?.("[data-lenis-prevent], .mmenu__sheet") != null,
    });
    lenisRef.current = lenis;

    let raf = 0;
    let until = 0;
    const tick = (time: number) => {
      lenis.raf(time);
      raf = lenis.isScrolling === "smooth" || time < until ? requestAnimationFrame(tick) : 0;
    };
    const wake = () => {
      until = performance.now() + LINGER;
      if (raf) return;
      /* the pause was not part of the glide: its first step is one frame long */
      lenis.time = performance.now();
      raf = requestAnimationFrame(tick);
    };
    /* a glide asked for in code: the phone menu, a link to a section */
    const glide = lenis.scrollTo.bind(lenis);
    lenis.scrollTo = (...args) => {
      wake();
      glide(...args);
    };
    window.addEventListener("wheel", wake, { passive: true, capture: true });

    return () => {
      window.removeEventListener("wheel", wake, { capture: true });
      cancelAnimationFrame(raf);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  return null;
}
