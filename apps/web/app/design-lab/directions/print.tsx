import type { ReactNode } from "react";
import { DrawnMap } from "./drawn-map";
import type { Phase } from "./palettes";
import { CompRoot, Icon } from "./parts";
import { sampleEntry, sampleQuest } from "./sample";
import "./print.css";

// Direction 2, "print": risograph zines, deli menu boards and museum ticket stubs.
// Newsprint, one riso ink per phase overprinted on black, perforations, dotted leaders.

function RisoPin() {
  return (
    <g className="pr-pin">
      <circle r="34" className="pr-pin-ink" />
      <circle r="34" cx="5" cy="-4" className="pr-pin-key" />
      <circle r="6" cx="2" cy="-2" className="pr-pin-dot" />
    </g>
  );
}

function Leaders({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="pr-menu">
      {rows.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function Masthead({ action }: { action: ReactNode }) {
  return (
    <header className="pr-masthead">
      <span className="pr-wordmark" data-text="larper">larper</span>
      {action}
    </header>
  );
}

export function PrintQuest({ phase }: { phase: Phase }) {
  const q = sampleQuest;
  return (
    <CompRoot direction="print" phase={phase} screen="quest">
      <div className="dir-map"><DrawnMap direction="print" pin={<RisoPin />} /></div>
      <Masthead action={<button type="button" className="pr-chip">journal</button>} />
      <main className="pr-sheet-wrap">
        <section className="pr-ticket" aria-labelledby="pr-quest-name">
          <div className="pr-stub" aria-hidden="true">
            <span>admit one</span>
            <span>no. {String(q.number).padStart(4, "0")}</span>
          </div>
          <div className="pr-ticket-body">
            <p className="pr-meta">today&apos;s quest · {q.date}</p>
            <h1 id="pr-quest-name" className="pr-title" data-text={q.name}>{q.name}</h1>
            <p className="pr-kind">{q.kind}, {q.habitat}.</p>
            <Leaders rows={[["walk", q.walk.replace(" walk", "")], ["distance", q.distance], ["hours", "unverified"]]} />
            <h2 className="pr-label">why this place</h2>
            <ul className="pr-reasons">
              {q.reasons.map((r) => <li key={r}>{r}</li>)}
            </ul>
            <p className="pr-note">Hours are unverified. Check before you go.</p>
            <div className="pr-actions">
              <button type="button" className="pr-button pr-button--ink">accept <Icon name="arrow" /></button>
              <button type="button" className="pr-button">not today</button>
            </div>
          </div>
        </section>
      </main>
    </CompRoot>
  );
}

export function PrintSignIn() {
  return (
    <CompRoot direction="print" phase="day" screen="sign-in">
      <div className="pr-auth">
        <section className="pr-cover" aria-hidden="true">
          <div className="pr-sun" />
          <p className="pr-issue">issue no. 1 · new york</p>
          <p className="pr-cover-title" data-text="larper">larper</p>
          <p className="pr-cover-line">one quest a day, picked for you.</p>
        </section>
        <main className="pr-auth-panel">
          <h1 className="pr-title pr-title--auth" data-text="sign in">sign in</h1>
          <div className="pr-form" role="group" aria-label="sign in">
            <label className="pr-field">
              <span className="pr-label">email</span>
              <input type="email" name="email" autoComplete="email" placeholder="you@example.com" />
            </label>
            <button type="button" className="pr-button pr-button--ink">continue <Icon name="arrow" /></button>
            <button type="button" className="pr-button">continue with Google</button>
          </div>
          <aside className="pr-demo-ticket">
            <div className="pr-stub" aria-hidden="true"><span>demo</span></div>
            <div className="pr-demo-body">
              <p>just looking? try the shared demo, no account needed.</p>
              <button type="button" className="pr-button">try the demo</button>
            </div>
          </aside>
          <p className="pr-foot">no account yet? <a href="#" className="dir-tap">sign up</a></p>
        </main>
      </div>
    </CompRoot>
  );
}

export function PrintJournal() {
  const e = sampleEntry;
  return (
    <CompRoot direction="print" phase="day" screen="journal">
      <Masthead action={<a href="#" className="pr-chip">map</a>} />
      <main className="pr-journal">
        <a href="#" className="pr-back dir-tap"><span className="dir-back"><Icon name="arrow" size={18} /></span>all entries</a>
        <article className="pr-ticket pr-ticket--entry" aria-labelledby="pr-entry-name">
          <div className="pr-stub" aria-hidden="true">
            <span>no. {String(e.number).padStart(4, "0")}</span>
            <span>{e.offered}</span>
          </div>
          <div className="pr-ticket-body">
            <p className="pr-stamp" role="img" aria-label={`status: ${e.status}`}>{e.status}</p>
            <h1 id="pr-entry-name" className="pr-title" data-text={e.name}>{e.name}</h1>
            <p className="pr-kind">{e.kind}, {e.habitat}.</p>
            <Leaders rows={[["offered", e.offered], ["checked in", e.checkedIn.split(" · ")[1]], ["open?", "yes"]]} />
            <div className="pr-columns">
              <section>
                <h2 className="pr-label">did</h2>
                <ul className="pr-reasons">{e.did.map((d) => <li key={d}>{d}</li>)}</ul>
              </section>
              <section>
                <h2 className="pr-label">skipped</h2>
                <ul className="pr-reasons pr-reasons--skipped">{e.skipped.map((d) => <li key={d}>{d}</li>)}</ul>
              </section>
            </div>
            <h2 className="pr-label">why it was picked</h2>
            <ul className="pr-reasons">{e.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
          </div>
        </article>
      </main>
    </CompRoot>
  );
}
