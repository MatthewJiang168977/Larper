import Link from "next/link";
import "./front-legal.css";

/** Privacy, terms and credits, on every page where someone signs up or tries Larper. */
export function FrontLegal() {
  return (
    <nav aria-label="about larper" className="sb-front-legal">
      {["privacy", "terms", "credits"].map((page) => <Link key={page} href={`/${page}`}>{page}</Link>)}
    </nav>
  );
}
