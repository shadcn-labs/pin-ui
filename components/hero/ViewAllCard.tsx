"use client";

import Link from "next/link";
import { enterBlocx } from "@/components/site/BlocksLink";

/**
 * The last cell on the landing's shelf — Figma 502:405.
 *
 * A red field of dither with the label at its foot and the arrow in its
 * corner. Pointed at, the arrow reaches a little further into that corner and
 * settles — the gesture the cards beside it make, at this card's size. It
 * never leaves its place, and it is all CSS (sections.css), so it turns back
 * smoothly from wherever it is when the pointer goes.
 *
 * The field is the design's Bayer 16 × 16 dither of the brand red, computed
 * once into a 32px tile: the effect is static, so a tile reproduces it exactly
 * without asking every visitor's GPU for a shader.
 */
export default function ViewAllCard({
  total,
  library = "components",
}: {
  total: number;
  /** Which shelf it opens: the components, or Blocx — which is entered through its gate. */
  library?: "components" | "blocx";
}) {
  return (
    <div className="shelf__cell">
      <Link
        className="viewall"
        href={library === "blocx" ? "/blocx" : "/components"}
        aria-label={`View all ${total} ${library === "blocx" ? "blocx" : "components"}`}
        onClick={(e) => {
          /* Blocx is walked into through its gate, as from every other link to it */
          if (library !== "blocx" || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
          e.preventDefault();
          enterBlocx();
        }}
      >
        {/*
          An unseen copy of a shelf card's own box: frame, gap and title row.
          It gives this cell exactly the height the cards beside it have, in
          every layout — the design's 406 × 320 is a different shape from the
          cards at most widths, and holding to it stretched the whole row.
        */}
        <span className="card viewall__ghost" aria-hidden="true">
          <span className="card__frame" />
          <span className="card__foot">
            <span className="card__title">View all</span>
          </span>
        </span>

        <span className="viewall__field" aria-hidden="true" />

        <span className="viewall__arrow" aria-hidden="true">
          {/* the Neue Montreal arrow, set at 160px and turned 46° in the design */}
          <svg viewBox="0 0 84 85" fill="none">
            <path d="M5.5 80.5 77 9.5M21 6h56.5v58" stroke="currentColor" strokeWidth="11.5" strokeLinecap="butt" strokeLinejoin="miter" />
          </svg>
        </span>

        <span className="viewall__label" aria-hidden="true">
          {library === "blocx" ? "View all blocx" : "View all components"}
        </span>
      </Link>
    </div>
  );
}
