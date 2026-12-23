/** An address from the API that's safe to put in an href: http(s) only, else null. */
export function webUrl(url: unknown): string | null {
  if (typeof url !== "string") return null;
  const trimmed = url.trim();
  return /^https?:\/\/[^\s]+$/i.test(trimmed) ? trimmed : null;
}

/** Walking directions to a point, in Google Maps. */
export function directionsUrl({ lat, lng }: { lat: number; lng: number }): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=walking`;
}

/** A tel: link for a phone number, or null when it has no digits. */
export function telUrl(phone: unknown): string | null {
  if (typeof phone !== "string") return null;
  const dialled = phone.replace(/[^\d+]/g, "");
  return /\d/.test(dialled) ? `tel:${dialled}` : null;
}

// Where we have no hours (most places), link to a maps search for the place,
// centred on it so a same-name place elsewhere doesn't win. A plain link: no API call,
// nothing stored. The documented `?api=1&query=` form has no way to centre the search,
// and a visitor from out of town would get the nearest same-name place to them.
export function hoursSearchUrl(place: { name: string; lat: number; lng: number }) {
  return `https://www.google.com/maps/search/${encodeURIComponent(place.name)}/@${place.lat},${place.lng},18z`;
}
