import "server-only";
import { LIBRARY, type Entry, type PropSpec, type SourceFile } from "./registry";

/**
 * The long half of each library entry: everything a component's own page,
 * its install file and its structured data need, and nothing the cards do.
 *
 * It is kept out of registry.ts because that file is imported by code that
 * runs in the browser — the shelf cards, the hero wall, the sidebar — and a
 * module is shipped whole: every description, props table and paragraph
 * here used to ride along to every page. `server-only` makes that a build
 * error rather than a slow page if it is ever imported from the client.
 * Pages that need the full entry read it with `fullBySlug()`, on the server,
 * and hand it down as a prop.
 */

export type EntryDocs = {
  /** One line, under the title on the component page. */
  tagline: string;
  /** Two or three sentences on what makes it worth taking. */
  blurb: string;
  /** Short claims, shown as a row of chips. */
  highlights: string[];
  /** The import used on the page and in the copy button. */
  usage: string;
  /** npm packages it needs at runtime, when that is more than Motion. */
  dependencies?: string[];
  props: PropSpec[];
  files: SourceFile[];
  /** Where the original standalone project came from. */
  origin: { label: string; href?: string };
  /**
   * What is read under the stage once it is shrunk. A couple of paragraphs on
   * how the thing actually behaves, and the pin it was drawn from.
   */
  info: {
    paragraphs: string[];
    /** The Pinterest pin it came from, when the original recorded one. */
    pin?: string;
    /** The designer's own site, credited after the pin. */
    credit?: { label: string; href: string };
    /** Set false for a port of an open-source project rather than a pin: the Pinterest line is left out. */
    fromPinterest?: boolean;
  };
};

/** A library entry with its docs: what a component's page renders. */
export type FullEntry = Entry & EntryDocs;

const DOCS: Record<string, EntryDocs> = {
  "chat-reactions": {
    tagline: "A finished chat answer, and everything you can do to it.",
    blurb:
      "The answer streams in a word at a time, then its actions land underneath. Copy it, have it read aloud with each word lighting up as it is spoken, like it, say what was wrong with it, or ask for another take.",
    highlights: ["Words arrive on a wave", "Read-aloud karaoke", "Says what went wrong", "Tooltips that warm up"],
    usage: `import ChatReactions from "@/components/pinui/ChatReactions";

<ChatReactions theme={theme} />`,
    props: [
      { name: "theme", type: "\"light\" | \"dark\"", fallback: "\"dark\"", note: "Frosted white, or near-black. Both use Pin UI's crimson." },
      { name: "logo", type: "string", fallback: "\"/library/grok.webp\"", note: "The mark beside the model's name. It is drawn white and inverted on light." },
    ],
    files: [
      { name: "ChatReactions.tsx", lang: "tsx" },
      { name: "chat-reactions-icons.tsx", lang: "tsx" },
      { name: "chat-reactions.css", lang: "css" },
    ],
    info: {
      paragraphs: [
        "The words are staggered along an ease-out curve rather than a metronome, so the first few arrive slowly and the rest close up behind them, and the whole answer lands in about half a second however long it is. The actions wait for the last words to settle before they fade in.",
        "Read aloud uses the browser's own speech, one sentence at a time, and follows its word boundaries: spoken words stay bright and the rest recede. Liking bursts six short lines at the top of the thumb's nod; disliking opens a small question about why. The first tooltip waits, and once one has been open its neighbours open at once.",
      ],
      fromPinterest: false,
    },
    origin: { label: "Christmas drop" },
  },
  "edit-prompt": {
    tagline: "Change a message you have already sent, in place, and keep every version.",
    blurb:
      "The sent bubble opens out into an editor and folds back into a bubble, one object the whole way. Save it and the new wording is sent and answered again. Every wording is kept, and the arrows under the message step between them.",
    highlights: ["One object, two shapes", "Every version kept", "Enter, Shift Enter, Escape", "Interruptible springs"],
    usage: `import EditPrompt from "@/components/pinui/EditPrompt";

<EditPrompt fill theme={theme} />`,
    props: [
      { name: "theme", type: "\"light\" | \"dark\"", fallback: "\"dark\"", note: "Frosted white, or near-black. Both use Pin UI's crimson." },
      { name: "fill", type: "boolean", fallback: "false", note: "Take the container's whole box. Without it the scene is as tall as what is in it." },
      { name: "initialPrompt", type: "string", fallback: "a question", note: "The message sent shortly after it mounts." },
      { name: "initialDelay", type: "number", fallback: "280", note: "How long it waits before sending it, in ms." },
      { name: "run", type: "number", fallback: "0", note: "Change it to start the conversation over." },
    ],
    files: [
      { name: "EditPrompt.tsx", lang: "tsx" },
      { name: "edit-prompt-thread.ts", lang: "tsx" },
      { name: "edit-prompt-textarea.tsx", lang: "tsx" },
      { name: "edit-prompt-tooltip.tsx", lang: "tsx" },
      { name: "edit-prompt-icons.tsx", lang: "tsx" },
      { name: "edit-prompt.css", lang: "css" },
    ],
    info: {
      paragraphs: [
        "The bubble, the editor and the answer below share one spring, so the message grows, the text slides into place and the reply makes room as a single movement you can interrupt half-way. While you edit, the old answer dims: it is about to be replaced.",
        "Enter saves, Shift and Enter breaks the line, and Escape puts everything back and returns focus to the pencil. The answers are a small stand-in written into edit-prompt-thread.ts: try asking for another language, and swap send for a call to your own model.",
      ],
      fromPinterest: false,
    },
    origin: { label: "Christmas drop" },
  },
  "code-stream": {
    tagline: "An assistant writing code, from the prompt to the last brace.",
    blurb:
      "The prompt lands, a card opens under it and thinks, then the code streams in: small bursts that resolve out of a soft blur, coloured as they arrive, with the current line lit. When it is done it says how long it took, and the copy button wakes up.",
    highlights: ["Bursts, not a typewriter", "Coloured as it streams", "Never shifts the page", "Copy when it is ready"],
    usage: `import CodeStream from "@/components/pinui/CodeStream";

<CodeStream fill theme={theme} />`,
    props: [
      { name: "theme", type: "\"light\" | \"dark\"", fallback: "\"dark\"", note: "Frosted white, or near-black. Both use Pin UI's crimson." },
      { name: "fill", type: "boolean", fallback: "false", note: "Take the container's whole box. Without it the scene is as tall as what is in it." },
      { name: "prompt", type: "string", fallback: "\"Code to print a Christmas tree\"", note: "What is asked for. Mention Python or TypeScript and the answer is written in that." },
      { name: "run", type: "number", fallback: "0", note: "Change it to have the code written again." },
    ],
    files: [
      { name: "CodeStream.tsx", lang: "tsx" },
      { name: "code-stream-card.tsx", lang: "tsx" },
      { name: "code-stream-snippets.ts", lang: "tsx" },
      { name: "code-stream.css", lang: "css" },
    ],
    info: {
      paragraphs: [
        "The code is split into tokens first and then into bursts of one to four characters with uneven gaps, because an even drip reads as a typewriter. A line break carries the next line's indentation with it, so the caret jumps straight to where the next word will land.",
        "The card is measured from the finished code and opens at that height, so nothing under it moves while it fills. Each burst is only an opacity and a blur, and a settled one carries no filter at all. The snippets live in code-stream-snippets.ts, with the small tokenizer that colours them.",
      ],
      fromPinterest: false,
    },
    origin: { label: "Christmas drop" },
  },
  "thinking-timeline": {
    tagline: "An agent's reasoning, shown as it happens.",
    blurb:
      "A mark breathes while the seconds count. It searches, the sources it found settle out of their skeletons, and each step takes its place on the rail with the live one shimmering until the last is ticked. Fold it away at any point.",
    highlights: ["A mark that thinks", "Skeletons that fit", "Folds without replaying", "One line for screen readers"],
    usage: `import ThinkingTimeline from "@/components/pinui/ThinkingTimeline";

<ThinkingTimeline theme={theme} onDone={showAnswer} />`,
    props: [
      { name: "theme", type: "\"light\" | \"dark\"", fallback: "\"dark\"", note: "Frosted white, or near-black. Both use Pin UI's crimson." },
      { name: "onDone", type: "() => void", note: "Called once the last step is ticked." },
      { name: "run", type: "number", fallback: "0", note: "Change it to think it through again." },
    ],
    files: [
      { name: "ThinkingTimeline.tsx", lang: "tsx" },
      { name: "thinking-timeline-mark.tsx", lang: "tsx" },
      { name: "thinking-timeline-glyph.tsx", lang: "tsx" },
      { name: "thinking-timeline-logos.ts", lang: "tsx" },
      { name: "thinking-timeline-tooltip.tsx", lang: "tsx" },
      { name: "thinking-timeline.css", lang: "css" },
    ],
    info: {
      paragraphs: [
        "The mark's three petals morph point for point between a rounded shape and a sharp one, forward and then back, so the loop has no seam; when the thinking stops it settles from wherever it was. Each skeleton is an invisible copy of the chip it becomes, so nothing shifts when the sources resolve.",
        "The body folds with CSS grid rows and stays mounted, so opening it again never replays the entrances and pressing twice turns it round mid-way. The steps and sources are written into ThinkingTimeline.tsx: swap them for your agent's own events.",
      ],
      fromPinterest: false,
    },
    origin: { label: "Christmas drop" },
  },
  "ai-range-control": {
    tagline: "Which model, and how hard it should think.",
    blurb:
      "A slider with one stop for each effort level the chosen model has. The track warms as the effort goes up, and Max is another register entirely: a gradient, a pass of light and a constellation gathering at the thumb. The name above it opens a menu of models.",
    highlights: ["A stop per level", "Effort reads as heat", "Max has its own light", "Full keyboard support"],
    usage: `import AIRangeControl from "@/components/pinui/AIRangeControl";

<AIRangeControl theme={theme} onChange={({ model, level }) => save(model.id, level)} />`,
    props: [
      { name: "theme", type: "\"light\" | \"dark\"", fallback: "\"dark\"", note: "Frosted white, or near-black. Both use Pin UI's crimson." },
      { name: "defaultModelId", type: "string", fallback: "\"claude-opus-5-5\"", note: "The model selected when it mounts, by its id in ai-range-control-models.ts." },
      { name: "onChange", type: "(value: { model: Model; level: number }) => void", note: "Called with the model and the level's index, on mount and on every change." },
    ],
    files: [
      { name: "AIRangeControl.tsx", lang: "tsx" },
      { name: "ai-range-control-track.tsx", lang: "tsx" },
      { name: "ai-range-control-max.tsx", lang: "tsx" },
      { name: "ai-range-control-menu.tsx", lang: "tsx" },
      { name: "ai-range-control-logos.tsx", lang: "tsx" },
      { name: "ai-range-control-models.ts", lang: "tsx" },
      { name: "ai-range-control.css", lang: "css" },
    ],
    info: {
      paragraphs: [
        "The thumb is held to the track: grab it anywhere and it follows from where you took it, let go and it settles on the nearest stop without overshooting. Changing the model re-spaces the stops and keeps your level by name where the new model has it, or by its place along the range where it does not.",
        "The slider takes the arrows, Home and End, and moves at once under the keyboard. The menu takes the same keys, type-ahead by model or maker, Enter to pick and Escape to close. Every model, its levels and the colours they are drawn in are one list in ai-range-control-models.ts.",
      ],
      fromPinterest: false,
    },
    origin: { label: "Christmas drop" },
  },
  "image-loader": {
    tagline: "A picture being generated, from noise to focus.",
    blurb:
      "A checkerboard of tiny squares idles under a diagonal sweep while the prompt is read, then takes on colour from the middle outward, coarse shapes first and detail after. At the end the gaps close and the mosaic hands over to the real photograph through a blur that tightens into focus.",
    highlights: ["Coarse to fine", "Every square on the pixel", "Focuses, never pops", "Pauses with the tab"],
    usage: `import ImageLoader from "@/components/pinui/ImageLoader";

<ImageLoader src={image.url} alt={image.prompt} theme={theme} />`,
    props: [
      { name: "theme", type: "\"light\" | \"dark\"", fallback: "\"dark\"", note: "Frosted white, or near-black. Both use Pin UI's crimson." },
      { name: "src", type: "string", fallback: "\"/library/generated.jpg\"", note: "The finished picture, cropped to 300 by 340. From another origin it needs CORS headers, or it resolves in grey." },
      { name: "alt", type: "string", fallback: "the sample's", note: "Read out once the picture is in." },
      { name: "durationMs", type: "number", fallback: "8000", note: "How long the pixels take to resolve once the picture has loaded." },
      { name: "loop", type: "boolean", fallback: "false", note: "Start again on its own four seconds after it finishes. Off, it rests on the picture." },
      { name: "run", type: "number", fallback: "0", note: "Change it to have the picture generated again: wire it to a reload button." },
    ],
    files: [
      { name: "ImageLoader.tsx", lang: "tsx" },
      { name: "image-loader-canvas.tsx", lang: "tsx" },
      { name: "image-loader.css", lang: "css" },
    ],
    info: {
      paragraphs: [
        "The picture is averaged into a five-level pyramid on the same grid the squares are drawn on, and the canvas slides from the coarsest level to the finest while each square joins at its own moment, the middle before the edges. The squares are sized in whole device pixels, so every one is identical.",
        "The ending is four still layers crossfading, two of them blurs baked once into canvases, because animating a real blur over the card dropped frames. The caption names each stage and counts it up; screen readers hear the stages and not the numbers. With reduced motion it resolves in under two seconds without the noise.",
      ],
      fromPinterest: false,
    },
    origin: { label: "Christmas drop" },
  },
  "cloth-select": {
    tagline: "A select whose menu falls out of the trigger like a sheet of cloth, and stretches when you pull it.",
    blurb:
      "Open it and the menu tumbles out of the trigger bunched like an accordion, swings, and settles flat into an ordinary list. Close it and the sheet is yanked back up into the trigger. Once it is open, press anywhere on the menu and drag: the fabric stretches toward your hand from its pinned top edge, then recoils and wobbles flat when you let go.",
    highlights: ["Real cloth physics", "Grab and stretch it", "Pixel-exact hand-off", "A full listbox underneath"],
    usage: `import ClothSelect from "@/components/pinui/ClothSelect";

<ClothSelect options={["Small", "Medium", "Large"]} onChange={setSize} />`,
    props: [
      { name: "options", type: "string[]", fallback: "age ranges", note: "The choices, as labels. Six fit without scrolling; more scroll inside the menu." },
      { name: "placeholder", type: "string", fallback: "\"Select your age range\"", note: "What the trigger reads before a choice, and the list's accessible name." },
      { name: "defaultValue", type: "string | null", fallback: "null", note: "The option selected when it mounts." },
      { name: "onChange", type: "(value: string) => void", note: "Called with the option picked." },
      { name: "onOpenChange", type: "(open: boolean) => void", note: "Called as the menu opens and closes." },
      { name: "theme", type: "\"light\" | \"dark\"", fallback: "\"light\"", note: "Zinc on white, or on near-black. The cloth is painted from the same styles, so it matches either." },
    ],
    files: [
      { name: "ClothSelect.tsx", lang: "tsx" },
      { name: "cloth-select-engine.ts", lang: "tsx" },
      { name: "cloth-select.css", lang: "css" },
    ],
    info: {
      paragraphs: [
        "The menu is a Verlet cloth: a grid of points pinned along its top edge, with a rigid weft so it keeps its width and a warp that resists only stretching, so it can bunch and crumple but never sag longer than it is. It opens folded like an accordion under the trigger and falls under gravity with a gentle pull back toward flat; it closes with gravity turned upside down. The physics runs in fixed 1/120s steps against the wall clock, so a slow frame never stretches the motion.",
        "What falls is the real menu. Just before it moves, the live panel is rasterised from its computed styles — the same fonts, colours, radii and scroll position — onto a WebGL mesh lit by its own folds, so the moment it lands flat the canvas hides and the ordinary list underneath takes over in the same frame. Moving the cursor through the falling sheet pushes it like wind.",
        "Underneath it is a plain listbox: arrows, Home and End, Page keys, type-ahead, Enter to pick and Escape to close, and any key or click mid-fall snaps it flat. On a touch screen a vertical swipe scrolls the list and a sideways drag grabs the cloth. Without WebGL, or with reduced motion, it simply opens and closes.",
      ],
    },
    origin: { label: "Folder · Drop down" },
  },
  "boarding-pass": {
    tagline: "A boarding pass you tear to board: the ticket turns into particles that fold into a plane and take off.",
    blurb:
      "Grab the stub and pull: the paper bridges along the perforation stretch into fibres and snap one by one, so the tear runs along the line as you pull. Let go and the whole pass dissolves into particles, each where its ink was, which swirl onto the hull of a little airliner. The plane solidifies, winds up and takes off on a climbing turn toward you, trailing contrails, with a synthesised sound design to match. Then it prints you a new pass.",
    highlights: ["Tear it, fibre by fibre", "Ticket into plane", "Synthesised sound", "Ready before the tear"],
    dependencies: ["motion", "three"],
    usage: `import BoardingPass from "@/components/pinui/BoardingPass";

<BoardingPass theme={theme} />`,
    props: [
      { name: "flight", type: "Flight", fallback: "CDG → FLR", note: "What is printed: the two airports with their cities, times and dates, the duration and stops, boarding time, terminal, gate, flight, passenger, seat and cabin." },
      { name: "theme", type: "\"light\" | \"dark\"", fallback: "\"dark\"", note: "The caption under the pass. The pass is white paper on either; on light it gets a hairline edge." },
      { name: "sound", type: "boolean", fallback: "true", note: "The synthesised sound design. It only ever answers your own gestures." },
    ],
    files: [
      { name: "BoardingPass.tsx", lang: "tsx" },
      { name: "boarding-pass-tear.tsx", lang: "tsx" },
      { name: "boarding-pass-layout.ts", lang: "tsx" },
      { name: "boarding-pass-flight.ts", lang: "tsx" },
      { name: "boarding-pass-sound.ts", lang: "tsx" },
      { name: "boarding-pass.css", lang: "css" },
    ],
    info: {
      paragraphs: [
        "The stub hangs on 35 paper bridges between punched holes. Pull it and it pivots about the far end of the perforation; every bridge stretches into two fibres that thin as they go, and snaps once it is pulled past its limit, jolting the body a little. The ones nearest the pivot hold longest, so the tear runs along the line. Pull it free and let go, and the stub is handed off exactly where you left it rather than dropped.",
        "The pass is one draw list, printed twice: as the DOM you read and tear, and onto a canvas the particles are sampled from, so the 30,000 particles start pixel for pixel on the ink. They are paired with points on the plane's hull by their order along its heading, so the top of the pass flows into the nose and the stub into the tail, and every particle's whole flight is evaluated on the GPU from one clock. The plane itself is procedural — a lathed fuselage, extruded wings and tail, engines and glazing — and its takeoff is a climbing turn whose bank comes from the turn rate, like a real coordinated turn.",
        "All of that is prepared when the pass mounts — the font loaded, the pass rasterised, the hull sampled, the shaders compiled, three.js fetched in its own chunk — so the tear never hitches. The sound is synthesised with Web Audio on the same timeline: fibre ticks panned along the tear, the rip, a glitter of pentatonic grains, a lock-in chord as the hull solidifies, then engines spooling into a Doppler flyby. Without WebGL, or with reduced motion, the stub still tears and the pass is simply reprinted.",
      ],
    },
    origin: { label: "Folder · Aeroplane ticket" },
  },
  unfold: {
    tagline: "A paper pop-up book of Minecraft worlds that folds open, room by room.",
    blurb:
      "Open the cover and four rooms fold out one at a time, each a little papercraft diorama: tiled block walls, a block floor, and voxel builds that rise out of the page as the room comes to the front. There are two books — Biomes, with the Plains, a Desert, a Snowy Taiga and a Cherry Grove, and Portals, from a lit nether portal through the Nether and the End to the Deep Dark.",
    highlights: ["A real pop-up mechanism", "Two books, eight rooms", "Drawn entirely in code", "Drag, arrows or hotbar"],
    dependencies: ["three", "@react-three/fiber", "@react-three/drei"],
    usage: `import Unfold from "@/components/pinui/Unfold";

<Unfold fill />`,
    props: [
      { name: "defaultBook", type: "\"biomes\" | \"portals\"", fallback: "\"biomes\"", note: "The book on the table when it mounts. The other one bakes quietly while you look at the first." },
      { name: "fill", type: "boolean", fallback: "false", note: "Take the container's whole box. Without it the scene is 600px tall." },
    ],
    files: [
      { name: "Unfold.tsx", lang: "tsx" },
      { name: "unfold-book.tsx", lang: "tsx" },
      { name: "unfold-fold.ts", lang: "tsx" },
      { name: "unfold-worlds.ts", lang: "tsx" },
      { name: "unfold-blocks.ts", lang: "tsx" },
      { name: "unfold-pixel.ts", lang: "tsx" },
      { name: "unfold-voxel.ts", lang: "tsx" },
      { name: "unfold-sketch.ts", lang: "tsx" },
      { name: "unfold-paper.ts", lang: "tsx" },
      { name: "unfold-textures.ts", lang: "tsx" },
      { name: "unfold-dragon.ts", lang: "tsx" },
      { name: "unfold-model.ts", lang: "tsx" },
      { name: "unfold.css", lang: "css" },
    ],
    info: {
      paragraphs: [
        "It is a real pop-up mechanism, worked out in code. Every page hinges on one spine, and two neighbouring pages make a room. The room in front always opens to a right angle; the rest of the half circle is shared out between the others, the nearest getting the most, so far rooms fold flat into stacks on either side, and turning to the next room just moves which one gets the 90°.",
        "Each floor is a square of paper creased on its diagonal, one half glued to each wall. At 90° it lies flat; as the walls close the crease rises like a tent; shut, it stands straight up between the pages. Nothing animates it by hand: the crease's tip is simply the point that stays the right distance from both walls. The builds stand up only once their room is fully open, and fold flat again the moment it starts to close — a page turn waits for them.",
        "There are no images. The 16×16 block textures, the voxel builds — down to an ender dragon with moving joints — and both books are drawn in code as it mounts, in small chunks so nothing stalls, and every surface starts as ink line art and washes with colour as its room comes to the front. Drag sideways or use the arrows, the hotbar, the arrow keys or 1–4; Enter opens it, Escape closes it and M swaps books, while it has focus. Off screen, it stops drawing.",
      ],
      /* an open-source port, not a Pinterest pin: the source line credits it instead */
      fromPinterest: false,
    },
    origin: { label: "unfold by Dakshi (MIT)", href: "https://github.com/Dksie09/unfold" },
  },
  "cover-drop": {
    tagline: "A cover field you fill by dropping a photo in, and the photo rebuilds itself grain by grain.",
    blurb:
      "A cover field with a row of photos under it. Drag one up into the field, or just tap it, and it breaks into thousands of grains that fly up and settle into the cover, each one landing on the cell of the picture it came from. Take the cover off and the same grains fly back into the photo's empty slot. A picture dragged in from your desktop works too.",
    highlights: ["One grain per pixel cell", "Drag, tap or drop a file", "Three effects", "Reverses into its slot"],
    /* plain React and a 2D canvas: nothing to install */
    dependencies: [],
    usage: `import CoverDrop from "@/components/pinui/CoverDrop";

<CoverDrop effect="burst" onChange={setCover} />`,
    props: [
      { name: "effect", type: "\"grain\" | \"burst\" | \"drift\"", fallback: "\"burst\"", note: "How the grains travel: a wave out from where you let go, a shatter that hangs and is pulled home, or a sweep laid down left to right." },
      { name: "photos", type: "{ id, alt, src, thumb? }[]", note: "The photos in the row; four read best. src is the cover and is sampled for the grains, thumb is the small copy for the row. Defaults to four Unsplash landscapes." },
      { name: "onChange", type: "(cover: { src, alt } | null) => void", note: "Called once a new cover has landed, and with null once it has gone." },
      { name: "label", type: "string", fallback: "\"Cover\"", note: "The field's label, and its accessible name." },
      { name: "theme", type: "\"light\" | \"dark\"", fallback: "\"dark\"", note: "The field, the sockets and the label. It draws no ground of its own." },
      { name: "showEffects", type: "boolean", fallback: "false", note: "A small switch under the row to try each effect, as on this page." },
    ],
    files: [
      { name: "CoverDrop.tsx", lang: "tsx" },
      { name: "cover-drop-particles.ts", lang: "tsx" },
      { name: "cover-drop.css", lang: "css" },
    ],
    info: {
      paragraphs: [
        "The grains are the finished cover. The photo is sampled once, exactly as object-fit: cover will show it in the field, one pixel per 3px cell, and every cell inside the rounded corners becomes a grain of that colour. Each grain starts at the matching spot inside the thumbnail you are dragging — rotated and scaled with it — so at the first frame the cluster is the small picture, and at the last it is the big one; the sharp image is already underneath and the canvas fades off it. Removing the cover plays the same paths backwards into the empty slot.",
        "Around twelve thousand grains move every frame, so they are not drawn one by one: each frame writes straight into one ImageData buffer, one 32-bit word per pixel, and puts it on a canvas fixed to the viewport, so nothing the field sits in can clip the flight. The drag is a pointer drag rather than HTML drag and drop, so it works the same with a finger, and the ghost leans with your speed; a drop that misses flies home to its slot.",
        "Tap a photo to drop it without dragging, and the remove button sends the grains back. Photos from another origin are drawn into a canvas to be sampled, so they need CORS headers; one without simply swaps in. With reduced motion every change is a short fade.",
      ],
    },
    origin: { label: "Folder · Cover Drop" },
  },
  "sling-slider": {
    tagline: "A slider you can drag, or sling: pull the ball back and let it fly to the value.",
    blurb:
      "A range drawn as thin bars, solid up to the value and faint after it, with a red ball on the tip of the last solid bar. Drag the bars and the head leans with your speed while every bar you pass springs up and settles. Or grab the ball and pull it back like a slingshot: a dashed arc shows exactly where it will land and the reading turns red with the value it will land on, then let go and it flies along that arc and bounces into place.",
    highlights: ["Aim, then sling", "A spring in every bar", "Fixed-step physics", "Fits any width"],
    /* plain React and requestAnimationFrame: nothing to install */
    dependencies: [],
    usage: `import SlingSlider from "@/components/pinui/SlingSlider";

<SlingSlider defaultValue={36} onChange={setValue} />`,
    props: [
      { name: "defaultValue", type: "number", fallback: "36", note: "Where it starts, from 0 to 100." },
      { name: "onChange", type: "(value: number) => void", note: "Called with every whole-number change: while dragging, while the ball flies, and on each key press." },
      { name: "label", type: "string", fallback: "\"Value\"", note: "The slider's accessible name, read out with its value." },
      { name: "theme", type: "\"light\" | \"dark\"", fallback: "\"dark\"", note: "Ink and red on warm paper, or white and red on near-black. It draws no ground of its own." },
      { name: "hint", type: "boolean", fallback: "true", note: "The line under it saying how to drag and how to sling." },
    ],
    files: [
      { name: "SlingSlider.tsx", lang: "tsx" },
      { name: "sling-slider.css", lang: "css" },
    ],
    info: {
      paragraphs: [
        "Every bar is a damped spring with a position and a velocity. Bars the value crosses get a push from its speed and overshoot once or twice before settling, so a fast drag leaves a wake behind your hand; a faint bar turning solid is a second, stiffer spring, so it pops rather than swaps. The head bar leans into the value's speed, and the physics runs in fixed 1/240s steps, so a 60Hz and a 120Hz screen behave the same and a stiff spring can never blow up on one long frame.",
        "The sling is aimed, not flung. A throw read from your last few pointer events lands somewhere different every time; a pull is a position, so it can be previewed and trusted. Pull further for further and down for a higher lob: the arc is solved so the ball peaks just above the higher end and comes down exactly on the tip of the bar that will be the head, and that is the value you get. The landing presses the bars under it down, most at the centre, and the ball hops to rest. A short pull, or Escape, puts it back.",
        "Everything that moves is written straight to the DOM from one requestAnimationFrame loop, which sleeps when nothing is moving: React renders once. The arrow keys step it by one, Shift by ten, Home and End jump to the ends, and with reduced motion it simply moves.",
      ],
    },
    origin: { label: "Folder · Sling Slider" },
  },
  "presence-cards": {
    tagline: "Two cards on a shared canvas, worked on live by four people at once.",
    blurb:
      "An Activity heatmap and a Content card on a soft peach field, with four collaborators at work on them. Two paint the heatmap, one drags a corner radius handle on the artwork and one sweeps a selection across the title, each cursor travelling on a spring the way a hand moves a mouse. Everything they do, you can do too: paint the heatmap, drag the artwork's corners round, recolour it, and select and rewrite its title.",
    highlights: ["Four live cursors", "Drag the corner radius", "Rewrite the title", "Stacks on a phone"],
    usage: `import PresenceCards from "@/components/pinui/PresenceCards";

<PresenceCards theme={theme} />`,
    props: [
      { name: "theme", type: "\"light\" | \"dark\"", fallback: "\"light\"", note: "Which set of colours the canvas, the cards and the heatmap are drawn in. The collaborators keep their own." },
      { name: "autoplay", type: "boolean", fallback: "true", note: "The collaborators' loops. Off, everyone arrives and rests at home, and the heatmap is left to the visitor." },
      { name: "fill", type: "boolean", fallback: "false", note: "Take the container's whole box. Without it the scene is 480px tall with rounded corners." },
    ],
    files: [
      { name: "PresenceCards.tsx", lang: "tsx" },
      { name: "presence-cards.css", lang: "css" },
    ],
    info: {
      paragraphs: [
        "Every cursor moves on a spring tuned like a hand on a mouse: it travels, dips as it presses, rings as it clicks and springs back as it lets go. Dragging the radius handle uses a slower, more deliberate spring than travelling to it, and the heatmap's cells fill with a small liquid pop. The painters keep the board close to the drawing, lighting a few cells and then tidying up, and a cell you paint yourself is yours: they leave it alone after that.",
        "The Content card is yours to work on as well. Drag any of the four round handles to set the artwork's corner radius, with a live readout over the frame, or focus the handle and use the arrow keys. Press the artwork to cycle its colours. Press the title or the line under it to select it, and press again, double-click or hit Enter to rewrite it in place: Enter keeps it, Escape puts it back. Whatever you take hold of, the collaborator working there lets go, steps back home and waits, and when they return they work from what you left, so tiago's selection is as wide as your new title and kev rounds the corner you set.",
        "The scene is laid out in design pixels and scaled to whatever box it is given, in one of two arrangements: the cards side by side, or stacked. It takes whichever lets it be drawn larger, so on a phone it stacks instead of shrinking, and because every point a cursor aims for is measured from a card, the same choreography plays in both. Nothing runs while it is off screen or the tab is hidden, and with reduced motion it fades in once and holds still.",
      ],
    },
    origin: { label: "Folder · Presence Cards" },
  },
  "theme-switch": {
    tagline: "A theme toggle that rains, drips or sets off fireworks to change the theme.",
    blurb:
      "A square button with a moon on the light face and a sun on the dark one, and a picker for how it switches. Droplet drops a bead of the next theme onto the icon that splashes and floods out from where it landed. Rain brings a shower that leaves spreading puddles until the whole scene is wet. Diwali sends rockets out from behind the button that burst and bloom into dots until they cover everything, with a whistle, a boom and a crackle.",
    highlights: ["Droplet, Rain and Diwali", "Real falling and drag physics", "Coverage is computed, not guessed", "Synthesised fireworks"],
    /* plain Web Animations, canvas and Web Audio: nothing to install */
    dependencies: [],
    usage: `import ThemeSwitch from "@/components/pinui/ThemeSwitch";

<ThemeSwitch theme={theme} onThemeChange={setTheme} defaultEffect="rain" />`,
    props: [
      { name: "theme", type: "\"light\" | \"dark\"", fallback: "\"light\"", note: "The theme the scene shows. A change from outside, such as your own switch, lands at once with no effect." },
      { name: "onThemeChange", type: "(theme) => void", note: "Called with the new theme the moment a switch has covered the scene. Wire it to your theme to make the button real." },
      { name: "defaultEffect", type: "\"droplet\" | \"rain\" | \"diwali\"", fallback: "\"droplet\"", note: "Which effect is picked to begin with." },
      { name: "onEffectChange", type: "(effect) => void", note: "Called when another effect is picked, to remember it if you want to." },
      { name: "sound", type: "boolean", fallback: "true", note: "Diwali's whistle, boom and crackle, synthesised with Web Audio and panned to each burst. Only ever after a press." },
      { name: "fill", type: "boolean", fallback: "false", note: "Take the container's whole box. Without it the scene is 480px tall with rounded corners." },
    ],
    files: [
      { name: "ThemeSwitch.tsx", lang: "tsx" },
      { name: "theme-switch-engine.ts", lang: "tsx" },
      { name: "theme-switch.css", lang: "css" },
    ],
    info: {
      paragraphs: [
        "Droplet is real kinematics: the drop enters already falling and accelerates under gravity (s = v₀t + ½gt²), stretching with its speed while keeping its volume. It squashes flat on impact, the button dips and springs back on a spring sampled into a CSS linear() curve, two ripples spread, and the next theme opens from the point of impact as a circle on the compositor. Each control takes the new theme the instant the circle reaches it.",
        "Rain falls at terminal velocity, slanted by wind, with depth: near drops are faster, longer and brighter. Every drop splashes a crown of droplets under gravity, and the near ones leave organic puddles that spread like liquid wetting a surface. One drop always lands on the button mid-shower, so it changes with the rain. The last merge is worked out before the first drop falls, scaling the puddles by exactly what closes the largest dry gap, so the scene is always covered and never over-run.",
        "Diwali plans every rocket, burst and star at the press. The shells fly out nearest first, so the show spreads from the button like a wave, and the stars move under air drag and gravity in closed form, so where each one ends is known in advance and full coverage is a guarantee. The whistle, the boom a beat after the flash, and the crackle are synthesised and panned to where each shell bursts. It all happens inside the component's box, a stalled run is finished by a watchdog, and reduced motion simply switches.",
      ],
    },
    origin: { label: "Folder · theme" },
  },
  "reader-card": {
    tagline: "A story card that scrolls in place and morphs into a liquid-glass reader.",
    blurb:
      "A small page of a story, set in a serif under a progressive blur at both edges, that you can scroll right there on the card. Press Open and the card's own surface grows into a frosted glass reader, already on the passage you were reading, with those lines flashing once so the eye finds its place. The close button and the toolbar are real liquid glass that bends the light drifting behind them; the type steps up and down without losing your place, and it folds back into the card.",
    highlights: ["Morphs into the reader", "Opens on your passage", "Refracting liquid glass", "Type size keeps your place"],
    usage: `import ReaderCard from "@/components/pinui/ReaderCard";

<ReaderCard theme={theme} onOpenChange={(open) => console.log(open)} />`,
    props: [
      { name: "theme", type: "\"light\" | \"dark\"", fallback: "\"light\"", note: "A pale card and frosted panel over warm pastel light, or a graphite card over deep red and blue. The glass, the blur bands and the highlight follow it." },
      { name: "fill", type: "boolean", fallback: "false", note: "Take the container's whole box. Without it the scene is 640px tall with rounded corners. Either way the reader opens inside the scene, never over the page." },
      { name: "onOpenChange", type: "(open: boolean) => void", note: "Called once the reader has opened, and as soon as it starts to close." },
    ],
    files: [
      { name: "ReaderCard.tsx", lang: "tsx" },
      { name: "reader-card-glass.ts", lang: "tsx" },
      { name: "reader-card.css", lang: "css" },
    ],
    info: {
      paragraphs: [
        "The card is a 289px page that scrolls with the wheel or a finger, under progressive blur bands: four stacked backdrop filters at both edges, each masked to its own band, so the text sinks out of focus as it reaches the title and the Open pill. Opening it never re-lays out anything. The reader always sits at its final size, and only a clip-path springs between the card's box and the panel's, with a copy of the card's face fading out on top. The text never re-wraps mid-flight, and every frame is clip, opacity and transform on the compositor.",
        "The glass follows a Snell's-law bevel: the depth inside each rounded edge is turned into a refraction angle and baked into a displacement map, which an SVG filter applies to the backdrop with red, green and blue split a little apart. A fresnel rim and an angled glare are baked into a light overlay. The big panel uses the browser's own blur with the same baked light instead, since refraction is invisible over a blurred backdrop. All of it is baked while the page is idle, and switched on under an opaque sheet once the morph has stopped, so its first paint is never seen.",
        "It opens on the passage the card was showing, and those lines flash once. The two A buttons step the type through five sizes while holding your place, and a bar and a percentage follow your progress. Focus stays inside while it is open, and Escape, the scrim or the close button fold it back into the card, even halfway through opening. With reduced motion it simply appears and goes.",
      ],
      credit: { label: "glass after liquid-glass-studio", href: "https://github.com/iyinchao/liquid-glass-studio" },
    },
    origin: { label: "Folder · reader card" },
  },
  "search-card": {
    tagline: "A centred search bar that rises and morphs open into a card of recent searches.",
    blurb:
      "A small search pill with a ⌘K hint, resting in the middle of the stage. Focus it and it rises as the same surface grows into a card: a panel of recent searches unfolds under it, each with its own drawn tile, and a row of category chips below. One sheet glides between the rows under the pointer, a trash button slides in with a tooltip, and the chip count rolls as you remove them.",
    highlights: ["Rises and morphs into a card", "⌘K from anywhere", "One gliding hover sheet", "Rolling chip count"],
    usage: `import SearchCard from "@/components/pinui/SearchCard";

<SearchCard theme={theme} corner={26} rows={3} />`,
    props: [
      { name: "theme", type: "\"light\" | \"dark\"", fallback: "\"light\"", note: "A pale card on a soft grey, or a graphite one on near-black. The tiles and chips keep their own colours in both." },
      { name: "corner", type: "number", fallback: "26", note: "The card's corner radius, 0–40. The panel inside follows it, 6px tighter." },
      { name: "rows", type: "number", fallback: "3", note: "How many recent searches it starts with, up to four." },
      { name: "shortcut", type: "boolean", fallback: "true", note: "Listen for ⌘K / Ctrl K anywhere on the page to open and close it." },
    ],
    files: [
      { name: "SearchCard.tsx", lang: "tsx" },
      { name: "search-card.css", lang: "css" },
    ],
    info: {
      paragraphs: [
        "The bar and the card are one surface with a Motion layout animation between a 300px pill and a 420px card, on an iOS sheet curve. At rest the bar sits in the middle of the room the open card needs; focused, it lifts off and rises to the top on a soft-start, long-settle curve while it widens, and everything below the search row unfolds and fades in a beat later. Closing folds it all back up and lowers it into the middle again, so the page around it never moves.",
        "There is one hover sheet for the whole list rather than one per row: it glides to whichever row the pointer or focus is on, appears in place when it was hidden rather than sliding in from somewhere stale, and hides the dividers either side of it. The trash button slides in on that row with a delayed tooltip; removing a row collapses its height, and Clear all and Restore swap with a roll.",
        "Typing filters the recent searches by title and description, with an empty state that names what was searched. Escape clears the query first, then closes; a press anywhere outside folds it back into the bar, and ⌘K / Ctrl K opens and closes it from anywhere on the page. The motion is eased tweens throughout — no springs — and it follows reduced motion.",
      ],
    },
    origin: { label: "Folder · search card" },
  },
  "selection-list": {
    tagline: "A single-choice list whose halves snap together like magnets.",
    blurb:
      "Each row is a coloured swatch and a grey label held a few pixels apart. Pick one and the two halves accelerate into each other, recoil a hair on contact and settle, the colour wiping across the label the moment they touch. Pick another and the old one's colour leaves through the right before its halves spring apart.",
    highlights: ["Magnetic snap", "Colour wipes in on contact", "Wipes out through the right", "Arrow keys and Escape"],
    usage: `import SelectionList from "@/components/pinui/SelectionList";

<SelectionList theme={theme} onChange={(index) => console.log(index)} />`,
    props: [
      { name: "theme", type: "\"light\" | \"dark\"", fallback: "\"light\"", note: "Pale label chips that read on a warm off-white or on a warm near-black field." },
      { name: "items", type: "{ label, accent, dark, activeText }[]", fallback: "Chat · Questions · Articles · Communities", note: "Each row's label, its swatch and fill colour, the dark tone for its dot and picked swatch, and the label's colour once picked." },
      { name: "defaultValue", type: "number | null", fallback: "0", note: "Which row fills once the list has arrived; null leaves them all empty." },
      { name: "onChange", type: "(index | null) => void", note: "Called with the picked row, or null when the choice is cleared — picking the same row again, or Escape." },
      { name: "label", type: "string", fallback: "\"Content types\"", note: "What the group is announced as." },
    ],
    files: [
      { name: "SelectionList.tsx", lang: "tsx" },
      { name: "selection-list.css", lang: "css" },
    ],
    info: {
      paragraphs: [
        "Every row is 32px and everything else is derived from it: a square swatch with a dot, and a label held 4px away. Picking a row moves each half half the gap plus half a pixel, so the two overlap and no hairline shows — accelerating in, recoiling a hair on contact and settling, on one keyframed tween. The label's colour, the swatch's darker tone and the dot's pop all wait for that moment of contact.",
        "The fill is a clip-path with two edges. Picking wipes it in from the left; letting go wipes it out through the right; and interrupting either one reverses from wherever the edges are, so quick changes never jump. Only one row is picked at a time — the old one lets go as the new one snaps — and picking it again clears the choice.",
        "Hovering a row nudges it right, pops its dot and teases its halves a little closer together. The rows take the arrow keys, Home and End, report their state as pressed buttons, and Escape clears the choice. On arrival the rows slide in one after another and the first one fills; with reduced motion it all simply lands.",
      ],
    },
    origin: { label: "Folder · selection list" },
  },
  "desk-computer": {
    tagline: "A late-90s desk computer in true isometric that you can actually use.",
    blurb:
      "A beige CRT, a mid-tower, a 104-key keyboard, a ball mouse and a CD-R, drawn as one isometric SVG. Type and the keys go down while the text lands in the search box on the screen; drag the mouse and its cable follows while the cursor moves on the CRT; click the jewel case and the disc flies into the drive and AutoPlay opens. It assembles itself piece by piece, and when nobody is touching it, it uses itself.",
    highlights: ["Type on a real keyboard", "Drag the mouse, the cable follows", "CD flies into the drive", "Assembles itself"],
    usage: `import DeskComputer from "@/components/pinui/DeskComputer";

<DeskComputer theme={theme} sound />`,
    props: [
      { name: "theme", type: "\"light\" | \"dark\"", fallback: "\"light\"", note: "Beige plastic on white, or the same machine in a dark room. Every colour is a token with a value for each; changing it assembles the system again." },
      { name: "sound", type: "boolean", fallback: "true", note: "Key clicks and thocks, the CRT's power-on hum and power-off zap — synthesised, and only ever for your own input." },
      { name: "fill", type: "boolean", fallback: "false", note: "Take the container's whole box, fitting the drawing to it. Without it the component keeps the drawing's own 1000:760 shape." },
      { name: "src", type: "string", fallback: "\"/library/desk-computer.svg\"", note: "Where the ~480KB drawing is served from; it is fetched at mount rather than bundled." },
    ],
    files: [
      { name: "DeskComputer.tsx", lang: "tsx" },
      { name: "desk-computer-engine.ts", lang: "tsx" },
      { name: "desk-computer.css", lang: "css" },
    ],
    info: {
      paragraphs: [
        "The whole machine is one SVG in true isometric — monitor, tower, keyboard, mouse and pad, speaker, CD-R and floppy disks, and the cables between them — built and audited with the Anatomy skill's kit, so every part is a solid with its own faces, shading and depth order. The drawing is fetched when the component mounts and the engine runs on it in place: keys and the mouse move along the projection's own axes, and the CD's tray and disc are redrawn as true isometric solids frame by frame.",
        "Focus it and type: each key goes down on a spring and the text lands in the search box on the CRT, scrolling when it overflows; Enter searches and the tower's hard-drive LED flickers. Drag the mouse around its pad and its cable re-routes over the pad's edge while an arrow moves on the screen — an I-beam over the search box — and a click on the mouse clicks the screen. Click the jewel case: the tray slides out, the disc flies over on an arc and drops in, the tray shuts, the drive LED reads and AutoPlay opens. Click the drive to eject it and the disc flies home.",
        "Escape or the monitor's power button collapses the picture to a line and then a dot, and turns it back on. On arrival and on every theme change the system assembles itself — shadows first, then each piece drops in, a wave runs across the keys and the cables come last — and the CRT warms up. Every sound is synthesised with Web Audio and answers only your own input; left alone, it aims the mouse, types, searches and loads the CD by itself, and gives way the moment you touch it.",
      ],
      credit: { label: "built with Anatomy", href: "https://github.com/wheresryan22/anatomy" },
    },
    origin: { label: "Port · desk computer" },
  },
  "liquid-voice": {
    tagline: "A voice-input pill of real liquid glass that stretches into a recorder.",
    blurb:
      "A drop of glass on a moving sky. Tap the mic and it stretches into a recording bar — cancel, a live waveform, send — then gathers the waveform up, spins while it sends, ticks and melts back into a drop. The glass is drawn in WebGL 2: it bends, blurs and splits the sky behind it, and night spreads out from the pill when the theme changes.",
    highlights: ["WebGL 2 liquid glass", "Jelly stretch", "Record, send, done", "Night spreads from the pill"],
    usage: `import LiquidVoice from "@/components/pinui/LiquidVoice";

<LiquidVoice theme={theme} onSend={(ms) => console.log("sent", ms)} onCancel={() => console.log("cancelled")} />`,
    props: [
      { name: "theme", type: "\"light\" | \"dark\"", fallback: "\"light\"", note: "A blue day sky with a dark ink waveform, or a night sky with a pale one. Changing it spreads the new sky out from the pill." },
      { name: "fill", type: "boolean", fallback: "false", note: "Take the container's whole box. Without it the scene is a 16:10 box with rounded corners." },
      { name: "onSend", type: "(durationMs) => void", note: "Called when a take is sent, with how long it was recorded for." },
      { name: "onCancel", type: "() => void", note: "Called when a take is cancelled, or stopped while it is sending." },
    ],
    files: [
      { name: "LiquidVoice.tsx", lang: "tsx" },
      { name: "liquid-voice.css", lang: "css" },
    ],
    info: {
      paragraphs: [
        "The glass is drawn in two WebGL 2 passes: the sky at a quarter of the resolution into a texture, since it is a soft gradient, then the glass at full resolution — a rounded box's signed distance field with a circular bevel that bends, blurs and splits that texture channel by channel, with a fresnel edge, a two-sided glare, a hairline and a soft drop shadow. The look is an exported liquid-glass preset, scaled with the pill.",
        "The pill's width and height are Motion values, read in Motion's render step by both the shader and the HTML controls laid over it, so the buttons and the glass can never drift apart; while it changes width it trades a little height for it, like a liquid. Send gathers the waveform into the middle, a three-dot spinner takes over, a tick draws itself and the pill melts back into a drop. Escape cancels, and focus follows the controls when you use the keyboard.",
        "A theme change does not cross-fade: night spreads across the sky from the pill. The loop only runs while the scene is on screen, and without WebGL 2 it falls back to a CSS gradient and a backdrop-filter glass by itself. There is no microphone — the waveform is generated, so it works anywhere.",
      ],
    },
    origin: { label: "Folder · voice-record" },
  },
  "file-box": {
    tagline: "A cardboard file box whose folders lift out by their tabs.",
    blurb:
      "Five colourful folders standing in a cardboard file box, drawn as one SVG. Hover one and it is pulled up by its tab, the flap falls open a beat later and its sheets of paper trail behind on looser springs while its neighbours give way; click for a tug. The whole scene tilts with the pointer, and a theme change cross-fades every face and shadow.",
    highlights: ["Pulled up by the tab", "Trailing paper springs", "Neighbours give way", "Cross-fading theme"],
    usage: `import FileBox from "@/components/pinui/FileBox";

<FileBox theme="light" onPull={({ color, position }) => console.log(color, position)} />`,
    props: [
      { name: "theme", type: "\"light\" | \"dark\"", fallback: "\"light\"", note: "Warm cardboard on cream paper, or the same box in a dim room. Every colour cross-fades when it changes." },
      { name: "fill", type: "boolean", fallback: "false", note: "Take the container's whole box, with the scene centred in the largest square that fits. Without it the box is square." },
      { name: "onPull", type: "({ color, position }) => void", note: "Called when a folder is tugged, with its colour and its place counted from the front (1–5)." },
    ],
    files: [
      { name: "FileBox.tsx", lang: "tsx" },
      { name: "file-box.css", lang: "css" },
    ],
    info: {
      paragraphs: [
        "The box is drawn in an oblique projection as a single SVG: its hollow back, then the folders standing in it back to front, then the front and side faces over them, so a lifted folder rises out of the box rather than through it. Each folder is a back panel with its tab, three sheets of paper and a front flap, and the rim's shadow is fixed to the box, so a folder slides out of it as it lifts.",
        "Hover or focus a folder and it is pulled up by its tab, tipping a hair toward that side; the flap swings open a beat later and the sheets trail behind on lighter, underdamped springs, while the neighbours give way a little — less the further away they are. Click, Enter or Space gives it a tug. Every transform is a Motion value, so sweeping across the folders hands one target to the next with its velocity intact rather than restarting from rest.",
        "On arrival the box settles onto the table, the folders are filed in back to front and the box gives a little as the last one lands. The scene tilts a few degrees with the pointer and its shadow answers it. Its colours are typed custom properties, so a theme change cross-fades every face, gradient and shadow together; R replays the arrival while it has focus.",
      ],
    },
    origin: { label: "Folder · file box" },
  },
  "copy-paste-pad": {
    tagline: "A 3-D aluminium macro pad whose ⌘C and ⌘V copy and paste the theme.",
    blurb:
      "Three keys — cmd, C and V — on a machined aluminium plate, rendered live with three.js's WebGPU renderer. ⌘C copies the current theme; switch it, and ⌘V pastes the copied one back. The keys travel on springs and click, and when the theme flips the one key light sweeps across the back of the pad from a warm sun to a cool moon, dragging the shadow with it.",
    highlights: ["Live WebGPU render", "Copy and paste the theme", "Spring key travel", "Sun-to-moon light sweep"],
    dependencies: ["three@^0.186.1"],
    usage: `import CopyPastePad from "@/components/pinui/CopyPastePad";

<CopyPastePad theme={theme} onThemeChange={setTheme} sound />`,
    props: [
      { name: "theme", type: "\"light\" | \"dark\"", fallback: "\"light\"", note: "Lights the scene: a warm sun on yellow paper, or a cool moon on graphite. Changing it sweeps the key light across." },
      { name: "onThemeChange", type: "(theme) => void", note: "Called by ⌘V with the copied theme. Wire it to your theme switch so pasting actually changes it." },
      { name: "sound", type: "boolean", fallback: "true", note: "The key clicks and the theme switch's tick-tock, synthesised at play time." },
    ],
    files: [
      { name: "CopyPastePad.tsx", lang: "tsx" },
      { name: "copy-paste-pad.css", lang: "css" },
    ],
    info: {
      paragraphs: [
        "The pad is modelled in centimetres: a white wedge raised at the back, an aluminium top plate with three openings milled through it, a dark well under each, and ⌘ · C · V keycaps whose legends are painted onto canvases in a rounded face. A braided cable leaves the back-left and runs off across the paper, and a blurred contact shadow sits under the base. It renders with three.js's WebGPU renderer and falls back to WebGL 2 by itself.",
        "⌘C copies the current theme and ⌘V pastes the copied one — so copy, flip the theme with your switch, and paste to flip it back. The keys work from the keyboard or the pointer (tap cmd, then C or V within a moment), travel on stiff springs and click with synthesised sound. ⌘C and ⌘V are only taken while the pad is hovered or focused, so copying text anywhere else on the page still works.",
        "Light and shadow are one key light that moves with the theme rather than two lights crossfading: from a broad warm sun at the back-right to a narrow cool moon at the back-left, rising a little mid-arc so it passes over the pad, while the paper, sky and contact shadow ease across with it. three.js is imported when the pad mounts, so it never lands in a page's first bundle.",
      ],
    },
    origin: { label: "keyboard" },
  },
  "task-card": {
    tagline: "A task with subtasks on a connector tree, progress, priority and status.",
    blurb:
      "A task card with its subtasks hung off one pixel-crisp connector tree. Tick one and its ring fills on a spring while the progress pill counts up and its bar fills; finish them all and the status turns to Done by itself. Priority and Status are coloured pills whose labels roll over as their width follows, and the ⋯ menu completes or resets everything.",
    highlights: ["Pixel-crisp connector tree", "Spring checkboxes", "Status follows progress", "Rolling pill labels"],
    usage: `import TaskCard from "@/components/pinui/TaskCard";

<TaskCard theme="light" onChange={({ subtasks, priority, status }) => console.log(subtasks, priority, status)} />`,
    props: [
      { name: "theme", type: "\"light\" | \"dark\"", fallback: "\"light\"", note: "A white card on soft grey, or graphite on near-black; every surface cross-fades when it changes." },
      { name: "title", type: "string", fallback: "\"Design System\"", note: "The task's name in the header." },
      { name: "subtasks", type: "{ label, done }[]", fallback: "four design tasks", note: "The subtasks; Reset in the ⋯ menu returns to these." },
      { name: "priority", type: "string", fallback: "\"Urgent\"", note: "Urgent, High, Medium or Low." },
      { name: "status", type: "string", fallback: "\"In Progress\"", note: "To Do, In Progress, In Review or Done; it follows the subtasks as they are ticked." },
      { name: "people", type: "{ name, avatar?, color? }[]", fallback: "three people", note: "The assignees; without an avatar, or if it fails to load, the initial shows." },
      { name: "onChange", type: "({ subtasks, priority, status }) => void", note: "Fired whenever anything on the card changes." },
    ],
    files: [
      { name: "TaskCard.tsx", lang: "tsx" },
      { name: "task-card.css", lang: "css" },
    ],
    info: {
      paragraphs: [
        "The subtasks hang off a single SVG tree — a trunk that curves into the last row and a branch to every checkbox — drawn from the same geometry as the checkboxes, so each branch ends exactly under its ring's stroke and the join is seamless. Every stroke is snapped to whole device pixels and re-snapped when the window or the display's scaling changes, so at 125% or 150% no segment paints heavier than the others. On arrival the trunk draws down and the branches reach out on a stagger.",
        "Ticking a subtask fills its ring on a spring and draws the tick; the progress pill counts up a number at a time, its bar fills, and its icon turns green once everything is done. Status follows along: complete every subtask and it becomes Done; reopen one and it goes back to In Progress.",
        "Priority and Status are pills tinted by their value, with their own light and dark tones. Each opens a small menu that takes the arrow keys and Escape and closes on a press outside; picking an option slides the old label up and out and the new one in while the pill's width follows on the same spring. The ⋯ menu marks every subtask complete or resets them.",
      ],
    },
    origin: { label: "tab" },
  },
  "magnify": {
    tagline: "A type specimen you inspect with a real magnifying glass.",
    blurb:
      "One huge letter on a paper poster — and under the glass it turns out to be printed from rows of tiny characters. The lens carries its own copy of the poster at the zoom you set, so the magnification is real, not a blurred scale. It tilts with its own speed, floats at rest, and its shadow lifts when you hold it; click to push the zoom further.",
    highlights: ["Real magnification", "Micro-type letter", "Outline-trace intro", "Light and dark"],
    usage: `import Magnify from "@/components/pinui/Magnify";

<Magnify theme="light" glyph="A" micro="a" onZoomChange={(zoomed) => console.log(zoomed)} />`,
    props: [
      { name: "theme", type: "\"light\" | \"dark\"", fallback: "\"light\"", note: "Cream paper with black ink, or graphite with cream; the colours cross-fade when it changes." },
      { name: "glyph", type: "string", fallback: "\"A\"", note: "The big letter on the poster." },
      { name: "micro", type: "string", fallback: "\"a\"", note: "The tiny characters it is printed from, seen through the lens." },
      { name: "zoom", type: "number", fallback: "2.6", note: "Magnification at rest." },
      { name: "zoomMax", type: "number", fallback: "4.2", note: "Magnification after a click or Enter." },
      { name: "lensRadius", type: "number", fallback: "50", note: "The glass's radius, in poster units (the poster is 500 wide)." },
      { name: "size", type: "number", fallback: "380", note: "The poster's width in px; it never grows past its container." },
      { name: "intro", type: "boolean", fallback: "true", note: "The outline trace and the lens dropping in on arrival." },
      { name: "hint", type: "boolean", fallback: "true", note: "The \"Move to inspect · Click to zoom\" line under the poster." },
      { name: "onZoomChange", type: "(zoomed) => void", note: "Fired when the zoom toggles." },
    ],
    files: [
      { name: "Magnify.tsx", lang: "tsx" },
      { name: "magnify.css", lang: "css" },
    ],
    info: {
      paragraphs: [
        "The poster is drawn in a fixed 500 × 680 space and scaled to its width, so the letter, the lens and the micro-type keep their proportions at any size. Up close the letter is not ink at all: it is rows of tiny characters, each row nudged a fraction so the texture never lines up into stripes, clipped to the letter's own shape.",
        "The glass carries its own copy of that micro-type at the zoom you ask for, positioned so the point under the centre of the lens is exactly the point on the poster below it — so what you see is a true magnification, sharp at any zoom, rather than a blurred enlargement. The lens drawing scales by its radius and the inner zoom is divided by the same amount, so the magnification you set is the one you get.",
        "The lens follows the pointer on a spring, tilts with its own sideways speed, floats very slightly at rest, and its cast shadow drifts further and softens when it is held, as if lifted off the paper. Click or press Enter to push the zoom further; the arrow keys move it (Shift for bigger steps) and Escape puts it back. On arrival the letter's outline traces itself, the ink floods in, and the glass drops into place.",
      ],
    },
    origin: { label: "magnify-a" },
  },
  "progress-image": {
    tagline: "A rollout card whose photograph is the progress bar.",
    blurb:
      "The rollout percentage is how far the picture has resolved: drag the slider and the photograph builds itself up — or falls back apart — under your finger. Pick the look of the resolve from the bar under the card: a pixel quadtree, fog, a pencil sketch, a halftone print, a grain dissolve or bleeding ink. The presets share one liquid indicator that stretches into a drop between them.",
    highlights: ["Photo as progress bar", "Six resolve looks", "Liquid preset pill", "1:1 drag, full keyboard"],
    usage: `import ProgressImage from "@/components/pinui/ProgressImage";

<ProgressImage theme="light" src="/your-photo.jpg" onChange={(value) => console.log(value)} />`,
    props: [
      { name: "theme", type: "\"light\" | \"dark\"", fallback: "\"light\"", note: "A pale card with a graphite active pill, or graphite with a white one." },
      { name: "src", type: "string", fallback: "a picsum fjord", note: "The photograph that resolves. Serve it with CORS headers: every look but Pixel reads its pixels." },
      { name: "alt", type: "string", note: "What the photograph shows, for screen readers." },
      { name: "defaultValue", type: "number", fallback: "75", note: "Where the rollout lands once the photograph has loaded." },
      { name: "defaultTransition", type: "\"pixel\" | \"fog\" | \"sketch\" | \"halftone\" | \"dissolve\" | \"ink\"", fallback: "\"pixel\"", note: "The look it opens in; the bar under the card changes it." },
      { name: "onChange", type: "(value) => void", note: "Fired with the committed whole-number percentage whenever it changes." },
    ],
    files: [
      { name: "ProgressImage.tsx", lang: "tsx" },
      { name: "progress-image.css", lang: "css" },
    ],
    info: {
      paragraphs: [
        "The slider and the photograph are one value. At 0% there is only a skeleton with a shimmer passing over it; as the rollout rises the picture arrives, and at 100% it is whole. Every look is a pure function of that value, so dragging back down takes the picture apart again the same way, frame for frame. The drag is 1:1 — no spring between the pointer and the fill — and on release it settles on the whole number, or snaps to a preset when it lands within two of one.",
        "Pixel is a quadtree: 48px tiles split into four sharper tiles, then 24, 12 and 6px and finally full detail, each split at its own seeded threshold with outer tiles a little later than the middle, while the colour blooms in with the detail. The other five are per-pixel reveals — a fog that clears in drifting patches, a pencil sketch coloured in from the shadows up, a halftone print resolving outward from the centre, 2px grains snapping in one by one, and ink blots spreading across paper with a dark wet edge. Each is one pass through a 256-entry table, and they are built in idle time, so switching is instant and replays the resolve in the new look.",
        "The presets share one indicator drawn as two blobs under a goo filter: the lead snaps to the new pill while the trail lags behind on a softer spring, so the two stretch into a single liquid drop and merge again when the trail lands. The fill slides by transform alone, the percentage fades in once there is room for it, and the track is a full keyboard slider — arrows, Shift for steps of ten, Page Up and Down, Home and End.",
      ],
    },
    origin: { label: "rollout-card" },
  },
  "prompt-composer": {
    tagline: "An assistant's field with its quick actions fanned out behind it.",
    blurb:
      "Five tilted cards stand behind an Ask anything field — create an image, add a note, create an event, voice mode, analyse docs. Hover one and it lifts and straightens while its neighbours lean away; pick it and the fan sinks behind the field as the action arrives inside it as a chip. Voice turns the field into a recorder with a live, scrolling waveform.",
    highlights: ["Fanned quick actions", "Card to chip", "Voice recorder demo", "Gliding model list"],
    usage: `import PromptComposer from "@/components/pinui/PromptComposer";

<PromptComposer theme="light" onSend={({ text, action, model }) => console.log(text, action, model)} />`,
    props: [
      { name: "theme", type: "\"light\" | \"dark\"", fallback: "\"light\"", note: "A white field and paper cards on pale grey, or the same in graphite." },
      { name: "onSend", type: "({ text, action, model }) => void", note: "Fired on Enter or the send button, with the text, the action picked (or null) and the model's name." },
    ],
    files: [
      { name: "PromptComposer.tsx", lang: "tsx" },
      { name: "prompt-composer.css", lang: "css" },
    ],
    info: {
      paragraphs: [
        "Five quick actions stand up behind the field, each leaning its own way, the way cards sit when they are pushed into a holder: an image, a note with a yellow top, an event with a red one, voice with its record button, and documents with its corner folded down. Hover one and it lifts and straightens on a spring while the cards either side lean out of its way, and its drawing comes to life — the sparkle turns, the note's lines write themselves in, the date rises, the record button pulses, the dog-ear folds further back.",
        "The fan rises out of the field itself — below the field's middle it is clipped, so a card is never seen hanging under it. Pick one and the fan sinks back into the field, the picked card last, while the action arrives inside the field as a chip and the placeholder changes to suit through a blur. Tap the chip, press Escape, or Backspace on an empty field to let it go and bring the fan back. The plus folds the fan away and back.",
        "Voice — the card or the microphone — turns the field into a recorder: a red dot, a running clock and a waveform that scrolls in from the right like a voice memo, syllables swelling and falling with pauses between words. It is a demo, so nothing is listened to: stop it and a sample transcript types itself in, ready to send, or cancel it to go back. Send — Enter, or the arrow inside the field — and the composer starts over: the field clears and the cards come up out of it again.",
        "The model pill opens a short list: one grey square, shared through a layout id, follows the pointer from row to row, and the check marks the model in use. One spring drives every morph, as in Bencho's SelectionList, so all the pieces land together.",
      ],
    },
    origin: { label: "prompt composer" },
  },
  "calendar-card": {
    tagline: "A month card where the selected day glides from date to date.",
    blurb:
      "A soft, double-walled month card that opens on today, by the visitor's own clock. The selected day is one red square that glides to whichever date you pick, the big number above rolls a digit at a time, the month name swaps through a blur and the bar fills to how far through the month you are. Tap the month to pick any month and year, or press the little calendar in the corner to tear a page off to the next month.",
    highlights: ["Opens on today", "Gliding selected day", "Month and year picker", "Tear-off month turn"],
    usage: `import CalendarCard from "@/components/pinui/CalendarCard";

<CalendarCard theme="light" onChange={(date) => console.log(date)} />`,
    props: [
      { name: "defaultDate", type: "Date", fallback: "today", note: "The date it opens on. Left out, it is today by the visitor's clock, read on the client so it is their date in their timezone." },
      { name: "theme", type: "\"light\" | \"dark\"", fallback: "\"light\"", note: "A pale double-walled card, or the same card in graphite with a brighter red." },
      { name: "onChange", type: "(date) => void", note: "Fired whenever the selected date changes — by a click, a key or a month turn." },
    ],
    files: [
      { name: "CalendarCard.tsx", lang: "tsx" },
      { name: "calendar-card.css", lang: "css" },
    ],
    info: {
      paragraphs: [
        "It opens on today. The date comes from the visitor's own clock, not the server's, so it is their day wherever they are — the card holds its footprint for the one frame before that is known, then arrives with the date already set, and nothing on the page moves. Today stays marked in red as you browse — in the grid and in the month picker. Left open past midnight, the card moves on to the new day by itself, as long as it was still sitting on the old one.",
        "The selected day is a single red square shared through a layout id, so picking another date glides it there on a spring instead of switching a highlight off in one place and on in another; a soft grey square follows the pointer between days the same way. The big number rolls a digit at a time, the month name swaps through a blur toward the way the page turned, and the four-part bar fills to how far through the month the date falls.",
        "Tap the month line — the month and the year — and the days give way to a picker: the year between two arrows, rolling a digit at a time as it changes, over the twelve months, where the same red square marks the one you are in. Pick a month and the days come back, turned to it. Page Up and Page Down change the year there, and Escape closes it.",
        "The little calendar in the corner is a button. Press it and its page tears off — a red leaf flips up and away while the dots ripple back in — and the card turns to the next month, keeping the day number (clamped to the new month's length) with the grid sliding over through a blur. Right-click it to go back. The grid is a keyboard calendar too: the arrows move a day or a week, Page Up and Page Down a month, Home and End to the month's ends.",
      ],
    },
    origin: { label: "calendar" },
  },
  "chat-room": {
    tagline: "A stack of faces that morphs into a voice chat card, and back.",
    blurb:
      "A pill of faces that grows into a voice chat card. The faces fly to their seats, the hidden ones rise into the grid after them, the live badge parks in the corner and the count dissolves on the way in — then the whole thing folds back into the pill. One spring drives every piece, so they all land together, each step with its own soft synthesised sound.",
    highlights: ["Shared-surface morph", "Faces fly to their seats", "Live equaliser badges", "Synthesised UI sounds"],
    usage: `import ChatRoom from "@/components/pinui/ChatRoom";

<ChatRoom corner={20} rows={4} theme="light" onJoinChange={(joined) => console.log(joined)} />`,
    props: [
      { name: "corner", type: "number", fallback: "20", note: "The open card's corner radius, clamped to 0–40px." },
      { name: "rows", type: "2 | 3 | 4", fallback: "4", note: "How many faces the closed pill shows; the rest are counted as \"+3\"." },
      { name: "people", type: "ChatRoomPerson[]", fallback: "seven people", note: "Who is in the room — id, name, portrait URL and whether they are speaking. Up to eight sit on the card." },
      { name: "theme", type: "\"light\" | \"dark\"", fallback: "\"light\"", note: "A white card on soft grey, or graphite on near-black." },
      { name: "sound", type: "boolean", fallback: "true", note: "The opening and closing pops and the join and leave chimes, synthesised at play time." },
      { name: "onJoinChange", type: "(joined) => void", note: "Fired when the join button is pressed, with whether you are now in." },
    ],
    files: [
      { name: "ChatRoom.tsx", lang: "tsx" },
      { name: "chat-room.css", lang: "css" },
    ],
    info: {
      paragraphs: [
        "The pill and the card are one surface, shared through a layout id, inside a fixed stage — so the card grows out of the pill's own centre and nothing around it moves. The faces on the pill fly to their seats on the card, the hidden ones rise into the grid after them on a short stagger, the live badge parks in the header corner and the \"+3\" travels in and dissolves.",
        "Closing runs it backwards: the card's contents fade out first, then the surface folds back into the pill and focus returns to it. Escape or a press outside closes it. Every equaliser bar animates by transform only, so nothing touches layout, and the sounds — a rising pop to open, a falling one to close, a two-note chime to join and its mirror to leave — are synthesised with Web Audio, with no files to load.",
      ],
    },
    origin: { label: "chat-room" },
  },
  "dynamic-drop-zone": {
    tagline: "A file drop zone that turns into a magnetic black hole.",
    blurb:
      "Carry a file over it and the paper dims into ink: eight dashed rings fall into a tunnel that bends toward your pointer while debris spirals in from the rim. Drop it and the hole swallows the file, flashes back to paper and stacks its rings into an upload pill, with a spinner that turns into a drawn check.",
    highlights: ["Magnetic ring tunnel", "Debris spiralling in", "Rings stack into a pill", "Real files or a demo file"],
    usage: `import DynamicDropZone from "@/components/pinui/DynamicDropZone";

<DynamicDropZone theme="light" onDrop={(files) => console.log(files)} />`,
    props: [
      { name: "theme", type: "\"light\" | \"dark\"", fallback: "\"light\"", note: "A paper zone with pale dashed rings, or a graphite one with faint ones." },
      { name: "corner", type: "number", fallback: "28", note: "The zone's corner radius, clamped to 0–40px. The rings step in from it." },
      { name: "uploadMs", type: "number", fallback: "3400", note: "How long the spinner runs before the check lands, in ms." },
      { name: "demoFile", type: "boolean", fallback: "true", note: "The draggable demo file under the zone, so it can be tried without a file to hand." },
      { name: "onDrop", type: "(files) => void", note: "Fired with the files dropped from the desktop. The demo file sends none." },
    ],
    files: [
      { name: "DynamicDropZone.tsx", lang: "tsx" },
      { name: "dynamic-drop-zone.css", lang: "css" },
    ],
    info: {
      paragraphs: [
        "Carry a file over the zone and it dims from paper through grey into ink. Its eight dashed rings blink out and come back as a tunnel, bunched toward the centre, and the tunnel bends toward the pointer — the inner rings lean furthest — while squares and dots of debris spiral in from the rim on a quarter-turn swirl and shrink to nothing at the core.",
        "Drop it and the hole pulls itself in and swallows the file, then flashes back out to paper: the innermost ring becomes an upload pill and the others stack behind it like drawers spilling off the bottom edge. The spinner shrinks to a point and a check is drawn in its place before everything resets. It takes real files from the desktop, and carries a demo file of its own — drag it with a mouse, pen or finger, or focus it and press Enter to watch the drag played for you.",
      ],
    },
    origin: { label: "dynamic-drop-zone" },
  },
  "swap-card": {
    tagline: "A token swap card where every number rolls and the button is liquid.",
    blurb:
      "Swap, Buy and Stake on one card. The quote rolls in like an odometer, flipping the pair sends the two token pills gliding past each other, and the token list opens out of its pill through a blur. The button is liquid: light drifts across it, it ripples where you press, shakes when it can't swap and bursts when a swap lands.",
    highlights: ["Odometer quotes", "Pills trade panels on flip", "Liquid button", "Light and dark"],
    usage: `import SwapCard from "@/components/pinui/SwapCard";

<SwapCard theme="light" onSwap={(trade) => console.log(trade)} />`,
    props: [
      { name: "theme", type: "\"light\" | \"dark\"", fallback: "\"light\"", note: "White panels on cool grey, or graphite on near-black with a softer blue." },
      { name: "onSwap", type: "(trade) => void", note: "Fired when a swap, buy or stake lands, with the mode, the pair, the amount paid and the amount received." },
    ],
    files: [
      { name: "SwapCard.tsx", lang: "tsx" },
      { name: "swap-card.css", lang: "css" },
    ],
    info: {
      paragraphs: [
        "Swap, Buy and Stake share one card, and the tab pill slides between them. Type an amount and the quote rolls in like an odometer — each character that changes slides out the top while its replacement rises from below. Flip the pair and the two token pills, each with its own layout id, glide past each other to trade panels while the arrow turns half a circle; flipping back restores what you typed rather than compounding the rounding.",
        "The token list opens out of its pill through a blur with the current token centred, the rate line rolls over when the pair changes, and the details drawer unfolds on the same spring as everything else. The button is liquid: pools of light drift across it and glints twinkle on its surface, it ripples from wherever it is pressed, shakes \"no\" when there is nothing to swap, sweeps while the swap is in flight and throws a ring of specks when it lands.",
      ],
    },
    origin: { label: "swap-card" },
  },
  "liquid-tabs": {
    tagline: "A notifications card whose active tab is liquid, flowing from tab to tab.",
    blurb:
      "The card and its active tab are one liquid shape: switch tabs and the tab slides under the next label, flowing into the card on the way. Rows leave toward where you came from and arrive from where you went, through a blur; the selected row's avatar inverts with a bounce, and the chevron swaps the third tab from an overflow menu.",
    highlights: ["Liquid folder tab", "Direction-aware rows", "Overflow tab menu", "Light and dark"],
    usage: `import LiquidTabs from "@/components/pinui/LiquidTabs";

<LiquidTabs corner={20} rows={4} theme="light" onSelect={(item, tab) => console.log(tab, item)} />`,
    props: [
      { name: "corner", type: "number", fallback: "20", note: "The card's corner radius, clamped to 0–40px. The tab and the menu follow it." },
      { name: "rows", type: "2 | 3 | 4", fallback: "4", note: "How many rows each tab shows; the card is exactly that tall." },
      { name: "theme", type: "\"light\" | \"dark\"", fallback: "\"light\"", note: "A white card on a grey strip, or graphite on near-black." },
      { name: "onSelect", type: "(item, tab) => void", note: "Fired when a row is selected, with the tab it is on." },
    ],
    files: [
      { name: "LiquidTabs.tsx", lang: "tsx" },
      { name: "liquid-tabs.css", lang: "css" },
    ],
    info: {
      paragraphs: [
        "The card's body and the active tab are drawn as two shapes under one goo filter, so the tab reads as part of the card — a folder tab — and when you switch, it slides under the next label on a spring and the two run together on the way. The grey strip behind the other tabs sits outside the filter, so they stay flat.",
        "The rows know which way you went: they leave toward the tab you came from and arrive from the one you went to, through a blur, on a short stagger. Hovering slides one highlight between rows, the selected row's avatar inverts with a small bounce, and the chevron opens an overflow menu whose pick replaces the third tab — its label rolling over as the tab slides to it. Arrow keys move between tabs.",
      ],
    },
    origin: { label: "tab" },
  },
  "thermal-dial": {
    tagline: "A thermal dial that undulates with heat and rolls through the seasons.",
    blurb:
      "Grab the dial and drag: 96 radial ticks undulate with a travelling wave and trailing comet while the needle sweeps. The season title staggers through a blur, the numbers roll per digit, and the ambient wash breathes with dynamic temperature gradient colors.",
    highlights: ["Travelling wave ticks", "Seasons blur swap", "Dynamic heat wash", "Drag or scroll to dial"],
    usage: `import ThermalDial from "@/components/pinui/ThermalDial";

<ThermalDial defaultValue={38} theme="dark" onChange={(value, season) => console.log(value, season)} />`,
    props: [
      { name: "defaultValue", type: "number", fallback: "38", note: "The reading it sweeps up to and settles on when it first appears." },
      { name: "min", type: "number", fallback: "-9", note: "The bottom of the scale." },
      { name: "max", type: "number", fallback: "70", note: "The top of the scale." },
      { name: "size", type: "number", fallback: "340", note: "How wide the card is drawn, in px. Everything on it scales with it; it never exceeds 80% of the viewport." },
      { name: "theme", type: "\"light\" | \"dark\"", fallback: "\"dark\"", note: "Obsidian with an ember glow, or the same card in daylight porcelain." },
      { name: "hint", type: "boolean", fallback: "true", note: "The line under the card saying how to use it." },
      { name: "onChange", type: "(value, season) => void", note: "Fired whenever the reading is set, with the season it falls in." },
    ],
    files: [
      { name: "ThermalDial.tsx", lang: "tsx" },
      { name: "thermal-dial.css", lang: "css" },
    ],
    info: {
      credit: { label: "bencho.dev", href: "https://bencho.dev/" },
      paragraphs: [
        "A hardware-inspired thermal dial. Grab the card and drag along its circumference to set the reading; the needle tracks your pointer on a damped spring that overshoots and settles with natural inertia, while mouse wheel and arrow keys step through whole degrees.",
        "The radial ring is 96 ticks that carry an undulating wave and a brighter comet at the head. The digits roll individually with blur transitions, the season name changes with staggered letter-by-letter blurs, and the bottom heat wash blends through five dynamic color stops from deep arctic blue to scorching crimson.",
      ],
    },
    origin: { label: "Temp" },
  },
  "lamp-switch": {
    tagline: "A hanging ceramic lamp that swings on a cord and toggles with a liquid switch.",
    blurb:
      "A ceramic pendant lamp that drops in on its cord, lands into a stretch and a swing, and switches itself on. Pull the lamp down past the detent to click the light like a pull-chain, or drag the liquid switch with elastic rubber-banding. Turning it on flickers the bulb to life, casting a warm beam and ambient glow.",
    highlights: ["Physics pendulum swing", "Pull-cord chain detent", "Liquid gooey switch", "Bulb warm-up flicker"],
    usage: `import LampSwitch from "@/components/pinui/LampSwitch";

<LampSwitch theme="dark" onToggle={(on) => console.log(on)} />`,
    props: [
      { name: "autoOn", type: "boolean", fallback: "true", note: "Switch the light on by itself once the lamp has dropped in and landed." },
      { name: "theme", type: "\"light\" | \"dark\"", fallback: "\"dark\"", note: "A dim room with a warm bulb, or the same lamp in a daylit parchment room." },
      { name: "size", type: "number", fallback: "354", note: "The card's size in px at most. It shrinks to fit a narrow container, and the physics scales with it." },
      { name: "onToggle", type: "(on) => void", note: "Fired whenever the light turns on or off — by the switch, or by pulling the lamp." },
    ],
    files: [
      { name: "LampSwitch.tsx", lang: "tsx" },
      { name: "lamp-switch.css", lang: "css" },
    ],
    info: {
      paragraphs: [
        "A suspended pendant lamp drawn inside an architectural shadow box. The lamp hangs on a flexible cord governed by semi-implicit Euler integration: drag it sideways to set it swinging on a pendulum, or tug it down past the detent to click the pull-chain mechanism and toggle the light.",
        "The toggle switch at the base uses an SVG gooey filter: dragging the knob stretches a trailing drop that snaps with velocity projection. Turning it on runs a realistic bulb warm-up flicker sequence, illuminating the room with a radial beam and glowing ambient halo.",
      ],
    },
    origin: { label: "On,off" },
  },
  "joystick": {
    tagline: "A pixel-art arcade stick you can grab, push to the gate and let snap back.",
    blurb:
      "A real arcade stick, drawn a pixel at a time. Grab the ball and it follows your hand through an octagonal gate; let go and the return spring overshoots and settles. Four microswitches click as it crosses into each direction, the shaft knocks on the gate, and the spring twangs on release — all synthesised, with haptics on phones and rumble on a gamepad.",
    highlights: ["Rasterised every frame", "Octagonal gate", "Microswitch clicks", "Keys and gamepad"],
    usage: `import Joystick from "@/components/pinui/Joystick";

<Joystick theme="light" onSwitch={(direction, on) => console.log(direction, on)} />`,
    props: [
      { name: "pixel", type: "number", fallback: "8", note: "The size of one art pixel, in CSS pixels. It steps down by whole pixels to fit a narrow container." },
      { name: "sound", type: "boolean", fallback: "true", note: "Microswitch clicks, the gate's knock and the spring's twang, synthesised at play time." },
      { name: "theme", type: "\"light\" | \"dark\"", fallback: "\"light\"", note: "Arcade blue by day, navy at night. The stick itself is the same red ball in both." },
      { name: "autoFocus", type: "boolean", fallback: "false", note: "Take focus on mount, so the arrow keys and WASD drive it straight away." },
      { name: "onMove", type: "(x, y) => void", note: "Fired as the stick moves, with x and y in −1…1; +y is toward the player." },
      { name: "onSwitch", type: "(direction, on) => void", note: "Fired as each of the four microswitches makes and breaks — the events a game would read." },
    ],
    files: [
      { name: "Joystick.tsx", lang: "tsx" },
      { name: "joystick.css", lang: "css" },
    ],
    info: {
      paragraphs: [
        "Drag the red ball and the stick leans after it, tracking your hand on a stiff spring with a little mass; push it to the edge and it stops on an octagonal restrictor gate, flat sides facing the eight directions, with a knock and a nudge of the whole stick. Let go and the return spring throws it back past the centre and lets it settle. Focused, the arrow keys and WASD drive it, and a connected gamepad's stick or d-pad does too.",
        "Nothing here is a sprite. The plate, the shaft and the ball are rasterised every frame onto a 64 × 52 canvas — outlined, banded and dithered like hand-made pixel art — from the stick's real 3D tilt, so every angle stays crisp, and the canvas is then scaled up by whole pixels. Four microswitches make and break with a little hysteresis so they never chatter, each with its own click.",
      ],
    },
    origin: { label: "Joystick" },
  },
  "weather": {
    tagline: "A weather square that opens out into a five-day forecast.",
    blurb:
      "One card, two states. Tap the square and it springs open into a black shell with the forecast sliding out beside it; pick a day and the panel takes its colour while the temperature rolls to the new reading, digit by digit. Every dimension is a custom property, so a tap mid-flight retargets from wherever the card has got to.",
    highlights: ["Square to forecast", "Rolling odometer", "Recolours by day", "Light and dark"],
    usage: `import Weather from "@/components/pinui/Weather";

<Weather city="Los Angeles" theme="light" onSelect={(day) => console.log(day)} />`,
    props: [
      { name: "city", type: "string", fallback: "\"Los Angeles\"", note: "The city on the square, compact card." },
      { name: "forecastCity", type: "string", fallback: "\"Amsterdam\"", note: "The city once the card has opened into the forecast." },
      { name: "days", type: "WeatherDay[]", fallback: "Mon–Fri", note: "Day, condition, label, low and high. The first is shown on arrival." },
      { name: "defaultExpanded", type: "boolean", fallback: "false", note: "Start opened out rather than as the square." },
      { name: "theme", type: "\"light\" | \"dark\"", fallback: "\"light\"", note: "A black shell for a pale page, or a graphite one with a hairline edge for a dark page." },
      { name: "onSelect", type: "(day, index) => void", note: "Fired when a day is picked from the forecast." },
    ],
    files: [
      { name: "Weather.tsx", lang: "tsx" },
      { name: "weather.css", lang: "css" },
    ],
    info: {
      paragraphs: [
        "Shut, it is a yellow square: the condition, the temperature and the city. Tap it and the card widens into a black shell, the panel shrinks into its left side, and a dark five-day forecast slides out beside it, its rows arriving forty milliseconds apart. On a phone there is no room to go sideways, so the forecast stacks underneath and slides up instead — the same transitions with different numbers.",
        "Pick a day and the panel takes its colour — yellow for sun, pale blue for cloud, slate for rain — while the condition swaps through a blur and the temperature rolls. Each digit is a strip of 0 to 9 behind a clipping box, so a new reading only slides the strips, and a second pick mid-roll carries on from wherever they are. Everything is a CSS transition on custom properties, so nothing ever snaps back to start.",
      ],
    },
    origin: { label: "Weather-UI", href: "https://github.com/Rachit315/Weather-UI" },
  },
  "recorder": {
    tagline: "A voice recorder with a waveform that scrolls under the playhead.",
    blurb:
      "Record, pause, save, play back and scrub, on a dark card with a superellipse outline. The waveform is a fixed pool of bars driven by one frame loop, fading into progressive glass at both edges, and every key presses with real travel and a synthesised click. No microphone: the signal is generated, so it works anywhere.",
    highlights: ["Scrub by drag or scroll", "Hold to clear", "Rolling timer", "Light and dark"],
    usage: `import Recorder from "@/components/pinui/Recorder";

<Recorder size={360} theme="dark" onSave={(seconds) => console.log(seconds)} />`,
    props: [
      { name: "size", type: "number", fallback: "360", note: "How wide the card is drawn. It shrinks further to fit a small screen." },
      { name: "sound", type: "boolean", fallback: "true", note: "A tactile click on every press and a tick as you scrub, synthesised at play time." },
      { name: "autoFocus", type: "boolean", fallback: "false", note: "Take the keyboard on mount, so Space and S work straight away." },
      { name: "theme", type: "\"light\" | \"dark\"", fallback: "\"dark\"", note: "Graphite with white bars, or porcelain with graphite bars. The red key is the same in both." },
      { name: "onSave", type: "(seconds) => void", note: "Fired when a take is saved, with its length." },
    ],
    files: [
      { name: "Recorder.tsx", lang: "tsx" },
      { name: "recorder.css", lang: "css" },
    ],
    info: {
      paragraphs: [
        "The red key records, pauses and resumes; the side key stops and saves the take, which ripples through the waveform as it lands. On a saved take the red key plays it back, the bars ahead of the playhead dimmed, and the side key turns into hold-to-clear: a ring draws itself around it, and letting go early cancels. Drag the waveform, scroll over the card or use the arrow keys to scrub — Space and S work too.",
        "The waveform is one pool of bars that scroll under a fixed playhead, all drawn from a single frame loop, so nothing is made or thrown away while it runs. Each bar springs up as it is born, and the edges dissolve through six stacked backdrop blurs that grow stronger toward the rim. The timer's digits roll through a blur, the glyphs on the keys morph with a twist, and there is no microphone: the signal is generated speech-shaped noise, so the card works anywhere.",
      ],
    },
    origin: { label: "Recorder" },
  },
  "taxi": {
    tagline: "Hail a cab in one tap, and ride the whole trip on one card.",
    blurb:
      "One tap runs the ride: hailing, a driver found, the cab at the curb, the trip counting down, and a rating at the end. The corner glyph morphs point for point from a waving person to the cab to a check, gooey blobs burst off the panel at every milestone, and each beat has its own sound — the horn, the door, the engine.",
    highlights: ["Point-for-point morphs", "Gooey milestones", "A cue for every beat", "Light and dark"],
    usage: `import Taxi from "@/components/pinui/Taxi";

<Taxi width={300} theme="light" onRate={(stars) => console.log(stars)} />`,
    props: [
      { name: "width", type: "number", fallback: "300", note: "How wide the card is drawn. Everything on it scales with it." },
      { name: "sound", type: "boolean", fallback: "true", note: "The ride's cues: tap, horn, door, engine, ticks and the rest." },
      { name: "theme", type: "\"light\" | \"dark\"", fallback: "\"light\"", note: "The yellow cab by day, or at night: a dark card with the glyph and panel lit in cab yellow." },
      { name: "soundBase", type: "string", fallback: "\"/sounds/taxi\"", note: "Where the twelve .wav cues are served from." },
      { name: "onRate", type: "(stars) => void", note: "Fired with the stars given once the ride is rated." },
    ],
    files: [
      { name: "Taxi.tsx", lang: "tsx" },
      { name: "taxi.css", lang: "css" },
    ],
    info: {
      paragraphs: [
        "Tap Taxi! and the ride runs itself. The panel pinches in while it hails, liquid bumps travelling along its top edge and the pin pulsing; a driver is found and the person in the corner morphs into the cab, a track fills under the minutes counting down; the cab arrives with a horn and a hop; you get in, the door shuts and the engine starts, and the trip counts down to a check and five stars to rate it.",
        "The glyph is five shapes that morph pairwise, each sampled into a ring of two hundred points and rotated to line up with the last, so nothing twists on the way. Letters roll out and back in, changing only the ones that differ, and the gooey filter behind the blobs is only switched on while they move — it is the most expensive thing on the card to paint. Every beat has its own cue, from Kenney's interface sounds and Mixkit's horn, door and engine.",
      ],
      pin: "https://in.pinterest.com/pin/1056657131344553887/",
    },
    origin: { label: "Taxi" },
  },
  "chips": {
    tagline: "A selection list of 3D chips that press into the surface.",
    blurb:
      "Every chip is extruded: its lip is a hard shadow as deep as the chip travels, and a press drives it down by exactly that much while the lip shrinks to match, so it lands on its own edge instead of just shrinking. The selected chip stays pressed in, inverted, a pixel proud of the surface.",
    highlights: ["A real press, not a scale", "Light and dark", "Synthesised clicks", "Arrow-key navigation"],
    usage: `import Chips from "@/components/pinui/Chips";

<Chips corner={20} shadow={50} rows={2} theme="light" />`,
    props: [
      { name: "corner", type: "number", fallback: "20", note: "Chip radius, clamped to 0–40px." },
      { name: "shadow", type: "number", fallback: "50", note: "How far the cast shadow is thrown, 0–100." },
      { name: "rows", type: "2 | 3 | 4", fallback: "2", note: "Rows of four chips. Changing it drops the new set in." },
      { name: "theme", type: "\"light\" | \"dark\"", fallback: "\"light\"", note: "Paper chips, or graphite. The selected chip is the inverse in both." },
      { name: "sound", type: "boolean", fallback: "true", note: "Press, release, select and hover clicks, synthesised at play time." },
      { name: "defaultValue", type: "string | null", fallback: "\"start\"", note: "The chip selected on first render." },
      { name: "onChange", type: "(value) => void", note: "Fired with the selected chip's id, or null once it is deselected." },
    ],
    files: [
      { name: "Chips.tsx", lang: "tsx" },
      { name: "chips.css", lang: "css" },
    ],
    info: {
      paragraphs: [
        "Each chip is a little block with depth. Its lip is a hard shadow exactly as deep as the chip can travel, so pressing it drives the chip down onto its own edge while the lip shrinks to match — the soft ground shadow squashes with it. Hover lifts the chip a few pixels and tips its icon; letting go springs it back up with a pop.",
        "Selecting a chip leaves it pressed in and inverted; selecting it again lets it back up. Every click is synthesised — a noise transient through a bandpass for the plastic, and a pitched body that drops fast for the travel — so there is nothing to download, and no two clicks are quite the same. The component sizes itself off its own width, so the same chips work on a stage, in a sidebar or on a phone.",
      ],
    },
    origin: { label: "Chips" },
  },
  "otp-input": {
    tagline: "A one-time-code field made of eggs that crack on a wrong code.",
    blurb:
      "Each egg is two clipped copies of one shape, split along a single jagged line that is also the crack's stroke, so an egg always breaks exactly where it cracked. A right code makes the row hop; a wrong one is refused with a shake, the crack draws itself down every shell, and the halves hinge open and tumble away before coming back together, empty.",
    highlights: ["Crack, hinge and tumble", "Light and dark", "One-time-code autofill", "Your own verify"],
    usage: `import OtpInput from "@/components/pinui/OtpInput";

<OtpInput length={6} verify={(code) => check(code)} theme="light" />`,
    props: [
      { name: "length", type: "number", fallback: "6", note: "How many digits. A dash splits the row in half." },
      { name: "code", type: "string", fallback: "\"123456\"", note: "The code that passes, for demos. Ignored when verify is given." },
      { name: "verify", type: "(value) => boolean | Promise<boolean>", note: "Your own check, e.g. a request to your server." },
      { name: "theme", type: "\"light\" | \"dark\"", fallback: "\"light\"", note: "Pale eggs on white, or charcoal eggs on black." },
      { name: "hint", type: "ReactNode | false", fallback: "\"Enter 123456 to pass.\"", note: "The line under the row; false hides it." },
      { name: "autoFocus", type: "boolean", fallback: "false", note: "Take the keyboard as soon as it mounts." },
      { name: "caret", type: "boolean", fallback: "true", note: "A softly blinking caret in the egg the next digit goes into." },
      { name: "onSuccess", type: "(value) => void", note: "Fired once a full code has passed." },
    ],
    files: [
      { name: "OtpInput.tsx", lang: "tsx" },
      { name: "otp-input.css", lang: "css" },
    ],
    info: {
      paragraphs: [
        "Digits rise into the even eggs and drop into the odd ones, blurring in as they land, and the egg you are on is outlined. One invisible input owns the keyboard, so paste, backspace and the phone's one-time-code autofill all just work; the eggs only draw what it holds.",
        "A right code turns the row green and makes it hop, egg by egg. A wrong one is refused with a heavy shake. Then the crack draws itself down each shell, the shells quiver as it widens, hinge open along it, and break away along crossing diagonals before gravity takes them — and the row comes back together, empty, ready for another try. Pass verify to check the code against your own server.",
      ],
    },
    origin: { label: "Egg OTP" },
  },
  "add-member": {
    tagline: "Pick people for a project, and watch their faces fly into the stack.",
    blurb:
      "The header springs the list open. Each row's toggle fills with a gooey drop that turns its plus into a minus, and the face flies from the row into the stack above Add to Project. Every sequence writes its end state down once it has had its time, so a background tab can never leave the card half-open.",
    highlights: ["Gooey plus-to-minus", "Faces fly to the stack", "Paged list", "Light and dark"],
    usage: `import AddMember from "@/components/pinui/AddMember";

<AddMember corner={20} rows={4} theme="light" onAdd={(names) => invite(names)} />`,
    props: [
      { name: "corner", type: "number", fallback: "20", note: "Card radius, clamped to 0–40px. The blue shell adds 12 to it." },
      { name: "rows", type: "2 | 3 | 4", fallback: "4", note: "People per page. The pager turns the rest." },
      { name: "theme", type: "\"light\" | \"dark\"", fallback: "\"light\"", note: "The card and its type invert; the blue shell stays blue." },
      { name: "open", type: "boolean", fallback: "false", note: "Start expanded rather than as a single header." },
      { name: "members", type: "Member[]", fallback: "eight people", note: "Name, role, portrait, status and an optional ring." },
      { name: "onAdd", type: "(names) => void", note: "Fired with the chosen names when Add to Project is pressed." },
    ],
    files: [
      { name: "AddMember.tsx", lang: "tsx" },
      { name: "add-member.css", lang: "css" },
    ],
    info: {
      paragraphs: [
        "Shut, the card is a single header. Press it and the list springs open, its rows sliding in one after another. The toggle on each row is drawn through an SVG goo filter: choosing someone floods it with a drop that splits and merges back as the plus folds into a minus, and their face lifts off the row and arcs into the stack of chosen people.",
        "Add to Project confirms the lot — the stack hops, the button turns green with a tick and the count of people added — and then every row springs back to a plus and the bar folds away. The arrows and View All Members turn the list a page at a time, from the side you turned toward.",
      ],
    },
    origin: { label: "Add member" },
  },
  "session-list": {
    tagline: "A session broken into blocks, counting down in real time.",
    blurb:
      "One number drives the whole card. The live block, the time left on it, the playhead and every block's state are read back out of the seconds elapsed, so they cannot disagree — the clock lands on 00:00 on the same tick the playhead reaches the end of its block, and that is what hands over to the next one.",
    highlights: ["Real time by default", "Blocks scaled to length", "Keyboard driven", "Survives a background tab"],
    usage: `import SessionList from "@/components/pinui/SessionList";

<SessionList corner={32} rows={4} />`,
    props: [
      { name: "corner", type: "number", fallback: "40", note: "Card radius, clamped to 0–40px. The blocks take 30% of it." },
      { name: "rows", type: "2 | 3 | 4", fallback: "4", note: "How many blocks of the plan are listed. The string form, rows=\"4\", works too." },
      { name: "plan", type: "SessionBlock[]", fallback: "four blocks", note: "Your own session. Each block is as wide on the track as it is long." },
      { name: "speedControl", type: "boolean", fallback: "true", note: "The fast-forward buttons under the card." },
      { name: "onBlockChange", type: "(i, block) => void", note: "Fired when one block hands over to the next." },
    ],
    files: [
      { name: "SessionList.tsx", lang: "tsx" },
      { name: "session-list.css", lang: "css" },
    ],
    info: {
      paragraphs: [
        "A session is a run of blocks, and the card counts down through them. Each block is drawn as wide on the track as it is long, so the row reads as a timeline rather than as four tabs — Preparation takes the most room because it takes the most time.",
        "One number drives all of it. The live block, the time left on it, the playhead and every block's state are read back out of the seconds elapsed, so they cannot disagree: the clock lands on 00:00 on the same tick the playhead reaches the end of its block, and that is what hands over to the next one. Hover a block to peek at it without disturbing the session, click one to replay from there, or press the check to finish the live block early. Space pauses, the arrow keys step.",
        "The clock runs in real time by default, so the countdown never skips a number; the speed control fast-forwards the same model without lying about the time.",
      ],
    },
    origin: { label: "Progress" },
  },
  "balance-card": {
    tagline: "A counting balance, a liquid currency selector and a drawer that settles.",
    blurb:
      "The balance is held once, in USD. The figure on screen, the preset amounts and the toast are all derived from it through the current rate, so a currency swap can never leave two numbers disagreeing about what the account holds. The selector's blobs are two pills blurred into one by an SVG filter: the head snaps to the row and the tail trails after it.",
    highlights: ["Gooey selection list", "Counter that never skips", "Synthesised cues", "Pointer-tracked glow"],
    usage: `import BalanceCard from "@/components/pinui/BalanceCard";

<BalanceCard balance={3400089.23} currency="USD" />`,
    props: [
      { name: "balance", type: "number", fallback: "3400089.23", note: "Opening balance, always held in USD whatever is on display." },
      { name: "currency", type: "\"USD\" | \"EUR\" | \"GBP\" | \"INR\"", fallback: "\"USD\"", note: "Which currency the card opens on." },
      { name: "presets", type: "number[]", fallback: "[500, 1000, 5000, 25000]", note: "The four quick amounts, in USD." },
      { name: "sound", type: "boolean", fallback: "true", note: "Deposit and withdraw cues, synthesised at play time." },
      { name: "credit", type: "boolean", fallback: "true", note: "The credit line under the card, with the control that mutes the cues." },
      { name: "onSettle", type: "(change) => void", note: "Fired once a deposit or withdrawal has landed." },
    ],
    files: [
      { name: "BalanceCard.tsx", lang: "tsx" },
      { name: "balance-card.css", lang: "css" },
    ],
    info: {
      paragraphs: [
        "The balance is held once, in USD. The figure on screen, the four preset amounts and the toast are all derived from it through the current rate, so switching currency can never leave two numbers disagreeing about what the account holds.",
        "The currency list is the part worth stealing. Two white pills sit under the rows and are blurred into a single shape by an SVG filter; the head snaps to the row under the cursor while the tail lags behind, so the two stretch apart and pull back together like something liquid. Deposit and withdraw open the same drawer, and every cue — the till, the coins, the tick — is synthesised at play time, so the component ships no audio and fetches nothing.",
      ],
      pin: "https://in.pinterest.com/pin/1056657131344579045/",
    },
    origin: { label: "Balance-Card", href: "https://github.com/Rachit315/Balance-Card" },
  },
  "cart-card": {
    tagline: "A product card that is only a photo until you open it.",
    blurb:
      "Both growing regions are measured at their natural height and then sprung to it, so neither can be outgrown by its own content. The knob's transform is owned by the drag rather than by a spring, so the pointer is tracked exactly and nothing ever fights over the same property.",
    highlights: ["Measured, not hard-coded", "Drag, or arrow keys", "Gooey heart burst", "A cue for every beat"],
    usage: `import CartCard from "@/components/pinui/CartCard";

<CartCard title="Air Force 1 Low Supr…" brand="Nike" price={59} />`,
    props: [
      { name: "title", type: "string", fallback: "\"Air Force 1 Low Supr…\"", note: "Clipped to one line, so anything fits." },
      { name: "brand", type: "string", fallback: "\"Nike\"", note: "The line under the title." },
      { name: "price", type: "number", fallback: "59", note: "Unit price. The figure rolls to price × quantity." },
      { name: "image", type: "string", fallback: "\"/library/shoe.jpg\"", note: "Multiplied onto the tile, so a white backdrop melts away." },
      { name: "sound", type: "boolean", fallback: "true", note: "A synthesised cue for every interaction." },
      { name: "onConfirm", type: "(order) => void", note: "Fired once the slider is taken all the way across." },
    ],
    files: [
      { name: "CartCard.tsx", lang: "tsx" },
      { name: "cart-card.css", lang: "css" },
    ],
    info: {
      paragraphs: [
        "Shut, the card is only a photograph. Click the tile and the detail opens out of it: title, price, the bag, and a track you drag to confirm. Both growing regions are measured at their natural height and then sprung to it, so neither can ever be outgrown by its own content.",
        "The knob's transform belongs to the drag rather than to a spring, so the pointer is tracked exactly and nothing fights over the same property — and if dragging is not for you, the track takes Enter and the arrow keys. Take it past nine tenths and the order lands: the card drops back to its small shape and the confirmation arrives underneath it.",
      ],
    },
    origin: { label: "Cart" },
  },
};

function withDocs(entry: Entry): FullEntry {
  const docs = DOCS[entry.slug];
  if (!docs) throw new Error(`registry-docs: no docs for "${entry.slug}"`);
  return { ...entry, ...docs };
}

/** The whole library with its docs, newest first — for the install files. */
export const FULL_LIBRARY: FullEntry[] = LIBRARY.map(withDocs);

export const fullBySlug = (slug: string): FullEntry | undefined => FULL_LIBRARY.find((entry) => entry.slug === slug);
