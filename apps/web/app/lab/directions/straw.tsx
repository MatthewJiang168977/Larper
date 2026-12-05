import type { CSSProperties, ReactNode } from "react";
import { checkIn, deck, journalEntry, profile, quest } from "./fixture";
import { Icon, Note, Phone, PhotoSlot } from "./shared";
import "./straw.css";

// A2 · Strawpage: the quest flow stays clean; the journal and profile are a hand-made collage.

const MOSS = "#1f3a2b";
function Face({ children, inline }: { children: ReactNode; inline?: boolean }) {
  const s = inline ? 22 : 34;
  return <svg width={s} height={s} viewBox="0 0 34 34" aria-hidden fill="none" stroke={MOSS} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{children}</svg>;
}
const emotes = {
  yippee: ({ inline }: { inline?: boolean }) => (
    <Face inline={inline}>
      <path d="M9 30c-2-6 0-14 8-14s10 8 8 14z" fill="#d4ec5a" />
      <path d="M10 19 5 11M24 19l5-8" /><path d="M13 22.5q1.2-1.6 2.4 0M18.6 22.5q1.2-1.6 2.4 0" /><path d="M15 26q2 1.5 4 0" />
      <path d="M4 8l1 2M30 8l-1 2M17 6v3" stroke="#e2553c" />
    </Face>
  ),
  "worth-it": ({ inline }: { inline?: boolean }) => (
    <Face inline={inline}>
      <path d="M4 22c0-7 6-12 13-12s13 5 13 12c-3 3-8 4-13 4s-10-1-13-4z" fill="#f7ecd2" />
      <path d="M11 11.5q1 2.5 0 4M17 10v4M23 11.5q-1 2.5 0 4" />
      <path d="M11.5 19.2c-1.3-1.6-3.2.3-1.4 1.8l1.4 1.1 1.4-1.1c1.8-1.5-.1-3.4-1.4-1.8zM22.5 19.2c-1.3-1.6-3.2.3-1.4 1.8l1.4 1.1 1.4-1.1c1.8-1.5-.1-3.4-1.4-1.8z" fill="#e2553c" stroke="#e2553c" strokeWidth="1" />
    </Face>
  ),
  closed: ({ inline }: { inline?: boolean }) => (
    <Face inline={inline}>
      <path d="M8 30c-3-5-2-13 4-17 2-1 3-4 5-6 2 2 3 5 5 6 6 4 7 12 4 17z" fill="#cdb8f2" />
      <path d="M12.5 21q1.5 1.2 3 0M18.5 21q1.5 1.2 3 0" /><path d="M15 26.5h4" />
      <path d="M25 6h4l-4 4h4" strokeWidth="1.4" />
    </Face>
  ),
  lost: ({ inline }: { inline?: boolean }) => (
    <Face inline={inline}>
      <path d="M6 28c-2-8 3-17 11-17s13 9 11 17z" fill="#ffc9b8" />
      <path d="M13 19.5a1.6 1.6 0 1 1-1.4-2.4 2.8 2.8 0 1 1-2.2 3.6M24 19.5a1.6 1.6 0 1 1-1.4-2.4 2.8 2.8 0 1 1-2.2 3.6" />
      <path d="M14.5 25.5q2.5-1.5 5 0" /><path d="M23 7q3-3 5 0t-2 4M26 13.5v.5" />
    </Face>
  ),
};
const emoteKeys = Object.keys(emotes) as (keyof typeof emotes)[];

/** A hand-drawn frame: a slightly wobbly stroke, never a ruled black box. */
function Scribble({ color = MOSS }: { color?: string }) {
  return (
    <svg className="straw-scribble" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
      <path d="M2 4C26 0.5 60 3.8 97.5 1.2 99.6 24 96.6 62 98.6 97.4 72 99.8 34 95.8 1.4 98.8 3.2 66 0.4 34 2 4z" fill="none" stroke={color} strokeWidth="1.3" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}
function Tape({ style }: { style?: CSSProperties }) {
  return <span className="straw-tape" style={style} aria-hidden />;
}
function Star({ style, color = "#e2553c" }: { style?: CSSProperties; color?: string }) {
  return (
    <svg className="straw-doodle" style={style} width="26" height="26" viewBox="0 0 26 26" aria-hidden>
      <path d="M13 2.5l2.6 7.3 7.9.3-6.2 4.8 2.2 7.6L13 18l-6.5 4.5 2.2-7.6-6.2-4.8 7.9-.3z" fill={color} stroke={MOSS} strokeWidth="1.2" strokeLinejoin="round" />
    </svg>
  );
}
function Nav({ active }: { active: "quest" | "journal" | "you" }) {
  const items = [
    { id: "quest", label: "today", I: Icon.compass },
    { id: "journal", label: "journal", I: Icon.book },
    { id: "you", label: "my page", I: Icon.user },
  ] as const;
  return (
    <nav className="straw-nav" aria-label="main">
      {items.map(({ id, label, I }) => (
        <button key={id} type="button" aria-current={active === id ? "page" : undefined}><I size={22} /><span>{label}</span></button>
      ))}
    </nav>
  );
}

export function Straw() {
  return (
    <>
      <Phone label="quest card" className="straw straw-clean">
        <header className="straw-top"><span className="straw-logo">larper</span><span className="straw-date">thursday</span></header>
        <article className="straw-card">
          <PhotoSlot className="straw-photo" />
          <p className="straw-note-go">today’s quest</p>
          <h1 className="straw-h1">{quest.title}</h1>
          <p className="straw-place">{quest.place}, {quest.hood}</p>
          <ul className="straw-meta">
            <li><Icon.walk size={18} />{quest.walk}</li><li><Icon.clock size={18} />{quest.closes}</li>
          </ul>
          <h2 className="straw-h2">why this place</h2>
          <ul className="straw-why">{quest.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
        </article>
        <div className="straw-actions">
          <button type="button" className="straw-ghost">not today</button>
          <button type="button" className="straw-go">i’m going</button>
        </div>
        <Nav active="quest" />
      </Phone>

      <Phone label="deck" className="straw straw-clean">
        <header className="straw-top"><span className="straw-logo">larper</span><span className="straw-date">deck</span></header>
        <h1 className="straw-h1 straw-pad">Up next</h1>
        <p className="straw-sub straw-pad">One opens each morning, picked from these.</p>
        <ul className="straw-deck">
          {deck.map((q, i) => (
            <li key={q.id}>
              <button type="button">
                <PhotoSlot className="straw-thumb" label="photo" />
                <span className="straw-deck-main">
                  <strong>{q.place}</strong>
                  <span>{q.kind}</span>
                  <span className="straw-deck-meta">{q.hood} · {q.closes}</span>
                </span>
                {i === 0 && <span className="straw-today">today</span>}
              </button>
            </li>
          ))}
        </ul>
        <Nav active="quest" />
      </Phone>

      <Phone label="check-in" className="straw straw-clean">
        <header className="straw-top"><span className="straw-logo">larper</span><span className="straw-date">check in</span></header>
        <div className="straw-here">
          <svg width="132" height="132" viewBox="0 0 150 150" aria-hidden>
            <circle cx="75" cy="75" r="68" fill="none" stroke="#1f3a2b" strokeOpacity="0.25" strokeDasharray="3 6" />
            <circle cx="75" cy="75" r="44" fill="#d4ec5a" fillOpacity="0.55" />
            <circle cx="75" cy="75" r="9" fill="#1f3a2b" />
            <circle cx="98" cy="58" r="6" fill="#e2553c" />
          </svg>
          <h1 className="straw-h1">You’re here</h1>
          <p className="straw-sub">{checkIn.distanceAway} from the door. That counts.</p>
        </div>
        <h2 className="straw-h2 straw-pad">how was it</h2>
        <div className="straw-react">
          {emoteKeys.map((k) => {
            const E = emotes[k];
            return <button key={k} type="button" aria-pressed={k === "worth-it"} aria-label={k.replace(/-/g, " ")}><E /><span>:{k}:</span></button>;
          })}
        </div>
        <div className="straw-field">
          <Note text={checkIn.note} emotes={emotes} />
        </div>
        <button type="button" className="straw-go straw-wide">check in</button>
        <Nav active="quest" />
      </Phone>

      <Phone label="journal entry" className="straw straw-collage">
        <header className="straw-top"><span className="straw-logo">larper</span><span className="straw-date">journal</span></header>
        <div className="straw-journal">
          <p className="straw-pixel straw-stamp">no.{journalEntry.number} · {journalEntry.date}</p>
          <div className="straw-polaroid">
            <Tape style={{ left: 70, top: -10, transform: "rotate(-6deg)" }} />
            <PhotoSlot className="straw-pol-photo" />
            <p className="straw-hand">tsuru!! under the escalator</p>
          </div>
          <div className="straw-paper straw-entry-note">
            <Scribble />
            <h1 className="straw-entry-h">{quest.place}</h1>
            <p className="straw-entry-sub">{quest.kind}, {quest.hood} · {journalEntry.open}</p>
            <Note text={checkIn.note} emotes={emotes} className="straw-hand straw-entry-text" />
          </div>
          <div className="straw-did">
            <div className="straw-did-col"><p className="straw-pixel">did</p>{checkIn.did.map((d) => <p key={d} className="straw-hand">+ {d}</p>)}</div>
            <div className="straw-did-col"><p className="straw-pixel">skipped</p>{checkIn.skipped.map((d) => <p key={d} className="straw-hand">– {d}</p>)}</div>
          </div>
        </div>
        <Star style={{ right: 30, top: 92 }} />
        <Star style={{ right: 58, top: 128, transform: "scale(0.6)" }} color="#d4ec5a" />
        <Nav active="journal" />
      </Phone>

      <Phone label="profile" className="straw straw-collage straw-dense">
        <div className="straw-banner">
          <h1 className="straw-banner-name">{profile.name}</h1>
          <p className="straw-banner-sub">{profile.handle} · {profile.since}</p>
          <div className="straw-avatar" aria-hidden>{emotes.yippee({})}</div>
        </div>
        <div className="straw-grid">
          <div className="straw-paper straw-currently">
            <Scribble />
            <p className="straw-pixel">currently</p>
            <p className="straw-hand straw-big-hand">{profile.currently}</p>
          </div>
          <div className="straw-counter">
            <Tape style={{ left: 30, top: -9, transform: "rotate(5deg)", width: 54 }} />
            <p className="straw-pixel">places checked in</p>
            <p className="straw-digits">{String(profile.checkIns).padStart(5, "0")}</p>
          </div>
          <div className="straw-photos">
            {profile.recent.slice(0, 3).map((r, i) => (
              <figure key={r} style={{ transform: `rotate(${[-4, 3, -2][i]}deg)` }}>
                <PhotoSlot className="straw-mini" label="photo" />
                <figcaption className="straw-hand">{r.split(" ")[0]}</figcaption>
              </figure>
            ))}
          </div>
          <div className="straw-hoods" aria-label="neighborhoods">
            <p className="straw-pixel">been to</p>
            <p className="straw-hand straw-hood-line">
              {profile.hoodList.map((h, i) => <span key={h} className={i % 3 === 0 ? "is-marked" : undefined}>{h}</span>)}
            </p>
          </div>
          <div className="straw-guest">
            <p className="straw-pixel">my reactions</p>
            <ul>
              <li>{emotes["worth-it"]({ inline: true })}<span className="straw-hand"><b>Doyers Window</b> the dumpling window was real</span></li>
              <li>{emotes.lost({ inline: true })}<span className="straw-hand"><b>Tsuru</b> took me two laps to find it</span></li>
            </ul>
          </div>
          <div className="straw-made"><span className="straw-pixel">( ˘▽˘)っ made by moth</span><button type="button" className="straw-edit">edit my page</button></div>
        </div>
        <Star style={{ left: 300, top: 120 }} color="#d4ec5a" />
        <Nav active="you" />
      </Phone>
    </>
  );
}
