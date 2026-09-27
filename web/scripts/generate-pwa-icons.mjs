#!/usr/bin/env node
/** Generate PNG PWA icons from SVG sources. Run: node scripts/generate-pwa-icons.mjs */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const BRAND = "#7c3aed";
const SIZE = 512;
const REGULAR_RX = 108;
const REGULAR_INSET = 36;
const MASKABLE_INSET = 102;

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "public", "icons");
const logoPath = join(root, "public", "logo.png");

mkdirSync(outDir, { recursive: true });

const { width = 1024, height = 1024 } = await sharp(logoPath).metadata();
const whiteMark = await sharp({
  create: {
    width,
    height,
    channels: 4,
    background: { r: 255, g: 255, b: 255, alpha: 255 },
  },
})
  .composite([{ input: logoPath, blend: "dest-in" }])
  .png({ compressionLevel: 9 })
  .toBuffer();

const markPreview = await sharp(whiteMark).resize(256, 256).png({ compressionLevel: 9 }).toBuffer();
writeFileSync(join(outDir, "logo-mark-white.png"), markPreview);

function frameSvg({ rounded, inset }) {
  const rxAttr = rounded ? ` rx="${REGULAR_RX}"` : "";
  const inner = SIZE - inset * 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SIZE} ${SIZE}" fill="none">
  <rect width="${SIZE}" height="${SIZE}"${rxAttr} fill="${BRAND}"/>
  <image href="logo-mark-white.png" x="${inset}" y="${inset}" width="${inner}" height="${inner}"/>
</svg>
`;
}

writeFileSync(join(outDir, "app-icon.svg"), frameSvg({ rounded: true, inset: REGULAR_INSET }));
writeFileSync(join(outDir, "app-icon-maskable.svg"), frameSvg({ rounded: false, inset: MASKABLE_INSET }));
console.log("wrote app-icon.svg");
console.log("wrote app-icon-maskable.svg");

async function writeIcon(name, size, { rounded, insetRatio }) {
  const inset = Math.round(size * insetRatio);
  const inner = size - inset * 2;
  const rx = Math.round(size * (REGULAR_RX / SIZE));
  const base = rounded
    ? sharp(
        Buffer.from(
          `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${rx}" fill="${BRAND}"/></svg>`,
        ),
      )
    : sharp({
        create: { width: size, height: size, channels: 4, background: BRAND },
      });
  const mark = await sharp(whiteMark).resize(inner, inner, { fit: "contain" }).png().toBuffer();
  await base
    .composite([{ input: mark, left: inset, top: inset }])
    .png({ compressionLevel: 9 })
    .toFile(join(outDir, name));
  console.log(`wrote ${name}`);
}

await writeIcon("icon-192.png", 192, { rounded: true, insetRatio: REGULAR_INSET / SIZE });
await writeIcon("icon-512.png", 512, { rounded: true, insetRatio: REGULAR_INSET / SIZE });
await writeIcon("icon-512-maskable.png", 512, { rounded: false, insetRatio: MASKABLE_INSET / SIZE });
await writeIcon("apple-touch-icon.png", 180, { rounded: true, insetRatio: REGULAR_INSET / SIZE });
