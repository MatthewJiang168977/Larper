"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { osPrimaryButtonClass } from "@/components/larper-os/primitives";
import { readQuestLink } from "@/lib/quest-link";
import { directionsUrl } from "@/lib/web-url";
import { humanize } from "./why-lines";

const subscribe = (onChange: () => void) => {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
};

/** What a copied quest link shows. The place is in the fragment, so only the browser can read it. */
export function SharedQuestView() {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash, () => null);
  if (hash === null) return <p role="status">loading quest…</p>;

  const place = readQuestLink(hash);
  if (!place) {
    return (
      <>
        <p>This quest link is incomplete. Ask for it to be sent again.</p>
        <Link href="/" className="larper-os-page-link justify-self-start">what is larper?</Link>
      </>
    );
  }
  return (
    <>
      <div>
        <h2 className="larper-shared-quest-place">{place.name}</h2>
        {place.category && <p>{humanize(place.category)}</p>}
      </div>
      <p>Someone sent you their quest. Larper picks one quest a day, somewhere you can walk to.</p>
      <div className="larper-os-page-actions">
        <a className={osPrimaryButtonClass} href={directionsUrl(place)} target="_blank" rel="noreferrer">
          directions
        </a>
        <Link href="/" className="larper-os-page-link">what is larper?</Link>
      </div>
    </>
  );
}
