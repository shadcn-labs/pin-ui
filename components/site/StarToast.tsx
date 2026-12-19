"use client";

import { useEffect, useId, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, MotionConfig, motion, useReducedMotion, type Transition, type Variants } from "motion/react";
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

/** The two views slide in the direction of travel (`custom`: 1 forward, -1 back). */
const slide: Variants = {
  center: { filter: "blur(0px)", opacity: 1, x: 0, transition: { duration: 0.28, ease: easeOut } },
  enter: (direction: number) => ({ filter: "blur(2px)", opacity: 0, x: direction * 40 }),
  exit: (direction: number) => ({
    filter: "blur(2px)",
    opacity: 0,
    transition: { duration: 0.15, ease: easeOut },
    x: direction * -40,
  }),
};

const allowed = (path: string) => PAGES.has(path);

/*
 * The confirmation replaces the form and its focused Subscribe button, so it
 * takes focus itself, unless the visitor has moved on to something else on
 * the page while the request was pending.
 */
function focusOnMount(node: HTMLElement | null) {
  const active = document.activeElement;
  if (node && (active === document.body || node.closest(".stoast")?.contains(active))) {
    node.focus({ preventScroll: true });
  }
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
  const weeklyCard = useRef<HTMLButtonElement>(null);

  /*
   * The card animates to the height of the views wrapper instead of jumping.
   * The leaving view is taken out of the flow while it exits (popLayout), so
   * the wrapper is always as tall as the current view.
   */
  const [views, setViews] = useState<HTMLDivElement | null>(null);
  const [viewHeight, setViewHeight] = useState<number | "auto">("auto");

  useEffect(() => {
    if (!views) {
      return;
    }
    const observer = new ResizeObserver(([entry]) => {
      if (entry) {
        setViewHeight(entry.borderBoxSize[0]?.blockSize ?? "auto");
      }
    });
    observer.observe(views);
    return () => observer.disconnect();
  }, [views]);

  /*
   * Arriving on a browsing page — by loading it, reloading it, or coming back
   * to it from a component or a block — brings it in after a beat. Leaving
   * for a page it does not belong on takes it away. Moving between browsing
   * pages leaves it as it is.
   */
  useEffect(() => {
    if (!onPage) {
      // it comes back on the first view, never straight into the signup with its focused field
      setOpen(false);
      setView("main");
      return;
    }
    if (putAway.current) return;
    const timer = setTimeout(() => setOpen(true), DELAY_MS);
    return () => clearTimeout(timer);
  }, [onPage]);

  const close = () => {
    putAway.current = true;
    setOpen(false);
    setView("main");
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

  const showWeekly = () => {
    setDirection(1);
    setView("weekly");
  };

  const showMain = () => {
    // stay on the signup while it is sending, so its confirmation is seen
    if (status === "loading") {
      return;
    }
    setDirection(-1);
    setView("main");
    // focus returns to the card that opened the signup (also when Motion reuses it mid-exit)
    requestAnimationFrame(() => weeklyCard.current?.focus({ preventScroll: true }));
    if (status === "error") {
      setStatus("idle");
      setMessage("");
    }
  };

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
    <div className="stoast__view">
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
        ref={weeklyCard}
        type="button"
        className="stoast__weekly-card"
        onClick={showWeekly}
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
    <div className="stoast__view">
      <div className="stoast__weekly-head">
        <ShadcnWeeklyIcon className="stoast__weekly-head-icon" />
        Shadcn Weekly
      </div>

      {status === "success" ? (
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
            if (view === "weekly") showMain();
            else close();
          }}
        >
          {view === "weekly" && (
            <button
              type="button"
              className="stoast__corner stoast__corner--back"
              onClick={showMain}
              aria-label="Back"
              disabled={status === "loading"}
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

          {/* reduced motion: Motion skips the movement and keeps the fades */}
          <MotionConfig reducedMotion="user">
            <motion.div
              className="stoast__views"
              initial={false}
              animate={{ height: viewHeight }}
              transition={{ duration: 0.28, ease: easeOut }}
            >
              <div ref={setViews} className="relative">
                <AnimatePresence initial={false} mode="popLayout" custom={direction}>
                  <motion.div
                    key={view}
                    custom={direction}
                    variants={slide}
                    initial="enter"
                    animate="center"
                    exit="exit"
                  >
                    {view === "main" ? main : weekly}
                  </motion.div>
                </AnimatePresence>
              </div>
            </motion.div>
          </MotionConfig>
        </motion.aside>
      )}
    </AnimatePresence>
    </div>
  );
}
