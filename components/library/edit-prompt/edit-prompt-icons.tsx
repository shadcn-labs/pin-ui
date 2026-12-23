const base = {
  "aria-hidden": true,
  fill: "none",
  height: 16,
  stroke: "currentColor",
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  strokeWidth: 1.2,
  viewBox: "0 0 16 16",
  width: 16,
};

export const CopyIcon = () => (
  <svg {...base}>
    <path d="M6.667 5.333h6.666c.737 0 1.334.597 1.334 1.334v6.666c0 .737-.597 1.334-1.334 1.334H6.667a1.333 1.333 0 0 1-1.334-1.334V6.667c0-.737.597-1.334 1.334-1.334Z" />
    <path d="M2.667 10.667c-.734 0-1.334-.6-1.334-1.334V2.667c0-.734.6-1.334 1.334-1.334h6.666c.734 0 1.334.6 1.334 1.334" />
  </svg>
);

export const PencilIcon = () => (
  <svg {...base}>
    <path d="M2.328 12.657v1.01h1.01c.817 0 1.226 0 1.594-.153.367-.152.656-.441 1.234-1.02l6.576-6.575c.588-.588.883-.882.915-1.243a1.1 1.1 0 0 0 0-.18c-.032-.36-.327-.655-.915-1.243-.588-.588-.883-.883-1.244-.915a1.1 1.1 0 0 0-.179 0c-.361.032-.655.327-1.244.915L3.5 9.828c-.578.579-.867.868-1.02 1.235-.152.368-.152.776-.152 1.594Z" />
    <path d="m8.995 4.333 2.667 2.666" />
  </svg>
);

export const CheckIcon = () => (
  <svg {...base} strokeWidth={1.4}>
    <path d="m3.333 8.333 3 3 6.334-6.666" />
  </svg>
);

export const ChevronLeftIcon = () => (
  <svg {...base} strokeWidth={1.4}>
    <path d="M9.667 4 5.667 8l4 4" />
  </svg>
);

export const ChevronRightIcon = () => (
  <svg {...base} strokeWidth={1.4}>
    <path d="m6.333 4 4 4-4 4" />
  </svg>
);
