"use client";
import { useState } from "react";
import { directionsUrl, embedUrl, openInMapsUrl } from "@/lib/maps";
import type { Settings } from "@/lib/types";

/**
 * Live Google Map for the business (marker at the configured coordinates, or at the address until coordinates are set).
 * The "Get Directions" and "Open in Google Maps" buttons are plain links, so they keep working even if the embed is blocked.
 */
export default function LocationMap({ settings, compact = false }: { settings: Settings; compact?: boolean }) {
  const { business, location } = settings;
  const [engaged, setEngaged] = useState(false);
  const [failed, setFailed] = useState(false);
  const src = embedUrl(business.name, location);

  return (
    <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
      <div
        className={`relative overflow-hidden rounded-3xl border border-white/10 bg-forest ${compact ? "h-72" : "h-[22rem] sm:h-[28rem]"}`}
        onMouseLeave={() => setEngaged(false)}
      >
        {!failed && (
          <iframe
            title={`Map showing ${business.name}`}
            src={src}
            className="h-full w-full border-0 [filter:grayscale(0.25)_contrast(1.05)]"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            allowFullScreen
            onError={() => setFailed(true)}
          />
        )}
        {failed && (
          <div className="flex h-full items-center justify-center p-6 text-center text-sm text-cream/70">
            The map couldn&apos;t load. Use the buttons to open {business.name} in Google Maps.
          </div>
        )}
        {/* Stops the page scroll from being captured by the map until the visitor taps it */}
        {!engaged && !failed && (
          <button type="button" onClick={() => setEngaged(true)} className="absolute inset-0 flex items-end justify-center bg-transparent pb-4" aria-label="Activate map to pan and zoom">
            <span className="rounded-full bg-ink/80 px-4 py-1.5 text-xs text-cream/80 backdrop-blur">Tap to move the map</span>
          </button>
        )}
      </div>

      <div className="flex flex-col justify-center gap-4">
        <div>
          <h3 className="font-display text-3xl font-semibold">{business.name}</h3>
          <p className="mt-2 text-cream/80">{location.address}</p>
          {location.description && <p className="mt-2 text-sm text-cream/60">{location.description}</p>}
          {location.parkingNote && <p className="mt-2 text-sm text-cream/60">Parking: {location.parkingNote}</p>}
        </div>
        <div className="flex flex-wrap gap-3">
          <a className="btn btn-primary" href={directionsUrl(business.name, location)} target="_blank" rel="noopener noreferrer">
            Get Directions
          </a>
          <a className="btn btn-ghost" href={openInMapsUrl(business.name, location)} target="_blank" rel="noopener noreferrer">
            Open in Google Maps
          </a>
        </div>
        <p className="text-xs text-cream/50">Directions start from your current location in the Google Maps app or browser.</p>
      </div>
    </div>
  );
}
