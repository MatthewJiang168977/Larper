import type { CSSProperties, ReactNode } from "react";
import { checkIn, deck, journalEntry, profile, quest } from "../directions/fixture";
import { Icon, Note, Phone } from "../directions/shared";
import { Mascot, MascotIcon, type Mood } from "./mascot";
import { Pet } from "./pet";

// Same sample content as /lab/directions. The one addition: a closed place in the deck,
// for the sleeping mascot.
//
// One mascot per screen, and it's the pet (pet.tsx): it starts at its post, doing something
// for that screen, then has a life of its own.
//   quest card  talks, in a peach bubble     deck     asleep on the closed place
//   check-in    asks how it went             profile  sits on the desktop, proud
//   journal     away; it wanders in now and then, dragging something
// The six faces in the check-in picker are the emote set, like emoji, not a second mascot.
// The things it drags in are made of the blob too. No other art.

const emote = (mood: Mood) =>
  function Emote({ inline }: { inline?: boolean }) {
    return <Mascot mood={mood} size={inline ? 28 : 48} />;
  };
const emotes = {
  "made-it": emote("made-it"),
  "worth-it": emote("worth-it"),
  closed: emote("closed"),
  lost: emote("lost"),
  "line-too-long": emote("line-too-long"),
  suspicious: emote("suspicious"),
};
const emoteKeys = Object.keys(emotes) as (keyof typeof emotes)[];

// Where the deck's sleeper and the check-in asker sit, in screen pixels (measured).
// naps beside the window, not on a row: rows are buttons
const DECK_HOME = { x: 300, y: 476 };
const ASK_HOME = { x: 16, y: 150 };

/** Staggered entrance: the index is the element's place in the queue. */
const enter = (i: number) => ({ "--i": i }) as CSSProperties;

/** The small header bar: mascot icon, wordmark, screen name, time. */
function Top({ name }: { name: string }) {
  return (
    <header className="a1-top a1-in" style={enter(0)}>
      <MascotIcon size={26} />
      <span className="a1-brand">larper</span>
      <h1 className="a1-where">{name}</h1>
      <span className="a1-time">4:02 pm</span>
    </header>
  );
}

function Lights() {
  return <span className="a1-lights" aria-hidden><i /><i /><i /></span>;
}

function Win({ title, file, children, i }: { title: string; file: string; children: ReactNode; i: number }) {
  return (
    <figure className="a1-figure a1-in" style={enter(i)}>
      <div className="a1-win">
        <div className="a1-win-title">
          <Lights />
          <span>{title}</span>
        </div>
        {children}
      </div>
      <figcaption className="a1-file">{file}</figcaption>
    </figure>
  );
}

function Photo({ caption, tone, small }: { caption: string; tone: "tea" | "dusk"; small?: boolean }) {
  return (
    <div className={`a1-photo is-${tone} ${small ? "is-small" : ""}`} role="img" aria-label={`place photo (placeholder): ${caption}`}>
      <span className="a1-photo-tag">place photo</span>
      <span className="a1-photo-caption">{caption}</span>
    </div>
  );
}

function Dock({ active }: { active: "quest" | "journal" | "you" }) {
  const items = [
    { id: "quest", label: "quest", icon: Icon.compass },
    { id: "journal", label: "journal", icon: Icon.book },
    { id: "you", label: "you", icon: Icon.user },
  ] as const;
  return (
    <nav className="a1-dock" aria-label="main">
      {items.map(({ id, label, icon: I }) => (
        <button key={id} type="button" aria-current={active === id ? "page" : undefined}>
          <I size={22} /><span>{label}</span>
        </button>
      ))}
    </nav>
  );
}

function QuestCard() {
  return (
    <Phone label="quest card" className="a1-screen is-quest">
      <Top name="today" />
      <Win
        title="today's quest"
        file="tsuru-tea.jpg"
        i={3}
      >
        <Photo tone="tea" caption="the counter, downstairs" />
        <div className="a1-body">
          <h2 className="a1-title a1-in" style={enter(4)}>{quest.title}</h2>
          <p className="a1-place a1-in" style={enter(5)}>{quest.place} <span>· {quest.hood}</span></p>
          <ul className="a1-meta a1-in" style={enter(6)}>
            <li><Icon.walk size={18} />{quest.walk}</li>
            <li><Icon.clock size={18} />{quest.closes}</li>
          </ul>
          <div className="a1-why a1-in" style={enter(7)}>
            <h3>why this place</h3>
            <ul>{quest.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
          </div>
        </div>
        <div className="a1-actions a1-in" style={enter(8)}>
          <button type="button" className="a1-quiet">not today</button>
          <button type="button" className="a1-primary">accept quest</button>
        </div>
      </Win>
      <Pet size={104} home={{ x: -6, y: 56 }} pose="talk" say="ok this one’s good. trust me" calm label={"the blob. press to boop it, press f or double-click to send it fetching, or drag it around."} />
      <Dock active="quest" />
    </Phone>
  );
}

function Deck() {
  const when = ["today", "fri", "sat", "sun"];
  return (
    <Phone label="deck" className="a1-screen is-deck">
      <Top name="deck" />
      <div className="a1-stack">
        <Win
          title="4 quests"
          file="up-next.txt"
          i={1}
        >
          <ul className="a1-list">
            {deck.map((q, n) => (
              <li key={q.id} className={`a1-in ${n === 0 ? "is-today" : ""}`} style={enter(n + 2)}>
                <button type="button">
                  <span className="a1-list-ico">
                    {n === 2 ? <Mascot mood="closed" size={36} label={null} /> : <Icon.pin size={20} />}
                  </span>
                  <span className="a1-list-main">
                    <strong>{q.place}</strong>
                    <span>{q.kind}</span>
                    <span>{n === 2 ? "closed today. opens saturday" : q.hood}</span>
                  </span>
                  <span className="a1-list-side">{when[n]}</span>
                </button>
              </li>
            ))}
          </ul>
          <p className="a1-foot">one unlocks each morning. the rest wait here.</p>
        </Win>
      </div>
      <Pet size={48} home={DECK_HOME} pose="closed" rest="nap" label={"the blob. press to boop it, press f or double-click to send it fetching, or drag it around."} />
      <Dock active="quest" />
    </Phone>
  );
}

function CheckIn() {
  return (
    <Phone label="check-in" className="a1-screen is-checkin">
      <Top name="check in" />
      <div className="a1-chat" role="log" aria-label="check-in">
        <p className="a1-bub is-me a1-in" style={enter(1)}>i’m at tsuru</p>
        <div className="a1-ask a1-in" style={enter(2)}>
          <span className="a1-ask-spot" aria-hidden />
          <div>
            <p className="a1-bub is-them is-peach is-counted">{checkIn.distanceAway}. that counts.</p>
            <p className="a1-bub is-them is-peach">how was it? add a note, or don’t.</p>
          </div>
        </div>
      </div>
      <Win
        title="how it went"
        file="note-to-self.txt"
        i={4}
      >
        <div className="a1-react">
          {emoteKeys.map((k) => {
            const E = emotes[k];
            return (
              <button key={k} type="button" aria-pressed={k === "worth-it"} aria-label={k.replace(/-/g, " ")}>
                <E /><span>:{k}:</span>
              </button>
            );
          })}
        </div>
        <label className="a1-label" htmlFor="a1-note">note</label>
        <textarea id="a1-note" className="a1-note" rows={2} defaultValue={checkIn.note} />
        <div className="a1-actions"><button type="button" className="a1-quiet">cancel</button><button type="button" className="a1-primary">save to journal</button></div>
      </Win>
      <Pet size={64} home={ASK_HOME} pose="ask" label={"the blob. press to boop it, press f or double-click to send it fetching, or drag it around."} />
      <Dock active="quest" />
    </Phone>
  );
}

function Entry() {
  return (
    <Phone label="journal entry" className="a1-screen is-journal">
      <Top name="journal" />
      <button type="button" className="a1-back a1-in" style={enter(1)}><Icon.back size={18} />all entries</button>
      <Win
        title={`entry ${journalEntry.number}`}
        file="thu-dec-3.jpg"
        i={2}
      >
        <Photo tone="dusk" caption="soft serve, 4:12" small />
        <div className="a1-body is-last">
          <p className="a1-when a1-in" style={enter(3)}>{journalEntry.date} · {journalEntry.time}</p>
          <h2 className="a1-title">{quest.place}</h2>
          <p className="a1-place">{quest.kind} <span>· {quest.hood} · {journalEntry.open}</span></p>
          {/* The person's note keeps the case they typed. */}
          <Note text={checkIn.note} emotes={emotes} className="a1-text a1-typed" />
          <ul className="a1-tags a1-in" style={enter(4)}>
            {checkIn.did.map((d) => <li key={d}><Icon.check size={16} />{d}</li>)}
            {checkIn.skipped.map((d) => <li key={d} className="is-skip"><Icon.x size={16} />skipped {d}</li>)}
          </ul>
        </div>
      </Win>
      <Pet size={64} home={{ x: 420, y: 610 }} pose="idle" label={"the blob. press to boop it, press f or double-click to send it fetching, or drag it around."} />
      <Dock active="journal" />
    </Phone>
  );
}

/** A small desktop window. Content on the profile always lives in one of these. */
function DWin({ title, x, y, w, i, className, children }: { title: string; x: number; y: number; w: number; i: number; className?: string; children: ReactNode }) {
  return (
    <section className={`a1-dw a1-in ${className ?? ""}`} style={{ left: x, top: y, width: w, ...enter(i) }} aria-label={title}>
      <div className="a1-dw-bar"><Lights /><span>{title}</span></div>
      {children}
    </section>
  );
}

// "Your desktop": a wallpaper behind everything, windows on top, neighborhoods as desktop
// icons, the pet sitting on the desk. All coordinates are in the 390 x 844 screen.
function Profile() {
  const tints = [34, 48, 62, 40, 54, 28].map((p) => `color-mix(in srgb, var(--accent) ${p}%, #fff)`);
  const spec = [
    ["quests offered", profile.quests],
    ["check-ins", profile.checkIns],
    ["neighborhoods", profile.hoods],
    ["streak", profile.streak],
    ["currently", profile.currently],
  ] as const;
  const photos = [
    { file: "tea.jpg", caption: "tsuru, dec 3", tone: "tea" },
    { file: "room.jpg", caption: "flashbulb room", tone: "dusk" },
    { file: "cone.jpg", caption: "soft serve, 4:12", tone: "tea" },
  ] as const;
  const prompts = [
    { q: "my class", a: "basement scout. i find the door nobody uses.", x: 12, y: 480 },
    { q: "a perfect thursday is…", a: "a long walk to a short line, then soft serve.", x: 86, y: 568 },
    { q: "hill i’ll die on", a: "the best seat is the one by the radiator.", x: 12, y: 652 },
  ];
  return (
    <Phone label="profile" className="a1-screen is-desktop">
      <Top name="you" />

      <DWin title="about this larper" x={12} y={58} w={258} i={1} className="is-about">
        <div className="a1-dw-body">
          <h2 className="a1-title">{profile.name}</h2>
          <p className="a1-place"><span>{profile.handle} · {profile.since}</span></p>
          <dl className="a1-spec">
            {spec.map(([k, v]) => (
              <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
            ))}
          </dl>
        </div>
      </DWin>

      <ul className="a1-folders a1-in" style={enter(2)} aria-label="neighborhoods">
        {profile.hoodList.slice(0, 5).concat(`+${profile.hoodList.length - 5} more`).map((h, n) => (
          <li key={h}>
            <button type="button">
              <svg width="38" height="30" viewBox="0 0 46 36" aria-hidden>
                <path d="M2 6a3 3 0 0 1 3-3h12l4 4h20a3 3 0 0 1 3 3v21a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3z" style={{ fill: tints[n], stroke: "#1a1a1a", strokeWidth: 1.4 }} />
                <path d="M3 12.5h40" stroke="#fff" strokeWidth="1.5" strokeOpacity="0.8" />
              </svg>
              <span>{h}</span>
            </button>
          </li>
        ))}
      </ul>

      {photos.map((p, n) => (
        <DWin key={p.file} title={p.file} x={14 + n * 125} y={342} w={112} i={n + 3} className="is-photo">
          <div className={`a1-dw-photo a1-photo is-${p.tone}`} role="img" aria-label={`photo (placeholder): ${p.caption}`} />
          <p className="a1-dw-caption">{p.caption}</p>
        </DWin>
      ))}

      {prompts.map((p, n) => (
        <DWin key={p.q} title={p.q} x={p.x} y={p.y} w={292} i={n + 6} className="is-prompt">
          <p className="a1-dw-answer a1-typed">{p.a}</p>
        </DWin>
      ))}

      <Pet size={72} home={{ x: 312, y: 492 }} pose="proud" label={"the blob. press to boop it, press f or double-click to send it fetching, or drag it around."} />
      <Dock active="you" />
    </Phone>
  );
}

export function Screens() {
  return (
    <>
      <QuestCard />
      <Deck />
      <CheckIn />
      <Entry />
      <Profile />
    </>
  );
}
