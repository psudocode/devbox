// Renders public/og-image.png (1200x630) with no dependencies: the DevBox mark on the brand colour.
// Run: node scripts/generate-share-card.mjs
import { deflateSync } from "node:zlib";
import { writeFileSync } from "node:fs";

const W = 1200;
const H = 630;
const BRAND = [0x64, 0x6c, 0xff];
const WHITE = [255, 255, 255];

// Same geometry as public/icon.svg (512 box), scaled to fit the card height.
const scale = 420 / 512;
const ox = (W - 420) / 2;
const oy = (H - 420) / 2;
const outer = { x0: 158, x1: 354, stroke: 26 };
const inner = { x0: 215, x1: 297 };

function pixel(px, py) {
  const x = (px - ox) / scale;
  const y = (py - oy) / scale;
  if (x < 0 || y < 0 || x > 512 || y > 512) return BRAND;
  const within = (v, a, b) => v >= a && v < b;
  if (within(x, inner.x0, inner.x1) && within(y, inner.x0, inner.x1)) return WHITE;
  const inOuter = within(x, outer.x0, outer.x1) && within(y, outer.x0, outer.x1);
  const inHole =
    within(x, outer.x0 + outer.stroke, outer.x1 - outer.stroke) &&
    within(y, outer.x0 + outer.stroke, outer.x1 - outer.stroke);
  return inOuter && !inHole ? WHITE : BRAND;
}

const raw = Buffer.alloc((W * 3 + 1) * H);
for (let y = 0; y < H; y++) {
  const row = y * (W * 3 + 1);
  raw[row] = 0;
  for (let x = 0; x < W; x++) raw.set(pixel(x, y), row + 1 + x * 3);
}

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
};
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0);
ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 2; // RGB

writeFileSync(
  new URL("../public/og-image.png", import.meta.url),
  Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]),
);
