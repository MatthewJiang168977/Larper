// Draws scrapbook's map tiles, which the app and /lab/map share, into public/scrapbook:
//   ink.png/json, ink@2x.png/json  the repeating tiles, as a MapLibre sprite
// and the rest of the art for /lab/map (the prototype) into public/lab/map:
//   blob.webp, place.webp          #192's markers, taken from its prototype file
//   drawn.webp                     #192's drawn map, to compare against
//   darumadrop-latin*.woff2        #192's handwriting font, for MapLibre's font-faces
// Run from apps/web with Chrome installed: node scripts/bake-lab-map.mjs
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";
import sharp from "sharp";

const out = new URL("../public/lab/map/", import.meta.url);
const scrapbook = new URL("../../../docs/design/scrapbook/", import.meta.url);
const shared = new URL("../public/scrapbook/", import.meta.url);
for (const dir of [out, shared]) mkdirSync(dir, { recursive: true });

// Every shape is drawn again one tile over in each direction, so what crosses an edge
// carries on at the other side.
const wrap = (w, h, shapes) =>
  [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j) => `<g transform="translate(${i * w} ${j * h})">${shapes}</g>`)).join("");

// 45-degree lines with a slight hand wobble. Line k leaves the tile where line k + count
// comes in, so the two share a wobble.
function hatch(size, count) {
  const step = size / count;
  let d = "";
  for (let k = 0; k < count * 2; k++) {
    for (let i = 0; i <= 48; i++) {
      const x = (size * i) / 48;
      const wobble = 0.45 * Math.sin((2 * Math.PI * (2 * i)) / 48 + (k % count) * 1.9);
      d += `${i ? "L" : "M"}${x.toFixed(2)} ${(k * step - x + wobble).toFixed(2)}`;
    }
  }
  return d;
}

const hatchTile = (size, count) => `<path d="${hatch(size, count)}" stroke-width="0.95" opacity="0.6"/>`;

// #192's own fish, ripple and tree (docs/design/scrapbook/src/build.mjs).
const fish = (x, y, s, r, eye) =>
  `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path d="M0 0C8-9 24-9 32-1l9-7q-3 8 1 16l-10-6C22 10 8 9 0 0z" fill="currentColor" stroke="none"/><circle cx="8" cy="-1" r="1.5" fill="${eye}" stroke="none"/></g>`;
const ripple = (x, y, s) =>
  `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-18 0a18 7 0 1 1 34 4M-10 0a10 4 0 1 1 18 3M-3 0a3 1.5 0 1 1 5 1"/></g>`;
const tree = (x, y, leaf) =>
  `<path d="M${x} ${y}v9"/><path d="M${x - 8} ${y}q-3-8 5-9q3-7 8-1q8 1 4 9q-7 6-17 1z" fill="${leaf}"/>`;
const wave = (x, y, w = 40) => `<path d="M${x} ${y}q${w / 4}-6 ${w / 2} 0t${w / 2} 0"/>`;

// One edge of a street, wobbling. MapLibre stretches it to the line's width, which is fixed.
function edgeLine(w, h) {
  const points = Array.from({ length: 97 }, (_, i) => {
    const t = (2 * Math.PI * i) / 96;
    const dy = 0.7 * Math.sin(3 * t + 0.4) + 0.45 * Math.sin(8 * t + 2);
    return `${i ? "L" : "M"}${((w * i) / 96).toFixed(2)} ${(h / 2 + dy).toFixed(2)}`;
  });
  return `<path d="${points.join("")}" stroke-width="1.7" stroke-linecap="butt"/>`;
}

const tiles = (set, { ink, leaf, foam }) => [
  { id: `${set}-hatch`, w: 64, h: 64, ink, art: hatchTile(64, 14) },
  { id: `${set}-trees`, w: 224, h: 224, ink, art: wrap(224, 224, `<g stroke-width="1.6">${tree(38, 44, leaf)}${tree(150, 26, leaf)}${tree(96, 118, leaf)}${tree(200, 150, leaf)}${tree(34, 190, leaf)}</g>`) },
  { id: `${set}-waves`, w: 256, h: 256, ink: foam, art: wrap(256, 256, `<g stroke-width="2.2">${wave(20, 40)}${wave(150, 74, 32)}${wave(70, 138)}${wave(196, 176)}${wave(24, 226, 32)}</g>`) },
  { id: `${set}-ripples`, w: 192, h: 192, ink, art: wrap(192, 192, `<g stroke-width="1.5">${ripple(44, 40, 0.8)}${ripple(142, 96, 0.9)}${ripple(58, 154, 0.6)}</g>`) },
  // One fish on its own, for the layer that puts it in the middle of the water.
  { id: `${set}-one-fish`, w: 48, h: 36, ink, art: fish(4, 14, 1, 10, foam) },
  { id: `${set}-fish`, w: 448, h: 384, ink, art: wrap(448, 384, `${fish(90, 84, 1.05, 24, foam)}${fish(318, 262, 0.8, -12, foam)}`) },
  { id: `${set}-edge`, w: 256, h: 5, ink, art: edgeLine(256, 5) },
];

const sheet = [
  // Nothing to see: it holds the blob's space so street names keep out of it.
  { id: "keep-clear", w: 76, h: 88, ink: "none", art: "" },
  ...tiles("day", { ink: "#2b57a7", leaf: "#a9bd6a", foam: "#ffffff" }),
  ...tiles("night", { ink: "#c3d5e6", leaf: "#4f6f5c", foam: "#7f9cc4" }),
];

const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const ratio of [1, 2]) {
    const page = await browser.newPage({ deviceScaleFactor: ratio });
    const index = {};
    const parts = [];
    const pad = 2;
    let x = 0;
    let y = 0;
    let row = 0;
    for (const t of sheet) {
      if (x + t.w > 1024) { x = 0; y += row + pad; row = 0; }
      await page.setViewportSize({ width: t.w, height: t.h });
      await page.setContent(`<style>body{margin:0}svg{display:block;color:${t.ink}}</style><svg width="${t.w}" height="${t.h}" viewBox="0 0 ${t.w} ${t.h}" fill="none" stroke="${t.ink}" stroke-linecap="round" stroke-linejoin="round">${t.art}</svg>`);
      parts.push({ input: await page.screenshot({ omitBackground: true }), left: x * ratio, top: y * ratio });
      index[t.id] = { x: x * ratio, y: y * ratio, width: t.w * ratio, height: t.h * ratio, pixelRatio: ratio };
      x += t.w + pad;
      row = Math.max(row, t.h);
    }
    const name = ratio === 2 ? "ink@2x" : "ink";
    await sharp({ create: { width: 1024 * ratio, height: (y + row) * ratio, channels: 4, background: "#0000" } })
      .composite(parts).png({ palette: true, colours: 128, compressionLevel: 9 }).toFile(fileURLToPath(new URL(`${name}.png`, shared)));
    writeFileSync(new URL(`${name}.json`, shared), JSON.stringify(index));
    await page.close();
  }

  // #192's markers and its drawn map, from the prototype itself.
  const html = readFileSync(new URL("larper-scrapbook.html", scrapbook), "utf8");
  for (const [symbol, file] of [["happy", "blob"], ["serve", "place"]]) {
    const data = html.match(new RegExp(`<symbol id="b-${symbol}"[^>]*><image href="data:image/webp;base64,([^"]+)"`))[1];
    writeFileSync(new URL(`${file}.webp`, out), await sharp(Buffer.from(data, "base64")).resize({ width: 228 }).webp({ quality: 84 }).toBuffer());
  }
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await page.goto(pathToFileURL(fileURLToPath(new URL("larper-scrapbook.html", scrapbook))).href);
  await page.evaluate(async () => {
    await document.fonts.ready;
    const map = document.querySelector("svg.map");
    map.style.cssText = "position:fixed;inset:0;width:390px;height:844px;z-index:9";
    const style = document.createElement("style");
    style.textContent = document.querySelector("style").textContent.match(/:root\{[\s\S]*?\}/)[0];
    document.body.append(map);
    for (const el of [...document.body.children]) if (el !== map && !el.querySelector("symbol")) el.style.display = "none";
  });
  await page.waitForTimeout(500);
  writeFileSync(new URL("drawn.webp", out), await sharp(await page.screenshot()).webp({ quality: 80 }).toBuffer());
} finally {
  await browser.close();
}

const agent = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";
const css = await (await fetch("https://fonts.googleapis.com/css2?family=Darumadrop+One", { headers: { "User-Agent": agent } })).text();
for (const slice of ["latin", "latin-ext"]) {
  const url = css.match(new RegExp(`/\\* ${slice} \\*/[\\s\\S]*?url\\(([^)]+)\\)`))[1];
  writeFileSync(new URL(`darumadrop-${slice}.woff2`, out), Buffer.from(await (await fetch(url)).arrayBuffer()));
}
writeFileSync(new URL("OFL.txt", out), readFileSync(new URL("licenses/DarumadropOne-OFL.txt", scrapbook)));
