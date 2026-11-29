import { describe, expect, it } from "vitest";
import {
  buildQueryString,
  jsonToQueryParams,
  parseQueryString,
  parseUrl,
  queryParamsToJson,
  reconstructUrl,
  type QueryParam,
} from "./logic";

describe("url-parser logic", () => {
  describe("parseUrl", () => {
    it("handles empty or blank input", () => {
      const res = parseUrl("   ");
      expect(res.valid).toBe(true);
      expect(res.href).toBe("");
      expect(res.queryParams).toEqual([]);
    });

    it("parses full URL with auth, port, query, and hash", () => {
      const input = "https://alice:secret@example.com:8080/api/v1/users?role=admin&active=true#section2";
      const res = parseUrl(input);

      expect(res.valid).toBe(true);
      expect(res.protocol).toBe("https:");
      expect(res.username).toBe("alice");
      expect(res.password).toBe("secret");
      expect(res.hostname).toBe("example.com");
      expect(res.port).toBe("8080");
      expect(res.host).toBe("example.com:8080");
      expect(res.pathname).toBe("/api/v1/users");
      expect(res.search).toBe("?role=admin&active=true");
      expect(res.hash).toBe("#section2");
      expect(res.origin).toBe("https://example.com:8080");
      expect(res.isRelative).toBe(false);

      expect(res.queryParams).toHaveLength(2);
      expect(res.queryParams[0].key).toBe("role");
      expect(res.queryParams[0].value).toBe("admin");
      expect(res.queryParams[1].key).toBe("active");
      expect(res.queryParams[1].value).toBe("true");
    });

    it("parses URL without scheme by inferring https", () => {
      const input = "sub.domain.org/path/resource?page=2&limit=50";
      const res = parseUrl(input);

      expect(res.valid).toBe(true);
      expect(res.protocol).toBe("https:");
      expect(res.hostname).toBe("sub.domain.org");
      expect(res.pathname).toBe("/path/resource");
      expect(res.queryParams).toHaveLength(2);
      expect(res.queryParams[0].key).toBe("page");
      expect(res.queryParams[0].value).toBe("2");
    });

    it("parses relative paths", () => {
      const input = "/dashboard/settings?theme=dark&tab=profile#security";
      const res = parseUrl(input);

      expect(res.valid).toBe(true);
      expect(res.isRelative).toBe(true);
      expect(res.pathname).toBe("/dashboard/settings");
      expect(res.search).toBe("?theme=dark&tab=profile");
      expect(res.hash).toBe("#security");
      expect(res.queryParams).toHaveLength(2);
      expect(res.queryParams[0].key).toBe("theme");
      expect(res.queryParams[0].value).toBe("dark");
    });

    it("parses standalone query strings", () => {
      const input = "?filter=active&sort=desc&tag=dev&tag=qa";
      const res = parseUrl(input);

      expect(res.valid).toBe(true);
      expect(res.isRelative).toBe(true);
      expect(res.search).toBe("?filter=active&sort=desc&tag=dev&tag=qa");
      expect(res.queryParams).toHaveLength(4);
      expect(res.queryParams[2].key).toBe("tag");
      expect(res.queryParams[2].value).toBe("dev");
      expect(res.queryParams[3].key).toBe("tag");
      expect(res.queryParams[3].value).toBe("qa");
    });
  });

  describe("parseQueryString & buildQueryString", () => {
    it("parses and round-trips query string", () => {
      const qs = "?foo=bar&baz=qux%20space&num=123";
      const params = parseQueryString(qs);

      expect(params).toHaveLength(3);
      expect(params[0].key).toBe("foo");
      expect(params[0].value).toBe("bar");
      expect(params[1].key).toBe("baz");
      expect(params[1].value).toBe("qux space");

      const built = buildQueryString(params, true);
      expect(built).toBe("?foo=bar&baz=qux+space&num=123");
    });

    it("filters out disabled parameters or empty keys", () => {
      const params: QueryParam[] = [
        { id: "1", key: "a", value: "1", enabled: true },
        { id: "2", key: "b", value: "2", enabled: false },
        { id: "3", key: "", value: "3", enabled: true },
        { id: "4", key: "c", value: "4", enabled: true },
      ];

      expect(buildQueryString(params, true)).toBe("?a=1&c=4");
      expect(buildQueryString(params, false)).toBe("a=1&c=4");
    });
  });

  describe("reconstructUrl", () => {
    it("rebuilds full URL with updated parameters", () => {
      const parsed = parseUrl("https://example.com/api?a=1");
      const updatedParams: QueryParam[] = [
        { id: "1", key: "a", value: "2", enabled: true },
        { id: "2", key: "b", value: "test", enabled: true },
      ];

      const rebuilt = reconstructUrl(parsed, updatedParams);
      expect(rebuilt).toBe("https://example.com/api?a=2&b=test");
    });

    it("rebuilds relative URL", () => {
      const parsed = parseUrl("/search?q=old#top");
      const updatedParams: QueryParam[] = [{ id: "1", key: "q", value: "new search", enabled: true }];

      const rebuilt = reconstructUrl(parsed, updatedParams);
      expect(rebuilt).toBe("/search?q=new+search#top");
    });
  });

  describe("Query String <-> JSON conversion", () => {
    it("converts query params to JSON object handling single and repeated keys", () => {
      const params: QueryParam[] = [
        { id: "1", key: "name", value: "Awdi", enabled: true },
        { id: "2", key: "category", value: "fintech", enabled: true },
        { id: "3", key: "tag", value: "devops", enabled: true },
        { id: "4", key: "tag", value: "cloud", enabled: true },
        { id: "5", key: "tag", value: "ai", enabled: true },
        { id: "6", key: "disabledKey", value: "skip", enabled: false },
      ];

      const jsonStr = queryParamsToJson(params);
      const obj = JSON.parse(jsonStr);

      expect(obj).toEqual({
        name: "Awdi",
        category: "fintech",
        tag: ["devops", "cloud", "ai"],
      });
    });

    it("parses valid JSON into query params", () => {
      const json = JSON.stringify({
        q: "vitest",
        page: 1,
        active: true,
        filters: ["open", "bug"],
      });

      const { params, error } = jsonToQueryParams(json);
      expect(error).toBeUndefined();
      expect(params).toHaveLength(5);
      expect(params[0]).toMatchObject({ key: "q", value: "vitest", enabled: true });
      expect(params[1]).toMatchObject({ key: "page", value: "1", enabled: true });
      expect(params[2]).toMatchObject({ key: "active", value: "true", enabled: true });
      expect(params[3]).toMatchObject({ key: "filters", value: "open", enabled: true });
      expect(params[4]).toMatchObject({ key: "filters", value: "bug", enabled: true });
    });

    it("returns error for invalid JSON or non-object", () => {
      const { error: err1 } = jsonToQueryParams("{ invalid: json ");
      expect(err1).toBeDefined();

      const { error: err2 } = jsonToQueryParams('["item1", "item2"]');
      expect(err2).toBe("JSON must be an object with key-value pairs");
    });
  });
});
