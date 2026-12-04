import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

interface RGBA {
  r: number;
  g: number;
  b: number;
  a: number;
}

const OBSIDIAN: RGBA = { r: 25, g: 25, b: 25, a: 255 };
const CHAMPAGNE: RGBA = { r: 183, g: 164, b: 138, a: 255 };
const ALABASTER: RGBA = { r: 244, g: 240, b: 232, a: 255 };
const TRANSPARENT: RGBA = { r: 0, g: 0, b: 0, a: 0 };

function crc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makeChunk(type: string, data: Buffer): Buffer {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePng(width: number, height: number, pixels: Uint8Array): Buffer {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    pixels.subarray(y * stride, (y + 1) * stride).forEach((v, idx) => {
      raw[y * (stride + 1) + 1 + idx] = v;
    });
  }

  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function distToSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function blend(dst: RGBA, src: RGBA, alphaFactor: number): RGBA {
  const a = (src.a / 255) * Math.max(0, Math.min(1, alphaFactor));
  if (a <= 0) return dst;
  const inv = 1 - a;
  const outA = a + (dst.a / 255) * inv;
  if (outA === 0) return TRANSPARENT;
  return {
    r: Math.round((src.r * a + dst.r * (dst.a / 255) * inv) / outA),
    g: Math.round((src.g * a + dst.g * (dst.a / 255) * inv) / outA),
    b: Math.round((src.b * a + dst.b * (dst.a / 255) * inv) / outA),
    a: Math.round(outA * 255),
  };
}

function renderMonogramIcon(
  size: number,
  options: { scale?: number; transparentBg?: boolean; bgColor?: RGBA } = {}
): Buffer {
  const scale = options.scale ?? 1;
  const bg = options.transparentBg ? TRANSPARENT : (options.bgColor ?? OBSIDIAN);
  const pixels = new Uint8Array(size * size * 4);
  const cx = size / 2;
  const cy = size / 2;
  const unit = (size / 512) * scale;
  const angle = (-26 * Math.PI) / 180;
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let col = { ...bg };
      const nx = (x - cx) / unit;
      const ny = (y - cy) / unit;

      // Subtle outer circle
      const dCircle = Math.abs(Math.hypot(nx, ny) - 168);
      if (dCircle < 2.2) {
        col = blend(col, CHAMPAGNE, 0.28 * (1 - dCircle / 2.2));
      }

      // Tilted orbital ellipse (rx=196, ry=74)
      const rx = nx * cosA + ny * sinA;
      const ry = -nx * sinA + ny * cosA;
      const eVal = Math.hypot(rx / 196, ry / 74);
      const gradNorm = Math.hypot(rx / (196 * 196), ry / (74 * 74)) || 1;
      const dEllipse = Math.abs(eVal - 1) / gradNorm;
      const ellipseHalf = 5.5;
      if (dEllipse < ellipseHalf + 1.5) {
        const cov = Math.min(1, Math.max(0, ellipseHalf + 1.0 - dEllipse));
        col = blend(col, CHAMPAGNE, cov);
      }

      // Architectural 'M' monogram strokes
      const strokeHalf = 8.5;
      const dLeft = distToSegment(nx, ny, -82, 72, -82, -72);
      const dDiag1 = distToSegment(nx, ny, -82, -72, 0, 10);
      const dDiag2 = distToSegment(nx, ny, 0, 10, 82, -72);
      const dRight = distToSegment(nx, ny, 82, -72, 82, 72);
      const dM = Math.min(dLeft, dDiag1, dDiag2, dRight);
      if (dM < strokeHalf + 1.5) {
        const cov = Math.min(1, Math.max(0, strokeHalf + 1.0 - dM));
        col = blend(col, ALABASTER, cov);
      }

      // Orbital star node
      const dDot = Math.hypot(nx - 156, ny + 80);
      if (dDot < 15.5) {
        const cov = Math.min(1, Math.max(0, 15 - dDot));
        col = blend(col, CHAMPAGNE, cov);
      }

      const idx = (y * size + x) * 4;
      pixels[idx] = col.r;
      pixels[idx + 1] = col.g;
      pixels[idx + 2] = col.b;
      pixels[idx + 3] = col.a;
    }
  }

  return encodePng(size, size, pixels);
}

function renderSolidPng(width: number, height: number, color: RGBA): Buffer {
  const pixels = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    pixels[i * 4] = color.r;
    pixels[i * 4 + 1] = color.g;
    pixels[i * 4 + 2] = color.b;
    pixels[i * 4 + 3] = color.a;
  }
  return encodePng(width, height, pixels);
}

const root = process.cwd();
const ensureDir = (p: string) => fs.mkdirSync(path.dirname(p), { recursive: true });

const outputs: Array<{ relPath: string; data: Buffer }> = [
  { relPath: 'public/pwa-192x192.png', data: renderMonogramIcon(192, { scale: 0.92 }) },
  { relPath: 'public/pwa-512x512.png', data: renderMonogramIcon(512, { scale: 0.92 }) },
  { relPath: 'public/pwa-maskable-512x512.png', data: renderMonogramIcon(512, { scale: 0.72 }) },
  { relPath: 'public/apple-touch-icon.png', data: renderMonogramIcon(180, { scale: 0.9 }) },
  // Android Capacitor Adaptive Icons & Splash Screen
  {
    relPath: 'android-resources/ic_launcher_foreground.png',
    data: renderMonogramIcon(432, { scale: 0.62, transparentBg: true }),
  },
  {
    relPath: 'android-resources/ic_launcher_background.png',
    data: renderSolidPng(432, 432, OBSIDIAN),
  },
  {
    relPath: 'android-resources/splash.png',
    data: renderMonogramIcon(1024, { scale: 0.55 }),
  },
];

for (const item of outputs) {
  const full = path.join(root, item.relPath);
  ensureDir(full);
  fs.writeFileSync(full, item.data);
  console.log(`Generated ${item.relPath} (${item.data.length} bytes)`);
}
