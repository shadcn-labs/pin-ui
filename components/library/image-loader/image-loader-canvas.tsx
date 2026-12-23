"use client";

import { useEffect, useRef, useState } from "react";

/* ------------------------------------------------------------------ */
/*  Card + grid                                                         */
/*  Card: 300×340, from Figma. Grid: the Figma staggered checkerboard   */
/*  (node 126:29) at half scale — 4px squares, rows touching, odd rows  */
/*  shifted half a step, a hairline gap between neighbours. Sized in    */
/*  whole device pixels so every square is identical and crisp.         */
/* ------------------------------------------------------------------ */
const W = 300;
const H = 340;
// Figma: 8.
const SQUARE = 4;
// Figma: 1 (min 1 device px).
const HGAP = 0.5;
const MAX_DPR = 2;

/** Figma stroke token, used for idle squares. */
const IDLE_RGB: RGB = [76, 76, 76];
const IDLE_ALPHA = 0.34;

/** Detail pyramid: level k averages 2^k × 2^k cells. Level 4 ≈ 80px blobs. */
const LEVELS = 5;

/** Minimum "thinking" time before pixels start to resolve, even if the asset is cached. */
const MIN_THINK_MS = 900;
/** From here the mosaic is static (detail, noise and gap-fill are complete). */
const SETTLE_AT = 0.8;
/** Baked blur strengths, as a downscale factor of the card (bigger = softer). */
const BLUR_STRONG = 14;
const BLUR_LIGHT = 5;
/** Where (0–1) in the run the mosaic hands off to the real image. */
const HANDOFF_AT = 0.84;
const HANDOFF_MS = 1500;

const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";
const EASE_IN_OUT = "cubic-bezier(0.77, 0, 0.175, 1)";

type RGB = [number, number, number];

export type GenerationStatus = "thinking" | "generating" | "done" | "error";

export interface GenerationState {
  status: GenerationStatus;
  /** 0–100 */
  percent: number;
  stage: string;
  elapsedMs: number;
}

interface Props {
  src: string;
  alt: string;
  /** Change to replay the generation from scratch. */
  runKey?: number;
  /** Time spent resolving pixels once the image is available. */
  durationMs?: number;
  onStateChange?: (state: GenerationState) => void;
  /** Debug: pin the animation at a fixed progress (0–1). */
  freezeAt?: number;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (e0: number, e1: number, x: number) => {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

const sweepWave = (diagonal: number, front: number, strength: number) => {
  if (strength <= 0) {
    return 0;
  }
  const w = Math.max(0, 1 - Math.abs(diagonal - front) / 0.22);
  return w * w * strength;
};

const stageFor = (t: number) => {
  if (t < 0.32) {
    return "Sketching composition";
  }
  if (t < 0.66) {
    return "Rendering details";
  }
  return "Refining";
};

/** Deterministic PRNG so every run feels organic but is reproducible. */
// Mulberry32 requires XOR and modulo-2^32 coercion to preserve seeded output.
/* eslint-disable no-bitwise, unicorn/prefer-math-trunc */
const mulberry32 = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 1_831_565_813) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
};
/* eslint-enable no-bitwise, unicorn/prefer-math-trunc */

/* ------------------------------------------------------------------ */
/*  Grid in device pixels                                               */
/* ------------------------------------------------------------------ */
interface Grid {
  wd: number;
  hd: number;
  /** Checker cell: square + hairline gap wide, one square tall. */
  cw: number;
  ch: number;
  sq: number;
  cols: number;
  rows: number;
  ox: number;
  oy: number;
  /** Per-cell: when it starts taking colour (0–1 of the run). */
  threshold: Float32Array;
  /** Per-cell: position along the idle sweep. */
  diag: Float32Array;
  /** Per-cell: noise phase + angular speed. */
  phase: Float32Array;
  speed: Float32Array;
}

const buildGrid = (dpr: number, seed: number): Grid => {
  const wd = Math.round(W * dpr);
  const hd = Math.round(H * dpr);
  const sq = Math.max(2, Math.round(SQUARE * dpr));
  const hgap = Math.max(1, Math.round(HGAP * dpr));
  const cw = sq + hgap;
  const ch = sq;
  // Keep at least a device pixel clear at every edge, then centre the grid.
  const cols = Math.floor((wd - 2 + hgap) / cw);
  const rows = Math.floor((hd - 2) / ch);
  const ox = Math.floor((wd - (cols * cw - hgap)) / 2);
  const oy = Math.floor((hd - rows * ch) / 2);
  const x = { count: cols };
  const y = { count: rows };
  const n = cols * rows;
  const rand = mulberry32(seed);
  const threshold = new Float32Array(n);
  const diag = new Float32Array(n);
  const phase = new Float32Array(n);
  const speed = new Float32Array(n);

  for (let r = 0; r < y.count; r += 1) {
    for (let c = 0; c < x.count; c += 1) {
      const i = r * x.count + c;
      const u = (c + 0.5) / x.count;
      const v = (r + 0.5) / y.count;
      // Subject (centre) settles first, edges last, with plenty of noise.
      const dist = Math.min(1, Math.hypot(u - 0.5, v - 0.5) / 0.7);
      threshold[i] = dist * 0.14 + rand() * 0.2;
      diag[i] = u * 0.55 + v * 0.45;
      phase[i] = rand() * Math.PI * 2;
      speed[i] = 1.6 + rand() * 2.8;
    }
  }

  return {
    ch,
    cols,
    cw,
    diag,
    hd,
    ox,
    oy,
    phase,
    rows,
    speed,
    sq,
    threshold,
    wd,
  };
};

/* ------------------------------------------------------------------ */
/*  Image → detail pyramid (each level bilinearly upsampled to the grid) */
/* ------------------------------------------------------------------ */
const buildPyramid = (
  img: HTMLImageElement,
  cols: number,
  rows: number
): Float32Array[] => {
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  const scale = Math.max(W / iw, H / ih);
  const sw = W / scale;
  const sh = H / scale;
  const sx = (iw - sw) / 2;
  const sy = (ih - sh) / 2;

  // Two-step downscale for a cleaner area average.
  const mid = document.createElement("canvas");
  mid.width = cols * 4;
  mid.height = rows * 4;
  const mctx = mid.getContext("2d");
  const small = document.createElement("canvas");
  small.width = cols;
  small.height = rows;
  const sctx = small.getContext("2d", { willReadFrequently: true });
  if (!mctx || !sctx) {
    throw new Error("2d context unavailable");
  }
  mctx.imageSmoothingQuality = "high";
  mctx.drawImage(img, sx, sy, sw, sh, 0, 0, mid.width, mid.height);
  sctx.imageSmoothingQuality = "high";
  sctx.drawImage(mid, 0, 0, cols, rows);
  // Throws if tainted.
  const { data } = sctx.getImageData(0, 0, cols, rows);

  const n = cols * rows;
  const base = new Float32Array(n * 3);
  for (let i = 0; i < n; i += 1) {
    base[i * 3] = data[i * 4];
    base[i * 3 + 1] = data[i * 4 + 1];
    base[i * 3 + 2] = data[i * 4 + 2];
  }

  const levels: Float32Array[] = [base];
  for (let k = 1; k < LEVELS; k += 1) {
    const b = 2 ** k;
    const cw = Math.ceil(cols / b);
    const ch = Math.ceil(rows / b);
    const coarse = new Float32Array(cw * ch * 3);
    for (let cy = 0; cy < ch; cy += 1) {
      for (let cx = 0; cx < cw; cx += 1) {
        let r = 0;
        let g = 0;
        let bl = 0;
        let cnt = 0;
        for (let y = cy * b; y < Math.min(rows, cy * b + b); y += 1) {
          for (let x = cx * b; x < Math.min(cols, cx * b + b); x += 1) {
            const j = (y * cols + x) * 3;
            r += base[j];
            g += base[j + 1];
            bl += base[j + 2];
            cnt += 1;
          }
        }
        const o = (cy * cw + cx) * 3;
        coarse[o] = r / cnt;
        coarse[o + 1] = g / cnt;
        coarse[o + 2] = bl / cnt;
      }
    }
    // Bilinear upsample back to grid resolution: soft blobs, not blocks.
    const up = new Float32Array(n * 3);
    for (let y = 0; y < rows; y += 1) {
      const fy = Math.min(ch - 1, Math.max(0, (y + 0.5) / b - 0.5));
      const y0 = Math.floor(fy);
      const y1 = Math.min(ch - 1, y0 + 1);
      const ty = fy - y0;
      for (let x = 0; x < cols; x += 1) {
        const fx = Math.min(cw - 1, Math.max(0, (x + 0.5) / b - 0.5));
        const x0 = Math.floor(fx);
        const x1 = Math.min(cw - 1, x0 + 1);
        const tx = fx - x0;
        const o = (y * cols + x) * 3;
        for (let k2 = 0; k2 < 3; k2 += 1) {
          const a = coarse[(y0 * cw + x0) * 3 + k2];
          const bb = coarse[(y0 * cw + x1) * 3 + k2];
          const c = coarse[(y1 * cw + x0) * 3 + k2];
          const d = coarse[(y1 * cw + x1) * 3 + k2];
          up[o + k2] = lerp(lerp(a, bb, tx), lerp(c, d, tx), ty);
        }
      }
    }
    levels.push(up);
  }
  return levels;
};

/**
 * Bake a blurred, cover-fitted copy of the image into a canvas by down- then
 * up-sampling. ~1–2ms once, works everywhere (no ctx.filter), and the result is a
 * static layer the compositor can fade for free — unlike an animated CSS blur.
 */
const bakeBlur = (
  img: HTMLImageElement,
  target: HTMLCanvasElement,
  wd: number,
  hd: number,
  factor: number
) => {
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  const scale = Math.max(W / iw, H / ih);
  const sw = W / scale;
  const sh = H / scale;
  const tiny = document.createElement("canvas");
  tiny.width = Math.max(2, Math.round(W / factor));
  tiny.height = Math.max(2, Math.round(H / factor));
  const mid = document.createElement("canvas");
  mid.width = tiny.width * 4;
  mid.height = tiny.height * 4;
  const tctx = tiny.getContext("2d");
  const mctx = mid.getContext("2d");
  const ctx = target.getContext("2d");
  if (!tctx || !mctx || !ctx) {
    return;
  }
  for (const c of [tctx, mctx, ctx]) {
    c.imageSmoothingQuality = "high";
  }
  tctx.drawImage(
    img,
    (iw - sw) / 2,
    (ih - sh) / 2,
    sw,
    sh,
    0,
    0,
    tiny.width,
    tiny.height
  );
  // Two-step upscale hides bilinear seams.
  mctx.drawImage(tiny, 0, 0, mid.width, mid.height);
  target.width = wd;
  target.height = hd;
  ctx.drawImage(mid, 0, 0, wd, hd);
};

/* ------------------------------------------------------------------ */

const ErrorIcon = () => (
  <svg
    width="20"
    height="20"
    viewBox="0 0 20 20"
    fill="none"
    aria-hidden="true"
  >
    <circle cx="10" cy="10" r="7.25" stroke="currentColor" strokeWidth="1.5" />
    <path
      d="M10 6.5v4.25"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
    <circle cx="10" cy="13.4" r="0.9" fill="currentColor" />
  </svg>
);
export default function GeneratingImage({
  src,
  alt,
  runKey = 0,
  durationMs = 8000,
  onStateChange,
  freezeAt,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const blurStrongRef = useRef<HTMLCanvasElement>(null);
  const blurLightRef = useRef<HTMLCanvasElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const onStateRef = useRef(onStateChange);
  onStateRef.current = onStateChange;
  const [status, setStatus] = useState<GenerationStatus>("thinking");

  useEffect(() => {
    const canvas = canvasRef.current;
    const imgEl = imgRef.current;
    const blurStrong = blurStrongRef.current;
    const blurLight = blurLightRef.current;
    if (!canvas || !imgEl || !blurStrong || !blurLight) {
      return;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return;
    }

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    const duration = reduceMotion ? Math.min(durationMs, 1800) : durationMs;
    const handoffMs = reduceMotion ? 400 : HANDOFF_MS;

    const dpr = Math.min(Math.max(window.devicePixelRatio || 1, 1), MAX_DPR);
    const grid = buildGrid(dpr, runKey * 7919 + 17);
    const { wd, hd, cw, ch, sq, cols, rows, ox, oy } = grid;
    canvas.width = wd;
    canvas.height = hd;

    const pixels = new Uint32Array(wd * hd);
    const frame = new ImageData(new Uint8ClampedArray(pixels.buffer), wd, hd);

    // Handoff — the ending. Mosaic → strong blur → light blur → sharp, so the image
    // focuses out of a blur. Every step is an opacity crossfade between static layers
    // (composite-only); animating `filter: blur()` measured 40–80ms dropped frames.
    const timing = { duration: handoffMs, fill: "both" as const };
    const anims = reduceMotion
      ? [
          canvas.animate([{ opacity: 1 }, { opacity: 0 }], {
            ...timing,
            easing: EASE_IN_OUT,
          }),
          imgEl.animate([{ opacity: 0 }, { opacity: 1 }], {
            ...timing,
            easing: EASE_OUT,
          }),
        ]
      : [
          // Mosaic dissolves into the strong blur.
          canvas.animate(
            [
              { easing: EASE_IN_OUT, offset: 0, opacity: 1 },
              { offset: 0.42, opacity: 0 },
              { offset: 1, opacity: 0 },
            ],
            timing
          ),
          blurStrong.animate(
            [
              { easing: EASE_OUT, offset: 0, opacity: 0 },
              { offset: 0.16, opacity: 1 },
              { offset: 1, opacity: 1 },
            ],
            timing
          ),
          // Blur tightens…
          blurLight.animate(
            [
              { offset: 0, opacity: 0 },
              { easing: EASE_IN_OUT, offset: 0.28, opacity: 0 },
              { offset: 0.66, opacity: 1 },
              { offset: 1, opacity: 1 },
            ],
            timing
          ),
          // …and the real image comes into focus, settling from a hair larger.
          imgEl.animate(
            [
              { offset: 0, opacity: 0, transform: "scale(1.02)" },
              {
                easing: EASE_OUT,
                offset: 0.5,
                opacity: 0,
                transform: "scale(1.02)",
              },
              { offset: 1, opacity: 1, transform: "scale(1)" },
            ],
            timing
          ),
        ];
    const imgAnim = anims.at(-1);
    if (!imgAnim) {
      throw new Error("Image handoff animation unavailable");
    }
    for (const a of anims) {
      a.pause();
      a.currentTime = 0;
    }

    let levels: Float32Array[] | null = null;
    let ready = false;
    let cancelled = false;
    let raf = 0;
    let last = performance.now();
    // Milliseconds, paused while the tab is hidden.
    let clock = 0;
    // Milliseconds since pixels started resolving.
    let genClock = -1;
    let handoffStarted = false;
    let settled = false;
    let finished = false;
    let lastPercent = -1;
    let lastStatus: GenerationStatus | null = null;

    const emit = (next: GenerationStatus, t: number) => {
      const percent = next === "done" ? 100 : Math.min(99, Math.floor(t * 100));
      if (next === lastStatus && percent === lastPercent) {
        return;
      }
      if (next !== lastStatus) {
        setStatus(next);
      }
      lastStatus = next;
      lastPercent = percent;
      let stage = stageFor(t);
      if (next === "thinking") {
        stage = "Reading prompt";
      } else if (next === "done") {
        stage = "Complete";
      }
      onStateRef.current?.({
        elapsedMs: clock,
        percent,
        stage,
        status: next,
      });
    };

    const loader = new Image();
    loader.decoding = "async";
    loader.src = src;
    const loadImage = async () => {
      try {
        await loader.decode();
        if (cancelled) {
          return;
        }
        try {
          levels = buildPyramid(loader, cols, rows);
        } catch {
          // Cross-origin without CORS: resolve in mono, then hand off.
          levels = null;
        }
        bakeBlur(loader, blurStrong, wd, hd, BLUR_STRONG);
        bakeBlur(loader, blurLight, wd, hd, BLUR_LIGHT);
        try {
          // Decode the visible image ahead of the handoff to avoid a hitch.
          await imgEl.decode();
        } catch {
          // The decoded loader still supplies the mosaic and blur layers.
        }
        if (!cancelled) {
          ready = true;
        }
      } catch {
        if (cancelled) {
          return;
        }
        cancelAnimationFrame(raf);
        emit("error", 0);
      }
    };
    void loadImage();

    const draw = (t: number, seconds: number) => {
      pixels.fill(0);

      // Continuous coarse → fine.
      const d = (LEVELS - 1) * (1 - smooth(0.04, 0.8, t));
      const l0 = Math.floor(d);
      const l1 = Math.min(LEVELS - 1, l0 + 1);
      const lf = d - l0;
      const A = levels ? levels[l0] : null;
      const B = levels ? levels[l1] : null;

      const noiseAmp = reduceMotion ? 0 : 64 * (1 - smooth(0.04, 0.8, t));
      const waveStrength = reduceMotion ? 0 : 1 - smooth(0, 0.28, t);
      const front = lerp(-0.3, 1.3, (seconds / 1.9) % 1);
      const gapFill = smooth(0.6, SETTLE_AT, t);
      const filling = gapFill > 0.004;

      for (let r = 0; r < rows; r += 1) {
        const y0 = oy + r * ch;
        const yEnd = y0 + ch;
        for (let c = 0; c < cols; c += 1) {
          // Checkerboard: odd rows are shifted half a step, exactly like Figma.
          const on = (r + c) % 2 === 0;
          if (!on && !filling) {
            continue;
          }
          const i = r * cols + c;

          // Idle: Figma stroke grey, lifted by a soft diagonal sweep.
          const wave = sweepWave(grid.diag[i], front, waveStrength);
          let red = lerp(IDLE_RGB[0], 214, wave * 0.6);
          let grn = lerp(IDLE_RGB[1], 214, wave * 0.6);
          let blu = lerp(IDLE_RGB[2], 214, wave * 0.6);
          let alpha = IDLE_ALPHA + wave * 0.42;

          if (A && B) {
            const th = grid.threshold[i];
            const pres = smooth(th, th + 0.3, t);
            if (pres > 0) {
              const o = i * 3;
              const n =
                noiseAmp > 0
                  ? Math.sin(grid.phase[i] + seconds * grid.speed[i]) * noiseAmp
                  : 0;
              red = lerp(red, lerp(A[o], B[o], lf) + n, pres);
              grn = lerp(grn, lerp(A[o + 1], B[o + 1], lf) + n, pres);
              blu = lerp(blu, lerp(A[o + 2], B[o + 2], lf) + n, pres);
              alpha = lerp(alpha, 1, pres);
            }
          }

          const rr = Math.trunc(Math.max(0, Math.min(255, red)));
          const gg = Math.trunc(Math.max(0, Math.min(255, grn)));
          const bb = Math.trunc(Math.max(0, Math.min(255, blu)));
          const rgb = bb * 65_536 + gg * 256 + rr;
          const x0 = ox + c * cw;
          // Near the end the holes fill in, so the checkerboard reads as one surface.
          const fillPx = filling
            ? Math.trunc(alpha * gapFill * 255) * 16_777_216 + rgb
            : 0;
          const corePx = on
            ? Math.trunc(alpha * 255) * 16_777_216 + rgb
            : fillPx;
          const coreEnd = x0 + sq;
          const cellEnd = filling ? Math.min(wd, x0 + cw) : coreEnd;

          for (let y = y0; y < yEnd; y += 1) {
            const row = y * wd;
            for (let x = x0; x < coreEnd; x += 1) {
              pixels[row + x] = corePx;
            }
            for (let x = coreEnd; x < cellEnd; x += 1) {
              pixels[row + x] = fillPx;
            }
          }
        }
      }

      ctx.putImageData(frame, 0, 0);
    };

    const finish = () => {
      if (cancelled || finished) {
        return;
      }
      finished = true;
      cancelAnimationFrame(raf);
      if (progressRef.current) {
        progressRef.current.style.transform = "scaleX(1)";
      }
      emit("done", 1);
    };

    const awaitHandoff = async () => {
      try {
        await imgAnim.finished;
      } catch {
        // Cancelling an animation rejects its finished promise during cleanup.
        return;
      }
      finish();
    };

    const advanceHandoff = (t: number) => {
      if (!handoffStarted && t >= HANDOFF_AT) {
        handoffStarted = true;
        for (const animation of anims) {
          animation.play();
        }
        void awaitHandoff();
      }
      if (t >= 1 && handoffStarted && imgAnim.playState === "finished") {
        finish();
        return true;
      }
      return false;
    };

    const tick = (now: number) => {
      if (cancelled) {
        return;
      }
      // Clamp dt: a hidden tab or long task pauses the run instead of skipping ahead.
      const dt = Math.min(now - last, 50);
      last = now;
      clock += dt;
      if (
        genClock < 0 &&
        ready &&
        (clock >= MIN_THINK_MS || freezeAt !== undefined)
      ) {
        genClock = 0;
      } else if (genClock >= 0) {
        genClock += dt;
      }

      let t = genClock < 0 ? 0 : clamp01(genClock / duration);
      const frozen = freezeAt !== undefined && genClock >= 0;
      if (frozen) {
        t = clamp01(freezeAt);
      }

      // Once settled the mosaic no longer changes: draw it one last time, then stop.
      if (!settled || frozen) {
        draw(t, clock / 1000);
      }
      if (t >= SETTLE_AT) {
        settled = true;
      }
      if (progressRef.current) {
        progressRef.current.style.transform = `scaleX(${t.toFixed(4)})`;
      }

      if (genClock < 0) {
        emit("thinking", 0);
      } else if (frozen) {
        const h = clamp01((t - HANDOFF_AT) / (1 - HANDOFF_AT));
        for (const a of anims) {
          a.currentTime = h * handoffMs;
        }
        emit("generating", t);
      } else {
        emit("generating", t);
        if (advanceHandoff(t)) {
          return;
        }
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      for (const a of anims) {
        a.cancel();
      }
      loader.src = "";
    };
  }, [src, runKey, durationMs, freezeAt]);

  const busy = status === "thinking" || status === "generating";
  // Baked blur layers for the ending; only their opacity animates (WAAPI).
  const blurClass =
    status === "done"
      ? "pload__blur pload__blur--done"
      : "pload__blur";

  return (
    // Unclipped frame carries the outside stroke; the card inside clips its layers.
    <div className="pload__frame">
      <div className="pload__card" data-status={status} aria-busy={busy}>
        <canvas ref={blurStrongRef} className={blurClass} aria-hidden="true" />
        <canvas ref={blurLightRef} className={blurClass} aria-hidden="true" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          ref={imgRef}
          className="pload__image"
          src={src}
          alt={status === "done" ? alt : ""}
          draggable={false}
        />
        <canvas ref={canvasRef} className="pload__mosaic" aria-hidden="true" />
        <div
          className="pload__progress"
          aria-hidden="true"
        >
          <div ref={progressRef} className="pload__progressBar" />
        </div>
        {status === "error" && (
          <div className="pload__error">
            <ErrorIcon />
            <span>Couldn’t load this image</span>
          </div>
        )}
      </div>
    </div>
  );
}
