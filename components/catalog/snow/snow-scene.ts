/**
 * The Christmas drop's snow: it falls behind a component and gathers along the
 * foot of the stage. It never rests on the component or shows over it.
 *
 * It knows nothing of the page. It is given a canvas, a size and the places
 * where words stand on the bare field, and it draws. That is what lets the same
 * class run in a worker, where it cannot take a frame from the component in
 * front of it, or on the page in a browser without OffscreenCanvas.
 *
 * Settled snow is a height per column rather than a pile of flakes, so a bank
 * under an hour of snow costs what it did in the first second.
 */

/** Words with nothing behind them, in CSS pixels from the stage's corner: no snow is drawn there. */
export type Calm = { x: number; y: number; w: number; h: number };
export type SnowTheme = "light" | "dark";
export type SnowSurface = HTMLCanvasElement | OffscreenCanvas;
type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

type Flake = { x: number; y: number; z: number; r: number; vy: number; sway: number; phase: number; spin: number };

/* one column of settled snow, in px */
const COL = 3;
const GROUND_CAP = 36;
const SPRITE = 48;
/* a 144Hz screen gets every other of its frames, a 60Hz one all of them */
const FRAME_MS = 12;

const INK = {
  /* by day white has little to stand out from, so the flakes are drawn larger and closer to solid */
  light: { size: 1.5, low: 0.62, high: 1, top: "#ffffff", foot: "#f1f5fb", rim: "rgba(112, 138, 184, 0.22)" },
  dark: { size: 1, low: 0.16, high: 0.85, top: "#ffffff", foot: "#aab6cb", rim: "rgba(255, 255, 255, 0)" },
} as const;

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

export class SnowScene {
  private ctx: Ctx | null;
  private w = 0;
  private h = 0;
  private dpr = 1;
  private theme: SnowTheme = "dark";
  private flakes: Flake[] = [];
  private calm: Calm[] = [];
  private ground = new Float32Array(0);
  private groundCap = new Float32Array(0);
  private soft: SnowSurface;
  private crystal: SnowSurface;
  private last = 0;
  private slow = 0;
  private share = 1;
  private wind = 0;

  constructor(
    private canvas: SnowSurface,
    make: (size: number) => SnowSurface
  ) {
    this.ctx = canvas.getContext("2d") as Ctx | null;
    this.soft = make(SPRITE);
    this.crystal = make(SPRITE);
    this.paintSprites();
  }

  resize(w: number, h: number, dpr: number) {
    const first = this.w === 0;
    const oldW = this.w;
    this.w = w;
    this.h = h;
    this.dpr = dpr;
    this.canvas.width = Math.max(1, Math.round(w * dpr));
    this.canvas.height = Math.max(1, Math.round(h * dpr));

    /* the bank along the foot: two slow waves, already half laid when you arrive */
    const n = Math.ceil(w / COL) + 1;
    const next = new Float32Array(n);
    this.groundCap = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = i * COL;
      this.groundCap[i] = GROUND_CAP * (0.62 + 0.26 * Math.sin(x * 0.0061 + 1.1) + 0.12 * Math.sin(x * 0.017 + 4));
      next[i] = first ? this.groundCap[i] * 0.5 : this.ground[Math.min(this.ground.length - 1, Math.round((i / n) * this.ground.length))];
    }
    this.ground = next;

    const want = this.count();
    if (oldW) for (const f of this.flakes) f.x *= w / oldW;
    while (this.flakes.length < want) this.flakes.push(this.fresh(true));
    this.flakes.length = want;
  }

  setTheme(theme: SnowTheme) {
    if (theme === this.theme) return;
    this.theme = theme;
  }

  /** Where the bare words are, as they are now. */
  setCalm(calm: Calm[]) {
    this.calm = calm;
  }

  /** One frame. `now` in ms. */
  frame(now: number) {
    if (this.last && now - this.last < FRAME_MS) return;
    const dt = Math.min((now - (this.last || now)) / 1000, 0.05);
    const real = now - (this.last || now);
    this.last = now;
    /* a machine that cannot keep up is given fewer flakes, once and for good */
    if (real > 30 && real < 400) this.slow++;
    else if (this.slow > 0) this.slow -= 0.5;
    if (this.slow > 40 && this.share > 0.4) {
      this.share *= 0.7;
      this.slow = 0;
      this.flakes.length = Math.min(this.flakes.length, this.count());
    }
    this.step(dt, now / 1000);
    this.draw();
  }

  /** Come back from a pause without a jump. */
  wake() {
    this.last = 0;
  }

  /** Reduced motion: the snow that has settled, and nothing in the air. */
  still() {
    for (let i = 0; i < this.ground.length; i++) this.ground[i] = this.groundCap[i] * 0.9;
    this.flakes.length = 0;
    this.draw();
  }

  /* ── the physics ─────────────────────────────────────────────────────── */

  private count() {
    return Math.round(clamp((this.w * this.h) / 8200, 34, 120) * this.share);
  }

  private fresh(anywhere: boolean): Flake {
    /* most of the snow is far off: small, slow and faint */
    const z = Math.pow(Math.random(), 1.7);
    return {
      x: Math.random() * this.w,
      y: anywhere ? Math.random() * this.h : -8 - Math.random() * 30,
      z,
      r: 0.9 + z * 2.5,
      vy: 20 + z * 46 + Math.random() * 8,
      sway: 5 + Math.random() * 13,
      phase: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 1.2,
    };
  }

  private land(h: Float32Array, at: number, amount: number, cap: (i: number) => number) {
    for (let k = -4; k <= 4; k++) {
      const i = at + k;
      if (i < 0 || i >= h.length) continue;
      h[i] = Math.min(cap(i), h[i] + amount * (1 - Math.abs(k) / 5));
    }
  }

  private step(dt: number, t: number) {
    this.wind = Math.sin(t * 0.21) * 9 + Math.sin(t * 0.083 + 2) * 7;

    for (let n = 0; n < this.flakes.length; n++) {
      const f = this.flakes[n];
      f.y += f.vy * dt;
      f.x += (this.wind * (0.4 + f.z) + Math.sin(t * 0.9 + f.phase) * f.sway) * dt;
      if (f.x < -12) f.x += this.w + 24;
      else if (f.x > this.w + 12) f.x -= this.w + 24;

      const g = clamp(Math.round(f.x / COL), 0, this.ground.length - 1);
      if (f.y > this.h - this.ground[g]) {
        this.land(this.ground, g, 0.5 + f.r * 0.3, (j) => this.groundCap[j]);
        this.flakes[n] = this.fresh(false);
      }
    }
  }

  /* ── the drawing ─────────────────────────────────────────────────────── */

  private paintSprites() {
    const mid = SPRITE / 2;
    const soft = this.soft.getContext("2d") as Ctx | null;
    const crystal = this.crystal.getContext("2d") as Ctx | null;
    if (!soft || !crystal) return;

    soft.clearRect(0, 0, SPRITE, SPRITE);
    const g = soft.createRadialGradient(mid, mid, 0, mid, mid, mid);
    g.addColorStop(0, "rgba(255, 255, 255, 1)");
    g.addColorStop(0.5, "rgba(255, 255, 255, 0.95)");
    g.addColorStop(1, "rgba(255, 255, 255, 0)");
    soft.fillStyle = g;
    soft.fillRect(0, 0, SPRITE, SPRITE);

    /* the nearest few are close enough to see their arms */
    crystal.clearRect(0, 0, SPRITE, SPRITE);
    crystal.save();
    crystal.translate(mid, mid);
    crystal.strokeStyle = "#ffffff";
    crystal.lineWidth = 3.6;
    crystal.lineCap = "round";
    for (let i = 0; i < 6; i++) {
      crystal.rotate(Math.PI / 3);
      crystal.beginPath();
      crystal.moveTo(0, 0);
      crystal.lineTo(0, -mid + 6);
      crystal.moveTo(0, -mid * 0.5);
      crystal.lineTo(-5, -mid * 0.5 - 6);
      crystal.moveTo(0, -mid * 0.5);
      crystal.lineTo(5, -mid * 0.5 - 6);
      crystal.stroke();
    }
    crystal.restore();
  }

  private draw() {
    const c = this.ctx;
    if (!c) return;
    const ink = INK[this.theme];
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.clearRect(0, 0, this.w, this.h);

    const t = this.last / 1000;
    for (const f of this.flakes) {
      const seen = this.hush(f);
      if (seen <= 0) continue;
      c.globalAlpha = (ink.low + (ink.high - ink.low) * f.z) * seen;
      if (f.z > 0.62) {
        const s = f.r * 3.4 * ink.size;
        const a = f.phase + t * f.spin;
        const cos = Math.cos(a) * this.dpr;
        const sin = Math.sin(a) * this.dpr;
        c.setTransform(cos, sin, -sin, cos, f.x * this.dpr, f.y * this.dpr);
        c.drawImage(this.crystal, -s / 2, -s / 2, s, s);
        c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      } else {
        const s = f.r * 2.5 * ink.size;
        c.drawImage(this.soft, f.x - s / 2, f.y - s / 2, s, s);
      }
    }
    c.globalAlpha = 1;
    this.bank(this.ground, this.h - GROUND_CAP);
  }

  /* 1 in the open, nothing over bare words, with a soft edge between */
  private hush(f: Flake) {
    let k = 1;
    for (const r of this.calm) {
      const away = Math.max(r.x - f.x, f.x - r.x - r.w, r.y - f.y, f.y - r.y - r.h);
      k = Math.min(k, clamp(away / 26, 0, 1));
    }
    return k;
  }

  /* the bank along the foot: one soft outline, lit from above */
  private bank(h: Float32Array, top: number) {
    const c = this.ctx!;
    const ink = INK[this.theme];
    const last = h.length - 1;
    const at = (i: number) => this.h - (h[Math.max(0, i - 1)] + h[i] * 2 + h[Math.min(last, i + 1)]) / 4;

    c.beginPath();
    c.moveTo(0, this.h + 2);
    for (let i = 0; i < last; i += 2) {
      const x = i * COL;
      const j = Math.min(last, i + 2);
      c.quadraticCurveTo(x, at(i), (x + j * COL) / 2, (at(i) + at(j)) / 2);
    }
    c.lineTo(last * COL, this.h + 2);
    c.closePath();
    const g = c.createLinearGradient(0, top, 0, this.h);
    g.addColorStop(0, ink.top);
    g.addColorStop(1, ink.foot);
    c.fillStyle = g;
    c.fill();
    c.strokeStyle = ink.rim;
    c.lineWidth = 1;
    c.stroke();
  }
}
