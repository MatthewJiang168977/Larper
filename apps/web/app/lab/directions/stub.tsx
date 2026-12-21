import type { ReactNode } from "react";
import { checkIn, deck, journalEntry, profile, quest } from "./fixture";
import { Icon, Note, Phone, PhotoSlot } from "./shared";
import "./stub.css";

// B3 · Stub: every quest is a ticket; checking in stamps it; the journal is a box of stubs.

const RED = "#c8312f";
const BLUE = "#2a4a9b";
function Stamp({ children, inline, label }: { children: ReactNode; inline?: boolean; label: string }) {
  // Glyph-first: a stamp must read without any lettering inside it, at 22px inline and 40px in the picker.
  const size = inline ? 22 : 40;
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" role="img" aria-label={label} className="stub-stamp-svg" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <g filter="url(#stub-rough)">{children}</g>
    </svg>
  );
}
const emotes = {
  "made-it": ({ inline }: { inline?: boolean }) => (
    <Stamp inline={inline} label="made it"><circle cx="20" cy="20" r="17" stroke={RED} strokeWidth="3" /><path d="M12 20.5l5.5 5.5L28.5 14" stroke={RED} strokeWidth="4" /></Stamp>
  ),
  "worth-it": ({ inline }: { inline?: boolean }) => (
    <Stamp inline={inline} label="worth it"><path d="M20 4.5l4.6 9.6 10.4 1.3-7.7 7.2 2 10.4L20 27.9 10.7 33l2-10.4L5 15.4l10.4-1.3z" fill={BLUE} /></Stamp>
  ),
  closed: ({ inline }: { inline?: boolean }) => (
    <Stamp inline={inline} label="closed"><rect x="4" y="4" width="32" height="32" rx="3" stroke={RED} strokeWidth="3" /><path d="M12 12l16 16M28 12 12 28" stroke={RED} strokeWidth="4" /></Stamp>
  ),
  again: ({ inline }: { inline?: boolean }) => (
    <Stamp inline={inline} label="again"><path d="M30 25a11 11 0 1 1-1.6-12.5" stroke={BLUE} strokeWidth="4" /><path d="M30.5 5.5v8h-8" stroke={BLUE} strokeWidth="4" /></Stamp>
  ),
};
const emoteKeys = Object.keys(emotes) as (keyof typeof emotes)[];

function Defs() {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden>
      <filter id="stub-rough"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4" /><feDisplacementMap in="SourceGraphic" scale="1.6" /><feComponentTransfer><feFuncA type="discrete" tableValues="0 1 1 1 0.85 1" /></feComponentTransfer></filter>
    </svg>
  );
}
function Perf() { return <div className="stub-perf" aria-hidden />; }
function Tabs({ active }: { active: "quest" | "journal" | "you" }) {
  const items = [{ id: "quest", l: "ticket", I: Icon.compass }, { id: "journal", l: "stubs", I: Icon.layers }, { id: "you", l: "card", I: Icon.user }] as const;
  return (
    <nav className="stub-tabs" aria-label="main">
      {items.map(({ id, l, I }) => <button key={id} type="button" aria-current={active === id ? "page" : undefined}><I size={22} /><span>{l}</span></button>)}
    </nav>
  );
}

export function Stub() {
  return (
    <>
      <Phone label="quest card" className="stub">
        <Defs />
        <article className="stub-ticket">
          <div className="stub-head"><span>larper · side quest</span><span className="stub-mono">no. {quest.serial}</span></div>
          <PhotoSlot className="stub-photo" />
          <h1 className="stub-h1">{quest.title}</h1>
          <dl className="stub-seg">
            <div><dt>place</dt><dd>{quest.place}</dd></div>
            <div><dt>where</dt><dd>{quest.hood}</dd></div>
            <div><dt>walk</dt><dd className="stub-mono">12 min · {quest.distance}</dd></div>
            <div><dt>closes</dt><dd className="stub-mono">9:00 pm</dd></div>
          </dl>
          <div className="stub-why">
            <p className="stub-label">why this place</p>
            {quest.reasons.map((r) => <p key={r} className="stub-line">{r}</p>)}
          </div>
          <Perf />
          <div className="stub-tear">
            <span className="stub-barcode">*{quest.serial}*</span>
            <span className="stub-small">admit one · today only</span>
          </div>
        </article>
        <div className="stub-actions">
          <button type="button" className="stub-pass">not today</button>
          <button type="button" className="stub-go">take the ticket</button>
        </div>
        <Tabs active="quest" />
      </Phone>

      <Phone label="deck" className="stub">
        <section className="stub-board">
          <div className="stub-board-head"><h1 className="stub-h1 stub-h1-sm">Up next</h1><span className="stub-small">in the order they print</span></div>
          <div className="stub-board-cols stub-label" aria-hidden><span>day</span><span>place</span><span>closes</span></div>
          <ul>
            {[...deck].map((q, i) => (
              <li key={q.id}>
                <button type="button">
                  <span className={`stub-mono stub-day ${i === 0 ? "is-now" : ""}`}>{["today", "fri", "sat", "sun"][i]}</span>
                  <span className="stub-board-main"><strong>{q.place}</strong><span>{q.kind} · {q.hood}</span>{i === 3 && <span className="stub-flag">hours unverified</span>}</span>
                  <span className="stub-mono stub-time">{["9 pm", "2 am", "7 pm", "4 pm"][i]}</span>
                </button>
              </li>
            ))}
          </ul>
          <p className="stub-small stub-board-foot">One ticket prints each morning.</p>
        </section>
        <Tabs active="quest" />
      </Phone>

      <Phone label="check-in" className="stub">
        <article className="stub-ticket stub-ticket-short">
          <div className="stub-head"><span>{quest.place}</span><span className="stub-mono">no. {quest.serial}</span></div>
          <p className="stub-mono stub-dist">{checkIn.distanceAway} from the door</p>
          <h1 className="stub-h1">You’re here. It counts.</h1>
          <div className="stub-stamped" aria-hidden>{emotes["made-it"]({})}</div>
        </article>
        <section className="stub-pad">
          <p className="stub-label">stamp it</p>
          <div className="stub-react">
            {emoteKeys.map((k) => {
              const E = emotes[k];
              return <button key={k} type="button" aria-pressed={k === "worth-it"} aria-label={k.replace(/-/g, " ")}><E /><span className="stub-mono">:{k}:</span></button>;
            })}
          </div>
          <p className="stub-label">note</p>
          <div className="stub-field"><Note text={checkIn.note} emotes={emotes} /></div>
        </section>
        <div className="stub-actions"><button type="button" className="stub-go stub-wide">keep the stub</button></div>
        <Tabs active="quest" />
      </Phone>

      <Phone label="journal entry" className="stub">
        <div className="stub-pile" aria-hidden><i /><i /></div>
        <article className="stub-receipt">
          <p className="stub-mono stub-center">LARPER</p>
          <p className="stub-mono stub-center stub-small">stub no. {journalEntry.number} · {journalEntry.date} · {journalEntry.time}</p>
          <h1 className="stub-h1 stub-h1-sm stub-center">{quest.place}</h1>
          <p className="stub-mono stub-center stub-small">{quest.kind} · {quest.hood}</p>
          <div className="stub-rule" />
          <div className="stub-mono stub-items">
            {checkIn.did.map((d) => <p key={d}><span>{d}</span><span>did</span></p>)}
            {checkIn.skipped.map((d) => <p key={d} className="is-skip"><span>{d}</span><span>skipped</span></p>)}
            <p><span>open on arrival</span><span>yes</span></p>
          </div>
          <div className="stub-rule" />
          <Note text={checkIn.note} emotes={emotes} className="stub-note" />
          <PhotoSlot className="stub-photo stub-photo-sm" />
          <div className="stub-receipt-stamp">{emotes["worth-it"]({})}</div>
        </article>
        <Tabs active="journal" />
      </Phone>

      <Phone label="profile" className="stub">
        <section className="stub-card">
          <div className="stub-head"><span>member card</span><span className="stub-mono">{profile.since}</span></div>
          <h1 className="stub-name">{profile.name}</h1>
          <p className="stub-mono stub-small">{profile.handle}</p>
          <p className="stub-label stub-punch-label">{profile.checkIns} of {profile.quests} quests punched</p>
          <div className="stub-punch" aria-hidden>
            {Array.from({ length: profile.quests }, (_, i) => <i key={i} className={i < profile.checkIns ? "is-punched" : undefined} />)}
          </div>
        </section>
        <section className="stub-pad">
          <p className="stub-label">currently</p>
          <p className="stub-cur">{profile.currently}</p>
          <p className="stub-label">neighborhoods stamped</p>
          <ul className="stub-hoods">{profile.hoodList.map((h, i) => <li key={h}>{i % 3 === 1 ? emotes.again({ inline: true }) : emotes["made-it"]({ inline: true })}<span>{h}</span></li>)}</ul>
        </section>
        <Tabs active="you" />
      </Phone>
    </>
  );
}
