"use client";

import {
  AnimatePresence,
  MotionConfig,
  motion,
  useReducedMotion,
} from "motion/react";
import { useEffect, useId, useRef, useState } from "react";
import type { CSSProperties, ReactNode, Ref } from "react";

import { SourceGlyph, sourceMeta } from "./thinking-timeline-glyph";
import type { SourceKind } from "./thinking-timeline-glyph";
import ThinkingMark from "./thinking-timeline-mark";
import Tooltip from "./thinking-timeline-tooltip";
import "./thinking-timeline.css";

/**
 * Thinking Timeline — an agent's reasoning, shown as it happens.
 *
 * A mark breathes while the seconds count. It searches, the sources it found
 * settle out of their skeletons, and each step takes its place on the rail
 * with the live one shimmering until the last is ticked. The header folds the
 * whole thing away at any point without replaying it.
 */

/* One easing family for the whole component (choreograph: shared timing family). */
const EASE_OUT = [0.23, 1, 0.32, 1] as const;
const ENTER = { duration: 0.24, ease: EASE_OUT };
// Exits are shorter than entrances.
const EXIT = { duration: 0.16, ease: EASE_OUT };

interface Source {
  kind: SourceKind;
  label: string;
  detail: string;
}

/* Original scenario: an agent getting a Christmas release out. Order is shuffled on every run. */
const ALL_SOURCES: Source[] = [
  {
    detail: "6 issues in scope · 1 blocked",
    kind: "linear",
    label: "Linear – Christmas drop",
  },
  {
    detail: "4 open PRs tagged christmas",
    kind: "github",
    label: "GitHub – Open pull requests",
  },
  {
    detail: "Snow studies · 12 frames",
    kind: "figma",
    label: "Figma – Snow studies",
  },
  {
    detail: "Gift list · edited 2h ago",
    kind: "notion",
    label: "Notion – Gift list",
  },
  {
    detail: "Error rate down 18% this week",
    kind: "sentry",
    label: "Sentry – Error trends",
  },
  {
    detail: "6 preview deployments ready",
    kind: "vercel",
    label: "Vercel – Preview builds",
  },
  {
    detail: "Christmas week · Dec 21–25",
    kind: "calendar",
    label: "Calendar – Christmas week",
  },
];
const VISIBLE_SOURCES = 4;

const STEPS = [
  "Reading 7 sources on the Christmas drop",
  "Matching open pull requests to the gift list",
  "Checking every card for snow and ribbon",
  "Drafting the notes for Christmas Eve",
];

const shuffle = <T,>(items: T[]): T[] => {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/*
 * Phase machine
 *  0     thinking, header only
 *  1     "Searching" row in, chip skeletons shimmering
 *  2     chips resolved → "Searched"
 *  3…6   step (phase-3) active, earlier steps done
 *  7     finished
 */
const PHASE_DURATIONS = [450, 1300, 550, 1500, 1500, 1500, 1500];
const FINISHED = 7;

/* Non-uniform stagger: gaps shrink 50 → 40 → 30ms, whole group lands < 300ms. */
const CHIP_DELAYS = [0, 0.05, 0.09, 0.12, 0.15];

const COPY = {
  finished: "Wrapped and ready",
  searched: "Searched 7 sources",
  searching: "Searching 7 sources",
  thinking: "Thinking",
  thought: (s: number) => `Thought for ${s}s`,
};

const STATUS = [
  COPY.thinking,
  COPY.searching,
  COPY.searched,
  ...STEPS,
  COPY.finished,
];

/* Elapsed seconds derived from a start timestamp (never drifts); freezes when finished. */
const useElapsedSeconds = (stopped: boolean) => {
  const start = useRef(0);
  const [s, setS] = useState(1);
  useEffect(() => {
    start.current = performance.now();
  }, []);
  useEffect(() => {
    const read = () =>
      Math.max(1, Math.ceil((performance.now() - start.current) / 1000));
    if (stopped) {
      setS(read());
      return;
    }
    const id = window.setInterval(() => setS(read()), 200);
    return () => window.clearInterval(id);
  }, [stopped]);
  return s;
};

/* Number ticker: each new second rolls up from below; old one rolls out the top. */
const Ticker = ({ value, reduce }: { value: number; reduce: boolean }) => (
  <span className="pthink__ticker">
    <AnimatePresence mode="popLayout" initial={false}>
      <motion.span
        key={value}
        className="pthink__tick"
        initial={{ filter: "blur(1.5px)", opacity: 0, y: reduce ? 0 : "60%" }}
        animate={{ filter: "blur(0px)", opacity: 1, y: 0 }}
        exit={{
          filter: "blur(1.5px)",
          opacity: 0,
          transition: EXIT,
          y: reduce ? 0 : "-60%",
        }}
        transition={{ duration: 0.2, ease: EASE_OUT }}
      >
        {value}
      </motion.span>
    </AnimatePresence>
  </span>
);

/* 24px frame with a circular clip; the globe sits at inset 8.33% / -3.75%. Inline SVG, so no asset files. */
const SearchedIcon = ({
  searching,
  reduce,
}: {
  searching: boolean;
  reduce: boolean;
}) => (
  <span className="pthink__globe" aria-hidden>
    <span className="pthink__globeClip">
      {/* Scanning wobble while searching; motion retargets from the live angle back to rest. */}
      <motion.span
        className="pthink__globeSpin"
        animate={
          searching && !reduce
            ? { rotate: [0, -14, 10, 0], scale: [1, 1.04, 1.04, 1] }
            : { rotate: 0, scale: 1 }
        }
        transition={
          searching && !reduce
            ? { duration: 1.3, ease: "easeInOut", repeat: Infinity }
            : { bounce: 0.2, duration: 0.45, type: "spring" }
        }
      >
        <svg
          width={21.5}
          height={21.5}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.6}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="pthink__svg"
        >
          <circle cx="12" cy="12" r="9.5" />
          <path d="M2.5 12h19M12 2.5c2.6 2.6 3.9 5.8 3.9 9.5s-1.3 6.9-3.9 9.5c-2.6-2.6-3.9-5.8-3.9-9.5S9.4 5.1 12 2.5Z" />
        </svg>
      </motion.span>
    </span>
  </span>
);

/* Cause → effect: the disc lands, then the tick draws (second delay ≈ first duration). */
const CheckIcon = ({ reduce }: { reduce: boolean }) => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 16 16"
    aria-hidden
    className="pthink__svg"
  >
    <motion.circle
      cx="8"
      cy="8"
      r="8"
      fill="var(--pthink-brand)"
      style={{ transformOrigin: "8px 8px" }}
      initial={{ opacity: 0, scale: reduce ? 1 : 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ bounce: 0.25, duration: 0.4, type: "spring" }}
    />
    <motion.path
      d="M4.8 8.2 7 10.3 11.2 5.9"
      fill="none"
      stroke="#fff"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      initial={{ pathLength: 0 }}
      animate={{ pathLength: 1 }}
      transition={{ delay: 0.16, duration: 0.26, ease: EASE_OUT }}
    />
  </svg>
);

/*
 * Active step = the brand's upright petal (Figma "Group 2 1", Vector_3) as a tiny pink triangle;
 * done = a quiet grey dot. Crossfade + scale only (transform/opacity), so no layout work.
 * The viewBox centres the triangle's centroid (its visual centre), not its bounding box — optical alignment.
 */
const PETAL =
  "M18.1177 8.53704C17.0892 6.82491 14.5929 6.86832 13.6244 8.61514L8.47818 17.8976C7.50975 19.6444 8.79546 21.7845 10.7925 21.7498L21.4044 21.5654C23.4014 21.5307 24.612 19.3472 23.5834 17.635L18.1177 8.53704Z";

const StepIndicator = ({ state }: { state: "active" | "done" }) => (
  <span
    className="pthink__dot"
    aria-hidden
  >
    <svg
      width="10"
      height="10"
      viewBox="7 7.8 18 18"
      className="pthink__svg pthink__svg--open"
    >
      {/* Halo pulses outward from the triangle's centroid while active. */}
      <path
        d={PETAL}
        className={state === "active" ? "pthink__halo pthink__halo--on" : "pthink__halo"}
      />
      <path
        d={PETAL}
        className={state === "active" ? "pthink__petal pthink__petal--on" : "pthink__petal"}
      />
      <circle
        cx="16"
        cy="16.8"
        r="3.4"
        className={state === "active" ? "pthink__rest" : "pthink__rest pthink__rest--on"}
      />
    </svg>
  </span>
);
const Timeline = ({ onDone }: { onDone?: () => void }) => {
  const bodyId = useId();
  const reduce = useReducedMotion();
  // Shuffled once per run (chips only render client-side after the first phases, so no hydration mismatch).
  const [sources] = useState(() => shuffle(ALL_SOURCES));
  const SOURCES = sources.slice(0, VISIBLE_SOURCES);
  const MORE_SOURCES = sources.slice(VISIBLE_SOURCES);
  const [phase, setPhase] = useState(0);
  const [open, setOpen] = useState(true);
  const [showMore, setShowMore] = useState(false);
  const elapsed = useElapsedSeconds(phase >= FINISHED);

  useEffect(() => {
    if (phase >= FINISHED) {
      return;
    }
    const t = window.setTimeout(
      () => setPhase((p) => p + 1),
      PHASE_DURATIONS[phase]
    );
    return () => window.clearTimeout(t);
  }, [phase]);

  const done = phase >= FINISHED;
  const onDoneRef = useRef(onDone);
  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);
  useEffect(() => {
    if (done) {
      onDoneRef.current?.();
    }
  }, [done]);
  const searchedVisible = phase >= 1;
  const chipsResolved = phase >= 2;
  const activeStep = phase >= 3 && phase < FINISHED ? phase - 3 : -1;
  const visibleSteps = phase >= 3 ? Math.min(phase - 2, STEPS.length) : 0;

  const rise = reduce ? 0 : 4;
  const rowEnter = {
    animate: { opacity: 1, y: 0 },
    initial: { opacity: 0, y: rise },
    transition: ENTER,
  };
  const swap = {
    animate: { filter: "blur(0px)", opacity: 1, y: 0 },
    exit: {
      filter: "blur(2px)",
      opacity: 0,
      transition: EXIT,
      y: reduce ? 0 : -6,
    },
    initial: { filter: "blur(2px)", opacity: 0, y: reduce ? 0 : 6 },
    transition: ENTER,
  };

  return (
    <MotionConfig reducedMotion="user" transition={ENTER}>
      <section className="pthink__section" aria-busy={!done}>
        {/* Screen readers get one concise status, not every animated node. */}
        <span className="pthink__sr" aria-live="polite">
          {STATUS[phase]}
        </span>

        {/* ── Header ─────────────────────────────────────── */}
        <button
          type="button"
          className="pthink__header"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls={bodyId}
        >
          <span className="pthink__mark">
            <ThinkingMark active={!done} reduce={!!reduce} />
          </span>
          <span className="pthink__label">
            <AnimatePresence mode="popLayout" initial={false}>
              {done ? (
                <motion.span
                  key="done"
                  className="pthink__title pthink__title--done"
                  {...swap}
                >
                  {COPY.thought(elapsed)}
                </motion.span>
              ) : (
                <motion.span
                  key="thinking"
                  className="pthink__title"
                  {...swap}
                >
                  <span className="pthink__shimmer">{COPY.thinking}</span>
                  <span className="pthink__seconds">
                    <Ticker value={elapsed} reduce={!!reduce} />s
                  </span>
                </motion.span>
              )}
            </AnimatePresence>
          </span>
          <motion.svg
            layout="position"
            className="pthink__chevron"
            width="12"
            height="12"
            viewBox="0 0 12 12"
            aria-hidden
          >
            <path
              d="M3 4.5 6 7.5 9 4.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </motion.svg>
        </button>

        {/* ── Body: stays mounted so reopening never replays row entrances ── */}
        {/* CSS grid-rows accordion: a transition (retargets mid-flight), no per-frame JS. */}
        <div
          id={bodyId}
          className="pthink__body"
          data-open={open || undefined}
          inert={!open}
        >
          <div className="pthink__bodyClip">
            <div className="pthink__rows">
              {searchedVisible && (
                <motion.div className="pthink__search" {...rowEnter}>
                  <div className="pthink__row">
                    <span className="pthink__rail pthink__rail--row">
                      <SearchedIcon
                        searching={!chipsResolved}
                        reduce={!!reduce}
                      />
                    </span>
                    <span className="pthink__label">
                      <AnimatePresence mode="popLayout" initial={false}>
                        <motion.span
                          key={chipsResolved ? "searched" : "searching"}
                          className="pthink__quiet"
                          {...swap}
                        >
                          {chipsResolved ? COPY.searched : COPY.searching}
                        </motion.span>
                      </AnimatePresence>
                    </span>
                  </div>

                  <div className="pthink__sources">
                    <span
                      className="pthink__line"
                      aria-hidden
                    />
                    <div className="pthink__chips">
                      <AnimatePresence mode="popLayout" initial={false}>
                        {!chipsResolved &&
                          [...SOURCES.map((s) => s.label), "more"].map(
                            (key, i) => (
                              /* Skeleton = an invisible copy of the real chip → identical geometry, zero layout shift. */
                              <motion.span
                                key={`sk-${key}`}
                                className={key === "more" ? "pthink__chip pthink__chip--bone pthink__chip--more" : "pthink__chip pthink__chip--bone"}
                                style={{ "--i": i } as CSSProperties}
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0, transition: EXIT }}
                                aria-hidden
                              >
                                {key === "more" ? (
                                  <span className="pthink__ghost">
                                    +{MORE_SOURCES.length} more
                                  </span>
                                ) : (
                                  <>
                                    <span
                                      className="pthink__ghostDot"
                                    />
                                    <span
                                      className="pthink__ghost pthink__chipText"
                                    >
                                      {key}
                                    </span>
                                  </>
                                )}
                              </motion.span>
                            )
                          )}
                        {chipsResolved &&
                          [...SOURCES, ...(showMore ? MORE_SOURCES : [])].map(
                            (s, i) => (
                              <Tooltip
                                key={s.label}
                                content={
                                  <>
                                    <span className="pthink__tipTitle">
                                      {sourceMeta(s.kind).domain}
                                      <svg
                                        width="9"
                                        height="9"
                                        viewBox="0 0 10 10"
                                        aria-hidden
                                      >
                                        <path
                                          d="M3 1.5h5.5V7M8.5 1.5 1.5 8.5"
                                          fill="none"
                                          stroke="currentColor"
                                          strokeWidth="1.3"
                                          strokeLinecap="round"
                                          strokeLinejoin="round"
                                        />
                                      </svg>
                                    </span>
                                    <span className="pthink__tipDetail">
                                      {s.detail}
                                    </span>
                                  </>
                                }
                              >
                                {({ ref, ...trigger }) => (
                                  <motion.a
                                    ref={ref as Ref<HTMLAnchorElement>}
                                    {...trigger}
                                    href={`https://${sourceMeta(s.kind).domain}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    layout="position"
                                    className="pthink__chip pthink__chip--link"
                                    initial={{
                                      opacity: 0,
                                      scale: reduce ? 1 : 0.97,
                                      y: rise,
                                    }}
                                    animate={{ opacity: 1, scale: 1, y: 0 }}
                                    transition={{
                                      ...ENTER,
                                      delay:
                                        i < SOURCES.length
                                          ? CHIP_DELAYS[i]
                                          : CHIP_DELAYS[i - SOURCES.length],
                                    }}
                                  >
                                    <SourceGlyph kind={s.kind} />
                                    <span className="pthink__chipText">
                                      {s.label}
                                    </span>
                                  </motion.a>
                                )}
                              </Tooltip>
                            )
                          )}
                        {chipsResolved && !showMore && (
                          <motion.button
                            key="more"
                            type="button"
                            layout="position"
                            className="pthink__chip pthink__chip--more pthink__chip--button"
                            onClick={() => setShowMore(true)}
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0, transition: EXIT }}
                            transition={{ ...ENTER, delay: CHIP_DELAYS[4] }}
                          >
                            +{MORE_SOURCES.length} more
                          </motion.button>
                        )}
                      </AnimatePresence>
                    </div>
                  </div>
                </motion.div>
              )}

              {visibleSteps > 0 && (
                <ol className="pthink__steps">
                  {STEPS.slice(0, visibleSteps).map((label, i) => {
                    const state = i === activeStep ? "active" : "done";
                    return (
                      <motion.li
                        key={label}
                        className="pthink__step"
                        {...rowEnter}
                      >
                        <span className="pthink__rail">
                          <span
                            className="pthink__line pthink__line--step"
                            aria-hidden
                          />
                          <StepIndicator state={state} />
                        </span>
                        <span
                          className={state === "active" ? "pthink__stepText pthink__shimmer" : "pthink__stepText"}
                        >
                          {label}
                        </span>
                      </motion.li>
                    );
                  })}
                </ol>
              )}

              {done && (
                <motion.div className="pthink__row" {...rowEnter}>
                  <span className="pthink__rail pthink__rail--row">
                    <span
                      className="pthink__line pthink__line--end"
                      aria-hidden
                    />
                    <CheckIcon reduce={!!reduce} />
                  </span>
                  <span className="pthink__finished">
                    {COPY.finished}
                  </span>
                </motion.div>
              )}
            </div>
          </div>
        </div>
      </section>
    </MotionConfig>
  );
};

export type ThinkingTimelineProps = {
  theme?: "light" | "dark";
  /** Called once the last step is ticked. */
  onDone?: () => void;
  /** Change it to start over: wire it to a reload button of your own. */
  run?: number;
};

/* The card grows with the timeline rather than jumping a row at a time. */
const AutoHeight = ({ children }: { children: ReactNode }) => {
  const innerRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | "auto">("auto");

  useEffect(() => {
    const el = innerRef.current;
    if (!el) {
      return;
    }
    const ro = new ResizeObserver(() => setHeight(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <motion.div initial={false} animate={{ height }} transition={{ duration: 0.36, ease: EASE_OUT }}>
      <div className="pthink__inner" ref={innerRef}>
        {children}
      </div>
    </motion.div>
  );
};

export default function ThinkingTimeline({ theme = "dark", onDone, run = 0 }: ThinkingTimelineProps) {
  return (
    <div className="pthink" data-theme={theme}>
      <AutoHeight>
        {/* Remounting by key restarts every timer and animation from zero. */}
        <Timeline
          key={run}
          onDone={onDone}
        />
      </AutoHeight>
    </div>
  );
}
