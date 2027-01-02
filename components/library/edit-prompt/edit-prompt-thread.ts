"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export const INITIAL_PROMPT = "How do I say “Good morning” in Japanese?";

const THINK_MS = 900;
const WORD_MS = 34;

/** A stand-in model: short answers that change with the language asked for. */
const GREETINGS: Record<string, string> = {
  french: "“Bonjour.” It will carry you from breakfast to early evening.",
  german: "“Guten Morgen.” In the north you will hear “Moin” at any hour.",
  hindi: "“Suprabhat” (सुप्रभात). Among friends, “namaste” is far more common.",
  italian: "“Buongiorno.” It is good until the middle of the afternoon.",
  japanese: "“Ohayō gozaimasu” (おはようございます). With friends, “ohayō” is enough.",
  korean: "“Joeun achim” (좋은 아침). “Annyeonghaseyo” works at any hour.",
  spanish: "“Buenos días.” Switch to “buenas tardes” after lunch.",
};

export const answerFor = (prompt: string): string => {
  const p = prompt.toLowerCase();
  const lang = Object.keys(GREETINGS).find((l) => p.includes(l));
  return lang
    ? GREETINGS[lang]
    : "Happy to translate. Which language would you like it in?";
};

export interface Version {
  prompt: string;
  answer: string;
}
export interface Thread {
  versions: Version[];
  active: number;
  status: "idle" | "thinking" | "streaming" | "done";
  /** Words of the active answer on screen. */
  shown: number;
  /** How the active answer arrived: streamed fresh, or switched to from history. */
  arrival: "stream" | "swap";
}

const wordCount = (s: string) => s.split(" ").length;

/** One prompt with its edit history. Every edit becomes a new version, like any chat app. */
export const useThread = () => {
  const [thread, setThread] = useState<Thread>({
    active: 0,
    arrival: "stream",
    shown: 0,
    status: "idle",
    versions: [],
  });
  const timers = useRef<number[]>([]);

  const clearTimers = () => {
    for (const timer of timers.current) {
      clearTimeout(timer);
    }
    timers.current = [];
  };
  useEffect(() => clearTimers, []);

  const send = useCallback((prompt: string) => {
    clearTimers();
    const answer = answerFor(prompt);
    const total = wordCount(answer);
    setThread((t) => ({
      active: t.versions.length,
      arrival: "stream",
      shown: 0,
      status: "thinking",
      versions: [...t.versions, { answer, prompt }],
    }));
    timers.current.push(
      window.setTimeout(() => {
        let shown = 0;
        setThread((t) => ({ ...t, status: "streaming" }));
        const iv = window.setInterval(() => {
          shown += 1;
          const done = shown >= total;
          if (done) {
            clearInterval(iv);
          }
          setThread((t) => ({
            ...t,
            shown,
            status: done ? "done" : "streaming",
          }));
        }, WORD_MS);
        timers.current.push(iv);
      }, THINK_MS)
    );
  }, []);

  const select = useCallback((i: number) => {
    setThread((t) =>
      t.status !== "done" || i < 0 || i >= t.versions.length || i === t.active
        ? t
        : {
            ...t,
            active: i,
            arrival: "swap",
            shown: wordCount(t.versions[i].answer),
          }
    );
  }, []);

  return { select, send, thread };
};
