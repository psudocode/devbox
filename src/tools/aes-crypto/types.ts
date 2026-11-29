import { DEFAULT_ITERATIONS, type ByteFormat, type KeyBits, type Mode } from "./logic";

export type Direction = "encrypt" | "decrypt";
export type Scheme = "password" | "openssl" | "raw";

export interface State {
  direction: Direction;
  scheme: Scheme;
  cipher: Mode;
  keyBits: KeyBits;
  iterations: string;
  password: string;
  input: string;
  outFormat: ByteFormat;
  key: string;
  iv: string;
  prependIv: boolean;
}

export const DEFAULTS: State = {
  direction: "encrypt",
  scheme: "password",
  cipher: "gcm",
  keyBits: 256,
  iterations: String(DEFAULT_ITERATIONS),
  password: "",
  input: "",
  outFormat: "base64",
  key: "",
  iv: "",
  prependIv: true,
};

export type Outcome = { ok: true; text: string; note?: string } | { ok: false; error: string };
