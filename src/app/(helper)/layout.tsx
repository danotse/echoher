import type { ReactNode } from "react";
import { DisguiseShell, QuickExit } from "@/components/safety";

// A helper may be sitting with her, so helper screens keep the disguise and quick exit too.
export default function HelperLayout({ children }: { children: ReactNode }) {
  return (
    <DisguiseShell>
      <QuickExit />
      {children}
    </DisguiseShell>
  );
}
