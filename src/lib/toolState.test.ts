import { describe, expect, it } from "vitest";
import type { KeyValueStorage } from "./theme";
import {
  MAX_INFLATED_BYTES,
  MAX_SHARE_STATE_LENGTH,
  decodeState,
  decodeStateCompact,
  encodeStateCompact,
  encodeState,
  hasSameShape,
  loadToolState,
  resolveInitialState,
  saveToolState,
  toolStorageKey,
} from "./toolState";

const memoryStorage = (initial: Record<string, string> = {}): KeyValueStorage => {
  const data = { ...initial };
  return { getItem: (k) => data[k] ?? null, setItem: (k, v) => void (data[k] = v) };
};

describe("encodeState / decodeState", () => {
  it("round-trips JSON values", () => {
    for (const value of [{ input: "hello", n: 1 }, [1, "a"], "text", 42, null, true]) {
      expect(decodeState(encodeState(value))).toEqual(value);
    }
  });

  it("round-trips unicode and emoji", () => {
    const value = { input: "héllo wörld — 日本語 🐙" };
    expect(decodeState(encodeState(value))).toEqual(value);
  });

  it("produces URL-safe output without padding", () => {
    const encoded = encodeState({ input: "??>>~~ subjects?_=/+" });
    expect(encoded).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it("handles large payloads", () => {
    const value = { input: "x".repeat(200_000) };
    expect(decodeState(encodeState(value))).toEqual(value);
  });

  it("returns undefined for malformed input instead of throwing", () => {
    expect(decodeState("")).toBeUndefined();
    expect(decodeState("not base64!")).toBeUndefined();
    expect(decodeState("AAAA")).toBeUndefined(); // valid base64, not JSON
    expect(decodeState("/+/+")).toBeUndefined(); // standard-alphabet chars are not accepted
    expect(decodeState("%%%")).toBeUndefined();
  });
});

describe("hasSameShape", () => {
  it("compares JSON kinds", () => {
    expect(hasSameShape("a", "")).toBe(true);
    expect(hasSameShape(1, "")).toBe(false);
    expect(hasSameShape(null, {})).toBe(false);
    expect(hasSameShape([], {})).toBe(false);
    expect(hasSameShape([], [])).toBe(true);
  });

  it("requires template keys on objects, tolerates extras", () => {
    const template = { input: "", indent: 2 };
    expect(hasSameShape({ input: "x", indent: 4 }, template)).toBe(true);
    expect(hasSameShape({ input: "x", indent: 4, extra: true }, template)).toBe(true);
    expect(hasSameShape({ input: "x" }, template)).toBe(false);
    expect(hasSameShape({ input: "x", indent: "4" }, template)).toBe(false);
  });
});

describe("tool storage", () => {
  it("saves and loads per tool id", () => {
    const storage = memoryStorage();
    saveToolState(storage, "a", { input: "1" });
    saveToolState(storage, "b", { input: "2" });
    expect(loadToolState(storage, "a")).toEqual({ input: "1" });
    expect(loadToolState(storage, "b")).toEqual({ input: "2" });
    expect(loadToolState(storage, "c")).toBeUndefined();
  });

  it("ignores corrupt JSON and missing storage", () => {
    expect(loadToolState(memoryStorage({ [toolStorageKey("a")]: "{oops" }), "a")).toBeUndefined();
    expect(loadToolState(undefined, "a")).toBeUndefined();
    expect(() => saveToolState(undefined, "a", 1)).not.toThrow();
  });
});

describe("resolveInitialState", () => {
  const defaults = { input: "" };

  it("prefers shared state, then saved state, then defaults", () => {
    const storage = memoryStorage();
    saveToolState(storage, "t", { input: "saved" });
    const shared = encodeState({ input: "shared" });

    expect(resolveInitialState("t", defaults, shared, storage)).toEqual({ input: "shared" });
    expect(resolveInitialState("t", defaults, undefined, storage)).toEqual({ input: "saved" });
    expect(resolveInitialState("t", defaults, undefined, memoryStorage())).toEqual(defaults);
  });

  it("ignores shared or saved state with the wrong shape", () => {
    const storage = memoryStorage();
    saveToolState(storage, "t", "wrong");
    expect(resolveInitialState("t", defaults, encodeState([1, 2]), storage)).toEqual(defaults);
    expect(resolveInitialState("t", defaults, "garbage!!", storage)).toEqual(defaults);
  });
});

describe("encodeStateCompact / decodeStateCompact", () => {
  const big = { input: JSON.stringify(Array.from({ length: 400 }, (_, i) => ({ id: i, name: "item", tags: ["a", "b"] }))) };

  it("shrinks large repetitive input far below the plain encoding", async () => {
    const compact = await encodeStateCompact(big);
    expect(compact.startsWith("~")).toBe(true);
    expect(encodeState(big).length).toBeGreaterThan(MAX_SHARE_STATE_LENGTH);
    expect(compact.length).toBeLessThan(MAX_SHARE_STATE_LENGTH);
    expect(await decodeStateCompact(compact)).toEqual(big);
  });

  it("keeps the plain encoding when compression does not help", async () => {
    const small = { input: "hi" };
    expect(await encodeStateCompact(small)).toBe(encodeState(small));
  });

  it("decodes plain payloads and round-trips unicode", async () => {
    expect(await decodeStateCompact(encodeState({ a: 1 }))).toEqual({ a: 1 });
    const value = { input: "日本語 🐙 ".repeat(200) };
    expect(await decodeStateCompact(await encodeStateCompact(value))).toEqual(value);
  });

  it("returns undefined for malformed or hostile payloads", async () => {
    expect(await decodeStateCompact("~")).toBeUndefined();
    expect(await decodeStateCompact("~!!!")).toBeUndefined();
    expect(await decodeStateCompact("~AAAA")).toBeUndefined();
    expect(await decodeStateCompact("%%%")).toBeUndefined();
  });

  it("refuses payloads that inflate beyond the cap", async () => {
    const bomb = { input: "a".repeat(MAX_INFLATED_BYTES + 1024) };
    expect(await decodeStateCompact(await encodeStateCompact(bomb))).toBeUndefined();
  });

  it("resolveInitialState skips compressed payloads (applied async by the hook)", () => {
    expect(resolveInitialState("t", { input: "d" }, "~abc", memoryStorage())).toEqual({ input: "d" });
  });
});
