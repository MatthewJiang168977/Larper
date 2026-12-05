import { Suspense, type ComponentType } from "react";
// lab.css first: its resets must lose to each direction's own rules of equal specificity.
import "./lab.css";
import { assertDesignLab } from "../../design-lab/assert-design-lab";
import { labFontVars } from "./fonts";
import { Retro } from "./retro";
import { Straw } from "./straw";
import { Folio } from "./folio";
import { Neon } from "./neon";
import { Glass } from "./glass";
import { Stub } from "./stub";

const DIRECTIONS: { id: string; name: string; group: string; blurb: string; C: ComponentType }[] = [
  { id: "retro", name: "A1 · Desk accessory", group: "from your taste", blurb: "a calm pocket desktop with original 2000s objects and kaomoji", C: Retro },
  { id: "straw", name: "A2 · Strawpage", group: "from your taste", blurb: "a clean quest flow, and a profile that's a hand-made collage", C: Straw },
  { id: "folio", name: "A3 · Folio", group: "from your taste", blurb: "every place as a small magazine feature on a fixed plate", C: Folio },
  { id: "neon", name: "B1 · After hours", group: "my own", blurb: "dark asphalt and one lit sign per screen", C: Neon },
  { id: "glass", name: "B2 · Glass", group: "my own", blurb: "the city full-bleed, the UI as frosted panels on top", C: Glass },
  { id: "stub", name: "B3 · Stub", group: "my own", blurb: "tickets, stamps and thermal receipts", C: Stub },
];

type SearchParams = Promise<{ d?: string; shot?: string }>;

async function Columns({ searchParams }: { searchParams: SearchParams }) {
  const { d, shot } = await searchParams;
  const shown = d ? DIRECTIONS.filter((x) => d.split(",").includes(x.id)) : DIRECTIONS;
  return (
    <div className={`lab-columns ${shot ? "lab-shot-mode" : ""} ${shot === "row" ? "lab-shot-row" : ""}`}>
      {shown.map(({ id, name, group, blurb, C }) => (
        <section key={id} className="lab-column" aria-labelledby={`lab-${id}`}>
          <header className="lab-column-head">
            <p className="lab-group">{group}</p>
            <h2 id={`lab-${id}`}>{name}</h2>
            <p>{blurb}</p>
          </header>
          <C />
        </section>
      ))}
    </div>
  );
}

// ?d=retro,glass shows only those columns; &shot=1 strips the lab chrome for 390px captures.
// 404 in production.
export default function Directions({ searchParams }: { searchParams: SearchParams }) {
  assertDesignLab();
  return (
    <main className={`lab-root ${labFontVars}`}>
      <header className="lab-head">
        <h1>Larper: six directions</h1>
        <p>Prototype only. Sample content, gray photo slots, every sticker and emote drawn for this round. Five screens each, at 390px.</p>
      </header>
      <Suspense fallback={null}><Columns searchParams={searchParams} /></Suspense>
    </main>
  );
}
