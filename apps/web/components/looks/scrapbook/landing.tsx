import type { StaticImageData } from "next/image";
import type { ReactNode } from "react";
import { POSTER_LINES } from "@/components/quest/poster-lines";
import cat from "./art/cat.webp";
import dumpling from "./art/dumpling.webp";
import fish from "./art/fish.webp";
import bswirl from "./art/landing/bswirl.webp";
import bswirlWide from "./art/landing/bswirl-wide.webp";
import carton from "./art/landing/carton.webp";
import cartonWide from "./art/landing/carton-wide.webp";
import cherries from "./art/landing/cherries.webp";
import cherriesWide from "./art/landing/cherries-wide.webp";
import dstar from "./art/landing/dstar.webp";
import dstarWide from "./art/landing/dstar-wide.webp";
import pileFish from "./art/landing/fish.webp";
import pileFishWide from "./art/landing/fish-wide.webp";
import frog from "./art/landing/frog.webp";
import frogWide from "./art/landing/frog-wide.webp";
import page from "./art/landing/page.webp";
import rat from "./art/landing/rat.webp";
import ratWide from "./art/landing/rat-wide.webp";
import pileStar from "./art/landing/rstar.webp";
import pileStarWide from "./art/landing/rstar-wide.webp";
import pileServe from "./art/landing/serve.webp";
import pileServeWide from "./art/landing/serve-wide.webp";
import stamp from "./art/landing/stamp.webp";
import stampWide from "./art/landing/stamp-wide.webp";
import flash from "./art/landing/word-flash.webp";
import steam from "./art/landing/word-steam.webp";
import swirl from "./art/landing/word-swirl.webp";
import mark from "./art/mark.webp";
import pigeon from "./art/pigeon.webp";
import serve from "./art/serve.webp";
import strip from "./art/strip.webp";
import tape from "./art/tape.webp";
import { FrontLegal } from "./front-legal";
import { LaterPicture } from "./later-picture";
import { place } from "./picture";
import "./fonts.css";
import "./tokens.css";
import "./landing.css";

// The pile of stickers beside the headline: x, y and width in % of the pile, and the turn, from
// #192. In the order they overlap. Each has a small file for phones: all ten together stay under
// 120 KB there (e2e/front-door.spec.ts).
const PILE: [phone: StaticImageData, wide: StaticImageData, x: number, y: number, width: number, turn: number][] = [
  [bswirl, bswirlWide, 55, 46, 76, 0],
  [stamp, stampWide, 85, 22, 23, 8],
  [dstar, dstarWide, 14, 60, 26, 12],
  [cherries, cherriesWide, 46, 10, 19, -8],
  [carton, cartonWide, 52, 52, 42, -6],
  [pileServe, pileServeWide, 20, 30, 24, -12],
  [frog, frogWide, 94, 47, 18, 9],
  [rat, ratWide, 82, 70, 35, 5],
  [pileFish, pileFishWide, 24, 84, 38, -10],
  [pileStar, pileStarWide, 61, 91, 14, -14],
];

// Three kinds of place, each with the line its real quest carries.
const POSTERS = [
  { type: "ice-cream", what: "hojicha soft serve", color: "mango", word: swirl, art: serve, at: [48, 64, 55, 9] },
  { type: "photo", what: "photobooth bar", color: "cherry", word: flash, art: strip, at: [36, 58, 40, -9] },
  { type: "dumpling", what: "pork and chive dumplings", color: "frog", word: steam, art: dumpling, at: [50, 59, 72, -4] },
] as const;

const PAGE: [art: StaticImageData, x: number, y: number, width: number, turn: number][] = [
  [strip, 13, 33, 12, -6], [dumpling, 37, 26, 23, 5], [cat, 85, 71, 21, 5], [tape, 26, 75, 27, -8],
  [serve, 61, 40, 15, 8], [fish, 59, 83, 28, -5], [pigeon, 85, 26, 24, 3],
];

/** Scrapbook's landing page (#192's "front door"). `actions`: what a visitor can do, from app/page.tsx. */
export function ScrapbookLanding({ actions }: { actions: ReactNode }) {
  return (
    <main className="scrapbook sb-front">
      <section className="sb-cloth sb-front-top" data-cloudy>
        <div className="sb-front-hero">
          <div className="sb-front-words">
            <Brand />
            <h1><span>one quest</span> <span>a day.</span> <span>picked for you.</span></h1>
            <p>The hojicha soft serve in a mall basement. A photobooth bar. The dumpling counter with no sign. Go there and you get the sticker.</p>
            <div className="sb-front-actions">{actions}</div>
          </div>
          <div className="sb-front-pile" aria-hidden="true">
            {PILE.map(([phone, wide, x, y, width, turn]) => (
              <picture key={phone.src}>
                <source media="(min-width: 700px)" srcSet={wide.src} />
                <img src={phone.src} alt="" style={place(phone, x, y, width, turn)} fetchPriority="low" decoding="async" draggable={false} />
              </picture>
            ))}
          </div>
        </div>
      </section>

      <section className="sb-front-odd">
        <h2>one odd place at a time</h2>
        <ul>
          {POSTERS.map(({ type, what, color, word, art, at }) => (
            <li key={type} data-color={color}>
              <LaterPicture src={word.src} className="sb-front-word" />
              <LaterPicture src={art.src} className="sb-front-sticker" style={place(art, at[0], at[1], at[2], at[3])} />
              <h3>{POSTER_LINES[type]}</h3>
              <p>{what}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="sb-cloth sb-front-rest" data-cloudy>
        <div className="sb-front-fills">
          <div>
            <h2>your page fills up</h2>
            <p>Every place you reach leaves a sticker. Put it wherever you like and write a line next to it. Too far away doesn&apos;t count, and larper will tell you so.</p>
          </div>
          <div className="sb-front-page" aria-hidden="true">
            <LaterPicture src={page.src} className="sb-front-page-cloth" />
            {PAGE.map(([art, x, y, width, turn]) => (
              <LaterPicture key={art.src} src={art.src} className="sb-front-sticker" style={place(art, x, y, width, turn)} />
            ))}
          </div>
        </div>
        <footer className="sb-front-foot">
          <p>New York City, for now</p>
          <FrontLegal />
        </footer>
      </section>
    </main>
  );
}

function Brand({ as: Tag = "p" }: { as?: "p" | "h1" }) {
  return (
    <div className="sb-front-brand">
      {/* eslint-disable-next-line @next/next/no-img-element -- already baked small */}
      <img src={mark.src} alt="" width={46} height={Math.round(46 * mark.height / mark.width)} />
      <Tag>larper</Tag>
    </div>
  );
}

/** Until the page knows who's asking, signed in or not. */
export function ScrapbookLandingLoading() {
  return (
    <main className="scrapbook sb-cloth sb-front-loading" data-cloudy>
      <Brand as="h1" />
      <p role="status">loading larper…</p>
    </main>
  );
}
