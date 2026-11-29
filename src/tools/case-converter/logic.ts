/**
 * Case conversion. Text is split into words first (on separators, camelCase boundaries and
 * letter/digit boundaries, keeping acronyms like "XMLHttp" as "XML" + "Http"), then joined in the target style.
 */
export type CaseStyle =
  | "camel"
  | "pascal"
  | "snake"
  | "constant"
  | "kebab"
  | "train"
  | "dot"
  | "path"
  | "title"
  | "sentence"
  | "lower"
  | "upper";

export const CASE_STYLES: { id: CaseStyle; label: string }[] = [
  { id: "camel", label: "camelCase" },
  { id: "pascal", label: "PascalCase" },
  { id: "snake", label: "snake_case" },
  { id: "constant", label: "CONSTANT_CASE" },
  { id: "kebab", label: "kebab-case" },
  { id: "train", label: "Train-Case" },
  { id: "dot", label: "dot.case" },
  { id: "path", label: "path/case" },
  { id: "title", label: "Title Case" },
  { id: "sentence", label: "Sentence case" },
  { id: "lower", label: "lower case" },
  { id: "upper", label: "UPPER CASE" },
];

const WORD = /\p{Lu}+(?=\p{Lu}\p{Ll})|\p{Lu}?\p{Ll}+|\p{Lu}+|\p{N}+/gu;

/** Split one line into words. Separators and punctuation are dropped. */
export function splitWords(line: string): string[] {
  return line.match(WORD) ?? [];
}

const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();

function joinWords(words: string[], style: CaseStyle): string {
  const lower = words.map((w) => w.toLowerCase());
  switch (style) {
    case "camel":
      return lower.map((w, i) => (i === 0 ? w : cap(w))).join("");
    case "pascal":
      return words.map(cap).join("");
    case "snake":
      return lower.join("_");
    case "constant":
      return lower.join("_").toUpperCase();
    case "kebab":
      return lower.join("-");
    case "train":
      return words.map(cap).join("-");
    case "dot":
      return lower.join(".");
    case "path":
      return lower.join("/");
    case "title":
      return words.map(cap).join(" ");
    case "sentence":
      return lower.map((w, i) => (i === 0 ? cap(w) : w)).join(" ");
    case "lower":
      return lower.join(" ");
    case "upper":
      return lower.join(" ").toUpperCase();
  }
}

/** Convert text to a case style. Each line is converted on its own, so lists of identifiers keep their shape. */
export function convertCase(text: string, style: CaseStyle): string {
  return text
    .split("\n")
    .map((line) => joinWords(splitWords(line), style))
    .join("\n");
}
