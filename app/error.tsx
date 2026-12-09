"use client";
export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto max-w-xl px-6 py-32 text-center">
      <h1 className="font-display text-6xl font-bold uppercase">Something went wrong</h1>
      <p className="mt-3 text-cream/70">Please try again. If it keeps happening, message us on WhatsApp.</p>
      <button className="btn btn-primary mt-8" onClick={reset}>Try again</button>
    </div>
  );
}
