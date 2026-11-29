import {
  bytesToText,
  decryptOpenSsl,
  decryptRaw,
  decryptWithPassword,
  encryptOpenSsl,
  encryptRaw,
  encryptWithPassword,
  IV_LENGTH,
  randomBytes,
  textToBytes,
  type ByteFormat,
} from "./logic";
import type { Outcome, State } from "./types";

export const toUtf8OrHex = (bytes: Uint8Array): Outcome => {
  try {
    return { ok: true, text: new TextDecoder("utf-8", { fatal: true }).decode(bytes) };
  } catch {
    return { ok: true, text: bytesToText(bytes, "hex"), note: "The decrypted bytes are not UTF-8 text, so they are shown as hex." };
  }
};

export async function compute(s: State): Promise<Outcome | null> {
  if (s.input === "") return null;
  const encrypting = s.direction === "encrypt";
  const iterations = Number(s.iterations);
  const plaintext = new TextEncoder().encode(s.input);

  // Ciphertext is read from text in the chosen format; for encryption it is written in that format.
  const readCiphertext = () => textToBytes(s.input, s.outFormat, "encrypted text");

  if (s.scheme === "password") {
    if (encrypting) {
      const r = await encryptWithPassword(s.password, plaintext, { mode: s.cipher, keyBits: s.keyBits, iterations });
      return r.ok ? { ok: true, text: bytesToText(r.bytes, s.outFormat) } : r;
    }
    const data = readCiphertext();
    if (!data.ok) return data;
    const r = await decryptWithPassword(s.password, data.bytes);
    return r.ok ? toUtf8OrHex(r.bytes) : r;
  }

  if (s.scheme === "openssl") {
    const options = { keyBits: s.keyBits, iterations };
    if (encrypting) {
      const r = await encryptOpenSsl(s.password, plaintext, options);
      return r.ok ? { ok: true, text: bytesToText(r.bytes, s.outFormat) } : r;
    }
    const data = readCiphertext();
    if (!data.ok) return data;
    const r = await decryptOpenSsl(s.password, data.bytes, options);
    return r.ok ? toUtf8OrHex(r.bytes) : r;
  }

  // raw key
  const keyFormat: ByteFormat = s.outFormat === "hex" ? "hex" : "base64";
  const key = textToBytes(s.key, keyFormat, "key");
  if (!key.ok) return key;
  const ivLength = IV_LENGTH[s.cipher];
  if (encrypting) {
    let iv: Uint8Array;
    if (s.iv.trim() === "") iv = randomBytes(ivLength);
    else {
      const parsed = textToBytes(s.iv, keyFormat, "IV");
      if (!parsed.ok) return parsed;
      iv = parsed.bytes;
    }
    const r = await encryptRaw({ mode: s.cipher, key: key.bytes, iv, plaintext });
    if (!r.ok) return r;
    const out = s.prependIv ? new Uint8Array([...iv, ...r.bytes]) : r.bytes;
    return { ok: true, text: bytesToText(out, s.outFormat), note: s.iv.trim() === "" ? `A random ${ivLength}-byte IV was used and ${s.prependIv ? "put in front of the output" : "NOT included: copy it from below"}.` : undefined };
  }
  const data = readCiphertext();
  if (!data.ok) return data;
  let iv: Uint8Array;
  let body = data.bytes;
  if (s.prependIv) {
    iv = body.subarray(0, ivLength);
    body = body.subarray(ivLength);
    if (iv.length < ivLength) return { ok: false, error: `Expected a ${ivLength}-byte IV in front of the data; there is not enough data.` };
  } else {
    const parsed = textToBytes(s.iv, keyFormat, "IV");
    if (!parsed.ok) return parsed;
    iv = parsed.bytes;
  }
  const r = await decryptRaw({ mode: s.cipher, key: key.bytes, iv, ciphertext: body });
  return r.ok ? toUtf8OrHex(r.bytes) : r;
}
