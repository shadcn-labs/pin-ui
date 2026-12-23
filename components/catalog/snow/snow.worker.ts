import { SnowScene, type Calm, type SnowTheme } from "./snow-scene";

/** What the page tells the snow. */
export type SnowMessage =
  | { type: "init"; canvas: OffscreenCanvas; theme: SnowTheme; still: boolean }
  | { type: "size"; w: number; h: number; dpr: number }
  | { type: "calm"; calm: Calm[] }
  | { type: "theme"; theme: SnowTheme }
  | { type: "run"; on: boolean };

/* a worker's global, without pulling the webworker lib over the page's types */
const scope = self as unknown as {
  onmessage: ((e: MessageEvent<SnowMessage>) => void) | null;
  requestAnimationFrame(f: (t: number) => void): number;
  cancelAnimationFrame(id: number): void;
};

let scene: SnowScene | null = null;
let still = false;
let raf = 0;

const tick = (now: number) => {
  scene?.frame(now);
  raf = scope.requestAnimationFrame(tick);
};

scope.onmessage = ({ data }) => {
  if (data.type === "init") {
    scene = new SnowScene(data.canvas, (size) => new OffscreenCanvas(size, size));
    scene.setTheme(data.theme);
    still = data.still;
    return;
  }
  if (!scene) return;
  if (data.type === "size") scene.resize(data.w, data.h, data.dpr);
  else if (data.type === "calm") scene.setCalm(data.calm);
  else if (data.type === "theme") scene.setTheme(data.theme);
  else if (data.type === "run") {
    scope.cancelAnimationFrame(raf);
    if (data.on && !still) {
      scene.wake();
      raf = scope.requestAnimationFrame(tick);
    }
  }
  if (still) scene.still();
};
