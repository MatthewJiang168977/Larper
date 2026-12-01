import Link from "next/link";

// The map screen's menu bar (quest-home.tsx): "larper", "journal", "account", with the page
// you are on in butter. Signed out there is no journal or account: sign-up keeps a way to sign in.
// "larper" goes home (the map, or the landing page when signed out).
export function AuthMenuBar({ page }: { page: "sign in" | "sign up" | "account" }) {
  return (
    <header className="larper-auth-menu">
      <nav aria-label="larper">
        <Link href="/" className="larper-auth-brand">larper</Link>
        {page === "account" && (
          <>
            <Link href="/journal" className="larper-auth-menu-link">journal</Link>
            <Link href="/account" className="larper-auth-menu-link" aria-current="page">account</Link>
          </>
        )}
      </nav>
      {page === "sign up" && <Link href="/sign-in" className="larper-auth-menu-link">sign in</Link>}
    </header>
  );
}
