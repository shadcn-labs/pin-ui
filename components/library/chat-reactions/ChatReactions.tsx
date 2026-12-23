"use client";

import {
  AnimatePresence,
  MotionConfig,
  motion,
  useReducedMotion,
} from "motion/react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type {
  PointerEvent as ReactPointerEvent,
  FocusEvent as ReactFocusEvent,
  ReactNode,
} from "react";
import { CheckIcon, CopyIcon, RegenerateIcon, SpeakerIcon, ThumbsDownIcon, ThumbsUpIcon } from "./chat-reactions-icons";
import "./chat-reactions.css";

/**
 * Reaction — a finished chat answer and everything you can do to it.
 *
 * The answer streams in a word at a time, then the actions land under it: copy
 * it, have it read aloud with each word lighting up as it is spoken, like it,
 * say what was wrong with it, or ask for another. The tooltips wait before the
 * first one and then follow the pointer at once.
 */

/* ------------------------------------------------------------------ */
/* Tokens                                                              */
/* ------------------------------------------------------------------ */

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

/* Equalizer bars while reading aloud: staggered so they never move in step. */
const EQ_BARS = [
  { animationDelay: "0ms", animationDuration: "900ms" },
  { animationDelay: "-300ms", animationDuration: "760ms" },
  { animationDelay: "-520ms", animationDuration: "980ms" },
];

const PROMPT =
  "Our team is fully remote this year. How do we run a Secret Santa that still feels personal and doesn't turn into admin?";

const RESPONSES = [
  "Draw names by the 12th and set one small budget so nobody has to guess. Ask everyone for three lines: something they love, something they never buy themselves, and where to post it. Then open everything together on one short call before the holidays, so the presents are the plan and the call is the party.",
  "Make the gift a small story instead of a big spend. Give each person a week to find something under a set price that reminded them of their match, and ask them to add a note saying why. Collect addresses in one private form, let one person do the posting dates, and read the notes aloud on the day.",
  "Skip the shipping altogether. Pair people up and have each one make something that fits in a message: a playlist, a recipe, a drawing, an hour of help. Share them in one thread on the same afternoon, a few minutes apart, and leave the names hidden until everyone has guessed who made what.",
];

const DOWN_REASONS = [
  "Not accurate",
  "Not helpful",
  "Too vague",
  "Missed details",
];

type Feedback = "up" | "down" | null;
type ActionId = "copy" | "speak" | "up" | "down" | "regen";
type Tip = { id: ActionId; instant: boolean } | null;

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const tokenize = (text: string) => {
  const out: { word: string; start: number }[] = [];
  const re = /\S+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    out.push({ start: m.index, word: m[0] });
  }
  return out;
};

/** Sentence chunks with their offset in the full text (Chrome stops utterances longer than ~15s). */
const sentences = (text: string) => {
  const out: { text: string; offset: number }[] = [];
  const re = /[^.!?]+[.!?]+\s*|[^.!?]+$/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m[0].trim()) {
      out.push({ offset: m.index, text: m[0] });
    }
  }
  return out;
};

/** Stream spread grows with answer length, clamped so long answers never drag. */
const streamSpread = (wordCount: number) =>
  Math.min(0.6, Math.max(0.3, wordCount * 0.011));

/** Ease-out distribution of delays: early gaps wider, later gaps tighter — a wave, not a metronome. */
const waveDelay = (i: number, n: number, total: number) => {
  if (n <= 1) {
    return 0;
  }
  const x = i / (n - 1);
  return total * (1 - (1 - x) * (1 - x));
};

const writeClipboard = async (text: string) => {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const prev = document.activeElement as HTMLElement | null;
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.append(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
    prev?.focus({ preventScroll: true });
  }
};

/* ------------------------------------------------------------------ */
/* Auto-height container (height follows content with one ease-out)    */
/* ------------------------------------------------------------------ */

const AutoHeight = ({ children }: { children: ReactNode }) => {
  const innerRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | "auto">("auto");

  useLayoutEffect(() => {
    const el = innerRef.current;
    if (!el) {
      return;
    }
    const ro = new ResizeObserver(([entry]) =>
      setHeight(
        entry.borderBoxSize?.[0]?.blockSize ?? el.getBoundingClientRect().height
      )
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <motion.div
      initial={false}
      animate={{ height }}
      transition={{ duration: 0.3, ease: EASE_OUT }}
      // Negative margin + inner padding gives blurred/offset words room so overflow never clips them.
      style={{ margin: "-4px -6px", overflow: "hidden" }}
    >
      <div ref={innerRef} style={{ padding: "4px 6px", position: "relative" }}>
        {children}
      </div>
    </motion.div>
  );
};

/* ------------------------------------------------------------------ */
/* Streamed response text                                              */
/* ------------------------------------------------------------------ */

const ResponseText = ({
  text,
  baseDelay,
  speaking,
  spokenIdx,
  reduce,
}: {
  text: string;
  baseDelay: number;
  speaking: boolean;
  spokenIdx: number;
  reduce: boolean;
}) => {
  const tokens = useMemo(() => tokenize(text), [text]);
  const n = tokens.length;
  const spread = streamSpread(n);

  return (
    <motion.p
      className="prxn__text"
      exit={{
        filter: "blur(4px)",
        opacity: 0,
        transition: { duration: 0.15, ease: EASE_OUT },
      }}
      aria-label={text}
    >
      {tokens.map((t, i) => (
        <span key={i} aria-hidden="true">
          <motion.span
            className="prxn__word"
            // Read-aloud karaoke: unspoken words recede, spoken words stay bright.
            data-unspoken={(speaking && i > spokenIdx) || undefined}
            initial={{ filter: "blur(4px)", opacity: 0, y: reduce ? 0 : 3 }}
            animate={{ filter: "blur(0px)", opacity: 1, y: 0 }}
            transition={{
              delay: reduce ? 0 : baseDelay + waveDelay(i, n, spread),
              duration: 0.32,
              ease: EASE_OUT,
            }}
          >
            {t.word}
          </motion.span>
          {i < n - 1 ? " " : null}
        </span>
      ))}
    </motion.p>
  );
};

/* ------------------------------------------------------------------ */
/* Action button + tooltip                                             */
/* ------------------------------------------------------------------ */

const ActionButton = ({
  id,
  label,
  tip,
  onTipOpen,
  onTipClose,
  onClick,
  disabled,
  active,
  liked,
  pressed,
  expanded,
  buttonRef,
  children,
}: {
  id: ActionId;
  label: string;
  tip: Tip;
  onTipOpen: (id: ActionId, instant?: boolean) => void;
  onTipClose: () => void;
  onClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
  disabled?: boolean;
  active?: boolean;
  liked?: boolean;
  pressed?: boolean;
  expanded?: boolean;
  buttonRef?: React.Ref<HTMLButtonElement>;
  children: ReactNode;
}) => {
  const open = tip?.id === id;
  // When another tooltip takes over, this one disappears instantly so the two never overlap.
  const instant = tip && open ? tip.instant : tip !== null;

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className="prxn__action"
        // Liked: the one place the brand colour appears, so it reads as the answer to your click.
        data-state={liked ? "liked" : active ? "active" : undefined}
        aria-label={label}
        aria-pressed={pressed}
        aria-expanded={expanded}
        disabled={disabled}
        onClick={onClick}
        onPointerEnter={(e: ReactPointerEvent) => {
          if (e.pointerType === "mouse") {
            onTipOpen(id);
          }
        }}
        onPointerLeave={(e: ReactPointerEvent) => {
          if (e.pointerType === "mouse") {
            onTipClose();
          }
        }}
        onFocus={(e: ReactFocusEvent<HTMLButtonElement>) => {
          if (e.currentTarget.matches(":focus-visible")) {
            onTipOpen(id, true);
          }
        }}
        onBlur={onTipClose}
      >
        {children}
      </button>
      <span
        className="prxn__tip"
        data-open={(open && !disabled) || undefined}
        data-instant={instant || undefined}
        aria-hidden="true"
      >
        {label}
      </span>
    </>
  );
};

/* Six short lines that land with the thumbs-up peak */
const BURST_ANGLES = [0, 60, 120, 180, 240, 300];
const Burst = () => (
  <span className="prxn__burst" aria-hidden="true">
    {BURST_ANGLES.map((a, i) => (
      <span
        key={a}
        style={{
          inset: 0,
          position: "absolute",
          transform: `rotate(${a}deg)`,
        }}
      >
        <motion.i
          className="prxn__ray"
          initial={{ opacity: 0, scaleY: 0.5, y: -9 }}
          animate={{ opacity: [0, 1, 0], scaleY: [0.5, 1, 0.3], y: -15 }}
          transition={{
            delay: 0.08 + (i === 0 ? 0 : 0.03),
            duration: 0.38,
            ease: EASE_OUT,
          }}
        />
      </span>
    ))}
  </span>
);

/* Icon swap shared by copy + speak: scale, fade and blur bridge the two states */
const swap = {
  animate: { filter: "blur(0px)", opacity: 1, scale: 1 },
  exit: { filter: "blur(2px)", opacity: 0, scale: 0.6 },
  initial: { filter: "blur(2px)", opacity: 0, scale: 0.6 },
  transition: { duration: 0.2, ease: EASE_OUT },
} as const;

const PositiveFeedbackAction = ({
  burstKey,
  closeTip,
  feedback,
  generating,
  onUp,
  openTip,
  reduce,
  tip,
}: {
  burstKey: number;
  closeTip: () => void;
  feedback: Feedback;
  generating: boolean;
  onUp: () => void;
  openTip: (id: ActionId, instant?: boolean) => void;
  reduce: boolean;
  tip: Tip;
}) => (
  <div className="prxn__slot">
    <ActionButton
      id="up"
      label="Good response"
      tip={tip}
      onTipOpen={openTip}
      onTipClose={closeTip}
      onClick={onUp}
      disabled={generating}
      liked={feedback === "up"}
      pressed={feedback === "up"}
    >
      <motion.span
        style={{ display: "grid" }}
        animate={
          feedback === "up" && !reduce
            ? {
                rotate: [0, -14, 0],
                scale: [1, 1.18, 1],
                y: [0, -1.5, 0],
              }
            : { rotate: 0, scale: 1, y: 0 }
        }
        transition={{
          duration: 0.42,
          ease: EASE_OUT,
          times: [0, 0.4, 1],
        }}
      >
        <ThumbsUpIcon filled={feedback === "up"} />
      </motion.span>
      {feedback === "up" && burstKey > 0 && !reduce ? (
        <Burst key={burstKey} />
      ) : null}
    </ActionButton>
  </div>
);

/* ------------------------------------------------------------------ */
/* Card                                                                */
/* ------------------------------------------------------------------ */

export type ChatReactionsProps = {
  theme?: "light" | "dark";
  /** The mark beside the model's name. */
  logo?: string;
};

export default function ChatReactions({ theme = "dark", logo = "/library/grok.webp" }: ChatReactionsProps) {
  const reduce = useReducedMotion() ?? false;

  const [responseIdx, setResponseIdx] = useState(0);
  const [version, setVersion] = useState(0);
  const [generating, setGenerating] = useState(false);
  const [turns, setTurns] = useState(0);

  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [burstKey, setBurstKey] = useState(0);
  const [downOpen, setDownOpen] = useState(false);
  const [status, setStatus] = useState<{ id: number; text: string } | null>(
    null
  );

  const [speechSupported, setSpeechSupported] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [karaoke, setKaraoke] = useState(false);
  const [spokenIdx, setSpokenIdx] = useState(-1);

  const [tip, setTip] = useState<Tip>(null);

  const text = RESPONSES[responseIdx];
  const tokens = useMemo(() => tokenize(text), [text]);

  const tipTimer = useRef<number | undefined>(undefined);
  const tipOpenRef = useRef(false);
  const lastTipClose = useRef(0);
  const copyTimer = useRef<number | undefined>(undefined);
  const statusTimer = useRef<number | undefined>(undefined);
  const regenTimer = useRef<number | undefined>(undefined);
  // Holds the live speech session; also keeps utterances referenced so Chrome can't GC them mid-read.
  const utterRef = useRef<{ utterances: SpeechSynthesisUtterance[] } | null>(
    null
  );
  const downSlotRef = useRef<HTMLDivElement>(null);
  const downBtnRef = useRef<HTMLButtonElement>(null);
  const firstChipRef = useRef<HTMLButtonElement>(null);
  const openedByKeyboard = useRef(false);

  /* ---------- lifecycle ---------- */

  useEffect(() => {
    setSpeechSupported(
      typeof window !== "undefined" && "speechSynthesis" in window
    );
    return () => {
      window.clearTimeout(tipTimer.current);
      window.clearTimeout(copyTimer.current);
      window.clearTimeout(statusTimer.current);
      window.clearTimeout(regenTimer.current);
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  /* ---------- tooltip: delay first, instant after ---------- */

  const openTip = useCallback((id: ActionId, instant = false) => {
    window.clearTimeout(tipTimer.current);
    const warm =
      tipOpenRef.current || performance.now() - lastTipClose.current < 400;
    if (warm || instant) {
      tipOpenRef.current = true;
      setTip({ id, instant: true });
    } else {
      tipTimer.current = window.setTimeout(() => {
        tipOpenRef.current = true;
        setTip({ id, instant: false });
      }, 450);
    }
  }, []);

  const closeTip = useCallback(() => {
    window.clearTimeout(tipTimer.current);
    if (tipOpenRef.current) {
      lastTipClose.current = performance.now();
    }
    tipOpenRef.current = false;
    setTip(null);
  }, []);

  /* ---------- status line ---------- */

  const flashStatus = useCallback((msg: string) => {
    window.clearTimeout(statusTimer.current);
    setStatus({ id: Date.now(), text: msg });
    statusTimer.current = window.setTimeout(() => setStatus(null), 2400);
  }, []);

  /* ---------- speech ---------- */

  const stopSpeaking = useCallback(() => {
    utterRef.current = null;
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
    setKaraoke(false);
    setSpokenIdx(-1);
  }, []);

  const toggleSpeak = useCallback(() => {
    if (!("speechSynthesis" in window)) {
      return;
    }
    if (speaking) {
      stopSpeaking();
      return;
    }
    const synth = window.speechSynthesis;
    synth.cancel();

    const session = { utterances: [] as SpeechSynthesisUtterance[] };
    const finish = () => {
      if (utterRef.current !== session) {
        return;
      }
      utterRef.current = null;
      setSpeaking(false);
      setKaraoke(false);
      setSpokenIdx(-1);
    };

    // One utterance per sentence, queued: avoids Chrome's ~15s cut-off on long text.
    const parts = sentences(text);
    for (const [k, part] of parts.entries()) {
      const u = new SpeechSynthesisUtterance(part.text);
      u.rate = 1.02;
      u.addEventListener("boundary", (e) => {
        if (utterRef.current !== session) {
          return;
        }
        if (e.name && e.name !== "word") {
          return;
        }
        const at = part.offset + e.charIndex;
        let idx = 0;
        for (let i = 0; i < tokens.length; i += 1) {
          if (tokens[i].start <= at) {
            idx = i;
          } else {
            break;
          }
        }
        setKaraoke(true);
        setSpokenIdx(idx);
      });
      if (k === parts.length - 1) {
        u.addEventListener("end", finish);
      }
      u.addEventListener("error", finish);
      session.utterances.push(u);
    }

    utterRef.current = session;
    setSpeaking(true);
    setSpokenIdx(-1);
    for (const u of session.utterances) {
      synth.speak(u);
    }
  }, [speaking, stopSpeaking, text, tokens]);

  /* ---------- copy ---------- */

  const onCopy = useCallback(
    async (e: React.MouseEvent<HTMLButtonElement>) => {
      // React nulls currentTarget after the await.
      const btn = e.currentTarget;
      const viaPointer = e.detail > 0;
      await writeClipboard(text);
      if (document.activeElement !== btn && !viaPointer) {
        btn.focus();
      }
      setCopied(true);
      // Confirm right where the pointer is, even if the hover delay hadn't elapsed yet.
      if (viaPointer ? btn.matches(":hover") : btn.matches(":focus-visible")) {
        openTip("copy", true);
      }
      window.clearTimeout(copyTimer.current);
      copyTimer.current = window.setTimeout(() => setCopied(false), 1600);
    },
    [openTip, text]
  );

  /* ---------- feedback ---------- */

  const onUp = useCallback(() => {
    setDownOpen(false);
    if (feedback === "up") {
      setFeedback(null);
      return;
    }
    setFeedback("up");
    setBurstKey((k) => k + 1);
    flashStatus("Thanks for the feedback");
  }, [feedback, flashStatus]);

  const onDown = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      if (feedback === "down") {
        setFeedback(null);
        setDownOpen(false);
        return;
      }
      openedByKeyboard.current = e.detail === 0;
      setFeedback("down");
      setDownOpen(true);
      closeTip();
    },
    [closeTip, feedback]
  );

  const closeDown = useCallback(
    (returnFocus: boolean) => {
      setDownOpen(false);
      flashStatus("Thanks for the feedback");
      if (returnFocus) {
        downBtnRef.current?.focus();
      }
    },
    [flashStatus]
  );

  // Outside click + Escape for the popover
  useEffect(() => {
    if (!downOpen) {
      return;
    }
    const onPointer = (e: PointerEvent) => {
      if (!downSlotRef.current?.contains(e.target as Node)) {
        closeDown(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeDown(true);
      }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    if (openedByKeyboard.current) {
      firstChipRef.current?.focus();
    }
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [downOpen, closeDown]);

  /* ---------- regenerate ---------- */

  const onRegen = useCallback(() => {
    if (generating) {
      return;
    }
    stopSpeaking();
    setFeedback(null);
    setDownOpen(false);
    setCopied(false);
    setStatus(null);
    setTurns((t) => t + 1);
    setGenerating(true);
    window.clearTimeout(regenTimer.current);
    regenTimer.current = window.setTimeout(() => {
      setResponseIdx((i) => (i + 1) % RESPONSES.length);
      setVersion((v) => v + 1);
      setGenerating(false);
    }, 1100);
  }, [generating, stopSpeaking]);

  /* ---------- choreography ---------- */

  const isIntro = version === 0;
  const wordsDelay = isIntro ? 0.26 : 0;
  // Actions land as the last words of the first answer settle.
  const barDelay = reduce
    ? 0
    : 0.26 + streamSpread(tokenize(RESPONSES[0]).length) * 0.85;

  return (
    <MotionConfig reducedMotion="user">
      <article className="prxn" data-theme={theme} aria-label="Conversation">
        <div className="prxn__thread">
          {/* Lead: the prompt arrives first */}
          <motion.div
            className="prxn__prompt"
            initial={{ opacity: 0, scale: 0.98, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.4, ease: EASE_OUT }}
            style={{ transformOrigin: "top right" }}
          >
            {PROMPT}
          </motion.div>

          <div className="prxn__reply">
            {/* Decoration: model label only fades */}
            <motion.div
              className="prxn__model"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{
                delay: reduce ? 0 : 0.18,
                duration: 0.3,
                ease: EASE_OUT,
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={logo} alt="" width={14} height={14} className="prxn__logo" />
              <span>Grok 4.7</span>
            </motion.div>

            <AutoHeight>
              <AnimatePresence mode="popLayout">
                {generating ? (
                  <motion.div
                    key="skeleton"
                    className="prxn__skeleton"
                    aria-label="Generating response"
                    role="status"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0, transition: { duration: 0.12 } }}
                    transition={{ duration: 0.18, ease: EASE_OUT }}
                  >
                    {["96%", "100%", "88%", "54%"].map((w) => (
                      <span
                        key={w}
                        className="prxn__bone"
                        style={{ width: w }}
                      />
                    ))}
                  </motion.div>
                ) : (
                  <ResponseText
                    key={`r-${version}`}
                    text={text}
                    baseDelay={wordsDelay}
                    speaking={speaking && karaoke}
                    spokenIdx={spokenIdx}
                    reduce={reduce}
                  />
                )}
              </AnimatePresence>
            </AutoHeight>
          </div>
        </div>

        {/* Actions arrive once the answer has landed — cause, then effect */}
        <motion.div
          className="prxn__bar"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: barDelay, duration: 0.3, ease: EASE_OUT }}
        >
          <div className="prxn__actions" role="toolbar" aria-label="Response actions">
            {/* Copy */}
            <div className="prxn__slot">
              <ActionButton
                id="copy"
                label={copied ? "Copied" : "Copy"}
                tip={tip}
                onTipOpen={openTip}
                onTipClose={closeTip}
                onClick={onCopy}
                disabled={generating}
                active={copied}
              >
                <span className="prxn__icon">
                  <AnimatePresence initial={false} mode="popLayout">
                    {copied ? (
                      <motion.span
                        key="check"
                        {...swap}
                        style={{ display: "grid" }}
                      >
                        <CheckIcon />
                      </motion.span>
                    ) : (
                      <motion.span
                        key="copy"
                        {...swap}
                        style={{ display: "grid" }}
                      >
                        <CopyIcon />
                      </motion.span>
                    )}
                  </AnimatePresence>
                </span>
              </ActionButton>
            </div>

            {/* Read aloud */}
            <div className="prxn__slot">
              <ActionButton
                id="speak"
                label={speaking ? "Stop reading" : "Read aloud"}
                tip={tip}
                onTipOpen={openTip}
                onTipClose={closeTip}
                onClick={toggleSpeak}
                disabled={generating || !speechSupported}
                active={speaking}
                pressed={speaking}
              >
                <span className="prxn__icon">
                  <AnimatePresence initial={false} mode="popLayout">
                    {speaking ? (
                      <motion.span
                        key="eq"
                        {...swap}
                        className="prxn__eq"
                        aria-hidden="true"
                      >
                        {EQ_BARS.map((bar) => (
                          <span
                            key={bar.animationDuration}
                            className="prxn__eqBar"
                            style={bar}
                          />
                        ))}
                      </motion.span>
                    ) : (
                      <motion.span
                        key="vol"
                        {...swap}
                        style={{ display: "grid" }}
                      >
                        <SpeakerIcon />
                      </motion.span>
                    )}
                  </AnimatePresence>
                </span>
              </ActionButton>
            </div>

            {/* Thumbs up */}
            <PositiveFeedbackAction
              burstKey={burstKey}
              closeTip={closeTip}
              feedback={feedback}
              generating={generating}
              onUp={onUp}
              openTip={openTip}
              reduce={reduce}
              tip={tip}
            />

            {/* Thumbs down + reason popover */}
            <div className="prxn__slot" ref={downSlotRef}>
              <ActionButton
                id="down"
                label="Bad response"
                tip={tip}
                onTipOpen={openTip}
                onTipClose={closeTip}
                onClick={onDown}
                disabled={generating}
                active={feedback === "down"}
                pressed={feedback === "down"}
                expanded={downOpen}
                buttonRef={downBtnRef}
              >
                <motion.span
                  style={{ display: "grid" }}
                  animate={
                    feedback === "down" && !reduce
                      ? {
                          rotate: [0, -12, 0],
                          scale: [1, 1.14, 1],
                          y: [0, 1.5, 0],
                        }
                      : { rotate: 0, scale: 1, y: 0 }
                  }
                  transition={{
                    duration: 0.42,
                    ease: EASE_OUT,
                    times: [0, 0.4, 1],
                  }}
                >
                  <ThumbsDownIcon filled={feedback === "down"} />
                </motion.span>
              </ActionButton>

              <AnimatePresence>
                {downOpen ? (
                  <motion.div
                    key="pop"
                    className="prxn__pop"
                    role="dialog"
                    aria-label="What went wrong?"
                    initial={{ opacity: 0, scale: 0.96, y: 4 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{
                      opacity: 0,
                      scale: 0.98,
                      transition: { duration: 0.12, ease: EASE_OUT },
                      y: 2,
                    }}
                    transition={{ duration: 0.18, ease: EASE_OUT }}
                  >
                    <p className="prxn__popTitle">What went wrong?</p>
                    <div className="prxn__reasons">
                      {DOWN_REASONS.map((r, i) => (
                        <button
                          key={r}
                          ref={i === 0 ? firstChipRef : undefined}
                          type="button"
                          className="prxn__reason"
                          onClick={() => closeDown(openedByKeyboard.current)}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </div>

            {/* Regenerate */}
            <div className="prxn__slot">
              <ActionButton
                id="regen"
                label="Regenerate"
                tip={tip}
                onTipOpen={openTip}
                onTipClose={closeTip}
                onClick={onRegen}
                disabled={generating}
              >
                <span className="prxn__turn" style={{ transform: `rotate(${turns * 360}deg)` }}>
                  <RegenerateIcon />
                </span>
              </ActionButton>
            </div>
          </div>

          <div aria-live="polite">
            <AnimatePresence mode="popLayout" initial={false}>
              {status ? (
                <motion.span
                  key={status.id}
                  className="prxn__status"
                  initial={{ filter: "blur(2px)", opacity: 0, y: 4 }}
                  animate={{ filter: "blur(0px)", opacity: 1, y: 0 }}
                  exit={{
                    filter: "blur(2px)",
                    opacity: 0,
                    transition: { duration: 0.15 },
                    y: -4,
                  }}
                  transition={{ duration: 0.22, ease: EASE_OUT }}
                  style={{ display: "inline-block" }}
                >
                  {status.text}
                </motion.span>
              ) : null}
            </AnimatePresence>
          </div>
        </motion.div>
      </article>
    </MotionConfig>
  );
}
