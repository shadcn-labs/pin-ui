import type { MakeCanvas, SnowCanvas, SnowTheme } from "../snow-look";
import { DropScene, type DropLayout } from "./drop-scene";

/**
 * Runs the section's snow, in a worker (drop.worker.ts) or, where a canvas
 * cannot be handed over, on the page itself. Spoken to only through these
 * messages. Times are ms since 1970: a worker's own clock starts later.
 */
export type ToDrop =
  | { type: "init"; canvas: SnowCanvas; theme: SnowTheme; still: boolean }
  | { type: "layout"; layout: DropLayout }
  | { type: "theme"; theme: SnowTheme }
  | { type: "run"; on: boolean }
  | { type: "knock"; i: number; a: number; at: number }
  | { type: "stir"; on: boolean }
  | { type: "air"; x: number; y: number; vx: number; vy: number };

export const clock = () => performance.timeOrigin + performance.now();

export class DropHost {
  private scene: DropScene | null = null;
  private still = false;
  private on = false;
  private raf = 0;

  constructor(private make: MakeCanvas) {}

  receive(m: ToDrop) {
    if (m.type === "init") {
      this.still = m.still;
      this.scene = new DropScene(m.canvas, this.make, m.theme, m.still);
      return;
    }
    const { scene } = this;
    if (!scene) return;
    switch (m.type) {
      case "layout":
        return scene.setLayout(m.layout);
      case "theme":
        return scene.setTheme(m.theme);
      case "knock":
        return scene.knock(m.i, m.a, m.at / 1000);
      case "stir":
        return scene.stir(m.on);
      case "air":
        return scene.air(m.x, m.y, m.vx, m.vy);
      case "run":
        this.stop();
        this.on = m.on && !this.still;
        if (!this.on) return;
        scene.resume(clock());
        this.raf = requestAnimationFrame(this.tick);
    }
  }

  stop() {
    this.on = false;
    cancelAnimationFrame(this.raf);
  }

  private tick = () => {
    if (!this.on) return;
    this.scene!.frame(clock());
    this.raf = requestAnimationFrame(this.tick);
  };
}
