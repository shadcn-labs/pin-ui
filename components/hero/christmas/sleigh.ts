/**
 * Santa's sleigh and its team, as things with weight on real ground. The snow
 * engine owns the snow and calls step() and draw() once a frame.
 *
 * He is drawn from a sheet of ready-made parts (public/hero/christmas/santa.webp,
 * cut from scripts/santa-sleigh.svg) rather than kept as a live SVG: moving one
 * part of an SVG has the browser paint all of it again, every frame, on the
 * same thread as the page. Parts of a picture only have to be placed.
 *
 * Nothing here is one picture sliding along. Each reindeer stands on the snow
 * under its own hooves and gallops on four two-part legs, whose reach sets how
 * high it carries itself; the sleigh rests on the two ends of its runners, so
 * it tips over a drift; and the reins are drawn between them every frame. Run
 * them off one side and they come back the other way: a team never turns on
 * the spot.
 */

/** The drawing's grid: soles and runners on y = GROUND, facing right. */
export const GROUND = 118;
const DEER_X = 190;
const DEER_GAP = 58;
/** How wide the drawing is for a team of n. */
export const teamWidth = (n: number) => DEER_X + DEER_GAP * (n - 1) + 62;
export const deerX = (i: number) => DEER_X + DEER_GAP * i;
/** Where Santa's head is, for his speech bubble. */
const HEAD_X = 74;

export type SleighWorld = {
  floor(x: number): number;
  press(x: number, depth: number): void;
  puff(x: number, y: number, count: number, speed: number, drift?: number): void;
};

/** Where the team is on the frame, for the button over it and Santa's bubble. */
export type SleighPlace = { x: number; y: number; w: number; h: number; head: number; lift: number };

type Pose = {
  cx: number;
  dy: number;
  tilt: number;
  head: number;
  /** Near fore, far fore, near hind, far hind: hip, thigh, shin. */
  legs: [number, number, number][];
};
/** A strap from the sleigh along the team: a start, then a bend and an end for each reindeer. */
type Strap = number[];

const TAU = Math.PI * 2;
const RAD = Math.PI / 180;
const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);

/** Where each part is on the sheet, and the box it fills on the drawing's grid: sheet x, y, then x, y, w, h. */
const SHEET_SCALE = 2.4;
const PARTS = {
  sledBack: [0, 0, 6, 5, 149, 112],
  head: [358, 0, 5, -8, 58, 88],
  santa: [498, 0, 48, 8, 63, 84],
  sledFront: [0, 269, -1, 42, 157, 79],
  deer: [377, 269, -38, 45, 75, 46],
  arm: [557, 269, 70, 50, 22, 41],
  straps: [610, 269, -29, 50, 63, 40],
  hindNear: [762, 269, -11, -11, 22, 35],
  hindFar: [815, 269, -11, -11, 22, 35],
  foreNear: [868, 269, -9, -10, 18, 34],
  foreFar: [912, 269, -9, -10, 18, 34],
  shinNear: [956, 269, -6, -6, 14, 32],
  shinFar: [990, 269, -6, -6, 14, 32],
  tip: [0, 459, 42, 5, 38, 31],
  lightsA: [92, 459, -26, 56, 53, 24],
  lightsB: [220, 459, -17, 68, 37, 17],
  brim: [309, 459, 51, 21, 45, 15],
  deerEyes: [417, 459, 36, 25, 11, 12],
  santaEyes: [444, 459, 68, 30, 21, 11],
} as const;
type Part = keyof typeof PARTS;
type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

const RED = "#dc1b36";
const RED_DEEP = "#a90f26";

/* near fore, far fore, near hind, far hind: the fore pair and the hind pair each nearly together, a gallop */
const LEG_PHASE = [0, 0.1, 0.52, 0.61];
const THIGH = 20;
const SHIN = 22;
const HIP_Y = GROUND - THIGH - SHIN;
const STRIDE = 92; // units a full gallop cycle covers
const LEAP = { height: 66, time: 1, lag: 0.12 };

export class Sleigh {
  /** How many of the drawn reindeer are in harness: fewer on a phone. */
  private n = 3;
  private k = 1;
  private W = 0;
  private baseY = 0;

  private left = 0;
  private dir = 1;
  private v = 0;
  private ran = 0;
  private away = 0;
  private held = 0;
  private waveFor = 0;
  private nextWave = 5;
  private leapT = -1;
  private landed = 0;
  private spray = 0;
  private track = 0;
  private raise = 0;
  private lean = 0;
  private lifted = 0;
  private leanV = 0;
  private beat: number[] = [];
  private sledY = 0;
  private sledA = 0;
  private deerY: number[] = [];

  /* what step() leaves for draw() */
  private sledPose = { y: 0, a: 0 };
  private santaA = 0;
  private armA = 0;
  private tipA = 0;
  private poses: Pose[] = [];
  private reins: Strap = [];
  private traces: Strap = [];
  private sheet: CanvasImageSource | null = null;
  private sheetK = 1;


  /** Fits the team to the frame. Called on start and on every resize. */
  fit(W: number, H: number, em: number, floorLift: number, still: boolean) {
    const first = this.W === 0;
    const at = first ? 0 : (this.left + this.span / 2) / this.W;
    this.W = W;
    this.n = W < 700 ? 2 : 3;
    const units = teamWidth(this.n);
    this.k = Math.min(clamp((em * 8.3) / 120, 0.72, 1.15), (W * 0.66) / units);
    this.baseY = H - floorLift;
    this.beat = [0, 0, 0];
    this.deerY = [0, 0, 0];
    this.left = still ? (W - this.span) / 2 : first ? -this.span * 0.72 : at * W - this.span / 2;
  }

  /** The parts, at `k` sheet pixels to the sheet's own. */
  dress(sheet: CanvasImageSource, k: number) {
    this.sheet = sheet;
    this.sheetK = k;
  }

  /** Sheet scale that is about one to one on screen, so nothing is thrown away or blown up while drawing. */
  sheetScale(dpr: number) {
    return Math.min(1, (this.k * dpr * 1.15) / SHEET_SCALE);
  }

  get place(): SleighPlace {
    const head = HEAD_X / teamWidth(this.n);
    return { x: this.left, y: this.baseY - GROUND * this.k, w: this.span, h: 120 * this.k, head: this.dir > 0 ? head : 1 - head, lift: this.lifted };
  }

  private get span() {
    return teamWidth(this.n) * this.k;
  }

  /** Someone is pointing at him: the team pulls up and he waves. It never holds them for good. */
  greet(on: boolean) {
    this.held = on ? 5 : Math.min(this.held, 0.35);
    if (on) this.waveFor = Math.max(this.waveFor, 2.4);
  }

  /** The whole team takes off over the snow, leader first, sleigh last. */
  leap() {
    if (this.leapT >= 0) return;
    this.leapT = 0;
    this.landed = 0;
    this.held = 0;
    this.waveFor = 2.6;
  }

  /** A point of the drawing, in frame px. */
  private world(u: number) {
    return this.left + (this.dir > 0 ? u : teamWidth(this.n) - u) * this.k;
  }

  /** The snow's surface under a point of the drawing, as units above or below its ground line. */
  private under(w: SleighWorld, u: number) {
    return (w.floor(this.world(u)) - this.baseY) / this.k;
  }

  step(dt: number, t: number, w: SleighWorld, still: boolean) {
    const cruise = 158 * this.k;
    const middle = this.left + this.span / 2;
    this.held = Math.max(0, this.held - dt);
    this.waveFor -= dt;
    this.nextWave -= dt;
    if (this.nextWave < 0) {
      this.nextWave = 9 + Math.random() * 5;
      this.waveFor = 2.2;
    }

    // stop only where he can be seen; a greeting from off stage waits until he is on it
    const stop = this.held > 0 && this.leapT < 0 && middle > this.span * 0.35 && middle < this.W - this.span * 0.35;
    const want = still || stop ? 0 : this.leapT >= 0 ? cruise * 1.35 : cruise;
    const before = this.v;
    this.v += clamp(want - this.v, -430 * dt, (this.leapT >= 0 ? 520 : 170) * dt);
    if (this.away > 0) {
      this.away -= dt;
      if (this.away <= 0) this.dir = -this.dir;
    } else if (!still) {
      this.left += this.dir * this.v * dt;
      this.ran += (this.v * dt) / this.k;
      const gone = this.dir > 0 ? this.left > this.W + 24 : this.left + this.span < -24;
      if (gone) this.away = 1.3;
    }
    const gait = still ? 0 : clamp(this.v / cruise, 0, 1);

    // he rocks against the reins as they pull up and set off
    const push = dt > 0 ? (this.v - before) / dt / 430 : 0;
    this.leanV += (-push * 13 - this.lean) * 90 * dt - this.leanV * 9 * dt;
    this.lean += this.leanV * dt;

    if (this.leapT >= 0) {
      this.leapT += dt;
      if (this.leapT > LEAP.time + LEAP.lag * (this.n + 1)) this.leapT = -1;
    }
    /** A body's place in the leap: 0–1 while in the air. */
    const air = (order: number) => (this.leapT < 0 ? 0 : clamp((this.leapT - order * LEAP.lag) / LEAP.time, 0, 1));
    const arc = (u: number) => (u > 0 && u < 1 ? 4 * u * (1 - u) * LEAP.height : 0);
    const nose = (u: number) => (u > 0 && u < 1 ? -(1 - 2 * u) * 17 : 0);

    /* ── the sleigh, on the two ends of its runners ── */
    const ease = still || dt === 0 ? 1 : 1 - Math.exp(-dt * 13);
    const rear = this.under(w, 26);
    const fore = this.under(w, 132);
    this.sledY += ((rear + fore) / 2 - this.sledY) * ease;
    this.sledA += (Math.atan2(fore - rear, 106) / RAD - this.sledA) * ease;
    const sledAir = air(this.n);
    const sy = this.sledY - arc(sledAir) + gait * 0.5 * Math.sin(this.ran * 0.31);
    const sa = this.sledA + nose(sledAir) * 0.8 + gait * 0.5 * Math.sin(this.ran * 0.12);
    this.sledPose.y = sy;
    this.sledPose.a = sa;

    const waving = this.waveFor > 0 || still;
    this.santaA = this.lean + gait * 1.2 * Math.sin(this.ran * 0.136);
    // waving, the arm comes forward off the shoulder and reaches, so the mitten clears his face
    this.raise += ((waving ? 1 : 0) - this.raise) * (still ? 1 : 1 - Math.exp(-dt * 12));
    const r = this.raise;
    this.armA = -58 + gait * 4 * Math.sin(this.ran * 0.136) * (1 - r) + r * (-84 + (still ? 0 : Math.sin(t * 9.5) * 16));
    this.tipA = gait * (20 + 7 * Math.sin(this.ran * 0.21)) + Math.sin(t * 2.6) * 2;

    /* ── the team ── */
    this.poses.length = this.n;
    const at = (x: number, y: number, ox: number, oy: number, dx: number, dy: number, a: number) => {
      const c = Math.cos(a * RAD);
      const s = Math.sin(a * RAD);
      return [ox + (x - ox) * c - (y - oy) * s + dx, oy + (x - ox) * s + (y - oy) * c + dy];
    };
    let [hx, hy] = at(103, 63, 76, GROUND, 0, sy, sa);
    let [tx, ty] = at(140, 88, 76, GROUND, 0, sy, sa);
    const back: Strap = [hx, hy];
    const hold: Strap = [tx, ty];

    for (let i = 0; i < this.n; i++) {
      const legs: Pose["legs"] = [];
      const cx = deerX(i);
      const p = this.ran / STRIDE + i * 0.29;
      const u = air(this.n - 1 - i);
      const up = u > 0 && u < 1 ? Math.min(1, u * 6, (1 - u) * 6) : 0;
      let reach = 0;
      for (let l = 0; l < 4; l++) {
        const a = TAU * (p + LEG_PHASE[l]);
        const front = l < 2;
        let thigh = gait * (front ? 35 : 33) * Math.sin(a);
        // a leg folds while it swings forward and is straight while it drives
        let shin = gait * (6 + (front ? 62 : 48) * Math.max(0, -Math.cos(a - 0.35)));
        if (up) {
          thigh += ((front ? -46 : 44) - thigh) * up;
          shin += ((front ? 84 : 14) - shin) * up;
        }
        reach = Math.max(reach, THIGH * Math.cos(thigh * RAD) + SHIN * Math.cos((thigh + shin) * RAD));
        const hip = front ? 17 : -17;
        legs.push([hip + (l % 2 ? 4 : 0), thigh, shin]);
      }
      // carried exactly as high as the longest leg reaches, plus the moment a gallop leaves the ground
      const spring = gait * 6 * Math.max(0, Math.sin(TAU * (p + 0.33))) * (1 - up);
      const g = this.under(w, cx);
      this.deerY[i] += (g - this.deerY[i]) * ease;
      const dy = this.deerY[i] + (THIGH + SHIN - reach) * (1 - up) - spring - arc(u);
      const tilt = gait * 4.5 * Math.sin(TAU * (p + 0.12)) * (1 - up) + nose(u);
      const head = gait * 5 * Math.sin(TAU * (p + 0.4)) - up * 6 + (1 - gait) * 2.2 * Math.sin(t * 1.5 + i * 1.9);
      this.poses[i] = { cx, dy, tilt, head, legs };

      // reins over its back, traces along its side
      const [rx, ry] = at(7, 52, 0, HIP_Y, cx, dy, tilt);
      back.push((hx + rx) / 2, (hy + ry) / 2 + 5 - gait * 2, rx, ry);
      [hx, hy] = [rx, ry];
      const [qx, qy] = at(9, 74, 0, HIP_Y, cx, dy, tilt);
      hold.push((tx + qx) / 2, (ty + qy) / 2 + 2, qx, qy);
      [tx, ty] = [qx, qy];

      // hooves press the snow and kick a little of it up behind
      const beat = Math.floor((p + 0.2) * 2);
      if (beat !== this.beat[i]) {
        this.beat[i] = beat;
        if (gait > 0.3 && !up) {
          const x = this.world(cx + (beat % 2 ? 24 : -20));
          w.press(x, 2.1);
          w.puff(x, w.floor(x), 2, 70 * this.k, -this.dir * 40);
        }
      }
    }
    this.reins = back;
    this.traces = hold;

    /* ── what the runners do to the snow ── */
    const down = sledAir <= 0 || sledAir >= 1;
    if (this.v > 20 && down && this.away <= 0) {
      this.track += this.v * dt;
      if (this.track > 9) {
        this.track = 0;
        w.press(this.world(24), 1.1);
      }
      this.spray -= dt * gait;
      if (this.spray < 0) {
        this.spray = 0.07;
        const x = this.world(136 - Math.random() * 90);
        w.puff(x, w.floor(x), 1, 62 * this.k, -this.dir * 55);
      }
    }
    // each lands in turn, with a burst of snow
    if (this.leapT >= 0 && this.landed <= this.n && this.leapT > LEAP.time + this.landed * LEAP.lag) {
      const x = this.world(this.landed === this.n ? 76 : deerX(this.n - 1 - this.landed));
      const big = this.landed === this.n;
      w.puff(x, w.floor(x), big ? 26 : 11, (big ? 175 : 125) * this.k);
      w.press(x - 6, 2.6);
      w.press(x + 6, 2.6);
      this.landed++;
    }

    // his words rise with him
    this.lifted = Math.round(arc(sledAir) * this.k);
  }

  /* ── drawing ───────────────────────────────────────────────────────── */

  private put(c: Ctx, part: Part) {
    const [sx, sy, x, y, w, h] = PARTS[part];
    const k = SHEET_SCALE * this.sheetK;
    c.drawImage(this.sheet!, sx * this.sheetK, sy * this.sheetK, w * k, h * k, x, y, w, h);
  }

  private strap(c: Ctx, s: Strap, colour: string, width: number) {
    c.strokeStyle = colour;
    c.lineWidth = width;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(s[0], s[1]);
    for (let i = 2; i < s.length; i += 4) c.quadraticCurveTo(s[i], s[i + 1], s[i + 2], s[i + 3]);
    c.stroke();
  }

  /** Eyes shut for a moment every few seconds, and never quite together. */
  private eyes(c: Ctx, part: Part, t: number) {
    const [, , , y, , h] = PARTS[part];
    const u = (t % 4.6) / 4.6;
    const open = u < 0.94 ? 1 : 0.1 + 0.9 * Math.abs((u - 0.97) / 0.03);
    const mid = y + h * 0.55;
    c.save();
    c.translate(0, mid);
    c.scale(1, open);
    c.translate(0, -mid);
    this.put(c, part);
    c.restore();
  }

  private leg(c: Ctx, leg: Pose["legs"][number], upper: Part, shin: Part) {
    c.save();
    c.translate(leg[0], HIP_Y);
    c.rotate(leg[1] * RAD);
    this.put(c, upper);
    c.translate(0, THIGH);
    c.rotate(leg[2] * RAD);
    this.put(c, shin);
    c.restore();
  }

  /** The whole team onto a canvas already set to frame px. */
  draw(c: Ctx, t: number) {
    if (!this.sheet || this.away > 0 || !this.poses.length) return;
    const about = (deg: number, x: number, y: number) => {
      c.translate(x, y);
      c.rotate(deg * RAD);
      c.translate(-x, -y);
    };
    c.save();
    c.translate(this.left + (this.dir > 0 ? 0 : this.span), this.baseY - GROUND * this.k);
    c.scale(this.k * this.dir, this.k);
    this.strap(c, this.traces, RED_DEEP, 1.8);

    c.save();
    c.translate(0, this.sledPose.y);
    about(this.sledPose.a, 76, GROUND);
    this.put(c, "sledBack");
    c.save();
    about(this.santaA, 74, 84);
    this.put(c, "santa");
    this.eyes(c, "santaEyes", t);
    c.save();
    about(this.tipA, 60, 19);
    this.put(c, "tip");
    c.restore();
    this.put(c, "brim");
    c.translate(this.raise * 9, -this.raise * 2);
    about(this.armA, 81, 60);
    c.translate(81, 60);
    c.scale(1, 1 + this.raise * 0.16);
    c.translate(-81, -60);
    this.put(c, "arm");
    c.restore();
    this.put(c, "sledFront");
    c.restore();

    /* the leader first, so each reindeer passes in front of the one ahead */
    for (let i = this.n - 1; i >= 0; i--) {
      const d = this.poses[i];
      c.save();
      c.translate(d.cx, d.dy);
      about(d.tilt, 0, HIP_Y);
      this.leg(c, d.legs[1], "foreFar", "shinFar");
      this.leg(c, d.legs[3], "hindFar", "shinFar");
      this.put(c, "deer");
      this.leg(c, d.legs[0], "foreNear", "shinNear");
      this.leg(c, d.legs[2], "hindNear", "shinNear");
      this.put(c, "straps");
      /* two strings of lights, taking turns */
      const first = t % 1.5 < 0.75;
      const alpha = c.globalAlpha;
      c.globalAlpha = alpha * (first ? 1 : 0.4);
      this.put(c, "lightsA");
      c.globalAlpha = alpha * (first ? 0.4 : 1);
      this.put(c, "lightsB");
      c.globalAlpha = alpha;
      c.save();
      about(d.head, 20, 58);
      this.put(c, "head");
      this.eyes(c, "deerEyes", t + i * 1.3);
      c.restore();
      c.restore();
    }
    this.strap(c, this.reins, RED, 2);
    c.restore();
  }
}
