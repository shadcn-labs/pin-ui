"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { CodeCard } from "./code-stream-card";
import { DEFAULT_PROMPT, pickSnippet } from "./code-stream-snippets";
import "./code-stream.css";

/**
 * Code Stream — an assistant writing code, from the prompt to the last brace.
 *
 * The prompt lands, a card opens under it at its finished height and thinks,
 * then the code streams in: small bursts that resolve out of a soft blur,
 * coloured as they arrive, with the current line lit. When it is done the
 * card says how many lines it wrote and how long that took, and the copy
 * button wakes up. The answer follows the prompt, so ask for something in
 * Python or TypeScript and it is written in that.
 */

export type CodeStreamProps = {
  theme?: "light" | "dark";
  /** Take the container's whole box. Without it the scene is as tall as the thread. */
  fill?: boolean;
  /** What is asked for. */
  prompt?: string;
  /** Change it to start over: wire it to a reload button of your own. */
  run?: number;
};

const EASE_OUT = [0.23, 1, 0.32, 1] as const;
// a beat of empty stage before the prompt lands
const BUBBLE_DELAY_MS = 300;
// card arrives as the bubble settles
const CARD_DELAY_MS = 420;

export default function CodeStream({ theme = "dark", fill = false, prompt = DEFAULT_PROMPT, run = 0 }: CodeStreamProps) {
  const reduce = useReducedMotion();
  const [runId, setRunId] = useState(0);
  const [showCard, setShowCard] = useState(false);
  const [busy, setBusy] = useState(false);

  const bubbleTimer = useRef<number | undefined>(undefined);
  const cardTimer = useRef<number | undefined>(undefined);
  const counter = useRef(0);

  const play = useCallback(() => {
    window.clearTimeout(bubbleTimer.current);
    window.clearTimeout(cardTimer.current);
    setShowCard(false);
    setBusy(true);
    // clear the stage (old turn exits)
    setRunId(0);
    bubbleTimer.current = window.setTimeout(() => {
      counter.current += 1;
      setRunId(counter.current);
      cardTimer.current = window.setTimeout(
        () => setShowCard(true),
        CARD_DELAY_MS
      );
    }, BUBBLE_DELAY_MS);
  }, []);

  // on arrival, and again whenever `run` changes
  useEffect(() => {
    play();
    return () => {
      window.clearTimeout(bubbleTimer.current);
      window.clearTimeout(cardTimer.current);
    };
  }, [play, run]);

  const snippet = useMemo(() => pickSnippet(prompt), [prompt]);

  return (
    <div className="pcode" data-theme={theme} data-fill={fill || undefined}>
      <div className="pcode__column">
        {/* Short viewports scale the thread to fit. */}
        <div
          className="pcode__thread"
          role="log"
          aria-live="polite"
          aria-busy={busy}
        >
          <AnimatePresence mode="wait">
            {runId > 0 && (
              <motion.div
                key={runId}
                className="pcode__turn"
                exit={{
                  filter: "blur(4px)",
                  opacity: 0,
                  transition: { duration: 0.18, ease: EASE_OUT },
                  y: reduce ? 0 : -8,
                }}
              >
                <motion.div
                  layout="position"
                  className="pcode__ask"
                  transition={{ layout: { duration: 0.5, ease: EASE_OUT } }}
                >
                  <motion.p
                    className="pcode__prompt"
                    initial={
                      reduce
                        ? { opacity: 0 }
                        : {
                            filter: "blur(4px)",
                            opacity: 0,
                            scale: 0.94,
                            y: 16,
                          }
                    }
                    animate={{
                      filter: "blur(0px)",
                      opacity: 1,
                      scale: 1,
                      y: 0,
                    }}
                    transition={{ bounce: 0.18, duration: 0.5, type: "spring" }}
                    style={{ transformOrigin: "100% 50%" }}
                  >
                    {prompt}
                  </motion.p>
                </motion.div>

                {showCard && (
                  <CodeCard
                    key={runId}
                    snippet={snippet}
                    onSettled={() => setBusy(false)}
                  />
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
