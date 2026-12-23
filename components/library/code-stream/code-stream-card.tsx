"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";

import { planChunks, tokenize } from "./code-stream-snippets";
import type { Snippet } from "./code-stream-snippets";

const LINE_H = 22;
const PAD_Y = 18;
const THINK_MS = 900;
const EASE_OUT = [0.23, 1, 0.32, 1] as const;

type Phase = "thinking" | "streaming" | "done";

/* Skeleton bars while thinking: width and stagger. */
const SKELETON = [
  { delay: "0ms", width: "38%" },
  { delay: "80ms", width: "62%" },
  { delay: "160ms", width: "28%" },
];

/* ───────────── Icons ───────────── */

const CodeIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
    <path
      d="M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 4.5l-3 15"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const CopyIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
    <rect
      x="8.5"
      y="8.5"
      width="12"
      height="12"
      rx="2.5"
      stroke="currentColor"
      strokeWidth="1.6"
    />
    <path
      d="M15.5 5.5V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8.5a2 2 0 0 0 2 2h.5"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
    />
  </svg>
);

const CheckIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
    <path
      d="M5 12.5l4.5 4.5L19 7.5"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

interface Props {
  snippet: Snippet;
  onSettled: () => void;
}

/* ───────────── Copy button ───────────── */

const CopyButton = ({ text, enabled }: { text: string; enabled: boolean }) => {
  const [copied, setCopied] = useState(false);
  const t = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(t.current), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      /* clipboard can be blocked in insecure contexts; still confirm visually */
    }
    setCopied(true);
    window.clearTimeout(t.current);
    t.current = window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <button
      type="button"
      className="pcode__copy"
      onClick={copy}
      disabled={!enabled}
      aria-label={copied ? "Copied" : "Copy code"}
      data-copied={copied || undefined}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={copied ? "check" : "copy"}
          className="pcode__glyph"
          initial={{ filter: "blur(4px)", opacity: 0, scale: 0.6 }}
          animate={{ filter: "blur(0px)", opacity: 1, scale: 1 }}
          exit={{ filter: "blur(4px)", opacity: 0, scale: 0.6 }}
          transition={{ bounce: 0, duration: 0.3, type: "spring" }}
        >
          {copied ? <CheckIcon /> : <CopyIcon />}
        </motion.span>
      </AnimatePresence>
    </button>
  );
};

export const CodeCard = ({ snippet, onSettled }: Props) => {
  const reduce = useReducedMotion();
  const chunks = useMemo(
    () => planChunks(tokenize(snippet.code, snippet.lang)),
    [snippet]
  );
  const totalLines = useMemo(() => snippet.code.split("\n").length, [snippet]);

  const [phase, setPhase] = useState<Phase>("thinking");
  const [count, setCount] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const timer = useRef<number | undefined>(undefined);
  const startedAt = useRef(0);
  const settledRef = useRef(onSettled);
  settledRef.current = onSettled;

  // thinking → streaming
  useEffect(() => {
    const t = window.setTimeout(() => {
      startedAt.current = performance.now();
      setPhase("streaming");
    }, THINK_MS);
    return () => window.clearTimeout(t);
  }, []);

  // stream loop: one setTimeout per chunk, cleaned up on unmount/stop
  useEffect(() => {
    if (phase !== "streaming") {
      return;
    }
    if (count >= chunks.length) {
      setElapsed(performance.now() - startedAt.current);
      setPhase("done");
      settledRef.current();
      return;
    }
    timer.current = window.setTimeout(
      () => setCount((c) => c + 1),
      chunks[count].wait
    );
    return () => window.clearTimeout(timer.current);
  }, [phase, count, chunks]);

  const visible = chunks.slice(0, count);
  const activeLine = count === 0 ? 0 : chunks[count - 1].lineAfter;
  const linesShown = phase === "thinking" ? 0 : activeLine + 1;
  const live = phase === "streaming";
  const settled = phase === "done";

  return (
    <motion.section
      className="pcode__card"
      data-phase={phase}
      aria-busy={!settled}
      initial={
        reduce
          ? { opacity: 0 }
          : { filter: "blur(4px)", opacity: 0, scale: 0.985, y: 12 }
      }
      animate={{ filter: "blur(0px)", opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.5, ease: EASE_OUT }}
      style={{ transformOrigin: "50% 0%" }}
    >
      <header className="pcode__head">
        <div className="pcode__status">
          <CodeIcon />
          <span className="pcode__lang">{snippet.label}</span>
          <span className="pcode__sep" aria-hidden />
          <span className="pcode__phase" aria-live="polite">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={phase === "streaming" ? "gen" : phase}
                className={settled ? "pcode__word" : "pcode__word pcode__word--live"}
                initial={{ filter: "blur(3px)", opacity: 0, y: reduce ? 0 : 4 }}
                animate={{ filter: "blur(0px)", opacity: 1, y: 0 }}
                exit={{ filter: "blur(3px)", opacity: 0, y: reduce ? 0 : -4 }}
                transition={{ duration: 0.22, ease: EASE_OUT }}
              >
                {phase === "thinking" && "Thinking"}
                {phase === "streaming" && "Writing code"}
                {phase === "done" &&
                  `${totalLines} lines · ${(elapsed / 1000).toFixed(1)}s`}
              </motion.span>
            </AnimatePresence>
          </span>
        </div>
        <CopyButton text={snippet.code} enabled={phase === "done"} />
      </header>

      <div
        className="pcode__body"
        style={{ height: totalLines * LINE_H + PAD_Y * 2 }}
      >
        {/* Active-line rail: follows the cursor down, transform only */}
        <div
          className="pcode__rail"
          aria-hidden
          style={{
            opacity: live ? 1 : 0,
            transform: `translateY(${PAD_Y + activeLine * LINE_H}px)`,
          }}
        />

        <AnimatePresence>
          {phase === "thinking" && (
            <motion.div
              key="skeleton"
              className="pcode__skeleton"
              aria-hidden
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.15 } }}
              transition={{ delay: 0.15, duration: 0.3 }}
            >
              {SKELETON.map((bar) => (
                <span
                  key={bar.width}
                  className="pcode__bone"
                  style={{ animationDelay: bar.delay, width: bar.width }}
                />
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        <ol
          className="pcode__lines"
          aria-hidden
        >
          {Array.from({ length: linesShown }, (_, i) => (
            <li
              key={i}
              className="pcode__line"
              data-active={(i === activeLine && live) || undefined}
            >
              {i + 1}
            </li>
          ))}
        </ol>

        <div className="pcode__scroll">
          <pre className="pcode__pre">
            <code>
              {visible.map((ch, i) => (
                // Each streamed burst resolves out of a soft blur. `backwards` (not `both`)
                // so a settled span carries no filter and descenders like "_" aren't clipped.
                <span
                  key={i}
                  className="pcode__chunk"
                >
                  {ch.pieces.map((p, j) => (
                    <span key={j} className={p.kind === "plain" ? undefined : `pcode__token--${p.kind}`}>
                      {p.text}
                    </span>
                  ))}
                </span>
              ))}
              {!settled && phase !== "thinking" && (
                <span
                  className="pcode__caret"
                  aria-hidden
                />
              )}
            </code>
          </pre>
        </div>
      </div>
    </motion.section>
  );
};
