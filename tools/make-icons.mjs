// Erzeugt die App-Icons (PNG) ohne externe Abhängigkeiten.
// Aufruf: node tools/make-icons.mjs

import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
};

function png(size, shade) {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const [r, g, b] = shade(x, y, size);
      const o = y * (size * 4 + 1) + 1 + x * 4;
      raw[o] = r; raw[o + 1] = g; raw[o + 2] = b; raw[o + 3] = 255;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
  ]);
}

const BG = [37, 99, 235];
const FG = [255, 255, 255];

const distSeg = (px, py, ax, ay, bx, by) => {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
};

// Uhr: Ring + zwei Zeiger, innerhalb der "maskable" Sicherheitszone
function isFg(u, v) {
  const r = Math.hypot(u, v);
  if (r > 0.5 && r < 0.6) return true;
  if (distSeg(u, v, 0, 0, 0, -0.38) < 0.045) return true;
  if (distSeg(u, v, 0, 0, 0.27, 0.0) < 0.045) return true;
  return r < 0.07;
}

const SS = 4; // Supersampling für glatte Kanten
const shade = (x, y, size) => {
  let hit = 0;
  for (let i = 0; i < SS; i++) for (let j = 0; j < SS; j++) {
    const u = ((x + (i + 0.5) / SS) / size) * 2 - 1;
    const v = ((y + (j + 0.5) / SS) / size) * 2 - 1;
    if (isFg(u, v)) hit++;
  }
  const a = hit / (SS * SS);
  return BG.map((c, k) => Math.round(c * (1 - a) + FG[k] * a));
};

mkdirSync(new URL('../icons/', import.meta.url), { recursive: true });
for (const [name, size] of [['icon-192.png', 192], ['icon-512.png', 512], ['apple-touch-icon.png', 180]]) {
  writeFileSync(new URL(`../icons/${name}`, import.meta.url), png(size, shade));
  console.log('geschrieben:', name);
}
