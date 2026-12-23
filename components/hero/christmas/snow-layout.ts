import type { Box, SnowLayout, Square } from "./snow-engine";

/**
 * Reads the hero for the snow: where the badge, the claim, the button and the
 * GitHub square are, in px from the frame's corner. This is the only part that
 * has to run on the page, and it runs once, and again on a resize.
 */

/* soft shapes over a busy wall: more than this many pixels is work nobody sees */
const PIXELS = 1_900_000;

function boxIn(frame: HTMLElement) {
  const f = frame.getBoundingClientRect();
  const ox = f.left + frame.clientLeft;
  const oy = f.top + frame.clientTop;
  return { ox, oy, of: (r: DOMRect): Box => ({ x: r.left - ox, y: r.top - oy, w: r.width, h: r.height }) };
}

/** The square on the masthead, or null where it is folded into the phone's menu. */
export function readSquare(frame: HTMLElement): (Square & { el: HTMLElement }) | null {
  const el = frame.querySelector<HTMLElement>(".hero__masthead .ghs");
  const r = el?.getBoundingClientRect();
  if (!el || !r?.width) return null;
  const { of } = boxIn(frame);
  const b = of(r);
  return { el, right: Math.round(b.x + b.w), y: b.y, width: b.w };
}

export function readLayout(frame: HTMLElement): SnowLayout | null {
  const W = frame.clientWidth;
  const H = frame.clientHeight;
  if (!W || !H) return null;
  const { ox, oy, of } = boxIn(frame);
  const badge = frame.querySelector<HTMLElement>(".hero__labs");
  const button = frame.querySelector<HTMLElement>(".hero__stamp");
  const square = readSquare(frame);
  return {
    W,
    H,
    em: parseFloat(getComputedStyle(frame).fontSize) || 14,
    dpr: Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(PIXELS / (W * H))),
    badge: badge && of(badge.getBoundingClientRect()),
    lines: [...frame.querySelectorAll<HTMLElement>(".hero__claim .hero__lineInner")].flatMap((line) => topEdge(line, ox, oy) ?? []),
    button: button && of(button.getBoundingClientRect()),
    square: square && { right: square.right, y: square.y, width: square.width },
  };
}

/** The top edge of a line of type, read from its own letters and the mark set among them. */
function topEdge(line: HTMLElement, ox: number, oy: number) {
  const box = line.getBoundingClientRect();
  if (!box.width) return null;
  const cs = getComputedStyle(line);
  const pad = 12;
  const c = document.createElement("canvas");
  c.width = Math.ceil(box.width) + pad * 2;
  c.height = Math.ceil(box.height) + pad * 2;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  ctx.textBaseline = "alphabetic";
  const m = ctx.measureText("Hg");
  const range = document.createRange();
  const walk = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
  for (let node = walk.nextNode(); node; node = walk.nextNode()) {
    const text = node.textContent ?? "";
    for (let i = 0; i < text.length; i++) {
      if (!text[i].trim()) continue;
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const r = range.getBoundingClientRect();
      const baseline = r.top + (r.height - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent;
      ctx.fillText(text[i], r.left - box.left + pad, baseline - box.top + pad);
    }
  }
  const mark = line.querySelector(".hero__pinterest")?.getBoundingClientRect();
  if (mark) {
    ctx.beginPath();
    ctx.arc(mark.left - box.left + mark.width / 2 + pad, mark.top - box.top + mark.height / 2 + pad, mark.width / 2, 0, Math.PI * 2);
    ctx.fill();
  }
  const { data, width, height } = ctx.getImageData(0, 0, c.width, c.height);
  const base = new Float32Array(width).fill(NaN);
  for (let x = 0; x < width; x++) {
    for (let y = 0; y < height; y++) {
      if (data[(y * width + x) * 4 + 3] > 110) {
        base[x] = y + box.top - oy - pad;
        break;
      }
    }
  }
  return { x: box.left - ox - pad, base };
}
