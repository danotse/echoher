import type { ReactNode } from "react";
import { DisguiseShell, QuickExit } from "@/components/safety";

// Every survivor screen: disguise title/icon + quick exit (button, Esc, triple tap).
export default function SurvivorLayout({ children }: { children: ReactNode }) {
  return (
    <DisguiseShell>
      <QuickExit />
      {children}
    </DisguiseShell>
  );
}
