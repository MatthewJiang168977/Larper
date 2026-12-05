import type { ReactNode } from "react";
import { DrawnMap } from "./drawn-map";
import type { Phase } from "./palettes";
import { CompRoot, Icon } from "./parts";
import { sampleEntry, sampleQuest } from "./sample";
import "./signage.css";

// Direction 1, "signage": enamel street and station signs. Black or white enamel, a
// keyline inset from the edge, one route colour per phase, a clear grotesk.

function Band({ children }: { children: ReactNode }) {
  return (
    <header className="sg-band">
      <span className="sg-wordmark">larper</span>
      {children}
    </header>
  );
}

function SignPin() {
  return (
    <g className="sg-pin">
      <rect x="-30" y="-30" width="60" height="60" rx="9" className="sg-pin-face" />
      <rect x="-25" y="-25" width="50" height="50" rx="6" className="sg-pin-keyline" />
      <path d="M-11 0h22M3 -9l9 9-9 9" className="sg-pin-arrow" />
      <path d="M-8 30 0 42 8 30Z" className="sg-pin-face" />
    </g>
  );
}

export function SignageQuest({ phase }: { phase: Phase }) {
  const q = sampleQuest;
  return (
    <CompRoot direction="signage" phase={phase} screen="quest">
      <div className="dir-map"><DrawnMap direction="signage" pin={<SignPin />} /></div>
      <Band>
        <button type="button" className="sg-band-button">
          <Icon name="menu" />
          journal
        </button>
      </Band>
      <main className="sg-sheet-wrap">
        <section className="sg-sheet" aria-labelledby="sg-quest-name">
          <div className="sg-sheet-head">
            <p className="sg-route">today</p>
            <h1 id="sg-quest-name" className="sg-place">{q.name}</h1>
            <p className="sg-kind">{q.kind}, {q.habitat}</p>
          </div>
          <div className="sg-sheet-body">
            <p className="sg-direction">
              <span className="sg-arrow-tile"><Icon name="arrow-up-right" size={26} /></span>
              <span>
                <strong>{q.walk}</strong>
                <span className="sg-muted"> · {q.distance}</span>
              </span>
            </p>
            <h2 className="sg-label">why this place</h2>
            <ul className="sg-reasons">
              {q.reasons.map((r) => <li key={r}>{r}</li>)}
            </ul>
            <p className="sg-hours"><Icon name="clock" size={18} />{q.hours}</p>
            <div className="sg-actions">
              <button type="button" className="sg-button sg-button--primary">
                accept <Icon name="arrow" />
              </button>
              <button type="button" className="sg-button">not today</button>
            </div>
          </div>
        </section>
      </main>
    </CompRoot>
  );
}

export function SignageSignIn() {
  return (
    <CompRoot direction="signage" phase="day" screen="sign-in">
      <div className="sg-auth">
        <section className="sg-poster" aria-hidden="true">
          <span className="sg-wordmark">larper</span>
          <p className="sg-poster-line"><span>one quest</span> <span>a day,</span> <span>picked</span> <span>for you.</span></p>
          <ol className="sg-phase-strip">
            {(["dawn", "day", "golden", "dusk", "night"] as const).map((p) => (
              <li key={p} data-swatch={p}>{p}</li>
            ))}
          </ol>
        </section>
        <main className="sg-auth-panel">
          <h1 className="sg-auth-title">
            <span className="sg-arrow-tile"><Icon name="arrow" size={26} /></span>
            sign in
          </h1>
          <div className="sg-form" role="group" aria-label="sign in">
            <label className="sg-field">
              <span className="sg-label">email</span>
              <input type="email" name="email" autoComplete="email" placeholder="you@example.com" />
            </label>
            <button type="button" className="sg-button sg-button--primary">continue <Icon name="arrow" /></button>
            <p className="sg-or"><span>or</span></p>
            <button type="button" className="sg-button">continue with Google</button>
          </div>
          <aside className="sg-demo">
            <p>just looking? try the shared demo, no account needed.</p>
            <button type="button" className="sg-button sg-button--ink">try the demo</button>
          </aside>
          <p className="sg-foot">no account yet? <a href="#" className="dir-tap">sign up</a></p>
        </main>
      </div>
    </CompRoot>
  );
}

export function SignageJournal() {
  const e = sampleEntry;
  return (
    <CompRoot direction="signage" phase="day" screen="journal">
      <Band>
        <a href="#" className="sg-band-button"><Icon name="arrow" />map</a>
      </Band>
      <main className="sg-journal">
        <a href="#" className="sg-back dir-tap">journal</a>
        <article className="sg-entry" aria-labelledby="sg-entry-name">
          <header className="sg-entry-head">
            <p className="sg-entry-no">no. {e.number}</p>
            <h1 id="sg-entry-name" className="sg-place">{e.name}</h1>
            <p className="sg-kind">{e.kind}, {e.habitat}</p>
          </header>
          <p className="sg-status"><Icon name="check" size={18} />{e.status}</p>
          <dl className="sg-timetable">
            <div><dt>offered</dt><dd>{e.offered}</dd></div>
            <div><dt>checked in</dt><dd>{e.checkedIn}</dd></div>
            <div><dt>was it open</dt><dd>{e.wasOpen}</dd></div>
            <div><dt>did</dt><dd>{e.did.join(", ")}</dd></div>
            <div><dt>skipped</dt><dd>{e.skipped.join(", ")}</dd></div>
          </dl>
          <h2 className="sg-label">why it was picked</h2>
          <ul className="sg-reasons">
            {e.reasons.map((r) => <li key={r}>{r}</li>)}
          </ul>
        </article>
      </main>
    </CompRoot>
  );
}
