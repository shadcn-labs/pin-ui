/**
 * How the site's snow looks: its flakes and the caps it settles into. Shared by
 * the hero's scene (snow-engine.ts) and the Christmas drop's (drop/), so the two
 * are plainly the same weather.
 */

export type SnowTheme = "light" | "dark";

export type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
export type SnowCanvas = HTMLCanvasElement | OffscreenCanvas;
/** A spare canvas for pictures. */
export type MakeCanvas = (w: number, h: number) => SnowCanvas;

export const TAU = Math.PI * 2;
export const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
export const rand = (a: number, b: number) => a + Math.random() * (b - a);
/** Smooth fixed noise, so drifts are uneven in the same way on every rebuild. */
export const lump = (x: number) => 0.5 + 0.28 * Math.sin(x * 0.071 + 1.3) + 0.22 * Math.sin(x * 0.173 + 4.1);

export type Sprites = { dot: SnowCanvas; crystal: SnowCanvas };

/** The two pictures every flake is drawn from, 32px square. */
export function paintSprites(make: MakeCanvas, theme: SnowTheme): Sprites {
  const ink = theme === "dark" ? "255,255,255" : "138,172,206";
  const picture = (draw: (c: Ctx) => void) => {
    const canvas = make(32, 32);
    const c = canvas.getContext("2d") as Ctx;
    c.translate(16, 16);
    draw(c);
    return canvas;
  };
  return {
    dot: picture((c) => {
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 16);
      g.addColorStop(0, `rgba(${ink},1)`);
      g.addColorStop(0.62, `rgba(${ink},0.95)`);
      g.addColorStop(1, `rgba(${ink},0)`);
      c.fillStyle = g;
      c.fillRect(-16, -16, 32, 32);
    }),
    crystal: picture((c) => {
      c.strokeStyle = `rgba(${ink},1)`;
      c.lineWidth = 2.1;
      c.lineCap = "round";
      for (let k = 0; k < 6; k++) {
        c.rotate(TAU / 6);
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(0, -14);
        c.moveTo(0, -8);
        c.lineTo(-4, -12);
        c.moveTo(0, -8);
        c.lineTo(4, -12);
        c.stroke();
      }
    }),
  };
}

/** Settled snow as a profile: for each column, its top edge and how deep the snow on it is. */
export type Profile = { x: number; step: number; n: number; base: Float32Array; h: Float32Array };

/** A cap in two tones: a cool underside where it meets the shape, white above. */
export function paintCap(c: Ctx, s: Profile, theme: SnowTheme, shift = 0) {
  const dark = theme === "dark";
  const trace = (raise: number, sink: number) => {
    c.beginPath();
    for (let i = 0; i < s.n; ) {
      if (s.h[i] <= 0.25) {
        i++;
        continue;
      }
      let j = i;
      while (j + 1 < s.n && s.h[j + 1] > 0.25 && Math.abs(s.base[j + 1] - s.base[j]) < 2.6 * s.step) j++;
      const at = (k: number) => s.x + k * s.step + shift;
      c.moveTo(at(i) - 0.6, s.base[i] + sink);
      for (let k = i; k <= j; k++) c.lineTo(at(k), s.base[k] - s.h[k]);
      c.lineTo(at(j) + 0.6, s.base[j] + sink);
      for (let k = j; k >= i; k--) c.lineTo(at(k), s.base[k] + sink - s.h[k] * raise * (0.75 + 0.5 * lump(k * s.step * 2.3)));
      c.closePath();
      i = j + 1;
    }
  };
  trace(0, 1.1);
  c.fillStyle = dark ? "#9dbad8" : "#98b9d8";
  c.fill();
  if (!dark) {
    c.strokeStyle = "rgba(104, 144, 186, 0.75)";
    c.lineWidth = 0.9;
    c.stroke();
  }
  trace(0.28, 0);
  // on the light page pure white would vanish into the paper: snow there is a cold blue-white
  c.fillStyle = dark ? "#ffffff" : "#edf5fc";
  c.fill();
}
