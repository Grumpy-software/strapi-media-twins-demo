'use strict';

/**
 * Writes small PNG (and one JPEG-like recompress via PNG resize) seed photos.
 * Run: node scripts/generate-seed-images.cjs
 */

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const OUT_DIR = path.join(__dirname, '..', 'seed', 'images');

function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i += 1) {
    c ^= buf[i];
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (~c) >>> 0;
}

function chunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, paint) {
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const row = y * (width * 3 + 1);
    raw[row] = 0;
    for (let x = 0; x < width; x += 1) {
      const [r, g, b] = paint(x, y, width, height);
      const i = row + 1 + x * 3;
      raw[i] = r;
      raw[i + 1] = g;
      raw[i + 2] = b;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([signature, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

function clamp(n) {
  return Math.max(0, Math.min(255, n | 0));
}

function noise(x, y, scale) {
  const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return (n - Math.floor(n) - 0.5) * scale;
}

function lighthouse(x, y, w, h) {
  const nx = x / (w - 1);
  const ny = y / (h - 1);
  let r;
  let g;
  let b;

  if (ny < 0.62) {
    r = 40 + ny * 50 + (1 - nx) * 20;
    g = 70 + ny * 40;
    b = 140 + nx * 50;
  } else {
    r = 30 + ny * 20;
    g = 50 + (ny - 0.62) * 80;
    b = 90 + nx * 30;
  }

  const towerX = 0.48 + Math.sin(ny * 6) * 0.01;
  if (Math.abs(nx - towerX) < 0.07 && ny > 0.18 && ny < 0.78) {
    const stripe = Math.floor(ny * 14) % 2 === 0;
    r = stripe ? 230 : 240;
    g = stripe ? 60 : 240;
    b = stripe ? 50 : 235;
  }

  if (Math.abs(nx - 0.48) < 0.09 && ny > 0.12 && ny < 0.22) {
    r = 250;
    g = 220;
    b = 70;
  }

  if ((nx - 0.48) ** 2 + (ny - 0.16) ** 2 < 0.004) {
    r = 255;
    g = 250;
    b = 180;
  }

  r += noise(x, y, 12);
  g += noise(x + 3, y, 10);
  b += noise(x, y + 5, 14);
  return [clamp(r), clamp(g), clamp(b)];
}

function harbor(x, y, w, h) {
  const nx = x / (w - 1);
  const ny = y / (h - 1);
  let r = 20 + ny * 30;
  let g = 90 + nx * 40;
  let b = 130 + ny * 60;

  if (ny > 0.55) {
    r = 15 + Math.sin(nx * 20 + ny * 8) * 10;
    g = 80 + Math.sin(nx * 12) * 20;
    b = 110 + Math.cos(nx * 16) * 25;
  }

  if (ny > 0.42 && ny < 0.58 && Math.abs(nx - 0.3) < 0.12) {
    r = 90;
    g = 55;
    b = 40;
  }
  if (ny > 0.4 && ny < 0.56 && Math.abs(nx - 0.62) < 0.1) {
    r = 70;
    g = 45;
    b = 35;
  }

  r += noise(x, y, 14);
  g += noise(x + 1, y, 12);
  b += noise(x, y + 2, 16);
  return [clamp(r), clamp(g), clamp(b)];
}

function plaza(x, y, w, h) {
  const nx = x / (w - 1);
  const ny = y / (h - 1);
  let r = 210 - ny * 40;
  let g = 140 - ny * 30;
  let b = 90 - ny * 20;

  if (ny < 0.38) {
    r = 255 - ny * 40;
    g = 180 + nx * 30;
    b = 110;
  }

  if (nx < 0.22 || nx > 0.78) {
    r = 180 + (Math.floor(nx * 20) % 2) * 20;
    g = 90;
    b = 70;
  }

  r += noise(x, y, 10);
  g += noise(x + 4, y, 8);
  b += noise(x, y + 7, 8);
  return [clamp(r), clamp(g), clamp(b)];
}

function cobblestone(x, y, w, h) {
  const cell = 14;
  const cx = x % cell;
  const cy = y % cell;
  const edge = cx < 2 || cy < 2;
  let r = edge ? 90 : 150 + ((x * 13 + y * 7) % 40);
  let g = edge ? 85 : 145 + ((x * 5 + y * 11) % 35);
  let b = edge ? 80 : 135 + ((x * 3 + y * 17) % 30);
  r += noise(x, y, 18);
  g += noise(x + 2, y, 16);
  b += noise(x, y + 3, 14);
  return [clamp(r), clamp(g), clamp(b)];
}

function sunset(x, y, w, h) {
  const nx = x / (w - 1);
  const ny = y / (h - 1);
  let r = 255 - ny * 40;
  let g = 90 + ny * 40 + nx * 30;
  let b = 70 + ny * 90;
  if ((nx - 0.72) ** 2 + (ny - 0.28) ** 2 < 0.03) {
    r = 255;
    g = 230;
    b = 120;
  }
  r += noise(x, y, 10);
  g += noise(x + 8, y, 8);
  b += noise(x, y + 8, 10);
  return [clamp(r), clamp(g), clamp(b)];
}

function mapGrid(x, y, w, h) {
  const nx = x / (w - 1);
  const ny = y / (h - 1);
  let r = 120 + ny * 20;
  let g = 170 + nx * 20;
  let b = 110;
  if (x % 24 < 2 || y % 24 < 2) {
    r = 90;
    g = 110;
    b = 80;
  }
  if (Math.abs(y - h * 0.4) < 3 || Math.abs(x - w * 0.55) < 3) {
    r = 200;
    g = 180;
    b = 90;
  }
  r += noise(x, y, 8);
  g += noise(x + 6, y, 8);
  b += noise(x, y + 6, 8);
  return [clamp(r), clamp(g), clamp(b)];
}

function writePng(name, width, height, paint) {
  const file = path.join(OUT_DIR, name);
  fs.writeFileSync(file, encodePng(width, height, paint));
  console.log(`wrote ${path.relative(process.cwd(), file)} (${width}x${height})`);
}

fs.mkdirSync(OUT_DIR, { recursive: true });

writePng('lighthouse.png', 256, 256, lighthouse);
fs.copyFileSync(path.join(OUT_DIR, 'lighthouse.png'), path.join(OUT_DIR, 'lighthouse-copy.png'));
console.log('wrote seed/images/lighthouse-copy.png (exact byte twin of lighthouse.png)');
writePng('lighthouse-small.png', 128, 128, lighthouse);
writePng('harbor.png', 256, 256, harbor);
writePng('plaza.png', 256, 256, plaza);
writePng('cobblestone.png', 256, 256, cobblestone);
writePng('unused-sunset.png', 256, 256, sunset);
writePng('unused-map.png', 256, 256, mapGrid);
