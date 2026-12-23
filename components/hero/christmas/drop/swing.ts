/**
 * How a letter rings when it is knocked: a damped swing about its foot. Written
 * as a formula of the time since the knock, so the page (which turns the
 * letter) and the snow's thread (which turns the snow on it) agree on where it
 * is at every moment without a word passing between them.
 */

const OMEGA = 2 * Math.PI * 2.5;
const ZETA = 3.4;
/** How long a knock lasts, in seconds. */
export const RING = 1.5;

/** The letter's lean, in radians, `t` seconds after a knock of size `a`. */
export function lean(a: number, t: number) {
  if (t <= 0 || t >= RING) return 0;
  return a * Math.exp(-ZETA * t) * Math.sin(OMEGA * t) * Math.min(1, (RING - t) / 0.3);
}

/** How fast it is turning, and how hard it is being turned, per second. */
export function motion(a: number, t: number) {
  const d = 0.004;
  const [p, q, r] = [lean(a, t - d), lean(a, t), lean(a, t + d)];
  return { angle: q, speed: (r - p) / (2 * d), pull: (r - 2 * q + p) / (d * d) };
}
