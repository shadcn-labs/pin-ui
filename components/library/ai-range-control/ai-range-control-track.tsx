"use client";

import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "motion/react";
import type { AnimationPlaybackControls } from "motion/react";
import { useEffect, useRef, useState } from "react";

import { MaxIllustration } from "./ai-range-control-max";
import { isMax, toneFor } from "./ai-range-control-models";

const TRACK_W = 280;
// Thumb centre sits 16px inside each end of the track.
const INSET = 16;
const MIN = INSET;
const MAX = TRACK_W - INSET;

// Critically damped (bounce 0): the thumb lands on the stop and stays inside the track — no overshoot.
const SETTLE = { bounce: 0, duration: 0.32, type: "spring" } as const;
const JUMP = { bounce: 0, duration: 0.24, type: "spring" } as const;
const COLOR = { duration: 0.22, ease: "easeInOut" } as const;

const clamp = (v: number) => Math.min(MAX, Math.max(MIN, v));
const posFor = (i: number, n: number) =>
  n < 2 ? MIN : MIN + (i * (MAX - MIN)) / (n - 1);
const nearest = (x: number, n: number) =>
  n < 2
    ? 0
    : Math.max(
        0,
        Math.min(n - 1, Math.round(((x - MIN) / (MAX - MIN)) * (n - 1)))
      );

/* six barbed arms about the flower's centre */
const SNOWFLAKE = Array.from({ length: 6 }, (_, i) => {
  const a = (i * Math.PI) / 3;
  const at = (r: number, off = 0) => `${(15 + r * Math.sin(a + off)).toFixed(2)} ${(15.28 - r * Math.cos(a + off)).toFixed(2)}`;
  return `M${at(0)}L${at(7.6)}M${at(6.2, 0.36)}L${at(4)}L${at(6.2, -0.36)}`;
}).join("");

interface Props {
  levels: string[];
  index: number;
  label: string;
  onChange: (index: number) => void;
}

export const RangeTrack = ({ levels, index, label, onChange }: Props) => {
  const n = levels.length;
  const levelName = levels[index];
  const tone = toneFor(levelName);
  const max = isMax(levelName);
  const reduce = useReducedMotion();
  const trackRef = useRef<HTMLDivElement>(null);
  const x = useMotionValue(posFor(index, n));
  const anim = useRef<AnimationPlaybackControls | null>(null);
  const drag = useRef<{ id: number; offset: number } | null>(null);
  const live = useRef(index);
  const [pressed, setPressed] = useState(false);

  // Decorative: the flower turns as it travels. Rotation only — it never moves the thumb off its axis.
  const spin = useTransform(x, [MIN, MAX], [0, 240]);
  const rotate = useSpring(spin, { damping: 40, stiffness: 320 });
  const fillClip = useTransform(
    x,
    (v) => `inset(0 ${Math.max(0, TRACK_W - v)}px 0 0 round 9px)`
  );

  const runTo = (target: number, transition: typeof SETTLE | typeof JUMP) => {
    anim.current?.stop();
    if (reduce) {
      x.set(target);
      return;
    }
    anim.current = animate(x, target, transition);
  };

  // External index / level-count changes (keyboard, model switch) → settle the thumb there.
  useEffect(() => {
    live.current = index;
    if (drag.current) {
      return;
    }
    runTo(posFor(index, n), SETTLE);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, n]);

  const localX = (clientX: number) =>
    clientX - (trackRef.current?.getBoundingClientRect().left ?? 0);

  const commit = (i: number) => {
    if (i !== live.current) {
      live.current = i;
      onChange(i);
    }
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (n < 2 || drag.current || e.button !== 0) {
      return;
    }
    // Ignore extra touches mid-drag.
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* pointer already released — drag still works while inside the track */
    }
    (
      e.currentTarget.querySelector("[role=slider]") as HTMLElement | null
    )?.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
    const px = localX(e.clientX);
    const onThumb = Math.abs(px - x.get()) <= 21;
    // Grab the thumb where you touched it; a click on the bare track jumps there.
    drag.current = { id: e.pointerId, offset: onThumb ? x.get() - px : 0 };
    setPressed(true);
    if (onThumb) {
      anim.current?.stop();
    } else {
      const target = clamp(px);
      runTo(target, JUMP);
      commit(nearest(target, n));
    }
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) {
      return;
    }
    anim.current?.stop();
    // Hard-clamped to the track: x only, never past either end.
    const v = clamp(localX(e.clientX) + d.offset);
    x.set(v);
    commit(nearest(v, n));
  };

  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) {
      return;
    }
    drag.current = null;
    setPressed(false);
    // Land on the nearest stop — predictable, no flick.
    const i = nearest(x.get(), n);
    commit(i);
    runTo(posFor(i, n), SETTLE);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (n < 2) {
      return;
    }
    let next = live.current;
    if (e.key === "ArrowRight" || e.key === "ArrowUp") {
      next += 1;
    } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
      next -= 1;
    } else if (e.key === "Home") {
      next = 0;
    } else if (e.key === "End") {
      next = n - 1;
    } else {
      return;
    }
    e.preventDefault();
    next = Math.max(0, Math.min(n - 1, next));
    // Keyboard is high-frequency: move instantly, no settle animation.
    anim.current?.stop();
    x.set(posFor(next, n));
    commit(next);
  };

  return (
    <div
      ref={trackRef}
      className="prange__track"
      data-disabled={n < 2 || undefined}
      data-max={max || undefined}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    >
      <motion.div className="prange__fill" style={{ clipPath: fillClip }}>
        <motion.div
          className="prange__tone"
          initial={false}
          animate={{ backgroundColor: tone.fill }}
          transition={COLOR}
        />
        <motion.div
          className="prange__tone prange__tone--max"
          initial={false}
          animate={{ opacity: max ? 1 : 0 }}
          transition={COLOR}
        />
        <AnimatePresence>
          {max && <MaxIllustration key="max" />}
        </AnimatePresence>
      </motion.div>

      <AnimatePresence initial={false}>
        {levels.map((_, i) => (
          <motion.span
            key={i}
            className="prange__stop"
            data-on={i <= index || undefined}
            initial={{ opacity: 0, x: posFor(i, n) }}
            animate={{ opacity: max ? 0 : 1, x: posFor(i, n) }}
            exit={{ opacity: 0, transition: { duration: 0.12 } }}
            transition={{ opacity: COLOR, x: SETTLE }}
          />
        ))}
      </AnimatePresence>

      <motion.div
        className="prange__thumb"
        style={{ x }}
        role="slider"
        tabIndex={n < 2 ? -1 : 0}
        aria-label={`${label} reasoning effort`}
        aria-valuemin={0}
        aria-valuemax={Math.max(0, n - 1)}
        aria-valuenow={index}
        aria-valuetext={levelName}
        aria-disabled={n < 2 || undefined}
        aria-orientation="horizontal"
        onKeyDown={onKeyDown}
      >
        <motion.div
          className="prange__press"
          animate={{ scale: pressed ? 0.94 : 1 }}
          transition={{ duration: 0.14, ease: [0.23, 1, 0.32, 1] }}
        >
          <span className="prange__grip">
            <motion.svg
              viewBox="0 0 30.001 30.5677"
              fill="none"
              aria-hidden
              className="prange__flower"
              style={{ rotate: reduce ? 0 : rotate }}
            >
              <path
                d="M10.7959 2.36523C12.51 -0.726053 16.9277 -0.802485 18.748 2.22754L19.793 3.96777L21.7676 3.48926C24.8655 2.73793 27.6474 5.26487 27.4336 8.25586C30.1317 9.56566 30.9293 13.2402 28.7295 15.5479L27.5146 16.8213L28.4209 18.3291C30.2413 21.3592 28.0988 25.2237 24.5645 25.2852L22.5342 25.3203L21.9629 27.2686C21.0644 30.3277 17.4834 31.4738 15 29.792C12.5166 31.4732 8.93647 30.3274 8.03809 27.2686L7.54199 25.5801L5.78418 25.6113C2.25003 25.6728 -0.0259831 21.8854 1.6875 18.7939L2.67188 17.0166L1.27148 15.5479C-0.927976 13.2407 -0.131461 9.56631 2.56543 8.25586C2.35172 5.26491 5.13545 2.73789 8.2334 3.48926L9.94238 3.90332L10.7959 2.36523Z"
                fill="white"
              />
              {/* a snowflake pressed into it, so the turn can be seen */}
              <motion.path
                d={SNOWFLAKE}
                strokeWidth={1.35}
                strokeLinecap="round"
                initial={false}
                animate={{ stroke: tone.fill }}
                transition={COLOR}
              />
            </motion.svg>
          </span>
        </motion.div>
      </motion.div>
    </div>
  );
};
