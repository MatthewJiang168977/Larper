"use client";
import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { checkIn, deck, journalEntry, profile, quest } from "../directions/fixture";
import { Icon, Note, Phone } from "../directions/shared";
import dynamic from "next/dynamic";
import { usePinnedTime } from "./map-screen";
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
// naps out on the empty floor below the list, not on a row: rows are buttons
// a1's wording for the shared fixture's reasons
const REASON_COPY: Record<string, string> = { "open now, checked in by someone tuesday": "open now · someone checked in tuesday" };
const DECK_HOME = { x: 171, y: 612 };
const EMPTY_HOME = { x: 159, y: 372 };
const ASK_HOME = { x: 16, y: 150 };

/** Staggered entrance: the index is the element's place in the queue. */
const enter = (i: number) => ({ "--i": i }) as CSSProperties;

/** The small header bar: mascot icon, wordmark, screen name, time. */
function Top({ name, time = "4:02 pm" }: { name: string; time?: string }) {
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const id = useId();
  return (
    <>
      <header className="a1-top a1-in" style={enter(0)}>
        <button ref={btn} type="button" className="a1-about-btn" aria-label="about the blob" aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen((o) => !o)}>
          <MascotIcon size={26} />
        </button>
        <span className="a1-brand">larper</span>
        <h1 className="a1-where">{name}</h1>
        <span className="a1-time">{time}</span>
      </header>
      {open && (
        <AboutBlob
          id={id}
          onClose={() => {
            setOpen(false);
            btn.current?.focus();
          }}
        />
      )}
    </>
  );
}

/** The Mac "about" window, for the blob: everything you can do with it, in one place. */
function AboutBlob({ id, onClose }: { id: string; onClose: () => void }) {
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => close.current?.focus(), []);
  const tricks = [
    ["tap", "boop."],
    ["drag", "picks me up. i don’t love it."],
    ["double-click, f, or hold", "i go fetch something."],
    ["what i bring", "drag it by the title. close it with its first light, or escape."],
    ["five boops", "find out."],
  ];
  return (
    <section
      id={id}
      className="a1-about"
      role="dialog"
      aria-label="about the blob"
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          onClose();
        }
      }}
    >
      <div className="a1-thing-bar">
        <button ref={close} type="button" className="a1-thing-close" aria-label="close about the blob" onClick={onClose}>
          <span className="a1-lights" aria-hidden><i /><i /><i /></span>
        </button>
        <span>about the blob</span>
      </div>
      <dl className="a1-about-list">
        {tricks.map(([k, v]) => (
          <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
        ))}
      </dl>
    </section>
  );
}

/** Lights that do nothing are drawn hollow. Filled lights are the ones that close something. */
function Lights() {
  return <span className="a1-lights is-off" aria-hidden><i /><i /><i /></span>;
}

function Win({ title, file, children, i, className }: { title: string; file?: string; children: ReactNode; i: number; className?: string }) {
  return (
    <figure className={`a1-figure a1-in ${className ?? ""}`} style={enter(i)}>
      <div className="a1-win">
        <div className="a1-win-title">
          <Lights />
          <span>{title}</span>
        </div>
        {children}
      </div>
      {file && <figcaption className="a1-file">{file}</figcaption>}
    </figure>
  );
}

/** A dark pill above the dock, with one way back. Stays while you're on it. */
function Toast({ text, action, onAction, onDone, focus }: { text: string; action: string; onAction: () => void; onDone: () => void; focus?: boolean }) {
  const [hold, setHold] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (focus) btn.current?.focus();
  }, [focus]);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    if (hold) return;
    const t = window.setTimeout(() => done.current(), 8000);
    return () => window.clearTimeout(t);
  }, [hold]);
  return (
    <div
      className="a1-toast"
      role="status"
      onPointerEnter={() => setHold(true)}
      onPointerLeave={() => setHold(false)}
      onFocus={(e) => setHold(e.target.matches(":focus-visible"))}
      onBlur={() => setHold(false)}
    >
      <span>{text}</span>
      <button ref={btn} type="button" onClick={onAction}>{action}</button>
    </div>
  );
}

function Photo({ caption, tone, small }: { caption: string; tone: "tea" | "dusk"; small?: boolean }) {
  return (
    <div className={`a1-photo is-${tone} ${small ? "is-small" : ""}`} role="img" aria-label={`place photo (placeholder): ${caption}`}>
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
  const [skipped, setSkipped] = useState(false);
  const [toast, setToast] = useState(false);
  const skip = useRef<HTMLButtonElement>(null);
  const undo = () => {
    setSkipped(false);
    setToast(false);
    window.setTimeout(() => skip.current?.focus());
  };
  return (
    <Phone label="quest card" className="a1-screen is-quest">
      <Top name="today" />
      <Win
        title="today's quest"
        file="tsuru-tea.jpg"
        i={3}
        className={skipped ? "is-skipped" : undefined}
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
            <ul>{quest.reasons.map((r) => <li key={r}>{REASON_COPY[r] ?? r}</li>)}</ul>
          </div>
        </div>
        <div className="a1-actions a1-in" style={enter(8)}>
          <button ref={skip} type="button" className="a1-quiet" disabled={skipped} onClick={() => {
            setSkipped(true);
            setToast(true);
          }}>not today</button>
          <button type="button" className="a1-primary" disabled={skipped}>accept quest</button>
        </div>
      </Win>
      {toast && <Toast text="skipped. a new one unlocks tomorrow morning." action="undo" onAction={undo} onDone={() => setToast(false)} focus />}
      <Pet size={104} home={{ x: -6, y: 56 }} pose="talk" say="ok this one’s good. trust me" calm label="the blob" />
      <Dock active="quest" />
    </Phone>
  );
}

function Deck() {
  const when = ["today", "fri", "sat", "sun"];
  const [open, setOpen] = useState<number | null>(null);
  return (
    <Phone label="deck" className="a1-screen is-deck">
      <Top name="deck" />
      <div className="a1-stack">
        <Win title="4 quests" i={1}>
          <ul className="a1-list">
            {deck.map((q, n) => (
              <li key={q.id} className={`a1-in ${n === 0 ? "is-today" : ""} ${open === n ? "is-open" : ""}`} style={enter(n + 2)}>
                <button type="button" aria-current={open === n ? "true" : undefined} onClick={() => setOpen(n)}>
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
      <Pet size={48} home={DECK_HOME} pose="closed" rest="nap" label="the blob" />
      <Dock active="quest" />
    </Phone>
  );
}

function CheckIn() {
  const [note, setNote] = useState(checkIn.note);
  const [kept, setKept] = useState(false);
  const noteRef = useRef<HTMLTextAreaElement>(null);
  return (
    <Phone label="check-in" className="a1-screen is-checkin">
      <Top name="check in" />
      <div className="a1-chat" role="log" aria-label="check-in">
        <p className="a1-bub is-me a1-in" style={enter(1)}>i’m at tsuru</p>
        <div className="a1-ask a1-in" style={enter(2)}>
          <span className="a1-ask-spot" aria-hidden><MascotIcon size={30} /></span>
          <div>
            <p className="a1-bub is-them is-peach is-counted">{checkIn.distanceAway}. that counts.</p>
            <p className="a1-bub is-them is-peach">how was it? add a note, or don’t.</p>
          </div>
        </div>
      </div>
      <Win title="how it went" i={4}>
        <div className="a1-react">
          {emoteKeys.map((k) => {
            const E = emotes[k];
            return (
              <button key={k} type="button" aria-pressed={k === "worth-it"} aria-label={k.replace(/-/g, " ")}>
                <E /><span>{k.replace(/-/g, " ")}</span>
              </button>
            );
          })}
        </div>
        <label className="a1-label" htmlFor="a1-note">note</label>
        <textarea ref={noteRef} id="a1-note" className="a1-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
        <div className="a1-actions">
          <button type="button" className="a1-quiet" onClick={() => setKept(note.trim() !== "")}>cancel</button>
          <button type="button" className="a1-primary">save to journal</button>
        </div>
      </Win>
      {kept && (
        <Toast
          text="kept your note as a draft."
          action="toss it"
          onAction={() => {
            setNote("");
            noteRef.current?.focus();
            setKept(false);
          }}
          onDone={() => setKept(false)}
        />
      )}
      <Pet size={64} home={ASK_HOME} pose="ask" label="the blob" />
      <Dock active="quest" />
    </Phone>
  );
}

function Entry() {
  return (
    <Phone label="journal entry" className="a1-screen is-journal">
      <Top name="journal" />
      <button type="button" className="a1-back a1-in" style={enter(1)}><Icon.back size={18} />all entries</button>
      <Win title={`entry ${journalEntry.number}`} i={2}>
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
      <Pet size={64} home={{ x: 286, y: 640 }} pose="idle" label="the blob" />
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
    { q: "a perfect thursday is…", a: "a long walk to a short line, then soft serve.", x: 30, y: 566 },
    { q: "hill i’ll die on", a: "the best seat is the one by the radiator.", x: 48, y: 652 },
  ];
  return (
    <Phone label="profile" className="a1-screen is-desktop">
      <Top name="you" />

      <DWin title="about this larper" x={12} y={58} w={248} i={1} className="is-about">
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

      <Pet size={72} home={{ x: 312, y: 492 }} pose="proud" label="the blob" />
      <Dock active="you" />
    </Phone>
  );
}

/** Check-in, from too far away. The blob says so and points the way. */
function TooFar() {
  return (
    <Phone label="check-in · too far" className="a1-screen is-checkin">
      <Top name="check in" />
      <div className="a1-chat" role="log" aria-label="check-in">
        <p className="a1-bub is-me a1-in" style={enter(1)}>i’m at tsuru</p>
        <div className="a1-ask a1-in" style={enter(2)}>
          <span className="a1-ask-spot" aria-hidden><MascotIcon size={30} /></span>
          <div>
            <p className="a1-bub is-them is-peach is-counted">380 m away. not yet.</p>
            <p className="a1-bub is-them is-peach">it’s the counter under the escalator. get closer and try again.</p>
          </div>
        </div>
      </div>
      <Win title="not there yet" i={4}>
        <Photo tone="tea" caption="the counter, downstairs" small />
        <div className="a1-body">
          <div className="a1-track" role="img" aria-label={`380 m from ${quest.place}`}>
            <span>you</span>
            <span className="a1-track-line" aria-hidden><i /></span>
            <span>tsuru</span>
          </div>
          <ul className="a1-meta">
            <li><Icon.walk size={18} />5 min walk</li>
            <li><Icon.clock size={18} />{quest.closes}</li>
          </ul>
        </div>
        <div className="a1-actions">
          <button type="button" className="a1-quiet">directions</button>
          <button type="button" className="a1-primary">try again</button>
        </div>
      </Win>
      <Pet size={64} home={ASK_HOME} pose="lost" label="the blob" />
      <Dock active="quest" />
    </Phone>
  );
}

/** Check-in with location off: what it needs and where to turn it on. */
function LocationOff() {
  return (
    <Phone label="check-in · location off" className="a1-screen is-checkin">
      <Top name="check in" />
      <div className="a1-chat" role="log" aria-label="check-in">
        <p className="a1-bub is-me a1-in" style={enter(1)}>i’m at tsuru</p>
        <div className="a1-ask a1-in" style={enter(2)}>
          <span className="a1-ask-spot" aria-hidden><MascotIcon size={30} /></span>
          <div>
            <p className="a1-bub is-them is-peach is-counted">can’t see where you are.</p>
            <p className="a1-bub is-them is-peach">check-ins need your location. it’s off for larper.</p>
          </div>
        </div>
      </div>
      <Win title="location is off" i={4}>
        <div className="a1-body">
          <ol className="a1-steps">
            <li>open settings</li>
            <li>tap larper, then location</li>
            <li>pick “while using the app”</li>
          </ol>
        </div>
        <div className="a1-actions">
          <button type="button" className="a1-quiet">not now</button>
          <button type="button" className="a1-primary">open settings</button>
        </div>
      </Win>
      <Pet size={64} home={ASK_HOME} pose="suspicious" label="the blob" />
      <Dock active="quest" />
    </Phone>
  );
}

/** The deck when everything nearby is closed. The blob sleeps it off. */
function NothingOpen() {
  return (
    <Phone label="deck · nothing open" className="a1-screen is-deck">
      <Top name="deck" />
      <div className="a1-stack">
        <Win title="0 open now" i={1}>
          <div className="a1-empty">
            <h2 className="a1-title">everything nearby is closed.</h2>
            <p className="a1-place">the first one opens at 7am: {quest.place}.</p>
          </div>
          <div className="a1-actions is-center">
            <button type="button" className="a1-quiet">see all 4</button>
          </div>
        </Win>
      </div>
      <Pet size={72} home={EMPTY_HOME} pose="closed" rest="nap" label="the blob" />
      <Dock active="quest" />
    </Phone>
  );
}

// MapLibre needs the browser, as in the design lab (quest-fixture.tsx).
const MapWallpaper = dynamic(() => import("./map-screen").then((m) => m.MapWallpaper), { ssr: false });

// The map screen: the card floats this far up, so the map frames the pins above it.
const MAP_CARD_INSET = 360;

/**
 * The map as the desktop wallpaper, today's quest as a window over it. You are the blob
 * (map-screen.tsx); the quest is a small flag. The tweaks' "time of day" pins the palette.
 */
function MapScreen() {
  const { at, clock, phase } = usePinnedTime();
  const [controls, setControls] = useState<HTMLDivElement | null>(null);
  return (
    <Phone label={`map · ${phase}`} className="a1-screen is-map a1-mapscreen">
      <MapWallpaper at={at} phase={phase} bottomInset={MAP_CARD_INSET} controlsHost={controls} />
      <Top name="map" time={clock} />
      <div ref={setControls} className="a1-map-controls" />
      <Win title="today's quest" i={2} className="a1-map-card">
        <div className="a1-body">
          <h2 className="a1-title">{quest.title}</h2>
          <p className="a1-place">{quest.place} <span>· {quest.hood}</span></p>
          <ul className="a1-meta">
            <li><Icon.walk size={18} />{quest.walk}</li>
            <li><Icon.clock size={18} />{quest.closes}</li>
          </ul>
        </div>
        <div className="a1-actions">
          <button type="button" className="a1-quiet">not today</button>
          <button type="button" className="a1-primary">accept quest</button>
        </div>
      </Win>
      <Dock active="quest" />
    </Phone>
  );
}

/** `only="map"`: just the map screen (?shot=map, for captures of each time of day). */
export function Screens({ only }: { only?: "map" }) {
  if (only === "map") return <MapScreen />;
  return (
    <>
      <QuestCard />
      <Deck />
      <CheckIn />
      <Entry />
      <Profile />
      <TooFar />
      <LocationOff />
      <NothingOpen />
      <MapScreen />
    </>
  );
}
