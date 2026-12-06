import { Suspense } from "react";
// lab.css first: its resets must lose to this page's rules of equal specificity.
import "../directions/lab.css";
import "./a1.css";
import { assertDesignLab } from "../../design-lab/assert-design-lab";
import { Desk, type Initial } from "./desk";
import { a1FontVars } from "./fonts";
import { Screens } from "./screens";

type SearchParams = Promise<{ shot?: string; wallpaper?: string; density?: string; fry?: string }>;

async function Columns({ searchParams }: { searchParams: SearchParams }) {
  const { shot, wallpaper, density, fry } = await searchParams;
  const initial: Initial = {};
  if (wallpaper === "dots" || wallpaper === "gradient" || wallpaper === "doodle") initial.wallpaper = wallpaper;
  if (density && /^[0-3]$/.test(density)) initial.density = Number(density);
  if (fry === "1") initial.fry = true;
  return (
    <Desk bare={Boolean(shot)} initial={initial}>
      <div className={`lab-columns ${shot ? "lab-shot-mode" : "a1-grid"} ${shot === "row" ? "lab-shot-row" : ""}`}>
        <section className="lab-column" aria-label="A1 screens">
          <Screens />
        </section>
      </div>
    </Desk>
  );
}

// ?shot=1 is a bare 390px column for captures; ?shot=row puts the five side by side.
// ?wallpaper=, ?density= and ?fry=1 set the starting tweaks.
// 404 in production.
export default function A1({ searchParams }: { searchParams: SearchParams }) {
  assertDesignLab();
  return (
    <main className={`lab-root ${a1FontVars}`}>
      <header className="lab-head">
        <h1>Larper: A1, desk accessory</h1>
        <p>Prototype only. Sample content, placeholder photos and placeholder sticker art. Five screens at 390px.</p>
      </header>
      <Suspense fallback={null}><Columns searchParams={searchParams} /></Suspense>
    </main>
  );
}
