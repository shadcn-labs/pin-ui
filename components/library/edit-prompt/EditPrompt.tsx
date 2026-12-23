"use client";

import { AnimatePresence, MotionConfig, motion } from "motion/react";
import type { Transition } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";

import { CheckIcon, ChevronLeftIcon, ChevronRightIcon, CopyIcon, PencilIcon } from "./edit-prompt-icons";
import { AutoTextarea } from "./edit-prompt-textarea";
import { INITIAL_PROMPT, useThread } from "./edit-prompt-thread";
import type { Thread } from "./edit-prompt-thread";
import { Tooltip } from "./edit-prompt-tooltip";
import "./edit-prompt.css";

/**
 * Edit Prompt — change a message you have already sent, in place.
 *
 * The bubble opens out into an editor and folds back into a bubble, one object
 * the whole way. Saving sends the new wording and streams a new answer, and
 * every wording is kept: the arrows under the message step between them.
 */

/* One spring family for everything that morphs, so the bubble, the card and
   the content riding along read as a single object. */
const EASE_OUT = [0.23, 1, 0.32, 1] as const;
const MORPH: Transition = { bounce: 0.14, duration: 0.42, type: "spring" };
const ENTER: Transition = { bounce: 0, duration: 0.55, type: "spring" };
const FADE: Transition = { duration: 0.2, ease: EASE_OUT };

/*
 * Message actions arrive once the reply has finished — the moment they become useful.
 * They cascade outward from the bubble's corner (edit → copy → versions), landing
 * just as the last streamed word settles. Returning from a cancelled edit they come
 * back together, with no wave: you've already seen them, so don't make you wait.
 * They leave together and fast.
 */
const actionsVariants = {
  hidden: { transition: { staggerChildren: 0 } },
  shown: (entrance: boolean) => ({
    transition: entrance
      ? { delayChildren: 0.14, staggerChildren: 0.05, staggerDirection: -1 }
      : { staggerChildren: 0 },
  }),
};

const itemVariants = {
  hidden: {
    filter: "blur(2px)",
    opacity: 0,
    scale: 0.9,
    transition: { duration: 0.12, ease: EASE_OUT },
    y: -4,
  },
  shown: {
    filter: "blur(0px)",
    opacity: 1,
    scale: 1,
    transition: { duration: 0.3, ease: EASE_OUT },
    y: 0,
  },
};

export interface EditPromptProps {
  theme?: "light" | "dark";
  /** Take the container's whole box. Without it the scene is as tall as the conversation. */
  fill?: boolean;
  /** Prompt sent automatically shortly after mount. */
  initialPrompt?: string;
  /** Delay before the initial prompt is sent, in ms. */
  initialDelay?: number;
  /** Change it to start over: wire it to a reload button of your own. */
  run?: number;
}

const Answer = ({ thread }: { thread: Thread }) => {
  const { answer } = thread.versions[thread.active];
  const words = useMemo(() => answer.split(" "), [answer]);

  if (thread.status === "thinking") {
    return (
      <div className="pedit__answer" aria-busy="true">
        <span className="pedit__thinking">
          Thinking…
        </span>
      </div>
    );
  }
  if (thread.arrival === "swap") {
    return <p className="pedit__answer pedit__swapIn">{answer}</p>;
  }
  return (
    <p className="pedit__answer" aria-busy={thread.status !== "done"}>
      {words.slice(0, thread.shown).map((w, i) => (
        <span
          key={i}
          className="pedit__word"
        >
          {w}{" "}
        </span>
      ))}
    </p>
  );
};

const CopyButton = ({ text }: { text: string }) => {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      /* clipboard blocked: still confirm the press so the button never feels dead */
    }
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <Tooltip label="Copy message">
      <button
        type="button"
        className="pedit__icon"
        aria-label="Copy message"
        onClick={copy}
      >
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={copied ? "check" : "copy"}
            className="pedit__glyph"
            initial={{ filter: "blur(3px)", opacity: 0, scale: 0.6 }}
            animate={{ filter: "blur(0px)", opacity: 1, scale: 1 }}
            exit={{ filter: "blur(3px)", opacity: 0, scale: 0.6 }}
            transition={{ duration: 0.18, ease: EASE_OUT }}
          >
            {copied ? <CheckIcon /> : <CopyIcon />}
          </motion.span>
        </AnimatePresence>
        <span className="pedit__sr" aria-live="polite">
          {copied ? "Message copied" : ""}
        </span>
      </button>
    </Tooltip>
  );
};
const Conversation = ({ initialPrompt, initialDelay }: { initialPrompt: string; initialDelay: number }) => {
  const { thread, send, select } = useThread();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const editBtn = useRef<HTMLButtonElement>(null);
  const articleRef = useRef<HTMLElement>(null);
  /** True when the actions are coming back from a cancelled edit rather than after a fresh reply. */
  const [entrance, setEntrance] = useState(true);

  // The prompt arrives on its own a beat after load (and each time it starts over).
  useEffect(() => {
    const t = window.setTimeout(() => send(initialPrompt), initialDelay);
    return () => clearTimeout(t);
  }, [send, initialPrompt, initialDelay]);

  const version = thread.versions[thread.active];
  if (!version) {
    return <article className="pedit__thread" aria-label="Conversation" />;
  }

  const total = thread.versions.length;
  const ready = thread.status === "done";
  const trimmed = draft.trim();
  const canSave = trimmed.length > 0 && trimmed !== version.prompt;
  const showActions = ready && !editing;

  const startEdit = () => {
    setDraft(version.prompt);
    setEditing(true);
  };
  const cancel = () => {
    setEntrance(false);
    setEditing(false);
    requestAnimationFrame(() =>
      editBtn.current?.focus({ preventScroll: true })
    );
  };
  const save = () => {
    if (!canSave) {
      return;
    }
    setEntrance(true);
    setEditing(false);
    send(trimmed);
    // The edit button hides while the reply streams, so hand focus to the conversation.
    requestAnimationFrame(() =>
      articleRef.current?.focus({ preventScroll: true })
    );
  };

  return (
    <article
      className="pedit__thread"
      ref={articleRef}
      tabIndex={-1}
      aria-label="Conversation"
    >
      <div className="pedit__message">
        <motion.div
          layout
          className={editing ? "pedit__bubble pedit__bubble--open" : "pedit__bubble"}
          style={{ borderRadius: 20 }}
          initial={{ filter: "blur(4px)", opacity: 0, y: 10 }}
          animate={{ filter: "blur(0px)", opacity: 1, y: 0 }}
          transition={{ default: ENTER, layout: MORPH }}
        >
          {/* No exit animation: the text sits in the same place in both states, so the container morph carries the swap. */}
          {editing ? (
            <motion.div
              key="edit"
              layout="position"
              transition={MORPH}
              className="pedit__morphIn"
            >
              <AutoTextarea
                autoFocus
                label="Edit message"
                value={draft}
                onChange={setDraft}
                onSubmit={save}
                onCancel={cancel}
              />
              <motion.div
                className="pedit__editRow"
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ ...FADE, delay: 0.06 }}
              >
                <div className="pedit__buttons">
                  <button
                    type="button"
                    className="pedit__button"
                    onClick={cancel}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="pedit__button pedit__button--primary"
                    onClick={save}
                    disabled={!canSave}
                  >
                    Save &amp; resend
                  </button>
                </div>
              </motion.div>
            </motion.div>
          ) : (
            <motion.p
              key={`view-${thread.active}`}
              layout="position"
              className={`pedit__prompt ${thread.arrival === "swap" ? "pedit__swapIn" : "pedit__morphIn"}`}
              transition={MORPH}
            >
              {version.prompt}
            </motion.p>
          )}
        </motion.div>

        <motion.div
          layout="position"
          transition={MORPH}
          /* Motion fades the icons; once they're gone, take them out of the tab order too. */
          className="pedit__actions"
          data-hidden={!showActions || undefined}
          variants={actionsVariants}
          custom={entrance}
          initial="hidden"
          animate={showActions ? "shown" : "hidden"}
        >
          {total > 1 && (
            <motion.div
              variants={itemVariants}
              className="pedit__history"
              role="group"
              aria-label="Message history"
            >
              <Tooltip label="Previous version">
                <button
                  type="button"
                  className="pedit__icon pedit__icon--small"
                  aria-label="Previous version"
                  disabled={thread.active === 0}
                  onClick={() => select(thread.active - 1)}
                >
                  <ChevronLeftIcon />
                </button>
              </Tooltip>
              <span
                className="pedit__count"
                aria-live="polite"
                aria-label={`Version ${thread.active + 1} of ${total}`}
              >
                {thread.active + 1}
                <span className="pedit__slash">/</span>
                {total}
              </span>
              <Tooltip label="Next version">
                <button
                  type="button"
                  className="pedit__icon pedit__icon--small"
                  aria-label="Next version"
                  disabled={thread.active === total - 1}
                  onClick={() => select(thread.active + 1)}
                >
                  <ChevronRightIcon />
                </button>
              </Tooltip>
            </motion.div>
          )}
          <motion.div variants={itemVariants} className="pedit__action">
            <CopyButton text={version.prompt} />
          </motion.div>
          <motion.div variants={itemVariants} className="pedit__action">
            <Tooltip label="Edit message">
              <button
                ref={editBtn}
                type="button"
                className="pedit__icon"
                aria-label="Edit message"
                onClick={startEdit}
              >
                <PencilIcon />
              </button>
            </Tooltip>
          </motion.div>
        </motion.div>
      </div>

      {/* While editing, the reply dims: it's about to be replaced. */}
      <motion.div
        layout="position"
        animate={{ opacity: editing ? 0.32 : 1 }}
        transition={{ layout: MORPH, opacity: FADE }}
      >
        <Answer key={`${thread.active}-${total}`} thread={thread} />
      </motion.div>
    </article>
  );
};

export default function EditPrompt({
  theme = "dark",
  fill = false,
  initialPrompt = INITIAL_PROMPT,
  initialDelay = 280,
  run = 0,
}: EditPromptProps) {
  return (
    <MotionConfig reducedMotion="user">
      <div className="pedit" data-theme={theme} data-fill={fill || undefined}>
        {/* a new key starts the conversation over */}
        <Conversation key={run} initialPrompt={initialPrompt} initialDelay={initialDelay} />
      </div>
    </MotionConfig>
  );
}
