// Draws scrapbook's art and fetches its fonts into components/looks/scrapbook:
//   art/<name>.webp    #192's stickers, blob and cloth, with their SVG filters baked in
//   fonts/*.woff2      its three families, in slices so a page loads only the letters it shows
// Run from apps/web with Chrome installed: node scripts/bake-scrapbook.mjs [art|fonts]
// or, for some of the art only: node scripts/bake-scrapbook.mjs art taco disco
import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import sharp from "sharp";
import { art, symbols } from "../../../docs/design/scrapbook/src/art.mjs";

const out = new URL("../components/looks/scrapbook/", import.meta.url);
const [only, ...names] = process.argv.slice(2);
for (const dir of ["art", "fonts"]) mkdirSync(new URL(`${dir}/`, out), { recursive: true });

// The place stickers and the blob's faces. The extras come with the journal.
const STICKERS = [
  "strip", "serve", "dumpling", "fish", "cat", "pizza", "pastry", "boba", "tea", "tape", "pigeon", "stamp", "carton", "coffee",
  "noodles", "plate", "drink", "taco", "disco", "ticket", "game", "sport", "book", "art", "plant", "mystic", "bath", "find", "landmark", "rstar",
];
const FACES = ["blob", "smug", "happy", "sleepy", "no"];
/** Room around a drawing for its white edge and shadow, as a share of its longer side. art.ts undoes it. */
const PAD = 0.07;

const sticker = (key, px, id = key, edge = true) => {
  const [x, y, w, h] = art[key][0].split(" ").map(Number);
  const pad = Math.max(w, h) * PAD;
  return {
    id, px, box: [x - pad, y - pad, w + 2 * pad, h + 2 * pad],
    markup: `<g${edge ? ' filter="url(#stk)"' : ""}><use href="#s-${key}" x="${x}" y="${y}" width="${w}" height="${h}"/></g>`,
  };
};
// The two scraps from #192's quest screen, cut apart so each stays in its corner on any screen.
const items = [
  ...STICKERS.map((k) => sticker(k, 400)),
  ...FACES.map((k) => sticker(k, 280)),
  sticker("blob", 110, "mark", false), // beside the name, with no white edge
  { id: "gingham", px: 340, box: [255, 28, 170, 236], markup: '<path d="M270 56L420 40V250L296 226Z" fill="url(#gRed)" filter="url(#stk)"/>' },
  { id: "plaid", px: 380, box: [-26, 652, 190, 226], markup: '<path d="M-20 660L150 690 128 870H-20Z" fill="url(#gBlue)" filter="url(#stk)"/>' },
  // The cloudiness in the denim. Its weave is two CSS gradients, which cost nothing.
  {
    id: "denim", px: 260, box: [0, 0, 260, 260],
    markup: `<filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".012 .05" numOctaves="3" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .75 0 0 0 0 .85 0 0 0 0 1 0 0 0 .55 -.17"/></filter><rect width="260" height="260" filter="url(#n)" opacity=".26"/>`,
  },
];

if (only !== "fonts") {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    for (const { id, px, box, markup } of items) {
      if (names.length && !names.includes(id)) continue;
      const [, , w, h] = box;
      const page = await browser.newPage({ viewport: { width: Math.ceil(w), height: Math.ceil(h) }, deviceScaleFactor: px / w });
      await page.setContent(`<style>body{margin:0;background:none}</style>${symbols()}<svg style="display:block" width="${w}" height="${h}" viewBox="${box.join(" ")}">${markup}</svg>`);
      const png = await page.screenshot({ omitBackground: true });
      writeFileSync(new URL(`art/${id}.webp`, out), await sharp(png).webp({ quality: 82, effort: 6 }).toBuffer());
      await page.close();
    }
  } finally {
    await browser.close();
  }
}

if (only !== "art") {
  const agent = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";
  const get = (url) => fetch(url, { headers: { "User-Agent": agent } });
  // "basic" is what nearly every screen needs. The other two load only for a letter outside it.
  const basic = encodeURIComponent(Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join("") + "·’‘“”–—…é");
  for (const [family, file] of [["Dela+Gothic+One", "dela"], ["Darumadrop+One", "daruma"], ["Zen+Maru+Gothic:wght@500", "zen-500"], ["Zen+Maru+Gothic:wght@700", "zen-700"]]) {
    const save = async (slice, url) => writeFileSync(new URL(`fonts/${file}-${slice}.woff2`, out), Buffer.from(await (await get(url)).arrayBuffer()));
    const small = await (await get(`https://fonts.googleapis.com/css2?family=${family}&text=${basic}`)).text();
    await save("basic", small.match(/url\(([^)]+)\)/)[1]);
    if (file === "daruma") {
      // The biggest file, and only the blob speaks in it: the letters it uses (test/looks.test.ts).
      const blob = encodeURIComponent("abcdefghijklmnopqrstuvwxyz .,'?!");
      await save("blob", (await (await get(`https://fonts.googleapis.com/css2?family=${family}&text=${blob}`)).text()).match(/url\(([^)]+)\)/)[1]);
    }
    const css = await (await get(`https://fonts.googleapis.com/css2?family=${family}`)).text();
    for (const slice of ["latin", "latin-ext"]) {
      const rule = css.match(new RegExp(`/\\* ${slice} \\*/[\\s\\S]*?url\\(([^)]+)\\)[\\s\\S]*?unicode-range: ([^;]+);`));
      if (!rule) { console.log(`${file}: no ${slice} slice`); continue; }
      await save(slice, rule[1]);
      console.log(file, slice, rule[2]);
    }
  }
  for (const name of ["DelaGothicOne", "DarumadropOne", "ZenMaruGothic"]) {
    copyFileSync(new URL(`../../../docs/design/scrapbook/licenses/${name}-OFL.txt`, import.meta.url), new URL(`fonts/${name}-OFL.txt`, out));
  }
}
