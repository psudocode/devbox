import { describe, expect, it } from "vitest";
import { CASE_STYLES, convertCase, splitWords, type CaseStyle } from "./logic";

describe("splitWords", () => {
  it("splits on separators, camelCase and digits", () => {
    expect(splitWords("hello_world-foo bar.baz/qux")).toEqual(["hello", "world", "foo", "bar", "baz", "qux"]);
    expect(splitWords("helloWorldFoo")).toEqual(["hello", "World", "Foo"]);
    expect(splitWords("version2Beta")).toEqual(["version", "2", "Beta"]);
  });

  it("keeps acronyms together", () => {
    expect(splitWords("parseXMLHttpRequest")).toEqual(["parse", "XML", "Http", "Request"]);
    expect(splitWords("USER_ID")).toEqual(["USER", "ID"]);
  });

  it("handles unicode letters and empty input", () => {
    expect(splitWords("café_olé")).toEqual(["café", "olé"]);
    expect(splitWords("  --  ")).toEqual([]);
    expect(splitWords("")).toEqual([]);
  });
});

describe("convertCase", () => {
  const expected: Record<CaseStyle, string> = {
    camel: "parseXmlHttpRequest",
    pascal: "ParseXmlHttpRequest",
    snake: "parse_xml_http_request",
    constant: "PARSE_XML_HTTP_REQUEST",
    kebab: "parse-xml-http-request",
    train: "Parse-Xml-Http-Request",
    dot: "parse.xml.http.request",
    path: "parse/xml/http/request",
    title: "Parse Xml Http Request",
    sentence: "Parse xml http request",
    lower: "parse xml http request",
    upper: "PARSE XML HTTP REQUEST",
  };

  it.each(CASE_STYLES.map((s) => s.id))("converts to %s", (style) => {
    expect(convertCase("parseXMLHttpRequest", style)).toBe(expected[style]);
    expect(convertCase("parse_xml-http request", style)).toBe(expected[style]);
  });

  it("converts each line separately", () => {
    expect(convertCase("user_name\n\nEmailAddress", "camel")).toBe("userName\n\nemailAddress");
  });

  it("returns empty text for empty input", () => {
    expect(convertCase("", "snake")).toBe("");
  });
});
