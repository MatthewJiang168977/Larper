import type { ReactNode } from "react";
import { checkIn, deck, journalEntry, profile, quest } from "./fixture";
import { Icon, Note, Phone, PhotoSlot } from "./shared";
import "./neon.css";

// B1 · After hours: dark asphalt, quiet UI, and exactly one lit sign per screen.

function Tube({ children, color, inline, label }: { children: ReactNode; color: string; inline?: boolean; label: string }) {
  const s = inline ? 22 : 34;
  return (
    <svg width={s} height={s} viewBox="0 0 34 34" role="img" aria-label={label} fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="neon-tube" style={{ color }}>
      {children}
    </svg>
  );
}
const emotes = {
  "made-it": ({ inline }: { inline?: boolean }) => (
    <Tube inline={inline} color="#7af0ff" label="made it"><path d="M6 24c4-10 10-14 20-14" /><path d="M20 5l6 5-5 6" /></Tube>
  ),
  "worth-it": ({ inline }: { inline?: boolean }) => (
    <Tube inline={inline} color="#ff6b5b" label="worth it"><path d="M17 28S5 20.5 5 12.5A6 6 0 0 1 17 10a6 6 0 0 1 12 2.5C29 20.5 17 28 17 28z" /></Tube>
  ),
  closed: ({ inline }: { inline?: boolean }) => (
    <Tube inline={inline} color="#8a8f99" label="closed"><path d="M9 9l16 16M25 9 9 25" strokeDasharray="5 3" /></Tube>
  ),
  "open-late": ({ inline }: { inline?: boolean }) => (
    <Tube inline={inline} color="#ffb547" label="open late"><path d="M22 6.5A11 11 0 1 0 27.5 22 9 9 0 0 1 22 6.5z" /><path d="M27 6v4M25 8h4" strokeWidth="1.8" /></Tube>
  ),
};
const emoteKeys = Object.keys(emotes) as (keyof typeof emotes)[];

function Sign({ children, color = "red", off, small, className }: { children: ReactNode; color?: "red" | "cyan" | "amber"; off?: boolean; small?: boolean; className?: string }) {
  return <span className={`neon-sign neon-${color} ${off ? "is-off" : ""} ${small ? "is-small" : ""} ${className ?? ""}`}>{children}</span>;
}
function Top({ title }: { title: string }) {
  return (
    <header className="neon-top"><span className="neon-brand">larper</span><span>{title}</span><span className="neon-time">7:48 pm</span></header>
  );
}
function Tabs({ active }: { active: "quest" | "journal" | "you" }) {
  const items = [{ id: "quest", l: "tonight", I: Icon.compass }, { id: "journal", l: "log", I: Icon.book }, { id: "you", l: "you", I: Icon.user }] as const;
  return (
    <nav className="neon-tabs" aria-label="main">
      {items.map(({ id, l, I }) => <button key={id} type="button" aria-current={active === id ? "page" : undefined}><I size={22} /><span>{l}</span></button>)}
    </nav>
  );
}

export function Neon() {
  return (
    <>
      <Phone label="quest card" className="neon">
        <Top title="today's quest" />
        <div className="neon-window">
          <PhotoSlot className="neon-photo" />
          <Sign className="neon-hang">{quest.sign}</Sign>
        </div>
        <div className="neon-pad">
          <h1 className="neon-h1">{quest.title}</h1>
          <p className="neon-place">{quest.place} · {quest.hood}</p>
          <ul className="neon-meta">
            <li><Icon.walk size={18} />{quest.walk}</li>
            <li><Icon.clock size={18} />{quest.closes}</li>
          </ul>
          <ul className="neon-why">{quest.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
        </div>
        <div className="neon-actions">
          <button type="button" className="neon-pass">not tonight</button>
          <button type="button" className="neon-go">go</button>
        </div>
        <Tabs active="quest" />
      </Phone>

      <Phone label="deck" className="neon">
        <Top title="deck" />
        <div className="neon-pad">
          <h1 className="neon-h1">This week</h1>
          <p className="neon-sub">A sign lights up on its day.</p>
        </div>
        <ul className="neon-street">
          {deck.map((q, i) => (
            <li key={q.id}>
              <button type="button">
                <span aria-hidden><Sign off={i !== 0} small>{q.sign}</Sign></span>
                <span className="neon-street-main"><strong>{q.place}</strong><span>{q.kind} · {q.hood}</span></span>
                <span className="neon-street-side">{i === 0 ? "tonight" : ["", "fri", "sat", "sun"][i]}</span>
              </button>
            </li>
          ))}
        </ul>
        <Tabs active="quest" />
      </Phone>

      <Phone label="check-in" className="neon">
        <Top title="check in" />
        <div className="neon-pad neon-center">
          <Sign color="cyan" className="neon-flicker">you’re here</Sign>
          <p className="neon-big">{checkIn.distanceAway} from the door.</p>
          <p className="neon-sub">That counts.</p>
        </div>
        <div className="neon-pad">
          <h2 className="neon-label">react</h2>
          <div className="neon-react">
            {emoteKeys.map((k) => {
              const E = emotes[k];
              return <button key={k} type="button" aria-pressed={k === "worth-it"} aria-label={k.replace(/-/g, " ")}><E /><span>:{k}:</span></button>;
            })}
          </div>
          <h2 className="neon-label">note</h2>
          <div className="neon-field"><Note text={checkIn.note} emotes={emotes} /></div>
        </div>
        <div className="neon-actions"><button type="button" className="neon-go neon-wide">save to the log</button></div>
        <Tabs active="quest" />
      </Phone>

      <Phone label="journal entry" className="neon">
        <Top title="log" />
        <div className="neon-pad">
          <p className="neon-stamp">no. {journalEntry.number} · {journalEntry.date} · {journalEntry.time}</p>
          <Sign color="amber" className="neon-entry-sign">{quest.sign}</Sign>
          <h1 className="neon-h1 neon-h1-sm">{quest.place}</h1>
          <p className="neon-place">{quest.kind} · {quest.hood} · {journalEntry.open}</p>
          <PhotoSlot className="neon-photo neon-photo-sm" />
          <Note text={checkIn.note} emotes={emotes} className="neon-text" />
          <dl className="neon-ledger">
            <div><dt>did</dt><dd>{checkIn.did.join(", ")}</dd></div>
            <div><dt>skipped</dt><dd>{checkIn.skipped.join(", ")}</dd></div>
            <div><dt>reaction</dt><dd className="neon-reacted">{emotes["worth-it"]({ inline: true })} worth it</dd></div>
          </dl>
        </div>
        <Tabs active="journal" />
      </Phone>

      <Phone label="profile" className="neon">
        <Top title="you" />
        <div className="neon-pad">
          <h1 className="neon-name">{profile.name}</h1>
          <p className="neon-sub">{profile.handle} · {profile.since}</p>
          <p className="neon-stats"><b>{profile.checkIns}</b> places checked in · <b>{profile.hoods}</b> neighborhoods · <b>{profile.quests}</b> quests offered</p>
          <p className="neon-cur"><span>currently</span> {profile.currently}</p>
          <h2 className="neon-label">your wall of signs</h2>
        </div>
        <ul className="neon-wall" aria-label="places you've checked in">
          <li><Sign small color="red">Tsuru</Sign></li>
          {["Flashbulb", "Cassette", "Kimbap", "Doyers", "Vine Press", "Paloma", "Bodega 9"].map((s) => <li key={s}><Sign small off>{s}</Sign></li>)}
        </ul>
        <p className="neon-pad neon-hint">The newest place stays lit for a week.</p>
        <Tabs active="you" />
      </Phone>
    </>
  );
}
