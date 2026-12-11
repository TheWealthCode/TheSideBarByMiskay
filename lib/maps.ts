import type { Settings } from "./types";

type Loc = Settings["location"];

/** The best "destination" string: exact coordinates if the admin entered them, otherwise the address. */
export function destinationQuery(name: string, loc: Loc): string {
  if (loc.lat != null && loc.lng != null) return `${loc.lat},${loc.lng}`;
  return `${name}, ${loc.address}`;
}

/** Opens Google Maps (app if installed, else browser) with the business selected. */
export function openInMapsUrl(name: string, loc: Loc): string {
  if (loc.mapsUrl) return loc.mapsUrl;
  const q = encodeURIComponent(destinationQuery(name, loc));
  const pid = loc.placeId ? `&query_place_id=${encodeURIComponent(loc.placeId)}` : "";
  return `https://www.google.com/maps/search/?api=1&query=${q}${pid}`;
}

/** Turn-by-turn from the visitor's current location to the business. */
export function directionsUrl(name: string, loc: Loc): string {
  const dest = encodeURIComponent(destinationQuery(name, loc));
  const pid = loc.placeId ? `&destination_place_id=${encodeURIComponent(loc.placeId)}` : "";
  return `https://www.google.com/maps/dir/?api=1&destination=${dest}${pid}&travelmode=driving`;
}

/**
 * Embedded interactive map. With a (referrer-restricted, browser) Maps Embed API key it uses the official
 * embed; without one it falls back to the keyless embed so the page still shows a map with a marker.
 */
export function embedUrl(name: string, loc: Loc): string {
  const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  const q = encodeURIComponent(destinationQuery(name, loc));
  if (key) {
    const place = loc.placeId ? `place_id:${encodeURIComponent(loc.placeId)}` : q;
    return `https://www.google.com/maps/embed/v1/place?key=${encodeURIComponent(key)}&q=${place}&zoom=17`;
  }
  return `https://maps.google.com/maps?q=${q}&z=17&output=embed`;
}
