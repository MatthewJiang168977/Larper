// Websites Overture lists for a place that now belong to someone else: the domain lapsed and a
// gambling site took it. We don't link to them. The place itself stays. Opened 22 December 2026.
// Delete a line once the site is the place's again.
export const TAKEN_OVER_HOSTS: readonly string[] = [
  'sundaescones.com', // Sundaes and Cones: an online casino
  'fabulousfannys.com', // Fabulous Fanny's: forwards to a betting and football streaming site
];

/** The place's website, or null when it is no longer the place's. */
export function ownWebsite(url: string | null): string | null {
  if (!url) return null;
  const host = url.trim().toLowerCase().replace(/^[a-z][a-z0-9+.-]*:\/\//, '').split(/[/?#:]/)[0];
  return TAKEN_OVER_HOSTS.some((h) => host === h || host.endsWith(`.${h}`)) ? null : url;
}
