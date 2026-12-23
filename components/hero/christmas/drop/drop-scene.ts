/**
 * Snow over the Christmas drop's section: it falls, settles on the heading's
 * letters and comes off one that is knocked. The cards stand in front of all of
 * it: it passes behind them and never lies on them. It touches no page: DropSection.tsx measures the section and hands
 * the shapes over, so all of this can run in a worker.
 *
 * ── ONE LAW OF MOTION ───────────────────────────────────────────────────
 * Every loose piece of snow, from powder to a broken-off lump, obeys the same
 * equation: gravity down, and air drag against its speed *through the air*,
 * growing with the square of it. A piece is told apart only by its terminal
 * speed (small light flakes about 30px/s, lumps about 900), and everything
 * else follows. Flakes ride each gust and swirl round the pointer because the
 * air carries them; lumps hardly notice it.
 *
 * ── HOW IT COMES LOOSE ──────────────────────────────────────────────────
 * Settled snow holds together until it is thrown harder than it can grip. The
 * snow on a letter is a row of slabs, each with a grip of its own. A knocked
 * letter swings (swing.ts), its top is thrown hardest, and a slab whose grip is
 * passed breaks off with the speed the letter had there: into lumps, grains
 * and a breath of powder. They fall away behind the cards.
 */

import { TAU, clamp, lump, paintCap, paintSprites, rand, type Ctx, type MakeCanvas, type Profile, type SnowCanvas, type SnowTheme, type Sprites } from "../snow-look";
import { LETTERS, TITLE } from "./letters";
import { RING, motion } from "./swing";

/** The section, in px from its corner. */
export type DropLayout = {
  W: number;
  H: number;
  dpr: number;
  /** The heading's box; its letters are LETTERS scaled to it. */
  title: { x: number; y: number; w: number };
};

type Surface = Profile & {
  cap: Float32Array;
  top: number;
  bottom: number;
  /** The foot it swings about, its last knock and its slabs. */
  letter: { px: number; py: number; a: number; at: number; slabs: { from: number; to: number; grip: number }[] };
};

type Piece = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  /** The speed it falls at once the air holds it: what makes it powder or a lump. */
  vt: number;
  /** Seconds it has left, for powder; Infinity for the rest. */
  life: number;
  alpha: number;
  depth: number;
  spin: number;
  phase: number;
  kind: "flake" | "crystal" | "grain" | "lump" | "powder";
  /** The letter it came off, which it does not land on again. */
  from: Surface | null;
};

const G = 1500; // px/s²
const LOOSE_MAX = 420;
const FRAME_MS = 12;
const SETTLE_MS = 1000 / 15;

export class DropScene {
  private ctx: Ctx;
  private sprites: Sprites;
  private L: DropLayout | null = null;
  private letters: Surface[] = [];
  private flakes: Piece[] = [];
  private loose: Piece[] = [];
  private pic: { c: Ctx; x: number; y: number; w: number; h: number } | null = null;
  private dirty = true;
  private last = 0;
  private settled = 0;
  private t = 0;
  private slow = 0;
  private quality = 1;
  /** The pointer's wake: air dragged along behind it. */
  private wake = { x: 0, y: 0, vx: 0, vy: 0 };
  /** The flurry a hand on the heading stirs up, 0–1, and where it is heading. */
  private flurry = 0;
  private stirred = false;

  constructor(
    private canvas: SnowCanvas,
    private make: MakeCanvas,
    private theme: SnowTheme,
    private still: boolean,
  ) {
    const c = canvas.getContext("2d") as Ctx | null;
    if (!c) throw new Error("snow: 2D canvas unavailable");
    this.ctx = c;
    this.sprites = paintSprites(make, theme);
  }

  /* ── what the page says ────────────────────────────────────────────── */

  setTheme(theme: SnowTheme) {
    if (theme === this.theme) return;
    this.theme = theme;
    this.sprites = paintSprites(this.make, theme);
    this.dirty = true;
    if (this.still) this.draw();
  }

  setLayout(L: DropLayout) {
    // a resize keeps the snow that is there
    const was = this.letters.map((s) => s.h.reduce((a, b) => a + b, 0) / Math.max(1, s.cap.reduce((a, b) => a + b, 0)));
    this.L = L;
    this.canvas.width = Math.round(L.W * L.dpr);
    this.canvas.height = Math.round(L.H * L.dpr);

    const k = L.title.w / TITLE.w;
    this.letters = this.readLetters(L, k);
    this.letters.forEach((s, i) => this.fill(s, this.still ? 0.9 : (was[i] ?? 0.8)));

    const want = this.still ? 0 : Math.round(clamp((L.W * L.H) / 9000, 44, 220) * this.quality);
    while (this.flakes.length < want) this.flakes.push(this.flake(true));
    this.flakes.length = want;
    this.layPicture();
    this.dirty = true;
    if (this.still) this.draw();
  }

  /** Knocks a letter, `a` radians at most, at a moment on the shared clock. */
  knock(i: number, a: number, at: number) {
    const s = this.letters[i];
    if (!s || this.still) return;
    s.letter.a = a;
    s.letter.at = at;
    this.dirty = true;
  }

  stir(on: boolean) {
    this.stirred = on;
  }

  /** The pointer moved: the air near it goes along. */
  air(x: number, y: number, vx: number, vy: number) {
    const w = this.wake;
    w.x = x;
    w.y = y;
    w.vx = clamp(vx, -900, 900);
    w.vy = clamp(vy, -900, 900);
  }

  /** Back from a pause: no time has passed. */
  resume(now: number) {
    this.last = now;
  }

  /* ── the shapes ────────────────────────────────────────────────────── */

  /** Each letter's own top edge, read from its outline. */
  private readLetters(L: DropLayout, k: number): Surface[] {
    const pad = 2;
    return LETTERS.map((l) => {
      const w = Math.ceil(l.w * k) + pad * 2;
      const h = Math.ceil(TITLE.h * k) + pad * 2;
      const c = this.make(w, h).getContext("2d", { willReadFrequently: true }) as Ctx;
      c.translate(pad - l.x * k, pad);
      c.scale(k, k);
      c.fill(new Path2D(l.d));
      const { data } = c.getImageData(0, 0, w, h);
      const left = L.title.x + l.x * k - pad;
      const base = new Float32Array(w).fill(NaN);
      for (let x = 0; x < w; x++)
        for (let y = 0; y < h; y++)
          if (data[(y * w + x) * 4 + 3] > 110) {
            base[x] = L.title.y + y - pad;
            break;
          }
      const s = this.surface(left, 1, base, TITLE.baseline * k * 0.13);
      const letter = { px: L.title.x + (l.x + l.w / 2) * k, py: L.title.y + TITLE.baseline * k, a: 0, at: -1e9, slabs: slabs(w, Math.max(5, 90 * k)) };
      return { ...s, letter };
    });
  }

  /** How much snow each column can hold: deep in the middle of a run, nothing at its ends. */
  private surface(x: number, step: number, base: Float32Array, max: number): Omit<Surface, "letter"> {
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
      while (j + 1 < n && !Number.isNaN(base[j + 1]) && Math.abs(base[j + 1] - base[j]) < 2.6 * step) j++;
      const run = (j - i + 1) * step;
      const depth = Math.min(max, run * 0.55);
      const shoulder = Math.min(run / 2, depth * 1.4);
      for (let k = i; k <= j; k++) {
        const u = clamp((Math.min(k - i, j - k) + 0.5) * step / shoulder, 0, 1);
        cap[k] = depth * Math.sqrt(1 - (1 - u) * (1 - u)) * (0.66 + 0.34 * lump(x + k * step));
        top = Math.min(top, base[k] - cap[k]);
        bottom = Math.max(bottom, base[k]);
      }
      i = j + 1;
    }
    return { x, step, n, base, h: new Float32Array(n), cap, top, bottom };
  }

  private fill(s: Surface, full: number) {
    for (let i = 0; i < s.n; i++) s.h[i] = s.cap[i] * clamp(full, 0, 1);
  }

  /* ── what falls ────────────────────────────────────────────────────── */

  private flake(anywhere: boolean): Piece {
    const { W, H, title } = this.L!;
    const depth = Math.random();
    const crystal = depth > 0.7 && Math.random() < 0.4;
    // a good share of them come down over the heading, so what is shaken off gathers again while you watch
    const over = Math.random() < 0.34 + this.flurry * 0.36;
    return {
      x: over ? rand(title.x - 40, title.x + title.w + 40) : rand(-30, W + 30),
      y: anywhere ? rand(0, H) : rand(-40, -6),
      vx: 0,
      vy: 0,
      r: crystal ? rand(4, 6.4) : 0.9 + depth * depth * 2.7,
      vt: 30 + depth * 64 + rand(-6, 6),
      life: Infinity,
      alpha: 0.28 + depth * 0.68,
      depth,
      spin: rand(-0.7, 0.7),
      phase: rand(0, TAU),
      kind: crystal ? "crystal" : "flake",
      from: null,
    };
  }

  private throwOff(kind: "grain" | "lump" | "powder", x: number, y: number, vx: number, vy: number, from: Surface | null) {
    if (this.loose.length >= LOOSE_MAX) return;
    const r = kind === "lump" ? rand(2.8, 4.6) : kind === "grain" ? rand(1, 2.3) : rand(0.8, 2);
    this.loose.push({
      x,
      y,
      vx,
      vy,
      r,
      // terminal speed goes with the root of size, for one density
      vt: kind === "lump" ? 420 * Math.sqrt(r) : kind === "grain" ? 330 * Math.sqrt(r) : rand(26, 60),
      life: kind === "powder" ? rand(0.7, 1.7) : Infinity,
      alpha: 1,
      depth: 1,
      spin: 0,
      phase: rand(0, TAU),
      kind,
      from,
    });
  }

  /** The air's speed at a point: slow gusts, eddies, and the pointer's wake. */
  private wind(x: number, y: number, phase: number, out: { x: number; y: number }) {
    const { t, wake, flurry } = this;
    out.x = 13 * Math.sin(t * 0.23) + 8 * Math.sin(t * 0.61 + 1) + 15 * Math.sin(y * 0.011 + t * 0.7 + phase * 0.35);
    out.y = 7 * Math.sin(x * 0.013 - t * 0.5 + phase * 0.35);
    if (flurry > 0.01) {
      // the globe has been shaken: eddies tighten and quicken
      out.x += flurry * 46 * Math.sin(y * 0.021 + t * 2.3 + phase);
      out.y += flurry * 26 * Math.sin(x * 0.017 + t * 1.9 + phase);
    }
    const dx = x - wake.x;
    const dy = y - wake.y;
    const d2 = dx * dx + dy * dy;
    if (d2 < 32000) {
      const near = Math.exp(-d2 / 7200);
      // along with the pointer, and curling round it
      const curl = (wake.vx * dy - wake.vy * dx) / 85;
      out.x += near * (wake.vx * 0.42 + curl * 0.0045 * dy);
      out.y += near * (wake.vy * 0.42 - curl * 0.0045 * dx);
    }
  }

  private gust = { x: 0, y: 0 };
  /** Gravity, and drag with the square of the speed through the air. Solved implicitly, so light flakes stay steady. */
  private fly(p: Piece, dt: number) {
    const w = this.gust;
    this.wind(p.x, p.y, p.phase, w);
    const k = (G / (p.vt * p.vt)) * Math.hypot(p.vx - w.x, p.vy - w.y) * dt;
    p.vx = (p.vx + k * w.x) / (1 + k);
    p.vy = (p.vy + k * w.y + G * dt) / (1 + k);
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }

  /** The snow line of a surface under x, or NaN. */
  private line(s: Surface, x: number) {
    const i = Math.round((x - s.x) / s.step);
    return i < 0 || i >= s.n ? NaN : s.base[i] - s.h[i];
  }

  private step(dt: number) {
    const { W, H } = this.L!;
    for (let n = 0; n < this.flakes.length; n++) {
      const f = this.flakes[n];
      const was = f.y;
      this.fly(f, dt);
      f.phase += dt * f.spin * 0.6;
      let gone = f.y > H + 8 || f.x < -70 || f.x > W + 70;
      // the far ones pass behind everything; the near ones settle on what they meet
      if (!gone && f.depth > 0.32 && f.vy > 0) gone = this.meet(f, was);
      if (gone) this.flakes[n] = this.flake(false);
    }

    let keep = 0;
    for (const p of this.loose) {
      const was = p.y;
      this.fly(p, dt);
      if (p.life !== Infinity) {
        p.life -= dt;
        p.alpha = clamp(p.life / 0.7, 0, 1) * 0.85;
      }
      if (p.life <= 0 || p.y > H + 10 || p.x < -40 || p.x > W + 40) continue;
      if (p.kind !== "powder" && p.vy > 0 && this.meet(p, was)) continue;
      this.loose[keep++] = p;
    }
    this.loose.length = keep;
  }

  /** Whether a falling piece came down on a letter, and stayed. */
  private meet(p: Piece, was: number): boolean {
    for (const s of this.letters) {
      if (s === p.from || p.y < s.top || was > s.bottom + 4 || p.x < s.x || p.x > s.x + s.n * s.step || this.ringing(s)) continue;
      const y = this.line(s, p.x);
      // NaN fails both, as a gap should
      if (!(p.y >= y && was <= y + 5)) continue;
      const loose = p.kind === "grain" || p.kind === "lump";
      this.settle(s, Math.round((p.x - s.x) / s.step), loose ? p.r * 0.7 : 2, 3 + p.r * 1.8);
      return true;
    }
    return false;
  }

  /** Lays a small mound, as far as the letter will hold one. */
  private settle(s: Surface, i: number, amount: number, radius: number) {
    let took = false;
    const k = Math.ceil(radius / s.step);
    for (let d = -k; d <= k; d++) {
      const j = i + d;
      if (j < 0 || j >= s.n || s.cap[j] <= 0) continue;
      const u = (d * s.step) / radius;
      const next = Math.min(s.cap[j], s.h[j] + amount * (1 - u * u));
      if (next > s.h[j]) {
        s.h[j] = next;
        took = true;
      }
    }
    if (took) this.dirty = true;
  }

  /* ── what comes loose ──────────────────────────────────────────────── */

  private ringing(s: Surface) {
    const l = s.letter;
    return l.a !== 0 && this.last / 1000 - l.at < RING;
  }

  private shake() {
    for (const s of this.letters) {
      const l = s.letter;
      if (l.a === 0) continue;
      const t = this.last / 1000 - l.at;
      if (t >= RING) {
        l.a = 0;
        this.dirty = true;
        continue;
      }
      if (t < 0) continue;
      const m = motion(l.a, t);
      for (const slab of l.slabs) {
        const mid = (slab.from + slab.to) >> 1;
        if (!(s.h[mid] > 0.5)) continue;
        const rx = s.x + mid * s.step - l.px;
        const ry = s.base[mid] - l.py;
        // thrown by the turn, and sliding down the lean
        const pull = Math.abs(m.pull) * Math.hypot(rx, ry) + G * Math.abs(Math.sin(m.angle)) * 2;
        if (pull < slab.grip) continue;
        this.breakOff(s, slab, -m.speed * ry, m.speed * rx);
        slab.grip = grip();
      }
    }
  }

  /** A slab lets go, moving as the letter under it was. */
  private breakOff(s: Surface, slab: { from: number; to: number }, vx: number, vy: number) {
    let mass = 0;
    for (let i = slab.from; i < slab.to; i++) mass += s.h[i] * s.step;
    const at = () => {
      const i = Math.floor(rand(slab.from, slab.to));
      const y = s.base[i];
      return Number.isNaN(y) ? null : { x: s.x + i * s.step, y: y - s.h[i] * Math.random() };
    };
    const lumps = Math.min(3, Math.floor(mass / 90));
    const grains = Math.min(14, 3 + Math.floor(mass / 16));
    for (let k = 0; k < lumps + grains + 5; k++) {
      const p = at();
      if (!p) continue;
      const kind = k < lumps ? "lump" : k < lumps + grains ? "grain" : "powder";
      const loose = kind === "lump" ? 0.75 : kind === "grain" ? rand(0.5, 1.15) : rand(0.2, 0.8);
      this.throwOff(kind, p.x, p.y, vx * loose + rand(-26, 26), vy * loose - rand(0, 70), s);
    }
    for (let i = slab.from; i < slab.to; i++) s.h[i] *= 0.06;
    this.dirty = true;
  }

  /* ── the loop ──────────────────────────────────────────────────────── */

  /** One tick of the screen, on the shared clock in ms. */
  frame(now: number) {
    const raw = now - this.last;
    if (raw < FRAME_MS || !this.L) return;
    this.last = now;
    const dt = Math.min(raw, 40) / 1000;
    this.t += dt;

    // a run of long frames means this device wants less snow
    this.slow = clamp(this.slow + (raw > 26 ? 1 : -0.6), 0, 90);
    if (this.slow >= 90 && this.quality > 0.4) {
      this.quality *= 0.7;
      this.slow = 0;
      this.flakes.length = Math.round(this.flakes.length * 0.7);
    }

    this.flurry += ((this.stirred ? 1 : 0) - this.flurry) * (1 - Math.exp(-dt * (this.stirred ? 3 : 0.7)));
    const calm = Math.exp(-dt * 4.5);
    this.wake.vx *= calm;
    this.wake.vy *= calm;

    this.shake();
    this.step(dt);
    if (now - this.settled > SETTLE_MS) {
      this.settled = now;
      this.relax();
      if (this.dirty) this.paintPicture();
    }
    this.compose();
  }

  /** Fresh mounds slump into their neighbours. */
  private relax() {
    for (const s of this.letters) {
      let prev = s.h[0];
      for (let i = 1; i < s.n - 1; i++) {
        const here = s.h[i];
        if (s.cap[i] > 0 && s.cap[i - 1] > 0 && s.cap[i + 1] > 0) {
          const d = prev + s.h[i + 1] - 2 * here;
          if (d > 0.03 || d < -0.03) {
            s.h[i] = Math.min(s.cap[i], here + d * 0.15);
            this.dirty = true;
          }
        }
        prev = here;
      }
    }
  }

  /* ── drawing ───────────────────────────────────────────────────────── */

  /** Everything afresh, for a scene that holds still. */
  draw() {
    this.paintPicture();
    this.compose();
  }

  /** The settled snow is kept as a picture, over just the part of the section it lies in. */
  private layPicture() {
    const { L } = this;
    this.pic = null;
    if (!L) return;
    const all = this.letters.filter((s) => s.top < Infinity);
    if (!all.length) return;
    const y = Math.floor(Math.min(...all.map((s) => s.top)) - 4);
    const b = Math.ceil(Math.max(...all.map((s) => s.bottom)) + 4);
    const c = this.make(Math.round(L.W * L.dpr), Math.round((b - y) * L.dpr)).getContext("2d") as Ctx | null;
    if (c) this.pic = { c, x: 0, y, w: L.W, h: b - y };
  }

  private paintPicture() {
    this.dirty = false;
    const { pic, L } = this;
    if (!pic || !L) return;
    const { c, y, w, h } = pic;
    c.setTransform(L.dpr, 0, 0, L.dpr, 0, -y * L.dpr);
    c.clearRect(0, y, w, h);
    for (const s of this.letters) if (!this.ringing(s)) paintCap(c, s, this.theme);
  }

  private compose() {
    const { ctx: c, L, sprites, pic } = this;
    if (!L) return;
    const d = L.dpr;
    c.setTransform(d, 0, 0, d, 0, 0);
    c.clearRect(0, 0, L.W, L.H);
    if (pic) c.drawImage(pic.c.canvas, pic.x, pic.y, pic.w, pic.h);
    for (const s of this.letters) {
      if (!this.ringing(s)) continue;
      const l = s.letter;
      const a = motion(l.a, this.last / 1000 - l.at).angle;
      c.save();
      c.translate(l.px, l.py);
      c.rotate(a);
      c.translate(-l.px, -l.py);
      paintCap(c, s, this.theme);
      c.restore();
    }
    // the weather belongs to this section: it comes in under the hero and is gone before the next heading
    const fade = (y: number) => clamp(y / 70, 0, 1) * clamp((L.H - y) / 130, 0, 1);
    for (const f of this.flakes) {
      c.globalAlpha = f.alpha * fade(f.y);
      if (f.kind === "crystal") {
        const cos = Math.cos(f.phase * 2) * d;
        const sin = Math.sin(f.phase * 2) * d;
        c.setTransform(cos, sin, -sin, cos, f.x * d, f.y * d);
        c.drawImage(sprites.crystal, -f.r, -f.r, f.r * 2, f.r * 2);
        c.setTransform(d, 0, 0, d, 0, 0);
      } else c.drawImage(sprites.dot, f.x - f.r, f.y - f.r, f.r * 2, f.r * 2);
    }
    for (const p of this.loose) {
      c.globalAlpha = p.alpha * fade(p.y);
      c.drawImage(sprites.dot, p.x - p.r * 1.15, p.y - p.r * 1.15, p.r * 2.3, p.r * 2.3);
    }
    c.globalAlpha = 1;
  }
}

/** How hard a slab has to be thrown before it lets go, in px/s². */
const grip = () => rand(500, 2100);

/** Cuts a letter's top into slabs of uneven width. */
function slabs(n: number, width: number) {
  const out: { from: number; to: number; grip: number }[] = [];
  for (let i = 0; i < n; ) {
    const to = Math.min(n, i + Math.max(3, Math.round(rand(0.6, 1.5) * width)));
    out.push({ from: i, to, grip: grip() });
    i = to;
  }
  return out;
}
