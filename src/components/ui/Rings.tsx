import { cn } from "@/lib/utils";

/** The concentric-circle mark at the top of Setup and Home. */
export function Rings({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn("flex size-16 items-center justify-center rounded-full bg-ring-1", className)}>
      <span className="flex size-11 items-center justify-center rounded-full bg-ring-2">
        <span className="size-3.5 rounded-full bg-accent" />
      </span>
    </span>
  );
}
