"use client";

import { motion } from "motion/react";
import { useId } from "react";

/*
 * The Figma thinking mark, inlined so each layer can move on its own.
 * Path data is copied verbatim from the two Figma variants:
 *   A = "Group 2 1" (rounded, resting)   B = "Group 1 1" (sharp, mid-thought)
 * Petal paths share the same command structure (M C L C L C L Z), so they morph point-for-point.
 *
 * Why no continuous spin: the mark isn't 3-fold symmetric (two mirrored petals + one upright),
 * so any looping rotation has to snap back somewhere. Everything here is a yoyo instead —
 * it plays forward, then reverses — so the loop has no seam.
 */
const A = [
  "M19.8236 9.25012C21.7646 8.77933 23.4874 10.5863 22.9246 12.5027L19.9339 22.6862C19.3711 24.6026 16.9448 25.191 15.5666 23.7455L8.24277 16.0637C6.86452 14.6181 7.56804 12.2226 9.5091 11.7518L19.8236 9.25012Z",
  "M12.1764 9.25012C10.2354 8.77933 8.51256 10.5863 9.07537 12.5027L12.0661 22.6862C12.6289 24.6026 15.0552 25.191 16.4334 23.7455L23.7572 16.0637C25.1355 14.6181 24.432 12.2226 22.4909 11.7518L12.1764 9.25012Z",
  "M18.1177 8.53704C17.0892 6.82491 14.5929 6.86832 13.6244 8.61514L8.47818 17.8976C7.50975 19.6444 8.79546 21.7845 10.7925 21.7498L21.4044 21.5654C23.4014 21.5307 24.612 19.3472 23.5834 17.635L18.1177 8.53704Z",
];
const B = [
  "M22.7351 8.54391C23.3821 8.38698 23.9564 8.98932 23.7688 9.62811L19.0897 25.5608C18.9021 26.1996 18.0934 26.3957 17.6339 25.9139L6.17544 13.8953C5.71602 13.4134 5.95049 12.615 6.59753 12.458L22.7351 8.54391Z",
  "M9.26486 8.54391C8.61786 8.38698 8.04359 8.98932 8.23118 9.62811L12.9103 25.5608C13.0979 26.1996 13.9066 26.3957 14.3661 25.9139L25.8246 13.8953C26.284 13.4134 26.0495 12.615 25.4025 12.458L9.26486 8.54391Z",
  "M16.5749 5.96887C16.232 5.39818 15.3999 5.41263 15.0771 5.9949L7.02551 20.5178C6.7027 21.1001 7.13124 21.8135 7.79693 21.8019L24.4 21.5133C25.0656 21.5018 25.4691 20.7739 25.1263 20.2032L16.5749 5.96887Z",
];
const CORE_A =
  "M17.5051 15.0955C16.8089 13.9367 15.1194 13.9661 14.464 15.1483C13.8085 16.3306 14.6787 17.7791 16.0303 17.7556C17.3819 17.7321 18.2013 16.2543 17.5051 15.0955Z";
const CORE_B =
  "M16.7102 13.7723C16.3674 13.2016 15.5352 13.216 15.2124 13.7983L13.7155 16.4983C13.3927 17.0806 13.8212 17.794 14.4869 17.7824L17.5737 17.7288C18.2394 17.7172 18.6429 16.9894 18.3 16.4187L16.7102 13.7723Z";

/* Gradient geometry from variant A (Figma paint0/1/2). */
const GRADIENTS = [
  { x: 15.2785, y1: 9.174_55, y2: 24.551 },
  { x: 16.7215, y1: 9.174_55, y2: 24.551 },
  { x: 16.0533, y1: 7.278_58, y2: 21.7503 },
];

/* Mirrored petals scissor apart, the upright one breathes; core tightens at the peak. */
const PETAL_MOTION = [{ rotate: -9 }, { rotate: 9 }, { scale: 1.05 }];

const EASE_IN_OUT = [0.77, 0, 0.175, 1] as const;
// Seconds A→B; the yoyo makes a 1.7s breath.
const HALF_BEAT = 0.85;
const ORIGIN = {
  transformBox: "view-box",
  transformOrigin: "16px 16px",
} as const;

const keyframesOf = (target: { rotate?: number; scale?: number }) => ({
  rotate: [0, target.rotate ?? 0],
  scale: [1, target.scale ?? 1],
});
export default function ThinkingMark({
  active,
  reduce,
}: {
  active: boolean;
  reduce: boolean;
}) {
  const uid = useId().replaceAll(/[^a-zA-Z0-9]/g, "");
  const loop = active && !reduce;

  const breathe = (delay = 0) => ({
    delay,
    duration: HALF_BEAT,
    ease: EASE_IN_OUT,
    repeat: Infinity,
    repeatType: "mirror" as const,
  });
  // Settling from wherever the loop is — a critically damped spring, so no wobble at rest.
  const settle = { bounce: 0, duration: 0.5, type: "spring" as const };

  return (
    <svg
      width="32"
      height="32"
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden
      style={{ display: "block", overflow: "visible" }}
    >
      <defs>
        {GRADIENTS.map((g, i) => (
          <linearGradient
            key={i}
            id={`${uid}p${i}`}
            x1={g.x}
            y1={g.y1}
            x2={g.x}
            y2={g.y2}
            gradientUnits="userSpaceOnUse"
          >
            <stop stopColor="#FF9AA6" />
            <stop offset="0.5" stopColor="#FF3B57" />
            <stop offset="1" stopColor="#E60024" />
          </linearGradient>
        ))}
        <linearGradient id={`${uid}sheen`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <clipPath id={`${uid}clip`}>
          {[0, 1, 2].map((i) => (
            <use key={i} href={`#${uid}petal${i}`} />
          ))}
        </clipPath>
      </defs>

      {/* Whole mark sways a few degrees, half a beat behind the petals (follow-through). */}
      <motion.g
        style={ORIGIN}
        initial={false}
        animate={{ rotate: loop ? [0, -10] : 0 }}
        transition={loop ? breathe(0.12) : settle}
      >
        {A.map((d, i) => (
          <motion.path
            key={i}
            id={`${uid}petal${i}`}
            fill={`url(#${uid}p${i})`}
            style={ORIGIN}
            initial={false}
            animate={
              loop
                ? { d: [d, B[i]], ...keyframesOf(PETAL_MOTION[i]) }
                : { d, rotate: 0, scale: 1 }
            }
            transition={loop ? breathe(i === 2 ? 0.06 : 0) : settle}
          />
        ))}

        {/* Skeleton-style sheen: a linear band sweeping across the petals, clipped to their live shape. */}
        <g clipPath={`url(#${uid}clip)`}>
          <motion.rect
            y="2"
            width="12"
            height="28"
            fill={`url(#${uid}sheen)`}
            initial={false}
            animate={
              loop ? { opacity: 1, x: [-14, 34] } : { opacity: 0, x: 34 }
            }
            transition={
              loop
                ? {
                    opacity: { duration: 0.2 },
                    x: {
                      duration: 1.4,
                      ease: "linear",
                      repeat: Infinity,
                      repeatDelay: 0.3,
                    },
                  }
                : { duration: 0.2 }
            }
          />
        </g>

        {/* Core: the card colour (near-black on dark, white on light). Rounded at rest, sharp mid-thought — crossfaded because the two shapes have different point counts. */}
        <motion.path
          d={CORE_A}
          className="pthink__core"
          initial={false}
          animate={{ opacity: loop ? [1, 0] : 1 }}
          transition={loop ? breathe() : settle}
        />
        <motion.path
          d={CORE_B}
          className="pthink__core"
          initial={false}
          animate={{ opacity: loop ? [0, 1] : 0 }}
          transition={loop ? breathe() : settle}
        />
      </motion.g>
    </svg>
  );
}
