import { Suspense } from "react";
// lab.css first: its resets must lose to this page's rules of equal specificity.
import "../directions/lab.css";
import "./a1.css";
import { assertDesignLab } from "../../design-lab/assert-design-lab";
import { Desk, type Initial } from "./desk";
import { a1FontVars } from "./fonts";
import { PHASES } from "./phases";
import { Screens } from "./screens";

type SearchParams = Promise<{ shot?: string; wallpaper?: string; pet?: string; accent?: string; time?: string }>;

async function Columns({ searchParams }: { searchParams: SearchParams }) {
  const { shot, wallpaper, pet, accent, time } = await searchParams;
  const initial: Initial = {};
  if (wallpaper === "dots" || wallpaper === "gradient" || wallpaper === "doodle") initial.wallpaper = wallpaper;
  if (accent === "peach-flat" || accent === "aqua-gloss") initial.accent = accent;
  if (time && (PHASES as readonly string[]).includes(time)) initial.time = time as Initial["time"];
  if (pet === "stays" || pet === "roams" || pet === "gremlin") initial.pet = pet;
  return (
    <Desk bare={Boolean(shot)} initial={initial}>
      <div className={`lab-columns ${shot ? "lab-shot-mode" : "a1-grid"} ${shot === "row" ? "lab-shot-row" : ""}`}>
        <section className="lab-column" aria-label="A1 screens">
          <Screens only={shot === "map" ? "map" : undefined} />
        </section>
      </div>
    </Desk>
  );
}

// ?shot=1 is a bare 390px column for captures; ?shot=map is the map screen alone; ?shot=row puts the five side by side.
// ?wallpaper=, ?pet=, ?accent= and ?time= (dawn, day, golden, dusk, night) set the starting tweaks. Pets only roam outside shot mode.
// 404 in production.
export default function A1({ searchParams }: { searchParams: SearchParams }) {
  assertDesignLab();
  return (
    <main className={`lab-root ${a1FontVars}`}>
      <header className="lab-head">
        <h1>Larper: A1, desk accessory</h1>
        <p>Prototype only. Sample content and placeholder photos; the blob is a placeholder drawing. It roams: drag it, boop it, double-click it to send it fetching, maybe don’t boop it five times. Five screens at 390px, then the map, whose time of day the tweaks can pin.</p>
      </header>
      <Suspense fallback={null}><Columns searchParams={searchParams} /></Suspense>
    </main>
  );
}
