// Model catalogue for the range control.
// `levels` is the reasoning range each model exposes — the slider gets one stop per level.
// Edit freely: the control adapts to any number of levels (min 1).

export type Provider = "Workshop" | "OpenAI" | "Anthropic" | "xAI" | "Moonshot";

export interface Model {
  id: string;
  /** Short label shown in the trigger, e.g. "Opus 5.5" */
  name: string;
  provider: Provider;
  levels: string[];
  defaultLevel: number;
}

export const PROVIDER_LABEL: Record<Provider, string> = {
  Anthropic: "Claude",
  Workshop: "Santa's workshop",
  Moonshot: "Kimi",
  OpenAI: "ChatGPT",
  xAI: "Grok",
};

const STD = ["Low", "Medium", "High"];

export const MODELS: Model[] = [
  {
    defaultLevel: 1,
    id: "rudolph-1",
    levels: STD,
    name: "Rudolph 1",
    provider: "Workshop",
  },

  {
    defaultLevel: 2,
    id: "gpt-5",
    levels: ["Minimal", "Low", "Medium", "High"],
    name: "GPT-5",
    provider: "OpenAI",
  },
  {
    defaultLevel: 2,
    id: "gpt-5-mini",
    levels: ["Minimal", "Low", "Medium", "High"],
    name: "GPT-5 mini",
    provider: "OpenAI",
  },
  { defaultLevel: 1, id: "o3", levels: STD, name: "o3", provider: "OpenAI" },

  {
    defaultLevel: 1,
    id: "claude-opus-5-5",
    levels: ["Low", "Medium", "High", "Max"],
    name: "Opus 5.5",
    provider: "Anthropic",
  },
  {
    defaultLevel: 1,
    id: "claude-sonnet-5-5",
    levels: ["Low", "Medium", "High", "Max"],
    name: "Sonnet 5.5",
    provider: "Anthropic",
  },
  {
    defaultLevel: 0,
    id: "claude-haiku-5-5",
    levels: STD,
    name: "Haiku 5.5",
    provider: "Anthropic",
  },

  {
    defaultLevel: 1,
    id: "grok-4",
    levels: STD,
    name: "Grok 4",
    provider: "xAI",
  },
  {
    defaultLevel: 0,
    id: "grok-3-mini",
    levels: ["Low", "High"],
    name: "Grok 3 mini",
    provider: "xAI",
  },

  {
    defaultLevel: 1,
    id: "kimi-k2-thinking",
    levels: ["Low", "Medium", "High", "Max"],
    name: "K2 Thinking",
    provider: "Moonshot",
  },
  {
    defaultLevel: 1,
    id: "kimi-k2",
    levels: STD,
    name: "Kimi K2",
    provider: "Moonshot",
  },
];

export const PROVIDERS: Provider[] = [
  "Workshop",
  "OpenAI",
  "Anthropic",
  "xAI",
  "Moonshot",
];

// ───────── Level tones ─────────
// Effort reads as heat: neutral → cool → steady → warm → a different register entirely at Max.

export interface Tone {
  fill: string;
  text: string;
}

const TONES: Record<string, Tone> = {
  High: { fill: "#c27a1a", text: "#f5c078" },
  Low: { fill: "#4a76a8", text: "#a9cdf2" },
  Max: { fill: "#e60024", text: "#ff6a5e" },
  Medium: { fill: "#1f8a5b", text: "#86e0b5" },
  // Fill is overlaid by the Max gradient.
  Minimal: { fill: "#5d5d5d", text: "rgba(255,255,255,0.85)" },
};

export const isMax = (name: string) => name === "Max";

export const toneFor = (name: string): Tone => TONES[name] ?? TONES.Medium;

/** When switching models, keep the same level name if it exists, else keep the relative position. */
export const remapLevel = (from: Model, index: number, to: Model): number => {
  const name = from.levels[index];
  const same = to.levels.indexOf(name);
  if (same !== -1) {
    return same;
  }
  if (to.levels.length < 2) {
    return 0;
  }
  const frac = from.levels.length < 2 ? 0 : index / (from.levels.length - 1);
  return Math.round(frac * (to.levels.length - 1));
};
