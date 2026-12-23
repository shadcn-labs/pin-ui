"use client";

import { useEffect, useLayoutEffect, useRef } from "react";

interface Props {
  value: string;
  onChange: (v: string) => void;
  onSubmit?: () => void;
  onCancel?: () => void;
  autoFocus?: boolean;
  label: string;
}

/** Grows with its content. Enter submits, Shift+Enter breaks a line, Esc cancels. */
export const AutoTextarea = ({
  value,
  onChange,
  onSubmit,
  onCancel,
  autoFocus,
  label,
}: Props) => {
  const ref = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) {
      return;
    }
    el.style.height = "0px";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);

  useEffect(() => {
    const el = ref.current;
    if (!autoFocus || !el) {
      return;
    }
    el.focus({ preventScroll: true });
    el.setSelectionRange(el.value.length, el.value.length);
  }, [autoFocus]);

  return (
    <textarea
      ref={ref}
      rows={1}
      aria-label={label}
      className="pedit__field"
      value={value}
      spellCheck
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
          e.preventDefault();
          onSubmit?.();
        } else if (e.key === "Escape") {
          e.preventDefault();
          onCancel?.();
        }
      }}
    />
  );
};
