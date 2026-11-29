export interface QueryParam {
  id: string;
  key: string;
  value: string;
  enabled: boolean;
}

export interface ParsedUrl {
  valid: boolean;
  error?: string;
  href: string;
  protocol: string;
  username: string;
  password: string;
  host: string;
  hostname: string;
  port: string;
  pathname: string;
  search: string;
  hash: string;
  origin: string;
  isRelative: boolean;
  isSchemeless: boolean;
  queryParams: QueryParam[];
}

export function makeParamId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `qp_${Math.random().toString(36).slice(2, 11)}`;
}

/**
 * Parse a query string like "?foo=bar&baz=qux" or "foo=bar" into QueryParam array.
 */
export function parseQueryString(search: string): QueryParam[] {
  const clean = search.startsWith("?") ? search.slice(1) : search;
  if (!clean.trim()) return [];

  const params: QueryParam[] = [];
  const searchParams = new URLSearchParams(clean);
  searchParams.forEach((value, key) => {
    params.push({
      id: makeParamId(),
      key,
      value,
      enabled: true,
    });
  });
  return params;
}

/**
 * Build a query string from query parameters.
 * Only enabled parameters with non-empty key are included.
 */
export function buildQueryString(params: QueryParam[], includeQuestionMark = true): string {
  const searchParams = new URLSearchParams();
  for (const p of params) {
    if (p.enabled && p.key) {
      searchParams.append(p.key, p.value);
    }
  }
  const str = searchParams.toString();
  if (!str) return "";
  return includeQuestionMark ? `?${str}` : str;
}

/**
 * Parse an arbitrary URL or URL-like string.
 * Handles full URLs, schemeless URLs (e.g. "api.example.com/v1?q=1"),
 * relative paths ("/foo/bar?baz=1"), and standalone query strings ("?a=1&b=2").
 */
export function parseUrl(rawInput: string): ParsedUrl {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      valid: true,
      href: "",
      protocol: "",
      username: "",
      password: "",
      host: "",
      hostname: "",
      port: "",
      pathname: "",
      search: "",
      hash: "",
      origin: "",
      isRelative: false,
      isSchemeless: false,
      queryParams: [],
    };
  }

  // Check if it's purely a query string
  if (trimmed.startsWith("?") || (!trimmed.includes("/") && trimmed.includes("=") && !trimmed.includes("://"))) {
    const qParams = parseQueryString(trimmed);
    const search = buildQueryString(qParams, true);
    return {
      valid: true,
      href: search,
      protocol: "",
      username: "",
      password: "",
      host: "",
      hostname: "",
      port: "",
      pathname: "",
      search,
      hash: "",
      origin: "",
      isRelative: true,
      isSchemeless: false,
      queryParams: qParams,
    };
  }

  // Check if relative path
  if (trimmed.startsWith("/") || trimmed.startsWith("./") || trimmed.startsWith("../")) {
    try {
      const dummyBase = "http://localhost";
      const u = new URL(trimmed, dummyBase);
      const queryParams = parseQueryString(u.search);
      return {
        valid: true,
        href: trimmed,
        protocol: "",
        username: "",
        password: "",
        host: "",
        hostname: "",
        port: "",
        pathname: u.pathname,
        search: u.search,
        hash: u.hash,
        origin: "",
        isRelative: true,
        isSchemeless: false,
        queryParams,
      };
    } catch {
      // Fall through
    }
  }

  // Attempt standard URL parse
  let candidate = trimmed;
  let inferredProtocol = false;

  // If no scheme is present (e.g., example.com/foo)
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(candidate) && !candidate.startsWith("mailto:") && !candidate.startsWith("tel:")) {
    candidate = `https://${candidate}`;
    inferredProtocol = true;
  }

  try {
    const u = new URL(candidate);
    const queryParams = parseQueryString(u.search);
    const href = inferredProtocol ? trimmed : u.href;

    return {
      valid: true,
      href,
      protocol: inferredProtocol ? "https:" : u.protocol,
      username: u.username,
      password: u.password,
      host: u.host,
      hostname: u.hostname,
      port: u.port,
      pathname: u.pathname,
      search: u.search,
      hash: u.hash,
      origin: u.origin,
      isRelative: false,
      isSchemeless: inferredProtocol,
      queryParams,
    };
  } catch (err) {
    return {
      valid: false,
      error: err instanceof Error ? err.message : "Invalid URL",
      href: trimmed,
      protocol: "",
      username: "",
      password: "",
      host: "",
      hostname: "",
      port: "",
      pathname: "",
      search: "",
      hash: "",
      origin: "",
      isRelative: false,
      isSchemeless: false,
      queryParams: [],
    };
  }
}

/**
 * Reassemble URL from components and query params.
 */
export function reconstructUrl(parsed: ParsedUrl, params: QueryParam[]): string {
  const newSearch = buildQueryString(params, true);

  if (parsed.isRelative) {
    const path = parsed.pathname || "";
    return `${path}${newSearch}${parsed.hash || ""}`;
  }

  if (!parsed.protocol && !parsed.host) {
    return newSearch;
  }

  const proto = parsed.protocol ? (parsed.protocol.endsWith(":") ? parsed.protocol : `${parsed.protocol}:`) : "https:";
  let auth = "";
  if (parsed.username) {
    auth = encodeURIComponent(parsed.username);
    if (parsed.password) {
      auth += `:${encodeURIComponent(parsed.password)}`;
    }
    auth += "@";
  }

  const host = parsed.port ? `${parsed.hostname}:${parsed.port}` : parsed.host || parsed.hostname;
  const path = parsed.pathname.startsWith("/") ? parsed.pathname : `/${parsed.pathname}`;
  const hash = parsed.hash ? (parsed.hash.startsWith("#") ? parsed.hash : `#${parsed.hash}`) : "";

  if (parsed.isSchemeless) {
    return `${auth}${host}${path}${newSearch}${hash}`;
  }

  return `${proto}//${auth}${host}${path}${newSearch}${hash}`;
}

/**
 * Convert query parameters to JSON string.
 * Multiple values for the same key become an array of strings.
 */
export function queryParamsToJson(params: QueryParam[]): string {
  const obj: Record<string, string | string[]> = {};
  for (const p of params) {
    if (!p.enabled || !p.key) continue;
    if (p.key in obj) {
      const existing = obj[p.key];
      if (Array.isArray(existing)) {
        existing.push(p.value);
      } else {
        obj[p.key] = [existing, p.value];
      }
    } else {
      obj[p.key] = p.value;
    }
  }
  return JSON.stringify(obj, null, 2);
}

/**
 * Parse JSON string into QueryParam array.
 * Accepts an object with string, number, boolean, or array values.
 */
export function jsonToQueryParams(jsonStr: string): { params: QueryParam[]; error?: string } {
  try {
    const parsed = JSON.parse(jsonStr);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      return { params: [], error: "JSON must be an object with key-value pairs" };
    }

    const params: QueryParam[] = [];
    for (const [k, v] of Object.entries(parsed)) {
      if (Array.isArray(v)) {
        for (const item of v) {
          params.push({
            id: makeParamId(),
            key: k,
            value: item === null || item === undefined ? "" : String(item),
            enabled: true,
          });
        }
      } else {
        params.push({
          id: makeParamId(),
          key: k,
          value: v === null || v === undefined ? "" : String(v),
          enabled: true,
        });
      }
    }
    return { params };
  } catch (err) {
    return {
      params: [],
      error: err instanceof Error ? err.message : "Invalid JSON syntax",
    };
  }
}
