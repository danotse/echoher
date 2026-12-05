import { cn } from "@/lib/utils";
import { LEVELS, type Level } from "./levels";

// The rings mark on the consent dial (Consent.dc.html): the core is always her, and each
// wider ring fills in as she lets one more circle of people see what she shared.
// The disc colour in the design (#f2c1a9) matches the on-ink-eyebrow token exactly.
const RINGS = [
  { size: "size-[250px]", fill: "bg-ring-1" },
  { size: "size-[190px]", fill: "bg-ring-2" },
  { size: "size-[130px]", fill: "bg-on-ink-eyebrow" },
] as const;

export function ConsentRings({ level }: { level: Level }) {
  const reach = LEVELS.indexOf(level); // 0 = only me … 3 = police
  return (
    <div aria-hidden className="relative mx-auto flex size-[250px] items-center justify-center">
      {RINGS.map((ring, i) => {
        // Outermost ring fills at police (3), the middle at legal aid (2), the disc at counselor (1).
        const filled = reach >= RINGS.length - i;
        return (
          <span
            key={ring.size}
            className={cn(
              "absolute rounded-full transition-colors duration-300 motion-reduce:transition-none",
              ring.size,
              filled ? ring.fill : "border-[1.5px] border-dashed border-border",
            )}
          />
        );
      })}
      <span className="relative size-[50px] rounded-full bg-accent" />
    </div>
  );
}
