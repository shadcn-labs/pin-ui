"use client";

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

const OPEN_DELAY = 500;
const WARM_WINDOW = 400;
/** Shared across every tooltip: once one has been open, neighbours open instantly. */
let lastClosedAt = 0;

/**
 * Mouse and keyboard only — touch fires false hovers on tap, and on touch the
 * button's own feedback is enough. The label is decorative for assistive tech;
 * the trigger already carries an aria-label.
 */
export const Tooltip = ({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) => {
  const [open, setOpen] = useState(false);
  const [instant, setInstant] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const openRef = useRef(false);
  openRef.current = open;

  useEffect(() => () => clearTimeout(timer.current), []);

  const show = () => {
    clearTimeout(timer.current);
    if (Date.now() - lastClosedAt < WARM_WINDOW) {
      setInstant(true);
      setOpen(true);
    } else {
      setInstant(false);
      timer.current = window.setTimeout(() => setOpen(true), OPEN_DELAY);
    }
  };

  const hide = () => {
    clearTimeout(timer.current);
    if (openRef.current) {
      lastClosedAt = Date.now();
    }
    setOpen(false);
  };

  return (
    <span
      className="pedit__tipAnchor"
      onPointerEnter={(e) => e.pointerType === "mouse" && show()}
      onPointerLeave={hide}
      onPointerDown={hide}
      onFocus={(e) =>
        (e.target as HTMLElement).matches(":focus-visible") && show()
      }
      onBlur={hide}
    >
      {children}
      <span
        className="pedit__tip"
        aria-hidden="true"
        data-open={open || undefined}
        data-instant={instant || undefined}
      >
        {label}
      </span>
    </span>
  );
};
