"use client";

import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";

import { ProviderLogo } from "./ai-range-control-logos";
import { MODELS, PROVIDERS, PROVIDER_LABEL, isMax, toneFor } from "./ai-range-control-models";
import type { Model } from "./ai-range-control-models";

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

interface Props {
  id: string;
  selectedId: string;
  /** Current effort level of the selected model — drawn into its range bars. */
  selectedLevel: number;
  onSelect: (m: Model) => void;
  onClose: (refocus: boolean) => void;
}

export const ModelMenu = ({
  id,
  selectedId,
  selectedLevel,
  onSelect,
  onClose,
}: Props) => {
  const [active, setActive] = useState(() =>
    Math.max(
      0,
      MODELS.findIndex((m) => m.id === selectedId)
    )
  );
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    listRef.current?.focus({ preventScroll: true });
  }, []);

  // Keep the keyboard-highlighted row in view.
  useEffect(() => {
    listRef.current
      ?.querySelector<HTMLElement>(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    const last = MODELS.length - 1;
    switch (e.key) {
      case "ArrowDown": {
        e.preventDefault();
        setActive((a) => (a >= last ? 0 : a + 1));
        break;
      }
      case "ArrowUp": {
        e.preventDefault();
        setActive((a) => (a <= 0 ? last : a - 1));
        break;
      }
      case "Home": {
        e.preventDefault();
        setActive(0);
        break;
      }
      case "End": {
        e.preventDefault();
        setActive(last);
        break;
      }
      case "Enter":
      case " ": {
        e.preventDefault();
        onSelect(MODELS[active]);
        break;
      }
      case "Escape": {
        e.preventDefault();
        onClose(true);
        break;
      }
      case "Tab": {
        onClose(false);
        break;
      }
      default: {
        // Type-ahead: jump to the next model starting with the typed character.
        if (e.key.length === 1 && /\S/.test(e.key)) {
          const k = e.key.toLowerCase();
          for (let s = 1; s <= MODELS.length; s += 1) {
            const i = (active + s) % MODELS.length;
            const m = MODELS[i];
            if (
              m.name.toLowerCase().startsWith(k) ||
              PROVIDER_LABEL[m.provider].toLowerCase().startsWith(k)
            ) {
              setActive(i);
              break;
            }
          }
        }
      }
    }
  };

  return (
    <motion.div
      className="prange__menu"
      initial={{ opacity: 0, scale: 0.96, y: -4 }}
      animate={{
        opacity: 1,
        scale: 1,
        transition: { duration: 0.18, ease: EASE_OUT },
        y: 0,
      }}
      exit={{
        opacity: 0,
        scale: 0.98,
        transition: { duration: 0.12, ease: EASE_OUT },
        y: -2,
      }}
    >
      <div
        ref={listRef}
        id={id}
        className="prange__list"
        role="listbox"
        tabIndex={-1}
        aria-label="Model"
        aria-activedescendant={`${id}-${MODELS[active].id}`}
        onKeyDown={onKeyDown}
      >
        {PROVIDERS.map((p) => {
          const group = MODELS.map((m, i) => ({ i, m })).filter(
            ({ m }) => m.provider === p
          );
          if (!group.length) {
            return null;
          }
          return (
            <div
              key={p}
              role="group"
              aria-labelledby={`${id}-g-${p}`}
              className="prange__group"
            >
              <div id={`${id}-g-${p}`} className="prange__groupName">
                {PROVIDER_LABEL[p]}
              </div>
              {group.map(({ m, i }) => {
                const selected = m.id === selectedId;
                const isActive = i === active;
                return (
                  <div
                    key={m.id}
                    id={`${id}-${m.id}`}
                    data-index={i}
                    role="option"
                    aria-selected={selected}
                    className="prange__option"
                    data-active={isActive || undefined}
                    onPointerMove={() => setActive(i)}
                    onClick={() => onSelect(m)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        event.stopPropagation();
                        onSelect(m);
                      }
                    }}
                  >
                    <ProviderLogo
                      provider={m.provider}
                      className="prange__badge"
                    />
                    <span className="prange__name">{m.name}</span>
                    <span
                      className="prange__bars"
                      aria-hidden
                      style={
                        selected
                          ? ({
                              "--tone": toneFor(m.levels[selectedLevel]).text,
                            } as React.CSSProperties)
                          : undefined
                      }
                      data-max={
                        (selected && isMax(m.levels[selectedLevel])) ||
                        undefined
                      }
                    >
                      {m.levels.map((_, li) => (
                        <i
                          key={li}
                          className="prange__barTick"
                          style={{ height: 4 + li * 2 }}
                          data-on={
                            (selected && li <= selectedLevel) || undefined
                          }
                        />
                      ))}
                    </span>
                    <span
                      className="prange__dot"
                      aria-hidden
                    />
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </motion.div>
  );
};
