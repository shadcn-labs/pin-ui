"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { ReactNode, Ref } from "react";
import { createPortal } from "react-dom";

/*
 * A render-prop tooltip: the child receives a ref plus the hover and focus
 * handlers, and `content` can be anything. It is drawn in <body> so nothing
 * clips it, and takes its theme from the timeline it belongs to.
 */

const OPEN_DELAY = 350;

interface TriggerProps {
  ref: Ref<HTMLElement>;
  onPointerEnter: () => void;
  onPointerLeave: () => void;
  onFocus: () => void;
  onBlur: () => void;
  "aria-describedby"?: string;
}

interface Props {
  content: ReactNode;
  children: (trigger: TriggerProps) => ReactNode;
}

export default function Tooltip({ content, children }: Props) {
  const id = useId();
  const anchor = useRef<HTMLElement | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ x: number; y: number; theme?: string } | null>(null);

  const show = useCallback((delay: number) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOpen(true), delay);
  }, []);

  const hide = useCallback(() => {
    window.clearTimeout(timer.current);
    setOpen(false);
  }, []);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  // Sit centred above the trigger; follow it if the page scrolls or resizes.
  useLayoutEffect(() => {
    if (!open) {
      setPos(null);
      return;
    }
    const place = () => {
      const r = anchor.current?.getBoundingClientRect();
      if (r) {
        setPos({
          theme: anchor.current?.closest<HTMLElement>(".pthink")?.dataset.theme,
          x: r.left + r.width / 2,
          y: r.top,
        });
      }
    };
    place();
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, [open]);

  useEffect(() => {
    if (!open) {
      return;
    }
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && hide();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, hide]);

  return (
    <>
      {children({
        "aria-describedby": open ? id : undefined,
        onBlur: hide,
        onFocus: () => show(0),
        onPointerEnter: () => show(OPEN_DELAY),
        onPointerLeave: hide,
        ref: (el: HTMLElement | null) => {
          anchor.current = el;
        },
      })}
      {open &&
        pos &&
        createPortal(
          <span
            id={id}
            role="tooltip"
            className="pthink__tip"
            data-theme={pos.theme}
            style={{ left: pos.x, top: pos.y }}
          >
            {content}
          </span>,
          document.body
        )}
    </>
  );
}
