"""
The Christmas drop's heading, as outlines.

Writes components/hero/christmas/drop/letters.ts: each letter of the heading as
an SVG path, set and kerned as the face sets it. The page draws the letters one
by one, so each can hold snow of its own and swing when it is touched; and the
font file itself never ships. Needs the face installed and fontTools:

    python scripts/outline-drop-title.py path/to/Rapunled.otf
"""

import sys
from pathlib import Path

from fontTools.misc.transform import Transform
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from PIL import ImageFont

TEXT = "CHRISTMAS DROP"
# the R's leg runs into what follows it: a little air, in font units, keeps the O an O
AIR = {"RI": 26, "RO": 62}
SIZE = 1000

face = sys.argv[1]
font = TTFont(face)
glyphs = font.getGlyphSet()
cmap = font.getBestCmap()
measure = ImageFont.truetype(face, SIZE)

x = 0.0
placed = []
for i, ch in enumerate(TEXT):
    if ch != " ":
        placed.append((ch, x))
    after = TEXT[i + 1] if i + 1 < len(TEXT) else ""
    # the pair's length less its second half: the advance with its kerning
    x += (measure.getlength(ch + after) - measure.getlength(after)) if after else measure.getlength(ch)
    x += AIR.get(ch + after, 0)

boxes = []
for ch, at in placed:
    pen = BoundsPen(glyphs)
    glyphs[cmap[ord(ch)]].draw(pen)
    x0, y0, x1, y1 = pen.bounds
    boxes.append((at + x0, -y1, at + x1, -y0))
left = min(b[0] for b in boxes)
top = min(b[1] for b in boxes)
right = max(b[2] for b in boxes)
bottom = max(b[3] for b in boxes)
# where most of them stand, whatever the odd tail does below
stand = sorted(b[3] for b in boxes)[len(boxes) // 2]

rows = []
for (ch, at), (x0, _, x1, _) in zip(placed, boxes):
    pen = SVGPathPen(glyphs, ntos=lambda v: str(round(v)))
    glyphs[cmap[ord(ch)]].draw(TransformPen(pen, Transform(1, 0, 0, -1, at - left, -top)))
    rows.append(f'  {{ ch: "{ch}", x: {round(x0 - left)}, w: {round(x1 - x0)}, d: "{pen.getCommands()}" }},')

out = Path(__file__).parent.parent / "components/hero/christmas/drop/letters.ts"
out.write_text(
    "/* Made by scripts/outline-drop-title.py. Do not edit by hand. */\n\n"
    "/** One letter: where it stands along the line, how wide it is, and its outline. */\n"
    "export type Letter = { ch: string; x: number; w: number; d: string };\n\n"
    "/** The box the outlines are drawn in, and the line the letters stand on. */\n"
    f"export const TITLE = {{ w: {round(right - left)}, h: {round(bottom - top)}, baseline: {round(stand - top)} }};\n\n"
    "export const LETTERS: Letter[] = [\n" + "\n".join(rows) + "\n];\n",
    encoding="utf-8",
)
print(len(rows), "letters,", out.stat().st_size, "bytes")
