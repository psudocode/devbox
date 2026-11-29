import { describe, expect, it } from "vitest";
import { analyzeCidr, compressIpv6, containsIp, convertIp, expandIpv6, parseIp, splitCidr } from "./logic";

const net = (cidr: string) => {
  const r = analyzeCidr(cidr);
  if (!r.ok) throw new Error(r.error);
  return r.network;
};

describe("parseIp", () => {
  it("parses IPv4 and rejects malformed input", () => {
    expect(parseIp("192.168.1.1")).toEqual({ version: 4, value: 0xc0a80101n });
    for (const bad of ["256.1.1.1", "1.2.3", "1.2.3.4.5", "a.b.c.d", "1.2.3.-4", ""]) expect(parseIp(bad)).toBeNull();
  });

  it("parses IPv6 forms", () => {
    expect(parseIp("::1")).toEqual({ version: 6, value: 1n });
    expect(parseIp("::")).toEqual({ version: 6, value: 0n });
    expect(parseIp("2001:db8::ff00:42:8329")?.value).toBe(0x20010db8000000000000ff0000428329n);
    expect(parseIp("::ffff:1.2.3.4")?.value).toBe(0xffff01020304n);
    expect(parseIp("fe80::1%eth0")?.value).toBe(0xfe80n * (1n << 112n) + 1n);
  });

  it("rejects malformed IPv6", () => {
    for (const bad of ["1::2::3", "1:2:3:4:5:6:7", "1:2:3:4:5:6:7:8:9", "12345::", "g::1", ":1:2:3:4:5:6:7"]) {
      expect(parseIp(bad)).toBeNull();
    }
  });
});

describe("IPv6 formatting", () => {
  it("expands and compresses", () => {
    const v = parseIp("2001:db8::1")!.value;
    expect(expandIpv6(v)).toBe("2001:0db8:0000:0000:0000:0000:0000:0001");
    expect(compressIpv6(v)).toBe("2001:db8::1");
    expect(compressIpv6(0n)).toBe("::");
    expect(compressIpv6(1n)).toBe("::1");
  });

  it("only compresses runs of two or more zero groups, longest first", () => {
    expect(compressIpv6(parseIp("2001:db8:0:1:1:1:1:1")!.value)).toBe("2001:db8:0:1:1:1:1:1");
    expect(compressIpv6(parseIp("1:0:0:2:0:0:0:3")!.value)).toBe("1:0:0:2::3");
  });
});

describe("analyzeCidr", () => {
  it("computes a /24", () => {
    expect(net("192.168.1.10/24")).toMatchObject({
      network: "192.168.1.0",
      broadcast: "192.168.1.255",
      netmask: "255.255.255.0",
      wildcard: "0.0.0.255",
      firstHost: "192.168.1.1",
      lastHost: "192.168.1.254",
      totalAddresses: "256",
      usableHosts: "254",
      isPrivate: true,
    });
  });

  it("handles /31, /32 and /0", () => {
    expect(net("10.0.0.0/31")).toMatchObject({ firstHost: "10.0.0.0", lastHost: "10.0.0.1", usableHosts: "2" });
    expect(net("8.8.8.8")).toMatchObject({ prefix: 32, network: "8.8.8.8", usableHosts: "1", isPrivate: false });
    expect(net("1.2.3.4/0")).toMatchObject({ network: "0.0.0.0", broadcast: "255.255.255.255", totalAddresses: "4294967296" });
  });

  it("flags private IPv4 ranges", () => {
    expect(net("172.16.5.4/12").isPrivate).toBe(true);
    expect(net("172.32.0.1/12").isPrivate).toBe(false);
    expect(net("127.0.0.1").isPrivate).toBe(true);
  });

  it("computes IPv6 blocks with exact big numbers", () => {
    expect(net("2001:db8::1/32")).toMatchObject({
      version: 6,
      network: "2001:db8::",
      firstHost: "2001:db8::",
      lastHost: "2001:db8:ffff:ffff:ffff:ffff:ffff:ffff",
      totalAddresses: (1n << 96n).toString(),
    });
    expect(net("fe80::1/64").isPrivate).toBe(true);
    expect(net("2001:db8::1/128").totalAddresses).toBe("1");
  });

  it("reports errors", () => {
    for (const bad of ["", "1.2.3.4/33", "1.2.3.4/x", "1.2.3.4/24/1", "nope/8", "::1/129"]) {
      expect(analyzeCidr(bad).ok).toBe(false);
    }
  });
});

describe("containsIp", () => {
  it("checks membership", () => {
    expect(containsIp("10.0.0.0/8", "10.255.1.1")).toBe(true);
    expect(containsIp("10.0.0.0/8", "11.0.0.1")).toBe(false);
    expect(containsIp("2001:db8::/32", "2001:db8:1::1")).toBe(true);
  });

  it("returns null for invalid or mixed input", () => {
    expect(containsIp("10.0.0.0/8", "::1")).toBeNull();
    expect(containsIp("10.0.0.0/40", "10.0.0.1")).toBeNull();
    expect(containsIp("x/8", "10.0.0.1")).toBeNull();
  });
});

describe("convertIp", () => {
  it("converts IPv4 to integer, hex and binary", () => {
    const r = convertIp("192.168.0.1");
    expect(r).toMatchObject({ ok: true, value: { decimal: "3232235521", hex: "0xc0a80001", binary: "11000000.10101000.00000000.00000001" } });
  });

  it("converts an integer back to an address", () => {
    expect(convertIp("3232235521")).toMatchObject({ ok: true, value: { standard: "192.168.0.1", version: 4 } });
    expect(convertIp("0xC0A80001")).toMatchObject({ ok: true, value: { standard: "192.168.0.1" } });
    expect(convertIp("4294967296")).toMatchObject({ ok: true, value: { version: 6, standard: "::1:0:0" } });
  });

  it("expands IPv6 and rejects bad input", () => {
    expect(convertIp("::1")).toMatchObject({ ok: true, value: { expanded: "0000:0000:0000:0000:0000:0000:0000:0001" } });
    expect(convertIp(String(1n << 128n)).ok).toBe(false);
    expect(convertIp("hello").ok).toBe(false);
    expect(convertIp("").ok).toBe(false);
  });
});

describe("splitCidr", () => {
  it("splits into subnets", () => {
    expect(splitCidr("192.168.0.0/24", 26)).toEqual({
      ok: true,
      subnets: ["192.168.0.0/26", "192.168.0.64/26", "192.168.0.128/26", "192.168.0.192/26"],
      total: "4",
    });
  });

  it("caps the list but reports the total", () => {
    const r = splitCidr("10.0.0.0/8", 24, 3);
    expect(r).toMatchObject({ ok: true, total: "65536" });
    if (r.ok) expect(r.subnets).toHaveLength(3);
  });

  it("normalises a host address and validates the new prefix", () => {
    expect(splitCidr("10.0.0.77/24", 25)).toMatchObject({ ok: true, subnets: ["10.0.0.0/25", "10.0.0.128/25"] });
    expect(splitCidr("10.0.0.0/24", 16).ok).toBe(false);
    expect(splitCidr("10.0.0.0/24", 33).ok).toBe(false);
    expect(splitCidr("zzz", 24).ok).toBe(false);
  });
});
