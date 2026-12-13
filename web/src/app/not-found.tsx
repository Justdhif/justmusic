import Link from "next/link";
import { Disc3, Home } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-background px-4 text-center text-foreground">
      <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-accent">
        <Disc3 className="h-6 w-6" aria-hidden="true" />
      </span>
      <p className="text-xs font-semibold uppercase tracking-widest text-accent">
        404
      </p>
      <h1 className="mt-2 font-display text-3xl text-foreground sm:text-4xl">
        Page not found
      </h1>
      <p className="mt-2 max-w-sm text-sm text-muted">
        The page or track you are looking for does not exist or has been moved.
      </p>
      <Link
        href="/"
        className="mt-6 inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-on-accent transition-opacity hover:opacity-90"
      >
        <Home className="h-4 w-4" aria-hidden="true" />
        <span>Back to Home</span>
      </Link>
    </div>
  );
}
