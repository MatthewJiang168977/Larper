import type { Metadata } from "next";
import { assertDesignLab } from "../assert-design-lab";
import { contrast, DIRECTIONS, PALETTES, PHASES, textPairs } from "./palettes";
import "./index.css";

export const metadata: Metadata = { title: "Design directions" };

const NAMES = { signage: "Signage", print: "Print", "field-guide": "Field guide" } as const;
const SCREENS = [
  ["quest", "quest sheet (day)"],
  ["quest-night", "quest sheet (night)"],
  ["sign-in", "sign in"],
  ["journal", "journal entry"],
] as const;

// An index of the three direction comps and their phase palettes, with the contrast of
// every text pair. Rationale: docs/design/directions.md.
export default function DirectionsIndex() {
  assertDesignLab();
  return (
    <main className="dl-index">
      <h1>Three design directions</h1>
      <p>Static comps. Made-up places, a hand-drawn map, no sign-in and no API.</p>
      {DIRECTIONS.map((d) => (
        <section key={d} aria-labelledby={`dl-${d}`}>
          <h2 id={`dl-${d}`}>{NAMES[d]}</h2>
          <ul className="dl-links">
            {SCREENS.map(([s, label]) => (
              <li key={s}><a href={`/design-lab/directions/${d}/${s}`}>{label}</a></li>
            ))}
          </ul>
          <table>
            <thead>
              <tr><th scope="col">phase</th><th scope="col">swatches</th>{textPairs(PALETTES[d].day).map(([l]) => <th key={l} scope="col">{l}</th>)}</tr>
            </thead>
            <tbody>
              {PHASES.map((phase) => {
                const p = PALETTES[d][phase];
                return (
                  <tr key={phase}>
                    <th scope="row">{phase}</th>
                    <td>
                      {[p.ground, p.ink, p.accent, p.accentText].map((c, i) => (
                        <span key={i} className="dl-swatch" style={{ background: c }} title={c} />
                      ))}
                    </td>
                    {textPairs(p).map(([l, fg, bg]) => (
                      <td key={l} style={{ background: bg, color: fg }}>{contrast(fg, bg).toFixed(2)}</td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      ))}
    </main>
  );
}
