import { describe, expect, it } from "vitest";
import { applyBackup, clearAllLocalData, createBackup, parseBackup, type EnumerableStorage } from "./backup";

const memoryStorage = (initial: Record<string, string> = {}) => {
  const data: Record<string, string> = { ...initial };
  const storage: EnumerableStorage = {
    get length() {
      return Object.keys(data).length;
    },
    key: (i) => Object.keys(data)[i] ?? null,
    getItem: (k) => data[k] ?? null,
    setItem: (k, v) => void (data[k] = v),
    removeItem: (k) => void delete data[k],
  };
  return { storage, data };
};

const NOW = new Date("2026-11-29T10:00:00Z");

describe("createBackup", () => {
  it("captures favorites and theme, but not tool inputs", () => {
    const { storage } = memoryStorage({
      "devbox:favorites": '["base64","jwt-decoder"]',
      "devbox:theme": "dark",
      "devbox:tool:base64": '{"input":"secret"}',
    });
    const backup = createBackup(storage, NOW);
    expect(backup).toEqual({
      format: "devbox-backup",
      version: 1,
      exportedAt: "2026-11-29T10:00:00.000Z",
      favorites: ["base64", "jwt-decoder"],
      theme: "dark",
    });
    expect(JSON.stringify(backup)).not.toContain("secret");
  });

  it("falls back to defaults on empty or corrupt storage", () => {
    expect(createBackup(memoryStorage().storage, NOW)).toMatchObject({ favorites: [], theme: "system" });
    const corrupt = memoryStorage({ "devbox:favorites": "{not json", "devbox:theme": "purple" });
    expect(createBackup(corrupt.storage, NOW)).toMatchObject({ favorites: [], theme: "system" });
  });
});

describe("parseBackup", () => {
  it("round-trips a created backup", () => {
    const { storage } = memoryStorage({ "devbox:favorites": '["a"]', "devbox:theme": "light" });
    const result = parseBackup(JSON.stringify(createBackup(storage, NOW)));
    expect(result).toMatchObject({ ok: true, backup: { favorites: ["a"], theme: "light" } });
  });

  it("rejects non-JSON, foreign JSON and unknown versions", () => {
    expect(parseBackup("nope")).toEqual({ ok: false, error: "This file is not valid JSON." });
    expect(parseBackup("[]")).toMatchObject({ ok: false, error: "This is not a DevBox backup file." });
    expect(parseBackup("null")).toMatchObject({ ok: false });
    expect(parseBackup('{"format":"other"}')).toMatchObject({ ok: false });
    expect(parseBackup('{"format":"devbox-backup","version":99}')).toEqual({
      ok: false,
      error: "Unsupported backup version: 99.",
    });
  });

  it("sanitizes hostile field values", () => {
    const text = JSON.stringify({ format: "devbox-backup", version: 1, favorites: ["a", 5, "a", ""], theme: "x" });
    expect(parseBackup(text)).toMatchObject({ ok: true, backup: { favorites: ["a"], theme: "system" } });
  });
});

describe("applyBackup", () => {
  it("overwrites favorites and theme and leaves other keys alone", () => {
    const { storage, data } = memoryStorage({ "devbox:favorites": '["old"]', "devbox:recent": '["r"]' });
    applyBackup(storage, { format: "devbox-backup", version: 1, exportedAt: "", favorites: ["new"], theme: "dark" });
    expect(data["devbox:favorites"]).toBe('["new"]');
    expect(data["devbox:theme"]).toBe("dark");
    expect(data["devbox:recent"]).toBe('["r"]');
  });
});

describe("clearAllLocalData", () => {
  it("removes only devbox: keys", () => {
    const { storage, data } = memoryStorage({
      "devbox:favorites": "[]",
      "devbox:theme": "dark",
      "devbox:tool:base64": "{}",
      "other-app:key": "keep",
    });
    expect(clearAllLocalData(storage)).toBe(3);
    expect(data).toEqual({ "other-app:key": "keep" });
  });

  it("is a no-op on empty storage", () => {
    expect(clearAllLocalData(memoryStorage().storage)).toBe(0);
  });
});
