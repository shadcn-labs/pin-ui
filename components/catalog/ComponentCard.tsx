"use client";

import type React from "react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import { thumbOf, wallOf, type Entry } from "@/components/library/registry";
import { quietMoment } from "@/lib/quiet";
import CreatorDot from "./CreatorDot";
import DropTag from "./DropTag";

/**
 * A card on the shelf.
 *
 * The preview is a short loop whose poster is its own first frame, so the
 * still and the moving picture are the same pixels and starting it can never
 * make the card jump. The still shows from the first paint. The clip is only
 * fetched once the card comes within a screen of the viewport, and it plays
 * while the card is actually on screen: scroll it into view and it moves,
 * scroll past and it stops, so a long page never has more than the few clips
 * you can see decoding at once.
 *
 * A card that scrolls well away gives its clip back — unloaded, not just
 * paused. A paused video still holds a decoder and its buffer, and a phone
 * has only a handful of decoders: a long shelf that kept every clip it had
 * shown would run out, and the cards further down would never start. The clip
 * is also only drawn over the still once it is really playing, so one that
 * cannot start leaves the still showing instead of an empty box.
 *
 * Nothing moves for someone who has asked for reduced motion, or who has
 * asked the browser to save data; a hidden tab pauses everything.
 */
export default function ComponentCard({
  entry,
  index,
  priority = false,
  as: Tag = "li",
  hidden = false,
}: {
  entry: Entry;
  index: number;
  /** In the first row a page opens on: its still loads straight away, ahead of everything else. */
  priority?: boolean;
  /**
   * `div` when the card is one face of a cell rather than the cell itself —
   * the landing's flipping shelf, whose list item holds a card on each side.
   * That cell then owns the entrance, so the card does not rise on its own.
   */
  as?: "li" | "div";
  /** Turned away (the back of a flipped cell): its clip stops, as if it had scrolled off. */
  hidden?: boolean;
}) {
  const reduced = useReducedMotion();
  const videoRef = useRef<HTMLVideoElement>(null);
  const cellRef = useRef<HTMLElement>(null);
  const [near, setNear] = useState(false);
  /* the clip has frames on screen: only then is it drawn over the still */
  const [live, setLive] = useState(false);
  /* on screen: at least a third of the preview is showing */
  const visible = useRef(false);

  const sync = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    const still =
      reduced ||
      document.hidden ||
      (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
    if (visible.current && !still && !hidden) {
      if (video.paused) {
        void video.play().catch(() => {
          /* a browser that refuses to play silently is no reason to break the card */
        });
      }
    } else if (!video.paused) {
      video.pause();
    }
  }, [reduced, hidden]);

  useEffect(() => {
    const cell = cellRef.current;
    if (!cell) return;
    if (typeof IntersectionObserver === "undefined") {
      setNear(true);
      return;
    }

    /*
     * Hold the clip while the card is near the viewport, and let it go beyond
     * that: within a screen either way on a desktop, a third of one on a phone,
     * where a column of cards is tall and every held clip is a decoder.
     */
    const reach = window.matchMedia("(max-width: 700px), (pointer: coarse)").matches ? "35% 0px" : "100% 0px";
    const loader = new IntersectionObserver(
      (entries) => {
        for (const e of entries) setNear(e.isIntersecting);
      },
      { rootMargin: reach },
    );

    /* and play it only while it is really in view */
    const watcher = new IntersectionObserver(
      (entries) => {
        for (const e of entries) visible.current = e.isIntersecting && e.intersectionRatio >= 0.35;
        sync();
      },
      { threshold: [0, 0.35, 0.6] },
    );

    /* the clips wait until the page itself is on screen: on a phone's connection they would hold it back */
    let gone = false;
    void quietMoment().then(() => {
      if (!gone) loader.observe(cell);
    });
    watcher.observe(cell);
    document.addEventListener("visibilitychange", sync);
    return () => {
      gone = true;
      loader.disconnect();
      watcher.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, [sync]);

  /* the face turned away holds no clip either: it takes it up again when it is turned back */
  const held = near && !hidden;

  /*
   * On a phone the card is about 340px wide, so the 960px loop is mostly
   * thrown away: it plays the 640px copy the hero wall uses instead (still
   * sharp at 2x), 27–61% fewer bytes a clip. Decided after mount, which is
   * before any clip is fetched — a card holds none until it comes near.
   */
  const [phone, setPhone] = useState(false);
  useEffect(() => {
    const small = window.matchMedia("(max-width: 700px)");
    const sync = () => setPhone(small.matches);
    sync();
    small.addEventListener("change", sync);
    return () => small.removeEventListener("change", sync);
  }, []);
  const clip = entry.clip && (phone ? wallOf(entry.clip) : entry.clip);

  /*
   * Letting go. Dropping the `src` attribute alone leaves the old media
   * loaded; `load()` is what actually frees the decoder and the buffer.
   */
  useEffect(() => {
    const video = videoRef.current;
    if (held || !video) return;
    if (!video.paused) video.pause();
    if (video.currentSrc || video.getAttribute("src")) {
      video.removeAttribute("src");
      video.load();
    }
    setLive(false);
  }, [held]);

  return (
    /*
     * The card rises in as it scrolls into view — a CSS scroll-driven animation
     * (.pin-reveal, globals.css), not a JS observer, so a card that is already
     * on screen is painted at first paint rather than held hidden until
     * hydration. Cards side by side are staggered by their column.
     */
    <Tag
      className={Tag === "li" ? "shelf__cell pin-reveal" : "shelf__cell"}
      ref={cellRef as React.Ref<HTMLLIElement & HTMLDivElement>}
      style={{ "--reveal-i": index % 3 } as React.CSSProperties}
    >
      <Link className="card" href={`/components/${entry.slug}`}>
        {/* the recording's own field shows behind a clip zoomed out below 1 */}
        <span className="card__frame" style={{ background: entry.clipStage ?? entry.stage }}>
          {/*
            The still is a real image rather than the video's poster: a poster
            cannot be lazy, so every card on the page used to fetch its still at
            once and the first one queued behind the rest. This loads only as
            the card comes near (or first, for the opening row), before any
            script has run; the clip lays over it once it has frames.
          */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className="card__video"
            src={thumbOf(entry.poster)}
            /* the zoom is a token so the hover lift can compose with it */
            style={{ "--card-zoom": entry.zoom } as React.CSSProperties}
            alt=""
            width={768}
            height={432}
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : "auto"}
            decoding="async"
            aria-hidden="true"
          />
          {entry.clip && (
            <video
              className="card__video card__clip"
              ref={videoRef}
              src={held ? clip : undefined}
              data-live={live || undefined}
              style={{ "--card-zoom": entry.zoom } as React.CSSProperties}
              muted
              playsInline
              loop
              /* the source arrives after the card was already in view: start it then */
              onLoadedData={sync}
              onPlaying={() => setLive(true)}
              onEmptied={() => setLive(false)}
              onError={() => setLive(false)}
              preload={held ? "auto" : "none"}
              tabIndex={-1}
              aria-hidden="true"
            />
          )}
        </span>

        <span className="card__foot">
          <span className="card__title">
            {entry.name}
            {entry.isDrop ? <DropTag /> : entry.isNew && <span className="card__new">New</span>}
            {entry.creator && <CreatorDot {...entry.creator} />}
          </span>
          {/* the arrow sits at the design's angle and straightens on hover */}
          <span className="card__arrow" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none">
              <path
                d="M6 18 18 6m0 0H8.4M18 6v9.6"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
        </span>
      </Link>
    </Tag>
  );
}
