import type { ReactNode } from "react";
import { DrawnMap } from "./drawn-map";
import type { Phase } from "./palettes";
import { CompRoot, Icon } from "./parts";
import { sampleEntry, sampleQuest } from "./sample";
import "./field-guide.css";

// Direction 3, "field guide": a naturalist's field journal. Laid paper, iron-gall ink,
// typed specimen labels, and a passport-style stamp for a place you actually reached.

function SpecimenPin({ n }: { n: number }) {
  return (
    <g className="fg-pin">
      <path d="M0 0 L46 -46" className="fg-pin-leader" />
      <circle r="9" className="fg-pin-dot" />
      <rect x="40" y="-72" width="92" height="34" className="fg-pin-tag" />
      <text x="86" y="-49" className="fg-pin-text" textAnchor="middle">no. {n}</text>
    </g>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="fg-field">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/** A passport-style stamp, inked unevenly. Decorative; the status is also said in words. */
function Stamp({ date, time }: { date: string; time: string }) {
  return (
    <svg className="fg-stamp" viewBox="0 0 160 160" aria-hidden="true">
      <defs>
        <filter id="fg-ink">
          <feTurbulence type="fractalNoise" baseFrequency="0.75" numOctaves="2" seed="11" result="n" />
          <feColorMatrix in="n" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -3 2.4" result="holes" />
          <feComposite in="SourceGraphic" in2="holes" operator="in" />
        </filter>
        <path id="fg-ring" d="M80 80 m-56 0 a56 56 0 1 1 112 0 a56 56 0 1 1 -112 0" />
      </defs>
      <g filter="url(#fg-ink)" className="fg-stamp-ink">
        <circle cx="80" cy="80" r="74" fill="none" strokeWidth="4" />
        <circle cx="80" cy="80" r="44" fill="none" strokeWidth="1.5" />
        <text fontSize="13" letterSpacing="2.4">
          <textPath href="#fg-ring">CHECKED IN · LARPER · NEW YORK ·</textPath>
        </text>
        <text x="80" y="78" textAnchor="middle" fontSize="17" fontWeight="700">{date}</text>
        <text x="80" y="98" textAnchor="middle" fontSize="13">{time}</text>
      </g>
    </svg>
  );
}

export function FieldGuideQuest({ phase }: { phase: Phase }) {
  const q = sampleQuest;
  return (
    <CompRoot direction="field-guide" phase={phase} screen="quest">
      <div className="dir-map"><DrawnMap direction="field-guide" pin={<SpecimenPin n={q.number} />} /></div>
      <header className="fg-top">
        <span className="fg-wordmark">Larper <em>field journal</em></span>
        <button type="button" className="fg-quiet">journal</button>
      </header>
      <main className="fg-sheet-wrap">
        <section className="fg-label-card" aria-labelledby="fg-quest-name">
          <p className="fg-typed">specimen no. {q.number} · offered {q.date}</p>
          <h1 id="fg-quest-name" className="fg-name">{q.name}</h1>
          <p className="fg-kind"><em>{q.kind}</em></p>
          <dl className="fg-fields">
            <Field label="habitat">{q.habitat}</Field>
            <Field label="distance">{q.walk}, {q.distance}</Field>
            <Field label="hours"><span className="fg-unverified">unverified</span>, check before you go</Field>
          </dl>
          <h2 className="fg-typed fg-notes-title">why this place</h2>
          <ul className="fg-notes">
            {q.reasons.map((r) => <li key={r}>{r}</li>)}
          </ul>
          <div className="fg-actions">
            <button type="button" className="fg-button fg-button--ink">accept <Icon name="arrow" /></button>
            <button type="button" className="fg-button">not today</button>
          </div>
        </section>
      </main>
    </CompRoot>
  );
}

export function FieldGuideSignIn() {
  return (
    <CompRoot direction="field-guide" phase="day" screen="sign-in">
      <div className="fg-auth">
        <section className="fg-cover" aria-hidden="true">
          <div className="fg-cover-frame">
            <p className="fg-cover-title">Larper</p>
            <p className="fg-cover-sub"><em>A field journal of side quests</em></p>
            <p className="fg-cover-place">New York</p>
          </div>
        </section>
        <main className="fg-page">
          <h1 className="fg-name fg-name--auth">sign in</h1>
          <p className="fg-lede">One quest a day, picked for you. Your journal keeps every one.</p>
          <div className="fg-form" role="group" aria-label="sign in">
            <label className="fg-input">
              <span className="fg-typed">email</span>
              <input type="email" name="email" autoComplete="email" placeholder="you@example.com" />
            </label>
            <button type="button" className="fg-button fg-button--ink">continue <Icon name="arrow" /></button>
            <button type="button" className="fg-button">continue with Google</button>
          </div>
          <aside className="fg-demo">
            <p className="fg-typed">just looking?</p>
            <p>Try the shared demo, no account needed.</p>
            <button type="button" className="fg-button">try the demo</button>
          </aside>
          <p className="fg-foot">No account yet? <a href="#" className="dir-tap">sign up</a></p>
        </main>
      </div>
    </CompRoot>
  );
}

export function FieldGuideJournal() {
  const e = sampleEntry;
  return (
    <CompRoot direction="field-guide" phase="day" screen="journal">
      <header className="fg-top fg-top--page">
        <a href="#" className="fg-quiet dir-tap"><span className="dir-back"><Icon name="arrow" size={18} /></span>all entries</a>
        <span className="fg-wordmark">Larper <em>field journal</em></span>
      </header>
      <main className="fg-journal">
        <article className="fg-entry" aria-labelledby="fg-entry-name">
          <div className="fg-entry-head">
            <div>
              <p className="fg-typed">entry no. {e.number} · offered {e.offered}</p>
              <h1 id="fg-entry-name" className="fg-name">{e.name}</h1>
              <p className="fg-kind"><em>{e.kind}</em></p>
            </div>
            <Stamp date="NOV 21" time="8:12 PM" />
          </div>
          <p className="fg-status"><Icon name="check" size={18} />{e.status} · checked in {e.checkedIn.split(" · ")[1]}</p>
          <dl className="fg-fields">
            <Field label="habitat">{e.habitat}</Field>
            <Field label="was it open">{e.wasOpen}</Field>
            <Field label="did">{e.did.join("; ")}</Field>
            <Field label="skipped">{e.skipped.join("; ")}</Field>
          </dl>
          <h2 className="fg-typed fg-notes-title">why it was picked</h2>
          <ul className="fg-notes">{e.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
        </article>
      </main>
    </CompRoot>
  );
}
