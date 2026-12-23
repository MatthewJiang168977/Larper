// Websites Overture lists for a place that are not the place's: someone else has the domain now, or
// it is parked for sale. We don't link to them. The place itself stays. Opened 22 December 2026.
// Delete a line once the site is the place's again.
export const TAKEN_OVER_HOSTS: readonly string[] = [
  'sundaescones.com', // Sundaes and Cones: an online casino
  'fabulousfannys.com', // Fabulous Fanny's: forwards to a betting and football streaming site
  'a1recordshop.com', // A-1 Record Shop: a parked domain
  'stockvintage.com', // Stock Vintage: for sale at a domain seller
  'joejrrestaurantnewyork.placesforlunch.online', // Joe Jr.: a domain for sale page
  'blueandgoldhomes.com', // Blue & Gold Tavern: a home builder
  'airschampagneparlor.com', // Air's Champagne Parlor: forwards to a gambling site
];

/** The place's website, or null when it is no longer the place's. */
export function ownWebsite(url: string | null): string | null {
  if (!url) return null;
  const host = url.trim().toLowerCase().replace(/^[a-z][a-z0-9+.-]*:\/\//, '').split(/[/?#:]/)[0];
  return TAKEN_OVER_HOSTS.some((h) => host === h || host.endsWith(`.${h}`)) ? null : url;
}
