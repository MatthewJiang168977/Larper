import { checkIn, deck, journalEntry, profile, quest } from "./fixture";
import { Icon, Note, Phone, PhotoSlot, Pixel } from "./shared";
import "./retro.css";

// A1 · Desk accessory: a calm pocket desktop. Soft depth, hairline frames, original objects.

const P = { k: "#2b2d33", R: "#e8604c", g: "#4f8a4b", G: "#8cc56f", y: "#e9a93a", Y: "#ffd86b", W: "#fffbe8", B: "#8db7e8", z: "#7a7f8c" };

const emotes = {
  "made-it": ({ inline }: { inline?: boolean }) => (
    <Pixel title="made it" size={inline ? 20 : 30} palette={P} rows={[
      "............", "...kk.......", "...kRRRR....", "...kRRRRR...", "...kRRRR....", "...k........",
      "...k........", "...k........", "..ggggg.....", ".gGGGGGgg...", "gGGGGGGGGg..", "gggggggggggg"]} />
  ),
  "worth-it": ({ inline }: { inline?: boolean }) => (
    <Pixel title="worth it" size={inline ? 20 : 30} palette={P} rows={[
      ".....y......", ".....y......", "....yYy.....", "...yYWYy....", "yyyYYWYYyyy.", "...yYYYy....",
      "....yYy.....", ".....y....y.", ".....y...yYy", "..........y.", "............", "............"]} />
  ),
  closed: ({ inline }: { inline?: boolean }) => (
    <Pixel title="closed" size={inline ? 20 : 30} palette={P} rows={[
      "..kkkkkk....", "..kBBBBk.zzz", "..kBBBBk..z.", "..kBBBBk.z..", "..kBBYBk.zzz", "..kBBBBk....",
      "..kBBBBk....", "..kBBBBk....", "..kBBBBk....", "..kkkkkk....", "............", "............"]} />
  ),
  "go-early": ({ inline }: { inline?: boolean }) => (
    <Pixel title="go early" size={inline ? 20 : 30} palette={P} rows={[
      ".....y......", "..y..y..y...", "...yyyyy....", "..yYYYYYy...", "yyyYYYYYyyy.", "..yYYYYYy...",
      "...yyyyy....", "..y..y..y...", ".....y......", "............", "............", "............"]} />
  ),
};
const emoteKeys = Object.keys(emotes) as (keyof typeof emotes)[];

function FlipPhone() {
  return (
    <Pixel size={34} palette={{ k: "#3a3d45", S: "#c9ccd4", c: "#41464f", b: "#9fdccf", w: "#f7f7f2" }} rows={[
      "..kkkkkkkk..", ".kSSSSSSSSk.", ".kSccccccSk.", ".kScbbbbcSk.", ".kScbbbbcSk.", ".kScbbbbcSk.",
      ".kSccccccSk.", ".kSSSSSSSSk.", "..kkkkkkkk..", ".kSSSSSSSSk.", ".kSwSwSwSSk.", ".kSSSSSSSSk.",
      ".kSwSwSwSSk.", ".kSSSSSSSSk.", ".kSwSwSwSSk.", ".kSSSSSSSSk.", "..kkkkkkkk.."]} />
  );
}
function PetEgg({ size = 44 }: { size?: number }) {
  return (
    <Pixel size={size} palette={{ k: "#5a3d47", P: "#f4bccb", G: "#c4dfa5", w: "#fff6f0" }} rows={[
      "....kkkkkk....", "..kkPPPPPPkk..", ".kPPPPPPPPPPk.", ".kPPkkkkkkPPk.", "kPPkGGGGGGkPPk", "kPPkGkGGkGkPPk",
      "kPPkGGGGGGkPPk", "kPPkGGkkGGkPPk", "kPPkkkkkkkkPPk", "kPPPPPPPPPPPPk", "kPPPwPPwPPwPPk", ".kPPPPPPPPPPk.",
      "..kkPPPPPPkk..", "....kkkkkk...."]} />
  );
}
function Cd() {
  return (
    <svg width="58" height="58" viewBox="0 0 58 58" aria-hidden className="retro-cd">
      <circle cx="29" cy="29" r="27" fill="url(#retro-cd-sheen)" stroke="#b9bcc4" strokeWidth="1" />
      <circle cx="29" cy="29" r="9" fill="#f4f3ef" stroke="#b9bcc4" />
      <circle cx="29" cy="29" r="3.5" fill="#f4f3ef" stroke="#b9bcc4" />
      <path d="M14 22c3-5 8-8 13-8.5" stroke="#2b2d33" strokeWidth="1.4" fill="none" strokeLinecap="round" />
      <text x="20" y="44" fontSize="6.5" fill="#2b2d33" fontFamily="var(--f-gaegu), cursive" transform="rotate(-8 29 44)">mix #3</text>
      <defs>
        <radialGradient id="retro-cd-sheen" cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#fafafa" />
          <stop offset="0.45" stopColor="#dfe6ee" />
          <stop offset="0.7" stopColor="#f1e7d6" />
          <stop offset="1" stopColor="#d4dde0" />
        </radialGradient>
      </defs>
    </svg>
  );
}
function Folder({ label, tint = "#9ec5f0", button }: { label: string; tint?: string; button?: boolean }) {
  const Tag = button ? "button" : "div";
  return (
    <Tag className="retro-folder" {...(button ? { type: "button" as const } : {})}>
      <svg width="46" height="36" viewBox="0 0 46 36" aria-hidden>
        <path d="M2 6a3 3 0 0 1 3-3h12l4 4h20a3 3 0 0 1 3 3v21a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3z" fill={tint} />
        <path d="M2 12h42v19a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3z" fill={tint} opacity="0.75" />
        <path d="M2 12h42" stroke="#fff" strokeOpacity="0.6" />
      </svg>
      <span>{label}</span>
    </Tag>
  );
}

function Bar({ title }: { title: string }) {
  return (
    <div className="retro-bar">
      <span className="retro-brand">larper</span>
      <span className="retro-bar-title">{title}</span>
      <span className="retro-bar-time">4:02 pm</span>
    </div>
  );
}
function Win({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`retro-win ${className ?? ""}`}>
      <div className="retro-win-title">
        <span className="retro-dots" aria-hidden><i /><i /><i /></span>
        <span>{title}</span>
      </div>
      {children}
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
    <nav className="retro-dock" aria-label="main">
      {items.map(({ id, label, icon: I }) => (
        <button key={id} type="button" aria-current={active === id ? "page" : undefined}>
          <I size={22} /><span>{label}</span>
        </button>
      ))}
    </nav>
  );
}

export function Retro() {
  return (
    <>
      <Phone label="quest card" className="retro">
        <Bar title="today" />
        <div className="retro-scatter" aria-hidden>
          <div className="retro-obj" style={{ left: 18, top: 62 }}><FlipPhone /><span>1 new quest</span></div>
          <div className="retro-obj" style={{ right: 16, top: 58 }}><Cd /><span>saved · 3</span></div>
          <span className="retro-kao" style={{ left: 150, top: 78 }} aria-hidden>(｡•̀ᴗ-)✧</span>
        </div>
        <Win title="quest_0417.txt" className="retro-quest">
          <PhotoSlot className="retro-photo" />
          <div className="retro-body">
            <h1 className="retro-h1">{quest.title}</h1>
            <p className="retro-place">{quest.place} <span>· {quest.hood}</span></p>
            <ul className="retro-meta">
              <li><Icon.walk size={18} />{quest.walk}</li>
              <li><Icon.clock size={18} />{quest.closes}</li>
            </ul>
            <div className="retro-why">
              <p className="retro-why-h">why this place</p>
              <ul>{quest.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
            </div>
          </div>
          <div className="retro-actions">
            <button type="button" className="retro-pass">not today</button>
            <button type="button" className="retro-go">accept quest</button>
          </div>
        </Win>
        <span className="retro-kao" style={{ left: 22, bottom: 110 }} aria-hidden>¯\_(ツ)_/¯</span>
        <div className="retro-obj" style={{ right: 22, bottom: 92 }} aria-hidden><PetEgg size={36} /><span>fed 17</span></div>
        <Dock active="quest" />
      </Phone>

      <Phone label="deck" className="retro">
        <Bar title="deck" />
        <div className="retro-stack" aria-hidden><div /><div /></div>
        <Win title="deck · 4 quests" className="retro-deck">
          <ul className="retro-list">
            {deck.map((q, i) => (
              <li key={q.id} className={i === 0 ? "is-today" : undefined}>
                <button type="button">
                  <span className="retro-list-ico" aria-hidden>{i === 0 ? emotes["made-it"]({ inline: true }) : <Icon.pin size={18} />}</span>
                  <span className="retro-list-main">
                    <strong>{q.place}</strong>
                    <span>{q.kind} · {q.hood}</span>
                  </span>
                  <span className="retro-list-side">{["today", "fri", "sat", "sun"][i]}</span>
                </button>
              </li>
            ))}
          </ul>
          <p className="retro-foot">one unlocks each morning. the rest wait here.</p>
        </Win>
        <span className="retro-kao" style={{ left: 30, top: 560 }} aria-hidden>(っ˘ω˘ς )</span>
        <div className="retro-obj" style={{ right: 30, top: 540 }} aria-hidden><Cd /><span>saved · 3</span></div>
        <Dock active="quest" />
      </Phone>

      <Phone label="check-in" className="retro">
        <Bar title="check in" />
        <div className="retro-chat" role="log" aria-label="check-in">
          <p className="retro-bub retro-bub-me">i’m at tsuru</p>
          <p className="retro-bub retro-bub-them">{checkIn.distanceAway}. that counts. (ﾉ◕ヮ◕)ﾉ</p>
          <p className="retro-bub retro-bub-them">how was it? add a note, or don’t.</p>
        </div>
        <Win title="react" className="retro-react">
          <div className="retro-react-row">
            {emoteKeys.map((k) => {
              const E = emotes[k];
              return (
                <button key={k} type="button" aria-pressed={k === "worth-it"} aria-label={k.replace(/-/g, " ")}>
                  <E /><span>:{k}:</span>
                </button>
              );
            })}
          </div>
          <label className="retro-note-label" htmlFor="retro-note">note</label>
          <div id="retro-note" className="retro-note" role="textbox" aria-multiline="true" tabIndex={0}><Note text={checkIn.note} emotes={emotes} /></div>
          <button type="button" className="retro-go retro-wide">save to journal</button>
        </Win>
        <Dock active="quest" />
      </Phone>

      <Phone label="journal entry" className="retro">
        <Bar title="journal" />
        <button type="button" className="retro-path"><Icon.back size={18} /><Folder label="journal" /><span>/ no. 17</span></button>
        <Win title="entry_17" className="retro-entry">
          <PhotoSlot className="retro-photo retro-photo-sm" />
          <div className="retro-body">
            <p className="retro-when">{journalEntry.date} · {journalEntry.time}</p>
            <h1 className="retro-h1 retro-h1-sm">{quest.place}</h1>
            <p className="retro-place">{quest.kind} <span>· {quest.hood} · {journalEntry.open}</span></p>
            <Note text={checkIn.note} emotes={emotes} className="retro-text" />
            <div className="retro-tags">
              {checkIn.did.map((d) => <span key={d} className="retro-tag"><Icon.check size={16} />{d}</span>)}
              {checkIn.skipped.map((d) => <span key={d} className="retro-tag is-skip"><Icon.x size={16} />{d}</span>)}
            </div>
            <p className="retro-reacted">{emotes["worth-it"]({})} you said worth it</p>
          </div>
        </Win>
        <span className="retro-kao" style={{ right: 26, bottom: 110 }} aria-hidden>ʕ•ᴥ•ʔ</span>
        <Dock active="journal" />
      </Phone>

      <Phone label="profile" className="retro">
        <Bar title="about" />
        <Win title="about this larper" className="retro-about">
          <div className="retro-about-top">
            <div className="retro-avatar"><PetEgg size={56} /></div>
            <div>
              <h1 className="retro-h1 retro-h1-sm">{profile.name}</h1>
              <p className="retro-place">{profile.handle} <span>· {profile.since}</span></p>
            </div>
          </div>
          <dl className="retro-spec">
            <div><dt>quests offered</dt><dd>{profile.quests}</dd></div>
            <div><dt>check-ins</dt><dd>{profile.checkIns}</dd></div>
            <div><dt>neighborhoods</dt><dd>{profile.hoods}</dd></div>
            <div><dt>streak</dt><dd>{profile.streak}</dd></div>
            <div><dt>currently</dt><dd>{profile.currently}</dd></div>
          </dl>
        </Win>
        <div className="retro-desk">
          {profile.hoodList.slice(0, 6).map((h, i) => <Folder key={h} label={h} button tint={["#9ec5f0", "#f6c99b", "#b9dfa8", "#f4bccb", "#c9c2ef", "#f3dd8a"][i]} />)}
        </div>
        <p className="retro-kao retro-kao-copy" style={{ left: 24, bottom: 108 }}><span aria-hidden>(•‿•) </span>17 doors opened</p>
        <Dock active="you" />
      </Phone>
    </>
  );
}
