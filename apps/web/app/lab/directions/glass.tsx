import type { ReactNode } from "react";
import { checkIn, deck, journalEntry, profile, quest } from "./fixture";
import { Icon, Note, Phone, PhotoSlot } from "./shared";
import "./glass.css";

// B2 · Glass: the city fills the screen and the UI floats on it as frosted panels.

function Glyph({ children, inline, label }: { children: ReactNode; inline?: boolean; label: string }) {
  const s = inline ? 20 : 26;
  return (
    <svg width={s} height={s} viewBox="0 0 24 24" role="img" aria-label={label} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      {children}
    </svg>
  );
}
const emotes = {
  "made-it": ({ inline }: { inline?: boolean }) => (
    <Glyph inline={inline} label="made it"><path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z" fill="#00875a" stroke="#00875a" /><path d="M9.2 10l2 2 3.6-3.8" stroke="#fff" /></Glyph>
  ),
  "worth-it": ({ inline }: { inline?: boolean }) => (
    <Glyph inline={inline} label="worth it"><path d="M12 3l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4z" fill="#f2b300" stroke="#b07f00" /><path d="M18.5 16.5l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z" fill="#f2b300" stroke="#b07f00" strokeWidth="1" /></Glyph>
  ),
  closed: ({ inline }: { inline?: boolean }) => (
    <Glyph inline={inline} label="closed"><rect x="5.5" y="10.5" width="13" height="10" rx="2.5" fill="#5b6270" stroke="#5b6270" /><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" stroke="#5b6270" /></Glyph>
  ),
  busy: ({ inline }: { inline?: boolean }) => (
    <Glyph inline={inline} label="busy"><circle cx="8" cy="8.5" r="2.6" fill="#e0563f" stroke="#e0563f" /><circle cx="16" cy="8.5" r="2.6" fill="#e0563f" stroke="#e0563f" /><path d="M3.5 19c.6-3.4 2.4-5 4.5-5s3.9 1.6 4.5 5M11.5 19c.6-3.4 2.4-5 4.5-5s3.9 1.6 4.5 5" stroke="#e0563f" /></Glyph>
  ),
};
const emoteKeys = Object.keys(emotes) as (keyof typeof emotes)[];

/** An abstract street map, drawn for the prototype. Not real geography. */
function CityMap({ route, fence, dots }: { route?: boolean; fence?: boolean; dots?: boolean }) {
  return (
    <svg className="glass-map" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <rect width="390" height="844" fill="#dfe1dc" />
      <path d="M-20 640 Q120 600 210 690 T420 700 V900 H-20z" fill="#bcd2db" />
      <rect x="236" y="120" width="150" height="190" rx="6" fill="#c8dcc0" transform="rotate(-29 300 210)" />
      <g stroke="#f7f7f4" strokeWidth="9" transform="rotate(-29 195 422)">
        {Array.from({ length: 14 }, (_, i) => <line key={`h${i}`} x1="-300" x2="700" y1={-120 + i * 82} y2={-120 + i * 82} />)}
        {Array.from({ length: 10 }, (_, i) => <line key={`v${i}`} y1="-300" y2="1100" x1={-200 + i * 96} x2={-200 + i * 96} />)}
      </g>
      <path d="M-30 300 L420 520" stroke="#f9e9b9" strokeWidth="14" />
      {route && <path d="M112 420 C140 380 170 350 210 330 S262 290 262 238" fill="none" stroke="#0e1116" strokeWidth="4.5" strokeDasharray="1 10" strokeLinecap="round" />}
      {fence && <circle cx="196" cy="340" r="92" fill="#00875a" fillOpacity="0.16" stroke="#00875a" strokeOpacity="0.55" strokeWidth="2" />}
      {route && <g><circle cx="112" cy="420" r="16" fill="#2f7cf6" fillOpacity="0.2" /><circle cx="112" cy="420" r="7" fill="#2f7cf6" stroke="#fff" strokeWidth="3" /></g>}
      {route && <g transform="translate(262 238)"><path d="M0 0c-9-10-15-17-15-25a15 15 0 0 1 30 0c0 8-6 15-15 25z" fill="#0e1116" /><circle cy="-25" r="5.5" fill="#fff" /></g>}
      {fence && <g><circle cx="214" cy="356" r="7" fill="#2f7cf6" stroke="#fff" strokeWidth="3" /><g transform="translate(196 330)"><path d="M0 0c-9-10-15-17-15-25a15 15 0 0 1 30 0c0 8-6 15-15 25z" fill="#0e1116" /><circle cy="-25" r="5.5" fill="#fff" /></g></g>}
      {dots && [[90, 210], [140, 280], [230, 190], [300, 330], [180, 420], [260, 470], [110, 520], [320, 560], [200, 600]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i === 0 ? 9 : 7} fill={i === 0 ? "#00875a" : "#0e1116"} stroke="#fff" strokeWidth="3" />
      ))}
    </svg>
  );
}
function Chip({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={`glass-chip ${className ?? ""}`}>{children}</div>;
}
function Tabs({ active }: { active: "quest" | "journal" | "you" }) {
  const items = [{ id: "quest", l: "today", I: Icon.compass }, { id: "journal", l: "journal", I: Icon.book }, { id: "you", l: "you", I: Icon.user }] as const;
  return (
    <nav className="glass-tabs glass" aria-label="main">
      {items.map(({ id, l, I }) => <button key={id} type="button" aria-current={active === id ? "page" : undefined} aria-label={l}><I size={22} />{active === id && <span>{l}</span>}</button>)}
    </nav>
  );
}

export function Glass() {
  return (
    <>
      <Phone label="quest card" className="glassd">
        <CityMap route />
        <Chip className="glass-top">today · closes <span className="glass-mono">9pm</span></Chip>
        <section className="glass glass-sheet">
          <div className="glass-sheet-head">
            <PhotoSlot className="glass-thumb" label="photo" />
            <div>
              <p className="glass-place">{quest.place}</p>
              <p className="glass-dim">{quest.kind} · {quest.hood}</p>
            </div>
          </div>
          <h1 className="glass-h1">{quest.title}</h1>
          <p className="glass-metrics"><span className="glass-mono">{quest.distance}</span><span>{quest.walk}</span></p>
          <ul className="glass-why">{quest.reasons.map((r) => <li key={r}><Icon.check size={16} />{r}</li>)}</ul>
          <div className="glass-actions">
            <button type="button" className="glass-btn">not today</button>
            <button type="button" className="glass-go"><Icon.walk size={20} />start walking</button>
          </div>
        </section>
      </Phone>

      <Phone label="deck" className="glassd glass-feed">
        <PhotoSlot className="glass-full" />
        <div className="glass-scrim" aria-hidden />
        <Chip className="glass-top">deck · today first</Chip>
        <div className="glass-caption">
          <p className="glass-caption-place">{quest.place} · {quest.hood}</p>
          <h1 className="glass-h1 glass-h1-light">{quest.title}</h1>
          <p className="glass-caption-meta"><span className="glass-mono">{quest.distance}</span> · closes <span className="glass-mono">9pm</span></p>
          <div className="glass-actions">
            <button type="button" className="glass glass-btn">not today</button>
            <button type="button" className="glass-go"><Icon.walk size={20} />start walking</button>
          </div>
        </div>
        <button type="button" className="glass-next glass">
          <span className="glass-dim">fri</span><strong>{deck[1].place}</strong><span className="glass-dim">{deck[1].hood}</span>
        </button>
      </Phone>

      <Phone label="check-in" className="glassd">
        <CityMap fence />
        <Chip className="glass-top glass-top-ok"><Icon.check size={16} />inside · <span className="glass-mono">40 m</span> away</Chip>
        <section className="glass glass-sheet">
          <h1 className="glass-h1">You’re at {quest.place}</h1>
          <p className="glass-dim">You’re inside the circle, so this counts.</p>
          <div className="glass-react">
            {emoteKeys.map((k) => {
              const E = emotes[k];
              return <button key={k} type="button" aria-pressed={k === "worth-it"} aria-label={k.replace(/-/g, " ")}><E /><span>:{k}:</span></button>;
            })}
          </div>
          <div className="glass-field"><Note text={checkIn.note} emotes={emotes} /></div>
          <button type="button" className="glass-go glass-wide"><Icon.check size={20} />check in</button>
        </section>
      </Phone>

      <Phone label="journal entry" className="glassd glass-entry">
        <PhotoSlot className="glass-hero" />
        <div className="glass-entry-top">
          <button type="button" className="glass glass-round" aria-label="back"><Icon.back size={22} /></button>
          <Chip>no. {journalEntry.number}</Chip>
          <button type="button" className="glass glass-round" aria-label="more"><Icon.more size={22} /></button>
        </div>
        <section className="glass glass-card">
          <p className="glass-dim">thu, dec 3 · <span className="glass-mono">4:12 pm</span> · {journalEntry.open}</p>
          <h1 className="glass-h1">{quest.place}</h1>
          <Note text={checkIn.note} emotes={emotes} className="glass-text" />
          <div className="glass-pills">
            {checkIn.did.map((d) => <span key={d} className="glass-pill"><Icon.check size={14} />{d}</span>)}
            {checkIn.skipped.map((d) => <span key={d} className="glass-pill is-skip"><Icon.x size={14} />{d}</span>)}
          </div>
          <p className="glass-reacted"><span aria-hidden>{emotes["worth-it"]({})}</span> worth it</p>
        </section>
        <Tabs active="journal" />
      </Phone>

      <Phone label="profile" className="glassd">
        <CityMap dots />
        <section className="glass glass-profile">
          <div className="glass-avatar" aria-hidden>{profile.name[0]}</div>
          <div>
            <h1 className="glass-h1">{profile.name}</h1>
            <p className="glass-dim">{profile.handle} · {profile.since}</p>
          </div>
        </section>
        <section className="glass glass-stats">
          <p><b>{profile.checkIns}</b> check-ins across <b>{profile.hoods}</b> neighborhoods. {profile.streak}.</p>
          <p className="glass-dim">currently {profile.currently}. Each dot on the map is a place you checked in.</p>
          <ul className="glass-recent">
            {profile.recent.slice(0, 3).map((r) => <li key={r}><span className="glass-dot" />{r}</li>)}
          </ul>
        </section>
        <Tabs active="you" />
      </Phone>
    </>
  );
}
