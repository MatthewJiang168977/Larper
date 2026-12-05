import type { ReactNode } from "react";
import { checkIn, deck, journalEntry, profile, quest } from "./fixture";
import { Icon, Note, Phone, PhotoSlot } from "./shared";
import "./folio.css";

// A3 · Folio: every place is a small magazine feature on a plate of fixed proportions.

function Mark({ children, inline, label }: { children: ReactNode; inline?: boolean; label: string }) {
  const s = inline ? 20 : 30;
  return (
    <svg width={s} height={s} viewBox="0 0 30 30" role="img" aria-label={label} fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round">
      {children}
    </svg>
  );
}
const emotes = {
  "made-it": ({ inline }: { inline?: boolean }) => (
    <Mark inline={inline} label="made it"><path d="M15 3.5c6.5 0 11.5 5 11.5 11.4S21.4 26.5 15 26.5 3.6 21.3 3.5 15C3.4 8 9 3.4 16 3.8" /><path d="M9.5 15.5l4 4 7.5-9" /></Mark>
  ),
  "worth-it": ({ inline }: { inline?: boolean }) => (
    <Mark inline={inline} label="worth it"><path d="M15 4v8M11.5 6l7 4M18.5 6l-7 4M8 15v8M4.5 17l7 4M11.5 17l-7 4M22 15v8M18.5 17l7 4M25.5 17l-7 4" /></Mark>
  ),
  closed: ({ inline }: { inline?: boolean }) => (
    <Mark inline={inline} label="closed"><path d="M9 26V5h12v21" /><path d="M17.5 15.5h.5" /><path d="M4 25.5 26 4.5" strokeWidth="2" /></Mark>
  ),
  "come-back": ({ inline }: { inline?: boolean }) => (
    <Mark inline={inline} label="come back"><path d="M7 20.5c-3-6 1-14 8.5-14 6.5 0 10 5.5 8.5 11-1.4 5-7 7.5-11.5 5.5" /><path d="M13 19l-.5 4 4 1.2" /></Mark>
  ),
};
const emoteKeys = Object.keys(emotes) as (keyof typeof emotes)[];

function Masthead({ right }: { right: string }) {
  return (
    <header className="folio-mast">
      <span className="folio-mast-name">The Larper</span>
      <span className="folio-mast-right">{right}</span>
    </header>
  );
}
function Tabs({ active }: { active: "today" | "journal" | "you" }) {
  const items = [["today", "today"], ["journal", "journal"], ["you", "you"]] as const;
  return (
    <nav className="folio-tabs" aria-label="main">
      {items.map(([id, label]) => <button key={id} type="button" aria-current={active === id ? "page" : undefined}>{label}</button>)}
    </nav>
  );
}

export function Folio() {
  return (
    <>
      <Phone label="quest card" className="folio">
        <Masthead right="thu, dec 3" />
        <article className="folio-pad">
          <h1 className="folio-h1">Find the counter <em>under the escalator</em></h1>
          <p className="folio-dek">A hojicha soft-serve counter hides in a Flushing food-mall basement. It is today’s quest, and it is yours.</p>
          <p className="folio-by"><Icon.walk size={16} /> {quest.walk} <span>·</span> {quest.closes}</p>
          <figure className="folio-plate">
            <PhotoSlot className="folio-photo" />
            <figcaption>{quest.place}, {quest.hood}.</figcaption>
          </figure>
          <aside className="folio-why">
            <h2>why this place</h2>
            <ul>{quest.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
          </aside>
        </article>
        <div className="folio-actions">
          <button type="button" className="folio-pass">not today</button>
          <button type="button" className="folio-go">take the quest</button>
        </div>
        <Tabs active="today" />
      </Phone>

      <Phone label="deck" className="folio">
        <Masthead right="the deck" />
        <div className="folio-pad">
          <h1 className="folio-h1 folio-h1-md">In this week’s deck</h1>
          <p className="folio-dek">One opens each morning. These are waiting.</p>
          <ol className="folio-toc">
            {deck.map((q, i) => (
              <li key={q.id}>
                <button type="button">
                  <span className="folio-toc-day">{["Thu", "Fri", "Sat", "Sun"][i]}</span>
                  <span className="folio-toc-main">
                    <strong>{q.title}</strong>
                    <span><em>{q.place}</em>, {q.hood}{q.id === "q4" && <b className="folio-flag"> · hours unverified</b>}</span>
                  </span>
                  <span className="folio-toc-dist">{q.distance}</span>
                </button>
              </li>
            ))}
          </ol>
                  </div>
        <Tabs active="today" />
      </Phone>

      <Phone label="check-in" className="folio">
        <Masthead right="check in" />
        <div className="folio-pad">
          <h1 className="folio-h1 folio-h1-md">You’re <em>{checkIn.distanceAway}</em> from the door. That counts.</h1>
          <p className="folio-by">{quest.place}, {quest.hood} <span>·</span> 4:12 pm</p>
          <h2 className="folio-label">mark it</h2>
          <div className="folio-marks">
            {emoteKeys.map((k) => {
              const E = emotes[k];
              return <button key={k} type="button" aria-pressed={k === "worth-it"} aria-label={k.replace(/-/g, " ")}><E /><span>:{k}:</span></button>;
            })}
          </div>
          <h2 className="folio-label">your note</h2>
          <div className="folio-ruled"><Note text={checkIn.note} emotes={emotes} /></div>
        </div>
        <div className="folio-actions"><button type="button" className="folio-go folio-wide">check in here</button></div>
        <Tabs active="today" />
      </Phone>

      <Phone label="journal entry" className="folio">
        <Masthead right={`plate ${journalEntry.number}`} />
        <figure className="folio-plate folio-plate-bleed">
          <PhotoSlot className="folio-photo folio-photo-lg" />
          <figcaption><b>Plate 17.</b> Under the escalator, behind the phone-case kiosk.</figcaption>
        </figure>
        <article className="folio-pad">
          <h1 className="folio-h1 folio-h1-md">{quest.place}</h1>
          <p className="folio-by">By {profile.name} <span>·</span> {journalEntry.date}, {journalEntry.time} <span>·</span> {journalEntry.open}</p>
          <Note text={checkIn.note} emotes={emotes} className="folio-body folio-drop" />
          <p className="folio-body">{checkIn.noteAlt.replace(" :made-it:", "")}</p>
          <dl className="folio-ledger">
            <div><dt>did</dt><dd>{checkIn.did.join(", ")}</dd></div>
            <div><dt>skipped</dt><dd>{checkIn.skipped.join(", ")}</dd></div>
            <div><dt>marked</dt><dd className="folio-marked">{emotes["worth-it"]({ inline: true })} worth it</dd></div>
          </dl>
        </article>
        <Tabs active="journal" />
      </Phone>

      <Phone label="profile" className="folio">
        <Masthead right="you" />
        <div className="folio-pad">
          <h1 className="folio-name">{profile.name}</h1>
          <p className="folio-dek folio-bio">
            Checking in since October 2026: <b>{profile.checkIns} places</b> across <b>{profile.hoods} neighborhoods</b>, {profile.streak}.
          </p>
          <p className="folio-beat"><span>beat</span> {profile.currently}</p>
          <h2 className="folio-label">recent plates</h2>
          <ul className="folio-recent">
            {profile.recent.map((r, i) => (
              <li key={r}>
                <button type="button">
                  <PhotoSlot className="folio-thumb" label="plate" />
                  <span><strong>{r}</strong><em>plate {17 - i}</em></span>
                </button>
              </li>
            ))}
          </ul>
          <h2 className="folio-label">index of neighborhoods</h2>
          <p className="folio-index">{profile.hoodList.join(" · ")}</p>
        </div>
        <Tabs active="you" />
      </Phone>
    </>
  );
}
