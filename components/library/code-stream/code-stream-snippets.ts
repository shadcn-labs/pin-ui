export type Lang = "cpp" | "python" | "ts";

export interface Snippet {
  lang: Lang;
  label: string;
  code: string;
}

const SUM_CPP: Snippet = {
  code: `#include <iostream>
using namespace std;

int main() {
    int a, b, sum;

    cout << "Enter two integers: ";
    cin >> a >> b;

    sum = a + b;

    cout << "Sum = " << sum;

    return 0;
}`,
  label: "C++",
  lang: "cpp",
};

const TREE_CPP: Snippet = {
  code: `#include <iostream>
#include <string>
using namespace std;

int main() {
    const int rows = 6;

    // Every row is two stars wider than the last
    for (int i = 1; i <= rows; i++) {
        cout << string(rows - i, ' ');
        cout << string(2 * i - 1, '*') << endl;
    }

    cout << string(rows - 1, ' ') << '|';
}`,
  label: "C++",
  lang: "cpp",
};

const REVERSE_PY: Snippet = {
  code: `def reverse_string(text: str) -> str:
    # Slice with a step of -1 walks the string backwards
    return text[::-1]


if __name__ == "__main__":
    word = input("Enter a word: ")
    print("Reversed:", reverse_string(word))`,
  label: "Python",
  lang: "python",
};

const FIB_TS: Snippet = {
  code: `function fibonacci(n: number): number[] {
  const seq = [0, 1];

  for (let i = 2; i < n; i++) {
    seq.push(seq[i - 1] + seq[i - 2]);
  }

  return seq.slice(0, n);
}

console.log(fibonacci(10));`,
  label: "TypeScript",
  lang: "ts",
};

export const DEFAULT_PROMPT = "Code to print a Christmas tree";

export const SUGGESTIONS = [
  DEFAULT_PROMPT,
  "Code to find the sum of 2 integers",
  "Reverse a string in Python",
  "Fibonacci sequence in TypeScript",
];

export const pickSnippet = (prompt: string): Snippet => {
  const p = prompt.toLowerCase();
  if (/revers|palindrom|python/.test(p)) {
    return REVERSE_PY;
  }
  if (/fib|sequence|typescript|\bts\b|javascript/.test(p)) {
    return FIB_TS;
  }
  if (/\bsum\b|integer/.test(p)) {
    return SUM_CPP;
  }
  return TREE_CPP;
};

/* ───────────── Tokenizer ───────────── */

export type TokenKind =
  | "kw"
  | "type"
  | "str"
  | "num"
  | "com"
  | "pre"
  | "fn"
  | "punc"
  | "plain";

export interface Token {
  text: string;
  kind: TokenKind;
}

const KEYWORDS: Record<Lang, string[]> = {
  cpp: [
    "using",
    "namespace",
    "return",
    "if",
    "else",
    "for",
    "while",
    "const",
    "auto",
  ],
  python: [
    "def",
    "return",
    "if",
    "else",
    "for",
    "in",
    "import",
    "from",
    "print",
    "and",
    "or",
    "not",
  ],
  ts: ["function", "const", "let", "for", "return", "if", "else", "new", "of"],
};

const TYPES: Record<Lang, string[]> = {
  cpp: ["int", "float", "double", "char", "bool", "void", "std", "string"],
  python: ["str", "int", "float", "list", "dict"],
  ts: ["number", "string", "boolean", "void"],
};

export const tokenize = (code: string, lang: Lang): Token[] => {
  const kw = new Set(KEYWORDS[lang]);
  const ty = new Set(TYPES[lang]);
  const rules: [RegExp, TokenKind | "word"][] = [
    [lang === "cpp" ? /#\w+[^\n]*/y : /(?!)/y, "pre"],
    [lang === "python" ? /#[^\n]*/y : /\/\/[^\n]*/y, "com"],
    [/"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/y, "str"],
    [/\b\d+(?:\.\d+)?\b/y, "num"],
    [/[A-Za-z_]\w*(?=\s*\()/y, "fn"],
    [/[A-Za-z_]\w*/y, "word"],
    [/[{}()[\];,.:<>=+\-*/!&|]+/y, "punc"],
    [/\s+/y, "plain"],
    [/./y, "plain"],
  ];

  const out: Token[] = [];
  let i = 0;
  while (i < code.length) {
    let matched = false;
    for (const [re, kind] of rules) {
      re.lastIndex = i;
      const m = re.exec(code);
      if (!m || m[0].length === 0) {
        continue;
      }
      const [text] = m;
      let k: TokenKind;
      if (kind === "word") {
        k = "plain";
        if (kw.has(text)) {
          k = "kw";
        } else if (ty.has(text)) {
          k = "type";
        }
      } else if (kind === "fn") {
        k = kw.has(text) ? "kw" : "fn";
      } else {
        k = kind;
      }
      const last = out.at(-1);
      if (last && last.kind === k) {
        last.text += text;
      } else {
        out.push({ kind: k, text });
      }
      i += text.length;
      matched = true;
      break;
    }
    if (!matched) {
      i += 1;
    }
  }
  return out;
};

/* ───────────── Stream chunks ─────────────
   Real model output arrives in uneven bursts of a few characters,
   with a breath at the end of each line. We pre-plan the bursts so
   rendering is a pure function of "how many chunks are revealed". */

export interface Piece {
  text: string;
  kind: TokenKind;
}
export interface Chunk {
  pieces: Piece[];
  wait: number;
  lineAfter: number;
}

export const planChunks = (tokens: Token[]): Chunk[] => {
  const chars: { c: string; kind: TokenKind }[] = [];
  for (const t of tokens) {
    for (const c of t.text) {
      chars.push({ c, kind: t.kind });
    }
  }

  const group = (slice: typeof chars): Piece[] => {
    const pieces: Piece[] = [];
    for (const { c, kind } of slice) {
      const last = pieces.at(-1);
      if (last && last.kind === kind) {
        last.text += c;
      } else {
        pieces.push({ kind, text: c });
      }
    }
    return pieces;
  };

  const chunks: Chunk[] = [];
  let line = 0;
  let i = 0;
  while (i < chars.length) {
    if (chars[i].c === "\n") {
      // A newline carries the next line's indentation with it, so the
      // caret jumps straight to where the next token will land.
      let j = i + 1;
      while (j < chars.length && chars[j].c === " ") {
        j += 1;
      }
      line += 1;
      const blank = chars[j]?.c === "\n";
      chunks.push({
        lineAfter: line,
        pieces: group(chars.slice(i, j)),
        wait: blank ? 30 : 60 + Math.random() * 50,
      });
      i = j;
      continue;
    }
    const size = 1 + Math.floor(Math.random() * 4);
    let j = i;
    while (j < chars.length && j - i < size && chars[j].c !== "\n") {
      j += 1;
    }
    chunks.push({
      lineAfter: line,
      pieces: group(chars.slice(i, j)),
      wait: 12 + Math.random() * 22,
    });
    i = j;
  }
  return chunks;
};
