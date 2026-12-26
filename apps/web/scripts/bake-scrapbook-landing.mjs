// Draws the landing page's own pictures into components/looks/scrapbook/art/landing. The rest of
// scrapbook's art is bake-scrapbook.mjs's; these are the same drawings at the landing page's sizes.
//   <sticker>.webp, <sticker>-wide.webp   the pile, for a phone and for a wide screen
//   word-<word>.webp                      the big word behind each poster (decoration, never read out)
//   page.webp                             the journal page's cloth
// Run from apps/web with Chrome installed: node scripts/bake-scrapbook-landing.mjs
import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import sharp from "sharp";
import { art, symbols } from "../../../docs/design/scrapbook/src/art.mjs";

const out = new URL("../components/looks/scrapbook/art/landing/", import.meta.url);
mkdirSync(out, { recursive: true });
const fonts = readFileSync(new URL("../../../docs/design/scrapbook/src/fonts.css", import.meta.url), "utf8");

/** Room for a sticker's white edge and shadow, as in bake-scrapbook.mjs. picture.ts undoes it. */
const PAD = 0.07;
// How wide each is on a 390px phone, in CSS px: its share of the pile (landing.tsx).
const PILE = { bswirl: 281, carton: 155, fish: 141, rat: 130, dstar: 96, serve: 89, stamp: 85, cherries: 70, frog: 67, rstar: 52 };
const PHONE_SCALE = 1.7, WIDE_SCALE = 2.6;

const sticker = (key, width, name, quality) => {
  const [x, y, w, h] = art[key][0].split(" ").map(Number);
  const pad = Math.max(w, h) * PAD;
  return {
    name, quality, px: Math.round((width * (w + 2 * pad)) / w), box: [x - pad, y - pad, w + 2 * pad, h + 2 * pad],
    markup: `<g filter="url(#stk)"><use href="#s-${key}" x="${x}" y="${y}" width="${w}" height="${h}"/></g>`,
  };
};
const word = (text, color) => ({
  // One flat color: lossless is smaller, and lossy leaves faint lines along the letters.
  name: `word-${text}`, quality: 100, lossless: true, px: 300, box: [0, 0, 150, 430],
  html: `<div style="font:400 141px/.76 'Dela Gothic One';letter-spacing:-.04em;writing-mode:vertical-rl;position:absolute;left:-21px;top:-6px;white-space:nowrap;color:${color}">${text}</div>`,
});
const items = [
  ...Object.entries(PILE).flatMap(([key, width]) => [
    sticker(key, width * PHONE_SCALE, key, 72),
    sticker(key, width * WIDE_SCALE, `${key}-wide`, 78),
  ]),
  word("swirl", "#cf9f1b"), word("flash", "#8f1b21"), word("steam", "#8fa552"),
  {
    name: "page", quality: 70, px: 900, box: [0, 0, 540, 400],
    markup: '<rect width="540" height="400" fill="#dfe7ec"/><path d="M-20 200L180 170 220 420H-20Z" fill="url(#gBlue)" filter="url(#stk)"/><path d="M330-20H560V190L370 170Z" fill="url(#gRed)" filter="url(#stk)"/><path d="M250 270L560 240V420H270Z" fill="url(#twill)" filter="url(#stk)"/><use href="#s-swirl" x="180" y="90" width="190" height="190" filter="url(#stk)"/>',
  },
];

const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const { name, px, box, markup, html, quality, lossless = false } of items) {
    const [, , w, h] = box;
    const page = await browser.newPage({ viewport: { width: Math.ceil(w), height: Math.ceil(h) }, deviceScaleFactor: px / w });
    await page.setContent(`<style>${fonts}body{margin:0;background:none;overflow:hidden}</style>${symbols()}${html ?? `<svg style="display:block" width="${w}" height="${h}" viewBox="${box.join(" ")}">${markup}</svg>`}`);
    await page.evaluate(() => document.fonts.ready);
    const png = await page.screenshot({ omitBackground: true });
    writeFileSync(new URL(`${name}.webp`, out), await sharp(png).webp({ quality, lossless, alphaQuality: 80, effort: 6 }).toBuffer());
    await page.close();
  }
} finally {
  await browser.close();
}
const kb = (names) => names.reduce((sum, n) => sum + statSync(fileURLToPath(new URL(`${n}.webp`, out))).size, 0) / 1024;
console.log(`pile on a phone: ${kb(Object.keys(PILE)).toFixed(0)} KB, wide: ${kb(Object.keys(PILE).map((k) => `${k}-wide`)).toFixed(0)} KB`);
