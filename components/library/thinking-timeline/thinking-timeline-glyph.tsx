"use client";

import { useId } from "react";

import { LOGOS } from "./thinking-timeline-logos";
import type { LogoKey } from "./thinking-timeline-logos";

export type SourceKind = LogoKey;
export const sourceMeta = (kind: SourceKind) => LOGOS[kind];

/*
 * Official full-colour brand marks (Iconify "logos", CC0).
 * Single-colour marks (Linear, GitHub, Sentry, Vercel) were converted to currentColor at
 * extraction time so they follow the theme instead of disappearing on a dark chip.
 * Every mark sits in the same 16×16 box, scaled to fit and centred — one optical size for all.
 */
export const SourceGlyph = ({ kind }: { kind: SourceKind }) => {
  const logo = LOGOS[kind];
  // Some marks carry gradients/filters with ids; prefix them per instance so repeated logos never collide.
  const uid = useId().replaceAll(/[^a-zA-Z0-9]/g, "");
  const body = logo.body
    .replaceAll(/id="([^"]+)"/g, `id="${uid}$1"`)
    .replaceAll(/url\(#([^)]+)\)/g, `url(#${uid}$1)`)
    .replaceAll(/href="#([^"]+)"/g, `href="#${uid}$1"`);

  return (
    <span
      className="pthink__glyph"
      data-kind={kind}
    >
      <svg
        width="16"
        height="16"
        viewBox={`0 0 ${logo.width} ${logo.height}`}
        preserveAspectRatio="xMidYMid meet"
        aria-hidden
        dangerouslySetInnerHTML={{ __html: body }}
      />
    </span>
  );
};
