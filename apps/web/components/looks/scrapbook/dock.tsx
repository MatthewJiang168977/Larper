import Link from "next/link";
import "./dock.css";

const PLACES = [
  { name: "quest", href: "/", icon: <><circle cx="12" cy="12" r="9" /><path d="M15.5 8.5l-2 5-5 2 2-5z" /></> },
  { name: "journal", href: "/journal", icon: <path d="M5 4h11l3 3v13H5zM9 4v16" /> },
  { name: "you", href: "/account", icon: <><circle cx="12" cy="8" r="4" /><path d="M4.5 20c1-5 14-5 15 0" /></> },
] as const;

/** The way around the app, on every collage screen. */
export function Dock({ at, onHere, wait }: {
  at: (typeof PLACES)[number]["name"];
  /** Tapping where you already are: back to the front of that screen. */
  onHere?: () => void;
  /** This screen is still loading: getting the others ready can wait. */
  wait?: boolean;
}) {
  return (
    <nav className="sb-dock" aria-label="larper">
      {PLACES.map(({ name, href, icon }) => (
        <Link
          key={name}
          href={href}
          prefetch={wait ? false : null}
          aria-current={name === at ? "page" : undefined}
          onClick={name === at && onHere ? (e) => { e.preventDefault(); onHere(); } : undefined}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">{icon}</svg>
          {name}
        </Link>
      ))}
    </nav>
  );
}
