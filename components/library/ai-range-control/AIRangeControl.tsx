"use client";

import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { useEffect, useId, useRef, useState } from "react";

import { ProviderLogo } from "./ai-range-control-logos";
import { ModelMenu } from "./ai-range-control-menu";
import { MODELS, isMax, remapLevel, toneFor } from "./ai-range-control-models";
import type { Model } from "./ai-range-control-models";
import { RangeTrack } from "./ai-range-control-track";
import "./ai-range-control.css";

/**
 * AI Range Control — which model, and how hard it should think.
 *
 * One slider stop per effort level the chosen model has. The colour of the
 * track warms as the effort goes up, and Max is another register entirely: a
 * gradient, a pass of light and a constellation gathering at the thumb.
 * Changing the model keeps the level where the new one has it, or the same
 * place along the range where it does not.
 */

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

export interface RangeValue {
  model: Model;
  level: number;
}

export interface AIRangeControlProps {
  theme?: "light" | "dark";
  /** The model selected when it mounts, by id. */
  defaultModelId?: string;
  onChange?: (v: RangeValue) => void;
}

/** Crossfades a short text value; blur bridges the two states so it reads as one word changing. */
const Swap = ({
  text,
  className,
  color,
  max,
}: {
  text: string;
  className?: string;
  color?: string;
  max?: boolean;
}) => (
  <span
    className={["prange__swap", className].filter(Boolean).join(" ")}
    style={color ? ({ "--tone": color } as React.CSSProperties) : undefined}
    data-max={max || undefined}
  >
    <AnimatePresence mode="popLayout" initial={false}>
      <motion.span
        key={text}
        className={
          max
            ? "prange__maxWord"
            : undefined
        }
        initial={{ filter: "blur(2px)", opacity: 0, y: 5 }}
        animate={{ filter: "blur(0px)", opacity: 1, y: 0 }}
        exit={{ filter: "blur(2px)", opacity: 0, y: -5 }}
        transition={{ duration: 0.18, ease: EASE_OUT }}
      >
        {text}
      </motion.span>
    </AnimatePresence>
  </span>
);

export default function AIRangeControl({
  theme = "dark",
  defaultModelId = "claude-opus-5-5",
  onChange,
}: AIRangeControlProps) {
  const [model, setModel] = useState<Model>(
    () => MODELS.find((m) => m.id === defaultModelId) ?? MODELS[0]
  );
  const [level, setLevel] = useState(model.defaultLevel);
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  useEffect(() => {
    onChange?.({ level, model });
  }, [model, level, onChange]);

  // Close on outside press.
  useEffect(() => {
    if (!open) {
      return;
    }
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  const close = (refocus: boolean) => {
    setOpen(false);
    if (refocus) {
      triggerRef.current?.focus();
    }
  };

  const select = (next: Model) => {
    if (next.id !== model.id) {
      setLevel(remapLevel(model, level, next));
      setModel(next);
    }
    close(true);
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="prange" data-theme={theme} ref={rootRef}>
        <div className="prange__card">
          <button
            ref={triggerRef}
            type="button"
            className="prange__trigger"
            aria-haspopup="listbox"
            aria-expanded={open}
            aria-controls={open ? menuId : undefined}
            data-open={open || undefined}
            onClick={() => setOpen((o) => !o)}
            onKeyDown={(e) => {
              if ((e.key === "ArrowDown" || e.key === "ArrowUp") && !open) {
                e.preventDefault();
                setOpen(true);
              }
            }}
          >
            <span className="prange__mark">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={model.provider}
                  className="prange__logo"
                  initial={{ filter: "blur(2px)", opacity: 0, scale: 0.8 }}
                  animate={{ filter: "blur(0px)", opacity: 1, scale: 1 }}
                  exit={{ filter: "blur(2px)", opacity: 0, scale: 0.8 }}
                  transition={{ duration: 0.18, ease: EASE_OUT }}
                >
                  <ProviderLogo provider={model.provider} className="prange__logo" />
                </motion.span>
              </AnimatePresence>
            </span>
            <Swap text={model.name} className="prange__model" />
            <Swap
              text={model.levels[level]}
              className="prange__level"
              color={toneFor(model.levels[level]).text}
              max={isMax(model.levels[level])}
            />
            <motion.svg
              layout="position"
              transition={{ bounce: 0, duration: 0.3, type: "spring" }}
              className="prange__chevron"
              width={12}
              height={12}
              viewBox="0 0 12 12"
              fill="none"
              aria-hidden
            >
              <path
                d="M3 4.5L6 7.5L9 4.5"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </motion.svg>
          </button>

          <RangeTrack
            levels={model.levels}
            index={level}
            label={model.name}
            onChange={setLevel}
          />
        </div>

        <AnimatePresence>
          {open && (
            <ModelMenu
              id={menuId}
              selectedId={model.id}
              selectedLevel={level}
              onSelect={select}
              onClose={close}
            />
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
