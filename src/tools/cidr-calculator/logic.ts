/**
 * IP / CIDR math for IPv4 and IPv6. Addresses are handled as BigInt so both families share one code path.
 */
export type IpVersion = 4 | 6;

export interface ParsedIp {
  version: IpVersion;
  value: bigint;
}

const BITS: Record<IpVersion, number> = { 4: 32, 6: 128 };

function parseIpv4(text: string): bigint | null {
  const parts = text.split(".");
  if (parts.length !== 4) return null;
  let value = 0n;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const n = Number(part);
    if (n > 255) return null;
    value = (value << 8n) | BigInt(n);
  }
  return value;
}

function parseIpv6(input: string): bigint | null {
  let text = input;
  const zone = text.indexOf("%");
  if (zone >= 0) text = text.slice(0, zone);
  // Embedded IPv4 tail (::ffff:1.2.3.4) becomes two groups.
  const lastColon = text.lastIndexOf(":");
  if (text.includes(".")) {
    const v4 = parseIpv4(text.slice(lastColon + 1));
    if (v4 === null) return null;
    text = `${text.slice(0, lastColon + 1)}${(v4 >> 16n).toString(16)}:${(v4 & 0xffffn).toString(16)}`;
  }
  const halves = text.split("::");
  if (halves.length > 2) return null;
  const toGroups = (s: string) => (s === "" ? [] : s.split(":"));
  const head = toGroups(halves[0]);
  const tail = halves.length === 2 ? toGroups(halves[1]) : [];
  const missing = 8 - head.length - tail.length;
  if (halves.length === 2 ? missing < 1 : missing !== 0) return null;
  const groups = [...head, ...Array<string>(halves.length === 2 ? missing : 0).fill("0"), ...tail];
  let value = 0n;
  for (const g of groups) {
    if (!/^[0-9a-fA-F]{1,4}$/.test(g)) return null;
    value = (value << 16n) | BigInt(parseInt(g, 16));
  }
  return value;
}

/** Parse an IPv4 or IPv6 address. Returns null if it is not valid. */
export function parseIp(text: string): ParsedIp | null {
  const t = text.trim();
  if (t.includes(":")) {
    const value = parseIpv6(t);
    return value === null ? null : { version: 6, value };
  }
  const value = parseIpv4(t);
  return value === null ? null : { version: 4, value };
}

export function formatIpv4(value: bigint): string {
  return [24n, 16n, 8n, 0n].map((shift) => ((value >> shift) & 0xffn).toString()).join(".");
}

function groupsOf(value: bigint): number[] {
  return Array.from({ length: 8 }, (_, i) => Number((value >> BigInt((7 - i) * 16)) & 0xffffn));
}

/** Full form: eight 4-digit groups, e.g. 2001:0db8:0000:...:0001. */
export function expandIpv6(value: bigint): string {
  return groupsOf(value)
    .map((g) => g.toString(16).padStart(4, "0"))
    .join(":");
}

/** Shortest form per RFC 5952: leading zeros dropped, longest run (2+) of zero groups becomes "::". */
export function compressIpv6(value: bigint): string {
  const groups = groupsOf(value);
  let bestStart = -1;
  let bestLen = 0;
  for (let i = 0; i < 8; ) {
    if (groups[i] !== 0) {
      i++;
      continue;
    }
    let j = i;
    while (j < 8 && groups[j] === 0) j++;
    if (j - i > bestLen) {
      bestStart = i;
      bestLen = j - i;
    }
    i = j;
  }
  const hex = groups.map((g) => g.toString(16));
  if (bestLen < 2) return hex.join(":");
  return `${hex.slice(0, bestStart).join(":")}::${hex.slice(bestStart + bestLen).join(":")}`;
}

export function formatIp(ip: ParsedIp): string {
  return ip.version === 4 ? formatIpv4(ip.value) : compressIpv6(ip.value);
}

export interface Network {
  version: IpVersion;
  prefix: number;
  address: string;
  /** Netmask, IPv4 only (dotted). */
  netmask?: string;
  /** Wildcard mask, IPv4 only (dotted). */
  wildcard?: string;
  network: string;
  broadcast?: string;
  firstHost: string;
  lastHost: string;
  /** Total addresses in the block, as a decimal string (can exceed 2^53 for IPv6). */
  totalAddresses: string;
  usableHosts: string;
  isPrivate: boolean;
}

export type NetworkResult = { ok: true; network: Network } | { ok: false; error: string };

const PRIVATE_V4: [bigint, number][] = [
  [0x0a000000n, 8],
  [0xac100000n, 12],
  [0xc0a80000n, 16],
  [0x7f000000n, 8],
  [0xa9fe0000n, 16],
];
const PRIVATE_V6: [bigint, number][] = [
  [0xfc00n << 112n, 7],
  [0xfe80n << 112n, 10],
  [1n, 128],
];

function inBlock(value: bigint, base: bigint, prefix: number, bits: number): boolean {
  const shift = BigInt(bits - prefix);
  return value >> shift === base >> shift;
}

/** Analyse "address/prefix" (or a bare address, treated as a single host). */
export function analyzeCidr(input: string): NetworkResult {
  const text = input.trim();
  if (!text) return { ok: false, error: "Enter an IP address or CIDR block, e.g. 192.168.1.10/24" };
  const [addr, prefixText, ...rest] = text.split("/");
  if (rest.length > 0) return { ok: false, error: "Only one '/' is allowed" };
  const ip = parseIp(addr);
  if (!ip) return { ok: false, error: `"${addr}" is not a valid IPv4 or IPv6 address` };
  const bits = BITS[ip.version];
  let prefix = bits;
  if (prefixText !== undefined) {
    if (!/^\d{1,3}$/.test(prefixText) || Number(prefixText) > bits) {
      return { ok: false, error: `Prefix length must be a number from 0 to ${bits} for IPv${ip.version}` };
    }
    prefix = Number(prefixText);
  }
  const hostBits = BigInt(bits - prefix);
  const all = (1n << BigInt(bits)) - 1n;
  const mask = (all << hostBits) & all;
  const network = ip.value & mask;
  const last = network | (all ^ mask);
  const total = 1n << hostBits;
  const fmt = (v: bigint) => formatIp({ version: ip.version, value: v });

  let firstHost = network;
  let lastHost = last;
  let usable = total;
  if (ip.version === 4 && prefix < 31) {
    firstHost = network + 1n;
    lastHost = last - 1n;
    usable = total - 2n;
  } else if (ip.version === 6 && prefix < 127) {
    // IPv6 has no broadcast; only the subnet-router anycast (first) is conventionally skipped, but all are usable.
    usable = total;
  }

  const priv = (ip.version === 4 ? PRIVATE_V4 : PRIVATE_V6).some(([base, p]) => inBlock(ip.value, base, p, bits));

  return {
    ok: true,
    network: {
      version: ip.version,
      prefix,
      address: fmt(ip.value),
      ...(ip.version === 4 ? { netmask: formatIpv4(mask), wildcard: formatIpv4(all ^ mask), broadcast: fmt(last) } : {}),
      network: fmt(network),
      firstHost: fmt(firstHost),
      lastHost: fmt(lastHost),
      totalAddresses: total.toString(),
      usableHosts: usable.toString(),
      isPrivate: priv,
    },
  };
}

/** Whether `ip` falls inside the CIDR block. Null when either input is invalid or the families differ. */
export function containsIp(cidr: string, ip: string): boolean | null {
  const [addr, prefixText] = cidr.trim().split("/");
  const block = parseIp(addr);
  const target = parseIp(ip);
  if (!block || !target || block.version !== target.version) return null;
  const bits = BITS[block.version];
  const prefix = prefixText === undefined ? bits : Number(prefixText);
  if (!Number.isInteger(prefix) || prefix < 0 || prefix > bits) return null;
  return inBlock(target.value, block.value, prefix, bits);
}

export interface IpConversion {
  version: IpVersion;
  decimal: string;
  hex: string;
  binary: string;
  /** Standard form (IPv6 compressed). */
  standard: string;
  /** IPv6 only. */
  expanded?: string;
}

/** Convert an address, or an integer (decimal or 0x hex), into every representation. */
export function convertIp(input: string): { ok: true; value: IpConversion } | { ok: false; error: string } {
  const text = input.trim();
  if (!text) return { ok: false, error: "Enter an IP address or an integer" };
  let ip = parseIp(text);
  if (!ip && /^(\d+|0[xX][0-9a-fA-F]+)$/.test(text)) {
    const n = BigInt(text);
    if (n <= 0xffffffffn) ip = { version: 4, value: n };
    else if (n < 1n << 128n) ip = { version: 6, value: n };
    else return { ok: false, error: "Integer is larger than 2^128 - 1" };
  }
  if (!ip) return { ok: false, error: `"${text}" is not a valid IP address or integer` };
  const bits = BITS[ip.version];
  const binary = ip.value.toString(2).padStart(bits, "0");
  return {
    ok: true,
    value: {
      version: ip.version,
      decimal: ip.value.toString(),
      hex: `0x${ip.value.toString(16).padStart(bits / 4, "0")}`,
      binary: binary.match(/.{1,8}/g)!.join(ip.version === 4 ? "." : " "),
      standard: formatIp(ip),
      ...(ip.version === 6 ? { expanded: expandIpv6(ip.value) } : {}),
    },
  };
}

/**
 * Split a block into subnets of a longer prefix. Returns at most `limit` subnets plus the total count.
 */
export function splitCidr(
  input: string,
  newPrefix: number,
  limit = 64,
): { ok: true; subnets: string[]; total: string } | { ok: false; error: string } {
  const [addr, prefixText] = input.trim().split("/");
  const ip = parseIp(addr);
  if (!ip) return { ok: false, error: "Enter a valid CIDR block first" };
  const bits = BITS[ip.version];
  const prefix = prefixText === undefined ? bits : Number(prefixText);
  if (!Number.isInteger(prefix) || prefix < 0 || prefix > bits) return { ok: false, error: "Invalid prefix length" };
  if (!Number.isInteger(newPrefix) || newPrefix < prefix || newPrefix > bits) {
    return { ok: false, error: `New prefix must be between /${prefix} and /${bits}` };
  }
  const size = 1n << BigInt(bits - newPrefix);
  const count = 1n << BigInt(newPrefix - prefix);
  const all = (1n << BigInt(bits)) - 1n;
  const start = ip.value & ((all << BigInt(bits - prefix)) & all);
  const shown = count < BigInt(limit) ? Number(count) : limit;
  const subnets = Array.from({ length: shown }, (_, i) => `${formatIp({ version: ip.version, value: start + BigInt(i) * size })}/${newPrefix}`);
  return { ok: true, subnets, total: count.toString() };
}
