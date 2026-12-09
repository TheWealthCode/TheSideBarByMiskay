import Link from "next/link";
export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-6 py-32 text-center">
      <h1 className="font-display text-7xl font-bold uppercase">Page not found</h1>
      <Link href="/" className="btn btn-primary mt-8">Back home</Link>
    </div>
  );
}
