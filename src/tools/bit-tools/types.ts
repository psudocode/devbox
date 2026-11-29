import { MAX_BITS } from "./logic";

export type Section = "twos" | "endian" | "flags";

export interface State {
  section: Section;
  // two's complement
  value: string;
  bits: string;
  // endianness
  bytesText: string;
  endianKind: "bytes" | "integer";
  endianSize: string;
  // bit flags
  flagValue: string;
  flagBits: string;
  flagDefs: string;
}

export const DEFAULTS: State = {
  section: "twos",
  value: "-1",
  bits: "8",
  bytesText: "12 34 56 78",
  endianKind: "bytes",
  endianSize: "4",
  flagValue: "5",
  flagBits: "8",
  flagDefs: "READ = 1\nWRITE = 2\nEXEC = 4\nHIDDEN = 8",
};

export const SECTIONS: { id: Section; label: string }[] = [
  { id: "twos", label: "Two's complement" },
  { id: "endian", label: "Endianness" },
  { id: "flags", label: "Bit flags" },
];

export const WIDTHS = ["8", "16", "32", "64", "128"];

export const parseWidth = (text: string, max = MAX_BITS): number | null => {
  const n = Number(text);
  return Number.isInteger(n) && n >= 1 && n <= max ? n : null;
};
