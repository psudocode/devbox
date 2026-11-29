import { readFileSync, existsSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const html = read("index.html");
const meta = (attr: string, key: string) =>
  html.match(new RegExp(`<meta ${attr}="${key}" content="([^"]*)"`))?.[1];

describe("share metadata (index.html)", () => {
  it("has Open Graph tags with absolute URLs", () => {
    expect(meta("property", "og:title")).toBeTruthy();
    expect(meta("property", "og:description")).toBeTruthy();
    expect(meta("property", "og:url")).toMatch(/^https:\/\/dev\.awdi\.my\.id\//);
    expect(meta("property", "og:image")).toBe("https://dev.awdi.my.id/og-image.png");
  });

  it("asks for a large Twitter card with an image", () => {
    expect(meta("name", "twitter:card")).toBe("summary_large_image");
    expect(meta("name", "twitter:image")).toBe("https://dev.awdi.my.id/og-image.png");
  });

  it("ships the share image it points to", () => {
    expect(existsSync(new URL("../public/og-image.png", import.meta.url))).toBe(true);
  });

  it("keeps CSP-safe: no inline scripts added to the page", () => {
    expect(html).not.toMatch(/<script(?![^>]*\bsrc=)[^>]*>/);
  });
});

describe("crawler files", () => {
  it("robots.txt allows crawling and points at the sitemap", () => {
    const robots = read("public/robots.txt");
    expect(robots).toMatch(/User-agent: \*/);
    expect(robots).toMatch(/Sitemap: https:\/\/dev\.awdi\.my\.id\/sitemap\.xml/);
  });

  it("sitemap lists the site root", () => {
    expect(read("public/sitemap.xml")).toContain("<loc>https://dev.awdi.my.id/</loc>");
  });
});
