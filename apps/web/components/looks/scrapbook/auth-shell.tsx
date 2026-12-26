import Link from "next/link";
import type { ReactNode } from "react";
import gingham from "./art/gingham.webp";
import mark from "./art/mark.webp";
import plaid from "./art/plaid.webp";
import smug from "./art/smug.webp";
import { FrontLegal } from "./front-legal";
import "./fonts.css";
import "./tokens.css";
import "./auth-shell.css";

// `says` is the blob's: only letters its small font has (test/looks.test.ts).
export const DOORS = {
  "sign in": { title: "sign in", says: "oh, it's you. come in." },
  "sign up": { title: "new account", says: "one quest a day, picked for you." },
} as const;

/** Everything around Clerk's form: the cloth, the blob, a plain milk card with the form, then `demo`. */
export function ScrapbookAuthShell({ page, children, demo }: {
  page: keyof typeof DOORS;
  children: ReactNode;
  demo?: ReactNode;
}) {
  const { title, says } = DOORS[page];
  return (
    <main className="scrapbook sb-cloth sb-door" data-cloudy>
      <div className="sb-door-scraps" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element -- already baked small */}
        <img src={gingham.src} alt="" width={gingham.width} height={gingham.height} fetchPriority="low" />
        {/* eslint-disable-next-line @next/next/no-img-element -- already baked small */}
        <img src={plaid.src} alt="" width={plaid.width} height={plaid.height} fetchPriority="low" />
      </div>
      <header className="sb-door-top">
        <Link href="/" className="sb-door-brand">
          {/* eslint-disable-next-line @next/next/no-img-element -- already baked small */}
          <img src={mark.src} alt="" width={34} height={Math.round(34 * mark.height / mark.width)} />
          larper
        </Link>
        {page === "sign up" && <Link href="/sign-in" className="sb-door-link">sign in</Link>}
      </header>
      <div className="sb-door-column">
        <div className="sb-door-hi">
          {/* eslint-disable-next-line @next/next/no-img-element -- already baked small */}
          <img src={smug.src} alt="" width={92} height={Math.round(92 * smug.height / smug.width)} />
          <p className="sb-say">{says}</p>
        </div>
        <section className="sb-door-card" aria-labelledby="sb-door-title">
          <h1 id="sb-door-title">{title}</h1>
          <div className="sb-door-form">{children}</div>
        </section>
        {demo}
        <FrontLegal />
      </div>
    </main>
  );
}
