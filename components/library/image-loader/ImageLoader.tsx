"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import GeneratingImage from "./image-loader-canvas";
import type { GenerationState } from "./image-loader-canvas";
import "./image-loader.css";

/**
 * Image Loader — a picture being generated, from noise to focus.
 *
 * A checkerboard of tiny squares idles under a diagonal sweep while the prompt
 * is read, then takes on colour from the middle outward, coarse blobs first
 * and detail after. Near the end the gaps close and the mosaic hands over to
 * the real photograph through a blur that tightens into focus. The caption
 * names the stage it is at and counts it up. It plays once and rests on the
 * finished picture; change `run` to have it generated again.
 */

export type ImageLoaderProps = {
  theme?: "light" | "dark";
  /** The finished picture. From another origin it needs CORS headers, or it resolves in grey. */
  src?: string;
  alt?: string;
  /** How long the pixels take to resolve once the picture has loaded, in ms. */
  durationMs?: number;
  /** Start again on its own a few seconds after it finishes. */
  loop?: boolean;
  /** Change it to start over: wire it to a reload button of your own. */
  run?: number;
};

const INITIAL: GenerationState = {
  elapsedMs: 0,
  percent: 0,
  stage: "Reading prompt",
  status: "thinking",
};

export default function ImageLoader({
  theme = "dark",
  src = "/library/mountain-lake.jpg",
  alt = "A cabin beside a mountain lake at dusk, under a full moon",
  durationMs = 8000,
  loop = false,
  run = 0,
}: ImageLoaderProps) {
  const [state, setState] = useState<GenerationState>(INITIAL);
  const [runKey, setRunKey] = useState(0);

  const { status, percent, stage, elapsedMs } = state;
  const busy = status === "thinking" || status === "generating";

  const restart = useCallback(() => {
    setState(INITIAL);
    setRunKey((k) => k + 1);
  }, []);

  const ran = useRef(run);
  useEffect(() => {
    if (ran.current === run) return;
    ran.current = run;
    restart();
  }, [run, restart]);

  // Left to loop, it runs again a few seconds after it finishes.
  useEffect(() => {
    if (status !== "done" || !loop) {
      return;
    }
    const id = window.setTimeout(restart, 4000);
    return () => window.clearTimeout(id);
  }, [status, loop, restart]);

  let title = "Generating image";
  let detail = stage;
  if (status === "done") {
    title = "Image generated";
    detail = `Took ${(elapsedMs / 1000).toFixed(1)}s`;
  } else if (status === "error") {
    title = "Generation failed";
    detail = "Something went wrong";
  }

  return (
    <div className="pload" data-theme={theme}>
      <div className="pload__caption">
        <div className="pload__row">
          <span className={busy ? "pload__title pload__title--busy" : "pload__title"}>{title}</span>
          <span className="pload__percent" data-visible={busy || undefined} aria-hidden="true">
            {percent}%
          </span>
        </div>
        <div className="pload__detail" key={detail}>
          {detail}
        </div>
        {/* Screen readers get stage changes, not every percent tick. */}
        <span className="pload__sr" role="status" aria-live="polite">
          {`${title}. ${detail}.`}
        </span>
      </div>

      <GeneratingImage src={src} alt={alt} runKey={runKey} durationMs={durationMs} onStateChange={setState} />
    </div>
  );
}
