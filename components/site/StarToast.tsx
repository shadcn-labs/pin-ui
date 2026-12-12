"use client";

import { useEffect, useId, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion, type Transition, type Variants } from "motion/react";
import PinMark from "./PinMark";
import { LINKS } from "@/lib/links";
import { formatStars, useGitHubStars } from "@/lib/useGitHubStars";
import "./star-toast.css";

/**
 * "Liking Pin UI so far?" — a small note in the corner asking for a star on
 * GitHub and a follow on X, with a Shadcn Weekly card below. The card turns
 * the toast to a signup view (an address in, a confirmation mail out), and
 * back returns.
 *
 * It is a toast, not a dialog: it never takes focus on its own, never dims
 * the page and never stands between the visitor and what they were doing. It
 * slides in from the side a moment after the page has arrived, so the page
 * itself is seen first.
 *
 * Where: the pages people browse — the component list, the Blocx index, the
 * testimonials and the FAQ. Never the landing page, which makes its own case
 * (and has its own star card while sponsoring is parked); never inside a
 * component or a Blocx block, where people are looking at the thing itself
 * and the stage's own bar sits at the foot of the screen; and never the
 * waitlist, the sponsor checkout or the policies.
 *
 * How often: every time. Every load and every reload brings it, and so does
 * coming back to a browsing page from a component or a block. The cross, or
 * an answer, puts it away for the rest of that page load — moving between
 * browsing pages does not bring it straight back — and a reload or a new
 * visit asks again.
 */

/* long enough for the page to arrive first, short enough to be there on every look */
const DELAY_MS = 2200;

const PAGES = new Set(["/components", "/blocx", "/testimonials", "/faq"]);

/* in from the side with a slight spring, out the same way */
const slideIn: Transition = { type: "spring", visualDuration: 0.5, bounce: 0.2 };
const slideOut: Transition = { duration: 0.22, ease: [0.4, 0, 1, 1] };

/** Strong ease-out: starts fast, so the toast answers immediately. */
const easeOut = [0.23, 1, 0.32, 1] as const;

/*
 * How the two views swap: a click slides in the direction of travel, reduced
 * motion only fades, and the keyboard (Escape, Enter/Space) swaps instantly.
 * The movement is a transform, so it runs on the compositor, and a 2px blur
 * blends the overlapping views into one motion. Exits are faster than entries.
 */
type ViewMode = "slide" | "fade" | "instant";
type ViewCustom = { direction: number; mode: ViewMode };

const viewVariants: Variants = {
  center: ({ mode }: ViewCustom) => ({
    filter: "blur(0px)",
    opacity: 1,
    transform: "translateX(0px)",
    transition: mode === "slide" ? { duration: 0.28, ease: easeOut } : { duration: mode === "fade" ? 0.15 : 0 },
  }),
  enter: ({ direction, mode }: ViewCustom) =>
    mode === "slide"
      ? { filter: "blur(2px)", opacity: 0, transform: `translateX(${direction * 40}px)` }
      : { filter: "blur(0px)", opacity: 0, transform: "translateX(0px)" },
  exit: ({ direction, mode }: ViewCustom) =>
    mode === "slide"
      ? {
          filter: "blur(2px)",
          opacity: 0,
          transform: `translateX(${direction * -40}px)`,
          transition: { duration: 0.15, ease: easeOut },
        }
      : { opacity: 0, transition: { duration: mode === "fade" ? 0.1 : 0 } },
};

const allowed = (path: string) => PAGES.has(path);

/*
 * The confirmation replaces the form (and its focused Subscribe button), so it
 * takes focus itself whenever it appears: screen readers announce it and the
 * next Tab reaches "Read the latest issue". A stable function, so React calls
 * it on mount only, not on every render.
 */
function focusOnMount(node: HTMLElement | null) {
  node?.focus({ preventScroll: true });
}

/** Shadcn Weekly's app icon: the newsletter's mark on its brand blue. */
function ShadcnWeeklyIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 512 512" fill="none" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id="stoast-weekly-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#41a4ff" />
          <stop offset="1" stopColor="#0082fb" />
        </linearGradient>
      </defs>
      <rect width="512" height="512" fill="url(#stoast-weekly-bg)" rx="128" />
      <g
        transform="translate(256 256) scale(0.95) translate(-168 -124)"
        stroke="#fff"
        strokeWidth="32"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M0 128 80 208" />
        <path d="M16 40 168 192 320 40" />
        <path d="M336 128 256 208" />
      </g>
    </svg>
  );
}

export default function StarToast() {
  const pathname = usePathname() ?? "";
  const reduced = useReducedMotion();
  const stars = useGitHubStars();
  const titleId = useId();
  const [open, setOpen] = useState(false);
  /* put away for the rest of this page load: a reload starts afresh */
  const putAway = useRef(false);
  const onPage = allowed(pathname);
  const [view, setView] = useState<"main" | "weekly">("main");
  const [direction, setDirection] = useState(1);
  const [viewMode, setViewMode] = useState<ViewMode>("slide");
  /* going back returns focus to the card that opened the signup */
  const [weeklyCard, setWeeklyCard] = useState<HTMLButtonElement | null>(null);
  const returnFocus = useRef(false);
  /* the signup view is held at the main view's height, so the toast never resizes */
  const [mainView, setMainView] = useState<HTMLDivElement | null>(null);
  const [mainHeight, setMainHeight] = useState<number>();

  /*
   * Arriving on a browsing page — by loading it, reloading it, or coming back
   * to it from a component or a block — brings it in after a beat. Leaving
   * for a page it does not belong on takes it away. Moving between browsing
   * pages leaves it as it is.
   */
  useEffect(() => {
    if (!onPage) {
      setOpen(false);
      return;
    }
    if (putAway.current) return;
    const timer = setTimeout(() => setOpen(true), DELAY_MS);
    return () => clearTimeout(timer);
  }, [onPage]);

  const close = () => {
    putAway.current = true;
    setOpen(false);
  };

  /*
   * Shadcn Weekly, the Shadcn Labs newsletter: an address in, a confirmation
   * mail out. `/api/subscribe` forwards it to the central Shadcn Weekly API,
   * which handles the double opt-in. `website` is a field people never see;
   * a bot that fills it is told it worked and nothing is sent.
   */
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  /* `fromKeyboard`: Escape, or a click whose `detail` is 0 (Enter/Space) */
  const viewModeFor = (fromKeyboard: boolean): ViewMode => {
    if (fromKeyboard) return "instant";
    return reduced ? "fade" : "slide";
  };

  const showWeekly = (fromKeyboard = false) => {
    setDirection(1);
    setViewMode(viewModeFor(fromKeyboard));
    setView("weekly");
  };

  const showMain = (fromKeyboard = false) => {
    setDirection(-1);
    setViewMode(viewModeFor(fromKeyboard));
    returnFocus.current = true;
    setView("main");
    if (status === "error") {
      setStatus("idle");
      setMessage("");
    }
  };

  useEffect(() => {
    if (weeklyCard && returnFocus.current) {
      returnFocus.current = false;
      weeklyCard.focus({ preventScroll: true });
    }
  }, [weeklyCard]);

  useEffect(() => {
    if (!mainView) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setMainHeight(entry.borderBoxSize[0]?.blockSize);
    });
    observer.observe(mainView);
    return () => observer.disconnect();
  }, [mainView]);

  const subscribe = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = email.trim();
    if (!value) {
      setStatus("error");
      setMessage("Enter your email address.");
      return;
    }
    setStatus("loading");
    setMessage("");
    try {
      const response = await fetch("/api/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: value, page: pathname, source: "pin-ui", website }),
      });
      const result = (await response.json().catch(() => null)) as { message?: string } | null;
      setStatus(response.ok ? "success" : "error");
      setMessage(result?.message ?? "Something went wrong. Please try again.");
      if (response.ok) setEmail("");
    } catch {
      setStatus("error");
      setMessage("Network error. Please try again.");
    }
  };

  const main = (
    <div className="stoast__view" ref={setMainView}>
      <PinMark className="stoast__mark" />

      <p className="stoast__title" id={titleId}>
        Liking Pin UI so far?
      </p>
      <p className="stoast__copy">
        Star the repo and follow along on X for new components, drops and behind-the-scenes builds.
      </p>

      <div className="stoast__actions">
        <a className="stoast__btn stoast__btn--follow" href={LINKS.x} target="_blank" rel="noopener noreferrer" onClick={close}>
          <svg viewBox="0 0 24 24" aria-hidden="true" className="stoast__icon">
            <path d="M17.75 3h3.07l-6.71 7.67L22 21h-6.18l-4.84-6.33L5.44 21H2.37l7.18-8.2L2 3h6.34l4.37 5.78L17.75 3Zm-1.08 16.17h1.7L7.4 4.73H5.58l11.09 14.44Z" />
          </svg>
          Follow
        </a>
        <a
          className="stoast__btn stoast__btn--star"
          href={LINKS.github}
          target="_blank"
          rel="noopener noreferrer"
          onClick={close}
          aria-label={typeof stars === "number" ? `Star Pin UI on GitHub, ${stars} stars` : "Star Pin UI on GitHub"}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" className="stoast__icon">
            <path d="M12 2.2a9.8 9.8 0 0 0-3.1 19.1c.5.1.67-.21.67-.47v-1.66c-2.73.6-3.3-1.31-3.3-1.31-.45-1.14-1.1-1.44-1.1-1.44-.89-.61.07-.6.07-.6.98.07 1.5 1.01 1.5 1.01.88 1.5 2.3 1.07 2.86.82.09-.64.34-1.07.62-1.31-2.18-.25-4.47-1.09-4.47-4.85 0-1.07.38-1.95 1.01-2.63-.1-.25-.44-1.25.1-2.6 0 0 .82-.27 2.7 1a9.3 9.3 0 0 1 4.9 0c1.87-1.27 2.7-1 2.7-1 .53 1.35.2 2.35.1 2.6.63.68 1 1.56 1 2.63 0 3.77-2.29 4.6-4.48 4.84.35.3.67.9.67 1.82v2.7c0 .26.18.58.68.47A9.8 9.8 0 0 0 12 2.2Z" />
          </svg>
          Star
          {typeof stars === "number" && <span className="stoast__count">{formatStars(stars)}</span>}
        </a>
      </div>

      {/* in the soft fill, so the red Star stays the one loud thing; the newsletter's blue is in its icon */}
      <button
        ref={setWeeklyCard}
        type="button"
        className="stoast__weekly-card"
        onClick={(event) => showWeekly(event.detail === 0)}
      >
        <ShadcnWeeklyIcon className="stoast__weekly-icon" />
        <span className="stoast__weekly-text">
          <span className="stoast__weekly-name">Get Shadcn Weekly</span>
          <span className="stoast__weekly-line">The best of shadcn, every Monday</span>
        </span>
        <svg viewBox="0 0 24 24" aria-hidden="true" className="stoast__chevron">
          <path d="m9 18 6-6-6-6" />
        </svg>
      </button>
    </div>
  );

  const weekly = (
    <div className="stoast__view" style={{ minHeight: mainHeight }}>
      <div className="stoast__weekly-head">
        <ShadcnWeeklyIcon className="stoast__weekly-head-icon" />
        Shadcn Weekly
      </div>

      {status === "success" ? (
        /* the confirmation takes over the view, centred in the space the form used */
        <div className="stoast__done">
          <span className="stoast__done-badge" aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <path d="M20 6 9 17l-5-5" />
            </svg>
          </span>
          <output className="stoast__done-text">
            <span className="stoast__title" id={titleId} ref={focusOnMount} tabIndex={-1}>
              Thanks for subscribing!
            </span>
            <span className="stoast__copy">
              We&apos;ve sent you an email to <strong>confirm your address</strong>. If you don&apos;t see it, check
              your spam.
            </span>
          </output>
          <a
            className="stoast__btn stoast__btn--follow stoast__wide"
            href={LINKS.shadcnWeeklyLatest}
            target="_blank"
            rel="noopener noreferrer"
          >
            Read the latest issue
          </a>
        </div>
      ) : (
        <>
          <p className="stoast__title" id={titleId}>
            The best of shadcn, every Monday
          </p>
          <p className="stoast__copy">
            News, tutorials and tools from the ecosystem. See the{" "}
            <a className="stoast__link" href={LINKS.shadcnWeeklyLatest} target="_blank" rel="noopener noreferrer">
              latest issue
            </a>
            .
          </p>
          <form className="stoast__weekly-form" onSubmit={subscribe}>
            <input
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              hidden
              value={website}
              onChange={(event) => setWebsite(event.target.value)}
            />
            <input
              className="stoast__weekly-input"
              type="email"
              name="email"
              required
              maxLength={254}
              autoComplete="email"
              inputMode="email"
              placeholder="you@example.com"
              aria-label="Email address for Shadcn Weekly"
              aria-invalid={status === "error"}
              disabled={status === "loading"}
              value={email}
              autoFocus
              /* the browser's own validation blocked the submit: outline the field in red too */
              onInvalid={() => {
                setStatus("error");
                setMessage("");
              }}
              onChange={(event) => {
                setEmail(event.target.value);
                if (status === "error") {
                  setStatus("idle");
                  setMessage("");
                }
              }}
            />
            <button
              type="submit"
              className="stoast__btn stoast__btn--star stoast__weekly-submit"
              disabled={status === "loading"}
            >
              {status === "loading" ? "Subscribing…" : "Subscribe"}
            </button>
            {/* the central API's message (already subscribed, rate limited) takes the helper's place */}
            {status === "error" && message ? (
              <p className="stoast__helper stoast__helper--error" role="alert">
                {message}
              </p>
            ) : (
              <p className="stoast__helper">Free, no spam, unsubscribe anytime.</p>
            )}
          </form>
        </>
      )}
    </div>
  );

  return (
    /*
     * The dock: a fixed strip in the corner (the foot of the screen on a
     * phone) that clips what slides through it. The card comes in from past
     * the screen's edge, and without the clip that moment would put it
     * outside the page — which on a phone lets the whole page pan sideways.
     * It is empty, and lets every press through, whenever the card is not
     * there.
     */
    <div className="stoast-dock">
    <AnimatePresence>
      {open && (
        <motion.aside
          className="stoast"
          role="region"
          aria-labelledby={titleId}
          initial={reduced ? { opacity: 0 } : { opacity: 0, x: 64 }}
          animate={reduced ? { opacity: 1 } : { opacity: 1, x: 0, transition: slideIn }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, x: 48, transition: slideOut }}
          onKeyDown={(event) => {
            if (event.key !== "Escape") return;
            if (view === "weekly") showMain(true);
            else close();
          }}
        >
          {view === "weekly" && (
            <button
              type="button"
              className="stoast__corner stoast__corner--back"
              onClick={(event) => showMain(event.detail === 0)}
              aria-label="Back"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M19 12H5M12 19l-7-7 7-7" />
              </svg>
            </button>
          )}
          <button type="button" className="stoast__corner stoast__corner--close" onClick={close} aria-label="Not now">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>

          <div className="stoast__views">
            <AnimatePresence initial={false} mode="popLayout" custom={{ direction, mode: viewMode }}>
              <motion.div
                key={view}
                custom={{ direction, mode: viewMode }}
                variants={viewVariants}
                initial="enter"
                animate="center"
                exit="exit"
              >
                {view === "main" ? main : weekly}
              </motion.div>
            </AnimatePresence>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
    </div>
  );
}
