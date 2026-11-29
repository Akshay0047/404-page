import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-md p-6">
      <p className="text-sm tracking-wide text-[var(--muted)] uppercase">
        Off air · 404
      </p>
      <h1 className="mt-2 text-xl font-semibold">No signal on this frequency</h1>
      <p className="mt-4">
        That address went off air at 04:04 and has not come back. The page you
        wanted is gone, or was never here.
      </p>
      <p className="mt-6">
        <Link
          href="/"
          className="underline underline-offset-4 hover:text-[var(--muted)]"
        >
          Back to the main broadcast
        </Link>
      </p>
    </main>
  );
}