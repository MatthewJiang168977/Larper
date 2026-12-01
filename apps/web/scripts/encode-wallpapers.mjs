// Turns the lossless PNGs from app/design-lab/wallpapers into public/wallpaper/*.avif and *.webp.
//   node scripts/encode-wallpapers.mjs <png-dir> [log.md]
// AVIF: the sharpest quality (60 down to the floor) that fits the size's budget; a still that
// won't fit at the floor fails the run instead of being blurred. WebP, the fallback: the floor
// quality, no budget. Keep the numbers in sync with components/auth/wallpaper-stills.ts.
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

const MAX_BYTES_2X = { phone: 120_000, desktop: 250_000 };
const MIN_QUALITY = { avif: 50, webp: 80 };
const AVIF_TOP = 60;

const [dir, logPath] = process.argv.slice(2);
if (!dir) throw new Error("usage: encode-wallpapers.mjs <png-dir> [log.md]");
const out = join(import.meta.dirname, "../public/wallpaper");
const rows = [];
let failed = false;

for (const file of readdirSync(dir).filter((f) => f.endsWith(".png")).sort()) {
  const name = file.replace(/\.png$/, "");
  const size = name.includes("-phone") ? "phone" : "desktop";
  const budget = name.endsWith("-2x") ? MAX_BYTES_2X[size] : Infinity;
  const png = readFileSync(join(dir, file));
  const { width, height } = await sharp(png).metadata();

  let avif = null;
  for (let q = AVIF_TOP; q >= MIN_QUALITY.avif; q -= 2) {
    avif = { q, buf: await sharp(png).avif({ quality: q, effort: 4 }).toBuffer() };
    if (avif.buf.length <= budget) break;
  }
  const fits = avif.buf.length <= budget;
  if (!fits) failed = true;
  const webp = { q: MIN_QUALITY.webp, buf: await sharp(png).webp({ quality: MIN_QUALITY.webp, effort: 6 }).toBuffer() };
  writeFileSync(join(out, `${name}.avif`), avif.buf);
  writeFileSync(join(out, `${name}.webp`), webp.buf);
  rows.push({ name, width, height, avif, webp, budget, fits });
  console.log(`${name} ${width}x${height} avif q${avif.q} ${avif.buf.length}${fits ? "" : " OVER BUDGET"} webp q${webp.q} ${webp.buf.length}`);
}

const sum = (fmt) => rows.reduce((n, r) => n + r[fmt].buf.length, 0);
const log = [
  "| file | pixels | AVIF quality | AVIF bytes | WebP quality | WebP bytes | AVIF budget |",
  "|---|---|---|---|---|---|---|",
  ...rows.map((r) => `| ${r.name} | ${r.width}x${r.height} | ${r.avif.q} | ${r.avif.buf.length} | ${r.webp.q} | ${r.webp.buf.length} | ${r.budget === Infinity ? "none" : r.budget} |`),
  `| **total (${rows.length} files each)** | | | **${sum("avif")}** | | **${sum("webp")}** | |`,
].join("\n");
if (logPath) writeFileSync(logPath, `${log}\n`);
console.log(`\nAVIF total ${sum("avif")}, WebP total ${sum("webp")}`);
if (failed) { console.error("some stills are over budget at the quality floor"); process.exit(1); }
