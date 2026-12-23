/**
 * The hero's snow: falling flakes, the snow that settles, the slab that slides
 * off the button, and the ground Santa's team runs on (sleigh.ts). It touches
 * no page: snow-layout.ts measures the hero and hands the shapes over, so all of
 * this can run in a worker (snow-host.ts) and never take a frame from the page.
 *
 * ── SETTLED SNOW IS A HEIGHT PROFILE ────────────────────────────────────
 * Each thing snow can land on is a Surface: for every column across it, where
 * its top edge is (`base`), how deep the snow on it is (`h`) and how deep it
 * could get there (`cap`). A landing flake adds a small mound at its column.
 * That is all the state a drift needs, so hundreds of settled flakes cost no
 * more than one, and a narrow letter stem holds a small cap while a wide pill
 * holds a deep one. The claim's top edge is read from its own letters, drawn
 * once off screen, so snow sits on the shapes and falls through the gaps.
 *
 * ── THE SLIDE ───────────────────────────────────────────────────────────
 * On the button the snow is a slab. Tilt past the angle friction can hold and
 * it accelerates by g(sin θ − μ cos θ); every column that crosses the edge
 * breaks into loose grains carrying the slab's speed and mass, which fall,
 * and pile up where they land.
 *
 * ── WHAT IT COSTS ───────────────────────────────────────────────────────
 * One canvas. Flakes, grains and the team are placed from ready-made pictures;
 * settled snow is kept as pictures too, redrawn only when it changed and at
 * most 12 times a second. It draws about 60 times a second however fast the
 * screen is, not at all off screen, at a resolution held to a pixel budget,
 * and a device that cannot keep up is given fewer flakes.
 */

import { Sleigh, type SleighWorld } from "./sleigh";
import { TAU, clamp, lump, paintCap, paintSprites, rand, type Ctx, type SnowCanvas, type SnowTheme, type Sprites } from "./snow-look";

export type { SnowCanvas, SnowTheme } from "./snow-look";

export type Box = { x: number; y: number; w: number; h: number };
/** The masthead's GitHub square: its right edge never moves, its width does. */
export type Square = { right: number; y: number; width: number };
/** The hero as the snow knows it, in frame px (snow-layout.ts). */
export type SnowLayout = {
  W: number;
  H: number;
  em: number;
  dpr: number;
  badge: Box | null;
  /** The top edge of each line of the claim, one value a pixel; NaN over the gaps. */
  lines: { x: number; base: Float32Array }[];
  /** The button, untilted. */
  button: Box | null;
  square: Square | null;
};

export type SnowOptions = {
  canvas: SnowCanvas;
  /** A spare canvas for pictures. */
  make: (w: number, h: number) => SnowCanvas;
  sleigh: Sleigh;
  theme: SnowTheme;
  /** Hold everything still: settled snow and a parked sleigh, nothing falling. */
  still: boolean;
};

type Surface = {
  kind: "badge" | "text" | "button" | "github" | "ground";
  /** Left edge and column width, in frame px. The button's are relative to its centre. */
  x: number;
  step: number;
  n: number;
  /** The top edge per column; NaN where there is nothing to land on. */
  base: Float32Array;
  h: Float32Array;
  cap: Float32Array;
  /** Highest point a flake could touch, to skip the column lookup early. */
  top: number;
  bottom: number;
  room: number;
};

type Flake = {
  x: number;
  y: number;
  r: number;
  vy: number;
  sway: number;
  phase: number;
  depth: number;
  spin: number;
  crystal: boolean;
  /** The surface it is drifting towards, and where along it. */
  goal: Surface | null;
  tx: number;
  /** Surfaces it has already fallen past, as bits. */
  passed: number;
};

type Grain = { x: number; y: number; vx: number; vy: number; r: number; dust: boolean; age: number };

const G = 1500; // px/s², for loose snow
const SLIDE_G = 3000; // the slab's: a touch livelier, so the slide lands inside a hover
const FRICTION = 0.045;
const GRAINS_MAX = 320;
const SETTLE_MS = 1000 / 12;
/* a 144Hz screen gets every other of its frames, a 60Hz one all of them */
const FRAME_MS = 12;
const GROUND_H = 64;

export class SnowEngine {
  private o: SnowOptions;
  private ctx: Ctx;
  /** The settled snow as pictures: what lies on the page's own shapes, and the floor. */
  private caps: { c: Ctx; x: number; y: number; w: number; h: number } | null = null;
  private floorPic: Ctx | null = null;
  private W = 0;
  private H = 0;
  private dpr = 1;
  private surfaces: Surface[] = [];
  private ground: Surface | null = null;
  private button: Surface | null = null;
  private bx = 0;
  private by = 0;
  private slab = { shift: 0, v: 0, live: false, owed: 0 };
  private flakes: Flake[] = [];
  private grains: Grain[] = [];
  private sprites: Sprites | null = null;
  private dirty = true;
  private floorDirty = true;
  private settledAt = 0;
  private tilt = 0;
  private layout: SnowLayout | null = null;
  private last = 0;
  private t = 0;
  private slow = 0;
  private quality = 1;

  private square: { s: Surface; right: number; width: number } | null = null;

  constructor(options: SnowOptions) {
    this.o = options;
    const c = options.canvas.getContext("2d") as Ctx | null;
    if (!c) throw new Error("snow: 2D canvas unavailable");
    this.ctx = c;
    this.paintSprites();
  }

  /** Whether it knows the hero yet. */
  get placed() {
    return this.layout !== null;
  }

  setTilt(deg: number) {
    this.tilt = deg;
  }

  setTheme(theme: SnowTheme) {
    if (theme === this.o.theme) return;
    this.o.theme = theme;
    this.paintSprites();
    this.dirty = this.floorDirty = true;
    if (this.o.still) this.draw();
  }

  /**
   * The masthead hands over to the side rail as the hero scrolls away. Its
   * square leaves with it, so the snow on it comes loose and falls; when the
   * masthead is back and has settled, the new square starts catching snow.
   */
  setSquare(square: Square | null) {
    if (this.layout) this.layout.square = square;
    if (square) this.findSquare(0.35);
    else this.dropSquare();
    if (this.o.still) this.draw();
  }

  /** Back from a pause: no time has passed. */
  wake(now: number) {
    this.last = now;
  }

  /* ── measuring ─────────────────────────────────────────────────────── */

  setLayout(layout: SnowLayout) {
    const { W, H, em, badge, button } = layout;
    this.layout = layout;

    // how full each surface was, so a resize does not melt the snow
    const fill = new Map<string, number>();
    const seen: Record<string, number> = {};
    for (const s of this.surfaces) {
      const key = `${s.kind}${(seen[s.kind] = (seen[s.kind] ?? -1) + 1)}`;
      let h = 0;
      let c = 0;
      for (let i = 0; i < s.n; i++) {
        h += s.h[i];
        c += s.cap[i];
      }
      fill.set(key, c ? clamp(h / c, 0, 1) : 0);
    }

    this.W = W;
    this.H = H;
    this.dpr = layout.dpr;
    this.o.canvas.width = Math.round(W * this.dpr);
    this.o.canvas.height = Math.round(H * this.dpr);

    const surfaces: Surface[] = [];
    if (badge) {
      const { x, y, w } = badge;
      const R = badge.h / 2;
      // a pill: flat on top, rounding away at the ends until snow cannot hold
      surfaces.push(
        this.surface("badge", x, 1, Math.round(w), em * 0.74, (i) => {
          const e = Math.min(i, w - i);
          const d = R - e;
          const drop = d > 0 ? R - Math.sqrt(Math.max(0, R * R - d * d)) : 0;
          return drop > R * 0.42 ? NaN : y + drop;
        }),
      );
    }
    for (const line of layout.lines) surfaces.push(this.finish("text", line.x, 1, line.base, em * 0.6));
    if (button) {
      const { w, h } = button;
      this.bx = button.x + w / 2;
      this.by = button.y + h / 2;
      this.button = this.surface("button", -w / 2 + 3, 2, Math.round((w - 6) / 2), em * 1.2, () => -h / 2 + 1);
      this.button.top += this.by;
      this.button.bottom += this.by;
      surfaces.push(this.button);
    }

    const phone = W < 700;
    const lift = phone ? 0.75 : 1;
    const settledSquare = this.findSquare(fill.get("github0") ?? 0.6, false);
    if (settledSquare) surfaces.push(settledSquare);
    this.ground = this.surface("ground", 0, 2, Math.ceil(W / 2) + 1, em * 0.6, (i) => {
      const x = i * 2;
      const dune = 25 + 8 * Math.sin(x * 0.0062 + 0.6) + 5 * Math.sin(x * 0.0137 + 2.2) + 2 * Math.sin(x * 0.034);
      return H - dune * lift;
    });
    surfaces.push(this.ground);

    const again: Record<string, number> = {};
    for (const s of surfaces) {
      if (s.kind === "github") continue; // filled as it was found
      const key = `${s.kind}${(again[s.kind] = (again[s.kind] ?? -1) + 1)}`;
      const full = this.o.still ? 0.85 : (fill.get(key) ?? (s.kind === "ground" ? 0.6 : 0.55));
      for (let i = 0; i < s.n; i++) s.h[i] = s.cap[i] * full;
    }
    this.surfaces = surfaces;
    this.slab = { shift: 0, v: 0, live: false, owed: 0 };
    this.countRoom();
    for (const f of this.flakes) f.goal = null;
    this.populate();

    this.o.sleigh.fit(W, H, em, 25 * lift, this.o.still);
    this.layCaps();
    this.floorPic = this.o.make(Math.round(W * this.dpr), Math.round(GROUND_H * this.dpr)).getContext("2d") as Ctx | null;
    this.dirty = this.floorDirty = true;
    if (this.o.still) {
      this.o.sleigh.step(0, 0, this.world, true);
      this.draw();
    }
  }

  /* ── the GitHub square ─────────────────────────────────────────────── */

  /**
   * Finds the square and lays its surface out from its right edge, which never
   * moves, across the widest it could open to. Only the columns over its
   * present width have anything under them.
   */
  private findSquare(full: number, join = true): Surface | null {
    this.dropSquare(false);
    const at = this.layout?.square;
    if (!at) return null;
    const { right, y } = at;
    const n = 180;
    const s = this.surface("github", right - n, 1, n, 0, () => y + 0.5);
    s.top = y - 16;
    s.bottom = y + 1;
    this.square = { s, right, width: 0 };
    this.shapeSquare(at.width);
    for (let i = 0; i < n; i++) s.h[i] = s.cap[i] * (this.o.still ? 0.85 : full);
    if (join) {
      this.surfaces.push(s);
      for (const f of this.flakes) f.passed = 0;
      this.countRoom();
      this.layCaps();
    }
    return s;
  }

  /** Gives the columns over the square's present width something to hold snow, and the rest nothing. */
  private shapeSquare(width: number) {
    const q = this.square;
    if (!q) return;
    q.width = width;
    const { s } = q;
    const from = s.n - width;
    const y = s.bottom - 0.5;
    const depth = Math.min(11, width * 0.3);
    for (let i = 0; i < s.n; i++) {
      const e = Math.min(i - from, s.n - i) - 0.5;
      const u = clamp(e / (depth * 1.5), 0, 1);
      s.base[i] = e >= 0 ? y : NaN;
      s.cap[i] = e >= 0 ? depth * Math.sqrt(1 - (1 - u) * (1 - u)) * (0.68 + 0.32 * lump(i * 1.7)) : 0;
    }
  }

  /** The square opened or closed: whatever is left over an edge, or heaped too steep beside it, falls. */
  resizeSquare(width: number) {
    const q = this.square;
    if (!q) return;
    if (this.layout?.square) this.layout.square.width = width;
    if (!width || Math.abs(width - q.width) < 0.5) return;
    const closing = width < q.width;
    this.shapeSquare(width);
    const { s } = q;
    const y = s.bottom;
    for (let i = 0; i < s.n; i++) {
      const spill = s.h[i] - s.cap[i];
      if (spill <= 0) continue;
      s.h[i] = s.cap[i];
      // the edge sweeps the snow along with it as it closes
      this.shed(s.x + i, y - spill * 0.5, spill, closing ? 34 : -10, -18);
    }
    this.countRoom();
    this.dirty = true;
    if (this.o.still) this.draw();
  }

  private dropSquare(fall = true) {
    const q = this.square;
    if (!q) return;
    if (fall && !this.o.still) for (let i = 0; i < q.s.n; i++) if (q.s.h[i] > 0) this.shed(q.s.x + i, q.s.bottom - q.s.h[i] * 0.5, q.s.h[i], 0, 0);
    const at = this.surfaces.indexOf(q.s);
    if (at >= 0) this.surfaces.splice(at, 1);
    for (const f of this.flakes) {
      if (f.goal === q.s) f.goal = null;
      f.passed = 0; // the bits count surfaces by place
    }
    this.square = null;
    this.dirty = true;
  }

  private loose = 0;
  /** Turns a little settled snow into grains, carrying what is too small to be one over to the next. */
  private shed(x: number, y: number, mass: number, vx: number, vy: number) {
    if (this.o.still) return;
    this.loose += mass;
    while (this.loose > 2.4 && this.grains.length < GRAINS_MAX) {
      const r = rand(0.9, 2.4);
      this.loose -= Math.PI * r * r * 0.62;
      this.grains.push({ x: x + rand(-1.5, 1.5), y: y + rand(-2, 1), vx: vx + rand(-14, 14), vy: vy + rand(-16, 8), r, dust: false, age: 0 });
    }
  }

  private surface(kind: Surface["kind"], x: number, step: number, n: number, max: number, top: (i: number) => number): Surface {
    const base = new Float32Array(n);
    for (let i = 0; i < n; i++) base[i] = top(i * (kind === "ground" ? 1 : step));
    return this.finish(kind, x, step, base, max);
  }

  /** Works out how much snow each column can hold: deep in the middle of a run, nothing at its ends. */
  private finish(kind: Surface["kind"], x: number, step: number, base: Float32Array, max: number): Surface {
    const n = base.length;
    const cap = new Float32Array(n);
    let top = Infinity;
    let bottom = -Infinity;
    for (let i = 0; i < n; ) {
      if (Number.isNaN(base[i])) {
        i++;
        continue;
      }
      let j = i;
      // a run ends at a gap or a step too steep for snow to bridge
      while (j + 1 < n && !Number.isNaN(base[j + 1]) && Math.abs(base[j + 1] - base[j]) < 2.6 * step) j++;
      const run = (j - i + 1) * step;
      const depth = Math.min(max, run * (kind === "text" ? 0.6 : 0.42));
      const shoulder = Math.min(run / 2, depth * (kind === "text" ? 1.1 : 1.7));
      for (let k = i; k <= j; k++) {
        const e = kind === "ground" ? shoulder : Math.min(k - i + 0.5, j - k + 0.5) * step;
        const u = clamp(e / shoulder, 0, 1);
        cap[k] = depth * Math.sqrt(1 - (1 - u) * (1 - u)) * (0.66 + 0.34 * lump(x + k * step));
        top = Math.min(top, base[k] - cap[k]);
        bottom = Math.max(bottom, base[k]);
      }
      i = j + 1;
    }
    return { kind, x, step, n, base, h: new Float32Array(n), cap, top, bottom, room: 0 };
  }

  private countRoom() {
    for (const s of this.surfaces) {
      let room = 0;
      for (let i = 0; i < s.n; i++) room += Math.max(0, s.cap[i] - s.h[i]) * s.step;
      s.room = room;
    }
  }

  /* ── flakes ────────────────────────────────────────────────────────── */

  private populate() {
    const want = this.o.still ? 0 : Math.round(clamp((this.W * this.H) / 9500, 42, 170) * this.quality);
    while (this.flakes.length < want) this.flakes.push(this.fresh(true));
    this.flakes.length = want;
  }

  private fresh(anywhere: boolean): Flake {
    const depth = Math.random();
    const near = depth > 0.35;
    const crystal = depth > 0.72 && Math.random() < 0.38;
    const f: Flake = {
      x: rand(-30, this.W + 30),
      y: anywhere ? rand(-this.H * 0.2, this.H * 0.95) : rand(-60, -8),
      depth,
      crystal,
      r: crystal ? rand(4.2, 6.6) : 0.9 + depth * depth * 2.8,
      vy: 26 + depth * 62 + rand(-6, 6),
      sway: rand(5, 16),
      phase: rand(0, TAU),
      spin: rand(-0.7, 0.7),
      goal: null,
      tx: 0,
      passed: 0,
    };
    /*
     * Some flakes are bound for a surface that still has room, the barest most
     * of all, so what has just been shaken off builds up again while you watch.
     * They only lean that way: it reads as drift, not as aim.
     */
    if (near && Math.random() < 0.5) {
      let total = 0;
      for (const s of this.surfaces) if (s.kind !== "ground") total += this.pull(s);
      let pick = Math.random() * total;
      if (total > 0)
        for (const s of this.surfaces) {
          if (s.kind === "ground") continue;
          pick -= this.pull(s);
          if (pick > 0) continue;
          for (let k = 0; k < 6; k++) {
            const i = Math.floor(Math.random() * s.n);
            if (s.cap[i] - s.h[i] < 0.4) continue;
            f.goal = s;
            f.tx = s.x + i * s.step + (s.kind === "button" ? this.bx : 0);
            if (anywhere) f.y = Math.min(f.y, s.top - 10);
            f.x = f.tx + rand(-70, 70);
            break;
          }
          break;
        }
    }
    return f;
  }

  /** Its picture no longer shows it as it is. */
  private stale(s: Surface) {
    if (s === this.ground) this.floorDirty = true;
    else this.dirty = true;
  }

  private pull(s: Surface) {
    return s.room * (s.kind === "button" ? 2.6 : s.kind === "github" ? 4 : s.kind === "badge" ? 1.3 : 1);
  }

  /** Lays a small mound at a column. Returns false where no more will stay. */
  private deposit(s: Surface, i: number, amount: number, radius: number) {
    let took = false;
    const k = Math.ceil(radius / s.step);
    for (let d = -k; d <= k; d++) {
      const j = i + d;
      if (j < 0 || j >= s.n || s.cap[j] <= 0) continue;
      const u = (d * s.step) / (radius + 0.01);
      const add = amount * (1 - u * u);
      if (add <= 0) continue;
      const next = Math.min(s.cap[j], s.h[j] + add);
      if (next > s.h[j]) {
        s.room -= (next - s.h[j]) * s.step;
        s.h[j] = next;
        took = true;
      }
    }
    if (took) this.stale(s);
    return took;
  }

  private fall(dt: number) {
    const wind = 15 * Math.sin(this.t * 0.21) + 9 * Math.sin(this.t * 0.57 + 1);
    const flat = !this.slab.live && Math.abs(this.tilt) < 0.4;
    for (let n = 0; n < this.flakes.length; n++) {
      const f = this.flakes[n];
      const was = f.y;
      f.phase += dt * (0.8 + f.depth);
      let vx = wind * (0.35 + f.depth) + Math.sin(f.phase) * f.sway;
      if (f.goal) vx = vx * 0.35 + clamp((f.tx - f.x) * 0.9, -34, 34);
      f.x += vx * dt;
      f.y += f.vy * dt;
      let gone = f.y > this.H + 10 || f.x < -60 || f.x > this.W + 60;
      if (!gone && f.depth > 0.35) {
        for (let b = 0; b < this.surfaces.length; b++) {
          const s = this.surfaces[b];
          if (f.y < s.top || was > s.bottom + 4 || f.passed & (1 << b)) continue;
          if (s.kind === "button" && !flat) continue;
          const local = f.x - s.x - (s.kind === "button" ? this.bx : 0);
          const i = Math.round(local / s.step);
          if (i < 0 || i >= s.n || Number.isNaN(s.base[i])) continue;
          const top = s.base[i] - s.h[i] + (s.kind === "button" ? this.by : 0);
          if (f.y < top) continue;
          // most drift past in front of the type; the ones bound for it, and a share of the rest, stay
          const lands = s.kind === "ground" || (f.goal ? f.goal === s : Math.random() < 0.4);
          if (lands && was <= top + 6) {
            this.deposit(s, i, s.kind === "text" ? 1.3 : 2, 2.5 + f.r * 1.5);
            gone = true;
            break;
          }
          f.passed |= 1 << b;
        }
      } else if (this.ground && f.y > this.floor(f.x)) gone = true;
      if (gone) this.flakes[n] = this.fresh(false);
    }
  }

  /* ── the slab on the button, and the grains it breaks into ──────────── */

  private slide(dt: number) {
    const s = this.button;
    if (!s) return;
    const deg = this.tilt;
    const a = (deg * Math.PI) / 180;
    const slab = this.slab;
    if (!slab.live) {
      if (Math.abs(deg) < 0.4) return;
      slab.live = true;
      this.dirty = true;
    }
    const drive = SLIDE_G * Math.sin(a);
    const hold = SLIDE_G * FRICTION * Math.cos(a);
    if (Math.abs(slab.v) < 4 && Math.abs(drive) <= hold) slab.v = 0;
    else {
      const way = slab.v !== 0 ? Math.sign(slab.v) : Math.sign(drive);
      const next = slab.v + (drive - way * hold) * dt;
      // friction stops a slab; it never sends one back
      slab.v = way !== Math.sign(next) && Math.abs(drive) <= hold ? 0 : next;
    }
    slab.shift += slab.v * dt;

    const edge = (s.n * s.step) / 2;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    let left = 0;
    for (let i = 0; i < s.n; i++) {
      if (s.h[i] <= 0) continue;
      const u = s.x + i * s.step + slab.shift;
      if (Math.abs(u) <= edge) {
        left += s.h[i];
        continue;
      }
      // over the edge: this column's mass becomes grains moving with the slab
      slab.owed += s.h[i] * s.step;
      const lip = Math.sign(u) * edge;
      while (slab.owed > 0 && this.grains.length < GRAINS_MAX) {
        const r = Math.random() < 0.16 ? rand(2.6, 4.2) : rand(0.9, 2.3);
        slab.owed -= Math.PI * r * r * 0.62;
        const y = s.base[i] - Math.random() * s.h[i];
        const v = slab.v * rand(0.65, 1.05);
        this.grains.push({
          x: this.bx + lip * cos - y * sin + rand(-2, 2),
          y: this.by + lip * sin + y * cos + rand(-1, 2),
          vx: v * cos + rand(-16, 16),
          vy: v * sin + rand(-26, 10),
          r,
          dust: false,
          age: 0,
        });
      }
      s.room += s.cap[i] >= s.h[i] ? s.h[i] * s.step : 0;
      s.h[i] = 0;
    }

    if (left <= 0) {
      slab.shift = slab.v = slab.owed = 0;
      if (Math.abs(deg) < 0.4) slab.live = false;
    } else if (slab.v === 0 && Math.abs(deg) < 0.4) {
      // it stopped part-way: the snow stays where it slid to
      const moved = new Float32Array(s.n);
      const by = Math.round(slab.shift / s.step);
      for (let i = 0; i < s.n; i++) {
        const j = i + by;
        if (j >= 0 && j < s.n) moved[j] = Math.min(s.h[i], s.cap[j]);
      }
      s.h = moved;
      slab.shift = 0;
      slab.live = false;
      this.countRoom();
    }
    if (!slab.live) this.dirty = true;
  }

  private tumble(dt: number) {
    const drag = Math.exp(-0.7 * dt);
    let keep = 0;
    for (const g of this.grains) {
      g.age += dt;
      g.vy += (g.dust ? 260 : G) * dt;
      g.vx *= g.dust ? Math.exp(-2.6 * dt) : drag;
      g.x += g.vx * dt;
      g.y += g.vy * dt;
      const floor = this.floor(g.x);
      if (g.dust ? g.age > 0.7 : g.y >= floor && g.vy > 0) {
        if (!g.dust && this.ground) {
          this.deposit(this.ground, Math.round(g.x / this.ground.step), g.r * 0.55, 4 + g.r * 2.2);
          if (g.r > 1.8 && Math.random() < 0.5) this.puff(g.x, floor, 1, 60);
        }
        continue;
      }
      if (g.x > -20 && g.x < this.W + 20 && g.y < this.H + 20) this.grains[keep++] = g;
    }
    // puffs added while looping sit past the old end; keep them too
    this.grains.length = keep;
    for (const p of this.puffs) if (this.grains.length < GRAINS_MAX) this.grains.push(p);
    this.puffs.length = 0;
  }
  private puffs: Grain[] = [];

  private puff(x: number, y: number, count: number, speed: number, drift = 0) {
    for (let k = 0; k < count; k++) {
      const a = rand(-Math.PI * 0.9, -Math.PI * 0.1);
      this.puffs.push({
        x: x + rand(-4, 4),
        y: y - 1,
        vx: Math.cos(a) * speed * rand(0.4, 1) + drift,
        vy: Math.sin(a) * speed * rand(0.5, 1.2),
        r: rand(0.8, 1.9),
        dust: true,
        age: rand(0, 0.2),
      });
    }
  }

  /** The snow's surface under a point of the floor. */
  private floor(x: number) {
    const g = this.ground;
    if (!g) return this.H;
    const i = clamp(Math.round(x / g.step), 0, g.n - 1);
    return g.base[i] - g.h[i];
  }

  /** What the sleigh can feel of the snow, and do to it. */
  private world: SleighWorld = {
    floor: (x) => this.floor(x),
    press: (x, depth) => this.press(x, depth),
    puff: (x, y, count, speed, drift) => this.puff(x, y, count, speed, drift),
  };

  private press(x: number, depth: number) {
    const g = this.ground;
    if (!g) return;
    const c = Math.round(x / g.step);
    const k = Math.ceil(8 / g.step);
    for (let d = -k; d <= k; d++) {
      const j = c + d;
      if (j < 0 || j >= g.n) continue;
      const u = (d * g.step) / 8.5;
      g.h[j] = Math.max(-3.4, g.h[j] - depth * Math.max(0, 1 - u * u));
    }
    this.floorDirty = true;
  }

  /* ── the loop ──────────────────────────────────────────────────────── */

  /** One tick of the screen. Returns whether it was worth drawing. */
  frame(now: number): boolean {
    const raw = now - this.last;
    if (raw < FRAME_MS || !this.layout) return false;
    this.last = now;
    const dt = Math.min(raw, 40) / 1000;
    this.t += dt;

    // a run of long frames means this device wants less snow
    this.slow = clamp(this.slow + (raw > 26 ? 1 : -0.6), 0, 90);
    if (this.slow >= 90 && this.quality > 0.4) {
      this.quality *= 0.7;
      this.slow = 0;
      this.populate();
    }

    this.fall(dt);
    this.slide(dt);
    this.tumble(dt);
    this.o.sleigh.step(dt, this.t, this.world, false);
    if (now - this.settledAt > SETTLE_MS || (this.slab.live && this.dirty)) {
      this.relax((now - this.settledAt) / 1000);
      if (this.dirty) this.drawCaps();
      if (this.floorDirty) this.drawFloor();
      this.settledAt = now;
    }
    this.compose();
    return true;
  }

  /** Fresh mounds slump into their neighbours, and old footprints fill in. */
  private relax(dt: number) {
    for (const s of this.surfaces) {
      if (s === this.button && this.slab.live) continue;
      const soft = s.kind === "ground" ? 0.07 : 0.16;
      let prev = s.h[0];
      for (let i = 1; i < s.n - 1; i++) {
        const here = s.h[i];
        if (s.cap[i] > 0 && s.cap[i - 1] > 0 && s.cap[i + 1] > 0) {
          const d = prev + s.h[i + 1] - 2 * here;
          if (d > 0.02 || d < -0.02) {
            s.h[i] = Math.min(s.cap[i], here + d * soft);
            this.stale(s);
          }
        }
        if (s.kind === "ground" && here < 0) s.h[i] = Math.min(0, s.h[i] + Math.min(dt, 0.2) * 0.16);
        prev = here;
      }
    }
  }

  /* ── drawing ───────────────────────────────────────────────────────── */

  private paintSprites() {
    this.sprites = paintSprites(this.o.make, this.o.theme);
  }

  /** Everything afresh, for a scene that holds still. */
  draw() {
    this.drawCaps();
    this.drawFloor();
    this.compose();
  }

  /** The frame, back to front: the team, the snow it sinks into, and what is falling before it. */
  private compose() {
    const { ctx: c, sprites, caps, floorPic } = this;
    if (!sprites) return;
    const d = this.dpr;
    c.setTransform(d, 0, 0, d, 0, 0);
    c.clearRect(0, 0, this.W, this.H);
    this.o.sleigh.draw(c, this.t);
    if (caps) c.drawImage(caps.c.canvas, caps.x, caps.y, caps.w, caps.h);
    if (floorPic) c.drawImage(floorPic.canvas, 0, this.H - GROUND_H, this.W, GROUND_H);
    for (const f of this.flakes) {
      c.globalAlpha = 0.28 + f.depth * 0.68;
      if (f.crystal) {
        const a = f.phase * f.spin;
        const cos = Math.cos(a) * d;
        const sin = Math.sin(a) * d;
        c.setTransform(cos, sin, -sin, cos, f.x * d, f.y * d);
        c.drawImage(sprites.crystal, -f.r, -f.r, f.r * 2, f.r * 2);
        c.setTransform(d, 0, 0, d, 0, 0);
      } else c.drawImage(sprites.dot, f.x - f.r, f.y - f.r, f.r * 2, f.r * 2);
    }
    for (const g of this.grains) {
      c.globalAlpha = g.dust ? clamp(1 - g.age / 0.7, 0, 1) * 0.8 : 1;
      c.drawImage(sprites.dot, g.x - g.r * 1.15, g.y - g.r * 1.15, g.r * 2.3, g.r * 2.3);
    }
    c.globalAlpha = 1;
    if (this.slab.live && this.button) this.drawButton(c);
  }

  private drawButton(c: Ctx) {
    c.save();
    c.translate(this.bx, this.by);
    c.rotate((this.tilt * Math.PI) / 180);
    paintCap(c, this.button!, this.o.theme, this.slab.shift);
    c.restore();
  }

  /** Room for the picture of the caps: just the part of the frame they are in. */
  private layCaps() {
    let x = Infinity;
    let y = Infinity;
    let r = 0;
    let b = 0;
    for (const s of this.surfaces) {
      if (s === this.ground) continue;
      const left = s.x + (s.kind === "button" ? this.bx : 0);
      x = Math.min(x, left - 6);
      r = Math.max(r, left + s.n * s.step + 6);
      y = Math.min(y, s.top - 24);
      b = Math.max(b, s.bottom + 24);
    }
    this.caps = null;
    this.dirty = true;
    if (r <= x || b <= y) return;
    x = Math.floor(Math.max(0, x));
    y = Math.floor(Math.max(0, y));
    const w = Math.ceil(Math.min(this.W, r) - x);
    const h = Math.ceil(Math.min(this.H, b) - y);
    const c = this.o.make(Math.round(w * this.dpr), Math.round(h * this.dpr)).getContext("2d") as Ctx | null;
    if (c) this.caps = { c, x, y, w, h };
  }

  private drawCaps() {
    this.dirty = false;
    if (!this.caps) return;
    const { c, x, y, w, h } = this.caps;
    c.setTransform(this.dpr, 0, 0, this.dpr, -x * this.dpr, -y * this.dpr);
    c.clearRect(x, y, w, h);
    for (const s of this.surfaces) {
      if (s === this.ground) continue;
      if (s.kind === "button") {
        if (!this.slab.live) this.drawButton(c);
      } else paintCap(c, s, this.o.theme);
    }
  }

  private drawFloor() {
    this.floorDirty = false;
    const c = this.floorPic;
    if (!c || !this.ground) return;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, (GROUND_H - this.H) * this.dpr);
    c.clearRect(0, this.H - GROUND_H, this.W, GROUND_H);
    this.drawGround(c, this.ground);
  }

  private drawGround(c: Ctx, s: Surface) {
    const dark = this.o.theme === "dark";
    const top = () => {
      c.beginPath();
      for (let i = 0; i < s.n; i++) {
        const y = s.base[i] - s.h[i];
        if (i === 0) c.moveTo(0, y);
        else c.lineTo(i * s.step, y);
      }
    };
    top();
    c.lineTo(this.W, this.H);
    c.lineTo(0, this.H);
    c.closePath();
    const g = c.createLinearGradient(0, this.H - 44, 0, this.H);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(1, dark ? "#c3d7ec" : "#cfe0f1");
    c.fillStyle = g;
    c.fill();
    if (!dark) {
      top();
      c.strokeStyle = "rgba(120, 156, 194, 0.6)";
      c.lineWidth = 1;
      c.stroke();
    }
  }
}
