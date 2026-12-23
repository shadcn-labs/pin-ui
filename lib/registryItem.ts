import "server-only";
import { FULL_LIBRARY, type FullEntry } from "@/components/library/registry-docs";
import { readLibrarySource } from "./source";

/**
 * A Pin UI component as a shadcn registry item.
 *
 * There is no CLI to publish: `npx shadcn@latest add <url>` takes any URL that
 * answers with this shape, so the install command is just a link to one of
 * these files. The contents come from `readLibrarySource`, the same function
 * the component page prints from, so what somebody installs is byte-for-byte
 * what is running on the stage.
 *
 * Schema: https://ui.shadcn.com/schema/registry-item.json
 */

/** Where an installed component lands in someone else's project. */
export const INSTALL_DIR = "components/pinui";

type RegistryFile = {
  path: string;
  content: string;
  type: "registry:component" | "registry:file";
  target: string;
};

export type RegistryItem = {
  $schema: string;
  name: string;
  type: "registry:component";
  title: string;
  description: string;
  dependencies: string[];
  files: RegistryFile[];
  /** Printed by the CLI once the files have landed. */
  docs: string;
};

/**
 * The notes worth reading after an install, per component.
 *
 * Both of these have bitten this project already: a component whose photograph
 * is missing renders an empty tile, and one asking for a face the host project
 * never loads falls back silently to the system sans. Saying so at install time
 * is cheaper than letting somebody find out by looking at it.
 */
/** The face each component is drawn in; the OTP field uses the system's own. */
const FACES: Record<string, string | null> = {
  "balance-card": "Inter Tight",
  chips: "Poppins (600, 700 and 800)",
  "chat-reactions": "Geist (400 and 500)",
  "edit-prompt": "Geist (400 and 500)",
  "code-stream": "Geist (400 and 500), with Geist Mono (400) for the code",
  "thinking-timeline": "Geist (400 and 500)",
  "ai-range-control": "Geist (400 and 500)",
  "image-loader": "Geist (400 and 500)",
  "otp-input": null,
  "add-member": "Plus Jakarta Sans",
  weather: "Inter Tight",
  recorder: "Roboto Mono (500)",
  taxi: "Inter (500 and 600) — after SF Pro, where the system has it",
  joystick: null,
  "liquid-tabs": "Inter (500 and 600)",
  "thermal-dial": "Manrope (500 and 800), with Inter for the hint — the site exposes Manrope as --font-manrope, and the stylesheet falls back to a face named \"Manrope\"",
  "lamp-switch": "Inter (300)",
  "chat-room": "Inter (400 and 500)",
  "dynamic-drop-zone": "Inter (400 to 600)",
  "swap-card": "Inter (400 and 500)",
  "calendar-card": "Inter (400 to 600)",
  "prompt-composer": "Inter (400 to 500), with Inter Tight (700) for the date on the event card",
  "progress-image": "Inter (500 and 600)",
  magnify: "Inter (700) for the letter, with Helvetica Neue for the micro-type (Arial where it is missing)",
  "task-card": "Inter (400 to 600)",
  "desk-computer": "the system UI face for its corners, with Arial drawn into the screen and the badges",
  "file-box": null,
  "liquid-voice": null,
  "selection-list": "Inter Tight (500)",
  "search-card": "Inter (400 to 600)",
  "theme-switch": null,
  "presence-cards": "Inter (300 to 700)",
  "sling-slider": "Inter (400) for the reading and the hint",
  "cover-drop": "Inter (500) for the label and the switch",
  "cloth-select": "Inter (400)",
  "boarding-pass":
    "Roboto Condensed (400, 500 and 700). The stylesheet reads --font-roboto-condensed when it is set, as next/font sets it, and otherwise falls back to a face named \"Roboto Condensed\" — load it either way, since the canvas the particles are sampled from prints in the same face",
  unfold: "the Minecraft typeface (from the typeface-minecraft package), which the stylesheet loads from /library/unfold/minecraft.woff2 and .woff",
  "reader-card":
    "Newsreader (variable, with its optical-size axis, and italic) for the titles and the reader, Times New Roman for the card's excerpt (Tinos where it is missing) and Inter for the small labels. The stylesheet reads --font-newsreader and --font-tinos when they are set, as next/font sets them, and otherwise falls back to faces named \"Newsreader\" and \"Tinos\"",
  "copy-paste-pad": "Inter (400 and 500) for the overlays, with Varela Round for the keycap legends (Arial Rounded where it is missing)",
};

function docsFor(entry: FullEntry): string {
  const face = entry.slug in FACES ? FACES[entry.slug] : "Inter";
  const lines = [
    `${entry.name} — ${entry.tagline}`,
    "",
    `The stylesheet sits next to the component and is imported by it, so keep the two together in ${INSTALL_DIR}/.`,
    "",
    face
      ? `It is drawn in ${face}. If your project does not already load that face it will fall back to your system sans and look noticeably different.`
      : "It is set in the system's own UI face, so there is no font to load.",
  ];

  if (entry.stageDark) {
    lines.push(
      "",
      'It comes in two themes: pass theme="dark" for the dark one, or wire the prop to your own theme switch.',
    );
  }

  if (entry.slug === "otp-input") {
    lines.push(
      "",
      "On a wrong code the eggs break and fall: the pieces travel about 130px to either side of the row and 110px below it. Give it that room, or it will spill into whatever sits around it — and inside a scrolling box, it will briefly make that box scroll.",
    );
  }

  if (entry.slug === "add-member") {
    lines.push(
      "",
      "The default people use portraits from randomuser.me. Pass your own `members` — name, role, portrait URL and status — before shipping it.",
    );
  }

  if (entry.slug === "taxi") {
    lines.push(
      "",
      "The ride's twelve sound cues are not part of this package: `soundBase` defaults to /sounds/taxi. Copy them from https://github.com/shadcn-labs/Pin-UI/tree/main/public/sounds/taxi into your own public folder (their licences and credits are in the same folder), or pass sound={false}. A missing cue just stays silent.",
    );
  }

  if (entry.slug === "recorder") {
    lines.push(
      "",
      "There is no microphone: the waveform is a generated, speech-shaped signal and playback is a silent replay of the take. Wire your own MediaRecorder to it if you need real audio. The keyboard shortcuts (Space, S, arrows) listen on the card, so they work once it has focus.",
    );
  }

  if (entry.slug === "chat-room") {
    lines.push(
      "",
      "The default faces are not part of this package: they point at /library/voice/*.webp. Pass your own `people` — id, name, portrait URL and whether they are speaking — or copy the portraits from https://github.com/shadcn-labs/Pin-UI/tree/main/public/library/voice into your own public folder.",
    );
  }

  if (entry.slug === "dynamic-drop-zone") {
    lines.push(
      "",
      "While it is mounted, a file dropped anywhere on the page outside the zone is kept from opening in the browser. The upload itself is a timed animation: read the files from `onDrop` and send them wherever they need to go.",
    );
  }

  if (entry.slug === "cart-card") {
    lines.push(
      "",
      "The photograph is not part of this package: `image` defaults to /library/shoe.jpg. Point it at your own product shot, or drop one at that path. It is multiplied onto the tile, so a plain white backdrop melts away on its own.",
    );
  }

  if (entry.slug === "copy-paste-pad") {
    lines.push(
      "",
      "It renders with three.js's WebGPU renderer (three 0.186 or newer — earlier WebGPU builds can leave a keycap on stale lighting after the theme changes), falling back to WebGL 2 on its own, and imports three when it mounts. Pass onThemeChange so ⌘V can change your theme. ⌘C and ⌘V are only taken while the pad is hovered or focused.",
    );
  }

  if (entry.slug === "desk-computer") {
    lines.push(
      "",
      "The drawing is not part of this package: it is ~480KB of SVG, fetched at mount from `src` (default /library/desk-computer.svg). Copy it from https://github.com/shadcn-labs/Pin-UI/tree/main/public/library/desk-computer.svg into your own public folder, or point `src` at wherever you serve it. desk-computer-engine.ts is everything it does and must sit beside the component. Its sounds are synthesised with Web Audio and only ever answer the visitor's own input; pass sound={false} to silence them. It was built with the Anatomy skill's kit (MIT, © 2026 Ryan): https://github.com/wheresryan22/anatomy",
    );
  }

  if (entry.slug === "file-box") {
    lines.push(
      "",
      "Its colours are registered as typed CSS custom properties (@property) so a theme change cross-fades; a browser without @property simply switches instantly. Pass fill to have it take its container's whole box, with the scene centred in the largest square that fits.",
    );
  }

  if (entry.slug === "liquid-voice") {
    lines.push(
      "",
      "The glass is drawn in WebGL 2; without it the component falls back to a CSS gradient and backdrop-filter glass on its own. There is no microphone: the waveform is generated. Wire onSend and onCancel to your own recorder if you need real audio. Pass fill to have the sky take its container's whole box.",
    );
  }

  if (entry.slug === "theme-switch") {
    lines.push(
      "",
      "theme-switch-engine.ts is every effect and must sit beside the component. The component switches its own scene; pass onThemeChange to switch your app's theme when the effect lands, and theme to keep the scene in step with your own switch (a change from outside lands at once). Every effect stays inside the component's box, so give it the room you want the rain and the fireworks to fill, or pass fill. Mark any extra control with data-pts-target and it takes the new theme as the flood reaches it. Diwali's sounds are synthesised with Web Audio and only play after a press; pass sound={false} to silence them. With reduced motion it switches at once.",
    );
  }

  if (entry.slug === "reader-card") {
    lines.push(
      "",
      "reader-card-glass.ts is the liquid glass and must sit beside the component. The full refraction is a backdrop-filter: url() SVG filter, which only Chromium renders; Safari and Firefox get a frosted glass with the same baked rim light on their own. The reader opens inside the scene rather than over your page, so give the scene the room you want the panel to take, or pass fill. If something floats over its foot, set --prc-inset-bottom on a parent to keep the panel above it. Its story is built in: swap the text in ReaderCard.tsx for your own, keeping the excerpt's first passage and the marked lines in step with the card's.",
    );
  }

  if (entry.slug === "search-card") {
    lines.push(
      "",
      "It listens for ⌘K / Ctrl K on the whole window while it is mounted; pass shortcut={false} if your app already uses that key. It keeps the room the open card needs — the bar rests in the middle of it and rises to the top as the card opens — so give it that height rather than overlaying it on content. A press outside closes it — anything marked data-keep-open (a theme switch, say) is left alone.",
    );
  }

  if (entry.slug === "cover-drop") {
    lines.push(
      "",
      "cover-drop-particles.ts is the particle engine and must sit beside the component. The default photos load from images.unsplash.com: pass your own `photos` before shipping it, and serve them with CORS headers — each cover is drawn into a canvas to be sampled, and a photo without them simply swaps in without the effect. While it is mounted, an image file dropped anywhere on the page outside the field is kept from opening in the tab.",
    );
  }

  if (entry.slug === "cloth-select") {
    lines.push(
      "",
      "cloth-select-engine.ts is the cloth simulation and its WebGL renderer, and must sit beside the component. The falling menu is a rasterised copy of the real one, painted from its computed styles, so restyle it in cloth-select.css and the cloth follows. Without WebGL, or with reduced motion, it opens and closes without the cloth.",
    );
  }

  if (entry.slug === "boarding-pass") {
    lines.push(
      "",
      "boarding-pass-tear.tsx, -layout.ts, -flight.ts and -sound.ts must sit beside the component. The flight is three.js, imported when the pass mounts so it is ready before the tear; its canvas is fixed to the viewport and appended to <body>, so the plane can fly over the whole page. The sound is synthesised with Web Audio and only answers the visitor's own gestures; pass sound={false} to silence it.",
    );
  }

  if (entry.slug === "unfold") {
    lines.push(
      "",
      "The font is not part of this package: copy minecraft.woff2 and minecraft.woff from https://github.com/shadcn-labs/Pin-UI/tree/main/public/library/unfold into public/library/unfold in your project, or change the @font-face at the top of unfold.css. Every unfold-*.ts file must sit beside Unfold.tsx. It needs @react-three/fiber and @react-three/drei. Built on unfold by Dakshi (MIT): https://github.com/Dksie09/unfold — a fan piece, not affiliated with Mojang or Microsoft.",
    );
  }

  if (entry.slug === "chat-reactions") {
    lines.push(
      "",
      "The mark beside the model's name is not part of this package: `logo` defaults to /library/grok.webp. Copy it from https://github.com/shadcn-labs/Pin-UI/tree/main/public/library/grok.webp, or point it at your own model's. The prompt and the answers are written into ChatReactions.tsx.",
    );
  }

  if (entry.slug === "image-loader") {
    lines.push(
      "",
      "The sample picture is not part of this package: pass your own `src`. It rests on the finished image: change `run` to generate it again, or pass `loop` to have it start again on its own.",
    );
  }

  if (entry.slug === "task-card") {
    lines.push(
      "",
      "The default assignees' portraits come from api.dicebear.com. Pass your own `people` — a name, an avatar URL and a background colour — before shipping it; without an avatar the initial shows.",
    );
  }

  if (entry.slug === "progress-image") {
    lines.push(
      "",
      "The default photograph is loaded from picsum.photos. Pass your own `src` before shipping it — and serve it with CORS headers: every look but Pixel reads the image's pixels, and a picture without them falls back to Pixel only.",
    );
  }

  return lines.join("\n");
}

export async function buildRegistryItem(entry: FullEntry): Promise<RegistryItem> {
  const files = await Promise.all(
    entry.files.map(async (file): Promise<RegistryFile> => {
      const target = `${INSTALL_DIR}/${file.name}`;
      return {
        path: target,
        target,
        /* only the .tsx is a component; the stylesheet is carried alongside it */
        type: file.lang === "tsx" ? "registry:component" : "registry:file",
        content: await readLibrarySource(entry.slug, file.name),
      };
    }),
  );

  return {
    $schema: "https://ui.shadcn.com/schema/registry-item.json",
    name: entry.slug,
    type: "registry:component",
    title: entry.name,
    description: entry.tagline,
    /* Motion, unless the component says otherwise */
    dependencies: entry.dependencies ?? ["motion"],
    files,
    docs: docsFor(entry),
  };
}

/** The whole shelf, for `/r/registry.json`. */
export async function buildRegistryIndex() {
  return {
    $schema: "https://ui.shadcn.com/schema/registry.json",
    name: "pin-ui",
    homepage: "https://pinui.xyz",
    items: await Promise.all(FULL_LIBRARY.map(buildRegistryItem)),
  };
}
