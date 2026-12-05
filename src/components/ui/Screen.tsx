import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Phone-width column used by every survivor screen (16px gutters, 14px between cards). */
export function ScreenColumn({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <main className={cn("mx-auto flex w-full max-w-[430px] flex-1 flex-col gap-3.5 px-4 pb-6 pt-[22px] md:max-w-[720px] md:gap-5 md:px-6 md:[&_p]:max-w-[75ch]", className)}>
      {children}
    </main>
  );
}

/** Bottom action area that stays at the foot of the screen. */
export function ScreenFooter({ children }: { children: ReactNode }) {
  return <div className="mt-auto flex flex-col items-center gap-3 pt-6">{children}</div>;
}
