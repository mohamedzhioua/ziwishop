import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <section className="grid justify-items-start gap-5 px-gutter pt-section">
      <h1 className="text-h1">We cannot find this page</h1>
      <p className="max-w-[60ch] text-lead text-muted">
        The address may be wrong, or the page may have moved.
      </p>
      <Link
        href="/"
        className="bg-accent px-6 py-3 text-on-accent hover:underline"
      >
        Go to the home page
      </Link>
    </section>
  );
}
