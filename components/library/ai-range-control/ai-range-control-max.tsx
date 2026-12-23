"use client";

import { motion } from "motion/react";

/**
 * Max-only illustration that lives inside the filled track.
 * A small constellation that grows denser and brighter toward the thumb — energy gathering at the head.
 * Entrance radiates outward from the thumb (the cause), exits all at once.
 */

const EASE_OUT = [0.23, 1, 0.32, 1] as const;
const EASE_IN_OUT = [0.77, 0, 0.175, 1] as const;
// Roughly where the thumb's leading edge sits at Max.
const HEAD = 162;

interface Mark {
  x: number;
  y: number;
  r: number;
  o: number;
}

const SPARKS: Mark[] = [
  { o: 1, r: 4.6, x: 150, y: 8 },
  { o: 0.75, r: 3.1, x: 126, y: 16.5 },
  { o: 0.6, r: 2.5, x: 99, y: 7.5 },
  { o: 0.55, r: 3.2, x: 73, y: 15.5 },
  { o: 0.4, r: 2, x: 46, y: 8.5 },
  { o: 0.3, r: 2.4, x: 22, y: 15.5 },
];

const DOTS: Mark[] = [
  { o: 0.85, r: 1, x: 157, y: 17.5 },
  { o: 0.6, r: 0.85, x: 137, y: 5.5 },
  { o: 0.5, r: 0.9, x: 112, y: 19 },
  { o: 0.45, r: 0.75, x: 86, y: 10.5 },
  { o: 0.35, r: 0.8, x: 59, y: 19 },
  { o: 0.28, r: 0.7, x: 33, y: 6 },
  { o: 0.22, r: 0.6, x: 11, y: 11.5 },
];

const star = ({ x, y, r }: Mark) =>
  `M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z`;

// Delay grows with distance from the thumb; whole cascade stays under ~200ms.
const delayFor = (x: number) => (Math.max(0, HEAD - x) / HEAD) * 0.18;

export const MaxIllustration = () => (
  <motion.div
    className="prange__max"
    aria-hidden
    initial={{ opacity: 1 }}
    exit={{ opacity: 0, transition: { duration: 0.12, ease: EASE_OUT } }}
  >
    {/* One pass of light toward the thumb, on arrival only. */}
    <motion.span
      className="prange__light"
      initial={{ x: -72 }}
      animate={{ x: 280 }}
      transition={{ duration: 0.6, ease: EASE_IN_OUT }}
    />
    <svg
      className="prange__sparks"
      width="100%"
      height="100%"
      viewBox="0 0 192 24"
      preserveAspectRatio="xMidYMid slice"
    >
      {DOTS.map((d) => (
        <motion.circle
          key={`d${d.x}`}
          cx={d.x}
          cy={d.y}
          r={d.r}
          fill="#fff"
          initial={{ opacity: 0, scale: 0.4 }}
          animate={{ opacity: d.o, scale: 1 }}
          transition={{
            delay: delayFor(d.x),
            duration: 0.24,
            ease: EASE_OUT,
          }}
        />
      ))}
      {SPARKS.map((s) => (
        <motion.path
          key={`s${s.x}`}
          d={star(s)}
          fill="#fff"
          initial={{ opacity: 0, rotate: -45, scale: 0.5 }}
          animate={{ opacity: s.o, rotate: 0, scale: 1 }}
          transition={{
            delay: delayFor(s.x),
            duration: 0.28,
            ease: EASE_OUT,
          }}
        />
      ))}
    </svg>
  </motion.div>
);
