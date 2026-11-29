import { describe, expect, it } from "vitest";
import { documentTitle, HOME_TITLE } from "./documentTitle";

const names: Record<string, string> = { "json-formatter": "JSON Formatter" };
const lookup = (id: string) => names[id];

describe("documentTitle", () => {
  it("uses the app title on the home page", () => {
    expect(documentTitle({ name: "home" }, lookup)).toBe(HOME_TITLE);
  });

  it("puts the tool name first so it survives tab truncation", () => {
    expect(documentTitle({ name: "tool", toolId: "json-formatter" }, lookup)).toBe("JSON Formatter · DevBox");
  });

  it("flags unknown tools", () => {
    expect(documentTitle({ name: "tool", toolId: "nope" }, lookup)).toBe("Tool not found · DevBox");
  });
});
