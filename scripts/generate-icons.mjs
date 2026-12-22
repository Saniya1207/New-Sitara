/**
 * Pure Node.js PNG icon generator (no native dependencies).
 * Draws the New Sitara gold star + arc on #1A1714 charcoal background.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const BG = [0x1a, 0x17, 0x14, 0xff];
const GOLD = [0xd9, 0xae, 0x4f, 0xff];
const GOLD_LIGHT = [0xf6, 0xe2, 0xa0, 0xff];

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc(height * (1 + width * 4));
  for (let y = 0; y < height; y++) {
    const rowStart = y * (1 + width * 4);
    raw[rowStart] = 0;
    rgba.copy(raw, rowStart + 1, y * width * 4, (y + 1) * width * 4);
  }
  const idat = zlib.deflateSync(raw);
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

function pointInStar(px, py, cx, cy, outerR, innerR) {
  let inside = false;
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? outerR : innerR;
    pts.push([cx + Math.cos(angle) * r, cy + Math.sin(angle) * r]);
  }
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];
    const intersect = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function renderIcon(size, { maskable = false } = {}) {
  const buf = Buffer.alloc(size * size * 4);
  const scale = maskable ? 0.72 : 0.86;
  const cx = size / 2;
  const cy = size * 0.44;
  const outerR = size * 0.24 * scale;
  const innerR = outerR * 0.42;
  const arcCx = size / 2;
  const arcCy = size * 0.78;
  const arcR = size * 0.36 * scale;
  const arcThick = Math.max(2, size * 0.032 * scale);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      let col = BG;
      const inStar = pointInStar(x + 0.5, y + 0.5, cx, cy, outerR, innerR);
      const dx = x + 0.5 - arcCx;
      const dy = y + 0.5 - arcCy;
      const dist = Math.hypot(dx, dy);
      const inArc = y < arcCy - size * 0.08 && Math.abs(dist - arcR) <= arcThick / 2;

      if (inStar) {
        col = y < cy ? GOLD_LIGHT : GOLD;
      } else if (inArc) {
        col = GOLD;
      }
      buf[idx] = col[0];
      buf[idx + 1] = col[1];
      buf[idx + 2] = col[2];
      buf[idx + 3] = col[3];
    }
  }
  return encodePng(size, size, buf);
}

fs.mkdirSync('public/icons', { recursive: true });
fs.mkdirSync('public/brand', { recursive: true });

fs.writeFileSync('public/icons/icon-192.png', renderIcon(192));
fs.writeFileSync('public/icons/icon-512.png', renderIcon(512));
fs.writeFileSync('public/icons/icon-maskable-512.png', renderIcon(512, { maskable: true }));
fs.writeFileSync('public/icons/apple-touch-icon.png', renderIcon(180));
fs.writeFileSync('public/icons/favicon.png', renderIcon(32));
fs.writeFileSync('public/brand/logo.png', renderIcon(512));
fs.writeFileSync('public/brand/splash.png', renderIcon(512, { maskable: true }));

console.log('Generated PNG icons in public/icons and public/brand.');
