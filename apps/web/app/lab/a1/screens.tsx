import type { CSSProperties, ReactNode } from "react";
import { checkIn, deck, journalEntry, profile, quest } from "../directions/fixture";
import { Icon, Note, Phone } from "../directions/shared";
import { Mascot, type Mood } from "./mascot";
import { Sticker } from "./sticker";

// Same sample content as /lab/directions. The one addition: a closed place in the deck,
// for the sleeping mascot.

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

/** Staggered entrance: the index is the element's place in the queue. */
const enter = (i: number) => ({ "--i": i }) as CSSProperties;

function Top({ title, mood = "idle" }: { title?: string; mood?: Mood }) {
  return (
    <header className="a1-top a1-in" style={enter(0)}>
      <Mascot mood={mood} size={title ? 46 : 62} />
      {title ? <h1 className="a1-screen-title">{title}</h1> : <h1 className="a1-wordmark">larper</h1>}
      <span className="a1-time">4:02 pm</span>
    </header>
  );
}

function Win({ title, file, children, i }: { title: string; file: string; children: ReactNode; i: number }) {
  return (
    <figure className="a1-figure a1-in" style={enter(i)}>
      <div className="a1-win">
        <div className="a1-win-title">
          <span className="a1-lights" aria-hidden><i /><i /><i /></span>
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
    <Phone label="quest card" className="a1-screen">
      <Top mood="look" />
      <Win title="today's quest" file="tsuru-tea.jpg" i={1}>
        <Photo tone="tea" caption="the counter, downstairs" />
        <div className="a1-body">
          <h2 className="a1-title a1-in" style={enter(2)}>{quest.title}</h2>
          <p className="a1-place a1-in" style={enter(3)}>{quest.place} <span>· {quest.hood}</span></p>
          <ul className="a1-meta a1-in" style={enter(4)}>
            <li><Icon.walk size={18} />{quest.walk}</li>
            <li><Icon.clock size={18} />{quest.closes}</li>
          </ul>
          <div className="a1-why a1-in" style={enter(5)}>
            <h3>why this place</h3>
            <ul>{quest.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
          </div>
        </div>
        <div className="a1-actions a1-in" style={enter(6)}>
          <button type="button" className="a1-quiet">not today</button>
          <button type="button" className="a1-primary">accept quest</button>
        </div>
      </Win>
      <Sticker src="transit-card.svg" name="transit card" level={1} width={128} tilt={9} top={56} right={-30} />
      <Sticker name="look doodle" level={1} width={128} tilt={-9} bottom={72} left={-12}>
        <Mascot mood="look" size={128} />
      </Sticker>
      <Sticker src="takeout-box.svg" name="takeout box" level={2} width={108} tilt={-11} bottom={88} right={-14} />
      <Sticker src="pigeon.svg" name="pigeon" level={3} width={92} tilt={5} bottom={74} left={116} />
      <Sticker src="cursed-orb.svg" name="cursed orb" level={3} width={66} tilt={-8} top={142} left={-24} />
      <Dock active="quest" />
    </Phone>
  );
}

function Deck() {
  const when = ["today", "fri", "sat", "sun"];
  return (
    <Phone label="deck" className="a1-screen">
      <Top title="deck" />
      <div className="a1-stack">
        <Win title="4 quests" file="up-next.txt" i={1}>
          <ul className="a1-list">
            {deck.map((q, n) => (
              <li key={q.id} className={`a1-in ${n === 0 ? "is-today" : ""}`} style={enter(n + 2)}>
                <button type="button">
                  <span className="a1-list-ico">
                    {n === 2 ? <Mascot mood="closed" size={40} /> : <Icon.pin size={20} />}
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
      <Sticker name="idle doodle" level={1} width={168} tilt={6} bottom={74} right={-34}>
        <Mascot mood="idle" size={168} />
      </Sticker>
      <Sticker src="hydrant.svg" name="hydrant" level={2} width={118} tilt={-3} bottom={78} left={-26} />
      <Sticker src="deli-cup.svg" name="deli cup" level={1} width={92} tilt={-9} top={522} left={92} />
      <Sticker src="transit-card.svg" name="transit card" level={3} width={120} tilt={-11} top={640} left={70} />
      <Sticker src="pigeon.svg" name="pigeon" level={3} width={82} tilt={5} top={26} right={66} />
      <Dock active="quest" />
    </Phone>
  );
}

function CheckIn() {
  return (
    <Phone label="check-in" className="a1-screen">
      <Top title="check in" mood="made-it" />
      <div className="a1-chat" role="log" aria-label="check-in">
        <p className="a1-bub is-me a1-in" style={enter(1)}>i’m at tsuru</p>
        <p className="a1-bub is-them is-counted a1-in" style={enter(2)}>{checkIn.distanceAway}. that counts. (ﾉ◕ヮ◕)ﾉ</p>
        <p className="a1-bub is-them a1-in" style={enter(3)}>how was it? add a note, or don’t.</p>
      </div>
      <Win title="react (placeholder doodles)" file="note-to-self.txt" i={4}>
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
        <div className="a1-actions"><button type="button" className="a1-primary">save to journal</button></div>
      </Win>
      <Sticker name="made-it doodle" level={1} width={116} tilt={-8} bottom={66} left={-8}>
        <Mascot mood="made-it" size={116} />
      </Sticker>
      <Sticker src="cursed-orb.svg" name="cursed orb" level={1} width={96} tilt={9} bottom={82} right={-20} />
      <Sticker src="takeout-box.svg" name="takeout box" level={2} width={76} tilt={-3} bottom={78} left={160} />
      <Sticker src="deli-cup.svg" name="deli cup" level={3} width={58} tilt={-11} top={148} right={-16} />
      <Sticker src="hydrant.svg" name="hydrant" level={3} width={44} tilt={5} top={14} right={70} />
      <Dock active="quest" />
    </Phone>
  );
}

function Entry() {
  return (
    <Phone label="journal entry" className="a1-screen">
      <Top title="journal" />
      <button type="button" className="a1-back a1-in" style={enter(1)}><Icon.back size={18} />all entries</button>
      <Win title={`entry ${journalEntry.number}`} file="thu-dec-3.jpg" i={2}>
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
          <p className="a1-reacted a1-in" style={enter(5)}><Mascot mood="worth-it" size={40} /> you said worth it</p>
        </div>
      </Win>
      <Sticker src="transit-card.svg" name="transit card" level={1} width={128} tilt={-8} top={62} right={-26} />
      <Sticker name="worth-it doodle" level={1} width={132} tilt={9} bottom={72} right={-10}>
        <Mascot mood="worth-it" size={132} />
      </Sticker>
      <Sticker src="deli-cup.svg" name="deli cup" level={2} width={84} tilt={-9} bottom={80} left={-8} />
      <Sticker src="pigeon.svg" name="pigeon" level={3} width={88} tilt={-3} bottom={78} left={88} />
      <Sticker src="cursed-orb.svg" name="cursed orb" level={3} width={56} tilt={5} top={24} right={70} />
      <Dock active="journal" />
    </Phone>
  );
}

function Profile() {
  const tints = ["#9ec5f0", "#f6c99b", "#b9dfa8", "#f4bccb", "#c9c2ef", "#f3dd8a"];
  const spec = [
    ["quests offered", profile.quests],
    ["check-ins", profile.checkIns],
    ["neighborhoods", profile.hoods],
    ["streak", profile.streak],
    ["currently", profile.currently],
  ] as const;
  return (
    <Phone label="profile" className="a1-screen">
      <Top />
      <Win title="about this larper" file={`${profile.name}.profile`} i={1}>
        <div className="a1-body is-last">
          <h2 className="a1-title">{profile.name}</h2>
          <p className="a1-place"><span>{profile.handle} · {profile.since}</span></p>
          <dl className="a1-spec">
            {spec.map(([k, v], n) => (
              <div key={k} className="a1-in" style={enter(n + 2)}><dt>{k}</dt><dd>{v}</dd></div>
            ))}
          </dl>
        </div>
      </Win>
      <ul className="a1-folders a1-in" style={enter(7)}>
        {profile.hoodList.slice(0, 6).map((h, n) => (
          <li key={h}>
            <button type="button">
              <svg width="46" height="36" viewBox="0 0 46 36" aria-hidden>
                <path d="M2 6a3 3 0 0 1 3-3h12l4 4h20a3 3 0 0 1 3 3v21a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3z" fill={tints[n]} />
                <path d="M3 12.5h40" stroke="#fff" strokeWidth="1.5" strokeOpacity="0.8" />
              </svg>
              <span>{h}</span>
            </button>
          </li>
        ))}
      </ul>
      <Sticker src="hydrant.svg" name="hydrant" level={2} width={70} tilt={8} top={62} right={0} />
      <Sticker name="idle doodle" level={1} width={104} tilt={8} bottom={74} right={-10}>
        <Mascot mood="idle" size={104} />
      </Sticker>
      <Sticker src="pigeon.svg" name="pigeon" level={1} width={96} tilt={-11} bottom={78} left={-28} />
      <Sticker src="transit-card.svg" name="transit card" level={3} width={96} tilt={5} bottom={80} left={96} />
      <Sticker src="cursed-orb.svg" name="cursed orb" level={3} width={60} tilt={-3} top={384} right={-22} />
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
