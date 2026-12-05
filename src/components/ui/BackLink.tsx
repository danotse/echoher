import Link from "next/link";

/** White circular back button (top-left of the hero card). */
export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      aria-label={label}
      className="flex size-10 items-center justify-center rounded-full bg-surface text-lg text-fg"
    >
      <span aria-hidden>←</span>
    </Link>
  );
}
