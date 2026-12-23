import { Sleigh, type SleighPlace } from "./sleigh";
import { SnowEngine, type SnowCanvas, type SnowLayout, type SnowTheme, type Square } from "./snow-engine";

/**
 * Runs the scene and answers the page. The same class sits in a worker
 * (snow.worker.ts) or, in a browser that cannot hand a canvas over, on the page
 * itself; either way it is spoken to only through these messages.
 */

/** What the page says. */
export type ToSnow =
  | { type: "init"; canvas: SnowCanvas; sheet: string; theme: SnowTheme; still: boolean }
  | { type: "layout"; layout: SnowLayout }
  | { type: "square"; square: Square | null }
  | { type: "squareWidth"; width: number }
  | { type: "tilt"; deg: number }
  | { type: "theme"; theme: SnowTheme }
  | { type: "run"; on: boolean }
  | { type: "greet"; on: boolean }
  | { type: "leap" }
  /** His bubble is up, so the page needs him every frame rather than now and then. */
  | { type: "close"; on: boolean };

/** What the snow says back. */
export type FromSnow = { type: "ready" } | { type: "santa"; place: SleighPlace };

const PLACE_MS = 120;

export class SnowHost {
  private engine: SnowEngine | null = null;
  private sleigh = new Sleigh();
  private still = false;
  private sheet: ImageBitmap | null = null;
  private scale = 0;
  private dpr = 1;
  private on = false;
  private raf = 0;
  private close = false;
  private told = 0;
  private ready = false;

  constructor(
    private post: (m: FromSnow) => void,
    private make: (w: number, h: number) => SnowCanvas,
  ) {}

  receive(m: ToSnow) {
    if (m.type === "init") {
      this.still = m.still;
      this.engine = new SnowEngine({ canvas: m.canvas, make: this.make, sleigh: this.sleigh, theme: m.theme, still: m.still });
      void this.load(m.sheet);
      return;
    }
    const { engine } = this;
    if (!engine) return;
    switch (m.type) {
      case "layout":
        this.dpr = m.layout.dpr;
        engine.setLayout(m.layout);
        void this.fitSheet();
        this.tell(true);
        this.show();
        break;
      case "square":
        engine.setSquare(m.square);
        break;
      case "squareWidth":
        engine.resizeSquare(m.width);
        break;
      case "tilt":
        engine.setTilt(m.deg);
        break;
      case "theme":
        engine.setTheme(m.theme);
        break;
      case "greet":
        this.sleigh.greet(m.on);
        break;
      case "leap":
        this.sleigh.leap();
        break;
      case "close":
        this.close = m.on;
        break;
      case "run":
        this.on = m.on && !this.still;
        cancelAnimationFrame(this.raf);
        if (this.on) {
          engine.wake(performance.now());
          this.raf = requestAnimationFrame(this.tick);
        }
    }
  }

  stop() {
    this.on = false;
    cancelAnimationFrame(this.raf);
    this.sheet?.close();
  }

  private tick = (now: number) => {
    if (!this.on) return;
    if (this.engine!.frame(now)) this.tell(this.close || now - this.told > PLACE_MS, now);
    this.raf = requestAnimationFrame(this.tick);
  };

  private tell(due: boolean, now = 0) {
    if (!due) return;
    this.told = now;
    this.post({ type: "santa", place: this.sleigh.place });
  }

  /* ── Santa's parts ── */

  private async load(url: string) {
    try {
      this.sheet = await createImageBitmap(await (await fetch(url)).blob());
      await this.fitSheet();
    } catch {
      /* no sheet: it snows without him */
    }
    this.show();
  }

  /** Keeps a copy of the sheet at about the size it is drawn, which is both sharper and lighter than shrinking it each frame. */
  private async fitSheet() {
    const { sheet } = this;
    if (!sheet) return;
    const k = this.sleigh.sheetScale(this.dpr);
    if (!Number.isFinite(k) || k <= 0 || Math.abs(k - this.scale) < 0.02) return;
    this.scale = k;
    const w = Math.round(sheet.width * k);
    try {
      this.sleigh.dress(await createImageBitmap(sheet, { resizeWidth: w, resizeHeight: Math.round(sheet.height * k), resizeQuality: "high" }), w / sheet.width);
    } catch {
      this.sleigh.dress(sheet, 1);
    }
    if (this.still) this.engine?.draw();
  }

  /** The first picture is up: the page can fade it in. */
  private show() {
    if (this.ready || !this.engine?.placed) return;
    this.ready = true;
    this.post({ type: "ready" });
  }
}
