import { base64ToBytes, bytesToBase64 } from "./base64";
import type { KeyValueStorage } from "./theme";

/** Soft limit: URLs beyond this are likely to be truncated by chat apps and some servers. */
export const MAX_SHARE_STATE_LENGTH = 6000;

const STORAGE_PREFIX = "devbox:tool:";

/** Marks a share payload that is deflate-compressed. Not in the base64url alphabet, so it cannot clash. */
export const COMPRESSED_PREFIX = "~";
/** Refuse to inflate more than this, so a tiny hostile link cannot exhaust memory. */
export const MAX_INFLATED_BYTES = 5 * 1024 * 1024;

export const toolStorageKey = (toolId: string) => `${STORAGE_PREFIX}${toolId}`;

/** JSON -> UTF-8 -> base64url (no padding). Safe to put in a URL hash. */
export function encodeState(value: unknown): string {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  return bytesToBase64(bytes, { urlSafe: true, padding: false });
}

/** Inverse of `encodeState`. Returns undefined for anything malformed (never throws). */
export function decodeState(encoded: string): unknown {
  try {
    // Only the URL-safe alphabet without padding is ever produced by encodeState.
    if (!/^[A-Za-z0-9_-]+$/.test(encoded)) return undefined;
    const decoded = base64ToBytes(encoded);
    if (!decoded.ok) return undefined;
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(decoded.bytes));
  } catch {
    return undefined;
  }
}

async function pipeThrough(bytes: Uint8Array, stream: CompressionStream | DecompressionStream, limit: number) {
  const writer = stream.writable.getWriter();
  // Do not await: the readable side must be drained concurrently or large inputs deadlock.
  const written = writer.write(bytes as BufferSource).then(() => writer.close());
  // If we abort early the write rejects; that is expected, so it must not surface as unhandled.
  written.catch(() => undefined);
  const reader = stream.readable.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > limit) {
      await reader.cancel();
      throw new Error("Output too large");
    }
    chunks.push(value);
  }
  await written;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

/**
 * Like `encodeState`, but deflate-compresses (native `CompressionStream`, no dependency) when that
 * produces a shorter link. Large, repetitive input (JSON, logs, SQL) typically shrinks a lot.
 */
export async function encodeStateCompact(value: unknown): Promise<string> {
  const plain = encodeState(value);
  if (typeof CompressionStream === "undefined") return plain;
  try {
    const json = new TextEncoder().encode(JSON.stringify(value));
    const deflated = await pipeThrough(json, new CompressionStream("deflate-raw"), Number.MAX_SAFE_INTEGER);
    const compressed = COMPRESSED_PREFIX + bytesToBase64(deflated, { urlSafe: true, padding: false });
    return compressed.length < plain.length ? compressed : plain;
  } catch {
    return plain;
  }
}

/** Inverse of `encodeStateCompact`; also accepts plain `encodeState` output. Never throws. */
export async function decodeStateCompact(encoded: string): Promise<unknown> {
  if (!encoded.startsWith(COMPRESSED_PREFIX)) return decodeState(encoded);
  try {
    const body = encoded.slice(COMPRESSED_PREFIX.length);
    if (typeof DecompressionStream === "undefined" || !/^[A-Za-z0-9_-]+$/.test(body)) return undefined;
    const decoded = base64ToBytes(body);
    if (!decoded.ok) return undefined;
    const inflated = await pipeThrough(decoded.bytes, new DecompressionStream("deflate-raw"), MAX_INFLATED_BYTES);
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(inflated));
  } catch {
    return undefined;
  }
}

/** Loose runtime check that a decoded value looks like the tool's default state (same JSON kind). */
export function hasSameShape(value: unknown, template: unknown): boolean {
  const kind = (v: unknown) => (v === null ? "null" : Array.isArray(v) ? "array" : typeof v);
  if (kind(value) !== kind(template)) return false;
  if (kind(template) !== "object") return true;
  // Objects: every key of the template must exist with the same kind (extra keys are tolerated).
  const v = value as Record<string, unknown>;
  const t = template as Record<string, unknown>;
  return Object.keys(t).every((key) => key in v && kind(v[key]) === kind(t[key]));
}

export function loadToolState(storage: KeyValueStorage | undefined, toolId: string): unknown {
  try {
    const raw = storage?.getItem(toolStorageKey(toolId));
    return raw == null ? undefined : JSON.parse(raw);
  } catch {
    return undefined;
  }
}

export function saveToolState(storage: KeyValueStorage | undefined, toolId: string, value: unknown): void {
  try {
    storage?.setItem(toolStorageKey(toolId), JSON.stringify(value));
  } catch {
    // quota exceeded or storage blocked: persistence is best-effort
  }
}

/**
 * Pick the initial state for a tool: shared URL state wins, then the last saved input, then the default.
 * Anything with the wrong shape is ignored.
 */
export function resolveInitialState<T>(
  toolId: string,
  defaultValue: T,
  sharedState: string | undefined,
  storage: KeyValueStorage | undefined,
): T {
  // Compressed payloads need async inflation; `useToolState` applies them after mount.
  if (sharedState && !sharedState.startsWith(COMPRESSED_PREFIX)) {
    const shared = decodeState(sharedState);
    if (shared !== undefined && hasSameShape(shared, defaultValue)) return shared as T;
  }
  const saved = loadToolState(storage, toolId);
  if (saved !== undefined && hasSameShape(saved, defaultValue)) return saved as T;
  return defaultValue;
}
