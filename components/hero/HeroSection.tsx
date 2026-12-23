"use client";

import BlocksLink from "@/components/site/BlocksLink";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { AnimatePresence, motion, useReducedMotion, useSpring } from "motion/react";
import HeroWall from "./HeroWall";
import HeroMascot from "./HeroMascot";
import PinterestPeek from "./PinterestPeek";
import GitHubStars from "./GitHubStars";
import ThemeMark from "@/components/site/ThemeMark";
import { LabsIcon } from "../labs/LabsIcons";
import SponsorNavLink from "@/sponsor/SponsorNavLink";
import MobileMenu from "@/components/site/MobileMenu";
import ThemeHint from "@/components/site/ThemeHint";
import { softSpring } from "@/lib/motion";
import { useQuiet } from "@/lib/quiet";
import { CHRISTMAS } from "@/lib/season";
import { useRailed } from "./useRailed";

/* seasonal (lib/season.ts): its own chunk, after the page is up, so the first paint never waits for the weather */
const HeroSnow = dynamic(() => import("./christmas/HeroSnow"), { ssr: false });

/** How far the stamp tips under the pointer at Christmas: enough to shed its snow. */
const SHED_TILT = 9;

/** Where the "submit a design" line goes: the request form. */

/**
 * The landing hero — Figma 501:915 (light) and 502:118 (dark).
 *
 * One rounded frame inset from the viewport. Behind everything, a wall of the
 * library's own recordings fades up row by row; over it, the masthead along
 * the top and, centred, the line asking for designs, the claim and the stamp.
 * A soft blur runs along the frame's foot so the wall dissolves into it.
 *
 * Sized in `em` off the one clamped root on `.site`, so the whole hero scales
 * as one object. Clicking the pin — only the pin — flips the page between its
 * light and dark faces through the shared `usePinTheme` store, so the choice
 * persists and follows you around the site; the scribbled note beside the logo
 * says so.
 */
export default function HeroSection() {
  const reduced = useReducedMotion();
  const { railed, instant } = useRailed();
  const quiet = useQuiet();

  /*
   * The stamp's tilt. At Christmas it tips toward the side the pointer came in
   * on, loosely sprung, and the snow on it slides off that way; HeroSnow reads
   * the same value, so the snow and the stamp always share one angle.
   */
  const tilt = useSpring(0, { stiffness: 230, damping: 13, mass: 1 });
  const level = useRef(0);
  useEffect(() => () => window.clearTimeout(level.current), []);
  const tip = (event: React.PointerEvent<HTMLAnchorElement>) => {
    if (reduced) return;
    const box = event.currentTarget.getBoundingClientRect();
    const right = event.clientX >= box.left + box.width / 2;
    tilt.set(CHRISTMAS ? (right ? SHED_TILT : -SHED_TILT) : -1.5);
    /* a tap has no "leave" worth waiting for */
    window.clearTimeout(level.current);
    if (event.pointerType === "touch") level.current = window.setTimeout(() => tilt.set(0), 1100);
  };

  /*
   * Everything in the hero enters on the same curve, just at its own time —
   * as CSS keyframes (app/hero.css), not Motion, so the first screen is
   * painted and moving before any JavaScript has run: a phone sees the hero
   * at first paint instead of after hydration.
   */
  const rise = (delay: number) => ({ "--rise-d": `${delay}s` }) as React.CSSProperties;

  return (
    <main className="hero" id="top">
      <div className="hero__frame">
        <HeroWall />
        {/*
          The wall softens into the frame's foot rather than stopping at it: a
          progressive blur, three layers each starting lower and blurring
          harder, so there is no line where it begins.
        */}
        <div className="hero__haze" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>

        {/*
          The masthead stands down once the rail takes over, and the mark is
          handed across by a shared `layoutId` rather than fading out here and
          fading in there — so the lockup travels to the rail while the rest of
          the bar dissolves around it.
        */}
        <AnimatePresence>
          {!railed && (
            <motion.header
              className="hero__masthead"
              key="masthead"
              exit={reduced ? { opacity: 0 } : { opacity: 0, y: -10 }}
              /* a page restored part-way down corrects itself without a show */
              transition={instant ? { duration: 0 } : softSpring}
            >
              <div className="hero__brand pin-rise" style={rise(0.05)}>
                {/* the mark is the switch; the wordmark beside it is plain type */}
                <ThemeMark
                  buttonClassName="hero__markButton"
                  markClassName="hero__mark"
                  layoutId="pin-lockup-mark"
                />

                <span className="hero__wordmark">Pin UI</span>
                {/* under, not over: the frame's edge sits right above the lockup and would cut an arc */}
                <ThemeHint mark=".hero__markButton" word=".hero__wordmark" under />
              </div>

              <nav className="hero__nav pin-rise" style={rise(0.12)}>
                <a className="hero__navLink" href="#top">
                  Home
                </a>
                <a className="hero__navLink" href="#components">
                  Components
                </a>
                <BlocksLink className="hero__navLink" />
                <a className="hero__navLink" href="#testimonials">
                  Testimonials
                </a>
                <SponsorNavLink className="hero__navLink" />
              </nav>

              {/* the octocat lifts away on hover and the star count rises into its place */}
              <GitHubStars className="pin-rise" style={rise(0.18)} />

              {/* on a phone the links and the square fold into the menu */}
              <div className="hero__menu pin-rise" style={rise(0.18)}>
                <MobileMenu />
              </div>
            </motion.header>
          )}
        </AnimatePresence>

        <div className="hero__center">
          {/* the announcement badge over the claim: Pin UI as part of Shadcn Labs */}
          <Link className="hero__labs pin-rise" href="/shadcn-labs" style={rise(0.2)}>
            <span className="hero__labsMark" aria-hidden="true">
              <LabsIcon />
            </span>
            <span className="hero__labsText">
              Part of <strong>Shadcn Labs</strong>
            </span>
            <svg className="hero__labsArrow" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M3.5 8h9M8.5 4l4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </Link>

          {/*
            The claim rises out of a clipping mask a line at a time, so the
            sentence arrives the way it reads rather than fading in whole.
          */}
          <h1 className="hero__claim">
            <span className="hero__line">
              <span className="hero__lineInner hero-line-in" style={rise(0.26)}>
                We turn{" "}
                <PinterestPeek />{" "}
                static designs
              </span>
            </span>
            <span className="hero__line">
              <span className="hero__lineInner hero-line-in" style={rise(0.34)}>
                into reusable components
              </span>
            </span>
          </h1>

          {/* the stamp goes to the shelf on this page, gliding there */}
          <motion.a
            className="hero__stamp hero-stamp-in"
            href="#components"
            onPointerEnter={tip}
            onPointerLeave={(event) => event.pointerType !== "touch" && tilt.set(0)}
            onFocus={(event) => !reduced && CHRISTMAS && event.currentTarget.matches(":focus-visible") && tilt.set(SHED_TILT)}
            onBlur={() => tilt.set(0)}
            whileHover={reduced || CHRISTMAS ? undefined : { scale: 1.04 }}
            whileTap={reduced ? undefined : { scale: 0.97 }}
          >
            {/* the tilt is inside: the link's own box stays put, so tipping never moves its edge off the pointer */}
            <motion.span className="hero__stampTilt" style={{ rotate: tilt }}>
              <span className="hero__stampShape" aria-hidden="true" />
              <span className="hero__stampLabel">Browse Components</span>
            </motion.span>
          </motion.a>
        </div>

        {/* the frame's foot: Santa and the snow at Christmas, Claudie the rest of the year */}
        {CHRISTMAS ? quiet && <HeroSnow tilt={tilt} masthead={!railed} /> : <HeroMascot />}
      </div>
    </main>
  );
}
